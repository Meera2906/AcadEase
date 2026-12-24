import test from "node:test";
import assert from "node:assert/strict";
import {
  Certificate,
  CertificateRequest,
  Result,
  User,
  ODRequest,
  AttendanceRecord,
  StudyMaterial,
  Department,
  Course,
  Notification,
} from "../src/models/index.js";
import {
  requestCertificate,
  listStudentCertificateRequests,
  downloadCertificate,
  revokeCertificate,
  buildVerificationReport,
} from "../src/controllers/certificateController.js";
import { submitResultForReview } from "../src/controllers/resultController.js";
import {
  listUsers,
  editUser,
  getStudentProfile,
  updateDepartment,
  updateCourse,
  deleteCourse,
  getStudentXp,
} from "../src/controllers/miscController.js";
import {
  resolveStoragePath,
  checkStorageAuthorization,
} from "../src/middleware/storageAuth.js";
import { signCertificate } from "../src/utils/certificate.js";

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
    limit: () => obj,
    lean: async () => value,
    then: (resolve, reject) => Promise.resolve(value).then(resolve, reject),
  };
  return obj;
}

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

// ── Certificate Security Tests ──────────────────────────────────────────────

test("requestCertificate rejects unknown certificate types", async () => {
  const res = mockRes();
  await requestCertificate(
    makeReq({ role: "student", userId: "STU_A", collegeId: "COL_A", body: { type: "fake_degree", purpose: "Job" } }),
    res
  );
  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /Invalid certificate type/i);
});

test("listStudentCertificateRequests blocks cross-college admin and cross-student reads", async () => {
  await withStubs(
    [
      [User, "findOne", () => chainResult({ userId: "STU_B", departmentId: "CSE_2024", collegeId: "COL_B", institutionId: "COL_B" })],
      [CertificateRequest, "find", () => chainResult([])],
    ],
    async () => {
      const rCrossCollege = mockRes();
      await listStudentCertificateRequests(
        makeReq({ role: "college_admin", userId: "ADM_A", collegeId: "COL_A", params: { studentId: "STU_B" } }),
        rCrossCollege
      );
      assert.equal(rCrossCollege.statusCode, 403);

      const rCrossStudent = mockRes();
      await listStudentCertificateRequests(
        makeReq({ role: "student", userId: "STU_A", collegeId: "COL_A", params: { studentId: "STU_B" } }),
        rCrossStudent
      );
      assert.equal(rCrossStudent.statusCode, 403);

      const rTnteu = mockRes();
      await listStudentCertificateRequests(
        makeReq({ role: "tnteu_admin", userId: "TNTEU_1", collegeId: null, params: { studentId: "STU_B" } }),
        rTnteu
      );
      assert.equal(rTnteu.statusCode, 200);
    }
  );
});

test("downloadCertificate blocks cross-college admin, cross-student, and path traversal", async () => {
  const foreignCert = {
    certId: "CERT_B",
    studentId: "STU_B",
    collegeId: "COL_B",
    institutionId: "COL_B",
    pdfPath: "storage/certificates/CERT_B.pdf",
    downloadCount: 0,
    downloadUrlExpiresAt: new Date(Date.now() + 60_000),
    save: async () => {},
  };

  await withStubs(
    [[Certificate, "findOne", () => chainResult(foreignCert)]],
    async () => {
      const rAdminA = mockRes();
      await downloadCertificate(
        makeReq({ role: "college_admin", userId: "ADM_A", collegeId: "COL_A", params: { certId: "CERT_B" } }),
        rAdminA
      );
      assert.equal(rAdminA.statusCode, 403);

      const rStudentA = mockRes();
      await downloadCertificate(
        makeReq({ role: "student", userId: "STU_A", collegeId: "COL_A", params: { certId: "CERT_B" } }),
        rStudentA
      );
      assert.equal(rStudentA.statusCode, 403);
    }
  );

  const traversalCert = {
    ...foreignCert,
    collegeId: "COL_A",
    institutionId: "COL_A",
    pdfPath: "../../.env",
  };
  await withStubs(
    [[Certificate, "findOne", () => chainResult(traversalCert)]],
    async () => {
      const rTrav = mockRes();
      await downloadCertificate(
        makeReq({ role: "college_admin", userId: "ADM_A", collegeId: "COL_A", params: { certId: "CERT_B" } }),
        rTrav
      );
      assert.equal(rTrav.statusCode, 400);
      assert.match(rTrav.body.error, /Invalid certificate file path/i);
    }
  );
});

test("revokeCertificate enforces college scope for college_admin and allows tnteu_admin", async () => {
  const seen = [];
  await withStubs(
    [[Certificate, "findOne", (f) => { seen.push(f); return chainResult(null); }]],
    async () => {
      const rAdmin = mockRes();
      await revokeCertificate(
        makeReq({ role: "college_admin", userId: "ADM_A", collegeId: "COL_A", params: { certId: "CERT_B" }, body: { reason: "test" } }),
        rAdmin
      );
      assert.equal(rAdmin.statusCode, 404);
      assert.equal(seen[0].collegeId, "COL_A");

      const rTnteu = mockRes();
      await revokeCertificate(
        makeReq({ role: "tnteu_admin", userId: "TNTEU_1", collegeId: null, params: { certId: "CERT_B" }, body: { reason: "test" } }),
        rTnteu
      );
      assert.equal(rTnteu.statusCode, 404);
      assert.equal("collegeId" in seen[1], false);
    }
  );
});

test("buildVerificationReport handles valid, tampered, and superseded certificates", async () => {
  const prevSecret = process.env.CERT_HMAC_SECRET;
  process.env.CERT_HMAC_SECRET = "test-only-hmac-secret-for-unit-verification";
  try {
    const issuedAt = new Date("2025-05-01T10:00:00.000Z");
    const baseCert = {
      certId: "11111111-1111-4111-8111-111111111111",
      requestId: "REQ_1",
      studentId: "STU_1",
      studentName: "Alice",
      type: "bonafide",
      issuedAt,
      institutionId: "COL_A",
      status: "active",
      approvalChain: [],
    };
    baseCert.hmacSignature = signCertificate(baseCert);

    const validReport = await buildVerificationReport(baseCert);
    assert.equal(validReport.verified, true);
    assert.equal(validReport.signatureValid, true);

    const tamperedReport = await buildVerificationReport({ ...baseCert, studentName: "Tampered", hmacSignature: "deadbeef" });
    assert.equal(tamperedReport.verified, false);
    assert.equal(tamperedReport.signatureValid, false);

    const supersededReport = await buildVerificationReport({
      ...baseCert,
      status: "revoked",
      revocationType: "superseded",
      supersededBy: "22222222-2222-4222-8222-222222222222",
    });
    assert.equal(supersededReport.verified, false);
    assert.equal(supersededReport.superseded, true);
    assert.equal(supersededReport.supersededBy, "22222222-2222-4222-8222-222222222222");
    assert.match(supersededReport.message, /superseded/i);
  } finally {
    if (prevSecret === undefined) delete process.env.CERT_HMAC_SECRET;
    else process.env.CERT_HMAC_SECRET = prevSecret;
  }
});

// ── Storage Authorization Tests ─────────────────────────────────────────────

test("resolveStoragePath rejects traversal and normalizes valid paths", () => {
  assert.equal(resolveStoragePath("../../.env"), null);
  assert.equal(resolveStoragePath("/%2e%2e/%2e%2e/.env"), null);
  assert.equal(resolveStoragePath(""), null);
  const ok = resolveStoragePath("/results/sem5.pdf");
  assert.ok(ok);
  assert.equal(ok.folder, "results");
  assert.equal(ok.dbPath, "storage/results/sem5.pdf");
});

test("checkStorageAuthorization enforces fail-closed, ownership, and tenant isolation", async () => {
  // Unauthenticated
  const unauth = await checkStorageAuthorization(null, { folder: "results", dbPath: "storage/results/a.pdf" });
  assert.equal(unauth.ok, false);
  assert.equal(unauth.status, 401);

  // Unknown folder fails closed
  const unknown = await checkStorageAuthorization(
    { role: "student", userId: "STU_A", collegeId: "COL_A" },
    { folder: "secrets", dbPath: "storage/secrets/key.pem" }
  );
  assert.equal(unknown.ok, false);
  assert.equal(unknown.status, 403);

  await withStubs(
    [
      [Certificate, "findOne", (f) => chainResult(f.$or[0].pdfPath.includes("cA") ? { studentId: "STU_A", collegeId: "COL_A" } : null)],
      [Result, "findOne", () => chainResult({ studentId: "STU_A", collegeId: "COL_A" })],
      [User, "findOne", () => chainResult({ userId: "STU_A", collegeId: "COL_A", departmentId: "CSE_2024" })],
      [ODRequest, "findOne", () => chainResult({ studentId: "STU_A", collegeId: "COL_A", facultyId: "FAC_A" })],
      [StudyMaterial, "findOne", () => chainResult({ collegeId: "COL_A", audience: "faculty" })],
    ],
    async () => {
      // Missing DB record -> 404
      const missing = await checkStorageAuthorization(
        { role: "tnteu_admin", userId: "T1", collegeId: null },
        { folder: "certificates", dbPath: "storage/certificates/missing.pdf" }
      );
      assert.equal(missing.status, 404);

      // Owner student allowed; other student denied; foreign college_admin denied; own college_admin & TNTEU allowed
      const targetCert = { folder: "certificates", dbPath: "storage/certificates/cA.pdf" };
      assert.equal((await checkStorageAuthorization({ role: "student", userId: "STU_A", collegeId: "COL_A" }, targetCert)).ok, true);
      assert.equal((await checkStorageAuthorization({ role: "student", userId: "STU_B", collegeId: "COL_A" }, targetCert)).status, 403);
      assert.equal((await checkStorageAuthorization({ role: "college_admin", userId: "ADM_B", collegeId: "COL_B" }, targetCert)).status, 403);
      assert.equal((await checkStorageAuthorization({ role: "college_admin", userId: "ADM_A", collegeId: "COL_A" }, targetCert)).ok, true);
      assert.equal((await checkStorageAuthorization({ role: "tnteu_admin", userId: "T1", collegeId: null }, targetCert)).ok, true);

      // Results, resumes, OD docs block cross-student & cross-college
      assert.equal((await checkStorageAuthorization({ role: "student", userId: "STU_B", collegeId: "COL_A" }, { folder: "results", dbPath: "storage/results/rA.pdf" })).status, 403);
      assert.equal((await checkStorageAuthorization({ role: "college_admin", userId: "ADM_B", collegeId: "COL_B" }, { folder: "resumes", dbPath: "storage/resumes/a.pdf" })).status, 403);
      assert.equal((await checkStorageAuthorization({ role: "student", userId: "STU_B", collegeId: "COL_A" }, { folder: "od-docs", dbPath: "storage/od-docs/oA.pdf" })).status, 403);

      // Faculty-only study material blocked for student, allowed for same-college faculty
      const targetMat = { folder: "study-materials", dbPath: "storage/study-materials/m1.pdf" };
      assert.equal((await checkStorageAuthorization({ role: "student", userId: "STU_A", collegeId: "COL_A" }, targetMat)).status, 403);
      assert.equal((await checkStorageAuthorization({ role: "faculty", userId: "FAC_A", collegeId: "COL_A" }, targetMat)).ok, true);
    }
  );
});

// ── Result Notification & Ownership Tests ───────────────────────────────────

test("submitResultForReview scopes faculty ownership and notifies college admins (not superadmin)", async () => {
  let resultFilter = null;
  let adminFilter = null;
  const notified = [];
  await withStubs(
    [
      [Result, "findOneAndUpdate", (f) => { resultFilter = f; return chainResult({ _id: "r1", collegeId: "COL_A" }); }],
      [User, "find", (f) => { adminFilter = f; return chainResult([{ userId: "ADM_A" }]); }],
      [Notification, "create", async (p) => { notified.push(p.userId); return { ...p, toObject: () => p }; }],
    ],
    async () => {
      const res = mockRes();
      await submitResultForReview(
        makeReq({ role: "faculty", userId: "FAC_A", collegeId: "COL_A", params: { studentId: "STU_A" }, body: { semester: 5, academicYear: "2024-2025" } }),
        res
      );
      assert.equal(res.statusCode, 200);
      assert.equal(resultFilter.collegeId, "COL_A");
      assert.equal(resultFilter.enteredBy, "FAC_A");
      assert.equal(adminFilter.role.$in.includes("superadmin"), false);
      assert.equal(adminFilter.role.$in.includes("college_admin"), true);
      assert.deepEqual(notified, ["ADM_A"]);
    }
  );
});

// ── miscController Hardening Tests ──────────────────────────────────────────

test("listUsers scopes college_admin and allows tnteu_admin cross-college", async () => {
  const filters = [];
  await withStubs([[User, "find", (f) => { filters.push(f); return chainResult([]); }]], async () => {
    await listUsers(makeReq({ role: "college_admin", userId: "ADM_A", collegeId: "COL_A" }), mockRes());
    await listUsers(makeReq({ role: "tnteu_admin", userId: "T1", collegeId: null }), mockRes());
    assert.equal(filters[0].collegeId, "COL_A");
    assert.equal("collegeId" in filters[1], false);
  });
});

test("editUser prevents mass assignment of sensitive auth fields", async () => {
  const userDoc = {
    name: "Old",
    passwordHash: "originalHash",
    totpSecret: "originalSecret",
    refreshTokenHash: "originalRefresh",
    save: async () => {},
  };
  await withStubs([[User, "findById", () => chainResult(userDoc)]], async () => {
    const res = mockRes();
    await editUser(
      makeReq({
        role: "tnteu_admin",
        userId: "T1",
        params: { id: "u1" },
        body: {
          name: "New",
          passwordHash: "hacked",
          totpSecret: "hacked",
          refreshTokenHash: "hacked",
        },
      }),
      res
    );
    assert.equal(res.statusCode, 200);
    assert.equal(userDoc.name, "New");
    assert.equal(userDoc.passwordHash, "originalHash");
    assert.equal(userDoc.totpSecret, "originalSecret");
    assert.equal(userDoc.refreshTokenHash, "originalRefresh");
  });
});

test("getStudentProfile blocks cross-college admin and getStudentXp blocks cross-student read", async () => {
  await withStubs(
    [[User, "findOne", () => chainResult({ userId: "STU_B", collegeId: "COL_B", institutionId: "COL_B", departmentId: "CSE" })]],
    async () => {
      const rProf = mockRes();
      await getStudentProfile(
        makeReq({ role: "college_admin", userId: "ADM_A", collegeId: "COL_A", params: { userId: "STU_B" } }),
        rProf
      );
      assert.equal(rProf.statusCode, 403);
    }
  );

  const rXp = mockRes();
  await getStudentXp(
    makeReq({ role: "student", userId: "STU_A", collegeId: "COL_A", params: { studentId: "STU_B" } }),
    rXp
  );
  assert.equal(rXp.statusCode, 403);
});

test("updateDepartment, updateCourse, and deleteCourse enforce institutionId scoping and whitelist fields", async () => {
  const seen = {};
  const courseDoc = { name: "Old", institutionId: "COL_A", courseId: "CS101", save: async () => {} };
  await withStubs(
    [
      [Department, "findOne", (f) => { seen.dept = f; return chainResult(null); }],
      [Course, "findOne", (f) => { seen.course = f; return chainResult(courseDoc); }],
      [Course, "findOneAndDelete", (f) => { seen.del = f; return chainResult(null); }],
    ],
    async () => {
      const rDept = mockRes();
      await updateDepartment(makeReq({ role: "college_admin", userId: "ADM_A", collegeId: "COL_A", params: { id: "d1" }, body: { name: "X" } }), rDept);
      assert.equal(rDept.statusCode, 404);
      assert.equal(seen.dept.institutionId, "COL_A");

      const rCourse = mockRes();
      await updateCourse(
        makeReq({ role: "college_admin", userId: "ADM_A", collegeId: "COL_A", params: { id: "c1" }, body: { name: "New", institutionId: "COL_B", courseId: "HACKED" } }),
        rCourse
      );
      assert.equal(rCourse.statusCode, 200);
      assert.equal(seen.course.institutionId, "COL_A");
      assert.equal(courseDoc.name, "New");
      assert.equal(courseDoc.institutionId, "COL_A");
      assert.equal(courseDoc.courseId, "CS101");

      const rDel = mockRes();
      await deleteCourse(makeReq({ role: "college_admin", userId: "ADM_A", collegeId: "COL_A", params: { id: "c1" } }), rDel);
      assert.equal(rDel.statusCode, 404);
      assert.equal(seen.del.institutionId, "COL_A");
    }
  );
});
