'use client';

import { User } from '@/app/types/Database';
import { formatDate } from '@/app/utils/formats';
import { Column } from 'primereact/column';
import { DataTable } from 'primereact/datatable';
import { Button } from 'primereact/button';
import Link from 'next/link';
import { UserAvatarOther } from '@/app/components/UserAvatar';

interface Props {
  clients: User[];
}

export function ClientTableSmall({ clients }: Props) {
  const actionTemplate = (rowData: User) => {
    return (
      <Link href={`/admin/mandanten/${rowData.id}`}>
        <Button className="button-square" icon="pi pi-search" text />
      </Link>
    );
  };

  const userTemplate = (rowData: User) => {
    return (
      <div className="row gap-s align-center">
        <UserAvatarOther fontSize={11} height={30} user={rowData} width={30} />
        <div className="column">
          <span style={{ fontSize: 14, fontWeight: 700 }}>
            {rowData.nachname}, {rowData.vorname}
          </span>
          <span style={{ fontSize: 12 }}>Angemeldet seit: {formatDate(rowData.created_at)}</span>
        </div>
      </div>
    );
  };

  return (
    <DataTable
      emptyMessage="Keine Kunden gefunden."
      value={clients
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, 10)}
    >
      <Column body={userTemplate} header="Mandant" />
      <Column body={actionTemplate} header="Aktionen" />
    </DataTable>
  );
}