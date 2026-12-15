'use client';

import styles from "./Sidebar.module.css";
import AdminSidebarButton, { AdminNavbarButton } from './SidebarButton';
import DividerBlock from '../DividerBlock';
import { useAuth } from '@/app/context/AuthContext';
import { useEffect, useState } from 'react';
import { meineTeamRolle } from '@/app/actions/team/unternehmen';
import NotificationButton from '../notifications/NotificationButton';
import { UserAvatar } from '../UserAvatar';
import { BanknoteArrowDown, BanknoteArrowUp, BriefcaseBusiness, ChartArea, CheckCheck, Folder, Grid2X2, Handshake, LogOut, Settings, User, Users } from 'lucide-react';
import Column from '../layout/Column';
import Row from '../layout/Row';
import SidebarLabel from './SidebarLabel';
import ThemeToggle from "../theme/ThemeToggle";
import { istAngestellt } from '@/app/utils/roles';

export default function ClientSidebar() {
  const { logout, team, userProfile } = useAuth();

  // "Mein Unternehmen" nur für Team-Admins und Manager
  const [darfUnternehmen, setDarfUnternehmen] = useState(false);
  const teamId = team?.id;
  useEffect(() => {
    if (!teamId) return;
    meineTeamRolle().then((r) => setDarfUnternehmen(r.darfBearbeiten));
  }, [teamId]);
  const isDev = process.env.NODE_ENV === 'development';
  // Angestellte brauchen keine Finanzen, Kunden oder Unternehmensdaten
  const geschaeft = !istAngestellt(userProfile?.berufsstatus);
  if (!userProfile) return;

  return (
    <>
      <div className={styles.sidebar}>
        <div className={styles.sidebarTop}>
          <Row alignItems="center" justifyContent="space-between">
            <img alt="ADVACT Logo" className="logo-sidebar" height={20} loading="eager" src="/advact-logo-black.png" width={100} />
            <ThemeToggle />
          </Row>
          <DividerBlock height={1} />
          <Row alignItems='center' gap={8}>
            <UserAvatar fontSize={16} height={32} user={userProfile} width={32} />
            <Column gap={0} justifyContent='center'>
              <span className="grow" style={{ color: 'var(--foreground)', fontSize: 14, lineHeight: '1em' }}>
                {userProfile?.vorname}
              </span>
              <span className="text-meta">{team?.team_name}</span>
            </Column>
            <NotificationButton user={userProfile} />
          </Row>
        </div>
        <div className={styles.sidebarContent} style={{ flexGrow: 1 }}>
          <AdminSidebarButton exact icon={Grid2X2} label="Home" target="/dashboard" />
          <AdminSidebarButton icon={CheckCheck} label="Meine Vorgänge" target="/dashboard/vorgaenge" />
          <DividerBlock height={1} />
          <SidebarLabel label="Dokumente" />
          <AdminSidebarButton icon={Folder} label="Alle Dokumente" target="/dashboard/dokumente" />
          <DividerBlock height={1} />
          {geschaeft && (
            <>
              <SidebarLabel label="Finanzen" />
              <AdminSidebarButton exact icon={ChartArea} label="Überblick" target="/dashboard/finanzen" />
              <AdminSidebarButton icon={BanknoteArrowUp} label="Einnahmen" target="/dashboard/finanzen/einnahmen" />
              <AdminSidebarButton hidden={!isDev} icon={BanknoteArrowDown} label="Ausgaben" target="/dashboard/finanzen/ausgaben" />
              <DividerBlock hidden={!isDev} height={1} />
              <SidebarLabel label="Unternehmen" />
              <AdminSidebarButton hidden={!darfUnternehmen} exact icon={BriefcaseBusiness} label="Mein Unternehmen" target="/dashboard/team" />
              <AdminSidebarButton hidden={team?.einzelkonto} icon={Users} label="Mitarbeiter" target="/dashboard/team/mitarbeiter" />
              <AdminSidebarButton hidden={team?.einzelkonto} icon={Users} label="Abrechnung" target="/dashboard/team/abrechnung" />
              <AdminSidebarButton icon={Handshake} label="Kunden" target="/dashboard/kunden" />
            </>
          )}
        </div>
        <div className={styles.sidebarContent}>
          <AdminSidebarButton icon={User} label="Mein Profil" target="/dashboard/profil" />
          <AdminSidebarButton icon={Settings} label="Einstellungen" target="/dashboard/einstellungen" />
          <AdminSidebarButton action={logout} icon={LogOut} label="Abmelden" />
        </div>
      </div>
      <div className={styles.navbar}>
        <AdminNavbarButton icon={Grid2X2} label="Home" target="/dashboard" />
        <AdminNavbarButton icon={Folder} label="Dokumente" target="/dashboard/dokumente" />
        {geschaeft && <AdminNavbarButton icon={ChartArea} label="Finanzen" target="/dashboard/finanzen" />}
        <AdminNavbarButton icon={CheckCheck} label="Vorgänge" target="/dashboard/vorgaenge" />
      </div>
    </>

  );
}
