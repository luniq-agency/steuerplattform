// Früher fest eingebauter Rahmen. Der Rahmen ist jetzt die Vorlage „rahmen“ und im Admin bearbeitbar
// (Einstellungen → E-Mail-Vorlagen). Der Versand (emailMitVorlage) nutzt automatisch die gespeicherte Fassung.
// Diese Funktion bleibt nur für eventuellen Alt-Code und nutzt den Standard-Rahmen.
import { esc, rendern, vorlageDefinition } from './vorlagen';

export { esc };

export function wrapEmailTemplate(bodyHtml: string): string {
  return rendern(vorlageDefinition('rahmen')!.inhalt, { inhalt: bodyHtml });
}
