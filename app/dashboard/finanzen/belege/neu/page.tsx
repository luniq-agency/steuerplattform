import { Metadata } from 'next';
import BelegEditor from '@/app/components/shared/belege/BelegEditor';

export const metadata: Metadata = {
    title: 'Ausgabe erfassen | ADVACT',
    description: '',
};

export default function Page() {
    return (
        <BelegEditor />
    );
}
