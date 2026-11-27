<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Architecture Rules

- **WhatsApp profile proof boundary**: Parse optional bot DTOs in the client-safe `whatsapp-profile` module, persist imported data only server-side, and gate seeker Apply/Interested-Accept/urgent-Accept with the shared proof check; overrides require PIN-verified server functions so member saves cannot grant approval.

- **WhatsApp-verified device auth & anonymous matching**: `members`, `jobs`, `applications`, `push_subscriptions`, and `whatsapp_login_challenges` block direct browser access via RLS; TanStack Start server functions verify the device-key hash and WhatsApp verification, and return names/phones only for `shortlisted` applications or PIN-authorized admin reads. Public job and candidate DTOs use anonymous codes and must never embed member names or phones before a match.
- **Atomic urgent shifts & ratings**: `urgent_shifts` and `urgent_assignments` use the service-role-only `accept_urgent_shift` row-locking function so concurrent accepts cannot overfill slots. Availability uses the `Asia/Kolkata` calendar date, urgent contact reveal requires an accepted assignment, cancellation hides contact again, and `shift_ratings` is insertable only by participants after the shift end.
- **Matched-only private chat**: `chat_messages`, `member_blocks`, and `reports` have no direct browser policies; every read/write resolves the shortlisted application or accepted urgent assignment server-side. `chat-media` is a private bucket accessed only through short-lived signed URLs for participants or PIN-authorized admin, and send operations reject filled/closed work or either-direction blocks.
- **Worker-safe Web Push**: Web Push VAPID signing and `aes128gcm` encryption (`src/lib/web-push.server.ts`) use only Web Crypto (`crypto.subtle`) and `fetch` with no Node-only packages so server functions run cleanly on Cloudflare Workers.
- **PWA installability + push worker separation**: Home-screen installability uses `public/manifest.webmanifest` + head icons without app-shell caching; `public/push-sw.js` handles Web Push notifications only and never caches app routes.
