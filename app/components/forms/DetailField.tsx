interface Props {
  label: string;
  missing?: boolean;
  type?: 'text' | 'family' | 'job';
  value: string | number | React.ReactNode | undefined;
}

export default function DetailField({ label, missing, type = 'text', value }: Props) {
  if (missing) return (
    <div className="column width-100 gap-xs">
      <div className="row align-center gap-xs">
        <label>{label}</label>
      </div>
      <span style={{ color: 'red', fontSize: 14 }}>Fehlt</span>
    </div>
  )

  return (
    <div className="column width-100 gap-xs">
      <div className="row align-center gap-xs">
        <label>{label}</label>
      </div>
      <span style={{ fontSize: 14 }}>{value}</span>
    </div>
  );
}
