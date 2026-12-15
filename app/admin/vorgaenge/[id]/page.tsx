import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import TaskEditor from '@/app/components/admin/tasks/TaskEditor';
import { usersLoadAll } from '@/app/actions/users';
import { fetchVorgangById, fetchVorgangUpdates } from '@/app/actions/vorgang/vorgang';

export const metadata: Metadata = {
  title: 'Vorgang | ADVACT',
  description: '',
};

export default async function AdminTaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // parallel laden: Vorgang, Verlauf, Personen → Seite erscheint komplett (kein „–“, das nachträglich aufspringt)
  const [task, updates, users] = await Promise.all([
    fetchVorgangById(id),
    fetchVorgangUpdates(Number(id)),
    usersLoadAll(),
  ]);

  if (!task) notFound();

  return (
    <div className="page-content">
      <div className="row gap-m">
        <TaskEditor initialUpdates={updates} initialUsers={users} task={task} />
      </div>
    </div>
  );
}
