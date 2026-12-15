'use client';

import { Calendar } from 'primereact/calendar';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { IconButton } from '../../buttons/IconButton';
import Row from '../../layout/Row';

interface Props {
    onChange: (monat: Date) => void;
    value: Date;
}

/** Monatsauswahl mit Pfeilen für Vor-/Folgemonat */
export default function MonthSwitcher({ onChange, value }: Props) {
    // immer auf den 1. setzen, sonst wird z. B. aus dem 31.03. minus 1 Monat der 03.03.
    const verschieben = (delta: number) => onChange(new Date(value.getFullYear(), value.getMonth() + delta, 1));

    return (
        <Row alignItems="center" gap={8} style={{ flexWrap: 'nowrap' }} width="fit-content">
            <IconButton icon={ChevronLeft} onClick={() => verschieben(-1)} />
            <Calendar
                dateFormat="MM yy"
                inputStyle={{ minWidth: '9.5rem', textAlign: 'center' }}
                locale="de"
                monthNavigator
                onChange={(e) => e.value && onChange(e.value as Date)}
                value={value}
                view="month"
            />
            <IconButton icon={ChevronRight} onClick={() => verschieben(1)} />
        </Row>
    );
}
