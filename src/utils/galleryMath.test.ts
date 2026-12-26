import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CARD_W_FRAC,
  EXPERIMENT_COUNT,
  PITCH_FRAC,
  STRIP_SPAN,
  cardPt,
  cardTopAngle,
  computeGridRect,
  findCenterExperimentIndex,
  generateScrambleCode,
  getCardX,
  gridEaseAlpha,
  isPointInCard,
  nextCrossJumpTarget,
  scrollEaseAlpha,
  smoothstep,
  stepArrowTarget,
  wrapCoord,
} from './galleryMath';

test('wrapCoord wraps symmetrically into [-span/2, span/2)', () => {
  assert.equal(wrapCoord(0, 10), 0);
  assert.ok(Math.abs(wrapCoord(6, 10) - -4) < 1e-9);
  assert.ok(Math.abs(wrapCoord(-6, 10) - 4) < 1e-9);
  assert.ok(Math.abs(wrapCoord(STRIP_SPAN + 0.5, STRIP_SPAN) - 0.5) < 1e-9);
});

test('desktop smile band heights match spec proportions', () => {
  const vp = { width: 1440, height: 900, isMobile: false };
  const dummyGrid = computeGridRect(0, vp.width, vp.height);

  // Center card (uX = 0): top ~0.217H, bot ~0.659H -> height ~0.442H
  const centerTop = cardPt(0, 0.5, 1, 1, 0, dummyGrid, vp);
  const centerBot = cardPt(0, 0.5, 0, 1, 0, dummyGrid, vp);
  assert.ok(Math.abs(centerTop.y / vp.height - 0.217) < 0.002);
  assert.ok(Math.abs(centerBot.y / vp.height - 0.659) < 0.002);
  assert.ok(Math.abs((centerBot.y - centerTop.y) / vp.height - 0.442) < 0.002);

  // Outer card (uX = 0.4): top lifts slightly, bot steps up ~0.135H
  const outerTop = cardPt(0.4, 0.9, 1, 1, 0, dummyGrid, vp);
  const outerBot = cardPt(0.4, 0.5, 0, 1, 0, dummyGrid, vp);
  assert.ok(outerTop.y < centerTop.y);
  assert.ok(outerBot.y < centerBot.y);
  assert.ok(outerBot.y - outerTop.y < centerBot.y - centerTop.y);
});

test('mobile smile band uses mobile base constants and steeper distance falloff', () => {
  const vp = { width: 390, height: 844, isMobile: true };
  const dummyGrid = computeGridRect(0, vp.width, vp.height);

  const centerTop = cardPt(0, 0.5, 1, 1, 0, dummyGrid, vp);
  const centerBot = cardPt(0, 0.5, 0, 1, 0, dummyGrid, vp);
  assert.ok(Math.abs(centerTop.y / vp.height - 0.26) < 0.002);
  assert.ok(Math.abs(centerBot.y / vp.height - 0.6) < 0.002);

  // Far right corner should tilt upward (negative screen-Y angle)
  const rightAngle = cardTopAngle(0.28, 1, 0, dummyGrid, vp);
  assert.ok(rightAngle < 0);
});

test('findCenterExperimentIndex tracks scroll position modulo 10', () => {
  assert.equal(findCenterExperimentIndex(0), 0);
  assert.equal(findCenterExperimentIndex(PITCH_FRAC), 1);
  assert.equal(findCenterExperimentIndex(PITCH_FRAC * 9), 9);
  assert.equal(findCenterExperimentIndex(PITCH_FRAC * 10), 0);
  assert.equal(findCenterExperimentIndex(-PITCH_FRAC), EXPERIMENT_COUNT - 1);
});

test('computeGridRect lays out 5x2 grid centered inside viewport', () => {
  const vp = { width: 1440, height: 900, isMobile: false };
  const r0 = computeGridRect(0, vp.width, vp.height);
  const r4 = computeGridRect(4, vp.width, vp.height);
  const r5 = computeGridRect(5, vp.width, vp.height);
  assert.ok(Math.abs(r0.w - vp.width * 0.13) < 0.01);
  assert.ok(Math.abs(r0.w / r0.h - 0.68) < 0.001);
  assert.equal(r0.y, r4.y);
  assert.ok(r5.y > r0.y + r0.h);
  assert.ok(Math.abs(r0.x - (vp.width - (r4.x + r4.w))) < 0.5);
});

test('card morph to grid mode interpolates cleanly to grid rect', () => {
  const vp = { width: 1440, height: 900, isMobile: false };
  const rect = computeGridRect(2, vp.width, vp.height);
  const tl = cardPt(0.3, 0, 1, 1, 1, rect, vp);
  const br = cardPt(0.3, 1, 0, 1, 1, rect, vp);
  assert.ok(Math.abs(tl.x - rect.x) < 1e-6);
  assert.ok(Math.abs(tl.y - rect.y) < 1e-6);
  assert.ok(Math.abs(br.x - (rect.x + rect.w)) < 1e-6);
  assert.ok(Math.abs(br.y - (rect.y + rect.h)) < 1e-6);
});

test('isPointInCard hits center and misses outside', () => {
  const vp = { width: 1440, height: 900, isMobile: false };
  const rect = computeGridRect(0, vp.width, vp.height);
  const center = cardPt(0, 0.5, 0.5, 1, 0, rect, vp);
  assert.equal(isPointInCard(center.x, center.y, 0, 1, 0, rect, vp), true);
  assert.equal(
    isPointInCard(center.x + CARD_W_FRAC * vp.width, center.y, 0, 1, 0, rect, vp),
    false
  );
});

test('stepArrowTarget and nextCrossJumpTarget align to exact pitches', () => {
  const stepped = stepArrowTarget(PITCH_FRAC * 2.1, 1);
  assert.ok(Math.abs(stepped - PITCH_FRAC * 3) < 1e-9);

  const jumpMin = nextCrossJumpTarget(0, 0);
  const jumpMax = nextCrossJumpTarget(0, 0.99);
  assert.ok(Math.abs(jumpMin - PITCH_FRAC * 3) < 1e-9);
  assert.ok(Math.abs(jumpMax - PITCH_FRAC * 6) < 1e-9);
});

test('generateScrambleCode follows [A-Z0-9]{2,3} [A-Z0-9]{3,4} format', () => {
  for (let i = 0; i < 30; i++) {
    const code = generateScrambleCode();
    assert.match(code, /^[A-Z0-9]{2,3} [A-Z0-9]{3,4}$/);
  }
});

test('easing functions match expected frame-rate independent bounds', () => {
  assert.ok(Math.abs(scrollEaseAlpha(1 / 30) - 0.12) < 1e-9);
  assert.ok(Math.abs(gridEaseAlpha(1 / 60) - 0.12) < 1e-9);
  assert.equal(smoothstep(0.2, 0.4, 0.1), 0);
  assert.equal(smoothstep(0.2, 0.4, 0.5), 1);
  assert.ok(Math.abs(getCardX(0, 0)) < 1e-9);
});
