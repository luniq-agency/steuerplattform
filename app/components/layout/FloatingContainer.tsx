import { ReactNode } from "react";
import styles from "./Layout.module.css";

interface Props {
    children: ReactNode;
    minWidth?: string | number;
}

export default function FloatingContainer({ children, minWidth }: Props) {

    return (
        <div className={styles.floatingContainer} style={{minWidth}}>
            {children}
        </div>
    )
}