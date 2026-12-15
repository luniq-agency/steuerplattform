"use client"

import Button from "../buttons/Button";
import Column from "../layout/Column";
import { login, resetPassword, signInWithGoogle } from "@/app/actions/auth";
import styles from "./Auth.module.css";
import TextInput from "../inputs/TextInput";
import { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { redirect } from "next/navigation";
import ErrorMessage from "../ui/ErrorMessage";

// Fehler immer als lesbaren Text anzeigen (ein Error-Objekt würde die Seite abstürzen lassen)
const fehlerText = (err: unknown) => {
    const text = err instanceof Error ? err.message : String(err ?? '');
    if (/Server Action .* was not found/i.test(text)) {
        return 'Die App wurde aktualisiert. Bitte lade die Seite neu und versuche es noch einmal.';
    }
    return text || 'Die Anmeldung ist fehlgeschlagen. Bitte versuche es erneut.';
};

export default function SignInForm() {
    const { userProfile } = useAuth();

    // REDIRECT
    useEffect(() => {
        if (!userProfile) return;
        switch (userProfile?.rolle) {
            case 'admin':
            case 'partner':
                redirect('/admin');
                break;
            case 'agency':
                redirect('/agentur');
                break;
            case 'client':
                redirect('/dashboard');
                break;
        }
    })

    // INPUTS
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    // STATES
    const [error, setError] = useState('');

    // Fehler aus dem Google-Login (/auth/callback leitet mit ?fehler=… hierher zurück)
    useEffect(() => {
        const fehler = new URLSearchParams(window.location.search).get('fehler');
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (fehler) setError(fehler);
    }, []);
    const [method, setMethod] = useState<'email' | 'google' | 'reset' | null>(null);
    const [resetInfo, setResetInfo] = useState('');
    const [submitting, setSubmitting] = useState(false);

    // ACTIONS
    const signIn = async (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitting(true);

        try {
            const result = await login(email, password);
            if (result?.error) {
                setError(result.error);
                setSubmitting(false);
                return;
            }
            if (result?.ziel) window.location.assign(result.ziel);
        } catch (err) {
            console.error('Login fehlgeschlagen:', err);
            setError(fehlerText(err));
            setSubmitting(false);
        }
    };

    const googleSignin = async () => {
        setError('');
        setSubmitting(true);
        try {
            const result = await signInWithGoogle();
            if (result?.error) {
                setError(result.error);
                setSubmitting(false);
            }
        } catch (err) {
            // redirect() aus der Server-Action ist kein Fehler – Next.js leitet dann selbst weiter
            if (err && typeof err === 'object' && 'digest' in err && String((err as { digest?: string }).digest).startsWith('NEXT_REDIRECT')) throw err;
            console.error('Google-Login fehlgeschlagen:', err);
            setError(fehlerText(err));
            setSubmitting(false);
        }
    };

    const passwortVergessen = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setResetInfo('');
        setSubmitting(true);
        try {
            await resetPassword(email.trim());
        } catch (err) {
            // Fehler (z. B. zu viele Anfragen) protokollieren, aber nicht verraten, ob die Adresse existiert
            console.error('Passwort-Reset fehlgeschlagen:', err);
        }
        setSubmitting(false);
        setResetInfo('Falls es zu dieser Adresse ein Konto gibt, haben wir dir einen Link geschickt. Schau auch im Spam-Ordner nach.');
    };

    return (
        <div className={styles.authForm}>
            <Button type="button" icon={Mail} label="Mit E-Mail anmelden" onClick={() => setMethod('email')} width="100%" />
            <Button type="button" image="/icons/google.svg" label="Mit Google anmelden" onClick={googleSignin} disabled={submitting} width="100%" />
            {method === 'email' && (<form className={styles.authForm} onSubmit={signIn}>
                <TextInput label="E-Mail-Adresse" onChange={setEmail} value={email} />
                <Column alignItems="end" gap={4}>
                    <TextInput label="Passwort" onChange={setPassword} type="password" value={password} />
                    <button
                        onClick={() => { setError(''); setResetInfo(''); setMethod('reset'); }}
                        style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', fontSize: 13, padding: 0 }}
                        type="button"
                    >
                        Passwort vergessen?
                    </button>
                </Column>
                <Button disabled={!email || !password} label="Anmelden" mode="secondary" type="submit" width="100%" />
            </form>)}
            {method === 'reset' && (
                <form className={styles.authForm} onSubmit={passwortVergessen}>
                    <span>Gib deine E-Mail-Adresse ein. Wir schicken dir einen Link, mit dem du ein neues Passwort festlegen kannst.</span>
                    <TextInput label="E-Mail-Adresse" onChange={setEmail} type="email" value={email} />
                    <Button disabled={!email || submitting} label={submitting ? 'Wird gesendet …' : 'Link senden'} mode="secondary" type="submit" width="100%" />
                    {resetInfo && <p style={{ margin: 0 }}>{resetInfo}</p>}
                    <button onClick={() => setMethod('email')} style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', padding: 0 }} type="button">
                        Zurück zur Anmeldung
                    </button>
                </form>
            )}
            {error && <p className={styles.error}>{error}</p>}
            <span style={{ textAlign: 'center' }}>Du hast noch keinen Account? <a href="/registrieren"><strong>Jetzt registrieren</strong></a></span>
        </div>

    )
}