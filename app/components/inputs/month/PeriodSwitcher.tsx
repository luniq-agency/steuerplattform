'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import Button from '../../buttons/Button';
import { IconButton } from '../../buttons/IconButton';
import Row from '../../layout/Row';
import MonthSwitcher from './MonthSwitcher';
import type { Ansicht } from '@/app/utils/finanzen/uebersicht';

interface Props {
    ansicht: Ansicht;
    datum: Date;
    onAnsichtChange: (ansicht: Ansicht) => void;
    onDatumChange: (datum: Date) => void;
}

/** Umschalter Monat/Jahr mit passender Auswahl daneben */
export default function PeriodSwitcher({ ansicht, datum, onAnsichtChange, onDatumChange }: Props) {
    const jahrVerschieben = (delta: number) => onDatumChange(new Date(datum.getFullYear() + delta, 0, 1));

    return (
        <Row alignItems="center" gap={8} width="fit-content">
            <Row gap={4} width="fit-content">
                <Button label="Monat" mode={ansicht === 'monat' ? 'secondary' : 'tertiary'} onClick={() => onAnsichtChange('monat')} size="small" />
                <Button label="Jahr" mode={ansicht === 'jahr' ? 'secondary' : 'tertiary'} onClick={() => onAnsichtChange('jahr')} size="small" />
            </Row>
            {ansicht === 'monat' ? (
                <MonthSwitcher onChange={onDatumChange} value={datum} />
            ) : (
                <Row alignItems="center" gap={8} width="fit-content">
                    <IconButton icon={ChevronLeft} onClick={() => jahrVerschieben(-1)} />
                    <span style={{ fontWeight: 600, minWidth: 48, textAlign: 'center' }}>{datum.getFullYear()}</span>
                    <IconButton icon={ChevronRight} onClick={() => jahrVerschieben(1)} />
                </Row>
            )}
        </Row>
    );
}
