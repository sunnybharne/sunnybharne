import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'About',
  description:
    'Sunny Bharne is a Senior Azure Platform Engineer in Helsinki with 11+ years in banking and financial services.',
  alternates: { canonical: '/about/' },
  openGraph: {
    title: 'About — Sunny Bharne',
    description:
      'Sunny Bharne is a Senior Azure Platform Engineer in Helsinki with 11+ years in banking and financial services.',
    url: '/about/',
  },
};

const coreStack = [
  'Azure Landing Zones',
  'Terraform & AzAPI',
  'Bicep',
  'Azure Policy',
  'Machine Configuration / DSC',
  'Entra ID & RBAC',
  'Azure DevOps',
  'GitHub Actions & OIDC',
  'Backstage IDP',
  'Pester',
  'AWS CDK & Control Tower',
  'C# / .NET',
  'Python',
  'TypeScript',
];

export default function AboutPage() {
  return (
    <article className="page-shell">
      <header className="page-heading">
        <h1>Sunny Bharne</h1>
        <p className="page-intro">Senior Azure Platform Engineer in Helsinki · 11+ years in financial services.</p>
      </header>

      <div className="prose-copy">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/profile.jpg"
          alt="Sunny Bharne"
          width={144}
          height={144}
          className="about-portrait"
        />
        <p>
          <strong>Now:</strong> Senior Azure Developer at OP Financial Group. I build Terraform and Bicep landing zones,
          roll out Azure Policy in stages through SAFe and ServiceNow, run self-hosted pipelines, and test infrastructure
          with Pester and Terraform.
        </p>
        <p>
          <strong>Previously:</strong> Led three QA and DevOps teams across 50 AWS pipelines (CDK, Control Tower,
          CloudWatch, Splunk) and built Java and Selenium test frameworks in banking.
        </p>
        <p>
          <strong>Outside work:</strong> Maintaining a personal <Link href="/projects/">5-subscription Azure Landing Zone
          &amp; AI lab</Link> (Terraform, AzAPI, DSC baselines, Backstage portal),{' '}
          <a href="https://github.com/sunnybharne/robotframework-azureprobe">AzureProbe</a>, and{' '}
          <a href="https://github.com/sunnybharne/nvim">Neovim</a> tooling.
        </p>
      </div>

      <section className="page-section prose-copy" aria-labelledby="stack-heading">
        <h2 id="stack-heading">Core stack</h2>
        <ul className="stack-chips">
          {coreStack.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="page-section prose-copy">
        <nav aria-label="Sunny's profiles and contact" className="project-links">
          <Link className="text-link" href="/resume/">Full resume &amp; capabilities</Link>
          <a className="text-link" href="https://github.com/sunnybharne">GitHub</a>
          <a className="text-link" href="https://www.linkedin.com/in/sunnybharne/">LinkedIn</a>
          <a className="text-link" href="https://www.youtube.com/@sunnybharne" rel="me">YouTube</a>
          <a className="text-link" href="mailto:sunny.bharne@outlook.com">Email</a>
        </nav>
      </section>
    </article>
  );
}
