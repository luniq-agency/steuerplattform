import Link from 'next/link';

// Wird angezeigt, wenn ein Datensatz nicht existiert oder der Nutzer ihn nicht sehen darf
export default function NotFound() {
  return (
    <main style={{ alignItems: 'center', display: 'flex', flexDirection: 'column', gap: 12, justifyContent: 'center', minHeight: '60vh', padding: 24, textAlign: 'center' }}>
      <h1>Nicht gefunden</h1>
      <p style={{ margin: 0, maxWidth: 420 }}>
        Diese Seite gibt es nicht, oder du hast keinen Zugriff darauf.
      </p>
      <Link href="/" style={{ color: 'var(--primary)' }}>Zur Startseite</Link>
    </main>
  );
}
