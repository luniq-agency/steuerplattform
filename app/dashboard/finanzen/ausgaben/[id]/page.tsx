import { Metadata } from 'next';
import BelegEditor from '@/app/components/shared/belege/BelegEditor';
import { fetchBeleg } from '@/app/actions/documents/belege';
import { notFound } from 'next/navigation';

export const metadata: Metadata = {
    title: 'Ausgabe bearbeiten | ADVACT',
    description: '',
};

export default async function DashboardDocumentsPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const invoice = await fetchBeleg(id);
    if (!invoice) notFound();

    return (
        <BelegEditor beleg={invoice} header="Ausgabe bearbeiten" />
    );
}
