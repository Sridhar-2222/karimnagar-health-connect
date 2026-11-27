# BharoSearch Health Jobs

Mobile-first, Telugu-first healthcare job board for Karimnagar district, Telangana. Built with TanStack Start, React, Tailwind CSS, and Lovable Cloud.

## Sign-in

- Login is only through the WhatsApp bot at **+91 78424 49808**.
- `src/lib/whatsapp-login.functions.ts` creates a cryptographically random, one-time 10-character code tied to the device-key hash and selected role. Codes expire after 15 minutes.
- The join page opens `https://wa.me/917842449808?text=JOBS%20LOGIN%20<CODE>` and polls on visibility changes plus every three seconds while visible.
- The server calls the shared `hj_claim_login(p_code)` RPC with the supplied publishable key and explicit public-schema headers. A verified phone is bound server-side; users never type it.
- Existing typed-phone members have no verification timestamp and must re-verify before member-only reads or writes.

## WhatsApp applications and proof

- Home opens the bot with `HEALTH JOBS`; optional `wa_profile` from the login claim is validated and saved server-side, including the HJ code, proof state, and professional details.
- Import fills seekers without existing titles; existing professional profiles and edited names are preserved. Unmatched titles are saved as Other with the original text. Missing/null bot profiles preserve the existing flow.
- Pending/rejected imported profiles can browse but cannot Apply, accept Interested, or accept urgent shifts. The shared server check also blocks direct calls. PIN-authorized admin can grant/revoke a separate override without changing the bot's proof status.
- Proof status refreshes on a new successful bot login; no separate bot proof-update endpoint has been supplied.

## Anonymous matching

- Public job cards expose only job details, employer type, posted date, and `JOB-0000` code.
- Candidate cards expose only professional details, availability, and a numeric candidate code such as `NU-0456`.
- Seeker applies → employer shortlists → both sides unlock names, Call, and WhatsApp.
- Employer sends Interested from candidate search → seeker Accepts → both sides unlock contact details.
- Either participant can decline. Contact reveal is enforced in server functions, not just hidden in the UI.
- The PIN-protected admin dashboard retains full member and employer visibility.

## Urgent shifts, ratings, and matched chat

- `/urgent` provides the big Today / Urgent shifts workflow. Employers post date, start/end time, per-shift pay, places, notes, and limited slots; seekers mark Available today with titles and place.
- Available today uses the Karimnagar calendar date and stops matching automatically at local midnight. Matching urgent posts send Web Push to nearby available seekers with the requested title.
- `URG-0000` cards remain anonymous until acceptance. The service-role-only `accept_urgent_shift` database function locks the shift row while filling a slot, preventing concurrent accepts from overfilling it. Cancelling a person reopens the slot and hides contact/chat again.
- After the shift end, each participant can submit one 1–5 star rating. Averages appear on anonymous cards and higher-rated employers/candidates rank earlier in job, candidate, applicant, and urgent lists.
- Chat unlocks only for shortlisted applications or accepted urgent assignments. It supports text, hold-to-record voice notes, private photos, current-location links, and four bilingual quick replies. New messages trigger push alerts.
- Chat becomes read-only for filled/closed work or either-direction blocks. Reports retain the source reference for PIN-protected admin review, and admin can read reported chats even after cancellation.
- Chat media is stored in the private `chat-media` bucket with a 5 MB limit and is returned only through one-hour signed URLs after server-side participation checks.

## Notifications

`src/lib/web-push.server.ts` uses worker-safe Web Crypto for VAPID Web Push. New applicant, new job, Interested, confirmed-match, urgent acceptance, rating, and matched-chat messages avoid identities before a match. Match alerts are sent separately with the correct destination page for each participant.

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

- WhatsApp profile addition: all 22 tests pass, including seven optional-profile/mapping/proof tests. Mobile and desktop browser checks verified the HEALTH JOBS link, simulated successful claim importing HJ-1001, opening-page badge, repeat-claim preservation, and pending Apply/urgent-Accept/Interested-Accept server rejection. Member saves could not escalate proof, and an incorrect admin PIN was rejected. Marking the temporary proof verified enabled Interested Accept and persisted the match/contact after reload. Temporary records were removed.
- The bot's upcoming real `wa_profile` payload and a valid-PIN admin override were not exercised; profile status is refreshed on successful bot login. Real WhatsApp Send, audio playback, and push delivery were not tested in this addition.

- 15 Vitest assertions pass across two test files: all 27 roles, anonymous member/candidate/urgent codes, phone normalization, Karimnagar distance and midnight, overnight rating eligibility, read-only chat rules, preview detection, mandatory verification, contact reveal, and `/` plus `/urgent` routing.
- Temporary real-database mobile browser tests covered urgent posting, Available today, two seekers competing for one slot, anonymous loser versus contact-unlocked winner, read-only chat when filled, text and quick replies, private photo upload, hold-to-record voice-note upload, location sharing, block/report, both-side ratings, anonymous averages, and cancel/replace reopening the slot. No browser page errors occurred; temporary records and media were removed.
- The earlier job-match browser tests covered posting a job, anonymous Apply, employer Shortlist, two-sided contact reveal, decline, anonymous candidate search, Interested, seeker Accept, contact reveal after refresh, and legacy-member re-verification.
- The shared bot RPC was reached successfully and returned `not_yet` for an unused test code. A real WhatsApp Send → verified claim was not completed in the headless environment.
- The new PIN-protected admin extras were compiled but not opened with a valid admin PIN during these tests. Real phone Telugu speech, sustained microphone quality, and live push delivery still require on-device testing and configured VAPID secrets.
