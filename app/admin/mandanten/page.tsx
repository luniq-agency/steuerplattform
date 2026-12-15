import { Metadata } from 'next';
import Kunden from './Kunden';

export const metadata: Metadata = {
  title: 'Mandanten | ADVACT',
  description: '',
};

export default function AdminClientsPage() {
  return (
    <Kunden/>
  ); 
}
