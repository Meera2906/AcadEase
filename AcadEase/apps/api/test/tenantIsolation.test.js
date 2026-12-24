import test from "node:test";
import assert from "node:assert/strict";
import {
  Grievance,
  AttendanceRecord,
  ODRequest,
  Assessment,
  Marks,
  Result,
  Course,
  Enrollment,
  User,
  Notification,
} from "../src/models/index.js";
import {
  getStudentGrievances,
  listGrievances,
  acknowledgeGrievance,
  resolveGrievance,
  rejectGrievance,
  getCertificateImpact,
  rateGrievance,
} from "../src/controllers/grievanceController.js";
import {
  getTodaySchedule,
  getStudentAttendance,
  getStudentSummary,
  editAttendanceRecord,
  getStudentOdRequests,
  reviewOdRequest,
} from "../src/controllers/attendanceController.js";
import {
  listAllAssessments,
  togglePublishMarks,
  updateAssessment,
  getStudentMarks,
  editSingleMark,
} from "../src/controllers/assessmentController.js";
import {
  listPendingResults,
  listMyRejectedResults,
  getStudentResults,
  getStudentSessions,
  rejectResult,
} from "../src/controllers/resultController.js";

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function makeReq({ role, userId, collegeId, departmentId = "CSE_2024", params = {}, query = {}, body = {} }) {
  return {
    user: { role, userId, collegeId, institutionId: collegeId, departmentId },
    params,
    query,
    body,
  };
}

function chainResult(value) {
  const obj = {
    sort: () => obj,
    select: () => obj,
    populate: () => obj,
    lean: async () => value,
    then: (resolve, reject) => Promise.resolve(value).then(resolve, reject),
  };
  return obj;
}

// Helper to stub a model method for the duration of one test
async function withStubs(stubs, fn) {
  const originals = [];
  for (const [model, method, impl] of stubs) {
    originals.push([model, method, model[method]]);
    model[method] = impl;
  }
  try {
    await fn();
  } finally {
    for (const [model, method, orig] of originals) {
      model[method] = orig;
    }
  }
}

// ── 1. College A vs College B: Reads return 404 & query is college-scoped ───

test("College A admin cannot acknowledge/resolve/reject/inspect College B grievance", async () => {
  const seenFilters = [];
  await withStubs(
    [[Grievance, "findOne", (f) => { seenFilters.push(f); return chainResult(f.collegeId === "COL_B" ? { _id: "gB" } : null); }]],
    async () => {
      const req = makeReq({ role: "college_admin", userId: "ADM_A", collegeId: "COL_A", params: { id: "gB" }, body: { reason: "x" } });
      for (const handler of [acknowledgeGrievance, resolveGrievance, rejectGrievance, getCertificateImpact]) {
        const res = mockRes();
        await handler(req, res);
        assert.equal(res.statusCode, 404);
      }
      for (const f of seenFilters) {
        assert.equal(f.collegeId, "COL_A");
        assert.equal(f._id, "gB");
      }
    }
  );
});

test("College A listGrievances scopes query by collegeId, while tnteu_admin sees all colleges", async () => {
  const filters = [];
  await withStubs(
    [[Grievance, "find", (f) => { filters.push(f); return chainResult([]); }]],
    async () => {
      const resA = mockRes();
      await listGrievances(makeReq({ role: "college_admin", userId: "ADM_A", collegeId: "COL_A" }), resA);
      assert.equal(resA.statusCode, 200);
      assert.equal(filters[0].collegeId, "COL_A");

      const resT = mockRes();
      await listGrievances(makeReq({ role: "tnteu_admin", userId: "SUP_1", collegeId: null }), resT);
      assert.equal(resT.statusCode, 200);
      assert.equal("collegeId" in filters[1], false);
    }
  );
});

test("College A cannot modify College B attendance record, OD request, assessment, mark, or result", async () => {
  const seen = {};
  await withStubs(
    [
      [AttendanceRecord, "findOne", (f) => { seen.att = f; return chainResult(null); }],
      [ODRequest, "findOne", (f) => { seen.od = f; return chainResult(null); }],
      [Assessment, "findOne", (f) => { seen.ass = f; return chainResult(null); }],
      [Marks, "findOne", (f) => { seen.mark = f; return chainResult(null); }],
      [Result, "findOneAndUpdate", (f) => { seen.res = f; return chainResult(null); }],
    ],
    async () => {
      const r1 = mockRes();
      await editAttendanceRecord(makeReq({ role: "college_admin", userId: "ADM_A", collegeId: "COL_A", params: { recordId: "attB" }, body: { status: "present" } }), r1);
      assert.equal(r1.statusCode, 404);
      assert.equal(seen.att.collegeId, "COL_A");

      const r2 = mockRes();
      await reviewOdRequest(makeReq({ role: "faculty", userId: "FAC_A", collegeId: "COL_A", params: { id: "odB" }, body: { decision: "approved" } }), r2);
      assert.equal(r2.statusCode, 404);
      assert.equal(seen.od.collegeId, "COL_A");
      assert.equal(seen.od.facultyId, "FAC_A");

      const r3 = mockRes();
      await togglePublishMarks(makeReq({ role: "college_admin", userId: "ADM_A", collegeId: "COL_A", params: { id: "assB" }, body: {} }), r3);
      assert.equal(r3.statusCode, 404);
      assert.equal(seen.ass.collegeId, "COL_A");

      const r4 = mockRes();
      await editSingleMark(makeReq({ role: "college_admin", userId: "ADM_A", collegeId: "COL_A", params: { assessmentId: "assB", studentId: "STU_B" }, body: { marksObtained: 99 } }), r4);
      assert.equal(r4.statusCode, 404);
      assert.equal(seen.mark.collegeId, "COL_A");

      const r5 = mockRes();
      await rejectResult(makeReq({ role: "college_admin", userId: "ADM_A", collegeId: "COL_A", params: { studentId: "STU_B" }, body: { semester: 5, academicYear: "2024-2025", rejectionNote: "bad" } }), r5);
      assert.equal(r5.statusCode, 404);
      assert.equal(seen.res.collegeId, "COL_A");
    }
  );
});

// ── 2. Mass-assignment protection on updateAssessment ───────────────────────

test("updateAssessment does not allow overwriting collegeId, createdBy, or marksPublished", async () => {
  const doc = {
    _id: "ass1",
    collegeId: "COL_A",
    createdBy: "FAC_A",
    marksPublished: false,
    title: "Old",
    type: "IA1",
    maxMarks: 50,
    save: async () => doc,
  };
  await withStubs([[Assessment, "findOne", () => chainResult(doc)]], async () => {
    const res = mockRes();
    await updateAssessment(
      makeReq({
        role: "faculty",
        userId: "FAC_A",
        collegeId: "COL_A",
        params: { id: "ass1" },
        body: { title: "New", collegeId: "COL_B", createdBy: "EVIL", marksPublished: true },
      }),
      res
    );
    assert.equal(res.statusCode, 200);
    assert.equal(doc.title, "New");
    assert.equal(doc.collegeId, "COL_A");
    assert.equal(doc.createdBy, "FAC_A");
    assert.equal(doc.marksPublished, false);
  });
});

// ── 3. Student ownership enforcement ────────────────────────────────────────

test("student cannot read another student's grievances, attendance, schedule, OD, marks, results, or sessions", async () => {
  const handlers = [
    ["getStudentGrievances", getStudentGrievances],
    ["getTodaySchedule", getTodaySchedule],
    ["getStudentAttendance", getStudentAttendance],
    ["getStudentSummary", getStudentSummary],
    ["getStudentOdRequests", getStudentOdRequests],
    ["getStudentMarks", getStudentMarks],
    ["getStudentResults", getStudentResults],
    ["getStudentSessions", getStudentSessions],
  ];
  for (const [name, fn] of handlers) {
    const res = mockRes();
    await fn(makeReq({ role: "student", userId: "STU_A", collegeId: "COL_A", params: { studentId: "STU_B" } }), res);
    assert.equal(res.statusCode, 403, `${name} must return 403 for another student`);
  }
});

test("student cannot rate another student's grievance", async () => {
  let captured = null;
  await withStubs(
    [[Grievance, "findOne", (f) => { captured = f; return chainResult(null); }]],
    async () => {
      const res = mockRes();
      await rateGrievance(makeReq({ role: "student", userId: "STU_A", collegeId: "COL_A", params: { id: "gB" }, body: { rating: 5 } }), res);
      assert.equal(res.statusCode, 404);
      assert.equal(captured.studentId, "STU_A");
      assert.equal(captured.collegeId, "COL_A");
    }
  );
});

// ── 4. Authorized college & TNTEU operations ────────────────────────────────

test("listMyRejectedResults scopes to both collegeId and enteredBy", async () => {
  let captured = null;
  await withStubs(
    [[Result, "find", (f) => { captured = f; return chainResult([]); }]],
    async () => {
      const res = mockRes();
      await listMyRejectedResults(makeReq({ role: "faculty", userId: "FAC_A", collegeId: "COL_A" }), res);
      assert.equal(res.statusCode, 200);
      assert.deepEqual(captured, { status: "rejected", enteredBy: "FAC_A", collegeId: "COL_A" });
    }
  );
});

test("listPendingResults and listAllAssessments scope for college_admin and open for tnteu_admin", async () => {
  const resFilters = [];
  const assFilters = [];
  await withStubs(
    [
      [Result, "find", (f) => { resFilters.push(f); return chainResult([]); }],
      [Assessment, "find", (f) => { assFilters.push(f); return chainResult([]); }],
    ],
    async () => {
      await listPendingResults(makeReq({ role: "college_admin", userId: "ADM_A", collegeId: "COL_A" }), mockRes());
      await listPendingResults(makeReq({ role: "tnteu_admin", userId: "SUP_1", collegeId: null }), mockRes());
      assert.equal(resFilters[0].collegeId, "COL_A");
      assert.equal("collegeId" in resFilters[1], false);

      await listAllAssessments(makeReq({ role: "college_admin", userId: "ADM_A", collegeId: "COL_A" }), mockRes());
      await listAllAssessments(makeReq({ role: "tnteu_admin", userId: "SUP_1", collegeId: null }), mockRes());
      assert.equal(assFilters[0].collegeId, "COL_A");
      assert.equal("collegeId" in assFilters[1], false);
    }
  );
});

test("authorized College A admin can acknowledge own college grievance", async () => {
  const doc = { _id: "gA", collegeId: "COL_A", studentId: "STU_A", subject: "Marks", status: "Open", save: async () => doc };
  await withStubs(
    [
      [Grievance, "findOne", (f) => chainResult(f.collegeId === "COL_A" ? doc : null)],
      [Notification, "create", async (payload) => ({ ...payload, toObject: () => payload })],
    ],
    async () => {
      const res = mockRes();
      await acknowledgeGrievance(makeReq({ role: "college_admin", userId: "ADM_A", collegeId: "COL_A", params: { id: "gA" } }), res);
      assert.equal(res.statusCode, 200);
      assert.equal(doc.status, "In Review");
      assert.equal(doc.handledBy, "ADM_A");
    }
  );
});
