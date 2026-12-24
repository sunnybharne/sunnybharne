import styles from './AirfieldScene.module.css';

// The runway is measured in metres and drawn through one camera, so every
// marking and light lands in the right perspective.
const WIDTH = 3600;
const HEIGHT = 990;
const HORIZON = 620;
const CENTRE = 1800;
const FOCAL = 2600;
const CAMERA = 74;
const NEAR = 660;
const FAR = 3700;
const HALF = 30;

type Point = readonly [number, number];
type Box = readonly [number, number, number, number];

export const round = (value: number) => Math.round(value * 10) / 10;
export const range = (from: number, to: number, step: number) =>
  Array.from({ length: Math.floor((to - from) / step + 1e-6) + 1 }, (_, i) => from + i * step);
const at = (x: number, z: number): Point => [
  round(CENTRE + (FOCAL * x) / z),
  round(HORIZON + (FOCAL * CAMERA) / z),
];
const ground = (...points: Point[]) => `M${points.map(([x, z]) => at(x, z).join(' ')).join('L')}Z`;
const strip = (x1: number, x2: number, z1: number, z2: number) =>
  ground([x1, z1], [x2, z1], [x2, z2], [x1, z2]);
const both = (draw: (side: 1 | -1) => string) => draw(-1) + draw(1);
// A zero-length line with a round cap is a dot, so one path can hold a row of lights.
export const dots = (points: Point[]) => points.map(([x, y]) => `M${x} ${y}h0`).join('');

function seeded(seed: number) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/* Runway 22L, the main landing runway at Helsinki Airport */
const TWO: Box[] = [[0, 1, 0, 0.17], [0, 0.3, 0.17, 0.42], [0, 1, 0.42, 0.58], [0.7, 1, 0.58, 0.83], [0, 1, 0.83, 1]];
const ELL: Box[] = [[0, 0.3, 0, 1], [0.3, 1, 0, 0.17]];
const glyph = (boxes: Box[], x: number, z: number, width: number, length: number) =>
  boxes.map(([a, b, c, d]) => strip(x + a * width, x + b * width, z + c * length, z + d * length)).join('');

const paint = [
  both((s) => range(0, 5, 1).map((i) => strip(s * (3.4 + i * 4.3), s * (5.6 + i * 4.3), NEAR + 8, NEAR + 44)).join('')),
  glyph(ELL, -4.5, NEAR + 72, 9, 44),
  glyph(TWO, -12.5, NEAR + 142, 11, 60),
  glyph(TWO, 1.5, NEAR + 142, 11, 60),
  ...range(NEAR + 236, FAR - 80, 60).map((z) => strip(-0.7, 0.7, z, z + 34)),
  both((s) => strip(s * 7, s * 15, NEAR + 430, NEAR + 490)),
  ...([[300, 3], [620, 2], [780, 2], [940, 1]] as const).map(([z, count]) =>
    both((s) => range(0, count - 1, 1).map((i) => strip(s * (10 + i * 3.6), s * (12 + i * 3.6), NEAR + z, NEAR + z + 24)).join(''))),
  both((s) => strip(s * (HALF - 2), s * (HALF - 1), NEAR, FAR)),
].join('');

const edgeLights = range(NEAR, FAR, 60).map((z) => ({ z, d: dots([at(-HALF - 3, z), at(HALF + 3, z)]) }));
const edgeRows = [[0, 780, 6.2], [780, 1000, 4.8], [1000, 1500, 3.6], [1500, 2300, 2.4], [2300, 4000, 1.7]]
  .map(([from, to, size]) => ({ size, d: edgeLights.filter(({ z }) => z >= from && z < to).map(({ d }) => d).join('') }));
const threshold = dots(range(-31, 31, 4.42).map((x) => at(x, NEAR - 3)));
const approach = dots([
  ...[628, 596, 566].flatMap((z) => range(-4, 4, 2).map((x) => at(x, z))),
  ...range(6.4, 26, 3.9).flatMap((x) => [at(-x, 566), at(x, 566)]),
]);
const papi = [-58, -52, -46, -40].map((x) => at(x, NEAR + 330));

function woods(width: number, step: number, min: number, max: number, seed: number) {
  const random = seeded(seed);
  let d = '';
  for (let x = 6; x < width; x += step * (0.6 + random() * 0.8)) {
    const h = Math.round(min + random() * (max - min));
    const half = h * 0.2;
    const out = round(half * 0.45);
    const back = round(half * 0.17);
    const a = Math.round(h * 0.38);
    const b = Math.round(h * 0.32);
    const c = h - a - b;
    d += `M${Math.round(x)} ${-h}l${out} ${a}h${-back}l${out} ${b}h${-back}l${out} ${c}h${-round(2 * (3 * out - 2 * back))}l${out} ${-c}h${-back}l${out} ${-b}h${-back}Z`;
  }
  return d;
}

const FAR_WOODS = woods(400, 10, 16, 34, 5);
const MID_WOODS = woods(520, 15, 30, 60, 23);

/* A snowy spruce 100 units tall. Boughs are drawn from the ground up so each covers the one below. */
export function Spruce({ id, tiers, seed }: { id: string; tiers: number; seed: number }) {
  const random = seeded(seed);
  const boughs = range(1, tiers, 1).reverse().map((i) => {
    const top = -100 + ((i - 1) * 82) / tiers;
    const bottom = -91 + (i * 83) / tiers;
    const height = bottom - top;
    const width = 3.5 + 18 * (i / tiers) ** 0.9;
    const left = -width * (0.94 + random() * 0.12);
    const right = width * (0.94 + random() * 0.12);
    const droop = height * 0.14;
    const line = (...points: Point[]) => points.map((p) => p.map(round).join(' ')).join('L');
    const rightEdge = line([0, top], [right, bottom], [right * 0.62, bottom - droop], [right * 0.34, bottom + droop / 2], [0, bottom - droop]);
    return {
      key: i,
      bough: `M${rightEdge}L${line([left * 0.34, bottom + droop / 2], [left * 0.62, bottom - droop], [left, bottom])}Z`,
      shade: `M${rightEdge}Z`,
      snow: `M${line(
        [0, top], [right * 0.84, top + height * 0.84], [right * 0.5, top + height * 0.66], [right * 0.3, top + height * 0.8],
        [0, top + height * 0.56], [left * 0.34, top + height * 0.84], [left * 0.56, top + height * 0.7], [left * 0.92, top + height * 0.92],
      )}Z`,
    };
  });
  return (
    <g id={id}>
      <ellipse className={styles.treeShadow} cx="17" rx="30" ry="2.6" />
      <path className={styles.trunk} d="M-1.6-9H1.6V0H-1.6Z" />
      {boughs.map(({ key, bough, snow, shade }) => (
        <g key={key}>
          <path className={styles.tree} d={bough} />
          <path className={styles.snowCap} d={snow} />
          <path className={styles.treeShade} d={shade} />
        </g>
      ))}
    </g>
  );
}

const spruces = [
  [2520, 905, 235, 'a'], [2440, 930, 160, 'b'], [2610, 930, 345, 'b'], [2705, 915, 255, 'a'], [2800, 950, 390, 'b'],
  [2910, 930, 310, 'a'], [3020, 958, 400, 'b'], [3135, 940, 330, 'a'], [3260, 965, 410, 'b'], [3380, 945, 340, 'a'], [3500, 962, 400, 'b'],
  [905, 868, 205, 'a'], [835, 890, 285, 'b'], [968, 905, 150, 'b'], [752, 915, 350, 'a'], [668, 900, 240, 'b'], [590, 940, 390, 'b'],
  [480, 925, 300, 'a'], [385, 950, 380, 'b'], [270, 935, 320, 'a'], [150, 962, 400, 'b'], [40, 950, 340, 'a'],
] as const;
const clouds = [[2345, 300, 1.1], [2720, 430, 1.5], [2010, 512, 0.6], [3150, 280, 1.2], [3420, 480, 0.8], [395, 470, 1.1], [110, 330, 1.3], [2440, 556, 0.4]];
const random = seeded(9);
// Keep stars clear of the text column in the middle of the scene.
const stars = Array.from({ length: 60 }, (): Point => [Math.round(random() * 2300), Math.round(random() * 420 + 10)])
  .map(([x, y]): Point => [x < 850 ? x : x + 1270, y]);

export function Tower() {
  return (
    <>
      <path className={styles.wall} d="M4-9H62V0H4ZM-20-7H-3V0H-20Z" />
      <path className={styles.roof} d="M4-9H62V-7.4H4ZM-20-7H-3V-5.6H-20Z" />
      <path className={styles.window} d="M7-5.6h5v2.8h-5zM14-5.6h5v2.8h-5zM21-5.6h5v2.8h-5zM28-5.6h5v2.8h-5zM35-5.6h5v2.8h-5zM42-5.6h5v2.8h-5zM49-5.6h5v2.8h-5zM-18-4.2h6v2h-6zM-10-4.2h5v2h-5z" />
      <path className={styles.wall} d="M-3.4 0L-2.6-44H2.6L3.4 0ZM-3-44L-7.4-50.5H7.4L3-44ZM-3.6-59.6H3.6V-62H-3.6Z" />
      <path className={styles.wallShade} d="M.7 0L.5-44H2.6L3.4 0ZM.6-44V-50.5H7.4L3-44Z" />
      <path className={styles.cab} d="M-7.2-50.5L-8.6-57.5H8.6L7.2-50.5Z" />
      <path className={styles.mullion} d="M-3.4-50.5L-4-57.5M0-50.5V-57.5M3.4-50.5L4-57.5" />
      <path className={styles.roof} d="M-9.4-57.5H9.4L8.4-59.6H-8.4Z" />
      <path className={styles.mast} d="M0-62V-72M-2.4-66H2.4" />
      <circle className={styles.redLight} cy="-72.4" r="1" />
    </>
  );
}

export function Windsock() {
  return (
    <>
      <path className={styles.pole} d="M0 0V-92" />
      <path className={styles.orange} d="M1-92L24-88V-70L1-68ZM44-84.5L62-81V-73.2L44-71.7Z" />
      <path className={styles.sock} d="M24-88L44-84.5V-71.7L24-70ZM62-81L78-78V-74.5L62-73.2Z" />
    </>
  );
}

export function Airliner() {
  return (
    <>
      <path className={styles.metal} d="M-20 6L-150-9V-13L-20-7ZM20 6L150-9V-13L20-7Z" />
      <path className={styles.fuselage} d="M-18-3L-150-13L-151-14.5L-18-9ZM18-3L150-13L151-14.5L18-9Z" />
      <path className={styles.flap} d="M-24 7L-96-1.5V3L-24 14ZM24 7L96-1.5V3L24 14Z" />
      <path className={styles.orange} d="M-150-12L-155-27H-152.5L-147-12.5ZM150-12L155-27H152.5L147-12.5Z" />
      <path className={styles.gear} d="M-24 10L-27 38M24 10L27 38M0 14V30" />
      <path className={styles.dark} d="M-36 31h7v15h-7ZM-26.5 31h7v15h-7ZM29 31h7v15h-7ZM19.5 31h7v15h-7ZM-4.5 25h3.5v10h-3.5ZM1 25h3.5v10H1Z" />
      <path className={styles.engine} d="M-52 14h0M52 14h0" />
      <path className={styles.exhaust} d="M-52 14.5h0M52 14.5h0" />
      <circle className={styles.fuselage} r="21" />
      <path className={styles.metal} d="M-20.7 3.5A21 21 0 0 0 20.7 3.5Q0 13-20.7 3.5ZM-8-9L-56-19V-21.5L-6-15ZM8-9L56-19V-21.5L6-15Z" />
      <path className={styles.fuselage} d="M-7-12L-56-21L-56.5-22L-6-16ZM7-12L56-21L56.5-22L6-16Z" />
      <path className={styles.orange} d="M-3.6-16L-2-76H2L3.6-16Z" />
      <circle className={styles.dark} cy="-9" r="4.2" />
      <path className={`${styles.glow} ${styles.glowRed}`} strokeWidth="17" d="M-153-14h0" />
      <path className={`${styles.glow} ${styles.glowGreen}`} strokeWidth="17" d="M153-14h0" />
      <circle className={styles.redLight} cx="-153" cy="-14" r="3" />
      <circle className={styles.greenLight} cx="153" cy="-14" r="3" />
      <circle className={styles.whiteLight} cy="-1" r="2.4" />
    </>
  );
}

function Woods({ size, from, to, y }: { size: 'far' | 'mid'; from: number; to: number; y: number }) {
  const [d, width] = size === 'far' ? [FAR_WOODS, 400] : [MID_WOODS, 520];
  return (
    <g className={size === 'far' ? styles.farWoods : styles.midWoods}>
      {range(from, to - 1, width).map((x) => <path key={x} transform={`translate(${x} ${y})`} d={d} />)}
    </g>
  );
}

const HILLS = 'M0 620V584Q260 552 560 576T1120 562T1700 586T2280 560T2900 578T3600 560V620Z';

function SnowGradient() {
  return (
    <linearGradient id="snow" x1="0" y1="0" x2="0" y2="1">
      <stop className={styles.snowFar} />
      <stop offset=".4" className={styles.snowMid} />
      <stop offset="1" className={styles.snowNear} />
    </linearGradient>
  );
}

/* The same horizon, cropped low, for subpage titles */
export function Skyline({ children }: { children?: React.ReactNode }) {
  return (
    <svg className={styles.skyline} viewBox="0 0 3600 150" aria-hidden="true">
      <defs><SnowGradient /></defs>
      <path className={styles.hills} transform="translate(0 -512)" d={HILLS} />
      <Woods size="far" from={0} to={WIDTH} y={110} />
      <path fill="url(#snow)" d="M0 108H3600V150H0Z" />
      <Woods size="mid" from={0} to={1040} y={127} />
      <Woods size="mid" from={2560} to={WIDTH} y={127} />
      {children}
    </svg>
  );
}

export function FooterWoods() {
  return (
    <div className="footer-woods" aria-hidden="true">
      <svg viewBox="0 0 3640 64">
        {range(0, 3600, 520).map((x) => <path key={x} transform={`translate(${x} 64)`} d={MID_WOODS} />)}
      </svg>
    </div>
  );
}

export default function AirfieldScene() {
  const [towerX, towerY] = at(131, 1250);
  const [sockX, sockY] = at(-104, 800);
  return (
    <svg className={styles.scene} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
      <defs>
        <SnowGradient />
        <linearGradient id="tarmac" x1="0" y1="0" x2="0" y2="1">
          <stop className={styles.tarmacFar} />
          <stop offset="1" className={styles.tarmacNear} />
        </linearGradient>
        <Spruce id="spruce-a" tiers={7} seed={31} />
        <Spruce id="spruce-b" tiers={8} seed={97} />
        <g id="cloud">
          <path className={styles.cloud} d="M-150 0A26 26 0 0 1-128-44A44 44 0 0 1-58-78A58 58 0 0 1 44-92A46 46 0 0 1 112-48A27 27 0 0 1 150 0Z" />
          <path className={styles.cloudBase} d="M-150 0A20 20 0 0 1-120-22A60 60 0 0 1-40-26A80 80 0 0 1 60-26A48 48 0 0 1 126-20A18 18 0 0 1 150 0Z" />
        </g>
      </defs>

      <path className={styles.stars} strokeWidth="2" d={dots(stars.slice(0, 40))} />
      <path className={styles.stars} strokeWidth="3.2" d={dots(stars.slice(40))} />
      {clouds.map(([x, y, scale]) => (
        <use key={x} href="#cloud" transform={`translate(${x} ${y}) scale(${scale})`} />
      ))}
      <path className={styles.hills} d={HILLS} />
      <Woods size="far" from={0} to={WIDTH} y={622} />
      <path fill="url(#snow)" d={`M0 ${HORIZON}H${WIDTH}V${HEIGHT}H0Z`} />
      <Woods size="mid" from={0} to={1040} y={641} />
      <Woods size="mid" from={2420} to={WIDTH} y={641} />

      <path className={styles.taxiway} d={ground([HALF, 1205], [98, 1130], [320, 1130], [430, 1420], [98, 1420], [98, 1215], [HALF, 1275])} />
      <g transform={`translate(${towerX} ${towerY}) scale(2.1)`}><Tower /></g>

      <path className={styles.shoulder} d={strip(-HALF - 7, HALF + 7, NEAR - 50, FAR)} />
      <path fill="url(#tarmac)" d={strip(-HALF, HALF, NEAR, FAR)} />
      <path className={styles.paint} d={paint} />

      {edgeRows.map(({ size, d }) => <path key={size} className={`${styles.glow} ${styles.glowWarm}`} strokeWidth={size * 3.2} d={d} />)}
      <path className={`${styles.glow} ${styles.glowGreen}`} strokeWidth="20" d={threshold} />
      <path className={`${styles.glow} ${styles.glowWarm}`} strokeWidth="24" d={approach} />
      <path className={`${styles.glow} ${styles.glowWarm}`} strokeWidth="24" d={dots(papi.slice(0, 2))} />
      <path className={`${styles.glow} ${styles.glowRed}`} strokeWidth="24" d={dots(papi.slice(2))} />
      {edgeRows.map(({ size, d }) => <path key={size} className={styles.lamp} strokeWidth={size} d={d} />)}
      <path className={styles.greenLamp} strokeWidth="6.4" d={threshold} />
      <path className={styles.approachLamp} strokeWidth="7.6" d={approach} />
      <path className={styles.papiBox} d={papi.map(([x, y]) => `M${round(x - 5.5)} ${round(y - 5)}h11v10h-11Z`).join('')} />
      <path className={styles.whiteLamp} strokeWidth="7.2" d={dots(papi.slice(0, 2))} />
      <path className={styles.redLamp} strokeWidth="7.2" d={dots(papi.slice(2))} />

      <g className={styles.windsock} transform={`translate(${sockX} ${sockY})`}><Windsock /></g>
      <g transform={`translate(${CENTRE} ${HORIZON - 118})`}><Airliner /></g>
      {spruces.map(([x, y, height, kind]) => (
        <use key={x} href={`#spruce-${kind}`} transform={`translate(${x} ${y}) scale(${height / 100})`} />
      ))}
    </svg>
  );
}
