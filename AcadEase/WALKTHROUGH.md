# AcadEase — walkthrough & verification guide

How to run the project end to end, what each seeded account can do, how to
check a deployed instance, and what to do when something misbehaves. For the
design reasoning see [OVERVIEW.md](./OVERVIEW.md); for hosting see
[DEPLOYMENT.md](./DEPLOYMENT.md).

## Seeded accounts

Password for all: `Demo@2025`. Staff accounts ask for a TOTP code — the first
sign-in shows a QR to scan with any authenticator app.

| Account | Role | Good for |
| --- | --- | --- |
| `SUP_001` | TNTEU super admin | College-wise analysis, UMIS register, counter-approval, counter-signing certificates, circulars |
| `ADM_CSE_001` | College admin, Kongu College of Education | Bulk submission, stage-one review, grievances, results, attendance |
| `ADM_0912_001` | College admin, Sankara Teacher Training College | Proving tenant isolation — its applicant list is empty after Kongu submits a batch |
| `FAC_CSE_001` | Faculty | Attendance marking, result entry, OD requests, *Verify Certificate* |
| `STU_2021_CS_001` | Student | Certificates, grievances, results, attendance |

Using more than one role at once? Use separate browser profiles — the session is
held per browser.

## Seed the data

```bash
cd apps/api
npm run seed              # colleges, users, attendance, results, certificates (destructive)
npm run seed:admissions   # writes demo-data/ (CSV + 35 PDFs, several deliberately flawed)
npm run seed:governance   # cross-college students, applicants, requests, circulars (destructive)
npm run reset:admissions  # clear the admission pipeline so the upload can be run again
```

`demo-data/` is git-ignored and exists only on the machine that generated it —
upload from that same machine. `demo-data/README.md` lists the planted flaws.

## Checking a deployed instance

```bash
cd apps/api
npm run preflight -- --api https://YOUR-API.onrender.com --web https://YOUR-WEB.vercel.app
```

It needs no secrets. It checks that the API is awake, CORS accepts the front
end, cross-site cookies are set correctly, the seeded data exists, the student
can request a certificate, and whether each staff account has enrolled 2FA yet.

Then sign in at the web URL with each role and **reload once** to confirm the
session survives a refresh.

## Behaviour you can verify

These must fail, and do:

| Attempt | Result |
| --- | --- |
| TNTEU approves before the college has | `409` — still at the college stage |
| The college re-approves what it already forwarded | `409` — it is with TNTEU now |
| Bulk-approve a flagged document | Held back, reason listed, still pending |
| Another college bulk-approves your documents | `0 decided` |
| A student or faculty opens the verification queue | `403` |
| Reject with a two-character reason | `400` |
| Upload a degree certificate into the 10th-marksheet slot | `422` at upload |
| Edit a stored file after upload, then approve it | `409` — the at-approval re-hash catches it; the document becomes `integrity_failed` |
| A student calls the staff certificate-verify endpoint | `403` |
| Open another college's applicant by ID | `404`, not `403` |

Two more checks that are quick to try by hand:

- **The public page leaks nothing.** Open a certificate's verification page and
  look at the network response: name, type, date, institution, signers — no
  marks, attendance or contact details.
- **A forged file.** In *Verify Certificate*, upload any PDF that is not a
  certificate: it reports that no certificate reference could be read and offers
  the paste-the-ID fallback.

## Automated tests

```bash
cd apps/api
npm test                 # 81 unit tests, no database needed
npm run e2e              # all six end-to-end suites (destructive — dev DB only)
npm run e2e:reissue      # grievance → certificate reissue, 49 assertions
npm run e2e:certverify   # verifying a certificate file, 29 assertions
```

The e2e scripts start a temporary API server on `127.0.0.1` against whatever
`MONGO_URI` points at.

## When something misbehaves

| Symptom | Cause | Fix |
| --- | --- | --- |
| First request hangs 30–60 s | Render free tier was asleep | Wait; open `/health` first after a quiet period |
| CSV imports 0 of 7 | Admission pipeline not reset | `npm run reset:admissions`, then upload again |
| A staff login shows a QR code | 2FA not yet enrolled | Scan it once with an authenticator app |
| "CSRF token missing or invalid" | Deployed build predates the fix | Redeploy both Render and Vercel |
| Logged out unexpectedly | Cross-site cookie dropped | Set `COOKIE_CROSS_SITE=true` on Render |
| Refresh or new tab lands on login | Deployed build predates the session-restore fix | Redeploy Vercel and Render |
| "This page isn't for your role" | Signed in as the wrong role for that screen | Analysis and Student Data are TNTEU-only |
| "Too many failed attempts" | Per-IP rate limit on failed logins | Wait 60 s |
| Certificate download 404s | PDF was on ephemeral storage, wiped by a redeploy | Verify by QR instead; see DEPLOYMENT.md §1.1 |
| Reissue doesn't fire | Grievance named no result, or the box was unticked | Raise it again with a result selected and *"record was corrected"* ticked |
| Analysis page looks empty | `seed:governance` not run | Run it |
