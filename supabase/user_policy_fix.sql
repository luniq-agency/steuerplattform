-- =====================================================================
-- Fix: "new row violates row-level security policy for table user"
--
-- Ursache: Agentur legt einen Mandanten an (insert … returning).
-- Die SELECT-Regel prüfte ist_mein_mandant(id) – die Funktion sucht die
-- Zeile erneut in public."user", wo die neue Zeile in derselben
-- Anweisung noch nicht sichtbar ist. Lösung: Spalten direkt prüfen.
-- =====================================================================

drop policy if exists user_select on public."user";
create policy user_select on public."user" for select to authenticated using (
  public.ist_admin()
  or id = public.ich()
  or (public.ist_agentur() and bearbeiter = public.ich())   -- eigene Mandanten
  -- Mitarbeiterprofile (Admins/Agenturen) sind für alle lesbar,
  -- damit Namen/Avatare im Vorgangsverlauf angezeigt werden können.
  or rolle in ('admin', 'partner', 'agency')
);

drop policy if exists user_update on public."user";
create policy user_update on public."user" for update to authenticated
using (
  public.ist_admin()
  or id = public.ich()
  or (public.ist_agentur() and bearbeiter = public.ich())
)
with check (
  public.ist_admin()
  or id = public.ich()
  or (rolle = 'client' and bearbeiter = public.ich())
);

drop policy if exists user_delete on public."user";
create policy user_delete on public."user" for delete to authenticated using (
  public.ist_admin()
  or id = public.ich()
  or (public.ist_agentur() and bearbeiter = public.ich() and rolle = 'client')
);
