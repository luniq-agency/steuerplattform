-- =====================================================================
-- Profilbilder: öffentlicher Bucket "avatare"
-- Lesen darf jeder (Bilder werden in der App direkt angezeigt),
-- schreiben/löschen nur im eigenen Ordner "<public.user.id>/…".
-- Benötigt die Hilfsfunktion public.ich() aus rls.sql.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatare', 'avatare', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists avatare_insert on storage.objects;
drop policy if exists avatare_update on storage.objects;
drop policy if exists avatare_delete on storage.objects;

create policy avatare_insert on storage.objects for insert to authenticated
with check (bucket_id = 'avatare' and split_part(name, '/', 1) = public.ich()::text);

create policy avatare_update on storage.objects for update to authenticated
using (bucket_id = 'avatare' and split_part(name, '/', 1) = public.ich()::text)
with check (bucket_id = 'avatare' and split_part(name, '/', 1) = public.ich()::text);

create policy avatare_delete on storage.objects for delete to authenticated
using (bucket_id = 'avatare' and split_part(name, '/', 1) = public.ich()::text);

-- =====================================================================
-- E-Mail-Adresse: Nach Bestätigung einer Änderung (auth.users) auch im Profil übernehmen
-- =====================================================================
create or replace function public.email_abgleichen()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email is distinct from old.email then
    update public."user" set email = new.email where user_id = new.id;
  end if;
  return new;
end $$;

drop trigger if exists email_abgleichen on auth.users;
create trigger email_abgleichen after update of email on auth.users
for each row execute function public.email_abgleichen();
