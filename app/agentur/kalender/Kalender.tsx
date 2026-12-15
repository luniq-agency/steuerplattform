'use client';

import { useEffect, useState } from 'react';
import { fetchVorgaengeAgency } from '@/app/actions/agency/agencyVorgang';
import DividerBlock from '@/app/components/DividerBlock';
import VorgangKalender from '@/app/components/kalender/VorgangKalender';
import Row from '@/app/components/layout/Row';
import SkeletonGrid from '@/app/components/ui/loading/SkeletonGrid';
import { useAuth } from '@/app/context/AuthContext';
import { User } from '@/app/types/Database';
import { Vorgang } from '@/app/types/vorgang';

// Fristen und neue Vorgänge der eigenen Mandanten im Monatskalender
export default function Kalender() {
    const { userProfile } = useAuth();

    const [mandanten, setMandanten] = useState<User[]>([]);
    const [vorgaenge, setVorgaenge] = useState<Vorgang[]>([]);
    const [geladen, setGeladen] = useState(false);

    const profilId = userProfile?.id;
    useEffect(() => {
        if (!profilId) return;
        fetchVorgaengeAgency(profilId).then((res) => {
            setMandanten(res.mandanten);
            setVorgaenge(res.vorgaenge);
            setGeladen(true);
        });
    }, [profilId]);

    return (
        <div className="content-wrapper" style={{ height: '100%', padding: 16 }}>
            <Row alignItems="center" justifyContent="space-between">
                <h1>Kalender</h1>
            </Row>
            <DividerBlock height={1} />
            {geladen ? (
                <VorgangKalender linkPrefix="agentur" users={mandanten} vorgaenge={vorgaenge} />
            ) : (
                <SkeletonGrid columns="1fr" count={1} gap={16} height="600px" width="100%" />
            )}
        </div>
    );
}
