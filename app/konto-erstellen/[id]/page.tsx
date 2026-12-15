import Image from 'next/image';
import { Metadata } from 'next';
import DividerBlock from '../../components/DividerBlock';
import Column from '../../components/layout/Column';
import Row from '../../components/layout/Row';
import InviteForm from '../../components/auth/InviteForm';
import { einladungPruefen } from '@/app/utils/auth/profil';

export const metadata: Metadata = {
    title: 'Konto erstellen | ADVACT',
    description: '',
};

export default async function KontoErstellen({ params, searchParams }: { params: Promise<{ id: string }>, searchParams: Promise<{ code?: string }> }) {
    const { id } = await params;
    const { code } = await searchParams;
    const bg = 'url(/bilder/hero.jpg)';
    // Mit Service-Role prüfen: Eingeladene sind noch nicht angemeldet, RLS würde nichts zeigen
    const data = await einladungPruefen(Number(id), code);

    if (!data) return (
        <main className="auth-page">
            <Row height="100%">
                <Column alignItems="center" gap={0} justifyContent="center">
                    <Image alt="ADVACT Logo" height={30} src="/advact-logo-black.png" width={80} />
                    <DividerBlock height={1} />
                    <h1>Link ungültig</h1>
                    <DividerBlock height={0.5} />
                    <span>Der Link ist ungültig oder wurde bereits verwendet. Falls du dein Konto schon aktiviert hast, melde dich einfach an.</span>
                </Column>
                <div className="mobile-hidden" style={{ backgroundImage: bg, backgroundSize: 'cover', width: '100%' }} />
            </Row>
        </main>
    )

    return (
        <main className="auth-page">
            <Row height="100%">
                <Column alignItems="center" justifyContent="center">
                    <div style={{ maxWidth: 360, width: '100%' }}>
                        <Column alignItems="center" gap={0} justifyContent="center">
                            <Image alt="ADVACT Logo" height={30} src="/advact-logo-black.png" width={80} />
                            <DividerBlock height={1} />
                            <InviteForm email={data.email} id={data.id} token={code ?? ''} vorname={data.vorname} />
                        </Column>
                    </div>
                </Column>
                <div className="mobile-hidden" style={{ backgroundImage: bg, backgroundSize: 'cover', width: '100%' }} />
            </Row>
        </main>
    );
}