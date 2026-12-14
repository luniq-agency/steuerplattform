import './globals.css';
import 'primeicons/primeicons.css';
// PrimeReact-Theme kommt aus public/themes/{light,dark}.css (siehe scripts/prime-theme.mjs)
import { Cactus_Classical_Serif, Inter, Space_Grotesk } from "next/font/google";
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationProvider';
import PrimeReactLocaleProvider from './components/PrimeReactLocale';

const headings = Inter({
  variable: "--font-headings",
  subsets: ["latin"],
});

const body = Inter({
  variable: "--font-body",
  subsets: ["latin"],
});

const special = Cactus_Classical_Serif({
  variable: "--font-special",
  subsets: ["latin"],
  weight: ['400'],
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" className={`${body.variable} ${headings.variable} ${special.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* zuerst der Link, damit das Skript darunter ihn auf dark.css umstellen kann */}
        <link href="/themes/light.css" id="prime-theme" rel="stylesheet" />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{
              var t = localStorage.getItem('theme');
              if (!t) t = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
              document.documentElement.dataset.theme = t;
              var l = document.getElementById('prime-theme');
              if (l) l.href = '/themes/' + (t === 'dark' ? 'dark' : 'light') + '.css';
            }catch(e){}})();`,
          }}
        />
      </head>
      <body>
        <PrimeReactLocaleProvider>
          <AuthProvider>
            <NotificationProvider>{children}</NotificationProvider>
          </AuthProvider>
        </PrimeReactLocaleProvider>
      </body>
    </html>
  );
}
