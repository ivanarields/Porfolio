export interface ExperimentItem {
  index: number;
  id: string;
  label: string;
  description: string;
  codeNumber: string;
  cardUrl: string;
  detailUrl: string;
  fallbackGradient: string;
}

export interface PaletteOption {
  id: 'BLACK' | 'RED' | 'GREEN' | 'YELLOW' | 'BLUE';
  label: 'BLACK' | 'RED' | 'GREEN' | 'YELLOW' | 'BLUE';
  rgb: readonly [number, number, number];
  cssHex: string;
}

const PNG_BASE =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261119_';

export const CROSS_VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261119_115952_fb332608-6f05-451c-9416-bbba87baffce.mp4';

function buildProxyUrl(id: string, width: number): string {
  const rawUrl = `${PNG_BASE}${id}.png`;
  return `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(rawUrl)}&w=${width}&q=85`;
}

const RAW_EXPERIMENTS: readonly [string, string, string, string][] = [
  [
    '115951_dfbb63e2-69b4-466d-9ad7-f4f7de9cd24c',
    'GLT PRFL',
    'A portrait torn apart by its own compression artifacts.',
    'linear-gradient(155deg, #0b1926 0%, #1c1028 52%, #0b0a10 100%)',
  ],
  [
    '115952_fa09b8fe-2f53-4d81-9284-5d78071532bd',
    'NBL BLB',
    'A liquid metaball that reshapes itself around a tiny nebula.',
    'linear-gradient(155deg, #2b1414 0%, #1d1033 55%, #0c0b14 100%)',
  ],
  [
    '115951_23ecfa34-c7f3-4075-8dcb-d8e0e502fcba',
    'DTH FRM',
    'Portraits rebuilt from ordered dither blocks.',
    'linear-gradient(155deg, #1d1d24 0%, #111116 55%, #08080c 100%)',
  ],
  [
    '115844_f4f7427a-8b16-4e63-aa5c-b27873498709',
    'PXL GLPH',
    'An 8-bit glyph engine that turns sound into a pixel sigil.',
    'linear-gradient(155deg, #102047 0%, #2a0d16 60%, #09090f 100%)',
  ],
  [
    '115845_9e7421de-5902-47f8-81a3-d02392c56fb0',
    'CHR KNOT',
    'An endless chrome knot, tied and re-tied in real time.',
    'linear-gradient(155deg, #232530 0%, #13131a 55%, #0a0a0f 100%)',
  ],
  [
    '115844_481db69e-e141-4bb7-869c-4d56cd1a609a',
    'TYP ARC',
    'Condensed type reprinted through a virtual xerox loop.',
    'linear-gradient(155deg, #1a1922 0%, #111018 55%, #0a090e 100%)',
  ],
  [
    '115845_d2d9b7b9-4f9b-417d-92f4-3cac1fc68881',
    'MSC CUBE',
    'A low-res voxel cube glowing in a field of tiles.',
    'linear-gradient(155deg, #171d2c 0%, #10101b 55%, #0b0a12 100%)',
  ],
  [
    '115844_68bb6bd9-4c0b-4fa9-b6ae-e521d48fabeb',
    'MLT SPHR',
    'A wireframe planet melting into a neon puddle.',
    'linear-gradient(155deg, #0d241b 0%, #111520 55%, #090b10 100%)',
  ],
  [
    '115844_e3917370-94ca-4fde-b231-938c6630c739',
    'HLO SILK',
    'Iridescent fabric folding under a wind you steer.',
    'linear-gradient(155deg, #1f222e 0%, #1c1928 55%, #0e0d14 100%)',
  ],
  [
    '115845_bc9dcc9e-09cd-4e45-9072-8d19420c45ac',
    'HEX 7F',
    'Hex numbers cut, glitched and halftoned.',
    'linear-gradient(155deg, #2b290e 0%, #151412 58%, #0a0a0d 100%)',
  ],
];

export const EXPERIMENTS: readonly ExperimentItem[] = RAW_EXPERIMENTS.map(
  ([id, label, description, fallbackGradient], index) => ({
    index,
    id,
    label,
    description,
    codeNumber: String(index + 1).padStart(2, '0'),
    cardUrl: buildProxyUrl(id, 800),
    detailUrl: buildProxyUrl(id, 1100),
    fallbackGradient,
  })
);

export const PALETTES: readonly PaletteOption[] = [
  { id: 'BLACK', label: 'BLACK', rgb: [0.055, 0.055, 0.065], cssHex: '#0e0e11' },
  { id: 'RED', label: 'RED', rgb: [0.085, 0.05, 0.06], cssHex: '#160d0f' },
  { id: 'GREEN', label: 'GREEN', rgb: [0.059, 0.055, 0.078], cssHex: '#0f0e14' },
  { id: 'YELLOW', label: 'YELLOW', rgb: [0.08, 0.075, 0.05], cssHex: '#14130d' },
  { id: 'BLUE', label: 'BLUE', rgb: [0.05, 0.06, 0.09], cssHex: '#0d0f17' },
];

export const DEFAULT_PALETTE = PALETTES[2]; // GREEN (.059, .055, .078)
