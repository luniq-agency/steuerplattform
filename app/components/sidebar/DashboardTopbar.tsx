"use client"

import Link from "next/link";
import styles from "./Sidebar.module.css";
import { useEffect, useState } from "react";
import { Sidebar } from "primereact/sidebar";
import { BanknoteArrowDown, BanknoteArrowUp, BriefcaseBusiness, Handshake, LogOut, Menu, Settings, User, Users } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import AdminSidebarButton from "./SidebarButton";
import SidebarLabel from "./SidebarLabel";
import DividerBlock from "../DividerBlock";
import NotificationButton from "../notifications/NotificationButton";
import { meineTeamRolle } from "@/app/actions/team/unternehmen";
import { istAngestellt } from '@/app/utils/roles';

// Mobile Kopfzeile für Mandanten. Die untere Leiste zeigt nur Dashboard, Dokumente, Finanzen, Vorgänge –
// alle übrigen Bereiche (Rechnungen, Kunden, Mein Unternehmen …) sind hier im Menü erreichbar.
export default function DashboardTopBar() {
    const { logout, team, userProfile } = useAuth();

    const [visible, setVisible] = useState(false);
    const schliessen = () => setVisible(false);

    // „Mein Unternehmen“ nur für Team-Admins und Manager (wie in der Seitenleiste)
    const [darfUnternehmen, setDarfUnternehmen] = useState(false);
    const teamId = team?.id;
    useEffect(() => {
        if (!teamId) return;
        meineTeamRolle().then((r) => setDarfUnternehmen(r.darfBearbeiten));
    }, [teamId]);

    const isDev = process.env.NODE_ENV === 'development';
    const geschaeft = !istAngestellt(userProfile?.berufsstatus);

    return (
        <div className={styles.agencyTopbar}>
            <Sidebar header={() => <img alt="ADVACT Logo" src="/advact-logo-black.png" style={{ objectFit: 'contain' }} width={80} />} onHide={schliessen} position="right" visible={visible}>
                {geschaeft && (
                    <>
                <SidebarLabel label="Finanzen" />
                <AdminSidebarButton action={schliessen} icon={BanknoteArrowUp} label="Einnahmen" target="/dashboard/finanzen/einnahmen" />
                <AdminSidebarButton action={schliessen} hidden={!isDev} icon={BanknoteArrowDown} label="Ausgaben" target="/dashboard/finanzen/ausgaben" />
                <DividerBlock height={1} />
                <SidebarLabel label="Unternehmen" />
                <AdminSidebarButton action={schliessen} hidden={!darfUnternehmen} icon={BriefcaseBusiness} label="Mein Unternehmen" target="/dashboard/team" />
                <AdminSidebarButton action={schliessen} hidden={team?.einzelkonto} icon={Users} label="Mitarbeiter" target="/dashboard/team/mitarbeiter" />
                <AdminSidebarButton action={schliessen} hidden={team?.einzelkonto} icon={Users} label="Abrechnung" target="/dashboard/team/abrechnung" />
                <AdminSidebarButton action={schliessen} icon={Handshake} label="Kunden" target="/dashboard/kunden" />
                <DividerBlock height={1} />
                    </>
                )}
                <AdminSidebarButton action={schliessen} icon={User} label="Mein Profil" target="/dashboard/profil" />
                <AdminSidebarButton action={schliessen} icon={Settings} label="Einstellungen" target="/dashboard/einstellungen" />
                {/* vorher wurde logout nur referenziert, nicht aufgerufen */}
                <AdminSidebarButton action={() => { schliessen(); logout(); }} icon={LogOut} label="Abmelden" />
            </Sidebar>
            <Link href="/dashboard" style={{ margin: 'auto 0px' }}>
                <img alt="ADVACT Logo" src="/advact-logo-black.png" style={{ objectFit: 'contain' }} width={80} />
            </Link>
            <div style={{ alignItems: 'center', display: 'flex', gap: 12 }}>
                {userProfile && <NotificationButton user={userProfile} />}
                <button
                    aria-label="Menü öffnen"
                    onClick={() => setVisible(true)}
                    style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', display: 'flex', padding: 0 }}
                    type="button"
                >
                    <Menu />
                </button>
            </div>
        </div>
    )
}
