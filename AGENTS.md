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

## Project rules

- Domain logic (pricing, validation, commands, persistence, migration) lives in `src/domain/` with no React or
  browser globals; components only call it. Why: rules are tested with a fixed clock and an in-memory storage adapter.
- State changes go through commands in `src/domain/motor.ts` that return a new state; persist first, show success
  after. Why: idempotency, expected-revision conflicts and save-failure recovery depend on it.
- Never store counters or totals; derive codes and totals from records and events. Why: stored counters diverge.
- Confirmed records keep a frozen snapshot of the catalog values used; new calculations read `CATALOGO`. Why:
  historical prices must not change when the catalog does.
- Only this app's own localStorage keys are read or written, and an invalid stored copy is never overwritten
  automatically. Why: no partial restore, no silent reseed.
- Styling uses the tokens and component classes in `src/styles.css`; illustrations are inline SVG, no photos.
