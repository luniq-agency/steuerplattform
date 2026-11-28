'use client';

import { useId } from 'react';
import { Checkbox } from 'primereact/checkbox';
import Row from '../../layout/Row';

interface Props {
    checked: boolean;
    label: string;
    onCheck: (v: boolean) => void;
}

export default function CheckBox({ checked, label, onCheck }: Props) {
    const id = useId();

    return (
        <Row alignItems="center" gap={4}>
            <Checkbox checked={checked} inputId={id} onChange={(e) => onCheck(!!e.checked)} />
            <span style={{ cursor: 'pointer', fontSize: 12 }}>{label}</span>
        </Row>
    );
}