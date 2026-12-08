import { Metadata } from 'next';
import Belege from './Belege';

export const metadata: Metadata = {
    title: 'Ausgaben | ADVACT',
    description: '',
};

export default function DashboardDocumentsPage() {
    return (
        <Belege />
    );
}
