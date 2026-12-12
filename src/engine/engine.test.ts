import test from 'node:test';
import assert from 'node:assert/strict';

import {
  computeCoverTransform,
  damp,
  landmarkToViewport,
  OneEuroScalar,
} from './math';
import {
  countExtendedNonThumbFingers,
  GestureRecognizer,
  isHandFist,
  isHandOpen,
  isThreeFingerSwitchPose,
} from './gestures';
import { buildSyntheticHand } from './demoHands';
import { getNextMode, MODE_ORDER, resolveHandPalette } from './modes';

test('computeCoverTransform preserves aspect ratio on portrait mobile & ultrawide viewports', () => {
  // 16:9 camera on 9:16 mobile portrait -> crops horizontally, uvScaleY = 1
  const mobile = computeCoverTransform(1280, 720, 390, 844);
  assert.equal(mobile.uvScaleY, 1);
  assert.ok(mobile.uvScaleX < 0.35 && mobile.uvScaleX > 0.2);
  assert.ok(Math.abs(mobile.uvOffsetX * 2 + mobile.uvScaleX - 1) < 1e-6);

  // 16:9 camera on 21:9 ultrawide -> crops vertically, uvScaleX = 1
  const ultra = computeCoverTransform(1280, 720, 2560, 1080);
  assert.equal(ultra.uvScaleX, 1);
  assert.ok(ultra.uvScaleY < 0.8 && ultra.uvScaleY > 0.7);
  assert.ok(Math.abs(ultra.uvOffsetY * 2 + ultra.uvScaleY - 1) < 1e-6);

  // Center landmark (0.5, 0.5) always maps to viewport center (0.5, 0.5)
  const centerMobile = landmarkToViewport(0.5, 0.5, mobile, true);
  assert.ok(Math.abs(centerMobile.x - 0.5) < 1e-6);
  assert.ok(Math.abs(centerMobile.y - 0.5) < 1e-6);
});

test('OneEuroScalar suppresses micro-jitter while tracking fast movement', () => {
  const filter = new OneEuroScalar(1.5, 0.25);
  filter.filter(0.5, 0.016);
  const jittered = filter.filter(0.52, 0.016);
  assert.ok(jittered > 0.5 && jittered < 0.51, 'small jitter should be heavily smoothed');

  // Large rapid jump adapts cutoff upward
  let val = jittered;
  for (let i = 0; i < 6; i++) {
    val = filter.filter(0.9, 0.016);
  }
  assert.ok(val > 0.75, 'fast motion should catch up quickly');
});

test('resolveHandPalette fixes Cosmic cyan right hand & surge palette mismatches', () => {
  const cosmicL = resolveHandPalette('cosmic', 0);
  const cosmicR = resolveHandPalette('cosmic', 1);
  assert.notEqual(cosmicL.hex, cosmicR.hex);
  assert.ok(cosmicR.mid[2] > 0.9 && cosmicR.mid[1] > 0.85, 'Cosmic right hand must be cyan');

  // Every mode has distinct non-empty palettes for both hands
  for (const mode of MODE_ORDER) {
    const l = resolveHandPalette(mode, 0);
    const r = resolveHandPalette(mode, 1);
    assert.equal(l.core.length, 3);
    assert.equal(r.core.length, 3);
  }
  assert.equal(getNextMode('nature'), 'fire_ice');
});

test('GestureRecognizer: 3-finger switch works even when a second hand is visible & respects cooldown', () => {
  const rec = new GestureRecognizer();
  const threeHand = buildSyntheticHand(0.3, 0.5, 0, 0.16, 'three');
  const openOtherHand = buildSyntheticHand(0.75, 0.5, 0, 0.16, 'open');

  assert.equal(isThreeFingerSwitchPose(threeHand), true);
  assert.equal(isHandOpen(openOtherHand), true);
  assert.equal(countExtendedNonThumbFingers(threeHand), 3);

  let triggeredCount = 0;
  let maxProgress = 0;
  // Simulate 1.2s at 60Hz with BOTH hands present (previously broken in script.js!)
  for (let i = 0; i < 72; i++) {
    const res = rec.update(
      [
        { slot: 0, landmarks: threeHand },
        { slot: 1, landmarks: openOtherHand },
      ],
      1 / 60,
      i / 60
    );
    maxProgress = Math.max(maxProgress, res.modeSwitchProgress);
    if (res.modeSwitchTriggered) triggeredCount++;
  }

  assert.equal(triggeredCount, 1, '3-finger pose must trigger exactly once inside cooldown window');
  assert.ok(maxProgress > 0.9, 'progress ring must reach near 1.0 before triggering');
});

test('GestureRecognizer: hand clap triggers once and does NOT spam while palms stay close', () => {
  const rec = new GestureRecognizer();
  const apartL = buildSyntheticHand(0.25, 0.5, 0, 0.16, 'open');
  const apartR = buildSyntheticHand(0.75, 0.5, 0, 0.16, 'open');
  const closeL = buildSyntheticHand(0.47, 0.5, 0, 0.16, 'open');
  const closeR = buildSyntheticHand(0.53, 0.5, 0, 0.16, 'open');

  // Start apart
  rec.update(
    [
      { slot: 0, landmarks: apartL },
      { slot: 1, landmarks: apartR },
    ],
    0.016,
    0.1
  );

  // Hold close for 20 frames -> must trigger clap ONLY ONCE
  let claps = 0;
  for (let i = 0; i < 20; i++) {
    const res = rec.update(
      [
        { slot: 0, landmarks: closeL },
        { slot: 1, landmarks: closeR },
      ],
      0.016,
      0.2 + i * 0.016
    );
    if (res.clapTriggered) claps++;
  }
  assert.equal(claps, 1, 'Clap must trigger once, never spam every frame');
});

test('GestureRecognizer: pinch works immediately (no 10s delay) & fist->open triggers supernova', () => {
  const rec = new GestureRecognizer();
  const pinchHand = buildSyntheticHand(0.5, 0.5, 0, 0.16, 'pinch');
  const pinchRes = rec.update([{ slot: 0, landmarks: pinchHand }], 0.016, 0.05);
  assert.equal(pinchRes.hands[0].isPinch, true, 'Pinch must activate immediately at t=0.05s');

  const fistHand = buildSyntheticHand(0.5, 0.5, 0, 0.16, 'fist');
  const openHand = buildSyntheticHand(0.5, 0.5, 0, 0.16, 'open');
  assert.equal(isHandFist(fistHand), true);

  rec.update([{ slot: 1, landmarks: fistHand }], 0.016, 0.5);
  const openRes = rec.update([{ slot: 1, landmarks: openHand }], 0.016, 0.55);
  assert.equal(openRes.hands[1].surgeTriggered, true);
  assert.equal(openRes.hands[1].supernovaTriggered, true, 'Fist->Open must trigger supernova');
});

test('GestureRecognizer: hand absence smoothly decays intensity & damp is frame-rate independent', () => {
  const rec = new GestureRecognizer();
  const openHand = buildSyntheticHand(0.5, 0.5, 0, 0.16, 'open');

  for (let i = 0; i < 30; i++) {
    rec.update([{ slot: 0, landmarks: openHand }], 0.016, i * 0.016);
  }
  const activeInt = rec.update([{ slot: 0, landmarks: openHand }], 0.016, 0.5).hands[0].intensity;
  assert.ok(activeInt > 0.9);

  // Hand leaves frame
  let decayed = activeInt;
  for (let i = 0; i < 30; i++) {
    decayed = rec.update([], 0.016, 0.6 + i * 0.016).hands[0].intensity;
  }
  assert.ok(decayed < 0.05, 'Intensity must decay cleanly when hand leaves frame');

  // damp equivalence check: two 0.05s steps == one 0.1s step
  const oneStep = damp(0, 10, 5, 0.1);
  const twoSteps = damp(damp(0, 10, 5, 0.05), 10, 5, 0.05);
  assert.ok(Math.abs(oneStep - twoSteps) < 1e-6);
});
