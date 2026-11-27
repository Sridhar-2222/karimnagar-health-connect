# BharoSearch Health Jobs

Mobile-first, Telugu-first healthcare job board for Karimnagar district, Telangana. Built with TanStack Start, React, Tailwind CSS, and Lovable Cloud.

## Sign-in

- Login is only through the WhatsApp bot at **+91 78424 49808**.
- `src/lib/whatsapp-login.functions.ts` creates a cryptographically random, one-time 10-character code tied to the device-key hash and selected role. Codes expire after 15 minutes.
- The join page opens `https://wa.me/917842449808?text=JOBS%20LOGIN%20<CODE>` and polls on visibility changes plus every three seconds while visible.
- The server calls the shared `hj_claim_login(p_code)` RPC with the supplied publishable key and explicit public-schema headers. A verified phone is bound server-side; users never type it.
- Existing typed-phone members have no verification timestamp and must re-verify before member-only reads or writes.

## Anonymous matching

- Public job cards expose only job details, employer type, posted date, and `JOB-0000` code.
- Candidate cards expose only professional details, availability, and a numeric candidate code such as `NU-0456`.
- Seeker applies → employer shortlists → both sides unlock names, Call, and WhatsApp.
- Employer sends Interested from candidate search → seeker Accepts → both sides unlock contact details.
- Either participant can decline. Contact reveal is enforced in server functions, not just hidden in the UI.
- The PIN-protected admin dashboard retains full member and employer visibility.

## Notifications

`src/lib/web-push.server.ts` uses worker-safe Web Crypto for VAPID Web Push. New applicant, new job, Interested, and confirmed-match messages avoid identities before a match. Match alerts are sent separately with the correct destination page for each participant.

Optional secrets in Project Settings → Secrets:

- `ADMIN_PIN`
- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`
- `VAPID_SUBJECT` (optional)

Publish after adding or changing secrets so the live app receives them.

## Accessibility and preview

- Light design only, Telugu first with English toggle, large tap targets, microphone input on text fields, and page-specific Telugu audio help.
- Installable manifest and push-only service worker remain separate.
- DEMO data is preview-only and uses anonymous cards by default. No demo rows are seeded into production.

## Verification notes

- Vitest covers role data, member/candidate codes, phone normalization, Karimnagar distance, preview detection, mandatory verification, and the rule that only `shortlisted` reveals contact details.
- A temporary real-database browser test covered posting a job, anonymous Apply, employer Shortlist, two-sided contact reveal, decline, anonymous candidate search, Interested, seeker Accept, contact reveal after refresh, and legacy-member re-verification. All temporary rows were removed.
- The shared bot RPC was reached successfully and returned `not_yet` for an unused test code. A real WhatsApp Send → verified claim was not completed in the headless environment.
- Real phone microphone, Telugu device speech, and live push delivery still require on-device testing and configured VAPID secrets.
