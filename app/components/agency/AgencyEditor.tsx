'use client';

import { Button } from 'primereact/button';
import { useEffect, useState } from 'react';
import type { User } from '@/app/types/Database';
import { useAuth } from '@/app/context/AuthContext';
import { TextInputLabel } from '@/app/components/forms/FormElements';
import { userUpdate } from '@/app/actions/users';

interface Props {
  user?: User;
}

export default function AgencyEditor({ user: userProp }: Props) {
  const { userProfile } = useAuth();
  const user = userProp ?? userProfile;

  // STATES – Hooks immer vor dem ersten return
  const [updating, setUpdating] = useState(false);

  // CLIENT DATA
  const [agentCompany, setAgentCompany] = useState('');
  const [agentEmail, setAgentEmail] = useState('');
  const [agentNachname, setAgentNachname] = useState('');
  const [agentPhone, setAgentPhone] = useState('');
  const [agentVorname, setAgentVorname] = useState('');

  // Werte übernehmen, sobald das Profil da ist bzw. ein anderes Profil gewählt wird
  useEffect(() => {
    if (!user) return;
    /* eslint-disable react-hooks/set-state-in-effect */
    setAgentCompany(user.firma || '');
    setAgentEmail(user.email || '');
    setAgentNachname(user.nachname || '');
    setAgentPhone(user.telefon || '');
    setAgentVorname(user.vorname || '');
    /* eslint-enable react-hooks/set-state-in-effect */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  if (!user) return null;

  const isChanged =
    agentVorname !== (user.vorname || '') ||
    agentNachname !== (user.nachname || '') ||
    agentCompany !== (user.firma || '') ||
    agentEmail !== (user.email || '') ||
    agentPhone !== (user.telefon || '');

  const updateUser = async () => {
    setUpdating(true);

    const payload = {
      email: agentEmail,
      firma: agentCompany,
      telefon: agentPhone,
      nachname: agentNachname,
      vorname: agentVorname,
    };

    try {
      await userUpdate(payload, user.id);
    } catch (err) {
      console.error(err);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div className="column gap-m">
      <h3>Stammdaten</h3>
      <div className="grid columns-two gap-m mobile-column">
        <TextInputLabel label="Vorname" onChange={setAgentVorname} value={agentVorname} />
        <TextInputLabel label="Nachname" onChange={setAgentNachname} value={agentNachname} />
        <TextInputLabel label="Firma" onChange={setAgentCompany} value={agentCompany} />
        <TextInputLabel label="E-Mail" onChange={setAgentEmail} value={agentEmail} />
        <TextInputLabel label="Telefon" onChange={setAgentPhone} value={agentPhone} />
      </div>
      <Button
        className="button-primary"
        disabled={!isChanged || updating}
        icon={updating ? 'pi pi-spin pi-spinner' : undefined}
        label="Änderungen speichern"
        onClick={updateUser}
        style={{ width: 'fit-content' }}
      />
    </div>
  );
}
