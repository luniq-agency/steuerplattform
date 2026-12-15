import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Umgeht RLS: nur in Server Actions, Route Handlern und Server-Komponenten verwenden,
// und nur nach eigener Berechtigungsprüfung.
//
// Der Client wird erst beim ersten Zugriff erzeugt (nicht beim Laden der Datei).
// Sonst bricht `next build` ab, wenn Next.js die Routen beim Bauen auswertet und die
// Umgebungsvariablen dort (noch) nicht gesetzt sind – z. B. bei Preview-Builds.
let client: SupabaseClient | null = null;

function holen(): SupabaseClient {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('Supabase-Admin: NEXT_PUBLIC_SUPABASE_URL oder SUPABASE_SERVICE_ROLE_KEY fehlt.');
  }
  client = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  return client;
}

// Gleiche Verwendung wie bisher: supabaseAdmin.from(...), supabaseAdmin.auth.admin…, supabaseAdmin.storage…
export const supabaseAdmin = new Proxy({} as SupabaseClient, {
  get(_ziel, eigenschaft) {
    const c = holen();
    const wert = Reflect.get(c, eigenschaft, c);
    return typeof wert === 'function' ? wert.bind(c) : wert;
  },
});
