'use client';

import { Document, TicketEntry, User } from '@/app/types/Database';
import styles from './Tickets.module.css';
import { Avatar } from 'primereact/avatar';
import { useAuth } from '@/app/context/AuthContext';
import { formatDate, formatDateWithTime } from '@/app/utils/formats';
import DividerBlock from '../DividerBlock';
import { useState } from 'react';
import { documentLoad } from '@/app/actions/documents';
import Column from '../layout/Column';
import { Dialog } from 'primereact/dialog';
import DocumentPreviewer from '../documents/DocumentPreviewer';
import { File } from 'lucide-react';
import { Dokument } from '@/app/types/docs';

interface Props {
  creator: string;
  docs: Dokument[];
  entry: TicketEntry;
  users: User[];
}

export default function TicketUpdateBox({ creator, docs, entry, users }: Props) {
  const { userProfile } = useAuth();
  const userIsSender = Number(creator) === userProfile?.id;
  const user = users.find((u) => String(u.id) === entry.created_by);

  const hasMedia = entry.media;
  const doc = hasMedia && docs.find((d) => String(d.id) == entry.media);
  const initial = (user?.vorname ?? '').slice(0, 1);

  // STATE
  const [visible, setVisible] = useState(false);

  // TEMPLATES
  const contentTemplate = () => {
    return (
      <Column gap={0}>
        <span className={styles.titleSmall}>
          {user?.vorname} {user?.nachname}
        </span>
        <span className={styles.textMeta}>{formatDateWithTime(entry.created_at)}</span>
        <DividerBlock height={1} />
        {entry.content}
      </Column>
    );
  };

  const mediaTemplate = () => {
    if (!hasMedia || !doc) return;
    return (
      <div className={styles.docItem} onClick={() => setVisible(true)}>
        <File size={16} />
        <span className={styles.docTitle}>{doc.name}</span>
      </div>
    );
  };

  return (
    <div className="row gap-s">
      <Dialog header={doc && doc?.name || ''} onHide={() => setVisible(false)} style={{maxWidth:800, minHeight:"70vh"}} visible={visible}>
        {doc && <DocumentPreviewer doc={doc} />}
      </Dialog>
      <Avatar
        image={user?.avatar || ''}
        label={initial}
        shape="circle"
        style={{ flexShrink: 0, marginTop: 8 }}
      />
      <div
        className={styles.chatBubble}
        style={userIsSender ? { backgroundColor: '#efeefd' } : undefined}
      >
        {hasMedia && doc ? mediaTemplate() : contentTemplate()}
      </div>
    </div>
  );
}
