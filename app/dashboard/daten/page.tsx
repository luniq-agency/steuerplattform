import { redirect } from 'next/navigation';

// "Meine Daten" ist jetzt Teil von "Mein Profil"
export default function MeineDatenPage() {
  redirect('/dashboard/profil');
}
