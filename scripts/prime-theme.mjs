// Erzeugt public/themes/light.css und dark.css aus dem PrimeReact-Theme "Lara Cyan"
// und ersetzt alle Cyan-Farbtöne durch unsere CSS-Variable --primary.
// Aufruf: npm run theme   (nach einem PrimeReact-Update erneut ausführen)
import fs from 'node:fs';
import path from 'node:path';

const quelle = (name) =>
  path.join('node_modules', 'primereact', 'resources', 'themes', name, 'theme.css');

const mix = (anteil, mit) => `color-mix(in srgb, var(--primary) ${anteil}%, ${mit})`;

// Transparente Cyan-Töne → --primary mit gleicher Deckkraft
const rgbaErsetzen = (css, rgb) =>
  css.replace(new RegExp(`rgba\\(${rgb.replace(/ /g, '\\s*')},\\s*([0-9.]+)\\)`, 'gi'), (_, a) =>
    mix(Math.round(Number(a) * 1000) / 10, 'transparent')
  );

const varianten = {
  light: {
    datei: 'lara-light-cyan',
    rgb: '6, 182, 212',
    farben: {
      '#06b6d4': 'var(--primary)', // Primärfarbe
      '#0891b2': mix(85, '#000'), // Hover
      '#0e7490': mix(70, '#000'), // aktiv / Text auf hell
      '#155e75': mix(55, '#000'),
      '#164e63': mix(45, '#000'),
      '#22d3ee': mix(80, '#fff'),
      '#67e8f9': mix(60, '#fff'),
      '#a5f3fc': mix(35, '#fff'), // Fokus-Ring
      '#cffafe': mix(20, '#fff'),
      '#ecfeff': mix(8, '#fff'), // Auswahl-Hintergrund
    },
  },
  dark: {
    datei: 'lara-dark-cyan',
    rgb: '34, 211, 238',
    farben: {
      '#22d3ee': 'var(--primary)',
      '#67e8f9': mix(75, '#fff'), // Hover (im Dunkeln heller)
      '#a5f3fc': mix(50, '#fff'),
      '#06b6d4': mix(85, '#000'),
      '#030712': 'var(--primary-color-text)', // Text auf Primärfarbe
    },
  },
};

for (const [name, v] of Object.entries(varianten)) {
  let css = fs.readFileSync(quelle(v.datei), 'utf8');

  for (const [hex, ersatz] of Object.entries(v.farben)) {
    css = css.replace(new RegExp(hex, 'gi'), ersatz);
  }
  css = rgbaErsetzen(css, v.rgb);

  // Text auf der Primärfarbe: weiß (über --primary-contrast anpassbar)
  css = css.replace(
    /--primary-color-text:\s*[^;]+;/,
    '--primary-color-text: var(--primary-contrast, #ffffff);'
  );

  const ziel = path.join('public', 'themes', `${name}.css`);
  fs.writeFileSync(ziel, `/* Automatisch erzeugt von scripts/prime-theme.mjs – nicht von Hand ändern */\n${css}`);
  console.log(`✓ ${ziel}`);
}

// Schriftdateien mitkopieren – die Themes verweisen auf ./fonts/InterVariable*.woff2 (sonst 404)
const fontQuelle = path.join('node_modules', 'primereact', 'resources', 'themes', 'lara-light-cyan', 'fonts');
const fontZiel = path.join('public', 'themes', 'fonts');
fs.mkdirSync(fontZiel, { recursive: true });
for (const datei of fs.readdirSync(fontQuelle)) {
  fs.copyFileSync(path.join(fontQuelle, datei), path.join(fontZiel, datei));
  console.log(`✓ ${path.join(fontZiel, datei)}`);
}
