-- Unternehmensdaten (Tabelle team) dürfen nur Team-Admins und Manager ändern.
-- Ergänzt rls.sql – danach ausführen.

create or replace function public.team_rolle_in(p_team bigint, p_rollen text[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.team t
    where t.id = p_team and t.created_by = public.ich()        -- Ersteller gilt als Admin
  ) or exists (
    select 1 from public.teammitglied m
    where m.team = p_team and m."user" = public.ich() and m.rolle = any (p_rollen)
  )
$$;

revoke execute on function public.team_rolle_in(bigint, text[]) from anon;

drop policy if exists team_update on public.team;
create policy team_update on public.team for update to authenticated
using (public.ist_admin() or public.team_rolle_in(id, array['Admin', 'Manager']))
with check (public.ist_admin() or public.team_rolle_in(id, array['Admin', 'Manager']));
