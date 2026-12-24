import { AttendanceRecord, ODRequest, Course, Enrollment, User } from "../models/index.js";
import { applyCollegeScope } from "../middleware/auth.js";
import { notifyAbsent, pushNotification } from "../utils/notify.js";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const attendanceProofDir = path.join(__dirname, "../../storage/attendance-proofs");
if (!fs.existsSync(attendanceProofDir)) fs.mkdirSync(attendanceProofDir, { recursive: true });

export const attendanceProofUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, attendanceProofDir),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname);
      cb(null, `${req.user.userId}_absence_${Date.now()}${ext}`);
    },
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = [".pdf", ".jpg", ".jpeg", ".png"];
    cb(null, allowed.includes(path.extname(file.originalname).toLowerCase()));
  },
});

const odDocDir = path.join(__dirname, "../../storage/od-docs");
if (!fs.existsSync(odDocDir)) fs.mkdirSync(odDocDir, { recursive: true });

export const odDocUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, odDocDir),
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname);
      cb(null, `${req.user.userId}_od_${Date.now()}${ext}`);
    },
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = [".pdf", ".jpg", ".jpeg", ".png"];
    cb(null, allowed.includes(path.extname(file.originalname).toLowerCase()));
  },
});

// GET /api/attendance/faculty/courses
// Returns all courses the faculty teaches, each with today's attendance status
export async function getFacultyCourses(req, res) {
  const facultyId = req.user.userId;
  const courses = await Course.find(applyCollegeScope({ facultyId }, req));

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  const result = await Promise.all(
    courses.map(async (c) => {
      // Count enrolled students
      const enrolledCount = await Enrollment.countDocuments({ courseId: c.courseId, isActive: true });
      // Check if any attendance was already marked today
      const markedToday = await AttendanceRecord.find({
        courseId: c.courseId,
        date: { $gte: today, $lt: tomorrow },
      });
      // Distinct session hours marked today
      const markedHours = [...new Set(markedToday.map((r) => r.sessionTime))];
      return {
        courseId: c.courseId,
        name: c.name,
        departmentId: c.departmentId,
        semester: c.semester,
        section: c.section || "A",
        enrolledCount,
        markedHours,
      };
    })
  );

  res.json({ courses: result });
}

// GET /api/attendance/course/:courseId/roster
// Returns all enrolled students with name + enrollmentNumber for the marking sheet
export async function getCourseRoster(req, res) {
  const { courseId } = req.params;
  const course = await Course.findOne(applyCollegeScope({ courseId }, req)).select("courseId collegeId");
  if (!course) return res.status(404).json({ error: "Course not found" });
  const enrollments = await Enrollment.find(applyCollegeScope({ courseId, isActive: true }, req));
  const studentIds = enrollments.map((e) => e.studentId);
  const students = await User.find(applyCollegeScope({ userId: { $in: studentIds } }, req))
    .select("userId name enrollmentNumber")
    .sort({ name: 1 });
  res.json({ courseId, students });
}

// GET /api/attendance/today-schedule/:studentId
// Returns today's enrolled courses with attendance status for the student dashboard
export async function getTodaySchedule(req, res) {
  const { studentId } = req.params;
  if (req.user.role === "student" && req.user.userId !== studentId) {
    return res.status(403).json({ error: "Forbidden: students can only view their own schedule" });
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);

  const enrollments = await Enrollment.find(applyCollegeScope({ studentId, isActive: true }, req));
  const courseIds = enrollments.map((e) => e.courseId);
  const courses = await Course.find(applyCollegeScope({ courseId: { $in: courseIds } }, req));

  // Get today's attendance records for this student
  const records = await AttendanceRecord.find(
    applyCollegeScope({ studentId, date: { $gte: today, $lt: tomorrow } }, req)
  );
  const recordMap = Object.fromEntries(records.map((r) => [r.courseId, r]));

  const HOURS = ["09:00", "10:00", "11:00", "12:00", "14:00", "15:00", "16:00"];
  const dayOfWeek = today.getDay(); // 0=Sun, 1=Mon...
  // Simple day-order: Mon=Day1, Tue=Day2, Wed=Day3, Thu=Day4, Fri=Day5
  const DAY_NAMES = ["", "Day 1", "Day 2", "Day 3", "Day 4", "Day 5", ""];
  const dayOrder = DAY_NAMES[dayOfWeek] || "Day 1";

  // Distribute courses across hours (round-robin for demo — real timetable is Phase 3)
  const schedule = courses.map((c, i) => {
    const hour = HOURS[i % HOURS.length];
    const record = recordMap[c.courseId];
    return {
      hour,
      courseId: c.courseId,
      courseName: c.name,
      facultyId: c.facultyId,
      status: record?.status || null, // null = not yet marked
    };
  }).sort((a, b) => a.hour.localeCompare(b.hour));

  const dateStr = today.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

  res.json({ studentId, date: dateStr, dayOrder, schedule });
}

// GET /api/attendance/student/:studentId
export async function getStudentAttendance(req, res) {
  const { studentId } = req.params;
  if (req.user.role === "student" && req.user.userId !== studentId) {
    return res.status(403).json({ error: "Forbidden: students can only view their own attendance" });
  }
  const records = await AttendanceRecord.find(applyCollegeScope({ studentId }, req)).sort({ date: -1 });

  const byCourse = {};
  for (const r of records) {
    if (!byCourse[r.courseId]) byCourse[r.courseId] = [];
    byCourse[r.courseId].push(r);
  }
  res.json({ studentId, byCourse });
}

// GET /api/attendance/student/:studentId/summary
export async function getStudentSummary(req, res) {
  const { studentId } = req.params;
  if (req.user.role === "student" && req.user.userId !== studentId) {
    return res.status(403).json({ error: "Forbidden: students can only view their own attendance summary" });
  }
  const records = await AttendanceRecord.find(applyCollegeScope({ studentId }, req));

  const perCourse = {};
  for (const r of records) {
    if (!perCourse[r.courseId]) perCourse[r.courseId] = { total: 0, attended: 0 };
    if (r.status === "holiday") continue;
    perCourse[r.courseId].total += 1;
    if (r.status === "present" || r.status === "od" || r.status === "late") {
      perCourse[r.courseId].attended += 1;
    }
  }

  // Also include enrolled courses with zero attendance records
  const enrollments = await Enrollment.find(applyCollegeScope({ studentId, isActive: true }, req));
  for (const e of enrollments) {
    if (!perCourse[e.courseId]) perCourse[e.courseId] = { total: 0, attended: 0 };
  }

  const courses = await Course.find(applyCollegeScope({ courseId: { $in: Object.keys(perCourse) } }, req));
  const courseNameMap = Object.fromEntries(courses.map((c) => [c.courseId, c.name]));

  const summary = Object.entries(perCourse).map(([courseId, { total, attended }]) => ({
    courseId,
    courseName: courseNameMap[courseId] || courseId,
    total,
    attended,
    percentage: total ? Math.round((attended / total) * 1000) / 10 : 0,
  }));

  const overallTotal = summary.reduce((s, c) => s + c.total, 0);
  const overallAttended = summary.reduce((s, c) => s + c.attended, 0);
  const overallPercentage = overallTotal ? Math.round((overallAttended / overallTotal) * 1000) / 10 : 0;

  res.json({ studentId, overallPercentage, subjects: summary });
}

// GET /api/attendance/course/:courseId/date/:date
export async function getCourseAttendanceSheet(req, res) {
  const { courseId, date } = req.params;
  const course = await Course.findOne(applyCollegeScope({ courseId }, req)).select("courseId");
  if (!course) return res.status(404).json({ error: "Course not found" });
  const dayStart = new Date(date);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart);
  dayEnd.setHours(23, 59, 59, 999);

  const enrollments = await Enrollment.find(applyCollegeScope({ courseId, isActive: true }, req));
  const existing = await AttendanceRecord.find(
    applyCollegeScope({ courseId, date: { $gte: dayStart, $lte: dayEnd } }, req)
  );
  const existingMap = Object.fromEntries(existing.map((r) => [r.studentId, r]));

  const sheet = enrollments.map((e) => ({
    studentId: e.studentId,
    status: existingMap[e.studentId]?.status || null,
    note: existingMap[e.studentId]?.note || "",
  }));

  res.json({ courseId, date, sheet, alreadySubmitted: existing.length > 0 });
}

// POST /api/attendance/mark
// body: { courseId, date, sessionTime, records: [{ studentId, status, note }] }
// This is the centrepiece flow from PRD 5.2.2: write attendance, then fire
// an absent notification for every student marked "absent" (not od/late).
export async function markAttendance(req, res) {
  const facultyId = req.user.userId;
  let { courseId, date, sessionTime = "09:00", records } = req.body;
  const explanation = req.body.absenceReason || "";
  const proofDocPath = req.file ? `storage/attendance-proofs/${req.file.filename}` : null;

  if (typeof records === "string") {
    try {
      records = JSON.parse(records);
    } catch {
      return res.status(400).json({ error: "records must be valid JSON" });
    }
  }

  if (!courseId || !date || !Array.isArray(records) || records.length === 0) {
    return res.status(400).json({ error: "courseId, date, and records[] are required" });
  }

  const course = await Course.findOne(applyCollegeScope({ courseId }, req));
  if (!course) return res.status(404).json({ error: "Course not found" });

  const results = [];
  const absentStudents = [];

  for (const rec of records) {
    const noteText = typeof rec.note === "string" ? rec.note.trim() : "";
    const explanationText = noteText || explanation;
    const sharedProofPath = rec.supportingDocPath || proofDocPath;

    const doc = await AttendanceRecord.findOneAndUpdate(
      { courseId, studentId: rec.studentId, date: new Date(date), collegeId: course.collegeId },
      {
        $set: {
          collegeId: course.collegeId,
          facultyId,
          sessionTime,
          status: rec.status,
          note: explanationText,
          supportingDocPath: rec.status === "absent" ? sharedProofPath : null,
          markedAt: new Date(),
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    results.push(doc);
    if (rec.status === "absent") absentStudents.push({ studentId: rec.studentId, explanation: explanationText, documentPath: sharedProofPath });
  }

  // Fire-and-forget notification pipeline — decoupled per PRD 10.1, but
  // awaited here since this is a single-process MVP with no queue worker.
  await Promise.all(
    absentStudents.map(({ studentId, explanation: explanationText, documentPath }) =>
      notifyAbsent({
        studentId,
        courseName: course.name,
        sessionTime,
        courseId,
        date,
        explanation: explanationText,
        documentPath,
      })
    )
  );

  res.status(201).json({
    message: `Attendance recorded for ${results.length} student(s). ${absentStudents.length} absent notification(s) queued.`,
    records: results,
    absentCount: absentStudents.length,
  });
}

// PATCH /api/attendance/:recordId
export async function editAttendanceRecord(req, res) {
  const { recordId } = req.params;
  const { status, note } = req.body;
  const editor = req.user;

  const record = await AttendanceRecord.findOne(applyCollegeScope({ _id: recordId }, req));
  if (!record) return res.status(404).json({ error: "Attendance record not found" });

  // Faculty can edit within 24h of marking; after that, only admin (PRD 5.2.1)
  const hoursSinceMarked = (Date.now() - new Date(record.markedAt).getTime()) / 3600000;
  if (editor.role === "faculty" && hoursSinceMarked > 24) {
    return res.status(403).json({ error: "Edit window (24h) has passed. Ask an admin to correct this record." });
  }

  if (status) record.status = status;
  if (note !== undefined) record.note = note;
  record.editedAt = new Date();
  record.editedBy = editor.userId;
  await record.save();

  res.json({ message: "Attendance record updated", record });
}

// GET /api/attendance/course/:courseId/analytics
export async function getCourseAnalytics(req, res) {
  const { courseId } = req.params;
  const course = await Course.findOne(applyCollegeScope({ courseId }, req)).select("courseId");
  if (!course) return res.status(404).json({ error: "Course not found" });
  const records = await AttendanceRecord.find(applyCollegeScope({ courseId, status: { $ne: "holiday" } }, req));

  const perStudent = {};
  for (const r of records) {
    if (!perStudent[r.studentId]) perStudent[r.studentId] = { total: 0, attended: 0 };
    perStudent[r.studentId].total += 1;
    if (["present", "od", "late"].includes(r.status)) perStudent[r.studentId].attended += 1;
  }

  const defaulters = Object.entries(perStudent)
    .map(([studentId, { total, attended }]) => ({
      studentId,
      percentage: total ? Math.round((attended / total) * 1000) / 10 : 0,
    }))
    .filter((s) => s.percentage < 75)
    .sort((a, b) => a.percentage - b.percentage);

  const chronicAbsentees = defaulters.filter((s) => s.percentage < 65);

  res.json({ courseId, defaulters, chronicAbsentees, studentCount: Object.keys(perStudent).length });
}

// POST /api/attendance/od-request  (multipart/form-data — doc optional)
export async function submitOdRequest(req, res) {
  const studentId = req.user.userId;
  const { courseId, attendanceRecordId, date, reasonType, reasonDetails } = req.body;

  if (!courseId || !date || !reasonType) {
    return res.status(400).json({ error: "courseId, date, and reasonType are required" });
  }

  const course = await Course.findOne(applyCollegeScope({ courseId }, req));
  if (!course) return res.status(404).json({ error: "Course not found" });
  const facultyId = course.facultyId || "";

  const supportingDocPath = req.file ? `storage/od-docs/${req.file.filename}` : null;

  const odRequest = await ODRequest.create({
    collegeId: course.collegeId || req.user.collegeId || req.user.institutionId,
    studentId,
    courseId,
    facultyId,
    attendanceRecordId: attendanceRecordId || null,
    date,
    reasonType,
    reasonDetails: reasonDetails || "",
    supportingDocPath,
  });

  // Notify faculty
  if (facultyId) {
    await pushNotification({
      userId: facultyId,
      type: "od_status",
      priority: "medium",
      title: "New dispute / OD request",
      message: `A student has raised a dispute for ${courseId} on ${new Date(date).toDateString()}. Reason: ${reasonType}.`,
      linkTo: "/faculty/od-requests",
    });
  }

  res.status(201).json({ message: "OD request submitted", odRequest });
}

// GET /api/attendance/od-requests  (faculty — pending for their courses)
export async function getPendingOdRequests(req, res) {
  const facultyId = req.user.userId;
  const requests = await ODRequest.find(applyCollegeScope({ facultyId, status: "pending" }, req)).sort({ createdAt: -1 });
  res.json({ requests });
}

// GET /api/attendance/od-requests/student/:studentId
export async function getStudentOdRequests(req, res) {
  const { studentId } = req.params;
  if (req.user.role === "student" && req.user.userId !== studentId) {
    return res.status(403).json({ error: "Forbidden: students can only view their own OD requests" });
  }
  const requests = await ODRequest.find(applyCollegeScope({ studentId }, req)).sort({ createdAt: -1 });
  res.json({ requests });
}

// PATCH /api/attendance/od-request/:id
export async function reviewOdRequest(req, res) {
  const { id } = req.params;
  const { decision, facultyNote } = req.body; // decision: "approved" | "rejected"

  const odRequest = await ODRequest.findOne(
    applyCollegeScope({ _id: id, facultyId: req.user.userId }, req)
  );
  if (!odRequest) return res.status(404).json({ error: "OD request not found" });

  odRequest.status = decision;
  odRequest.facultyNote = facultyNote || "";
  odRequest.reviewedAt = new Date();
  await odRequest.save();

  if (decision === "approved") {
    await AttendanceRecord.findOneAndUpdate(
      applyCollegeScope(
        { courseId: odRequest.courseId, studentId: odRequest.studentId, date: odRequest.date },
        req
      ),
      { status: "od", odRequestId: odRequest._id, editedAt: new Date(), editedBy: req.user.userId }
    );
  }

  await pushNotification({
    userId: odRequest.studentId,
    type: "od_status",
    priority: "high",
    title: `OD request ${decision}`,
    message:
      decision === "approved"
        ? `Your OD request for ${odRequest.courseId} on ${new Date(odRequest.date).toDateString()} was approved.`
        : `Your OD request for ${odRequest.courseId} was rejected. ${facultyNote || ""}`,
    linkTo: "/student/attendance",
  });

  res.json({ message: `OD request ${decision}`, odRequest });
}
