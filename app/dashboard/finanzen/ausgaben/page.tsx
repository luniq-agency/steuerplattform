import { Metadata } from 'next';
import Ausgaben from './Ausgaben';

export const metadata: Metadata = {
    title: 'Ausgaben | ADVACT',
    description: '',
};

export default function DashboardDocumentsPage() {
    return (
        <Ausgaben />
    );
}
