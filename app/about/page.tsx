import Link from 'next/link';
import Band from '@/app/components/Band';
import { pageMetadata } from '@/lib/metadata';
import styles from './about.module.css';

export const metadata = pageMetadata({
  title: 'About',
  description: 'Sunny Bharne is a Senior Azure Developer in Helsinki with more than eleven years in banking and financial services.',
  path: '/about/',
});

const stack = [
  ['Azure', 'Landing zones, Azure Policy, Machine Configuration and DSC, Entra ID and RBAC'],
  ['Infrastructure as code', 'Terraform, AzAPI, Bicep, AWS CDK and Control Tower'],
  ['Delivery', 'Azure DevOps, GitHub Actions with OIDC, Backstage, Pester'],
  ['Languages', 'C# and .NET, Python, TypeScript, PowerShell'],
];

export default function AboutPage() {
  return (
    <>
      <Band landmark="windsock" title="About me">
        <p className="lead">I’m Sunny Bharne, a Senior Azure Developer in Helsinki.</p>
      </Band>
      <div className={`wrap section ${styles.about}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- static export serves images as they are */}
        <img src="/profile.jpg" alt="Sunny at a desk with a wall of monitors, filming with a phone on a gimbal" width={800} height={800} />
        <div className={styles.text}>
          <p className="lead">
            I work at OP Financial Group. I build landing zones in Terraform and Bicep, roll out Azure Policy in stages
            through SAFe and ServiceNow, run self-hosted pipelines, and test infrastructure with Pester and Terraform.
          </p>
          <p>
            Before that I led three QA and DevOps teams across 50 AWS pipelines, using CDK, Control Tower, CloudWatch and
            Splunk. I started out building Java and Selenium test frameworks for banks. In all it is more than eleven years
            in financial services.
          </p>
          <p>
            Outside work I keep a <Link href="/projects/">five-subscription Azure landing zone and AI lab</Link>, maintain{' '}
            <a href="https://github.com/sunnybharne/robotframework-azureprobe">AzureProbe</a>, look after my{' '}
            <a href="https://github.com/sunnybharne/nvim">Neovim setup</a> and make{' '}
            <a href="https://www.youtube.com/@sunnybharne" rel="me">YouTube videos</a> about Azure, coding agents and
            developer tools.
          </p>
          <div className="link-row">
            <Link className="button" href="/resume/">Read my resume</Link>
            <a href="https://www.linkedin.com/in/sunnybharne/">LinkedIn</a>
            <a href="https://github.com/sunnybharne">GitHub</a>
          </div>
        </div>
      </div>
      <section className="wrap" aria-labelledby="stack-title">
        <h2 id="stack-title">What I use</h2>
        <dl className={styles.stack}>
          {stack.map(([area, tools]) => (
            <div key={area}>
              <dt>{area}</dt>
              <dd>{tools}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
