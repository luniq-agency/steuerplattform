'use client';

import styles from './Sidebar.module.css';
import AdminSidebarButton, { AdminNavbarButton } from './SidebarButton';
import DividerBlock from '../DividerBlock';
import Image from 'next/image';
import { useAuth } from '@/app/context/AuthContext';
import { Accordion, AccordionTab } from 'primereact/accordion';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Home from '@/app/page';
import { BanknoteArrowUp, BriefcaseBusiness, CalendarCheck, CalendarClock, ChartBar, Cog, Crown, File, Grid3X3, HomeIcon, List, ListCheck, LogOut, Network, Receipt, Repeat, SubscriptIcon, User as UserIcon, Users } from 'lucide-react';
import Row from '../layout/Row';
import ThemeToggle from '../theme/ThemeToggle';
import SidebarLabel from './SidebarLabel';
import UserBox from '../users/UserBox';

export default function AdminSidebar() {
  const { user, userProfile, logout } = useAuth();

  const [expanded, setExpanded] = useState(true);
  const router = useRouter();

  const isDev = process.env.NODE_ENV === 'development';
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 1028);
    check();
    if (window.innerWidth < 1028) setExpanded(false);
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const admin = userProfile?.rolle == 'admin';

  if (!userProfile) return <div className={styles.sidebar} style={{ visibility: 'hidden' }} />;

  return (
    <>
      <div className={expanded ? styles.sidebar : styles.sidebarCollapsed}>
        <div className={expanded ? styles.sidebarTop : styles.sidebarTopCollapsed}>
          <Row alignItems='center' justifyContent='space-between'>
            <Image
              alt="ADVACT Logo"
              className="logo-sidebar"
              height={20}
              loading="eager"
              src="/advact-logo-black.png"
              width={80}
            />
            <ThemeToggle />
          </Row>
        </div>
        <UserBox />
        <div className={styles.sidebarContent} style={{ flexGrow: 1 }}>
          <AdminSidebarButton exact icon={Grid3X3} label="Home" target="/admin" />
          <AdminSidebarButton icon={ListCheck} label="Meine Vorgänge" target="/admin/vorgaenge" />
          <AdminSidebarButton icon={CalendarClock} label="Fristen" target="/admin/fristen" />
          <AdminSidebarButton hidden={!isDev} icon={Receipt} label="Belegprüfung" target="/admin/belegpruefung" />
          <DividerBlock height={1} />
          <SidebarLabel label="Verwaltung" />
          <AdminSidebarButton icon={Users} label="Mandanten" target="/admin/mandanten" />
          <AdminSidebarButton icon={BriefcaseBusiness} label="Agenturen" target="/admin/agenturen" />
          <AdminSidebarButton hidden={!admin} icon={BanknoteArrowUp} label="Einnahmen" target="/admin/rechnungen" />
          <AdminSidebarButton hidden={!admin} icon={Repeat} label="Abos" target="/admin/abonnements" />
          <DividerBlock hidden={!isDev} height={1} />
          <SidebarLabel hidden={!isDev}label="Steuerberater" />
          <AdminSidebarButton hidden={!isDev} icon={Receipt} label="Übergabe" target="/admin/uebergabe" />
        </div>
        <div className={styles.sidebarContent}>
          <AdminSidebarButton icon={UserIcon} label="Mein Profil" target="/admin/profil" />
          <AdminSidebarButton icon={Cog} label="Einstellungen" target="/admin/einstellungen" />
          <AdminSidebarButton
            action={logout}

            icon={LogOut}
            label="Abmelden"
          />
        </div>
      </div >
      <div className={styles.navbar}>
        <AdminNavbarButton icon={HomeIcon} label="Home" target="/admin" />
        <AdminNavbarButton icon={Users} label="Mandanten" target="/admin/mandanten" />
        <AdminNavbarButton icon={List} label="Vorgänge" target="/admin/vorgaenge" />
      </div>
    </>
  );
}
