// Ladeanzeige für Seitenwechsel (loading.tsx). Bewusst ohne PrimeReact: läuft als Server-Komponente.
export default function SeitenLaden() {
  return (
    <div aria-busy="true" aria-label="Seite wird geladen" className="content-wrapper" style={{ padding: 16 }}>
      <div className="lade-skelett" style={{ height: 32, marginBottom: 24, maxWidth: 260 }} />
      <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', marginBottom: 24 }}>
        <div className="lade-skelett" style={{ height: 96 }} />
        <div className="lade-skelett" style={{ height: 96 }} />
        <div className="lade-skelett" style={{ height: 96 }} />
      </div>
      <div className="lade-skelett" style={{ height: 320 }} />
    </div>
  );
}
