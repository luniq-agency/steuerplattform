import Dashboard from './Dashboard';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Home | ADVACT',
  description: '',
};

export default function DashboardPage() {

  return (
    <Dashboard />
  );
}
