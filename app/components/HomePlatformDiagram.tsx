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
  title: string;
  items: DiagramItem[];
};

const layers: DiagramLayer[] = [
  {
    title: 'Governance & identity',
    items: [
      { label: 'Azure Policy', icon: policyIcon, href: '/articles/azure-policy-assignment-metadata/' },
      { label: 'Machine Config & DSC', href: '/articles/machine-configuration/' },
      { label: 'Defender for Cloud', href: '/articles/defender-for-cloud/' },
      { label: 'Entra ID & RBAC' },
    ],
  },
  {
    title: 'Landing zones & network',
    items: [
      { label: 'Subscription vending', icon: subscriptionIcon },
      { label: 'Terraform & AzAPI', icon: terraformIcon, href: '/articles/azure-policy-terraform-or-bicep/' },
      { label: 'Bicep', icon: bicepIcon, href: '/articles/azure-policy-terraform-or-bicep/' },
      { label: 'Hub-spoke & IPAM', href: '/articles/vnet-peering/' },
    ],
  },
  {
    title: 'Delivery & verification',
    items: [
      { label: 'Azure DevOps', icon: devopsIcon },
      { label: 'Self-hosted Pipelines', icon: pipelineIcon },
      { label: 'GitHub Actions & OIDC', icon: githubActionsIcon },
      { label: 'Pester & Terraform tests' },
    ],
  },
];

export default function HomePlatformDiagram() {
  return (
    <figure className={styles.diagram} aria-labelledby="platform-diagram-caption">
      <div className={styles.root}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Static SVG icons need no image optimization or client code. */}
        <img src={azureIcon.src} alt="" width={28} height={28} />
        <div>
          <span className={styles.title}>Azure enterprise landing zones</span>
          <span className={styles.subtitle}>Governance, foundation, and automated delivery</span>
        </div>
      </div>
      <div className={styles.layers}>
        {layers.map((layer) => (
          <div className={styles.layer} key={layer.title}>
            <span className={styles.layerTitle}>{layer.title}</span>
            <ul className={styles.items} aria-label={layer.title}>
              {layer.items.map(({ label, icon, href }) => {
                const content = (
                  <>
                    {icon ? (
                      /* eslint-disable-next-line @next/next/no-img-element -- Static SVG icons need no image optimization or client code. */
                      <img src={icon.src} alt="" width={16} height={16} />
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
        Click any highlighted capability to read my notes on it.
      </figcaption>
    </figure>
  );
}
