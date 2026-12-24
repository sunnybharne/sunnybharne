import type { Metadata } from 'next';
import localFont from 'next/font/local';
import Link from 'next/link';
import { Icon } from '@/app/components/Icons';
import SiteNav from '@/app/components/SiteNav';
import ThemeToggle from '@/app/components/ThemeToggle';
import { pageMetadata } from '@/lib/metadata';
import './globals.css';

const sans = localFont({ src: './fonts/figtree.woff2', weight: '300 900', variable: '--sans' });

const themeScript = `(function(d,m){var t;try{t=localStorage.getItem('theme')}catch(e){}
d.dataset.theme=t==='light'||t==='dark'?t:m.matches?'dark':'light'})(document.documentElement,matchMedia('(prefers-color-scheme: dark)'))`;

const title = 'Sunny Bharne, Azure developer in Helsinki';

export const metadata: Metadata = {
  ...pageMetadata({
    title,
    description: 'I help build the cloud that a bank in Helsinki runs its apps on. After work, I make YouTube videos about AI and coding.',
    path: '/',
  }),
  metadataBase: new URL('https://www.sunnybharne.com'),
  title: { default: title, template: '%s | Sunny Bharne' },
};

const social = [
  { icon: 'youtube', name: 'YouTube', handle: '@sunnybharne', href: 'https://www.youtube.com/@sunnybharne' },
  { icon: 'linkedin', name: 'LinkedIn', handle: 'Sunny Bharne', href: 'https://www.linkedin.com/in/sunnybharne/' },
  { icon: 'github', name: 'GitHub', handle: 'sunnybharne', href: 'https://github.com/sunnybharne' },
  { icon: 'x', name: 'X', handle: '@thesunnybharne', href: 'https://x.com/thesunnybharne' },
  { icon: 'mail', name: 'Email', handle: 'sunny.bharne@outlook.com', href: 'mailto:sunny.bharne@outlook.com' },
] as const;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={sans.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a className="skip-link" href="#main-content">Skip to content</a>
        <header className="site-header">
          <div className="wrap">
            <Link href="/" className="site-name">
              {/* eslint-disable-next-line @next/next/no-img-element -- static export serves images as they are */}
              <img src="/avatar.webp" alt="" width={44} height={44} />
              Sunny Bharne
            </Link>
            <SiteNav />
            <ThemeToggle />
          </div>
        </header>
        <main id="main-content">{children}</main>
        <footer className="site-footer">
          <div className="wrap">
            <h2>Say hello</h2>
            <ul className="social">
              {social.map(({ icon, name, handle, href }) => (
                <li key={name}>
                  <a href={href} rel="me"><Icon name={icon} /><b>{name}</b><span>{handle}</span></a>
                </li>
              ))}
            </ul>
            <p className="footer-line">Made by Sunny in Helsinki. <Link href="/learning/">See what I’m studying</Link></p>
          </div>
        </footer>
      </body>
    </html>
  );
}
