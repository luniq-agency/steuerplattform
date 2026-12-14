-- =====================================================================
-- Fix: Vorgang anlegen liefert null ("Cannot read properties of null")
--
-- Ursache: Die SELECT-Richtlinie rief darf_vorgang(id) auf. Die Funktion
-- sucht die Zeile erneut in public.vorgang – eine gerade per INSERT
-- angelegte Zeile ist dort innerhalb derselben Anweisung noch nicht
-- sichtbar. Dadurch scheitert "insert … returning" (.select() in Supabase).
--
-- Lösung: Die Richtlinien prüfen die Spalten der Zeile direkt.
-- =====================================================================

drop policy if exists vorgang_select on public.vorgang;
create policy vorgang_select on public.vorgang for select to authenticated using (
  public.ist_admin()
  or "user" = public.ich()                -- Mandant des Vorgangs
  or created_by = public.ich()            -- selbst angelegt
  or bearbeiter = public.ich()            -- zuständiger Bearbeiter
  or public.ist_mein_mandant("user")      -- Vorgang eines eigenen Mandanten
);

-- Gleiche Logik beim Bearbeiten – geprüft wird jetzt auch der NEUE Stand
-- (vorher wurde nur der alte Stand der Zeile geprüft)
drop policy if exists vorgang_update on public.vorgang;
create policy vorgang_update on public.vorgang for update to authenticated
using (
  public.ist_admin()
  or "user" = public.ich()
  or created_by = public.ich()
  or bearbeiter = public.ich()
  or public.ist_mein_mandant("user")
)
with check (
  public.ist_admin()
  or "user" = public.ich()
  or created_by = public.ich()
  or bearbeiter = public.ich()
  or public.ist_mein_mandant("user")
);

-- Anlegen: Mandanten setzen beim eigenen Ticket nur created_by (kein "user").
-- Erlaubt, solange "user" leer ist oder auf sie selbst zeigt.
drop policy if exists vorgang_insert on public.vorgang;
create policy vorgang_insert on public.vorgang for insert to authenticated with check (
  public.ist_admin()
  or (public.ist_agentur() and (bearbeiter = public.ich() or public.ist_mein_mandant("user")))
  or (created_by = public.ich() and ("user" is null or "user" = public.ich()))
);
