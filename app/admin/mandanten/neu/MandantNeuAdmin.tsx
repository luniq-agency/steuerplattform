"use client"

import MandantenEditor from "@/app/components/agency/mandanten/MandantenEditor";
import { Toast } from "primereact/toast";
import { useRouter } from "next/navigation";
import { useRef } from "react";

export default function MandantNeuAdmin() {
    const router = useRouter();

    // IMPORTS
    const toast = useRef<Toast | null>(null);

    // ACTIONS
    const save = async () => {
        router.push('/admin/mandanten');
        toast.current?.show({
            severity: 'success',
            summary: 'Mandant gespeichert',
            detail: 'Der Mandant wurde erfolgreich angelegt.',
        });
    }

    return (
        <MandantenEditor header="Neuen Mandanten anlegen" onSave={save} />
    )
}