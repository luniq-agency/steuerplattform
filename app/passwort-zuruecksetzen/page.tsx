'use client';

import { createClient } from '@/app/utils/supabase/client';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Button from '../components/buttons/Button';
import TextInput from '../components/inputs/TextInput';
import Column from '../components/layout/Column';
import Row from '../components/layout/Row';
import DividerBlock from '../components/DividerBlock';
import styles from '../components/auth/Auth.module.css';

type Stand = 'pruefe' | 'bereit' | 'ungueltig' | 'fertig';

// Ziel des Links aus der „Passwort vergessen“-Mail.
// Vorher: falsches Logo (conek), weiße Schrift auf hellem Grund, der Code aus dem Link wurde nie eingelöst
// und Fehler wurden nicht angezeigt.
export default function PasswordReset() {
  const [stand, setStand] = useState<Stand>('pruefe');
  const [password, setPassword] = useState('');
  const [wiederholung, setWiederholung] = useState('');
  const [fehler, setFehler] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Code aus dem Link gegen eine Sitzung tauschen (PKCE), sonst vorhandene Sitzung prüfen
  useEffect(() => {
    const supabase = createClient();
    const pruefen = async () => {
      const code = new URLSearchParams(window.location.search).get('code');
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) console.error('Reset-Code ungültig:', error);
        window.history.replaceState(null, '', window.location.pathname); // Code nicht in der Adresszeile lassen
      }
      const { data } = await supabase.auth.getUser();
      setStand(data.user ? 'bereit' : 'ungueltig');
    };
    pruefen();
  }, []);

  const speichern = async (e: React.FormEvent) => {
    e.preventDefault();
    setFehler('');
    if (password.length < 8) return setFehler('Das Passwort muss mindestens 8 Zeichen lang sein.');
    if (password !== wiederholung) return setFehler('Die Passwörter stimmen nicht überein.');

    setSubmitting(true);
    const { error } = await createClient().auth.updateUser({ password });
    setSubmitting(false);
    if (error) {
      console.error(error);
      return setFehler(
        /same|different/i.test(error.message)
          ? 'Das neue Passwort muss sich vom bisherigen unterscheiden.'
          : 'Das Passwort konnte nicht gespeichert werden. Bitte fordere einen neuen Link an.'
      );
    }
    setStand('fertig');
    setTimeout(() => window.location.assign('/'), 1500); // Startseite leitet in den eigenen Bereich weiter
  };

  return (
    <main className="auth-page">
      <Row height="100%">
        <Column alignItems="center" justifyContent="center">
          <div style={{ maxWidth: 360, width: '100%' }}>
            <Column alignItems="center" gap={0}>
              <Link href="/">
                <Image alt="ADVACT Logo" height={30} src="/advact-logo-black.png" width={80} />
              </Link>
              <DividerBlock height={1} />
              <h1>Neues Passwort</h1>
              <DividerBlock height={1} />

              {stand === 'pruefe' && <p>Link wird geprüft …</p>}

              {stand === 'ungueltig' && (
                <Column alignItems="center" gap={12}>
                  <p style={{ textAlign: 'center' }}>Der Link ist ungültig oder abgelaufen. Bitte fordere auf der Anmeldeseite einen neuen an.</p>
                  <Link href="/" style={{ color: 'var(--primary)' }}>Zur Anmeldung</Link>
                </Column>
              )}

              {stand === 'bereit' && (
                <form className={styles.authForm} onSubmit={speichern} style={{ width: '100%' }}>
                  <TextInput label="Neues Passwort" onChange={setPassword} type="password" value={password} />
                  <TextInput label="Passwort wiederholen" onChange={setWiederholung} type="password" value={wiederholung} />
                  {fehler && <p className={styles.error}>{fehler}</p>}
                  <Button
                    disabled={!password || !wiederholung || submitting}
                    label={submitting ? 'Wird gespeichert …' : 'Passwort speichern'}
                    mode="primary"
                    type="submit"
                    width="100%"
                  />
                </form>
              )}

              {stand === 'fertig' && <p>Dein Passwort wurde geändert. Du wirst weitergeleitet …</p>}
            </Column>
          </div>
        </Column>
        <div className="mobile-hidden" style={{ backgroundImage: 'url(/bilder/hero.jpg)', backgroundSize: 'cover', width: '100%' }} />
      </Row>
    </main>
  );
}
