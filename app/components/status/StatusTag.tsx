import styles from "./Status.module.css"

interface Props {
    bg: string;
    color: string;
    label: string;
    size?: 'small' | 'medium'
}

const sizeStyles: Record<NonNullable<Props['size']>, React.CSSProperties> = {
    medium: { borderRadius: 8, fontSize: 11, padding: '4px 8px' },
    small: { borderRadius: 4, fontSize: 9, padding: '2px 4px' },
};

export default function StatusTag({ bg, color, label, size = 'medium' }: Props) {
    const sizes = sizeStyles[size];
    return (
        <div className={styles.tagWrapper} style={{ ...sizes, backgroundColor: bg, borderColor: '#c0c0c0', color }}>
            {label}
        </div>
    )
}