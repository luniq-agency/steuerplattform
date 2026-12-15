import AdminDashboard from './AdminDashboard';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Home | ADVACT',
  description: '',
};

export default function Page() {
  return (
    <AdminDashboard />
  );
}
