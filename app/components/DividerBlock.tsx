interface Props {
  height: number;
  hidden?: boolean;
}

export default function DividerBlock({ height, hidden }: Props) {
  if (hidden) return;
  return <div style={{ flexShrink: 0, height: `${height}rem` }} />;
}
