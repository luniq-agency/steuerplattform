'use client';

import { useEffect, useRef, useState } from 'react';
import { Toast } from 'primereact/toast';
import { Dialog } from 'primereact/dialog';
import { Camera, Trash2 } from 'lucide-react';
import { useAuth } from '@/app/context/AuthContext';
import { createClient } from '@/app/utils/supabase/client';
import { parseDate, toDateString } from '@/app/utils/formats';
import { family_options, job_categories } from '@/app/constants/Constants';
import { profilbildSetzen, profilSpeichern } from '@/app/actions/profil/profil';
import Button from '@/app/components/buttons/Button';
import DashboardContainer from '@/app/components/layout/DashboardContainer';
import DividerBlock from '@/app/components/DividerBlock';
import Grid from '@/app/components/layout/Grid';
import Row from '@/app/components/layout/Row';
import { TextInputLabel } from '@/app/components/forms/FormElements';
import { DatePicker } from '@/app/components/forms/datepicker/DatePicker';
import { SelectLabel } from '@/app/components/inputs/select/SelectLabel';
import NumberInputLabel from '@/app/components/inputs/number/NumberInputLabel';
import TextInput from '@/app/components/inputs/TextInput';
import { UserAvatar } from '@/app/components/UserAvatar';
import IbanInputLabel from '@/app/components/forms/IbanInputLabel';
import { geburtsdatumFehler, mandantFehler } from '@/app/utils/validierung';

const AVATAR_BUCKET = 'avatare';
const MIN_PASSWORT = 8;

/** Bild quadratisch zuschneiden und auf 512 px verkleinern (spart Speicher und Ladezeit) */
async function bildVorbereiten(datei: File): Promise<Blob> {
    const bild = await createImageBitmap(datei);
    const seite = Math.min(bild.width, bild.height);
    const ziel = Math.min(512, seite);
    const canvas = document.createElement('canvas');
    canvas.width = ziel;
    canvas.height = ziel;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bild, (bild.width - seite) / 2, (bild.height - seite) / 2, seite, seite, 0, 0, ziel, ziel);
    return new Promise((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Bild konnte nicht verarbeitet werden.'))), 'image/webp', 0.85)
    );
}

const avatarPfad = (profilId: number) => `${profilId}/avatar-${Date.now()}.webp`;

export default function ProfilSeite() {
    const { refreshProfile, userProfile } = useAuth();
    const toast = useRef<Toast | null>(null);
    const bildRef = useRef<HTMLInputElement | null>(null);

    // PERSÖNLICHE DATEN
    const [vorname, setVorname] = useState('');
    const [nachname, setNachname] = useState('');
    const [telefon, setTelefon] = useState('');
    const [firma, setFirma] = useState('');
    const [strasse, setStrasse] = useState('');
    const [hausnummer, setHausnummer] = useState('');
    const [plz, setPlz] = useState('');
    const [ort, setOrt] = useState('');
    // nur Mandanten
    const [geburtsdatum, setGeburtsdatum] = useState<Date | null>(null);
    const [geburtsdatumUngueltig, setGeburtsdatumUngueltig] = useState(false);
    const [beruf, setBeruf] = useState('');
    const [berufsstatus, setBerufsstatus] = useState('');
    const [familienstand, setFamilienstand] = useState('');
    const [kinder, setKinder] = useState(0);
    const [steuerId, setSteuerId] = useState('');
    const [iban, setIban] = useState('');

    // E-MAIL & PASSWORT
    const [neueEmail, setNeueEmail] = useState('');
    const [passwort, setPasswort] = useState('');
    const [passwortWdh, setPasswortWdh] = useState('');
    const [passwortDialog, setPasswortDialog] = useState(false);

    // STATES
    const [bildLaeuft, setBildLaeuft] = useState(false);
    const [speichert, setSpeichert] = useState(false);
    const [emailLaeuft, setEmailLaeuft] = useState(false);
    const [passwortLaeuft, setPasswortLaeuft] = useState(false);

    const profilId = userProfile?.id;
    useEffect(() => {
        if (!userProfile) return;
        const p = userProfile;
        /* eslint-disable react-hooks/set-state-in-effect */
        setVorname(p.vorname ?? '');
        setNachname(p.nachname ?? '');
        setTelefon(p.telefon ?? '');
        setFirma(p.firma ?? '');
        setStrasse(p.strasse ?? '');
        setHausnummer(p.hausnummer ?? '');
        setPlz(p.plz ?? '');
        setOrt(p.ort ?? '');
        setGeburtsdatum(parseDate(p.geburtsdatum));
        setBeruf(p.beruf ?? '');
        setBerufsstatus(p.berufsstatus ?? '');
        setFamilienstand(p.familienstand ?? '');
        setKinder(p.kinder ?? 0);
        setSteuerId(p.steuer_id ?? '');
        setIban(p.iban ?? '');
        /* eslint-enable react-hooks/set-state-in-effect */
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [profilId]);

    if (!userProfile) return null;
    const mandant = userProfile.rolle === 'client';

    const meldung = (ok: boolean, summary: string, detail?: string) =>
        toast.current?.show({ severity: ok ? 'success' : 'error', summary, detail, life: ok ? 3000 : 6000 });

    // ---------- Profilbild ----------
    const bildHochladen = async (datei?: File) => {
        if (!datei) return;
        if (!datei.type.startsWith('image/')) return meldung(false, 'Bitte ein Bild wählen.');
        setBildLaeuft(true);
        try {
            const blob = await bildVorbereiten(datei);
            const pfad = avatarPfad(userProfile.id);
            const { error } = await createClient().storage
                .from(AVATAR_BUCKET)
                .upload(pfad, blob, { contentType: 'image/webp', upsert: true });
            if (error) throw error;
            const res = await profilbildSetzen(pfad);
            if (res.error) throw new Error(res.error);
            await refreshProfile();
            meldung(true, 'Profilbild aktualisiert');
        } catch (err) {
            console.error(err);
            meldung(false, 'Profilbild nicht gespeichert', err instanceof Error ? err.message : undefined);
        } finally {
            setBildLaeuft(false);
            if (bildRef.current) bildRef.current.value = '';
        }
    };

    const bildEntfernen = async () => {
        setBildLaeuft(true);
        const res = await profilbildSetzen(null);
        setBildLaeuft(false);
        if (res.error) return meldung(false, 'Nicht entfernt', res.error);
        await refreshProfile();
        meldung(true, 'Profilbild entfernt');
    };

    // ---------- Daten ----------
    const datenSpeichern = async () => {
        const pruefung = [
            ...mandantFehler(
                mandant
                    ? { vorname, nachname, steuer_id: steuerId, iban, kinder, geburtsdatum: toDateString(geburtsdatum) }
                    : { vorname, nachname }
            ),
            ...(geburtsdatumUngueltig ? ['Das Geburtsdatum ist ungültig.'] : []),
        ];
        if (pruefung.length) return meldung(false, 'Bitte Angaben prüfen', pruefung.join(' '));
        setSpeichert(true);
        const res = await profilSpeichern({
            vorname,
            nachname,
            telefon,
            strasse,
            hausnummer,
            plz,
            ort,
            ...(mandant
                ? {
                      geburtsdatum: toDateString(geburtsdatum),
                      beruf,
                      berufsstatus,
                      familienstand,
                      kinder,
                      steuer_id: steuerId,
                      iban,
                  }
                : { firma }),
        });
        setSpeichert(false);
        if (res.error) return meldung(false, 'Nicht gespeichert', res.error);
        await refreshProfile();
        meldung(true, 'Profil gespeichert');
    };

    // ---------- E-Mail ----------
    const emailAendern = async () => {
        const email = neueEmail.trim();
        if (!/^\S+@\S+\.\S+$/.test(email)) return meldung(false, 'Bitte eine gültige E-Mail-Adresse eingeben.');
        setEmailLaeuft(true);
        const { error } = await createClient().auth.updateUser(
            { email },
            { emailRedirectTo: `${window.location.origin}/auth/callback` }
        );
        setEmailLaeuft(false);
        if (error) return meldung(false, 'E-Mail nicht geändert', error.message);
        setNeueEmail('');
        meldung(true, 'Bestätigung gesendet', `Bitte bestätige die Änderung über den Link, den wir an ${email} geschickt haben.`);
    };

    // ---------- Passwort ----------
    const passwortZuKurz = passwort.length > 0 && passwort.length < MIN_PASSWORT;
    const passwortUngleich = passwortWdh.length > 0 && passwort !== passwortWdh;

    const passwortAendern = async () => {
        setPasswortLaeuft(true);
        const { error } = await createClient().auth.updateUser({ password: passwort });
        setPasswortLaeuft(false);
        if (error) {
            const text =
                error.code === 'same_password'
                    ? 'Das neue Passwort muss sich vom alten unterscheiden.'
                    : error.code === 'weak_password'
                      ? 'Das Passwort ist zu schwach.'
                      : error.code === 'reauthentication_needed'
                        ? 'Bitte melde dich erneut an und versuche es dann noch einmal.'
                        : error.message;
            return meldung(false, 'Passwort nicht geändert', text);
        }
        setPasswortDialog(false);
        setPasswort('');
        setPasswortWdh('');
        meldung(true, 'Passwort geändert');
    };

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Toast ref={toast} />

            <Dialog
                draggable={false}
                header="Neues Passwort"
                onHide={() => setPasswortDialog(false)}
                style={{ maxWidth: 400, width: '90vw' }}
                visible={passwortDialog}
            >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <TextInput label="Neues Passwort" onChange={setPasswort} type="password" value={passwort} />
                    <TextInput label="Passwort wiederholen" onChange={setPasswortWdh} type="password" value={passwortWdh} />
                    {passwortZuKurz && <span className="text-meta">Mindestens {MIN_PASSWORT} Zeichen.</span>}
                    {passwortUngleich && <span className="text-meta">Die Passwörter stimmen nicht überein.</span>}
                    <Button
                        disabled={!passwort || !passwortWdh || passwortZuKurz || passwortUngleich || passwortLaeuft}
                        label={passwortLaeuft ? 'Wird gespeichert …' : 'Passwort ändern'}
                        onClick={passwortAendern}
                    />
                </div>
            </Dialog>

            {/* PROFILBILD */}
            <DashboardContainer>
                <h2>Profilbild</h2>
                <DividerBlock height={1} />
                <Row alignItems="center" gap={24}>
                    <div style={{ flexShrink: 0, opacity: bildLaeuft ? 0.5 : 1 }}>
                        <UserAvatar fontSize={32} height={96} user={userProfile} width={96} />
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <Row gap={8} width="fit-content">
                            <Button
                                disabled={bildLaeuft}
                                icon={Camera}
                                label={bildLaeuft ? 'Wird hochgeladen …' : userProfile.avatar ? 'Bild ändern' : 'Bild hochladen'}
                                mode="secondary"
                                onClick={() => bildRef.current?.click()}
                                size="small"
                            />
                            {userProfile.avatar && (
                                <Button disabled={bildLaeuft} icon={Trash2} label="Entfernen" mode="tertiary" onClick={bildEntfernen} size="small" />
                            )}
                        </Row>
                        <span className="text-meta">JPG, PNG oder WebP. Wird quadratisch zugeschnitten.</span>
                    </div>
                    <input accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => bildHochladen(e.target.files?.[0])} ref={bildRef} type="file" />
                </Row>
            </DashboardContainer>

            {/* PERSÖNLICHE DATEN */}
            <DashboardContainer>
                <Row alignItems="center" justifyContent="space-between">
                    <h2>Persönliche Daten</h2>
                    <Button
                        disabled={speichert || !vorname.trim() || !nachname.trim()}
                        label={speichert ? 'Wird gespeichert …' : 'Speichern'}
                        mode="secondary"
                        onClick={datenSpeichern}
                        size="small"
                    />
                </Row>
                <DividerBlock height={1} />
                <Grid columns={2} gap={16}>
                    <TextInputLabel label="Vorname" onChange={setVorname} value={vorname} />
                    <TextInputLabel label="Nachname" onChange={setNachname} value={nachname} />
                    <TextInputLabel label="Telefon" onChange={setTelefon} value={telefon} />
                    {mandant ? (
                        <DatePicker label="Geburtsdatum" onChange={setGeburtsdatum} onUngueltig={setGeburtsdatumUngueltig} pruefen={(d) => geburtsdatumFehler(d)} value={geburtsdatum} />
                    ) : (
                        <TextInputLabel label="Firma" onChange={setFirma} value={firma} />
                    )}
                    <TextInputLabel label="Straße" onChange={setStrasse} value={strasse} />
                    <TextInputLabel label="Hausnummer" onChange={setHausnummer} value={hausnummer} />
                    <TextInputLabel label="PLZ" onChange={setPlz} value={plz} />
                    <TextInputLabel label="Ort" onChange={setOrt} value={ort} />
                </Grid>

                {mandant && (
                    <>
                        <DividerBlock height={1.5} />
                        <h3>Steuern & Beruf</h3>
                        <DividerBlock height={1} />
                        <Grid columns={2} gap={16}>
                            <SelectLabel label="Berufsstatus" onChange={setBerufsstatus} options={job_categories} value={berufsstatus} />
                            <TextInputLabel label="Beruf" onChange={setBeruf} value={beruf} />
                            <SelectLabel label="Familienstand" onChange={setFamilienstand} options={family_options} value={familienstand} />
                            <NumberInputLabel label="Kinder" min={0} onChange={setKinder} value={kinder} />
                            <TextInputLabel label="Steuer-ID" onChange={setSteuerId} value={steuerId} />
                            <IbanInputLabel onChange={setIban} value={iban} />
                        </Grid>
                    </>
                )}
            </DashboardContainer>

            {/* ANMELDUNG */}
            <DashboardContainer>
                <h2>Anmeldung</h2>
                <DividerBlock height={1} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <div>
                        <label>Aktuelle E-Mail-Adresse</label>
                        <p style={{ margin: '4px 0 0' }}>{userProfile.email}</p>
                    </div>
                    <Row alignItems="end" className="mobile-column" gap={8}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                            <TextInputLabel label="Neue E-Mail-Adresse" onChange={setNeueEmail} value={neueEmail} />
                        </div>
                        <Button
                            disabled={emailLaeuft || !neueEmail.trim()}
                            label={emailLaeuft ? 'Wird gesendet …' : 'E-Mail ändern'}
                            mode="tertiary"
                            onClick={emailAendern}
                            size="small"
                        />
                    </Row>
                    <span className="text-meta">Die neue Adresse gilt erst, wenn du sie über den Link in der Bestätigungs-E-Mail bestätigt hast.</span>
                    <div>
                        <Button label="Passwort ändern" mode="tertiary" onClick={() => setPasswortDialog(true)} size="small" />
                    </div>
                </div>
            </DashboardContainer>
        </div>
    );
}
