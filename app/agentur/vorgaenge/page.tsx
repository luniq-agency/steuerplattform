import { Metadata } from 'next';
import AgenturVorgänge from './AgenturVorgänge';

export const metadata: Metadata = {
    title: 'Meine Vorgänge | ADVACT',
    description: '',
};

// ?neu=<id> kommt nach dem Anlegen eines Vorgangs: neuer key → Liste wird frisch geladen
export default async function DashboardTicketsPage({ searchParams }: { searchParams: Promise<{ neu?: string }> }) {
    const { neu } = await searchParams;
    return (
        <div className="content-wrapper" style={{ height: '100%', padding: 16 }}>
            <AgenturVorgänge key={neu ?? 'liste'} />
        </div>
    );
}