
import { Button } from "primereact/button";
import styles from "./Toggle.module.css";

export type TaxModus = 'zzgl' | 'inkl' | 'ohne';

export interface TaxWert {
    preiseInklusive: boolean;
    steuersatz: number; // z. B. 0.19
}

interface Props {
    preiseInklusive: boolean;
    steuersatz: number;
    onChange: (wert: TaxWert) => void;
    /** Steuersatz für „zzgl.“ und „inkl.“ (Standard 19 %) */
    standardSatz?: number;
    /** Welche Optionen angezeigt werden (Standard: alle drei) */
    optionen?: TaxModus[];
    disabled?: boolean;
}

const LABELS: Record<TaxModus, string> = {
    zzgl: 'zzgl. USt.',
    inkl: 'inkl. USt.',
    ohne: 'ohne Ust.',
};

/** Aktuellen Modus aus den Werten ableiten */
export const taxModus = (preiseInklusive: boolean, steuersatz: number): TaxModus =>
    steuersatz === 0 ? 'ohne' : preiseInklusive ? 'inkl' : 'zzgl';

export default function TaxToggle({
    preiseInklusive,
    steuersatz,
    onChange,
    standardSatz = 0.19,
    optionen = ['zzgl', 'inkl', 'ohne'],
    disabled = false,
}: Props) {
    const aktiv = taxModus(preiseInklusive, steuersatz);

    // Bei zzgl./inkl. den aktuellen Satz behalten (z. B. 7 %), nur bei 0 auf den Standard zurück
    const satz = steuersatz > 0 ? steuersatz : standardSatz;

    const waehlen = (modus: TaxModus) => {
        if (modus === aktiv) return;
        if (modus === 'ohne') onChange({ preiseInklusive: false, steuersatz: 0 });
        else onChange({ preiseInklusive: modus === 'inkl', steuersatz: satz });
    };

    return (
        <div className={styles.toggleWrapper}>
            {optionen.map((modus) => (
                <Button
                    className={aktiv === modus ? `${styles.toggleActive} ${styles.toggleButton}` : styles.toggleButton}
                    disabled={disabled}
                    key={modus}
                    label={LABELS[modus]}
                    onClick={() => waehlen(modus)}
                />
            ))}
        </div>
    );
}