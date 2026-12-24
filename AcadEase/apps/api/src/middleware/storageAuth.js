import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  Certificate,
  Result,
  User,
  ODRequest,
  AttendanceRecord,
  StudyMaterial,
} from "../models/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const STORAGE_ROOT = path.resolve(__dirname, "../../storage");

const PRIVILEGED_COLLEGE_ROLES = new Set(["college_admin", "college_coordinator"]);

function userCollegeId(user) {
  return user?.collegeId || user?.institutionId || null;
}

function sameCollege(user, recordCollegeId) {
  const mine = userCollegeId(user);
  return Boolean(mine && recordCollegeId && mine === recordCollegeId);
}

/**
 * Resolve a relative storage path safely inside STORAGE_ROOT.
 * Returns null if the path escapes STORAGE_ROOT or contains null bytes.
 */
export function resolveStoragePath(rawSubPath) {
  const decoded = decodeURIComponent(String(rawSubPath || "")).replace(/^\/+/, "");
  if (!decoded || decoded.includes("\0")) return null;
  const resolved = path.resolve(STORAGE_ROOT, decoded);
  if (!resolved.startsWith(STORAGE_ROOT + path.sep)) return null;
  const normalizedRel = path.relative(STORAGE_ROOT, resolved).split(path.sep).join("/");
  return { resolved, dbPath: `storage/${normalizedRel}`, folder: normalizedRel.split("/")[0] };
}

/**
 * Check whether `user` is authorized to read the file described by `{ folder, dbPath }`.
 * Always fails closed (returns { ok: false, status, error }) when ownership cannot be established.
 */
export async function checkStorageAuthorization(user, { folder, dbPath }) {
  if (!user) return { ok: false, status: 401, error: "Authentication required" };
  const isTnteu = user.role === "tnteu_admin";

  switch (folder) {
    case "certificates": {
      const cert = await Certificate.findOne({
        $or: [{ pdfPath: dbPath }, { pdfPath: `/${dbPath}` }],
      })
        .select("studentId collegeId institutionId")
        .lean();
      if (!cert) return { ok: false, status: 404, error: "File not found" };
      if (isTnteu || user.userId === cert.studentId) return { ok: true };
      const certCollege = cert.collegeId || cert.institutionId;
      if (PRIVILEGED_COLLEGE_ROLES.has(user.role) && sameCollege(user, certCollege)) {
        return { ok: true };
      }
      if (user.role === "faculty" && sameCollege(user, certCollege)) {
        const student = await User.findOne({ userId: cert.studentId })
          .select("departmentId collegeId institutionId")
          .lean();
        if (student && student.departmentId === user.departmentId) return { ok: true };
      }
      return { ok: false, status: 403, error: "Forbidden" };
    }

    case "results": {
      const result = await Result.findOne({
        $or: [{ pdfPath: dbPath }, { pdfPath: `/${dbPath}` }],
      })
        .select("studentId collegeId enteredBy")
        .lean();
      if (!result) return { ok: false, status: 404, error: "File not found" };
      if (isTnteu || user.userId === result.studentId) return { ok: true };
      if (
        (PRIVILEGED_COLLEGE_ROLES.has(user.role) || user.role === "faculty") &&
        sameCollege(user, result.collegeId)
      ) {
        return { ok: true };
      }
      return { ok: false, status: 403, error: "Forbidden" };
    }

    case "resumes": {
      const owner = await User.findOne({
        $or: [{ resumePath: dbPath }, { resumePath: `/${dbPath}` }],
      })
        .select("userId collegeId institutionId departmentId")
        .lean();
      if (!owner) return { ok: false, status: 404, error: "File not found" };
      if (isTnteu || user.userId === owner.userId) return { ok: true };
      const ownerCollege = owner.collegeId || owner.institutionId;
      if (PRIVILEGED_COLLEGE_ROLES.has(user.role) && sameCollege(user, ownerCollege)) {
        return { ok: true };
      }
      if (
        user.role === "faculty" &&
        sameCollege(user, ownerCollege) &&
        (!user.departmentId || owner.departmentId === user.departmentId)
      ) {
        return { ok: true };
      }
      return { ok: false, status: 403, error: "Forbidden" };
    }

    case "od-docs": {
      const od = await ODRequest.findOne({
        $or: [{ supportingDocPath: dbPath }, { supportingDocPath: `/${dbPath}` }],
      })
        .select("studentId collegeId facultyId")
        .lean();
      if (!od) return { ok: false, status: 404, error: "File not found" };
      if (isTnteu || user.userId === od.studentId) return { ok: true };
      if (
        (PRIVILEGED_COLLEGE_ROLES.has(user.role) || user.role === "faculty") &&
        sameCollege(user, od.collegeId)
      ) {
        return { ok: true };
      }
      return { ok: false, status: 403, error: "Forbidden" };
    }

    case "attendance-proofs": {
      const rec = await AttendanceRecord.findOne({
        $or: [{ supportingDocPath: dbPath }, { supportingDocPath: `/${dbPath}` }],
      })
        .select("studentId collegeId facultyId")
        .lean();
      if (!rec) return { ok: false, status: 404, error: "File not found" };
      if (isTnteu) return { ok: true };
      if (
        (PRIVILEGED_COLLEGE_ROLES.has(user.role) || user.role === "faculty") &&
        sameCollege(user, rec.collegeId)
      ) {
        return { ok: true };
      }
      return { ok: false, status: 403, error: "Forbidden" };
    }

    case "study-materials": {
      const mat = await StudyMaterial.findOne({
        $or: [{ filePath: dbPath }, { filePath: `/${dbPath}` }],
        isActive: true,
      })
        .select("collegeId institutionId audience")
        .lean();
      if (!mat) return { ok: false, status: 404, error: "File not found" };
      if (isTnteu) return { ok: true };
      // Match by collegeId when present; fall back to institutionId only for
      // legacy study materials that predate collegeId.
      const allowedTenant = mat.collegeId
        ? sameCollege(user, mat.collegeId)
        : Boolean(user.institutionId && mat.institutionId && user.institutionId === mat.institutionId);
      if (!allowedTenant) {
        return { ok: false, status: 403, error: "Forbidden" };
      }
      if (user.role === "student" && !["all", "students"].includes(mat.audience)) {
        return { ok: false, status: 403, error: "Forbidden" };
      }
      return { ok: true };
    }

    default:
      return { ok: false, status: 403, error: "Access denied" };
  }
}

export async function authorizeStorageAccess(req, res) {
  let target;
  try {
    target = resolveStoragePath(req.path);
  } catch {
    return res.status(400).json({ error: "Invalid file path" });
  }
  if (!target) {
    return res.status(400).json({ error: "Invalid file path" });
  }

  try {
    const decision = await checkStorageAuthorization(req.user, target);
    if (!decision.ok) {
      return res.status(decision.status).json({ error: decision.error });
    }
    if (!fs.existsSync(target.resolved) || !fs.statSync(target.resolved).isFile()) {
      return res.status(404).json({ error: "File not found" });
    }

    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    return res.sendFile(target.resolved);
  } catch (err) {
    console.error("[storageAuth] error:", err.message);
    return res.status(500).json({ error: "Failed to serve file" });
  }
}
