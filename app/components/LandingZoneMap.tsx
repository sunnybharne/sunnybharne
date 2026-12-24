import { dots, range, Spruce, Tower } from './AirfieldScene';
import scene from './AirfieldScene.module.css';
import styles from './LandingZoneMap.module.css';

const parts = [
  ['Runway: pipelines', 'Every change lands here first. More than 25 GitHub Actions workflows sign in to Azure with OIDC, so no secrets are stored.'],
  ['Fence: Azure Policy', '34 controls deny public access across the lab. An exemption takes a reviewed pull request and has an end date.'],
  ['Passport control: Entra ID', 'Each workload gets its own managed identity, with only the access it needs.'],
  ['Terminal: hub network', 'The hub and its spokes have fixed address ranges for dev, test, prod and shared. CI checks them for overlaps.'],
  ['Gates: landing zones', 'A new subscription arrives with its budget, tags, network and identity already in place.'],
  ['Secure pier: AI landing zone', 'Microsoft Foundry on a private network, with content filters on and API keys turned off.'],
  ['Radar: policy events', 'Event Grid, Event Hubs and a Python function pick up each policy change and open a pull request with the new inventory.'],
  ['Tower: Backstage portal', 'One place to see live resources and policy state, and to ask for an exemption.'],
  ['Flying club and storage', 'Two more management groups: sandboxes for experiments, and decommissioned for subscriptions on their way out.'],
];

// Name signs on the picture, as percentages of its width and height
const signs: [string, number, number][] = [
  ['Pipelines', 41, 14.1],
  ['Azure Policy', 11, 3.1],
  ['Backstage', 43.6, 35.6],
  ['AI landing zone', 89.4, 65.5],
  ['Policy events', 10.4, 62.6],
  ['Entra ID', 38.4, 82.6],
  ['Sandboxes', 14.8, 91],
  ['Decommissioned', 88, 91],
];
const piers: [string, number, number][] = [['dev', 430, 279], ['test', 430, 399], ['prod', 746, 279], ['shared', 746, 399]];

const parked: [number, number, number][] = [
  [364, 236, 180], [430, 236, 180], [396, 336, 0], [364, 442, 0], [430, 442, 0], [496, 442, 0],
  [686, 236, 180], [752, 236, 180], [818, 236, 180], [780, 336, 0], [700, 442, 0], [790, 442, 0],
];

function Plane({ x, y, turn = 0, scale = 1, stored = false }: { x: number; y: number; turn?: number; scale?: number; stored?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${scale})`} className={stored ? styles.stored : undefined}>
      <path className={styles.wing} d="M3-6L30 10V15L3 8ZM-3-6L-30 10V15L-3 8ZM2 21L12 28V31.5L2 29ZM-2 21L-12 28V31.5L-2 29Z" />
      <path className={styles.jet} d="M11-3.5h5v9h-5ZM-16-3.5h5v9h-5Z" />
      <path className={styles.body} d="M0-32C3.5-32 4-26 4-22V22C4 28 1.5 32 0 32S-4 28-4 22V-22C-4-26-3.5-32 0-32Z" />
      <path className={styles.fin} d="M0 19V31" />
    </g>
  );
}

function Building({ x, y, width, depth, wall }: { x: number; y: number; width: number; depth: number; wall: number }) {
  return (
    <>
      <path className={styles.shadow} d={`M${x + 6} ${y + 6}h${width}v${depth + wall}h${-width}Z`} />
      <path className={scene.wall} d={`M${x} ${y}h${width}v${depth}h${-width}Z`} />
      <path className={scene.wallShade} d={`M${x} ${y + depth}h${width}v${wall}h${-width}Z`} />
      <path className={scene.window} d={range(x + 8, x + width - 14, 14).map((at) => `M${at} ${y + depth + wall * 0.3}h8v${wall * 0.42}h-8Z`).join('')} />
    </>
  );
}

function Airport() {
  const stripes = range(69, 104, 5.7);
  return (
    <svg className={styles.picture} viewBox="0 0 1176 640">
      <defs><Spruce id="map-spruce" tiers={6} seed={31} /></defs>
      {([[36, 76, 60], [1140, 92, 66], [1108, 66, 46]] as const).map(([x, y, h]) => (
        <use key={x} href="#map-spruce" transform={`translate(${x} ${y}) scale(${h / 100})`} />
      ))}
      <path className={styles.yard} d="M34 20H1142Q1162 20 1162 40V580Q1162 600 1142 600H34Q14 600 14 580V40Q14 20 34 20Z" />
      <path className={styles.fence} d="M540 600H34Q14 600 14 580V40Q14 20 34 20H1142Q1162 20 1162 40V580Q1162 600 1142 600H636" />

      {/* runway and taxiways */}
      <path className={scene.taxiway} d="M112 116H128V148H1048V116H1064V164H884V206H868V164H308V206H292V164H112ZM420 116H440L472 150H452ZM736 116H756L724 150H704Z" />
      <path className={styles.line} d="M120 116V156H1056V116M300 156V206M876 156V206" />
      <path className={scene.shoulder} d="M54 58H1122V118H54Z" />
      <path className={styles.tarmac} d="M66 64H1110V112H66Z" />
      <path className={scene.paint} d={stripes.map((y) => `M78 ${y - 0.5}h30v3h-30ZM1068 ${y - 0.5}h30v3h-30Z`).join('')} />
      <path className={styles.centreline} d="M176 88H1004" />
      <path className={scene.paint} d="M300 72h34v6h-34ZM300 98h34v6h-34ZM842 72h34v6h-34ZM842 98h34v6h-34Z" />
      <text className={styles.number} transform="translate(134 88) rotate(90)">04R</text>
      <text className={styles.number} transform="translate(1042 88) rotate(-90)">22L</text>
      <path className={`${scene.glow} ${scene.glowWarm}`} strokeWidth="13" d={dots(range(66, 1110, 43.5).flatMap((x) => [[x, 61], [x, 115]] as const))} />
      <path className={scene.lamp} strokeWidth="4" d={dots(range(66, 1110, 43.5).flatMap((x) => [[x, 61], [x, 115]] as const))} />
      <Plane x={930} y={88} turn={-90} />
      <Plane x={620} y={156} turn={-90} scale={0.82} />

      {/* apron, piers and terminal */}
      <path className={styles.apron} d="M236 206H940Q962 206 962 228V462Q962 484 940 484H236Q214 484 214 462V228Q214 206 236 206Z" />
      {parked.map(([x, y, turn]) => <Plane key={`${x}-${y}`} x={x} y={y} turn={turn} />)}
      <path className={styles.walkway} d="M526 279L588 340L526 399M650 279L588 340L650 399M588 380V516M846 399H930L986 356" />
      {piers.map(([name, x, y]) => <Building key={name} x={x - 100} y={y - 13} width={200} depth={22} wall={9} />)}
      <g transform="translate(588 268)"><Tower /></g>
      <path className={styles.shadow} d="M534 354a60 60 0 0 0 120 0V344H534Z" transform="translate(6 8)" />
      <path className={scene.wallShade} d="M528 336V350A60 60 0 0 0 648 350V336Z" />
      <circle className={scene.wall} cx="588" cy="336" r="60" />
      <circle className={styles.ring} cx="588" cy="336" r="46" />

      {/* passport control and the road in */}
      <path className={scene.shoulder} d="M572 548H604V640H572Z" />
      <path className={styles.roadLine} d="M588 556V640" />
      <path className={scene.orange} d="M576 606h9v15h-9Z" />
      <path className={scene.cab} d="M591 574h9v15h-9Z" />
      <Building x={508} y={510} width={160} depth={22} wall={14} />

      {/* AI landing zone inside its own perimeter */}
      <circle className={styles.innerYard} cx="1051" cy="330" r="78" />
      <circle className={styles.innerFence} cx="1051" cy="330" r="78" />
      <path className={styles.shadow} d="M1021 318h64v52h-64Z" transform="translate(4 4)" />
      <path className={scene.wallShade} d="M1015 330V346L1033 364H1069L1087 346V330Z" />
      <path className={scene.wall} d="M1033 294H1069L1087 312V332L1069 350H1033L1015 332V312Z" />
      <path className={scene.cab} d="M1040 308H1062L1074 316V328L1062 336H1040L1028 328V316Z" />

      {/* radar */}
      <Building x={92} y={344} width={62} depth={16} wall={12} />
      <path className={scene.pole} d="M123 346V304" />
      <path className={scene.wallShade} d="M88 262Q92 312 150 306Z" />
      <path className={scene.wall} d="M88 262Q128 268 150 306Q104 300 88 262Z" />
      <path className={scene.pole} d="M120 286L140 262" />
      <circle className={scene.redLight} cx="140" cy="262" r="4" />

      {/* sandboxes */}
      <path className={scene.shoulder} d="M52 512H300V530H52Z" />
      <path className={styles.dashes} d="M66 521H288" />
      <Plane x={236} y={521} turn={90} scale={0.42} />
      <Plane x={82} y={490} turn={180} scale={0.42} />
      <Plane x={118} y={490} turn={180} scale={0.42} />

      {/* decommissioned */}
      {[958, 1002, 1046, 1090].map((x) => <Plane key={x} x={x} y={520} turn={-32} scale={0.86} stored />)}

      {([[30, 470, 72], [58, 440, 52], [26, 640, 84], [1150, 636, 88], [1112, 646, 62], [330, 634, 58], [366, 646, 74], [826, 644, 70], [790, 632, 50], [1146, 236, 60]] as const).map(([x, y, h]) => (
        <use key={`${x}-${y}`} href="#map-spruce" transform={`translate(${x} ${y}) scale(${h / 100})`} />
      ))}
    </svg>
  );
}

export default function LandingZoneMap() {
  return (
    <figure>
      <div className={styles.frame} aria-hidden="true">
        <Airport />
        {signs.map(([name, x, y]) => (
          <span className={styles.sign} key={name} style={{ left: `${x}%`, top: `${y}%` }}>{name}</span>
        ))}
        {[...piers, ['hub', 588, 338] as const].map(([name, x, y]) => (
          <span className={styles.gate} key={name} style={{ left: `${x / 11.76}%`, top: `${(y - 2) / 6.4}%` }}>{name}</span>
        ))}
      </div>
      <figcaption>
        <dl className={styles.parts}>
          {parts.map(([name, text]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </figcaption>
    </figure>
  );
}
