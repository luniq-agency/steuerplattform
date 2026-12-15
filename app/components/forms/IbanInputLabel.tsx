'use client';

import { InputText } from 'primereact/inputtext';
import { useState } from 'react';
import { ibanFehler, ibanFormatieren } from '@/app/utils/iban';

interface Props {
  additional?: string;
  label?: string;
  onChange: (wert: string) => void;
  value?: string | null;
}

/** IBAN-Feld: prüft beim Verlassen (Länge + Prüfziffer) und formatiert in 4er-Blöcken. */
export default function IbanInputLabel({ additional, label = 'IBAN', onChange, value }: Props) {
  const [beruehrt, setBeruehrt] = useState(false);
  const fehler = beruehrt ? ibanFehler(value) : null;

  return (
    <div className="column width-100 gap-xs">
      <div className="row align-center gap-xs">
        <label>
          {label} {additional}
        </label>
      </div>
      <InputText
        autoComplete="off"
        invalid={!!fehler}
        onBlur={() => {
          setBeruehrt(true);
          if (!ibanFehler(value)) onChange(ibanFormatieren(value));
        }}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
        placeholder="DE00 0000 0000 0000 0000 00"
        spellCheck={false}
        value={value ?? ''}
      />
      {fehler && <small style={{ color: 'var(--danger-text, #b42318)' }}>{fehler}</small>}
    </div>
  );
}
