import Link from 'next/link';
import azureIcon from '@/assets/azure.svg';
import devopsIcon from '@/assets/devops.svg';
import githubActionsIcon from '@/assets/github-actions.svg';
import policyIcon from '@/assets/policies.svg';
import terraformIcon from '@/assets/terraform.svg';
import bicepIcon from '@/assets/bicep.svg';
import subscriptionIcon from '@/assets/subscrition.svg';
import pipelineIcon from '@/assets/pipeline.svg';
import styles from './HomePlatformDiagram.module.css';

type DiagramItem = {
  label: string;
  icon?: { src: string };
  href?: string;
};

type DiagramLayer = {
  index: string;
  title: string;
  items: DiagramItem[];
};

const layers: DiagramLayer[] = [
  {
    index: '01',
    title: 'Governance & policy',
    items: [
      { label: 'Staged Azure Policy', icon: policyIcon, href: '/articles/azure-policy-assignment-metadata/' },
      { label: 'Event-driven policy reports & testing', href: '/resume/' },
      { label: 'Machine Config & DSC', href: '/articles/machine-configuration/' },
      { label: 'Defender & MCSB', href: '/articles/defender-for-cloud/' },
      { label: 'GitOps exemptions', href: '/resume/' },
    ],
  },
  {
    index: '02',
    title: 'Landing zones & vending',
    items: [
      { label: 'CAF management groups', href: '/resume/' },
      { label: 'Subscription & IAM vending', icon: subscriptionIcon, href: '/resume/' },
      { label: 'Entra ID OIDC federation' },
      { label: 'Terraform & AzAPI', icon: terraformIcon, href: '/articles/azure-policy-terraform-or-bicep/' },
      { label: 'Bicep', icon: bicepIcon, href: '/articles/azure-policy-terraform-or-bicep/' },
      { label: 'FinOps budgets' },
    ],
  },
  {
    index: '03',
    title: 'Networking & AI zones',
    items: [
      { label: 'Hub-spoke & vWAN', href: '/articles/vnet-peering/' },
      { label: 'AVNM IPAM & CIDRs' },
      { label: 'AI Landing Zones', href: '/resume/' },
      { label: 'Microsoft Foundry & AI policy', href: '/resume/' },
      { label: 'Private perimeters' },
    ],
  },
  {
    index: '04',
    title: 'Delivery & verification',
    items: [
      { label: 'Self-hosted Azure DevOps', icon: devopsIcon },
      { label: 'Azure Pipelines', icon: pipelineIcon },
      { label: 'GitHub Actions OIDC', icon: githubActionsIcon },
      { label: 'JFrog Artifactory' },
      { label: 'Pester, Terraform tests & ADRs' },
    ],
  },
];

export default function HomePlatformDiagram() {
  return (
    <figure className={styles.diagram} aria-labelledby="platform-diagram-caption">
      <div className={styles.root}>
        <div className={styles.rootLeft}>
          {/* eslint-disable-next-line @next/next/no-img-element -- Static SVG icons need no image optimization or client code. */}
          <img src={azureIcon.src} alt="" width={26} height={26} />
          <div>
            <span className={styles.title}>Azure &amp; AI Landing Zone Blueprint</span>
            <span className={styles.subtitle}>CAF governance, automated vending, networking, Foundry AI &amp; CI/CD</span>
          </div>
        </div>
        <span className={styles.badge}>CAF · ALZ</span>
      </div>
      <div className={styles.layers}>
        {layers.map((layer) => (
          <div className={styles.layer} key={layer.title}>
            <div className={styles.layerMeta}>
              <span className={styles.layerIndex}>{layer.index}</span>
              <span className={styles.layerTitle}>{layer.title}</span>
            </div>
            <ul className={styles.items} aria-label={layer.title}>
              {layer.items.map(({ label, icon, href }) => {
                const content = (
                  <>
                    {icon ? (
                      /* eslint-disable-next-line @next/next/no-img-element -- Static SVG icons need no image optimization or client code. */
                      <img src={icon.src} alt="" width={15} height={15} />
                    ) : null}
                    <span>{label}</span>
                  </>
                );
                return (
                  <li className={styles.item} key={label}>
                    {href ? (
                      <Link className={`${styles.pill} ${styles.pillLink}`} href={href}>
                        {content}
                      </Link>
                    ) : (
                      <span className={styles.pill}>{content}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <figcaption id="platform-diagram-caption" className={styles.caption}>
        Click any highlighted capability to open its architecture notes or detailed resume scope.
      </figcaption>
    </figure>
  );
}
