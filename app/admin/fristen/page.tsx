import { fetchVorgaengeAll } from '@/app/actions/vorgang/vorgang';
import { usersLoadAll } from '@/app/actions/users';
import VorgangKalender from '@/app/components/kalender/VorgangKalender';
import Row from '@/app/components/layout/Row';
import DividerBlock from '@/app/components/DividerBlock';

export default async function AdminClientPage() {
  const users = await usersLoadAll();
  const vorgaenge = await fetchVorgaengeAll();

  return (
    <div className="page-content">
      <Row alignItems='center' justifyContent='space-between'>
        <h1>Fristen</h1>
      </Row>
      <DividerBlock height={1} />
      <VorgangKalender linkPrefix="admin" users={users} vorgaenge={vorgaenge} />
    </div>
  );
}
