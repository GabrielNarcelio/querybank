<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture
- Data access uses the browser Cloud client with RLS (`src/lib/data.ts`); write permissions are enforced by `has_role(...,'admin')` policies, not UI checks.
- Roles live in `public.user_roles`; a signup trigger makes the first user admin and later users support.
