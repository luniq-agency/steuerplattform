import Image from 'next/image';
import DividerBlock from './DividerBlock';
import { ProgressSpinner } from 'primereact/progressspinner';

interface Props {
  text?: string;
}

export default function Loader({ text }: Props) {
  return (
    <div className="loader-wrapper">
      <img alt="ADVACT Logo" className="logo-sidebar" height={20} loading="eager" src="/advact-logo-black.png" width={100} />
      <DividerBlock height={1} />
      {text && <span style={{ color: 'var(--foreground)', fontSize: 16 }}>{text}</span>}
      <ProgressSpinner strokeWidth="4" />
    </div>
  );
}
