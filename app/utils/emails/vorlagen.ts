// Alle E-Mails, die an Mandanten/Agenturen rausgehen – zentral, mit Standardtexten.
// Die Texte sind im Admin unter Einstellungen → E-Mail-Vorlagen bearbeitbar (Tabelle email_vorlage);
// fehlt dort ein Eintrag, gilt der Standard aus dieser Datei.
// Rein (kein server-only): wird auch für die Live-Vorschau im Browser genutzt.

export type VorlagenSchluessel =
  | 'rahmen'
  | 'upload_link'
  | 'upload_code'
  | 'zahlungserinnerung'
  | 'benachrichtigung'
  | 'agentur_einladung'
  | 'admin_einladung';

export type Platzhalter = { name: string; beschreibung: string; beispiel: string; optional?: boolean };

export type VorlagenDefinition = {
  schluessel: VorlagenSchluessel;
  name: string;
  beschreibung: string;
  empfaenger: string;
  platzhalter: Platzhalter[];
  betreff: string;
  inhalt: string;
};

// ---------- Platzhalter-Syntax ----------
// {{name}}                 Wert (HTML-sicher, Zeilenumbrüche werden zu <br>)
// {{#name}} … {{/name}}    Abschnitt nur anzeigen, wenn „name“ einen Wert hat
// {{^name}} … {{/name}}    Abschnitt nur anzeigen, wenn „name“ LEER ist
// {{button:Beschriftung}}  Button, der auf {{link}} zeigt (inkl. Ersatz-Link darunter)
// Im Rahmen: {{inhalt}} = der Text der jeweiligen E-Mail

export const esc = (value: unknown) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!
  );

export const buttonHtml = (label: string, url: string) => `
  <p style="margin: 32px 0;">
    <a href="${esc(url)}" style="background-color: #1f1f1f; color: #ffffff; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: bold; display: inline-block;">
      ${esc(label)}
    </a>
  </p>
  <p style="font-size: 13px; color: #9aa5b1;">Falls der Button nicht funktioniert, kopiere diesen Link in deinen Browser:<br />${esc(url)}</p>`;

type Werte = Record<string, string | number | null | undefined>;
const hatWert = (v: unknown) => v !== null && v !== undefined && String(v).trim() !== '';

/** Platzhalter ersetzen. `html=false` für den Betreff (kein HTML, kein Escaping). */
export function rendern(vorlage: string, werte: Werte, { html = true } = {}): string {
  let text = vorlage;
  // Abschnitte (verschachtelt nicht nötig)
  text = text.replace(/\{\{([#^])\s*(\w+)\s*\}\}([\s\S]*?)\{\{\/\s*\2\s*\}\}/g, (_, art, name, innen) =>
    (art === '#') === hatWert(werte[name]) ? innen : ''
  );
  // Button
  text = text.replace(/\{\{\s*button\s*:\s*([^}]+?)\s*\}\}/g, (_, label) =>
    html ? buttonHtml(label, String(werte.link ?? '')) : label
  );
  // Rohes HTML nur für {{inhalt}} im Rahmen (kommt aus einer bereits gerenderten Vorlage)
  text = text.replace(/\{\{\s*inhalt\s*\}\}/g, () => String(werte.inhalt ?? ''));
  // Werte
  text = text.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, name) => {
    const v = werte[name];
    if (!hatWert(v)) return '';
    return html ? esc(v).replace(/\n/g, '<br />') : String(v);
  });
  return text;
}

// ---------- Standardtexte ----------

const KLEIN = 'font-size: 13px; color: #9aa5b1;';

export const VORLAGEN: VorlagenDefinition[] = [
  {
    schluessel: 'rahmen',
    name: 'Rahmen (Kopf & Fußzeile)',
    beschreibung: 'Umgibt jede E-Mail: Logo, Hintergrund, Fußzeile mit Kontaktdaten.',
    empfaenger: 'alle E-Mails',
    platzhalter: [{ name: 'inhalt', beschreibung: 'Text der jeweiligen E-Mail (Pflicht)', beispiel: '' }],
    betreff: '',
    inhalt: `<div style="background-color: #f6f6f4; padding: 40px 20px; font-family: Arial, Helvetica, sans-serif;">
  <div style="max-width: 640px; margin: 0 auto;">
    <img src="https://advact.de/advact-logo-black.png" alt="ADVACT" style="height: 48px; margin-bottom: 24px; width: 80px" />
    <div style="background-color: #ffffff; border-radius: 8px; padding: 40px; color: #333333; font-size: 15px; line-height: 1.6;">
      {{inhalt}}
    </div>
    <div style="text-align: center; color: #9aa5b1; font-size: 13px; margin-top: 24px;">
      <strong>ADVACT</strong> | Klaus-Groth-Straße 9 | 30655 Hannover<br />
      Tel: 0178 - 8590234 | E-Mail: info@advact.de
    </div>
  </div>
</div>`,
  },
  {
    schluessel: 'upload_link',
    name: 'Dokumente anfordern (Upload-Link)',
    beschreibung: 'Wenn Admin oder Agentur Dokumente anfordert. Enthält einen sicheren Link zum Hochladen.',
    empfaenger: 'Mandant',
    platzhalter: [
      { name: 'vorname', beschreibung: 'Vorname des Mandanten', beispiel: 'Max' },
      { name: 'bearbeiter', beschreibung: 'Name der anfordernden Person', beispiel: 'Erika Beispiel' },
      { name: 'vorgang', beschreibung: 'Titel des Vorgangs', beispiel: 'Einkommensteuer 2026', optional: true },
      { name: 'nachricht', beschreibung: 'Persönliche Nachricht', beispiel: 'Bitte die Lohnsteuerbescheinigung mitschicken.', optional: true },
      { name: 'link', beschreibung: 'Upload-Link', beispiel: 'https://app.advact.de/hochladen/beispiel' },
      { name: 'tage', beschreibung: 'Gültigkeit in Tagen', beispiel: '14' },
    ],
    betreff: 'Bitte lade {{^vorgang}}deine {{/vorgang}}Unterlagen hoch{{#vorgang}}: {{vorgang}}{{/vorgang}}',
    inhalt: `<h2 style="margin-top: 0;">Hallo {{vorname}},</h2>
<p>{{bearbeiter}} bittet dich, Unterlagen {{#vorgang}}für <strong>{{vorgang}}</strong>{{/vorgang}}{{^vorgang}}für deine Steuer- bzw. Buchhaltungsangelegenheiten{{/vorgang}} hochzuladen. Über den folgenden Link kannst du deine Dokumente sicher übermitteln – ein Konto brauchst du dafür nicht.</p>
{{#nachricht}}<div style="background: #f6f6f4; border-left: 3px solid #1f1f1f; border-radius: 4px; padding: 12px 16px; margin: 16px 0;">
  <p style="margin: 0 0 4px; ${KLEIN}">Nachricht von {{bearbeiter}}:</p>
  <p style="margin: 0;">{{nachricht}}</p>
</div>{{/nachricht}}
{{button:Dokumente hochladen}}
<p style="${KLEIN}">Der Link ist {{tage}} Tage gültig. Zur Sicherheit senden wir dir beim Öffnen einen Bestätigungscode an diese E-Mail-Adresse.</p>`,
  },
  {
    schluessel: 'upload_code',
    name: 'Bestätigungscode für den Upload',
    beschreibung: 'Wird beim Öffnen des Upload-Links verschickt, um die E-Mail-Adresse zu bestätigen.',
    empfaenger: 'Mandant',
    platzhalter: [
      { name: 'code', beschreibung: '6-stelliger Code', beispiel: '483920' },
      { name: 'minuten', beschreibung: 'Gültigkeit in Minuten', beispiel: '10' },
    ],
    betreff: 'Dein Code: {{code}}',
    inhalt: `<h2 style="margin-top: 0;">Dein Bestätigungscode</h2>
<p>Gib diesen Code auf der Upload-Seite ein, um deine Dokumente hochzuladen:</p>
<p style="font-size: 32px; font-weight: bold; letter-spacing: 6px; margin: 24px 0;">{{code}}</p>
<p style="${KLEIN}">Der Code ist {{minuten}} Minuten gültig. Falls du keinen Code angefordert hast, kannst du diese E-Mail ignorieren.</p>`,
  },
  {
    schluessel: 'zahlungserinnerung',
    name: 'Zahlungserinnerung',
    beschreibung: 'Mahnwesen: bei überfälligen Rechnungen (max. 3, frühestens alle 7 Tage). Nicht bei laufender Zahlung.',
    empfaenger: 'Mandant',
    platzhalter: [
      { name: 'vorname', beschreibung: 'Vorname des Mandanten', beispiel: 'Max' },
      { name: 'rechnungsnummer', beschreibung: 'Rechnungsnummer', beispiel: 'RE-2026-0042' },
      { name: 'betrag', beschreibung: 'Betrag inkl. Währung', beispiel: '249,00 €' },
      { name: 'faellig_am', beschreibung: 'Zahlungsziel', beispiel: '01.12.2026' },
      { name: 'link', beschreibung: 'Link zur Zahlseite', beispiel: 'https://invoice.stripe.com/beispiel' },
      { name: 'stufe', beschreibung: 'Nummer der Erinnerung (1, 2, 3)', beispiel: '1' },
      { name: 'folgeerinnerung', beschreibung: 'gesetzt ab der 2. Erinnerung', beispiel: '', optional: true },
    ],
    betreff: '{{#folgeerinnerung}}{{stufe}}. {{/folgeerinnerung}}Zahlungserinnerung: Rechnung {{rechnungsnummer}}',
    inhalt: `<h2 style="margin-top: 0;">Hallo {{vorname}},</h2>
<p>{{^folgeerinnerung}}vielleicht ist es im Alltag untergegangen:{{/folgeerinnerung}}{{#folgeerinnerung}}wir möchten dich noch einmal erinnern:{{/folgeerinnerung}} Die Rechnung <strong>{{rechnungsnummer}}</strong> über <strong>{{betrag}}</strong> war am {{faellig_am}} fällig und ist bei uns noch nicht als bezahlt verbucht.</p>
<p>Über den folgenden Link kannst du die Rechnung ansehen und direkt bezahlen:</p>
{{button:Rechnung bezahlen}}
<p style="${KLEIN}">Falls du bereits bezahlt hast, betrachte diese E-Mail bitte als gegenstandslos.</p>`,
  },
  {
    schluessel: 'benachrichtigung',
    name: 'Benachrichtigung',
    beschreibung: 'Zusätzlich zur Benachrichtigung in der App (neuer Vorgang, neue Dokumente, Rückfrage …), wenn der Empfänger E-Mails erlaubt.',
    empfaenger: 'Mandant, Agentur, Admin',
    platzhalter: [
      { name: 'vorname', beschreibung: 'Vorname des Empfängers', beispiel: 'Max' },
      { name: 'titel', beschreibung: 'Titel der Benachrichtigung', beispiel: 'Neuer Vorgang' },
      { name: 'text', beschreibung: 'Text der Benachrichtigung', beispiel: 'Erika Beispiel hat den Vorgang „Einkommensteuer 2026“ für dich erstellt.' },
      { name: 'link', beschreibung: 'Link in die App', beispiel: 'https://app.advact.de/dashboard' },
    ],
    betreff: '{{titel}}',
    inhalt: `<h2 style="margin-top: 0;">Hallo {{vorname}},</h2>
<p><strong>{{titel}}</strong></p>
<p>{{text}}</p>
{{button:In ADVACT öffnen}}
<p style="${KLEIN}">Du bekommst diese E-Mail, weil du E-Mail-Benachrichtigungen aktiviert hast. Unter „Einstellungen“ in ADVACT kannst du sie anpassen.</p>`,
  },
  {
    schluessel: 'agentur_einladung',
    name: 'Einladung Agentur',
    beschreibung: 'Wenn ein Admin eine Agentur anlegt oder die Einladung erneut sendet.',
    empfaenger: 'Agentur',
    platzhalter: [
      { name: 'vorname', beschreibung: 'Vorname der eingeladenen Person', beispiel: 'Erika' },
      { name: 'firma', beschreibung: 'Name der Agentur', beispiel: 'Beispiel Consulting', optional: true },
      { name: 'link', beschreibung: 'Link zum Anlegen des Kontos', beispiel: 'https://app.advact.de/konto-erstellen/1?code=beispiel' },
    ],
    betreff: 'Deine Einladung zu ADVACT',
    inhalt: `<h2 style="margin-top: 0;">Hallo {{vorname}},</h2>
<p>du wurdest{{#firma}} für <strong>{{firma}}</strong>{{/firma}} als Agenturpartner zu ADVACT eingeladen. Über ADVACT verwaltest du deine Mandanten, ihre Dokumente und Vorgänge an einem Ort.</p>
<p>Lege jetzt dein Passwort fest, um dein Konto zu aktivieren:</p>
{{button:Konto aktivieren}}
<p style="${KLEIN}">Der Link ist nur für dich bestimmt und kann einmal verwendet werden.</p>`,
  },
  {
    schluessel: 'admin_einladung',
    name: 'Einladung Administrator',
    beschreibung: 'Wenn ein Admin eine weitere Person als Administrator einlädt oder die Einladung erneut sendet.',
    empfaenger: 'neuer Admin',
    platzhalter: [
      { name: 'vorname', beschreibung: 'Vorname der eingeladenen Person', beispiel: 'Erika' },
      { name: 'eingeladen_von', beschreibung: 'Name des einladenden Admins', beispiel: 'Lukas Rauhaus', optional: true },
      { name: 'link', beschreibung: 'Link zum Anlegen des Kontos', beispiel: 'https://app.advact.de/konto-erstellen/1?code=beispiel' },
    ],
    betreff: 'Deine Einladung als Administrator bei ADVACT',
    inhalt: `<h2 style="margin-top: 0;">Hallo {{vorname}},</h2>
<p>{{#eingeladen_von}}{{eingeladen_von}} hat dich{{/eingeladen_von}}{{^eingeladen_von}}Du wurdest{{/eingeladen_von}} als <strong>Administrator</strong> zu ADVACT eingeladen{{^eingeladen_von}}{{/eingeladen_von}}. Als Admin hast du Zugriff auf alle Mandanten, Agenturen, Vorgänge und Rechnungen.</p>
<p>Lege jetzt dein Passwort fest, um dein Konto zu aktivieren:</p>
{{button:Konto aktivieren}}
<p style="${KLEIN}">Der Link ist nur für dich bestimmt und kann einmal verwendet werden. Falls du diese Einladung nicht erwartet hast, ignoriere die E-Mail bitte.</p>`,
  },
];

export const vorlageDefinition = (s: string) => VORLAGEN.find((v) => v.schluessel === s) ?? null;

export const beispielWerte = (d: VorlagenDefinition): Werte =>
  Object.fromEntries(d.platzhalter.map((p) => [p.name, p.beispiel]));

/** Komplette E-Mail bauen: Betreff + Inhalt mit Werten füllen, in den Rahmen setzen */
export function emailBauen(
  vorlage: { betreff: string; inhalt: string },
  rahmen: string,
  werte: Werte
): { betreff: string; html: string } {
  const inhalt = rendern(vorlage.inhalt, werte);
  const html = rahmen.includes('{{inhalt}}') || /\{\{\s*inhalt\s*\}\}/.test(rahmen)
    ? rendern(rahmen, { inhalt })
    : `${rahmen}${inhalt}`; // Rahmen ohne Platzhalter: Inhalt anhängen statt verlieren
  return { betreff: rendern(vorlage.betreff, werte, { html: false }).replace(/\s+/g, ' ').trim(), html };
}
