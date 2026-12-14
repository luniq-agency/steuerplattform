-- Wiederkehrende Ausgaben
alter table public.ausgabe
  add column if not exists intervall text
    check (intervall in ('woechentlich', 'monatlich', 'quartalsweise', 'jaehrlich')),
  add column if not exists wiederholung_aktiv boolean not null default false,
  add column if not exists naechste_faelligkeit date,
  add column if not exists wiederholung_nr int not null default 0,
  add column if not exists wiederholung_von bigint references public.ausgabe(id) on delete set null;

create index if not exists ausgabe_wiederholung_faellig
  on public.ausgabe (naechste_faelligkeit)
  where wiederholung_aktiv;

-- Fremdwährungen: Beträge in betrag_* sind immer EUR,
-- der Originalbetrag und der verwendete Kurs werden mitgespeichert.
alter table public.ausgabe
  add column if not exists betrag_original numeric(14, 2),
  add column if not exists wechselkurs numeric(18, 8),
  add column if not exists kurs_datum date;
