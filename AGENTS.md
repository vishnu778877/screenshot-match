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

## Frontend foundation

- Keep TanStack Start file routes and the shared root shell; the hosting template requires this framework rather than a separate React Router SPA.
- Keep hotel fixtures, MSW handlers and presentation-only permissions separate from page components; this foundation has no database or backend authorization.
- Enable future-phase navigation through `features.ts` without removing route files; phase flags must control discoverability, not route registration.
- Keep OIDC browser-only and dynamically loaded, and obtain real staff permissions from `/api/v1/me`; mock role choices must never authorize a real service.
- Use in-memory Zustand for preview interactions and preferences; no live hotel records are changed by preview actions.
- Keep settings records in a property-scoped MSW store, with shared Zod schemas and idempotency replay; mock edits must read back through the same API as live-mode edits.
- Load editable settings through TanStack Query and invalidate property-scoped data after mutations; calendar prices are computed by the mock endpoint, not duplicated in the UI.
- Keep operational records and capacity checks in the property-scoped mock workflow service; quotes and non-optimistic booking writes share inventory logic so competing bookings cannot oversell.
- Treat AI output only as reviewable drafts and plain source text; approved mutations, quarantine release, guest merge and import each require explicit human confirmation.
- Use a browser-only mock event subscription or the property event stream to invalidate Query data; close subscriptions on property changes to prevent cross-property updates.
- Keep mock staff accounts, role definitions and role assignments separate; admin screens check the returned staff identity while real authorization remains the external API's responsibility.
- Store mock per-user preferences and search history in the mock API and apply them through in-memory workspace state; do not persist hotel records or permissions in browser storage.
- Route list exports through a filtered mock export endpoint and create real CSV/XLSX downloads in browser-only handlers; print confirmations and lists through the dedicated print route.
