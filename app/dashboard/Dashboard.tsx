'use client';

import { createClient } from '@/app/utils/supabase/client';
import DividerBlock from '@/app/components/DividerBlock';
import LinkBlock from '@/app/components/cards/LinkBlock';
import { useAuth } from '@/app/context/AuthContext';
import Loader from '@/app/components/Loader';
import { useEffect, useMemo, useRef, useState } from 'react';
import Grid from '../components/layout/Grid';
import StatCard from '../components/cards/StatCard';
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Euro, Plus } from 'lucide-react';
import Row from '../components/layout/Row';
import DashboardContainer from '../components/layout/DashboardContainer';
import Button from '../components/buttons/Button';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import { fetchBelegeByTeam } from '../actions/documents/belege';
import { Beleg } from '../utils/belege/types';
import { finanzKennzahlen } from '../utils/finanzen/uebersicht';
import { Vorgang } from '../types/vorgang';
import { fetchVorgaengeByClient } from '../actions/vorgang/vorgang';
import { useRouter } from 'next/navigation';
import { fetchRechnungenByTeam } from '../actions/documents/rechnungen';
import { Rechnung } from '../types/rechnung/Rechnungen';
import { istAngestellt } from '@/app/utils/roles';
import LineChart from '../components/charts/LineChart';

export default function Dashboard() {
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const { loading, team, user, userProfile } = useAuth();
  const router = useRouter();

  // DATA
  const [ausgaben, setAusgaben] = useState<Beleg[]>([]);
  const [rechnungen, setRechnungen] = useState<Rechnung[]>([]);
  const [tickets, setTickets] = useState<Vorgang[]>([]);

  useEffect(() => {
    if (userProfile || !user) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }

    intervalRef.current = setInterval(async () => {
      const supabase = createClient();
      const { data } = await supabase.from('user').select('user_id').eq('user_id', user.id).maybeSingle();

      if (data) {
        clearInterval(intervalRef.current!);
        window.location.reload();
      }
    }, 2000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [user, userProfile]);

  useEffect(() => {
    if (loading || !userProfile) return;
    if (!userProfile.team_aktiv) router.replace('/onboarding');
  }, [loading, userProfile, router]);

  useEffect(() => {
    if (!team || !userProfile) return;

    const load = async () => {
      const [rechnungRes, ausgabeRes, vorgaenge] = await Promise.all([
        fetchRechnungenByTeam(team.id),
        fetchBelegeByTeam(team.id),
        fetchVorgaengeByClient(userProfile.id),
      ]);
      setRechnungen(rechnungRes ?? []);
      setAusgaben(ausgabeRes ?? []);
      setTickets(vorgaenge ?? []);
    };
    load();
  }, [team, userProfile]);

  // CALCULATIONS – nur der laufende Monat
  const kennzahlen = useMemo(
    () => finanzKennzahlen(rechnungen, ausgaben, 'monat', new Date()),
    [rechnungen, ausgaben]
  );
  const monatName = new Date().toLocaleDateString('de-DE', { month: 'long' });

  // ROLES
  const isEmployed = userProfile?.berufsstatus == 'employed';

  if (!user || !userProfile) return null;

  return (
    <div className="content-wrapper" style={{ padding: 16 }}>
      <Row alignItems='center' justifyContent='space-between'>
        <h1>Hallo, {userProfile?.vorname}!</h1>
      </Row>
      {!istAngestellt(userProfile.berufsstatus) && (
        <>
          <DividerBlock height={1} />
          <Grid columns={3} gap={16}>
            <StatCard
              disclaimer={`${monatName}, netto`}
              header={`Einnahmen (${kennzahlen.einnahmenAnzahl})`}
              icon={ArrowDownLeft}
              mode="currency"
              value={kennzahlen.einnahmen}
            />
            <StatCard
              disclaimer={`${monatName}, netto`}
              header={`Ausgaben (${kennzahlen.ausgabenAnzahl})`}
              icon={ArrowUpRight}
              mode="currency"
              value={kennzahlen.ausgaben}
            />
            <StatCard
              disclaimer={`${monatName}, Einnahmen − Ausgaben`}
              header="Gewinn (vor Steuern)"
              icon={Euro}
              mode="currency"
              value={kennzahlen.gewinn}
            />
          </Grid>
        </>
      )}
      <DividerBlock height={1} />
      <Grid columns={2} grow>
        <DashboardContainer button={<Button icon={Plus} label="Neuer Vorgang" mode="tertiary" size="small" />} header="Meine Vorgänge">
          <DataTable value={tickets}>
            <Column field="titel" header="Name" />
            <Column header="Status" />
          </DataTable>
        </DashboardContainer>
        <DashboardContainer button={<Button icon={ArrowRight} label="Zu den Finanzen" link="/dashboard/finanzen" mode="tertiary" size="small" />} header="Finanzen" hidden={isEmployed} >
          Test
        </DashboardContainer>
        <DashboardContainer button={<Button icon={ArrowRight} label="Überblick Gehalt" link="/dashboard/lohn-gehalt" mode="tertiary" size="small" />} header="Lohn & Gehalt" hidden={isEmployed} >
          Kein Gehalt zu bezahlen.
        </DashboardContainer>
      </Grid>
      <DividerBlock height={1} />
    </div>
  );
}
