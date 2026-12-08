import { Metadata } from 'next';
import BelegEditor from '@/app/components/shared/belege/BelegEditor';
import { fetchBeleg } from '@/app/actions/documents/belege';

export const metadata: Metadata = {
    title: 'Ausgabe bearbeiten | ADVACT',
    description: '',
};

export default async function DashboardDocumentsPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    const invoice = await fetchBeleg(id);

    return (
        <BelegEditor beleg={invoice} header="Ausgabe bearbeiten" />
    );
}
