'use client';

import DividerBlock from '@/app/components/DividerBlock';
import { useAuth } from '@/app/context/AuthContext';
import { useEffect, useMemo, useState } from 'react';
import SkeletonGrid from '../../components/ui/loading/SkeletonGrid';
import Grid from '@/app/components/layout/Grid';
import DashboardContainer from '@/app/components/layout/DashboardContainer';
import LineChart from '@/app/components/charts/LineChart';
import { fetchRechnungenByTeam } from '@/app/actions/documents/rechnungen';
import { fetchBelegeByTeam } from '@/app/actions/documents/belege';
import { Rechnung } from '@/app/types/rechnung/Rechnungen';
import { Beleg } from '@/app/utils/belege/types';
import { formatCurrency } from '@/app/utils/formats';
import Row from '@/app/components/layout/Row';
import StatCard from '@/app/components/cards/StatCard';
import PeriodSwitcher from '@/app/components/inputs/month/PeriodSwitcher';
import { Ansicht, finanzKennzahlen, finanzVerlauf } from '@/app/utils/finanzen/uebersicht';
import { ArrowDownLeft, ArrowUpRight, Euro } from 'lucide-react';

export default function Finanzen() {
    const { team, userProfile } = useAuth();

    // STATES
    const [loading, setLoading] = useState(true);

    // FILTER
    const [ansicht, setAnsicht] = useState<Ansicht>('monat');
    const [datum, setDatum] = useState<Date>(new Date());

    // DATA
    const [ausgaben, setAusgaben] = useState<Beleg[]>([]);
    const [rechnungen, setRechnungen] = useState<Rechnung[]>([]);

    // INIT
    useEffect(() => {
        if (!userProfile || !team?.id) return;
        const fetchData = async () => {
            const [rechnungRes, ausgabeRes] = await Promise.all([
                fetchRechnungenByTeam(team.id),
                fetchBelegeByTeam(team.id),
            ]);
            setRechnungen(rechnungRes ?? []);
            setAusgaben(ausgabeRes ?? []);
            setLoading(false);
        };
        fetchData();
    }, [userProfile, team?.id]);

    // ZAHLEN
    const kennzahlen = useMemo(
        () => finanzKennzahlen(rechnungen, ausgaben, ansicht, datum),
        [rechnungen, ausgaben, ansicht, datum]
    );
    const verlauf = useMemo(
        () => finanzVerlauf(rechnungen, ausgaben, ansicht, datum),
        [rechnungen, ausgaben, ansicht, datum]
    );

    const zeitraum =
        ansicht === 'jahr'
            ? String(datum.getFullYear())
            : datum.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });

    if (loading || !userProfile) return (
        <div className="content-wrapper" style={{ height: '100%', padding: 16 }}>
            <div className="row space-between">
                <h1>Finanzen</h1>
            </div>
            <DividerBlock height={2} />
            <SkeletonGrid columns="1fr 1fr 1fr" count={3} gap={16} height="94.73px" width="100%" />
        </div>
    );

    return (
        <div className="content-wrapper" style={{ height: '100%', padding: 16 }}>
            <Row alignItems="center" justifyContent="space-between">
                <h1>Finanzen</h1>
                <PeriodSwitcher
                    ansicht={ansicht}
                    datum={datum}
                    onAnsichtChange={setAnsicht}
                    onDatumChange={setDatum}
                />
            </Row>
            <DividerBlock height={2} />
            <Grid columns={3} gap={16}>
                <StatCard
                    disclaimer="netto"
                    header={`Einnahmen (${kennzahlen.einnahmenAnzahl})`}
                    icon={ArrowDownLeft}
                    mode="currency"
                    value={kennzahlen.einnahmen}
                />
                <StatCard
                    disclaimer="netto"
                    header={`Ausgaben (${kennzahlen.ausgabenAnzahl})`}
                    icon={ArrowUpRight}
                    mode="currency"
                    value={kennzahlen.ausgaben}
                />
                <StatCard
                    disclaimer="Einnahmen − Ausgaben"
                    header="Gewinn (vor Steuern)"
                    icon={Euro}
                    mode="currency"
                    value={kennzahlen.gewinn}
                />
            </Grid>
            <DividerBlock height={1} />
            <DashboardContainer header={`Verlauf ${zeitraum}`}>
                <LineChart height={280} series={verlauf} yFormatter={formatCurrency} />
            </DashboardContainer>
        </div>
    );
}
