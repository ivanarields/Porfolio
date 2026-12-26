export const EXPERIMENT_COUNT = 10;
export const STRIP_COPIES = 3;
export const TOTAL_STRIP_CARDS = EXPERIMENT_COUNT * STRIP_COPIES;

export const CARD_W_FRAC = 0.174;
export const GAP_FRAC = 0.0046;
export const PITCH_FRAC = 0.1786;
export const STRIP_SPAN = TOTAL_STRIP_CARDS * PITCH_FRAC;
export const MOBILE_CARD_SCALE = 1.6;

export const GRID_COLS = 5;
export const GRID_ROWS = 2;
export const GRID_CARD_W_FRAC = 0.13;
export const GRID_CARD_ASPECT = 0.68; // width / height

export const VISIBLE_RANGE_X = 0.62;
export const MOBILE_BREAKPOINT = 760;

export const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export function getCardWFrac(isMobile = false): number {
  return isMobile ? CARD_W_FRAC * MOBILE_CARD_SCALE : CARD_W_FRAC;
}

export function getPitchFrac(isMobile = false): number {
  return isMobile ? PITCH_FRAC * MOBILE_CARD_SCALE : PITCH_FRAC;
}

export function getStripSpan(isMobile = false): number {
  return TOTAL_STRIP_CARDS * getPitchFrac(isMobile);
}

export interface ViewportMetrics {
  width: number;
  height: number;
  isMobile: boolean;
}

export interface GridRect {
  x: number; // left in CSS px
  y: number; // top in CSS px
  w: number; // width in CSS px
  h: number; // height in CSS px
}

export interface Point2D {
  x: number;
  y: number;
}

export function clamp(val: number, min: number, max: number): number {
  return val < min ? min : val > max ? max : val;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Wraps a value symmetrically into [-span/2, span/2).
 */
export function wrapCoord(value: number, span: number): number {
  const half = span * 0.5;
  let r = (value + half) % span;
  if (r < 0) r += span;
  return r - half;
}

/**
 * Computes the horizontal center of strip slot `slotIndex` (0..29) in viewport widths relative to center.
 */
export function getCardX(slotIndex: number, scrollPos: number, isMobile = false): number {
  const pitch = getPitchFrac(isMobile);
  const span = getStripSpan(isMobile);
  return wrapCoord(slotIndex * pitch - scrollPos, span);
}

/**
 * Computes a card's pixel-space position in the centered grid layout (5x2 desktop, 2x5 mobile).
 */
export function computeGridRect(
  experimentIndex: number,
  width: number,
  height: number
): GridRect {
  const isMobile = width < MOBILE_BREAKPOINT;
  const cols = isMobile ? 2 : GRID_COLS;
  const rows = isMobile ? 5 : GRID_ROWS;
  const col = experimentIndex % cols;
  const row = Math.floor(experimentIndex / cols);

  if (isMobile) {
    const gapX = Math.max(10, width * 0.04);
    const gapY = Math.max(10, height * 0.018);
    const availH = height * 0.74;
    const h = (availH - (rows - 1) * gapY) / rows;
    const w = Math.min(width * 0.38, h * GRID_CARD_ASPECT);
    const actualH = w / GRID_CARD_ASPECT;
    const totalW = cols * w + (cols - 1) * gapX;
    const totalH = rows * actualH + (rows - 1) * gapY;
    return {
      x: (width - totalW) * 0.5 + col * (w + gapX),
      y: (height - totalH) * 0.5 + row * (actualH + gapY),
      w,
      h: actualH,
    };
  }

  const w = width * GRID_CARD_W_FRAC;
  const h = w / GRID_CARD_ASPECT;
  const gapX = Math.max(8, width * 0.018);
  const gapY = Math.max(12, Math.min(height * 0.045, w * 0.24));
  const totalW = GRID_COLS * w + (GRID_COLS - 1) * gapX;
  const totalH = GRID_ROWS * h + (GRID_ROWS - 1) * gapY;
  const startX = (width - totalW) * 0.5;
  const startY = (height - totalH) * 0.5;

  return {
    x: startX + col * (w + gapX),
    y: startY + row * (h + gapY),
    w,
    h,
  };
}

/**
 * CPU mirror of the vertex shader math.
 * Returns CSS pixel coordinates (origin top-left, Y downward) for UV (u, v) where u=0..1 left-to-right and v=0..1 bottom-to-top.
 */
export function cardPt(
  uX: number,
  u: number,
  v: number,
  uS: number,
  uGrid: number,
  gridRect: GridRect,
  viewport: ViewportMetrics
): Point2D {
  const { width: W, height: H, isMobile } = viewport;
  const cardW = getCardWFrac(isMobile);
  const topBase = isMobile ? 0.26 : 0.217;
  const botBase = isMobile ? 0.6 : 0.659;
  const distMul = isMobile ? 1.0 : 1.0;

  // Strip geometry
  const localX = (u - 0.5) * cardW;
  const localXScaled = localX * uS;
  const dxnUnscaled = uX + localX;
  const dxnScaled = uX + localXScaled;

  const stripTopY =
    H * (topBase - 0.03 * smoothstep(0.3, 0.45, Math.abs(dxnUnscaled) * distMul));
  const stripBotY =
    H * (botBase - 0.135 * smoothstep(0.12, 0.39, Math.abs(uX) * distMul));

  const stripMidY = 0.5 * (stripTopY + stripBotY);
  const stripHalfH = 0.5 * (stripBotY - stripTopY);
  // v = 1 -> top edge, v = 0 -> bottom edge
  const stripY = stripMidY + (0.5 - v) * 2 * stripHalfH * uS;
  const stripX = (dxnScaled + 0.5) * W;

  // Grid geometry
  const gridCx = gridRect.x + gridRect.w * 0.5;
  const gridCy = gridRect.y + gridRect.h * 0.5;
  const gridX = gridCx + (u - 0.5) * gridRect.w * uS;
  const gridY = gridCy + (0.5 - v) * gridRect.h * uS;

  return {
    x: stripX + (gridX - stripX) * uGrid,
    y: stripY + (gridY - stripY) * uGrid,
  };
}

/**
 * Angle (radians) of a card's top edge from left (u=0,v=1) to right (u=1,v=1).
 */
export function cardTopAngle(
  uX: number,
  uS: number,
  uGrid: number,
  gridRect: GridRect,
  viewport: ViewportMetrics
): number {
  const p0 = cardPt(uX, 0, 1, uS, uGrid, gridRect, viewport);
  const p1 = cardPt(uX, 1, 1, uS, uGrid, gridRect, viewport);
  return Math.atan2(p1.y - p0.y, p1.x - p0.x);
}

/**
 * Returns the strip slot index (0..29) closest to screen center (x = 0).
 */
export function findCenterSlot(scrollPos: number, isMobile = false): number {
  let bestSlot = 0;
  let bestDist = Infinity;
  for (let i = 0; i < TOTAL_STRIP_CARDS; i++) {
    const d = Math.abs(getCardX(i, scrollPos, isMobile));
    if (d < bestDist) {
      bestDist = d;
      bestSlot = i;
    }
  }
  return bestSlot;
}

/**
 * Maps any slot index (0..29) to its experiment index (0..9).
 */
export function slotToExperimentIndex(slotIndex: number): number {
  return ((slotIndex % EXPERIMENT_COUNT) + EXPERIMENT_COUNT) % EXPERIMENT_COUNT;
}

/**
 * Returns the experiment index (0..9) closest to the center of the strip.
 */
export function findCenterExperimentIndex(scrollPos: number, isMobile = false): number {
  return slotToExperimentIndex(findCenterSlot(scrollPos, isMobile));
}

/**
 * Scroll easing factor matching: 1 - (1 - 0.12)^(dt * 30).
 */
export function scrollEaseAlpha(dtSeconds: number): number {
  const clampedDt = clamp(dtSeconds, 0, 0.1);
  return 1 - Math.pow(1 - 0.12, clampedDt * 30);
}

/**
 * Grid morph easing factor matching: 1 - 0.88^(dt * 60).
 */
export function gridEaseAlpha(dtSeconds: number): number {
  const clampedDt = clamp(dtSeconds, 0, 0.1);
  return 1 - Math.pow(0.88, clampedDt * 60);
}

/**
 * Generates a target position shifted by ±1 pitch and rounded to the nearest card center.
 */
export function stepArrowTarget(
  currentTarget: number,
  dir: -1 | 1,
  isMobile = false
): number {
  const pitch = getPitchFrac(isMobile);
  const slot = Math.round(currentTarget / pitch) + dir;
  return slot * pitch;
}

/**
 * Generates a random jump target 3..6 cards ahead of the current target.
 */
export function nextCrossJumpTarget(
  currentTarget: number,
  randomValue = Math.random(),
  isMobile = false
): number {
  const pitch = getPitchFrac(isMobile);
  const step = 3 + Math.floor(clamp(randomValue, 0, 0.9999) * 4);
  return (Math.round(currentTarget / pitch) + step) * pitch;
}

/**
 * Generates a random scramble code: 2-3 chars, space, 3-4 chars from A-Z and 0-9.
 */
export function generateScrambleCode(randomFn: () => number = Math.random): string {
  const lenA = 2 + (randomFn() < 0.5 ? 0 : 1);
  const lenB = 3 + (randomFn() < 0.5 ? 0 : 1);
  let out = '';
  for (let i = 0; i < lenA; i++) {
    out += SCRAMBLE_CHARS[Math.floor(randomFn() * SCRAMBLE_CHARS.length)];
  }
  out += ' ';
  for (let i = 0; i < lenB; i++) {
    out += SCRAMBLE_CHARS[Math.floor(randomFn() * SCRAMBLE_CHARS.length)];
  }
  return out;
}

/**
 * Deterministic 2D hash matching GLSL block reveal randomness.
 */
export function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Hit-tests a CSS pixel coordinate (px, py) against a card quad defined by its 4 corners.
 */
export function isPointInCard(
  px: number,
  py: number,
  uX: number,
  uS: number,
  uGrid: number,
  gridRect: GridRect,
  viewport: ViewportMetrics
): boolean {
  const tl = cardPt(uX, 0, 1, uS, uGrid, gridRect, viewport);
  const br = cardPt(uX, 1, 0, uS, uGrid, gridRect, viewport);
  const tr = cardPt(uX, 1, 1, uS, uGrid, gridRect, viewport);
  const bl = cardPt(uX, 0, 0, uS, uGrid, gridRect, viewport);

  const minX = Math.min(tl.x, bl.x);
  const maxX = Math.max(tr.x, br.x);
  if (px < minX || px > maxX) return false;

  const t = clamp((px - minX) / Math.max(1e-5, maxX - minX), 0, 1);
  const topAtX = tl.y + (tr.y - tl.y) * t;
  const botAtX = bl.y + (br.y - bl.y) * t;
  return py >= topAtX && py <= botAtX;
}
