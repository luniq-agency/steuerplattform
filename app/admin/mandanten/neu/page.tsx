import { Metadata } from 'next';
import MandantNeuAdmin from './MandantNeuAdmin';

export const metadata: Metadata = {
    title: 'Kunden anlegen | ADVACT',
    description: '',
};

export default function Page() {
    return (
        <MandantNeuAdmin />
    );
}
