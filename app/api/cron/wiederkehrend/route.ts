import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/app/utils/supabase/admin';
import { heuteBerlin, Intervall, wiederholungsDatum } from '@/app/utils/ausgaben/wiederholung';
import { kursZuEUR } from '@/app/utils/ausgaben/wechselkurs';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Legt fällige wiederkehrende Ausgaben an (täglich per Vercel Cron)
export async function GET(req: Request) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const heute = heuteBerlin();

  const { data: vorlagen, error } = await supabaseAdmin
    .from('ausgabe')
    .select('*')
    .eq('wiederholung_aktiv', true)
    .not('intervall', 'is', null)
    .lte('naechste_faelligkeit', heute)
    .limit(500);

  if (error) {
    console.error('Wiederkehrende Ausgaben konnten nicht geladen werden:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const ergebnis = { vorlagen: vorlagen?.length ?? 0, angelegt: 0, fehler: 0 };

  for (const v of vorlagen ?? []) {
    const intervall = v.intervall as Intervall;
    const start = String(v.datum).slice(0, 10);
    let nr = Number(v.wiederholung_nr) || 0;
    let faellig = String(v.naechste_faelligkeit).slice(0, 10);

    try {
      // Nachholen, falls der Job mal einen Tag ausgefallen ist (max. 12 auf einmal)
      for (let runde = 0; faellig <= heute && runde < 12; runde++) {
        nr += 1;

        // Fremdwährung: Originalbetrag mit dem EZB-Kurs des neuen Datums umrechnen
        let betraege = {
          betrag_brutto: v.betrag_brutto,
          betrag_gesamt: v.betrag_gesamt,
          betrag_netto: v.betrag_netto,
          betrag_steuern: v.betrag_steuern,
          wechselkurs: v.wechselkurs,
          kurs_datum: v.kurs_datum,
        };
        if (v.waehrung && v.waehrung !== 'EUR' && v.betrag_original) {
          const k = await kursZuEUR(v.waehrung, faellig);
          if (!k) throw new Error(`Kein Wechselkurs für ${v.waehrung} am ${faellig}`);
          const brutto = Math.round(Number(v.betrag_original) * k.kurs * 100) / 100;
          const netto = Math.round((brutto / (1 + Number(v.steuersatz || 0))) * 100) / 100;
          betraege = {
            betrag_brutto: brutto,
            betrag_gesamt: brutto,
            betrag_netto: netto,
            betrag_steuern: Math.round((brutto - netto) * 100) / 100,
            wechselkurs: k.kurs,
            kurs_datum: k.datum,
          };
        }

        const { error: insertError } = await supabaseAdmin.from('ausgabe').insert({
          beleg: null, // für die neue Periode gibt es noch keinen Beleg
          bestaetigt: false,
          ...betraege,
          betrag_original: v.betrag_original,
          bezeichnung: v.bezeichnung,
          created_by: v.created_by,
          datum: faellig,
          konto: v.konto,
          lieferant: v.lieferant,
          quelle: 'wiederkehrend',
          rechnungsnummer: null,
          status: 'open',
          steuersatz: v.steuersatz,
          team: v.team,
          waehrung: v.waehrung ?? 'EUR',
          wiederholung_von: v.id,
        });
        if (insertError) throw insertError;
        ergebnis.angelegt++;
        faellig = wiederholungsDatum(start, intervall, nr + 1);
      }

      await supabaseAdmin
        .from('ausgabe')
        .update({ wiederholung_nr: nr, naechste_faelligkeit: faellig })
        .eq('id', v.id);
    } catch (err) {
      console.error(`Wiederholung für Ausgabe ${v.id} fehlgeschlagen:`, err);
      ergebnis.fehler++;
    }
  }

  return NextResponse.json(ergebnis);
}
