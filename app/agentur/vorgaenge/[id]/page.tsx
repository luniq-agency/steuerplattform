import { fetchVorgangById, fetchVorgangUpdates } from '@/app/actions/vorgang/vorgang';
import { usersLoadAll } from '@/app/actions/users';
import { Metadata } from 'next';
import AgenturVorgang from './AgenturVorgang';
import { notFound } from 'next/navigation';

export const metadata: Metadata = {
    title: 'Vorgang | ADVACT',
    description: '',
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    // parallel laden → Seite erscheint komplett
    const [vorgang, updates, users] = await Promise.all([
        fetchVorgangById(Number(id)),
        fetchVorgangUpdates(Number(id)),
        usersLoadAll(),
    ]);
    if (!vorgang) notFound(); // nicht vorhanden oder keine Berechtigung

    return (
        <div className="content-wrapper" style={{ height: '100%', padding: 16 }}>
            <AgenturVorgang updates={updates} users={users} vorgang={vorgang} />
        </div>
    );
}