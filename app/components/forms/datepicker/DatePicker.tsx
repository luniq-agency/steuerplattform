'use client';

import { InputText } from 'primereact/inputtext';
import { useEffect, useState } from 'react';
import { parseDate } from '@/app/utils/formats';

interface Props {
  label: string;
  onChange: (date: Date | null) => void;
  value: Date | string | null | undefined;
  /** Meldet, ob im Feld gerade ein ungültiges/unvollständiges Datum steht (zum Sperren des Speicherns) */
  onUngueltig?: (ungueltig: boolean) => void;
  /** Zusätzliche Prüfung, z. B. „nicht in der Zukunft“ – gibt eine Meldung oder null zurück */
  pruefen?: (date: Date) => string | null;
}

const anzeigen = (d: Date | null) =>
  d
    ? `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`
    : '';

const alsDatum = (v: Date | string | null | undefined): Date | null =>
  !v ? null : v instanceof Date ? v : parseDate(v);

export function DatePicker({ label, onChange, onUngueltig, pruefen, value }: Props) {
  const [inputValue, setInputValue] = useState(() => anzeigen(alsDatum(value)));
  const [fehler, setFehler] = useState<string | null>(null);

  const melden = (meldung: string | null, sichtbar = true) => {
    setFehler(sichtbar ? meldung : null);
    onUngueltig?.(!!meldung);
  };

  // Wert von außen übernehmen (z. B. nach dem Laden einer Rechnung)
  const aussenText = anzeigen(alsDatum(value));
  useEffect(() => {
    const neu = aussenText;
    setInputValue((aktuell) => (aktuell.length === 10 || aktuell === '' ? neu : aktuell));
  }, [aussenText]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/\D/g, '').slice(0, 8); // nur Ziffern, max. TTMMJJJJ
    if (val.length > 4) val = `${val.slice(0, 2)}.${val.slice(2, 4)}.${val.slice(4)}`;
    else if (val.length > 2) val = `${val.slice(0, 2)}.${val.slice(2)}`;

    setInputValue(val);

    if (val === '') {
      melden(null);
      return onChange(null);
    }

    // Unvollständig: als ungültig melden, Hinweis aber erst beim Verlassen zeigen
    if (val.length < 10) return melden('Bitte das Datum vollständig eingeben (TT.MM.JJJJ).', false);

    const [t, m, j] = val.split('.').map(Number);
    const date = new Date(j, m - 1, t); // lokale Zeit, keine UTC-Verschiebung
    const gueltig = date.getFullYear() === j && date.getMonth() === m - 1 && date.getDate() === t;
    if (!gueltig) return melden(`Den ${val} gibt es nicht. Bitte ein gültiges Datum eingeben.`);

    const zusatz = pruefen?.(date) ?? null;
    if (zusatz) return melden(zusatz);

    melden(null);
    onChange(date);
  };

  const beimVerlassen = () => {
    if (inputValue && inputValue.length < 10) melden('Bitte das Datum vollständig eingeben (TT.MM.JJJJ).');
  };

  return (
    <div className="column width-100 gap-xs">
      <label>{label}</label>
      <InputText
        inputMode="numeric"
        invalid={!!fehler}
        onBlur={beimVerlassen}
        onChange={handleChange}
        placeholder="TT.MM.JJJJ"
        value={inputValue}
      />
      {fehler && <small style={{ color: 'var(--danger-text, #b42318)' }}>{fehler}</small>}
    </div>
  );
}