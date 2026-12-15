import { ReactNode } from 'react';
import styles from './Layout.module.css';
import Link from 'next/link';

interface Props {
  button?: ReactNode;
  children: ReactNode;
  header?: string;
  hidden?: boolean;
  target?: string;
  targetLabel?: string;
  width?: string | number;
}

export default function DashboardContainer({ button, children, header, hidden, target, targetLabel, width = "100%" }: Props) {
  if (hidden) return;

  return (
    <div className={styles.dashboardContainer} style={{ width }}>
      {header && (
        <div className={styles.dashboardContainerHeader}>
          <h2 className={styles.dashboardHeader}>{header}</h2>
          {target && (
            <Link className="container-link" href={target}>
              {targetLabel}
            </Link>
          )}
          {button}
        </div>
      )}
      <div className={styles.dashboardContent}>{children}</div>
    </div>
  );
}
