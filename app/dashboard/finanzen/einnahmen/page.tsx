import Dokumente from '@/app/dashboard/dokumente/Dokumente';
import { Metadata } from 'next';
import Einnahmen from './Einnahmen';

export const metadata: Metadata = {
    title: 'Rechnungen | ADVACT',
    description: '',
};

export default function DashboardDocumentsPage() {
    return (
        <Einnahmen />
    );
}
