import type { Metadata } from 'next';
import localFont from 'next/font/local';
import Link from 'next/link';
import { FooterWoods } from '@/app/components/AirfieldScene';
import SiteNav from '@/app/components/SiteNav';
import ThemeToggle from '@/app/components/ThemeToggle';
import { pageMetadata } from '@/lib/metadata';
import './globals.css';

const sans = localFont({
  src: './fonts/overpass.woff2',
  weight: '100 900',
  variable: '--sans',
  // Overpass sits high in its line box; these metrics centre its capitals. Its middle dot has no width, so skip that glyph.
  declarations: [
    { prop: 'ascent-override', value: '98.3%' },
    { prop: 'descent-override', value: '28.3%' },
    { prop: 'unicode-range', value: 'U+0000-00B6, U+00B8-FFFF' },
  ],
});
const mono = localFont({
  src: './fonts/overpass-mono.woff2',
  weight: '300 700',
  variable: '--mono',
  preload: false,
  declarations: [
    { prop: 'ascent-override', value: '98.3%' },
    { prop: 'descent-override', value: '28.3%' },
  ],
});

const themeScript = `(function(d,m){var t;try{t=localStorage.getItem('theme')}catch(e){}
d.dataset.theme=t==='light'||t==='dark'?t:m.matches?'dark':'light'})(document.documentElement,matchMedia('(prefers-color-scheme: dark)'))`;

const title = 'Sunny Bharne — Azure platform engineer';

export const metadata: Metadata = {
  ...pageMetadata({
    title,
    description: 'Sunny Bharne builds Azure landing zones, policy and AI platforms for a bank in Helsinki. Projects, articles and a resume.',
    path: '/',
  }),
  metadataBase: new URL('https://www.sunnybharne.com'),
  title: { default: title, template: '%s — Sunny Bharne' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a className="skip-link" href="#main-content">Skip to content</a>
        <header className="site-header">
          <div className="wrap">
            <Link href="/" className="site-name">Sunny Bharne</Link>
            <SiteNav />
            <ThemeToggle />
          </div>
        </header>
        <main id="main-content">{children}</main>
        <footer className="site-footer">
          <FooterWoods />
          <div className="wrap">
            <div>
              <h2>Building a platform on Azure?</h2>
              <p>I’m happy to compare notes on landing zones, policy and AI platforms. Email is the quickest way to reach me.</p>
              <a className="footer-mail" href="mailto:sunny.bharne@outlook.com">sunny.bharne@outlook.com</a>
            </div>
            <nav aria-label="Elsewhere">
              <ul className="footer-links">
                <li><a href="https://www.linkedin.com/in/sunnybharne/">LinkedIn</a></li>
                <li><Link href="/articles/">Articles</Link></li>
                <li><a href="https://github.com/sunnybharne">GitHub</a></li>
                <li><Link href="/learning/">Learning plan</Link></li>
                <li><a href="https://www.youtube.com/@sunnybharne" rel="me">YouTube</a></li>
                <li><Link href="/usage/">AI usage</Link></li>
                <li><a href="https://x.com/thesunnybharne" rel="me">X</a></li>
                <li><Link href="/resume/">Resume</Link></li>
              </ul>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
