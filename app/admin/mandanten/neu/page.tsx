import { Metadata } from 'next';
import MandantNeuAdmin from './MandantNeuAdmin';

export const metadata: Metadata = {
    title: 'Mandant anlegen | ADVACT',
    description: '',
};

export default function Page() {
    return (
        <MandantNeuAdmin />
    );
}
