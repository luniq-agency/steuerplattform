-- E-Mail-Benachrichtigungen pro Nutzer
-- permission_notifications_email = Hauptschalter, email_einstellungen = einzelne Kategorien
alter table public."user"
  add column if not exists permission_notifications_email boolean not null default true,
  add column if not exists email_einstellungen jsonb not null default '{}'::jsonb;

-- bestehende Nutzer ohne Wert: E-Mails an
update public."user" set permission_notifications_email = true where permission_notifications_email is null;
