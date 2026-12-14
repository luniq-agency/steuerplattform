import DividerBlock from '@/app/components/DividerBlock';
import Unternehmen from '@/app/components/team/Unternehmen';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Mein Unternehmen | ADVACT',
  description: '',
};

export default function UnternehmenPage() {
  return (
    <div className="page-content">
      <h1>Mein Unternehmen</h1>
      <DividerBlock height={2} />
      <Unternehmen />
    </div>
  );
}
