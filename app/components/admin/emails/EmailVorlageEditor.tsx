'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { InputText } from 'primereact/inputtext';
import { InputTextarea } from 'primereact/inputtextarea';
import { Toast } from 'primereact/toast';
import { confirmDialog, ConfirmDialog } from 'primereact/confirmdialog';
import { ArrowLeft } from 'lucide-react';
import Button from '@/app/components/buttons/Button';
import DashboardContainer from '@/app/components/layout/DashboardContainer';
import DividerBlock from '@/app/components/DividerBlock';
import CheckBox from '@/app/components/inputs/checkbox/CheckBox';
import { vorlageSpeichern, vorlageTesten, vorlageZuruecksetzen } from '@/app/actions/emailVorlagen';
import { beispielWerte, emailBauen, type VorlagenDefinition } from '@/app/utils/emails/vorlagen';

interface Props {
  definition: VorlagenDefinition;
  betreff: string;
  inhalt: string;
  rahmen: string;
  angepasst: boolean;
}

/** Bearbeiten einer E-Mail-Vorlage: Betreff, HTML-Inhalt, Platzhalter, Live-Vorschau, Testmail */
export default function EmailVorlageEditor({ angepasst, betreff: startBetreff, definition, inhalt: startInhalt, rahmen }: Props) {
  const router = useRouter();
  const toast = useRef<Toast | null>(null);
  const feld = useRef<HTMLTextAreaElement | null>(null);

  const istRahmen = definition.schluessel === 'rahmen';
  const [betreff, setBetreff] = useState(startBetreff);
  const [inhalt, setInhalt] = useState(startInhalt);
  const [optionaleFuellen, setOptionaleFuellen] = useState(true);
  const [laeuft, setLaeuft] = useState<'' | 'speichern' | 'test' | 'reset'>('');

  const geaendert = betreff !== startBetreff || inhalt !== startInhalt;

  // Live-Vorschau mit Beispielwerten (optionale Felder ein-/ausblendbar)
  const vorschau = useMemo(() => {
    if (istRahmen) {
      const inhaltBeispiel = '<h2 style="margin-top:0">Hallo Max,</h2><p>So sieht der Text einer E-Mail im Rahmen aus.</p>';
      return { betreff: '', html: emailBauen({ betreff: '', inhalt: inhaltBeispiel }, inhalt, {}).html };
    }
    const werte = beispielWerte(definition);
    if (!optionaleFuellen) definition.platzhalter.filter((p) => p.optional).forEach((p) => (werte[p.name] = ''));
    return emailBauen({ betreff, inhalt }, rahmen, werte);
  }, [betreff, definition, inhalt, istRahmen, optionaleFuellen, rahmen]);

  // Platzhalter an der Cursor-Position einfügen
  const einfuegen = (text: string) => {
    const el = feld.current;
    if (!el) return setInhalt((v) => v + text);
    const start = el.selectionStart ?? inhalt.length;
    const ende = el.selectionEnd ?? start;
    const neu = inhalt.slice(0, start) + text + inhalt.slice(ende);
    setInhalt(neu);
    requestAnimationFrame(() => {
      el.focus();
      el.selectionStart = el.selectionEnd = start + text.length;
    });
  };

  const meldung = (ok: boolean, summary: string, detail?: string) =>
    toast.current?.show({ severity: ok ? 'success' : 'error', summary, detail, life: ok ? 4000 : 8000 });

  const speichern = async () => {
    setLaeuft('speichern');
    const res = await vorlageSpeichern(definition.schluessel, betreff, inhalt);
    setLaeuft('');
    if (res.error) return meldung(false, 'Nicht gespeichert', res.error);
    meldung(true, 'Vorlage gespeichert', 'Ab sofort wird diese Fassung verschickt.');
    router.refresh();
  };

  const testen = async () => {
    setLaeuft('test');
    const res = await vorlageTesten(definition.schluessel, betreff, inhalt);
    setLaeuft('');
    if (res.error) return meldung(false, 'Testmail nicht gesendet', res.error);
    meldung(true, 'Testmail gesendet', `an ${res.gesendetAn} – mit Beispielwerten und der aktuellen (auch ungespeicherten) Fassung.`);
  };

  const zuruecksetzen = () =>
    confirmDialog({
      header: 'Auf Standard zurücksetzen?',
      message: 'Deine Anpassungen an dieser Vorlage werden gelöscht. Danach wird wieder der Standardtext verschickt.',
      acceptLabel: 'Zurücksetzen',
      rejectLabel: 'Abbrechen',
      accept: async () => {
        setLaeuft('reset');
        const res = await vorlageZuruecksetzen(definition.schluessel);
        setLaeuft('');
        if (res.error) return meldung(false, 'Nicht zurückgesetzt', res.error);
        setBetreff(definition.betreff);
        setInhalt(definition.inhalt);
        meldung(true, 'Standard wiederhergestellt');
        router.refresh();
      },
    });

  return (
    <div className="content-wrapper" style={{ padding: 16 }}>
      <Toast ref={toast} />
      <ConfirmDialog />
      <Link href="/admin/einstellungen/emails" style={{ alignItems: 'center', color: 'var(--primary)', display: 'inline-flex', gap: 6 }}>
        <ArrowLeft size={14} /> Alle Vorlagen
      </Link>
      <DividerBlock height={1} />
      <div style={{ alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ margin: 0 }}>{definition.name}</h1>
          <span className="text-meta">
            {definition.beschreibung} · Empfänger: {definition.empfaenger} · {angepasst ? 'angepasst' : 'Standardtext'}
            {geaendert ? ' · ungespeicherte Änderungen' : ''}
          </span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <Button disabled={!!laeuft || (!angepasst && !geaendert)} label="Auf Standard zurücksetzen" mode="tertiary" onClick={zuruecksetzen} size="small" />
          <Button disabled={!!laeuft} label={laeuft === 'test' ? 'Wird gesendet …' : 'Testmail an mich'} mode="secondary" onClick={testen} size="small" />
          <Button disabled={!!laeuft || !geaendert} label={laeuft === 'speichern' ? 'Wird gespeichert …' : 'Speichern'} mode="primary" onClick={speichern} size="small" />
        </div>
      </div>
      <DividerBlock height={1} />

      <div className="mobile-column" style={{ alignItems: 'flex-start', display: 'flex', gap: 16 }}>
        {/* Bearbeiten */}
        <div style={{ flex: 1, minWidth: 0, width: '100%' }}>
          <DashboardContainer header="Vorlage">
            {!istRahmen && (
              <>
                <label>Betreff</label>
                <InputText onChange={(e) => setBetreff(e.target.value)} style={{ width: '100%' }} value={betreff} />
                <DividerBlock height={1} />
              </>
            )}
            <label>{istRahmen ? 'Rahmen (HTML)' : 'Inhalt (HTML)'}</label>
            <InputTextarea
              autoResize
              onChange={(e) => setInhalt(e.target.value)}
              ref={feld}
              rows={18}
              spellCheck={false}
              style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12, width: '100%' }}
              value={inhalt}
            />
            <DividerBlock height={1} />
            <label>Platzhalter – Klick fügt an der Cursor-Position ein</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
              {definition.platzhalter.map((p) => (
                <button
                  key={p.name}
                  onClick={() => einfuegen(`{{${p.name}}}`)}
                  style={{ background: 'var(--background-container)', border: '1px solid var(--border-color)', borderRadius: 8, color: 'inherit', cursor: 'pointer', fontSize: 12, padding: '4px 8px' }}
                  title={`${p.beschreibung}${p.optional ? ' (optional)' : ''}`}
                  type="button"
                >
                  {`{{${p.name}}}`}
                  {p.optional ? ' ·opt.' : ''}
                </button>
              ))}
              {!istRahmen && definition.platzhalter.some((p) => p.name === 'link') && (
                <button
                  onClick={() => einfuegen('{{button:Jetzt öffnen}}')}
                  style={{ background: 'var(--background-container)', border: '1px dashed var(--border-color)', borderRadius: 8, color: 'inherit', cursor: 'pointer', fontSize: 12, padding: '4px 8px' }}
                  title="Button, der auf {{link}} zeigt – Beschriftung nach dem Doppelpunkt"
                  type="button"
                >
                  {'{{button:Text}}'}
                </button>
              )}
            </div>
            <DividerBlock height={1} />
            <details>
              <summary style={{ cursor: 'pointer', fontSize: 13 }}>Hilfe zur Platzhalter-Syntax</summary>
              <ul className="text-s" style={{ marginBottom: 0 }}>
                <li><code>{'{{name}}'}</code> – setzt den Wert ein (sicher, Zeilenumbrüche bleiben erhalten)</li>
                <li><code>{'{{#name}} … {{/name}}'}</code> – Abschnitt nur, wenn der Wert vorhanden ist</li>
                <li><code>{'{{^name}} … {{/name}}'}</code> – Abschnitt nur, wenn der Wert fehlt</li>
                <li><code>{'{{button:Beschriftung}}'}</code> – Button auf den Link, mit Ersatz-Link darunter</li>
                {istRahmen && <li><code>{'{{inhalt}}'}</code> – hier erscheint der Text der jeweiligen E-Mail (Pflicht)</li>}
              </ul>
            </details>
          </DashboardContainer>
        </div>

        {/* Vorschau */}
        <div style={{ flex: 1, minWidth: 0, width: '100%' }}>
          <DashboardContainer header="Vorschau (Beispielwerte)">
            {!istRahmen && (
              <>
                <span className="text-meta">Betreff</span>
                <div style={{ fontWeight: 600, marginBottom: 8 }}>{vorschau.betreff || '–'}</div>
                {definition.platzhalter.some((p) => p.optional) && (
                  <CheckBox checked={optionaleFuellen} label="Optionale Felder mit Beispielwerten füllen" onCheck={setOptionaleFuellen} />
                )}
                <DividerBlock height={0.5} />
              </>
            )}
            <iframe
              sandbox=""
              srcDoc={vorschau.html}
              style={{ background: '#fff', border: '1px solid var(--border-color)', borderRadius: 12, height: 640, width: '100%' }}
              title="E-Mail-Vorschau"
            />
          </DashboardContainer>
        </div>
      </div>
    </div>
  );
}
