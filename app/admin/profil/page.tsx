import DividerBlock from '@/app/components/DividerBlock';
import ProfilSeite from '@/app/components/profil/ProfilSeite';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Mein Profil | ADVACT',
  description: '',
};

export default function ProfilPage() {
  return (
    <div className="page-content">
      <h1>Mein Profil</h1>
      <DividerBlock height={2} />
      <ProfilSeite />
    </div>
  );
}
