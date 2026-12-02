# Project Florence — First-Pass Code and Documentation Review

| | |
|---|---|
| Reviewed | `main` at `4de5c3e` (PR #48, T-058), branch `test/first-pass-review` |
| Date | 2026-12-02 |
| Reviewer | Claude Code: 8 parallel area reviews, a production build, a browser pass and spot-checks by the lead reviewer |
| Database | Linked Supabase project (the **develop** database; read-only checks only) |
| Status | Findings plus the team's decisions (§7, answered 2026-12-02). No fix has been applied yet. |
| Tracker | [`Florence_Enhancement_Tracker.csv`](Florence_Enhancement_Tracker.csv): one row per finding, holding progress (owner, status, PR) |

---

## 1. How to use this document

This review and the tracker are a pair. **This document says what is wrong, why, and how to fix it.** **The tracker says who is doing what and how far it is.** Don't copy progress into this document.

**Developers:** pick rows from the tracker, batch by batch (§6). Each finding here stands alone. It gives the location, the rule it breaks, a concrete failure and the smallest fix.

**Agents:** treat each tracker row as a self-contained task, and its `R-xx` finding here as the specification. Before changing code:

1. Take a row whose **Status** is `To do` and whose **Depends on** rows are `Done`. Set it to `In progress`.
2. Read the finding here, and the §7 decision it cites. Decisions are final; don't reopen them.
3. Re-read the cited `file:line`. Line numbers are from commit `4de5c3e` and will drift.
4. Follow `AGENTS.md`. Any fix that needs SQL is a **new** migration. The only approved edit to applied migrations is R-01 (§7 Q1). Pushing migrations needs the user's explicit OK.
5. When done, set the row to `In review` with the PR number, and to `Done` once merged. If a finding is dropped, set `Won't fix` and give the reason in **Notes**. `Deferred` means the team chose to wait (for example R-16's SMTP part, §7 Q13).

**Finding IDs:** `R-xx` numbers are stable. **Source** lists the original area-review IDs (`DB`, `AZ` authorization, `FIN`, `DIS` discipline/reports, `SC` services/clearance, `EVS` events/students/semesters/notifications, `FE` frontend, `DOC`, `BR` browser). Where reviewers found the same issue independently, the findings are merged and all sources are listed.

**Severity:**

| Level | Meaning |
|---|---|
| Blocker | Security hole, data loss, wrong money or authorization outcome, a V1 function that doesn't work, or something that blocks the planned release. |
| Major | Wrong business rule in an edge case, a broken documented rule, a missing safeguard. |
| Minor | Inconsistency, small bug with a workaround, test gap on risky code. |
| Nit | Cleanup. |

**Confidence:** *Confirmed* means verified in code, and often also live or in the browser. *Likely* means strong evidence, plus a note on how to confirm.

---

## 2. Summary

**Verdict:** the first pass is in good shape. All 50 functions (FL-001 to FL-050) are implemented. The security core is strong:
- every command RPC can be called only by service_role and re-checks the actor;
- RLS is on for every table;
- money, merit and clearance histories are enforced by triggers;
- idempotency and lock order are consistent.

No finding shows money being double-settled or a role escaping its workspace.

What needs work before production:
1. **The migrations cannot build a new database (R-01).** This blocks the planned production project.
2. **A handful of security and privacy gaps**, each fixable with a small migration:
   - roster email edits can hand a pending invitation to the wrong person (R-02);
   - students can find out the names of individual Council officers (R-04);
   - selfie photos can outlive their claim (R-11);
   - semester activation uses the database owner credential (R-03).
3. **Several business-rule edge cases:**
   - older-semester transfers never reach the review queue (R-06);
   - zero-credit service completions are invisible (R-08);
   - stuck past-semester service sessions (R-09);
   - events can be created in closed semesters (R-10).
4. **No automated database-level verification** of permissions and integrity (R-12).
5. **Setup and environment docs are stale** (R-15 to R-18). The production plan isn't written down anywhere.

The team's answers (§7) turned six open questions into work items, R-79 to R-84 (§5.5).

**Counts** (after merging duplicates):

| Blocker | Major | Minor | Nit | Total |
|---:|---:|---:|---:|---:|
| 1 | 17 | 47 | 19 | 84 |

**By area:**

| Area | Blocker | Major | Minor | Nit |
|---|---:|---:|---:|---:|
| Database / SQL | 1 | 0 | 7 | 2 |
| Authorization / security | 0 | 2 | 4 | 3 |
| Finance | 0 | 2 | 5 | 1 |
| Discipline / reports | 0 | 2 | 3 | 1 |
| Services / clearance | 0 | 2 | 1 | 1 |
| Events / students / semesters / notifications | 0 | 2 | 9 | 3 |
| Frontend / UI consistency | 0 | 2 | 9 | 6 |
| Cross-cutting tests | 0 | 1 | 1 | 0 |
| Documentation | 0 | 4 | 8 | 2 |

---

## 3. Project overview

**What Florence is:** a Faculty of Nursing portal. It covers student records and semesters, Council events and attendance (QR, manual, CSV and selfie claims), fees, fines and payments, merits, demerits and service, clearance, notifications and reports.

**Workspaces:** Student, Council (Executive, Operations, Representative), Faculty (instructors and coordinators) and Platform Admin, plus a shared `/account`.

**Stack:** Next.js 16.4 (App Router), React 19.3, TypeScript, Supabase Auth and Postgres (RLS plus SECURITY DEFINER command RPCs), Cloudflare R2 for private files, SMTP for invitations, Vercel hosting.

**Scale at review time:**

| Item | Count |
|---|---|
| Delivery | 48 merged PRs into `develop` (T-001 to T-064), by 4 developers |
| TypeScript / TSX | about 54k lines in 326 files |
| Feature folders | 13 (finance 16k lines, discipline 13k, services 6k, students 5.7k, events 4.3k, clearance 3.6k, …) |
| Migrations | 45 SQL migrations, 8.7k lines: 33 public tables, 143 functions, 30 RLS policies |
| Tests | 44 colocated `*.test.mjs` files, 518 tests (pure TS), plus 4 manual rollback-only SQL check scripts |

**Baseline checks (2026-12-02):**

| Check | Result |
|---|---|
| `tsc --noEmit` | pass |
| `eslint` | pass |
| `npm test` | 518 / 518 pass |
| `npm run build` | pass (44 pages) |
| `supabase migration list --remote` | 45/45 local = remote |
| `supabase gen types --remote` vs committed types | no schema drift (generator-format differences only) |

**Where it is going:**
- The linked Supabase project is the **develop** database (free tier).
- A separate **production** project tied to `main` is planned.
- Untracked plan docs list post-V1 work: navigation improvements, `getClaims`, a single access RPC, `"use cache: private"`, nested detail routes. None of that is tracked in a backlog yet (R-57).

---

## 4. Method and coverage

| Pass | Scope | Live checks |
|---|---|---|
| Database / RLS | All 45 migrations in order, DBML, generated types | Read-only SQL on the develop DB: RLS flags, `pg_policies`, definer `search_path`, function and table grants, default ACLs, exposed schemas, migration history, type diff |
| Authorization | `src/server`, proxy, auth/access/account, all 14 `"use server"` modules, all 7 route handlers, authorization lines in the SQL | Built the action × role matrix (Appendix B) |
| Finance | `features/finance`, finance routes, money RPCs | — |
| Discipline / reports | `features/discipline`, `misconduct`, `reports`, PDF kit, report routes, discipline RPCs | — |
| Services / clearance | `features/services`, `clearance`, routes and RPCs | — |
| Events / students / semesters / notifications | Those features, routes, roster and selfie RPCs, check scripts | — |
| Frontend | Every page, layout, loading and error file; `components/`; AGENTS §4 and DESIGN.md conformance; duplication; dependencies | — |
| Documentation | Every doc (tracked and untracked), env template, links, FL traceability | `supabase --help` for CLI flags |
| Build and browser | `next build && next start` on port 3100; headless Chrome; 9 seeded dev accounts; desktop and phone widths; 107 checks | Appendix A |

**Not covered:**
- Write flows in the browser (reads only, by agreement).
- Concurrency (two-session) tests.
- Real devices and iOS Safari.
- Rendered colour contrast.
- Checking each journey step against the UI.
- Per-component audit of transient UI reset (sampled only).

---

## 5. Findings

Progress lives in the tracker. A **Decision** line under a finding records the team's answer from §7, and it overrides any alternative the finding's Fix offers.

### 5.1 Blocker

#### R-01 · Migrations can't build a fresh database: three identical structure migrations
- **Severity:** Blocker (release). The reviewer rated it Major; it is raised here because it blocks the planned production project.
- **Area:** Database. **Confidence:** Confirmed (identical md5; live history records all three). **Source:** DB-01
- **Where:**
  - `supabase/migrations/20261107050324_florence_structure.sql:50`
  - `supabase/migrations/20261107050400_florence_structure_recovery.sql:50`
  - `supabase/migrations/20261107050401_florence_structure_recovery_01.sql:50`
- **Rule:** AGENTS.md §6
- **Problem:**
  - The three files are byte-identical. Each runs `create type public.bucket` and `create table public.profiles` without `if not exists`.
  - Remote history lists all three as applied, presumably through a history repair.
  - Their headers say "FRESH-INSTALL HANDOFF ONLY… Not an applied migration", which contradicts their status. Migrations 002 and 003 carry the same header.
- **Failure scenario:** any of these stops at `20261107050400` with "type bucket already exists":
  - creating the production project;
  - `supabase db reset`;
  - a Supabase branch or preview database;
  - a disaster-recovery rebuild.
- **Fix:** turn `050400` and `050401` into commented no-ops. Remote history is keyed by version only, so nothing deployed changes. Correct the misleading headers. Then prove it: build a throwaway project from the repo end to end.
- **Decision (§7 Q1):** approved. Edit the two applied files into no-ops as above; no baseline squash.

### 5.2 Major

#### R-02 · Roster email edits can hand a pending invitation to the wrong person, allow duplicate emails, and desync accepted accounts
- **Severity:** Major. **Area:** Authorization. **Confidence:** Confirmed. **Source:** AZ-01, EVS-04, DB-06
- **Where:**
  - `supabase/migrations/20261112140101_roster_commands.sql:10-24,61-68,87-118` (`roster_add_student`, `roster_update_student`)
  - `src/features/students/service.ts:88-99`
  - `src/features/students/components/edit-student-dialog.tsx:187-195`
  - Compare `20261112020237_platform_admin_provisioning.sql:216-222` (`update_faculty_identity`) and `20261114020000_roster_import_email_case.sql:130-163`
- **Rule:** FL-001, FL-007, FL-008; AGENTS §5
- **Problem:** `roster_update_student` changes `profiles.email` but has three gaps compared with the Faculty equivalent and the CSV import:
  - It never closes the pending invitation. Invitations are accepted against their own snapshot email, not the profile email.
  - It allows changing the email of an already-activated student.
  - Neither add nor update checks case-insensitive uniqueness, which the CSV import does.
- **Failure scenario:**
  - **(a) Takeover.** A student is invited at a mistyped address that belongs to someone else. The officer corrects the email but doesn't reissue. The wrong recipient accepts the old link and is linked to the student's profile and records.
  - **(b) Duplicate email.** Student B is added with student A's email. B's acceptance fails with `email_exists`, and later imports conflict.
  - **(c) Desync.** For an activated student, the profile email no longer matches the sign-in and recovery email.
- **Fix:** a new migration mirroring `update_faculty_identity`. When `lower(btrim(email))` changes:
  - raise if `auth_user_id is not null`;
  - otherwise call `f_cmd_close_pending_invitation` and return `invitation_closed` (the UI asks the officer to reissue);
  - add the import's uniqueness check, excluding the student's own row, to add and update;
  - lowercase on write;
  - make the email read-only in the dialog for activated students.

  Do R-21 in the same migration.
- **Decision (§7 Q3):** an activated student's email is never changed through the roster (refuse it). Before activation, an email change is allowed and closes the pending invitation.

#### R-03 · Semester activation runs with the database owner credential from the web runtime
- **Severity:** Major. **Area:** Security. **Confidence:** Confirmed. **Source:** AZ-03, EVS-02 (also noted by DB and FE)
- **Where:** `src/features/semesters/service.ts:112-199`, `src/features/semesters/activation.ts:24-44`, `README.md:69-78`. The architecture's client table (§4) doesn't mention it.
- **Rule:** Architecture §4 (two clients; service role for commands; transactional RPCs); least privilege
- **Problem:**
  - `activateSemester` opens a direct `postgres` connection as the project owner (`DATABASE_URL`) to run a check-and-swap of two UPDATEs.
  - That credential can run DDL, disable triggers and bypass every append-only guard.
  - The activation records no actor and uses no request key.
  - The same credential feeds the check scripts.

  Locking itself is correct: it uses the same advisory key as `f_cmd_current_semester`.
- **Failure scenario:** a leaked Vercel env var, or one server-side bug, exposes full database ownership instead of service-role data access.
- **Fix:** add an `activate_semester(p_key, p_actor, p_semester, p_expected)` SECURITY DEFINER RPC:
  - executable by service_role only;
  - takes the `florence:semester-context` advisory lock;
  - runs the same check-and-swap and records the actor.

  Call it via `createCommandClient()`. Then remove `DATABASE_URL`, `DATABASE_CA_CERT` and the CA setup from the app runtime. The check scripts keep using `DATABASE_URL` from a developer's machine only.
- **Decision (§7 Q4):** approved: move activation to the RPC and drop the owner credential from the runtime. The same RPC also enforces R-80.

#### R-04 · Students can identify the individual Council officer behind their demerits and endorsements
- **Severity:** Major. **Area:** Privacy. **Confidence:** Confirmed in code (lead re-checked `toDemerit` and the RPC); not exercised live. **Source:** DIS-01
- **Where:**
  - `src/features/discipline/queries.ts:66-77` (`toDemerit` spreads the full row, including `issued_by` and `waived_by`) and `:178-190`
  - `src/features/discipline/contracts.ts:13-17`
  - `src/app/(portal)/student/merits-demerits-and-services/page.tsx:236-246` (passed to a client component)
  - `supabase/migrations/20261116100000_discipline_names.sql:20-37`
- **Rule:** User journeys line 1193 ("individual Council student officers are never queried or disclosed"); AGENTS §5 (RLS filters rows, not columns)
- **Problem:**
  - The "Council" label is applied only to the display fields. The raw officer UUIDs still reach the browser.
  - `florence_discipline_names` (granted to `authenticated`) returns the name of any actor on a demerit whose `student_id` is the caller, Council rows included.
  - The same applies to `merit_endorsements.submitted_by`.
- **Failure scenario:** a student reads `issued_by` from the page payload, or queries `demerits` directly. They then call `rpc('florence_discipline_names', {p_ids:[issued_by]})` with their own session and get the officer's name.
- **Fix:**
  - New migration: for students, the names RPC returns Council-row `issued_by`/`waived_by` and endorsement `submitted_by` only to Council or coordinator callers.
  - Give the student page an explicit projection without `issued_by`, `waived_by`, `incident_group_id` and `event_attendance_id`.
  - Add a test asserting the student DTO omits those fields.
  - Stored attribution is unchanged.
- **Decision (§7 Q2):** Council officer anonymity toward students is a **privacy requirement**. Severity stays Major.

#### R-05 · The student disciplinary report shows the live catalog label, not the recorded misconduct
- **Severity:** Major. **Area:** Discipline / reports. **Confidence:** Confirmed. **Source:** DIS-02
- **Where:**
  - `src/features/discipline/report-pdf.tsx:82-86`
  - `report-queries.ts:233`
  - `queries.ts:74`
  - `report-csv.ts:187-195`
  - `components/demerits-table.tsx:92-97`
  - `components/student-disciplinary-report-tables.tsx:176-200`
- **Rule:** FL-048 (catalog edits must not rewrite existing entries); FL-033
- **Problem:** `log_demerits` stores the description when the entry is logged. The ledger, CSV and PDF also show `misconduct_label`, which comes from a live catalog join. The PDF "Offence" column prints `misconduct_label ?? description`.
- **Failure scenario:**
  - "Other: left ward without endorsement" prints as just "Other".
  - Renaming "Tardiness" to "Late arrival" rewrites every historical entry in the PDF and the screen/CSV column.
- **Fix:** the PDF prints `description`. On screen and in the CSV, drop the live-label column or rename it "Current catalog option".

#### R-06 · Transfers paying older-semester obligations never appear in the default review queue
- **Severity:** Major. **Area:** Finance. **Confidence:** Confirmed. **Source:** FIN-01
- **Where:** `src/features/finance/queries.ts:822-845` (`getPendingTransferReviews`, filtered with `.eq("semester_id", …)`); `src/app/(portal)/council/(workspace)/payments/page.tsx:96,120`
- **Rule:** FL-023, FL-025
- **Problem:**
  - A transfer takes the semester of its obligations, and students may pay carryover obligations from older semesters.
  - The queue and the per-student ledger read only the selected semester, which defaults to the current one.
  - The ledger shows those carryover items as "Under review" but offers no Decide action.
- **Failure scenario:** in 2027-1st a student pays a 2026-2nd fine by transfer. The Transfers tab is empty. The submission is never decided, and it blocks cash, waiver and resubmission for those items.
- **Fix:** read pending transfers without the semester filter, or include `priorSemesterIdsFor(selected)`. Label each row with its term.

#### R-07 · Payment account instructions can't be added or edited
- **Severity:** Major. **Area:** Finance. **Confidence:** Confirmed. **Source:** FIN-02
- **Where:**
  - `src/features/finance/schemas.ts:101-132`
  - `actions.ts:575-650`
  - `components/payment-account-form-fields.tsx`
  - `components/student-transfer-wizard-dialog.tsx:911` (the wizard renders the field)
- **Rule:** FL-047 ("accounts and instructions")
- **Problem:** `payment_accounts.instructions` exists and is shown to students, but no schema, action or form writes it.
- **Fix:** add an optional, bounded `instructions` field to the create and update schemas, the actions (including the `expected` check) and the form. Update the journey.
- **Decision (§7 Q12):** don't snapshot instructions onto submissions. Students always see the current text.

#### R-08 · Zero-credit service completions are never shown to students or coordinators
- **Severity:** Major. **Area:** Services. **Confidence:** Confirmed. **Source:** SC-01
- **Where:** `src/features/discipline/queries.ts:41-46,101`; `src/features/discipline/components/disciplinary-badges.tsx:119`
- **Rule:** FL-029, FL-038; function list §4 "Service participation/completion"
- **Problem:**
  - Outside the issuer's session screen, nothing reads `service_participants`. Only credits are shown.
  - §4 requires a retained zero-credit completion, and "Completed with credit" shown next to "Credit revoked".
  - RLS already lets students read their own participant rows.
- **Failure scenario:** a student with a zero Office balance completes a duty day and is notified "Service completion was recorded. View your records." Their Conduct page shows nothing, and neither does the coordinator's view.
- **Fix:** read the student's included participant rows from ended sessions, left-joined to credits. Label each one: Completed with credit, Completed without credit, or Credit revoked.

#### R-09 · An open past-semester service session with incomplete attendance can never be ended, which blocks archiving the instructor
- **Severity:** Major. **Area:** Services. **Confidence:** Confirmed. **Source:** SC-02
- **Where:** `src/features/services/calculations.ts:57-84`; `src/features/services/components/service-session-detail.tsx:48-49`; `supabase/migrations/20261112020237_platform_admin_provisioning.sql:158,277`
- **Rule:** FL-037, FL-038, FL-011
- **Problem:**
  - The UI allows edits and exclusions only in the current semester. In a past semester it shows End only when nothing is incomplete.
  - The SQL has no current-semester rule, and there's no coordinator tool, so the screen's advice "Contact the coordinator" leads nowhere.
  - Open sessions block archiving the instructor who created them.
- **Failure scenario:** an instructor forgets one time-out and the semester changes. The session can't be ended, the student never gets credit, and the admin can't archive the instructor.
- **Fix:** drop `isCurrentSemester` from `canManageSession` for the issuer's own open sessions (the SQL already allows it). Remove the dead-end branch and message.

#### R-10 · Events can be created and charged in non-current semesters (backdating)
- **Severity:** Major. **Area:** Events. **Confidence:** Confirmed (lead checked `save_event`: it inserts `p_semester` with no current-semester check). **Source:** EVS-01
- **Where:**
  - `supabase/migrations/20261113040000_event_management_and_capture.sql:48-61`
  - `src/features/events/actions.ts:60-63`
  - `components/event-list.tsx:142`
  - `components/event-form-dialog.tsx:82`
- **Rule:** FL-006; function list §5 ("No general backdating workflow")
- **Problem:** `save_event` inserts whatever semester the browser sends. The events page offers "New event" for any semester selected in the filter. Roster commands enforce current-semester-only; events don't.
- **Failure scenario:** an Executive viewing last semester creates and publishes an event. The audience is frozen from that semester. Generation then writes fines and demerits into a closed semester, possibly after clearance was recorded there.
- **Fix:** in a new migration, `save_event` on insert requires `p_semester = f_cmd_current_semester()`. Hide "New event" unless the selected semester is current, like the roster's `canEdit`.

#### R-11 · Selfie photos can outlive their claim, the attendance lock, or a failed submission
- **Severity:** Major. **Area:** Privacy. **Confidence:** Confirmed (lead checked that `archiveEvent` updates the table directly with no claim check). **Source:** EVS-03
- **Where:**
  - `src/features/events/actions.ts:113-129` (archive), `:337-342` (`discardUpload`), `:398-410` (`sweepClaimPhotos`)
  - `supabase/migrations/20261122100000_selfie_attendance_claims.sql:284-295`
- **Rule:** Function list §5 "Selfie photo privacy" ("no photo outlives attendance locking"); FL-050; Architecture §5
- **Problem:** three paths leave photos behind, and nothing retries:
  1. Archiving an event with pending claims. Archived events never generate and are never swept.
  2. The one-time sweep at generation swallows R2 errors. The event is then locked, so the sweep never runs again.
  3. A failed `submit_attendance_claim` whose cleanup delete also fails, or a crash between upload and RPC, leaves an orphan `attendance_selfie` file. The sweep only looks at claims.
- **Failure scenario:** an event is archived with 12 photos awaiting review. Those faces stay in R2 indefinitely, against the consent text ("only until your claim is reviewed").
- **Fix:**
  - Refuse to archive while claims are pending. Move the archive into a command RPC that checks for pending claims under the event lock (this also records the actor, R-78).
  - Make the sweep retryable, for example re-run it for locked or archived events with undeleted photos on the Council events page load.
  - Include claim-less selfie files older than a few minutes in the sweep.
- **Decision (§7 Q7):** refuse the archive; officers review or reject the pending claims first.

#### R-12 · No automated database-level verification of permissions and integrity
- **Severity:** Major. **Area:** Tests. **Confidence:** Confirmed. **Source:** DB-09, FIN-03, SC-04, EVS-08 (also DIS-07)
- **Where:**
  - `supabase/migrations/20261107050430_florence_commands.sql:35-36` (the header says "Runtime PostgreSQL, ACL, rollback and two-session concurrency tests REQUIRED")
  - `scripts/check-*.mjs` (only `correct_payment`, `record_refund`, roster import and invitations)
  - No `supabase/tests`
- **Rule:** AGENTS.md §8 ("Verify critical permission and integrity behavior before releasing")
- **Problem:** the 518 tests are all pure TypeScript. Nothing exercises the rules that live only in plpgsql and triggers:
  - which role can read what under the 30 policies;
  - waiver authority;
  - archived-profile denial;
  - self-benefit blocks;
  - duplicate-settlement and pending-transfer guards;
  - refund and correction rules;
  - request-key replay;
  - service finalize and revoke;
  - clearance prerequisites;
  - selfie self-review;
  - generation blocked by pending claims.

  These functions have already been replaced 5+ times with `create or replace`, and R-25 shows a setting silently lost that way. The existing scripts also have problems:
  - they hard-code `PENDING` migrations that are already applied, so re-running them fails;
  - they connect with `ssl: "require"`, which doesn't verify the certificate, while sending the owner password.
- **Failure scenario:** a later migration silently drops a guard (for example double settlement or self-review), and no test notices.
- **Fix:** add rollback-only check scripts in the existing `check-correct-payment.mjs` style. Run them against a throwaway database or the develop DB inside a rolled-back transaction, never production:
  1. a **permission matrix**: set `request.jwt.claims` per seeded role and assert allow/deny per policy and key command;
  2. **money** (cash vs pending transfer, verify after cash, refund then resubmit, correction with a refund mismatch, same key with a different payload);
  3. **services and clearance**;
  4. **selfie claims and generation**.

  Use verified TLS with the CA file, as activation does. Empty the stale `PENDING` lists. No test framework is needed (AGENTS §8).

#### R-13 · Default Button and Input sizes are below the 44 px touch target
- **Severity:** Major. **Area:** UI. **Confidence:** Confirmed in code and seen in phone screenshots. **Source:** FE-01
- **Where:** `src/components/ui/button.tsx:22-33`, `src/components/ui/input.tsx:11`, `src/app/globals.css:179`
- **Rule:** DESIGN.md §10–11 ("44 px targets"); tokens doc (minimum tap target 44 px on mobile)
- **Problem:**
  - Button `default` is 32 px, `sm` 28 px, `icon` 32 px; Input is 32 px.
  - There are about 330 Button uses. Only about 16 override the height, and at least 23 explicitly use `sm`/`xs`.
  - The chrome itself is built to 44 px.
- **Failure scenario:** missed or wrong taps on Confirm, Waive and pager controls in dialogs and tables on phones.
- **Fix:** set a coarse-pointer or compact minimum once in the primitives: `max-md:min-h-11` on the button base and the input, `max-md:size-11` on icon sizes.

#### R-14 · Raw palette colours instead of tokens; dead `dark:` variants; status colours drift
- **Severity:** Major (broken documented rule; low urgency). **Area:** UI. **Confidence:** Confirmed. **Source:** FE-02
- **Where:**
  - Worst offenders: `src/features/clearance/components/student-clearance-view.tsx`, `students/components/import-roster-dialog.tsx`, `students/components/dashboard/student-clearance-card.tsx`, `discipline/components/disciplinary-badges.tsx:16-18,69`, `services/components/service-badges.tsx`, `events/components/event-badges.tsx:7-8`
  - Tokens: `src/app/globals.css:26-32,75-83`
- **Rule:** DESIGN.md §6 ("Use only tokens"); tokens doc "Semantic colour usage"
- **Problem:**
  - About 680 raw Tailwind palette classes are used, versus about 10 uses of the `success`/`warning`/`info` tokens.
  - There are 239 `dark:` variants, but no dark token set exists.
  - Status mappings disagree with the tokens doc: merit "Applied" is purple, Office is sky, RLE is teal, and success is emerald in some places and the token in others.
- **Failure scenario:** a token change (for example the pending contrast corrections) barely changes the screen. The same state looks different across workspaces.
- **Fix:** do this together with R-49 (shared badge). Map badge tones to tokens, then sweep out the `dark:` classes.
- **Decision (§7 Q14, delegated to the reviewer):** no new brand colours. Sky, teal and purple are not in the palette, and DESIGN.md allows only tokens.
  - Merit "Applied" uses **tertiary**, as the tokens doc already says.
  - Office uses the **tertiary container** and RLE the **primary container** (apricot). Both chips always carry their text label, so the colour is decorative, as the tokens doc's decorative-colour rule requires.
  - Add an "Office / RLE bucket" row to the tokens doc's semantic colour table.

#### R-15 · README and architecture give Supabase CLI commands that CLI 3.x rejects
- **Severity:** Major. **Area:** Docs. **Confidence:** Confirmed (`supabase --help`, CLI v3.5). **Source:** DOC-01, DB-11
- **Where:** `README.md:292-299,314`; `docs/Florence_Architecture.md:195`. Both contradict `AGENTS.md:183-186`.
- **Problem:** the docs use `migration list --linked`, `db push --linked [--dry-run]` and `gen types typescript --linked`. CLI 3.x has no `--linked`; commands are local by default and use `--remote`.
- **Failure scenario:** a new developer's dry-run or type generation fails. A hand-fixed command without `--remote` targets a local database that doesn't exist, and the push then happens without a dry-run.
- **Fix:** switch to `--remote` (`gen types --lang=typescript --remote --schema public`). Better, make AGENTS §6 the single owner of the CLI commands and link to it from README and the architecture.

#### R-16 · The env template and README miss required variables and list unused ones
- **Severity:** Major. **Area:** Docs. **Confidence:** Confirmed. **Source:** DOC-02, AZ-06
- **Where:**
  - `.env.example`
  - `README.md:64-84,131-171`
  - `src/features/semesters/activation.ts`
  - `src/server/email/smtp.ts:10`
  - `src/server/storage/r2.ts:8`
  - `src/features/auth/recovery-intent.ts:8-12`
- **Problem:**
  - Missing from the template: `DATABASE_URL`, `DATABASE_CA_CERT`, `AUTH_RECOVERY_INTENT_SECRET`.
  - README never names `R2_*` or `MAILTRAP_*`.
  - `BREVO_*` and `R2_ACCOUNT_ID` are listed but never read.
  - `.env.example:44` says no term allowlist exists, but `20261111143443_restrict_semester_terms.sql` adds one.
  - README says "only the original four" seed passwords; there are nine.
  - If `AUTH_RECOVERY_INTENT_SECRET` is unset, recovery cookies are signed with `SUPABASE_SECRET_KEY`. One secret does two jobs, and rotating the service key breaks recoveries in progress.
- **Failure scenario:** a fresh setup from the template can't activate a semester, invitations record `failed`, and recovery cookies are signed with the service key.
- **Fix:**
  - Complete the template, marking optional variables and adding a commented `NODE_EXTRA_CA_CERTS`.
  - Remove or mark the unused variables.
  - Add a README table: variable → needed for → server-only or public.
  - Require `AUTH_RECOVERY_INTENT_SECRET` in production.
- **Decision (§7 Q13):** production SMTP is deferred; it isn't needed yet. Do everything above now and leave `MAILTRAP_*` as the mail variables. Mark `BREVO_*` as unused in the template. The SMTP choice is tracker row R-16a.

#### R-17 · The schema doc header contradicts itself and links to a deleted Markdown schema
- **Severity:** Major. **Area:** Docs. **Confidence:** Confirmed. **Source:** DOC-03
- **Where:** `docs/database/schema.dbml:1,6`; `docs/Project_Florence_User_Journeys.md:5,379`; `docs/Florence_Architecture.md:104`
- **Rule:** AGENTS §1, §8 (one canonical DBML)
- **Problem:**
  - DBML line 1 says "current Markdown remains authoritative" and names the deleted `Project_Florence_Schema.md` v0.5 as its source.
  - The journeys link to that deleted file.
  - The architecture links to `database/florence.dbml`, which doesn't exist.
  - Journey section numbers come from the old Markdown and are wrong (line 379 cites 8.3/8.4; the DBML has 9.1/9.2).
- **Failure scenario:** an agent reads the header and recreates or searches for the Markdown schema, ending up with two competing contracts.
- **Fix:** a one-line DBML header ("DBML is canonical; migrations are executable"). Fix both links, and fix or drop the section numbers.

#### R-18 · Nothing documents environments, branches, deployment or the planned production database; `supabase/.temp` is tracked
- **Severity:** Major. **Area:** Docs / process. **Confidence:** Confirmed (absent). **Source:** DOC-04 (also DB and DOC out-of-scope notes)
- **Where:** README (no such section); architecture §1, §7; tracked `supabase/.temp/project-ref`, `linked-project.json`, `pooler-url`, `cli-latest`
- **Problem:** no doc says any of these:
  - the linked project is the develop database;
  - `develop` is the integration branch and `main` the release branch;
  - a production project tied to `main` is planned;
  - how Vercel env vars, Auth redirect URLs, SMTP and R2 differ per environment.

  The `scripts/check-*.mjs` scripts are undocumented. Because `.temp` is tracked, every clone inherits a project link without saying which environment it is.
- **Failure scenario:** once production exists, someone links it to try a change, and `db push --remote` applies unreleased develop migrations to production.
- **Fix:**
  - Add a README section "Environments and release" covering:
    - environment → branch → Supabase project (by role) → Vercel target;
    - the promotion rule: develop first; production only from `main`, with approval;
    - per-environment Auth, SMTP and R2 settings;
    - "confirm the linked project before any `--remote` command";
    - what the check scripts do.
  - `git rm --cached -r supabase/.temp` and add it to `.gitignore`.

### 5.3 Minor

#### Security and authorization

**R-19 · Raw database and infrastructure error text reaches the browser.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** AZ-02, FIN-06
- **Where:**
  - `src/features/events/actions.ts:47,84,103,122,147,173,218,224,255,270,305,329,383,424`, and `failure()` returns `err.message`
  - `src/features/finance/actions.ts:111,130,181,203,250,272,308,322,374,392,436,454,523,550`
  - `src/features/finance/queries.ts:153`
  - `src/features/semesters/service.ts:94`
- **Problem:** constraint names, "permission denied for function …", "Supabase service-role client configuration is missing" and "R2 upload failed (403)" reach the user. The last one is reachable from a student's selfie submit.
- **Fix:** use the discipline pattern: a `[match, message]` allowlist with a generic fallback. `failure()` returns a generic message for anything other than `AccessDeniedError`.

**R-20 · The attendance import preview lets any Council role check whether a university number exists.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** AZ-05, EVS-16
- **Where:** `src/features/events/actions.ts:219-230`
- **Problem:** Representatives can call it. It looks up any `university_id` with the service role and distinguishes "No student has this university number" from "Not a participant of this event". FL-012 says the number isn't secret, which limits the impact.
- **Fix:** return one generic "not a participant" message for callers who aren't Executive or Operations, or limit the lookup to the event audience.

**R-21 · Council officers can edit their own name and email through the roster.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** AZ-04
- **Where:** `supabase/migrations/20261112140101_roster_commands.sql:107-112`
- **Rule:** FL-004 (no general self-editing of protected identity)
- **Problem:** only the officer's own year level and academic status are blocked.
- **Fix:** in the R-02 migration, raise when `p.id = p_actor` and any name or email field changes.

**R-22 · Representatives can read every attendance row and claim, including locked events, by querying the table directly.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** EVS-13
- **Where:** `supabase/migrations/20261114091446_rls_helper_initplan.sql:28-30`; compare `20261113080000_event_attendance_roster.sql:167-170`
- **Rule:** Function list §2 (Representatives get the minimal lookup only)
- **Problem:** `florence_event_attendance` limits Representatives to open events, but the `attendance_read` policy admits any Council member for every row. Claim reads are equally broad.
- **Fix:** restrict the Representative branch of the policy to unlocked, unarchived events (new migration), or document that the limit is UI-only.

**R-23 · Unused RPCs are still granted, and some are more permissive than the shipped rules.**
- **Severity:** Minor. **Confidence:** Confirmed (no `src/` call sites). **Source:** DB-05, EVS-12
- **Where:**
  - `20261107050406_florence_access_integrity.sql:72-113,592-609,635-648`
  - `20261107050430_florence_commands.sql:249-303`
  - `20261113030000_roster_invitations.sql`
- **Problem:**
  - Browser-callable: `florence_student_directory`, `florence_attendance_lookup` (any Representative can list the participants of any event, including locked ones), `florence_provisioning_directory`, `florence_invitation_statuses`.
  - service_role: `capture_event_attendance` overwrites recorded times and bypasses the duplicate checks; `prepare_event_capture` lets a Representative-level actor freeze an event.
- **Fix:** revoke or drop the six functions in a forward migration.

**R-24 · Default privileges still auto-grant new public objects to anon and authenticated; `invitation_deliveries` keeps TRUNCATE.**
- **Severity:** Minor. **Confidence:** Confirmed live (`pg_default_acl` and table grants). **Source:** DB-03, DB-04
- **Where:** live default ACLs; `supabase/migrations/20261114010000_invitation_deliveries.sql:13`
- **Problem:**
  - Safety depends on every future migration remembering RLS and its revokes.
  - service_role holds TRUNCATE, TRIGGER, REFERENCES, DELETE and UPDATE on the insert-only delivery log. TRUNCATE skips the `append_only` trigger.
- **Fix:** one migration that does both:
  - `alter default privileges for role postgres in schema public revoke all on tables, functions, sequences from anon, authenticated;`
  - `revoke truncate, trigger, references, delete, update on public.invitation_deliveries from service_role;`

  Also add an RLS/ACL item to the PR checklist.

#### Database correctness

**R-25 · Several commands lost their pinned `TimeZone=UTC`, so retry identity depends on the session time zone.**
- **Severity:** Minor (latent). **Confidence:** Confirmed live (`proconfig`). **Source:** DB-02
- **Where:** `20261120110000_cash_payment_pending_transfer_guard.sql:9-11`, `20261120100000_obligation_waiver_notice.sql`, `20261124110000_correct_payment_guards.sql`, `20261117100000_transfer_duplicate_guards.sql`
- **Affected:** `record_cash_payment`, `waive_obligation`, `correct_payment`, `submit_transfer_payment`, `import_event_attendance`, `register_file`
- **Problem:** `create or replace` dropped the setting. `record_cash_payment` stores `received_at` in its request payload, so `f_cmd_begin`'s JSONB equality depends on the connection's time zone.
- **Failure scenario:** the time zone changes between a call and its retry. The identical retry is refused with "Request key reused with different command…".
- **Fix:** a forward migration running `alter function … set TimeZone='UTC'` for every service_role command missing it. Add a check for this to R-12.

**R-26 · `save_event` has no request key, so a retry creates a duplicate event.**
- **Severity:** Minor. **Confidence:** Confirmed at the database level (the app's double-submit guard was not checked). **Source:** DB-07
- **Where:** `supabase/migrations/20261113040000_event_management_and_capture.sql:8-80`
- **Failure scenario:** two identical drafts. If both are published, students get duplicate fines and demerits.
- **Fix:** add `p_key` with `f_cmd_begin`/`f_cmd_finish` on the create branch. Combine with R-10 in one migration.

**R-27 · A fresh database has no "Other" misconduct option, and the app can't create one.**
- **Severity:** Minor, but it **affects the new production project**. **Confidence:** Confirmed in code. **Source:** DIS-05
- **Where:** `20261113100000_misconduct_catalog_commands.sql:23-34,52-81`
- **Problem:** the seed runs only if an active Platform Admin exists at migration time, and `save_misconduct_option` always inserts `is_other=false`.
- **Failure scenario:** in the production project, migrations run before the admin exists. Instructors can then never log an "Other" demerit (FL-033, FL-048).
- **Fix:** create Other when none is active, in a forward migration or a documented provisioning step. Check the develop DB with `select * from misconduct_catalog where is_other`.

**R-28 · The schema docs omit the command-receipt schema and about 15 RPCs; the diagram is missing a table.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** DB-08, DOC-11
- **Where:** `docs/database/schema.dbml`, `docs/database/schema.dbdiagram`
- **Problem:**
  - Undocumented: `f_cmd_private.settings` and `f_cmd_private.requests` (the idempotency contract).
  - Not named anywhere: `log_demerits`, `award_merits`, `endorse_merit`, `decide_merit_endorsement`, `confirm_clearance`, `create_service_session`, `set_service_participants`, `revoke_service_credit`, `prepare_event_capture`, `faculty_archive_preview`, `florence_student_directory`, `florence_attendance_lookup`, `florence_instructor_choices`, `florence_provisioning_directory`, `florence_event_attendance_counts`.
  - The dbdiagram is missing `event_attendance_claims` (32 vs 33 tables).
  - The DBML has two `### 16.8` headings.
- **Fix:** add short entries. Regenerate the diagram, or delete it and rely on dbdocs, and say which in README.

#### Business rules and data

**R-29 · Archived students are blocked as recipients on some routes but not others.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** DIS-03
- **Where:**
  - Not blocked: `src/features/discipline/actions.ts:107-151,169-225`; the pickers in `faculty/my-merits-and-demerits/page.tsx:73-76,96-99`; `decide_merit_endorsement`
  - Blocked: `actions.ts:268-275,825-844`; `faculty/external-ci-records/page.tsx:30`
- **Fix:** reuse `findArchivedRecipientIds` in both Faculty actions, filter the pickers, and refuse archived students in `decide_merit_endorsement` (new migration).
- **Decision (§7 Q5):** archived students are blocked on every recipient route.

**R-30 · A corrected payment shows the correction time as its submitted/recorded time and moves in the history.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** FIN-04
- **Where:** `supabase/migrations/20261124110000_correct_payment_guards.sql:75-82`; `src/features/finance/payment-record.ts:71`; `components/student-payment-history-table.tsx:202`; `queries.ts:334`
- **Rule:** FL-028, AGENTS §7
- **Fix:** carry the root record's `submitted_at` in `original_decision`, and use it for display and sorting.

**R-31 · Transfers show no stable receipt number; the visible ID changes after a correction.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** FIN-08
- **Where:** `src/features/finance/payment-record.ts:69-71,93`
- **Fix:** show "Receipt no." (`receipt_id`) for every current receipt record, not only cash.

**R-32 · The Fees & fines page reads data before the WorkspaceShell gate; the in-page access notices are unreachable.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** FIN-07
- **Where:** `src/app/(portal)/council/(workspace)/fees-and-fines/page.tsx:42-46`; `payments/page.tsx:51-66`; `payment-accounts/page.tsx:35-55`
- **Rule:** AGENTS §4 (WorkspaceShell is the gate)
- **Problem:** a Representative gets PortalError (42501) instead of not-found. No data leaks.
- **Fix:** gate before the reads, and delete the unreachable notices.

**R-33 · Unreferenced transfer-proof uploads accumulate.**
- **Severity:** Minor. **Confidence:** Likely (`uploadFile` was not read for limits). **Source:** FIN-09
- **Where:** `src/features/finance/actions.ts:853-880`; `components/student-transfer-wizard-dialog.tsx:515-545`
- **Problem:** every replaced image or abandoned wizard leaves a `payment_proof` object that nothing references.
- **Fix:** cap unreferenced proofs per student, or sweep stale ones. The cleanup can share code with R-11.

**R-34 · Roster import applies to the semester that is current at apply time, not the one previewed.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** EVS-10
- **Where:** `20261114020000_roster_import_email_case.sql:57-61`; `src/features/students/service.ts:131-157`
- **Failure scenario:** another officer activates a new semester between preview and Import, and 300 students are enrolled in the wrong semester.
- **Fix:** pass the previewed semester ID, include it in the request payload, and refuse if it no longer matches the current semester.

**R-35 · Roster import silently ignores a changed email for an existing student.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** EVS-11
- **Where:** `20261114020000_roster_import_email_case.sql:200-220` (`coalesce(profiles.email, …)`)
- **Fix:** report a different non-null email for an existing student as a conflict in the preview. Email corrections go through the single-student edit, which applies the R-02 rules.
- **Decision (§7 Q3):** see R-02. An import never changes an existing student's email.

**R-36 · Formulas can be injected through the roster fix-up CSV.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** EVS-09
- **Where:** `src/features/students/csv.ts:367-382`
- **Problem:** cells are quoted for commas, quotes and newlines only. The `issue` column embeds stored names.
- **Fix:** reuse the formula guard from the discipline report CSV (prefix `= + - @`, tab and CR with `'`). Move it into one shared CSV helper.

**R-37 · Service and discipline list reads aren't paged and silently stop at the API row cap.**
- **Severity:** Minor. **Confidence:** Confirmed that they are unpaged; the cap is likely 1000. **Source:** SC-03, DIS-04
- **Where:** `src/features/services/queries.ts:84-97,184-200`; `src/features/discipline/queries.ts:301-313`
- **Fix:** wrap them in `allRows(...)` with a stable `.order("id")`, like the other ledger reads.

**R-38 · Write actions don't revalidate every page they change.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** FIN-05, DIS-06, EVS-07, SC-05
- **Rule:** AGENTS §4 "Caching and freshness"
- **Where and what to add:**
  - `finance/actions.ts:507` (publish): add payments, clearance and reports.
  - `finance/actions.ts:115,188,257` (fine definitions): add `/council/events`.
  - Payment commands (`finance/actions.ts:1082,1176,1251,1352,1503`): add `/council/reports`.
  - `discipline/actions.ts:143,217`: add the external-CI list plus `/faculty/academic-clearance`.
  - `events/actions.ts:308` (generate): add fees, payments, conduct and reports.
  - `semesters/service.ts:141-142,194-197`: use `revalidatePath("/council","layout")`, plus the student and faculty layouts on activation.
  - `clearance/actions.ts:76,117`: add `/student/clearance` and the faculty clearance paths.
- **Fix:** add the missing calls.

**R-39 · Invitation and cancel actions send no client request key.**
- **Severity:** Minor. **Confidence:** Likely (noted by the events reviewer; not traced end to end). **Source:** EVS out-of-scope note
- **Where:** `src/features/students/actions.ts:341-347`
- **Rule:** Architecture §5 ("a retried command never sends a second email")
- **Fix:** confirm. If a retry can send a second email, pass a stable request key from the dialog, as the payment dialogs do.

#### Frontend behaviour

**R-40 · The notification list never takes fresh server data.**
- **Severity:** Minor. **Confidence:** Likely. **Source:** EVS-05
- **Where:** `src/features/notifications/components/notification-list.tsx:21-22`
- **Problem:** `useState(initialNotifications)` copies the props once. A revalidated or revisited render shows the old list while the header badge has gone up.
- **Fix:** keep only optimistic read IDs in state and derive the list from props (or use `useOptimistic`).
- **Confirm:** a new notice, then a link revisit after 30 s.

**R-41 · The QR station double-counts and shows a stale "Recent" list when the preserved route comes back.**
- **Severity:** Minor. **Confidence:** Likely. **Source:** EVS-06
- **Where:** `src/features/events/components/qr-scan-station.tsx:59-60,212-213`
- **Rule:** AGENTS §4 (preserved pages)
- **Fix:** reset `recorded`, `recent` and `started` when `summary` changes, or key the station by the render time.

**R-42 · Notification relative time is computed during render.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** FE-11
- **Where:** `src/features/notifications/components/notification-card.tsx:11-32`
- **Problem:** risks a hydration mismatch, and the value freezes on preserved pages ("Just now" for a 10-minute-old item).
- **Fix:** pass the server's `now` as a prop, or show the absolute Manila time.

**R-43 · `fine-definition-list` formats dates without Asia/Manila.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** FE-05
- **Where:** `src/features/finance/components/fine-definition-list.tsx:33-39,145`
- **Rule:** AGENTS §7
- **Problem:** server (UTC) and browser render different dates around midnight Manila time, with a hydration warning.
- **Fix:** use `formatManilaDate` from `lib/manila-date.ts`.

**R-44 · `RefreshButton` is missing on screens that show other people's changes.**
- **Severity:** Minor. **Confidence:** Confirmed by grep. **Source:** FE-08, EVS-14
- **Where:** student Fees & fines, student Events (where the time-in window is also computed from the render time), student Notifications, the student Conduct (non-report) view, and the Council events list and Representative events.
- **Rule:** AGENTS §4 "Caching and freshness"
- **Fix:** render `<RefreshButton renderedAt=…>` as on `student/clearance`. In Events, compute the time window from a client clock.

**R-45 · No `not-found.tsx` or `global-error.tsx` anywhere.**
- **Severity:** Minor. **Confidence:** Confirmed in the browser pass: wrong-destination pages render Next's bare "404: This page could not be found." **Source:** FE-09, BR
- **Where:** `src/app/` (absent)
- **Rule:** Architecture §3 ("Add loading, error and not-found screens where needed")
- **Fix:** add a branded `app/not-found.tsx` with a way back, workspace-level `not-found.tsx` files that render inside the chrome, and a minimal `global-error.tsx`.

**R-46 · The browser tab title is "Project Florence" on every page.**
- **Severity:** Minor. **Confidence:** Confirmed (browser pass; only root metadata exists at `src/app/layout.tsx:7`). **Source:** BR-01
- **Rule:** AGENTS §4 verify step ("page title … match the URL"); WCAG 2.4.2
- **Failure scenario:** a Council officer with three tabs, or the Back history, can't tell pages apart. Screen readers announce the same title on every page.
- **Fix:** a root `title.template` (`"%s · Florence"`), with the label derived per page from the navigation list (for example `generateMetadata` beside WorkspaceShell).

#### Code consistency

**R-47 · Semester selection is hand-copied in about 11 pages, although a helper exists.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** FE-06
- **Where:**
  - `council/(workspace)/{clearance,events,fees-and-fines,payments}/page.tsx`
  - `student/{page,clearance,events,fees-and-fines}/page.tsx`
  - `faculty/service-sessions/page.tsx`
  - `clearance/components/faculty-clearance-page-content.tsx:29`
  - The helper: `src/features/semesters/schemas.ts:17`
- **Rule:** AGENTS §4 ("never copy its checks into a page")
- **Fix:** export one `selectedSemesterFor(access, workspace, semester)` from the shell logic and call it everywhere.

**R-48 · Date, peso and "today in Manila" helpers are duplicated.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** FE-04
- **Where:**
  - Local copies in `discipline/components/apply-merits-flow.tsx:39-45`
  - Four finance list components, each with its own currency formatter, although `finance/calculations.ts:13-33` exports `formatPhp`
  - `events/components/*`, `reports/pdf.tsx:18`
  - `getTodayManila` twice (`discipline/calculations.ts:43`, `services/calculations.ts:14`)
  - About 40 ad-hoc `Intl.DateTimeFormat` instances, with mixed `en-US`/`en-PH` locales
- **Fix:** move `getTodayManila` and the peso formatter into `lib/`, then use `lib/manila-date.ts` and `formatPhp` everywhere. R-43 is one copy that has already drifted.

**R-49 · No shared status badge: 8+ hand-rolled implementations.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** FE-03
- **Where:** discipline, services, events, students (2), access, clearance (2) and finance badges; `statusStyles` in two import dialogs. The Office/RLE mapping alone appears in 11 files.
- **Rule:** DESIGN §1.5; AGENTS §3
- **Fix:** promote `event-badges.tsx`'s `Badge({tone})` to `components/ui/badge.tsx` with token tones, and map the feature states onto it. This also fixes R-14.

**R-50 · The shared pager lives in the discipline feature, and four tables re-implement it.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** FE-07
- **Where:**
  - `src/features/discipline/components/table-controls.tsx`, imported by events, finance, reports and students
  - Copies: `clearance/components/candidate-table.tsx`, `faculty-candidate-table.tsx`, `finance/components/student-obligations-table.tsx`, `student-payment-history-table.tsx`
- **Fix:** move it to `components/ui/table-controls.tsx` and replace the copies.

#### Documentation

**R-51 · The function list and navigation map call shipped behaviour proposed, deferred or excluded.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** DOC-05
- **Where:** function list FL-019 (`:133`), FL-045 (`:205`), §6 Q9; navigation map `:89`
- **Problem:**
  - PDF reports "remain a proposal" but have shipped.
  - Feedback wording and window are "deferred", but the code fixes questions v1 and a 7-day window (`events/feedback.ts:10-23`).
  - Notification read state is "not included", but mark-read actions exist.
- **Fix:** describe all three as shipped V1 behaviour in the function list and navigation map.
- **Decision (§7 Q6):** the client approved PDF reports, notification read state and the fixed 7-day feedback form.

**R-52 · The architecture's project tree and test conventions don't match the repository.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** DOC-06, FE-10
- **Where:** `docs/Florence_Architecture.md:17-82,94-106,159-166,271-308`
- **Problem:**
  - The tree lists items that don't exist: `config.toml`, `seed.sql`, `supabase/tests/`, `tests/e2e/`, `src/app/api/`.
  - It omits `features/misconduct`, `src/hooks`, `scripts/`, `DESIGN.md` and `AGENTS.md`.
  - §7 prescribes test folders that don't exist. The real convention is colocated `*.test.mjs` files plus `scripts/check-*.mjs`.
  - The client table omits the activation connection (R-03).
  - A blank line breaks the docs table.
  - Handoff-era wording remains.
- **Failure scenario:** an agent follows §7 and adds a test framework, which AGENTS §8 forbids.
- **Fix:** show the real tree, describe the real test convention, document or remove the third connection, and delete the empty `src/api/`.

**R-53 · README has several stale or wrong statements.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** DOC-07
- **Where:** `README.md:41-58,158-164,169,180,255-257`; `AGENTS.md:9-22`
- **Problem:**
  - The tree shows `config.toml`, and the tree and docs table omit DESIGN and AGENTS.
  - "/invitation explains acceptance is unavailable" and "workspace pages remain placeholders" are false.
  - Postgres.js is called a development dependency; it is a runtime one.
  - `npm test` and the check scripts are never mentioned.
  - Node 24+ is required, but there's no `engines` field and `@types/node` is ^20.
  - The AGENTS §1 source table omits the journeys.
- **Fix:** correct each item. List `npm test`, `eslint` and `tsc --noEmit` as the standard checks.

**R-54 · User journeys are missing for 15 functions, including the most permission-sensitive flows.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** DOC-08
- **Where:** `docs/Project_Florence_User_Journeys.md`
- **Problem:**
  - No journey for FL-001–011, 013, 016, 019 or 020.
  - FL-040 appears only in body text.
  - Author names are inconsistent.
- **Fix:** write journeys first for FL-001/011 (invitation and provisioning), FL-010 (Council membership), FL-007/008 (roster and invitations), FL-013/016–018 (events and consequences) and FL-040. Use full author names.

**R-55 · The same rules are written in several docs and have already drifted.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** DOC-12
- **Where:** AGENTS §4/§6/§7; architecture `:118,:195,:207`; `README.md:330-373`; DESIGN §7; tokens doc Motion section
- **Problem:**
  - The architecture says workspaces "re-export" `ContentLoading`/`PortalError`, which AGENTS forbids (the code is right).
  - The CLI flags differ (R-15).
  - Sidebar collapse is 400–450 ms in DESIGN and 300 ms in the tokens doc.
  - A stray waiver sentence ends the architecture's selfie section.
- **Fix:** give each rule one owner (CLI → AGENTS §6; caching → architecture §3–4 with only the checklist in AGENTS; domain rules → function list) and link to it from the others.

**R-56 · The task tracker is stale and contradicts itself.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** DOC-09
- **Where:** `docs/Project_Florence_Task_Tracker - Task Tracker.csv`, `docs/Project_Florence_Tasks_By_Developer_And_Route.md` (both untracked)
- **Problem:** the header says 64 tasks and 9 done. The rows say 10 Done, 2 Ready, 1 Ongoing and 51 Backlog. In reality everything through PR #48 is merged.
- **Fix:** don't commit it. The first-pass tasks are all merged, and the enhancement tracker in this folder replaces it for review work. Keep the old tracker local-only as history.
- **Decision (§7 Q15):** review documents live in `docs/review/`.

**R-57 · Plan docs have stale status lines, and their deferred items aren't tracked anywhere.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** DOC-10
- **Where:**
  - `Florence_Selfie_Attendance_Plan.md:3-6` says "Nothing here is implemented".
  - `Florence_UI_Revamp_Plan.md:3` says "uncommitted".
  - `Florence_Shell_And_Instant_Return_Plan.md:6` says step C isn't implemented, but `next.config.ts:13` already sets it.
  - `Florence_Post_V1_Navigation_Plan.md:9-38` describes the old loading behaviour.
- **Problem:** deferred items (`getClaims`, a single access RPC, `"use cache: private"`, nested detail routes, manifest) live only in these local files.
- **Fix:** correct or drop the stale status lines, and keep the plans local-only. Add each deferred item to the enhancement tracker as a `Post-V1` row, so the backlog is tracked in git.
- **Decision (§7 Q15):** review documents live in `docs/review/`; the plan docs stay local-only for now.

#### Tests

**R-58 · Council reports have no tests.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** DIS-07
- **Where:** `src/features/reports/queries.ts`, `csv.ts`, `download.ts`; `src/features/discipline/report-download.ts`
- **Fix:** add `node:test` cases for:
  - `serializeCouncilReportCsv` (escaping, total row);
  - a pure merge helper extracted from `getCouncilReport` (row sums equal totals);
  - the 401/403/400 branches;
  - the student projection after R-04.

**R-59 · Services have one test file for 6k lines.**
- **Severity:** Minor. **Confidence:** Confirmed. **Source:** lead (size table)
- **Where:** `src/features/services/`
- **Problem:** the SQL side is covered by R-12. TS-side risk is concentrated in `calculations.ts`, which R-09 changes.
- **Fix:** add focused tests when fixing R-08 and R-09.

### 5.4 Nit

| ID | Finding | Where | Fix | Source |
|---|---|---|---|---|
| R-60 | Semester actions throw on denial instead of returning a result, so users see the error page | `src/features/semesters/actions.ts:5-30` | Catch `SemesterServiceError` and return `{success:false}` | AZ-07 |
| R-61 | `archivePreviewAction` has no zod check (safe today) | `src/features/access/provisioning-actions.ts:35-37` | `z.string().uuid()` | AZ-08 |
| R-62 | A dev fixture UUID is baked into the semester term constraint; develop runs on "Development Seed" | `20261111143443_restrict_semester_terms.sql` | Retire it by forward migration before production | DB-10 |
| R-63 | `roster_imports` is dead structure (0 rows, no writer) | `20261107050324_florence_structure.sql:150` | Record imports there, or document or drop it | DB-12 |
| R-64 | Duplicated report download handlers; dead "dual-role instructor" code and journey wording (the schema forbids that combination) | `discipline/report-download.ts` vs `reports/download.ts`; `discipline/queries.ts:452-458`; `services/calculations.ts:28`; journeys `:650,659,702,882,948` | One shared helper; remove the dual-role merge and wording | DIS-08, SC-06 |
| R-65 | Re-saving an excluded participant overwrites the original `excluded_at`/`excluded_by` | `20261107050430_florence_commands.sql:843-849` | `coalesce` to the existing values (new migration) | SC-07 |
| R-66 | Finance cleanups: stale `as never` cast, float preview total, student ID validated with the semester schema, last-writer-wins definition edits, wrong QR comment, unused `waived_at` | `finance/queries.ts:134,213,780`; `actions.ts:140-206,333-395,750,944` | As listed | FIN-10 |
| R-67 | `merit_received` is labelled "Merit Endorsed" but direct awards raise it too | `src/features/notifications/contracts.ts:47` | "Merit Received" | EVS-15 |
| R-68 | Instructors receive invitation state from `florence_roster` | `20261114010000_invitation_deliveries.sql:165-209` | Null those columns unless `council()` | EVS-17 |
| R-69 | A failure loading semesters shows an empty list | `council/(workspace)/semesters/page.tsx:21-26` | Show an error state | EVS-18 |
| R-70 | Spacing and type off the DESIGN scale: about 720 half-step utilities, `text-[11px]` ×169, `font-bold` ×5, hand-rolled headings; money set in `font-mono` (44 files) instead of `tabular-nums` | `src/features/*/components` | Clean up opportunistically, starting with `font-bold` and the mono amounts | FE-12, BR-02 |
| R-71 | Landmarks: `<main>` contains the header, PortalError nests a second `<main>`, and preserved pages duplicate `id="page-title"` | `components/ui/sidebar.tsx:305-313`, `layout/portal-error.tsx:17`, `layout/workspace-shell.tsx:52` | `div role="alert"`; drop the id | FE-13 |
| R-72 | `document.getElementById` used to open the file picker (works, but the pattern is banned) | `students/components/import-roster-dialog.tsx:276,325` | `useRef` | FE-14 |
| R-73 | Dead files: 17 `.gitkeep` files, the empty `src/api/`, an unused `ui/alert.tsx`, `getActiveFeeDefinitions`, `phDateFormatter`, create-next-app SVGs | various | Delete them, or use `Alert` | FE-15 |
| R-74 | The `shadcn` CLI is a runtime dependency for one CSS import | `package.json`, `globals.css:3` | Move it to devDependencies or vendor the CSS | FE-16 |
| R-75 | Portal loading draws a sidebar skeleton for pages that have none (QR station, Representative view, `/account`) | `src/app/(portal)/loading.tsx` | A minimal `loading.tsx` for `council/(station)` | FE-17 |
| R-76 | The navigation map puts FL-026 under Fees & fines (it lives in Payments) and shows one "Clearance" item (the code has Academic/RLE) | navigation map `:44,105-106` | Correct it | DOC-13 |
| R-77 | Stale doc version headers; an orphan table header in the tokens doc; the tokens doc proposes a dark theme against DESIGN's light-only; no colour mapping for claim states; handoff wording | architecture `:3`; tokens `:3,17,98-101`; function list; navigation map | Bump versions on edit, add a claim-status row, drop the handoff wording | DOC-14 |
| R-78 | `archiveEvent` and fee/fine definition edits write tables directly and record no actor | `events/actions.ts:113-129`; `finance/actions.ts:140-279` | Record `archived_by`/`updated_by`, or move them to RPCs if attribution matters. The event archive moves to an RPC with R-11. | AZ out-of-scope |

### 5.5 From the team's decisions

These came from reviewers' open questions rather than defects in the code. The team's answers (§7) turned them into work.

**R-79 · Clearance can be confirmed for a semester other than the current one.**
- **Severity:** Minor. **Area:** Services / clearance. **Confidence:** Confirmed (`confirm_clearance` checks enrollment only, through `f_cmd_student(p_student, p_semester)`). **Source:** SC open question
- **Where:** `supabase/migrations/20261107050430_florence_commands.sql` (`confirm_clearance`); the Council and Faculty clearance pages
- **Problem:** any semester the student is enrolled in is accepted, including a future one.
- **Fix:**
  - New migration: `confirm_clearance` refuses unless `p_semester = f_cmd_current_semester()`.
  - The clearance pages show confirm controls only for the current semester. Past semesters stay read-only.
- **Decision (§7 Q9, delegated to the reviewer):** current semester only. Unresolved records roll over into the current semester, so clearing an earlier one is never needed.

**R-80 · An older semester can be re-activated.**
- **Severity:** Minor. **Area:** Semesters. **Confidence:** Confirmed. **Source:** EVS open question
- **Where:** `src/features/semesters/activation.ts:24-44` (accepts any target)
- **Failure scenario:** an officer re-activates last semester by mistake. New events, roster changes and payments then land in a closed semester, possibly after clearance was recorded there.
- **Fix:** the `activate_semester` RPC from R-03 refuses any target that isn't newer than the current semester (compare `academic_year_start`, then the term order). The activation picker lists only newer semesters. A mistaken activation is corrected by a Platform Admin in SQL; write that procedure in the README.
- **Decision (§7 Q9, delegated to the reviewer):** activation only moves forward.

**R-81 · Changing a password leaves the account's other sessions signed in.**
- **Severity:** Minor. **Area:** Authorization. **Confidence:** Confirmed. **Source:** AZ open question
- **Where:** `src/features/account/actions.ts:10` (`changePassword`); compare `completePasswordRecovery` in `src/features/auth/actions.ts`, which signs out globally
- **Failure scenario:** someone using a stolen or forgotten session stays signed in after the owner changes the password.
- **Fix:** after a successful update, call `signOut({ scope: "others" })` and keep the current session. The success message says other devices were signed out.
- **Decision (§7 Q16):** yes, sign out other sessions.

**R-82 · An officer's own row makes the whole roster import fail.**
- **Severity:** Minor. **Area:** Students. **Confidence:** Confirmed. **Source:** EVS open question
- **Where:** `supabase/migrations/20261114020000_roster_import_email_case.sql:122-124,256`
- **Problem:** Council officers are students too, so their row is in the class list. The import marks it invalid ("You cannot enroll yourself in the roster"), and apply refuses any file with an invalid row. Another officer has to remove the row and enroll them separately.
- **Fix:** new migration. In the existing-profile branch, the actor's own row may create, re-enroll or keep their enrollment. A row that would change the actor's own year level or academic status becomes a conflict, the same self-edit rule as `roster_update_student` (and R-21). Keep refusing a new-student row that reuses the actor's email.
- **Decision (§7 Q16):** officers may import their own enrollment.

**R-83 · The selfie consent notice is still marked as draft, and its storage line is incomplete.**
- **Severity:** Minor. **Area:** Events / privacy. **Confidence:** Confirmed. **Source:** lead; §7 Q8
- **Where:** `src/features/events/schemas.ts:74-86`; function list `:253`
- **Problem:**
  - The code comment says "Draft wording", and the function list says the client still has to approve it. The client has approved it.
  - "Stored … only until your claim is reviewed" leaves out that photos are also deleted when attendance locks, and, after R-11, can't outlive an archive.
- **Fix:**
  - Drop the draft comment. In the function list, say the approved notice is the versioned text in code.
  - Polish the wording without changing its meaning. Any wording change needs a new `SELFIE_CONSENT_VERSION`; earlier claims keep theirs. Proposed text:

    | Heading | Text |
    |---|---|
    | Purpose | Your photo is used only to verify your attendance at this event, and for nothing else. |
    | Who sees it | Only you and the Council Executive, Operations and Representative members who review this event's attendance. |
    | Storage | It is stored privately and kept only until your claim is decided. |
    | Deletion | It is deleted when a reviewer verifies or rejects your claim, when Council records that time by QR, manual entry or CSV, or when the event's attendance is locked, whichever comes first. |
    | If you decline | Ask Council to record your attendance by QR or manual entry instead. |
- **Decision (§7 Q8):** the notice is final, not a draft. Wording improvements are allowed.

**R-84 · Rules the team confirmed are not written down.**
- **Severity:** Minor. **Area:** Docs. **Confidence:** Confirmed. **Source:** reviewers' open questions
- **Where:** `docs/Project_Florence_Function_List.md` (owner of domain rules, R-55); the matching journeys
- **Problem:** the current behaviour below is intended, but no doc says so, so a later reviewer or agent may "fix" it:
  - **Q10:** service credits from an archived or role-less issuer can't be revoked (there's no coordinator override, FL-039). Backdated duty days within the current semester are allowed.
  - **Q11:** a payment correction re-derives the received amount from the new items (FL-028).
  - **Q12:**
    - publishing charges archived profiles that are still enrolled in the semester;
    - a refunded transfer's reference number stays blocked on that account;
    - payment instructions are not snapshotted onto submissions.
  - **Q16:** first and last name are both required; there are no single-name students. This closes the base migration's single-name TODO.
- **Fix:** add these rules to the function list and the affected journeys. The rules from Q3, Q5, Q7 and Q9 go into the docs in the PRs that implement them (R-02, R-29, R-11, R-79, R-80).

---

## 6. Fix plan

Batches are PR-sized and ordered by risk. Anything with SQL is a **new migration**. Run its rollback-only test first (see R-12 and the team's migration workflow), and get the user's explicit OK before `db push --remote`.

Every decision is answered, so nothing is blocked on the team. Only R-16's SMTP part is deferred (§7 Q13).

| Batch | Goal | Findings | Needs migration |
|---|---|---|---|
| **0. Production readiness** | Be able to build the production project from the repo, safely | R-01, R-27, R-62, R-24, R-18, R-16, R-15 | yes (R-01 edits applied files, approved) |
| **1. Security and privacy SQL** | Close the authorization and privacy gaps | R-02 + R-21 + R-35 + R-82 (one roster migration), R-04, R-03 + R-80 (one activation RPC), R-22, R-23, R-25, R-10 + R-26 (one `save_event` migration), R-11 + R-78 (event archive RPC), R-81 | yes |
| **2. Domain correctness** | Fix the broken business rules | R-06, R-07, R-08, R-09, R-05, R-29, R-30, R-31, R-34, R-37, R-38, R-32, R-79 | R-29, R-30, R-34, R-79 |
| **3. Hardening** | Errors, leaks, orphans, stale UI | R-19, R-20, R-36, R-33, R-39, R-40, R-41, R-42, R-43, R-45, R-83 | no |
| **4. Verification** | Prove batches 0–3 and guard against regressions | R-12, R-58, R-59 | no (scripts only) |
| **5. UI consistency** | DESIGN.md conformance | R-13, R-49 + R-14, R-48, R-50, R-47, R-44, R-46, R-70, R-71, R-75 | no |
| **6. Documentation** | Current, standalone, single-owner docs | R-17, R-28, R-51, R-52, R-53, R-54, R-55, R-56, R-57, R-76, R-77, R-84, R-64 (wording) | no |
| **Any time** | Nits | R-60, R-61, R-63, R-65, R-66, R-67, R-68, R-69, R-72, R-73, R-74 | some |

Batch 4 runs after batches 1–2, or alongside them.

**Production project checklist** (from batch 0):
1. R-01 fixed, and a throwaway project builds from the repo with `db push`.
2. Default privileges hardened (R-24).
3. Admin provisioned and the "Other" misconduct option present (R-27).
4. The dev-seed term exception retired or not carried over (R-62).
5. Per-environment Auth redirect URLs, SMTP and R2 bucket configured and documented (R-18).
6. Env template complete, and `AUTH_RECOVERY_INTENT_SECRET` set (R-16).
7. Activation moved to the RPC and `DATABASE_URL` absent from the production runtime (R-03).
8. Batch 1 merged, and the R-12 permission check run against the new project before real data goes in.

---

## 7. Team decisions

Answered by the team on 2026-12-02. Q9 and Q14 were delegated to the reviewer, whose choice is recorded here. These answers are final: agents apply them and don't reopen them.

| # | Question | Decision | Affects |
|---|---|---|---|
| Q1 | Fix the duplicated structure migrations by turning the two applied copies into no-ops (edits applied files), or cut a reviewed baseline squash? | **No-ops.** Editing the two applied files is approved. | R-01 |
| Q2 | Is hiding the individual Council officer from students a privacy requirement or a display preference? | **Privacy requirement.** | R-04 |
| Q3 | Can Council ever change the email of an activated student? For an unactivated student, should an email change close the pending invitation (as for Faculty)? | **Never for an activated student.** Before activation the change is allowed and closes the pending invitation. Imports never change an existing student's email. | R-02, R-35 |
| Q4 | Move semester activation to a service-role RPC and drop `DATABASE_URL` from the runtime, or keep it as a documented exception? | **Move it to the RPC.** | R-03 |
| Q5 | Should archived students be blocked from direct merits, Faculty demerits and endorsement approvals? | **Yes**, on every recipient route. | R-29 |
| Q6 | Were PDF reports, notification read state and the fixed 7-day feedback form approved by the client? | **Yes.** Document them as shipped. | R-51 |
| Q7 | Archiving an event with pending selfie claims: refuse it, or auto-reject the claims? | **Refuse.** | R-11 |
| Q8 | Is the selfie consent text (`selfie-consent-2026-11-22`) still a draft? | **Final.** Wording may be improved under a new version. | R-83 |
| Q9 | Should clearance be limited to the current or past semesters? Should an older semester ever be re-activated? | **Current semester only; activation only moves forward** (reviewer's choice: records roll over into the current semester). | R-79, R-80 |
| Q10 | An archived or role-less issuer's service credits can never be revoked. Accepted? Backdated duty days in the current semester intended? | **Yes to both.** Document it. | R-84 |
| Q11 | Should a payment correction change the received amount? | **Yes.** Document it. | R-84 |
| Q12 | Charge archived profiles still enrolled? Keep a refunded transfer's reference number blocked? Snapshot payment instructions onto submissions? | **Yes, yes, no.** | R-07, R-84 |
| Q13 | Production SMTP: Brevo credentials in `MAILTRAP_*`, or read `BREVO_*`? | **Deferred**; not needed yet. | R-16 |
| Q14 | Are Office (sky), RLE (teal) and merit "Applied" (purple) brand colours? | **No new colours** (reviewer's choice). Applied = tertiary; Office = tertiary container; RLE = primary container. | R-14 |
| Q15 | Where should the plan docs and this review live? | **`docs/review/`**, committed with the enhancement tracker. The plan docs stay local-only. | R-56, R-57 |
| Q16 | Should `changePassword` sign out other sessions? Should officers import their own enrollment? Single-name students? | **Yes; yes; no** (first and last name stay required). | R-81, R-82, R-84 |

---

## Appendix A — Build and browser pass

**Setup:**
- `npm run build` passes (Next 16.4.5, 44 pages). The only warning is a stray `package-lock.json` in the user's home folder.
- `next start -p 3100` against the develop database.
- Headless Chrome over CDP, signed in with the 9 seeded dev accounts. Passwords were read from `.env.local` and never printed.
- Reads only.
- Desktop 1280×800 for every account; phone 390×844 with touch for student, executive and academic instructor.
- 107 checks.

**Passed:**
- **Signed out:** `/student`, `/council`, `/admin`, `/account` and `/council/reports` redirect to `/sign-in?next=<path>`.
- **Every destination** in the navigation list loads for its role, with h1 = navigation label = the active sidebar or tab item. No console errors, no uncaught exceptions, no horizontal overflow.
- **Deny checks:**

  | Account | Denied (404) |
  |---|---|
  | Student | `/council`, `/faculty`, `/admin`, `/council/events` |
  | Representative | `/admin`, `/council/payment-accounts`, `/council/council-members`, `/council/payments` |
  | Operations | executive-only pages |
  | Academic instructor | `/council`, `/admin`, `/faculty/rle-clearance`, `/faculty/academic-clearance` |
  | Admin | `/council`, `/student` |

  Coordinator pages appear only for the matching coordinator.
- **Invalid `?semester=`** gives 404 in every semester-scoped workspace.
- **Back after three soft navigations** (student and executive, desktop and phone): no document or RSC request (only `favicon.ico`); the page and active item are restored.
- **Phone:** the tab bar highlights the current tab, and "More" highlights for overflow pages. The header turns frosted with a compact title when the large title scrolls under it.
- **Representative** (single destination): no sidebar, drawer or tab bar; `/council` redirects to `/council/events`.
- **Council report figures** are internally consistent (net received 780 − 255 = 525 = settled).

**Findings from this pass:** R-45 (bare 404), R-46 (tab title), R-70 (monospace money).

**Not covered:** write flows, camera and QR station, selfie capture, real iOS devices, keyboard-only navigation.

## Appendix B — Action authorization matrix

Legend:
- **WS** = `requireWorkspace`: a verified `getUser`, the user's own active profile read through RLS, and the workspace from `resolveAccess`.
- Every command RPC is executable by service_role only and re-checks the actor (`f_cmd_actor`), role, self-benefit and state under locks.

| Area | Actions / handlers | Allowed | How it is checked | Result |
|---|---|---|---|---|
| auth | signIn, requestReset, completePasswordRecovery, signOut, reset-password callback | anyone / link holder / signed-in user | zod; allowlisted `next`; `trustedRequestOrigin`; HMAC intent cookie; global sign-out after recovery; full-reload sign-out | OK (R-16) |
| access | checkInvitation, acceptInvitation | token holder | token format and hash lookup; pending, unexpired, unlinked; never touches existing Auth users; RPC re-check under lock | OK (see R-02) |
| access | faculty, executive and invitation provisioning | Platform Admin | `requirePlatformAdmin`; zod; actor from session; recipient from DB | OK; R-61 |
| access | Council membership | Council Executive | `requireCouncilExecutive`; zod | OK |
| account | changePassword | account holder | zod; `getUser`; archived denied; current password required | OK |
| clearance | Council / Faculty confirmation | E/O, not self / matching Coordinator, not self | role guard; zod; self check; RPC Council prerequisite | OK |
| discipline | merits, demerits, endorsements, apply, decide, waive, external CI | per FL-030..036 | WS + role; zod; self checks; bucket from roles; RPC issuer and self rules | OK |
| events | save, publish, archive, preview, generate | E/O | `requireEventManager`; zod | OK (R-10, R-19, R-78) |
| events | record attendance (manual, QR), review claim, claim photo URL | E/O/R, no self | WS council; zod; self check; `file_download_key` | OK |
| events | attendance import preview / apply | E/O/R | WS council; zod | ISSUE (R-20) |
| events | submit feedback, submit selfie claim | student (own) | WS student; number must equal own; server key; content-checked upload | OK |
| finance | fee/fine definitions, publish, preview | E/O | `assertAuthorizedCouncilManager`; zod | OK (R-19) |
| finance | payment accounts and QR | Executive | `assertAuthorizedCouncilExecutive`; trigger enforces the file purpose | OK |
| finance | student QR URL, transfer proof upload/submit/URL | student (own); E/O | WS; RLS own obligations; `file_download_key` | OK |
| finance | cash, decide, waive, refund, correct | E/O, no self-benefit | manager guard; zod; self check; RPC under locks; sanitized errors | OK |
| misconduct | save / archive option | Platform Admin | `requirePlatformAdmin`; zod | OK |
| notifications | mark read / mark all | student recipient | WS; `recipient_id` = session profile | OK |
| semesters | create, activate | E/O | `requireSemesterManager`; zod | ISSUE (R-03, R-60) |
| services | create, set participants, end, revoke | instructor in the bucket; issuer only | WS; bucket vs roles; RPC issuer and self rules | OK |
| students | create, update student | E/O | `requireRosterManager`; zod; RPC | ISSUE (R-02, R-21) |
| students | lookup, roster import, invitations | E/O | `requireRosterManager`; zod; recipient from DB | OK (R-34, R-39) |
| routes | Council report CSV/PDF; student report CSV/PDF; faculty student discipline JSON; student proof image | E/O; own student; instructors/coordinators; owner | proxy 401; role checks; uuid validation; issuer filtering; proof streamed (URL never reaches the browser) | OK |

**Database-level facts** (live, read-only):
- RLS is on for all 33 public tables and both private tables.
- 30 SELECT-only policies. Tables without policies have no user grants (deny-all).
- Every SECURITY DEFINER function pins `search_path`.
- anon can execute nothing. authenticated can execute 9 helpers and 22 `florence_*` read RPCs, each of which checks its caller.
- Commands are service_role-only.
- Only `public` and `graphql_public` are exposed.

## Appendix C — Function traceability

Code existence was confirmed by grep. Behaviour was verified only where a finding says so.

**Journey key:**
- **yes** = has a primary journey
- **ref** = cited only as a secondary reference
- **none** = not mentioned

| FL | Main code | Route(s) | Journey | Tasks | Status / notes |
|---|---|---|---|---|---|
| 001 | access/invitation-actions, invitation-token | /invitation/accept | none | T-008, 011 | implemented; R-02 |
| 002 | auth/actions, access-policy, access-context | /sign-in, workspace roots | none | T-006, 007, 009, 012 | implemented |
| 003 | auth reset, account/actions | /forgot-password, /reset-password, /account | none | T-010, 013 | implemented |
| 004 | account/ | /account, /student | none | T-013 | implemented; R-21 |
| 005 | signOut, SignOutForm | all | none | T-009 | implemented |
| 006 | semesters/ | /council/semesters | none | T-014 | implemented; R-03 |
| 007 | students/actions, service, csv | /council | none | T-015, 016, 017 | implemented; R-34, R-35, R-36 |
| 008 | students invitations, provisioning-service | /council | none | T-008, 018 | implemented; R-02, R-39 |
| 009 | students/queries | /council, /faculty | none | T-019 | implemented |
| 010 | access/council-membership-* | /council/council-members, /admin/users/executives | none | T-012, 021 | implemented |
| 011 | access/provisioning-* | /admin/users/faculty, /admin/users/executives | none | T-007, 008, 020 | implemented |
| 012 | students/qr.ts | /student | ref | T-022 | implemented |
| 013 | events save/publish/archive | /council/events | none | T-024 | implemented; R-10, R-26 |
| 014 | finance fine definitions | /council/fees-and-fines | ref | T-023 | implemented |
| 015 | events/queries | /student/events, /council/events | ref | T-025 | implemented |
| 016 | events consequence rules | /council/events | none | T-024 | implemented |
| 017 | events capture, QR, import | /council/events, /council/events/scan | ref | T-026, 027, 059 | implemented; R-20, R-22, R-41 |
| 018 | events preview/generate | /council/events | ref | T-028, 059, 063 | implemented |
| 019 | events/feedback.ts | /student/events, /council/events | none | T-029 | implemented (doc says "deferred", R-51) |
| 020 | finance fee definitions | /council/fees-and-fines | none | T-030 | implemented |
| 021 | publishFeeObligations | /council/fees-and-fines | ref | T-031 | implemented |
| 022 | finance queries, calculations | /student/fees-and-fines, /council/payments | yes | T-033 | implemented |
| 023 | submitTransferEvidence | /student/fees-and-fines | yes | T-016, 034 | implemented; R-06, R-33 |
| 024 | recordCashPayment | /council/payments | yes | T-035 | implemented |
| 025 | decideTransfer | /council/payments | yes | T-036 | implemented; R-06 |
| 026 | waiveObligation | /council/payments | yes | T-037 | implemented; R-76 |
| 027 | recordRefund | /council/payments | yes | T-038 | implemented |
| 028 | correctPayment | /council/payments | yes | T-039 | implemented; R-30, R-31 |
| 029 | discipline queries, calculations | Conduct pages, /faculty | ref | T-041 | implemented; R-04, R-08 |
| 030 | awardDirectMerits | /faculty/my-merits-and-demerits | yes | T-042 | implemented; R-29 |
| 031 | submitMeritEndorsements | Council Conduct | yes | T-043 | implemented |
| 032 | decideMeritEndorsement | /faculty/merit-endorsements | yes | T-044 | implemented |
| 033 | logFacultyDemerits | /faculty/my-merits-and-demerits | yes | T-045 | implemented; R-27 |
| 034 | waiveDemerit | Council Conduct, Faculty entries, external CI | yes | T-046 | implemented |
| 035 | external CI actions | /faculty/external-ci-records | yes | T-047 | implemented |
| 036 | applyMerits | student Conduct | yes | T-048 | implemented |
| 037 | services create / set participants | /faculty/service-sessions | yes | T-049 | implemented; R-09 |
| 038 | endServiceSession | /faculty/service-sessions | yes | T-050 | implemented; R-08 |
| 039 | revokeServiceCredit | /faculty/service-sessions | yes | T-051 | implemented |
| 040 | confirmCouncilClearance | /council/clearance | ref | T-052 | implemented |
| 041 | confirmFacultyClearance | /faculty/academic-clearance, /faculty/rle-clearance | yes | T-053 | implemented |
| 042 | clearance/queries | /student/clearance (+ Council, Faculty) | yes | T-054 | implemented |
| 043 | students/dashboard.ts | /student | yes | T-056 | implemented |
| 044 | notifications service, queries | /student/notifications, header bell | ref | T-055 + per feature | implemented (+ read state); R-40 |
| 045 | discipline/report-* | student Conduct (+ CSV, PDF) | yes | T-057 | implemented; R-05 |
| 046 | reports/, server/pdf/report-kit | /council/reports (+ CSV, PDF) | yes | T-058 | implemented; R-58 |
| 047 | finance payment accounts | /council/payment-accounts | yes | T-016, 032 | partial: instructions missing (R-07) |
| 048 | misconduct/ | /admin/misconduct-catalog | ref | T-040 | implemented; R-27 |
| 049 | submitAttendanceClaim | /student/events | yes | T-059–061, 064 | implemented; R-11 |
| 050 | reviewAttendanceClaim, claim queue | /council/events | yes | T-059, 060, 062–064 | implemented; R-11 |

## Appendix D — Document inventory

| File | In git | Purpose | Status | Recommendation |
|---|---|---|---|---|
| README.md | yes | Setup, env, seed, migrations | canonical, partly stale | update (R-15, R-16, R-18, R-53) |
| AGENTS.md | yes | Agent rules and limits | canonical | keep; add the journeys row; own the CLI rules |
| DESIGN.md | yes | UI principles and checklist | canonical | keep; fix the collapse duration |
| docs/Project_Florence_Function_List.md | yes | V1 scope, roles, states | canonical | update (R-51) |
| docs/Florence_Architecture.md | yes | Code boundaries, security, rendering | canonical, tree stale | update (R-52, R-55) |
| docs/Project_Florence_Navigation_Map.md | yes | Destinations | canonical | small update (R-51, R-76) |
| docs/Project_Florence_User_Journeys.md | yes | Journeys and their format | canonical, incomplete | update (R-17, R-54, R-64) |
| docs/Florence_Design_Tokens.md | yes | Visual values | canonical | update (R-77) |
| docs/Academic_Policies_Pages_7-9_Excluding_Cheating.md | yes | Institutional policy | canonical, must not change | keep unchanged |
| docs/database/schema.dbml | yes | Canonical schema docs | canonical, header contradicts | fix (R-17, R-28) |
| docs/database/schema.dbdiagram | yes | Diagram | stale | regenerate or delete (R-28) |
| docs/review/Florence_First_Pass_Review.md | yes | This review | current | keep |
| docs/review/Florence_Enhancement_Tracker.csv | yes | Progress for each finding | current | keep updated |
| docs/Florence_Load_Performance_Review.md | no | Performance review of 11-14 | historical | local-only or archive; deferred items to a backlog |
| docs/Florence_Post_V1_Navigation_Plan.md | no | Post-V1 navigation plan | working plan, partly stale | local-only; deferred phases to a backlog |
| docs/Florence_Shell_And_Instant_Return_Plan.md | no | Shell and instant-return plan | historical (folded into AGENTS §4) | archive or delete |
| docs/Florence_UI_Revamp_Plan.md | no | Chrome revamp plan | historical (folded into DESIGN) | archive or delete |
| docs/Florence_Selfie_Attendance_Plan.md | no | Selfie design plan | historical (says "not implemented") | archive |
| docs/Selfie_Attendance_FLs.csv | no | Copy of FL-049/050 | duplicate | delete |
| docs/T-033_PR22_Review_And_Fixes.md | no | Review log for PR #22 | historical | delete |
| docs/Project_Florence_Task_Tracker - Task Tracker.csv | no | Task status export | stale | delete or archive outside `docs/` |
| docs/Project_Florence_Tasks_By_Developer_And_Route.md | no | Task → developer → route | historical | archive |
| docs/Attendance Options Developer Costs.pdf | no | Cost notes for the attendance options | historical (option C shipped) | local-only or archive |
| docs/Event Attendance Options Proposal.pdf | no | Client proposal for attendance options | historical | local-only or archive |

## Appendix E — Strengths worth keeping

- **Defence in depth:**
  - Every command RPC is service_role-only and re-checks actor, role, self-benefit and state under locks.
  - The app layer checks again first.
  - A mistake in one layer fails closed.
- **Grant hygiene:**
  - anon executes nothing, and definer functions pin `search_path`.
  - Private schemas are not exposed.
  - Policies are SELECT-only, with column-limited grants on sensitive tables.
- **One identity path:** `getUser()` plus the RLS `own_profile` row. `me()` denies archived profiles. `p_actor` always comes from the session.
- **Money integrity:** a deferred trigger plus the RPCs enforce no double settlement, no waiver of paid debt, refund equal to the current amount, and correction by supersession. All amounts use integer cents, and the TS and SQL standing rules agree.
- **Idempotency:** request keys with an exact payload match. Dialogs keep the key across retries, and a new key is allowed only after a proven rollback.
- **Locking:** consistent lock order (request → parent → sorted balance keys → units; receipt → payment → sorted obligations) across finance, discipline, services and consequence generation.
- **AGENTS §7 is enforced exactly:**
  - Council waivers are Executive-only.
  - Faculty waivers are issuer-only.
  - Both issuer and waiver actor are kept.
  - The event bucket is chosen at generation, retained even with zero demerits, and part of the retry identity.
  - Dates use Asia/Manila (tests cover 29 February).
- **Storage:**
  - Object keys are generated on the server, uploads are content-checked and re-encoded (metadata stripped, pixel-bomb guard).
  - Signed URLs are approved per actor, last 5 minutes and are never logged.
  - Proof images are streamed, so their URL never reaches the browser.
- **Navigation architecture:**
  - AGENTS §4 is followed exactly: WorkspaceShell on every page, chrome only in layouts, `instant = false`, plain-function route files.
  - Back is instant, verified in a production build.
- **CSV safety in reports:** formula-injection guard, RFC 4180 quoting, `private, no-store`.
