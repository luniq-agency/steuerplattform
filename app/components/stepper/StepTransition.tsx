'use client';

import { useState, type ReactNode } from 'react';
import styles from './Stepper.module.css';

interface Props {
    step: number;
    children: ReactNode;
}

export default function StepTransition({ step, children }: Props) {
    // Vorherigen Schritt im State merken (React-Muster "Informationen aus vorherigen Renders")
    const [vorher, setVorher] = useState(step);
    const [richtung, setRichtung] = useState<'vor' | 'zurueck'>('vor');

    if (step !== vorher) {
        setRichtung(step > vorher ? 'vor' : 'zurueck');
        setVorher(step);
    }

    return (
        // key sorgt dafür, dass der Inhalt bei jedem Schritt neu einblendet
        <div className={richtung === 'vor' ? styles.enterVor : styles.enterZurueck} key={step}>
            {children}
        </div>
    );
}
