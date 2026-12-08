import Column from "../layout/Column";
import { UserAvatar } from "../UserAvatar";
import styles from "./Users.module.css";
import { useAuth } from "@/app/context/AuthContext";

export default function UserBox() {
    const { team, userProfile } = useAuth();

    if (!userProfile) return;

    return (
        <div className={styles.userBox}>
            <UserAvatar fontSize={16} user={userProfile} width={32} />
            <Column gap={0}>
                <span>{userProfile.vorname} {userProfile.nachname}</span>
                <span className="text-meta">{team?.team_name || ''}</span>
            </Column>
        </div>
    )
}