import Link from 'next/link';
import { Arrow } from '@/app/components/Icons';
import PageHead from '@/app/components/PageHead';
import { pageMetadata } from '@/lib/metadata';
import styles from './about.module.css';

export const metadata = pageMetadata({
  title: 'About me',
  description: 'I’m a Senior Azure Developer in Helsinki. I’ve worked on software for banks since 2015, and I make YouTube videos about AI and coding.',
  path: '/about/',
});

const path = [
  ['2024 to now', 'Helsinki', 'Azure developer, OP Financial Group'],
  ['2018 to 2024', 'Helsinki', 'Test lead, Accenture'],
  ['2017 to 2018', 'Pune, India', 'Test automation, Tata Consultancy Services'],
  ['2015 to 2017', 'Pune, India', 'Software tester, BNY Mellon'],
  ['2011 to 2015', 'India', 'Mechanical engineering degree'],
];

export default function AboutPage() {
  return (
    <>
      <PageHead title="About me">
        <p className="lead">
          I’m Sunny, an <b>Azure developer</b> in <b>Helsinki</b>. Azure is Microsoft’s cloud: computers and storage that
          companies rent instead of buying their own.
        </p>
      </PageHead>
      <div className="wrap">
        {/* eslint-disable-next-line @next/next/no-img-element -- static export serves images as they are */}
        <img className={styles.photo} src="/desk.webp" alt="Sunny at a desk between plants and a wall of screens, filming with a phone" width={1920} height={1080} />
      </div>
      <div className={`wrap ${styles.text}`}>
        <p>
          After work I build <Link href="/projects/">my own apps</Link>, try new AI tools, and film it for{' '}
          <a href="https://www.youtube.com/@sunnybharne" rel="me">YouTube</a>. I also write{' '}
          <Link href="/articles/">short notes</Link> about what I learn.
        </p>
      </div>
      <section className={`wrap section ${styles.path}`} aria-labelledby="path-title">
        <div className="section-title"><h2 id="path-title">How I got here</h2></div>
        <ol>
          {path.map(([years, place, job]) => (
            <li key={years}>
              <span>{years}<br />{place}</span>
              <div>
                <h3>{job}</h3>
              </div>
            </li>
          ))}
        </ol>
        <p className="more"><Link className="button" href="/resume/">See my resume <Arrow /></Link></p>
      </section>
    </>
  );
}
