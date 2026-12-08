'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

type Theme = 'light' | 'dark';

export function themeSetzen(theme: Theme) {
    document.documentElement.dataset.theme = theme;
    const link = document.getElementById('prime-theme') as HTMLLinkElement | null;
    if (link) link.href = `/themes/${theme}.css`;
    try {
        localStorage.setItem('theme', theme);
    } catch { }
}

export default function ThemeToggle() {
    const [theme, setTheme] = useState<Theme>('light');

    useEffect(() => {
        setTheme((document.documentElement.dataset.theme as Theme) || 'light');
    }, []);

    const umschalten = () => {
        const neu: Theme = theme === 'dark' ? 'light' : 'dark';
        themeSetzen(neu);
        setTheme(neu);
    };

    const Icon = theme === 'dark' ? Sun : Moon;

    return (
        <button
            aria-label={theme === 'dark' ? 'Hellen Modus aktivieren' : 'Dunklen Modus aktivieren'}
            onClick={umschalten}
            style={{ background: 'none', border: 'none', color: 'var(--foreground)', cursor: 'pointer', padding: 6 }}
            type="button"
        >
            <Icon size={18} />
        </button>
    );
}