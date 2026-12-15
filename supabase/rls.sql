-- =====================================================================
-- ADVACT – Row Level Security
-- Rollen: admin (alles) · agency (eigene Mandanten + deren Vorgänge) · client (nur Eigenes)
-- Vor dem Ausführen: Backup ziehen und zuerst im Staging/Branch testen.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 0. Hilfsfunktionen
--    SECURITY DEFINER: laufen ohne RLS, sonst würden sich die Policies
--    auf "user" gegenseitig aufrufen (Endlosschleife).
-- ---------------------------------------------------------------------

-- Profil-ID (public.user.id) des eingeloggten Nutzers
create or replace function public.ich()
returns bigint language sql stable security definer set search_path = public as $$
  select id from public."user" where user_id = auth.uid() limit 1
$$;

create or replace function public.meine_rolle()
returns text language sql stable security definer set search_path = public as $$
  select rolle from public."user" where user_id = auth.uid() limit 1
$$;

-- 'partner' wird in der App wie 'admin' behandelt – entfernen, falls nicht gewollt
create or replace function public.ist_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.meine_rolle() in ('admin', 'partner'), false)
$$;

create or replace function public.ist_agentur()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.meine_rolle() = 'agency', false)
$$;

-- Ist dieser Nutzer ein Mandant des eingeloggten Agenturmitarbeiters?
create or replace function public.ist_mein_mandant(p_user bigint)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public."user" u
    where u.id = p_user and u.bearbeiter = public.ich() and public.ist_agentur()
  )
$$;

-- Darf ich Daten dieses Nutzers sehen/bearbeiten? (eigene, eigene Mandanten, Admin)
create or replace function public.darf_nutzer(p_user bigint)
returns boolean language sql stable security definer set search_path = public as $$
  select public.ist_admin() or p_user = public.ich() or public.ist_mein_mandant(p_user)
$$;

-- Bin ich Mitglied dieses Teams?
create or replace function public.im_team(p_team bigint)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.teammitglied t
    where t.team = p_team and t."user" = public.ich()
  )
$$;

-- Darf ich diesen Vorgang sehen?
create or replace function public.darf_vorgang(p_vorgang bigint)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.vorgang v
    where v.id = p_vorgang
      and (
        public.ist_admin()
        or v."user" = public.ich()          -- Mandant des Vorgangs
        or v.created_by = public.ich()      -- selbst angelegt / verlinkt
        or v.bearbeiter = public.ich()      -- zuständiger Bearbeiter
        or public.ist_mein_mandant(v."user")-- Vorgang eines eigenen Mandanten
      )
  )
$$;

-- Darf ich diese Rechnung sehen?
create or replace function public.darf_rechnung(p_rechnung bigint)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.rechnung r
    where r.id = p_rechnung
      and (public.ist_admin() or public.im_team(r.team) or r.mandant = public.ich())
  )
$$;

-- Darf ich die Ausgabe sehen/bearbeiten?
create or replace function public.darf_ausgabe(p_ausgabe bigint)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.ausgabe a
    where a.id = p_ausgabe and (public.ist_admin() or public.im_team(a.team))
  )
$$;

-- Storage-Pfad "<user-id>/…": darf ich die Datei sehen?
create or replace function public.darf_pfad(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when split_part(p_name, '/', 1) ~ '^\d+$'
      then public.darf_nutzer(split_part(p_name, '/', 1)::bigint)
    else public.ist_admin()
  end
$$;

revoke execute on function
  public.ich(), public.meine_rolle(), public.ist_admin(), public.ist_agentur(),
  public.ist_mein_mandant(bigint), public.darf_nutzer(bigint), public.im_team(bigint),
  public.darf_vorgang(bigint), public.darf_rechnung(bigint), public.darf_ausgabe(bigint),
  public.darf_pfad(text)
from anon;

-- ---------------------------------------------------------------------
-- 1. Alte Policies entfernen und RLS einschalten
--    ACHTUNG: löscht ALLE bestehenden Policies dieser Tabellen.
-- ---------------------------------------------------------------------
do $$
declare
  t text;
  p record;
  tabellen text[] := array[
    'user','vorgang','vorgang_update','vorgang_aufgabe','dokument','dokumentordner',
    'zertifikat','benachrichtigung','team','teammitglied','rechnung','rechnungsposten',
    'kunde','ausgabe','ausgabe_posten','lieferant_konto','abo','upload_link',
    'email_template',
    -- Alt-Tabellen: nur noch für Admins (siehe Abschnitt 12)
    'task','task_update','subtask','ticket','ticket_entry','invoice','invoice_items',
    'document','client','projekt','user_update','email','certificate','belege','subscription'
  ];
begin
  foreach t in array tabellen loop
    if to_regclass('public.' || quote_ident(t)) is null then
      raise notice 'Tabelle % gibt es nicht – übersprungen', t;
      continue;
    end if;
    for p in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', p.policyname, t);
    end loop;
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 2. user (Profile)
-- ---------------------------------------------------------------------
create policy user_select on public."user" for select to authenticated using (
  public.ist_admin()
  or id = public.ich()
  or (public.ist_agentur() and bearbeiter = public.ich())   -- eigene Mandanten (Spalten direkt, wegen insert … returning)
  -- Mitarbeiterprofile (Admins/Agenturen) sind für alle lesbar,
  -- damit Namen/Avatare im Vorgangsverlauf angezeigt werden können.
  or rolle in ('admin', 'partner', 'agency')
);

create policy user_insert on public."user" for insert to authenticated with check (
  public.ist_admin()
  or (public.ist_agentur() and rolle = 'client' and bearbeiter = public.ich())
);

create policy user_update on public."user" for update to authenticated
using (public.ist_admin() or id = public.ich() or (public.ist_agentur() and bearbeiter = public.ich()))
with check (public.ist_admin() or id = public.ich() or (rolle = 'client' and bearbeiter = public.ich()));

create policy user_delete on public."user" for delete to authenticated using (
  public.ist_admin()
  or id = public.ich()
  or (public.ist_agentur() and bearbeiter = public.ich() and rolle = 'client')
);

-- Geschützte Felder: Rolle, Login-Verknüpfung und Bearbeiter darf nur ein Admin ändern.
-- (RLS kann keine einzelnen Spalten sperren, daher per Trigger.)
create or replace function public.user_schutz()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Server mit Service-Role-Key, Auth-Trigger usw. → nicht prüfen
  if auth.uid() is null or public.ist_admin() then
    return new;
  end if;

  if new.rolle is distinct from old.rolle then
    raise exception 'Die Rolle kann nur ein Admin ändern.';
  end if;
  if new.user_id is distinct from old.user_id then
    raise exception 'Die Login-Verknüpfung kann nur ein Admin ändern.';
  end if;
  if new.bearbeiter is distinct from old.bearbeiter then
    raise exception 'Der Bearbeiter kann nur ein Admin ändern.';
  end if;
  return new;
end $$;

drop trigger if exists user_schutz on public."user";
create trigger user_schutz before update on public."user"
for each row execute function public.user_schutz();

-- ---------------------------------------------------------------------
-- 3. vorgang
-- ---------------------------------------------------------------------
create policy vorgang_select on public.vorgang for select to authenticated using (
  public.ist_admin() or "user" = public.ich() or created_by = public.ich()
  or bearbeiter = public.ich() or public.ist_mein_mandant("user")
);

create policy vorgang_insert on public.vorgang for insert to authenticated with check (
  public.ist_admin()
  or (public.ist_agentur() and (bearbeiter = public.ich() or public.ist_mein_mandant("user")))
  or (created_by = public.ich() and ("user" is null or "user" = public.ich()))  -- Mandant legt eigenen Vorgang an
);

create policy vorgang_update on public.vorgang for update to authenticated
using (
  public.ist_admin() or "user" = public.ich() or created_by = public.ich()
  or bearbeiter = public.ich() or public.ist_mein_mandant("user")
)
with check (
  public.ist_admin() or "user" = public.ich() or created_by = public.ich()
  or bearbeiter = public.ich() or public.ist_mein_mandant("user")
);

-- Mandanten dürfen Vorgänge nicht löschen
create policy vorgang_delete on public.vorgang for delete to authenticated using (
  public.ist_admin()
  or (public.ist_agentur() and (bearbeiter = public.ich() or created_by = public.ich() or public.ist_mein_mandant("user")))
);

-- ---------------------------------------------------------------------
-- 4. vorgang_update (Verlauf) & vorgang_aufgabe
-- ---------------------------------------------------------------------
create policy vorgang_update_select on public.vorgang_update for select to authenticated
using (public.darf_vorgang(vorgang));

create policy vorgang_update_insert on public.vorgang_update for insert to authenticated
with check (public.darf_vorgang(vorgang) and created_by = public.ich());

create policy vorgang_update_change on public.vorgang_update for update to authenticated
using (public.ist_admin() or created_by = public.ich())
with check (public.ist_admin() or created_by = public.ich());

create policy vorgang_update_delete on public.vorgang_update for delete to authenticated
using (public.ist_admin() or created_by = public.ich());

create policy vorgang_aufgabe_select on public.vorgang_aufgabe for select to authenticated
using (public.darf_vorgang(vorgang));

create policy vorgang_aufgabe_insert on public.vorgang_aufgabe for insert to authenticated
with check (public.darf_vorgang(vorgang));

create policy vorgang_aufgabe_update on public.vorgang_aufgabe for update to authenticated
using (public.darf_vorgang(vorgang)) with check (public.darf_vorgang(vorgang));

create policy vorgang_aufgabe_delete on public.vorgang_aufgabe for delete to authenticated
using (public.darf_vorgang(vorgang) and (public.ist_admin() or public.ist_agentur()));

-- ---------------------------------------------------------------------
-- 5. Dokumente, Ordner, Zertifikate (gehören einem Nutzer)
-- ---------------------------------------------------------------------
create policy dokument_all on public.dokument for all to authenticated
using (public.darf_nutzer("user")) with check (public.darf_nutzer("user"));

create policy dokumentordner_all on public.dokumentordner for all to authenticated
using (public.darf_nutzer("user")) with check (public.darf_nutzer("user"));

create policy zertifikat_all on public.zertifikat for all to authenticated
using (public.darf_nutzer("user")) with check (public.darf_nutzer("user"));

-- ---------------------------------------------------------------------
-- 6. Benachrichtigungen
-- ---------------------------------------------------------------------
create policy benachrichtigung_select on public.benachrichtigung for select to authenticated
using (public.ist_admin() or "user" = public.ich());

-- Anlegen: nur für Personen, mit denen man etwas zu tun hat
create policy benachrichtigung_insert on public.benachrichtigung for insert to authenticated with check (
  public.ist_admin()
  or "user" = public.ich()
  or public.ist_mein_mandant("user")                                                   -- Agentur → eigener Mandant
  or "user" = (select u.bearbeiter from public."user" u where u.id = public.ich())     -- Mandant → eigener Bearbeiter
  or exists (select 1 from public."user" u where u.id = benachrichtigung."user" and u.rolle in ('admin', 'partner'))
);

create policy benachrichtigung_update on public.benachrichtigung for update to authenticated
using (public.ist_admin() or "user" = public.ich())
with check (public.ist_admin() or "user" = public.ich());

create policy benachrichtigung_delete on public.benachrichtigung for delete to authenticated
using (public.ist_admin() or "user" = public.ich());

-- ---------------------------------------------------------------------
-- 7. Teams
-- ---------------------------------------------------------------------
create policy team_select on public.team for select to authenticated
using (public.ist_admin() or public.im_team(id) or created_by = public.ich());

create policy team_insert on public.team for insert to authenticated
with check (created_by = public.ich());

create policy team_update on public.team for update to authenticated
using (public.ist_admin() or public.im_team(id)) with check (public.ist_admin() or public.im_team(id));

create policy team_delete on public.team for delete to authenticated
using (public.ist_admin() or created_by = public.ich());

create policy teammitglied_select on public.teammitglied for select to authenticated
using (public.ist_admin() or public.im_team(team));

create policy teammitglied_insert on public.teammitglied for insert to authenticated with check (
  public.ist_admin()
  or exists (select 1 from public.team t where t.id = teammitglied.team and t.created_by = public.ich())
);

create policy teammitglied_update on public.teammitglied for update to authenticated
using (public.ist_admin() or exists (select 1 from public.team t where t.id = teammitglied.team and t.created_by = public.ich()))
with check (public.ist_admin() or exists (select 1 from public.team t where t.id = teammitglied.team and t.created_by = public.ich()));

create policy teammitglied_delete on public.teammitglied for delete to authenticated using (
  public.ist_admin()
  or "user" = public.ich()   -- selbst austreten
  or exists (select 1 from public.team t where t.id = teammitglied.team and t.created_by = public.ich())
);

-- ---------------------------------------------------------------------
-- 8. Buchhaltung des Teams: Rechnungen, Posten, Firmenkunden, Ausgaben
-- ---------------------------------------------------------------------
-- Rechnungen: Team bearbeitet, Mandant sieht an ihn gerichtete (Admin-)Rechnungen
create policy rechnung_select on public.rechnung for select to authenticated
using (public.ist_admin() or public.im_team(team) or mandant = public.ich());

create policy rechnung_write on public.rechnung for insert to authenticated
with check (public.ist_admin() or public.im_team(team));

create policy rechnung_update on public.rechnung for update to authenticated
using (public.ist_admin() or public.im_team(team)) with check (public.ist_admin() or public.im_team(team));

create policy rechnung_delete on public.rechnung for delete to authenticated
using (public.ist_admin() or public.im_team(team));

create policy rechnungsposten_select on public.rechnungsposten for select to authenticated
using (public.darf_rechnung(rechnung));

create policy rechnungsposten_write on public.rechnungsposten for all to authenticated
using (public.ist_admin() or exists (select 1 from public.rechnung r where r.id = rechnungsposten.rechnung and public.im_team(r.team)))
with check (public.ist_admin() or exists (select 1 from public.rechnung r where r.id = rechnungsposten.rechnung and public.im_team(r.team)));

create policy kunde_all on public.kunde for all to authenticated
using (public.ist_admin() or public.im_team(team)) with check (public.ist_admin() or public.im_team(team));

create policy ausgabe_all on public.ausgabe for all to authenticated
using (public.ist_admin() or public.im_team(team)) with check (public.ist_admin() or public.im_team(team));

create policy ausgabe_posten_all on public.ausgabe_posten for all to authenticated
using (public.darf_ausgabe(ausgabe)) with check (public.darf_ausgabe(ausgabe));

create policy lieferant_konto_all on public.lieferant_konto for all to authenticated
using (public.ist_admin() or public.im_team(team)) with check (public.ist_admin() or public.im_team(team));

-- ---------------------------------------------------------------------
-- 9. Abos (ADVACT → Mandant): Mandant liest, nur Admin schreibt
-- ---------------------------------------------------------------------
create policy abo_select on public.abo for select to authenticated
using (public.ist_admin() or mandant = public.ich());

create policy abo_admin on public.abo for all to authenticated
using (public.ist_admin()) with check (public.ist_admin());

-- ---------------------------------------------------------------------
-- 10. Nur Server / Admin
--     upload_link läuft komplett über den Service-Role-Key (umgeht RLS).
-- ---------------------------------------------------------------------
create policy upload_link_admin on public.upload_link for all to authenticated
using (public.ist_admin()) with check (public.ist_admin());

create policy email_template_admin on public.email_template for all to authenticated
using (public.ist_admin()) with check (public.ist_admin());

-- Falls schon angelegt (aus der Vorlagen-Besprechung)
do $$ begin
  if to_regclass('public.email_vorlage') is not null then
    execute 'alter table public.email_vorlage enable row level security';
    execute 'drop policy if exists email_vorlage_admin on public.email_vorlage';
    execute 'create policy email_vorlage_admin on public.email_vorlage for all to authenticated
             using (public.ist_admin()) with check (public.ist_admin())';
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 11. Statistik-Views: mit den Rechten des Aufrufers ausführen
--     (sonst umgehen Views die RLS der Tabellen darunter)
-- ---------------------------------------------------------------------
do $$
declare v text;
begin
  foreach v in array array[
    'stats_clients_daily','stats_clients_monthly','client_monthly_stats',
    'invoice_monthly_stats','certificate_monthly_stats','agency_client_count'
  ] loop
    if to_regclass('public.' || v) is not null then
      execute format('alter view public.%I set (security_invoker = true)', v);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 12. Alt-Tabellen: nur noch Admins
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'task','task_update','subtask','ticket','ticket_entry','invoice','invoice_items',
    'document','client','projekt','user_update','email','certificate','belege','subscription'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('create policy %I on public.%I for all to authenticated using (public.ist_admin()) with check (public.ist_admin())', t || '_admin', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 13. Storage: Bucket "uploads" – erster Ordner im Pfad = public.user.id
-- ---------------------------------------------------------------------
drop policy if exists uploads_select on storage.objects;
drop policy if exists uploads_insert on storage.objects;
drop policy if exists uploads_update on storage.objects;
drop policy if exists uploads_delete on storage.objects;

create policy uploads_select on storage.objects for select to authenticated
using (bucket_id = 'uploads' and public.darf_pfad(name));

create policy uploads_insert on storage.objects for insert to authenticated
with check (bucket_id = 'uploads' and public.darf_pfad(name));

create policy uploads_update on storage.objects for update to authenticated
using (bucket_id = 'uploads' and public.darf_pfad(name))
with check (bucket_id = 'uploads' and public.darf_pfad(name));

create policy uploads_delete on storage.objects for delete to authenticated
using (bucket_id = 'uploads' and public.darf_pfad(name));

-- Bestehende, offene Storage-Policies prüfen:
-- select policyname, cmd, qual from pg_policies where schemaname = 'storage' and tablename = 'objects';
