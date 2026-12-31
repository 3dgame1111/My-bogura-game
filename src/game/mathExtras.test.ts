import test from 'node:test';
import assert from 'node:assert/strict';
import { solveTwoBoneIK, stepSpringDamper } from './kinematics';
import { poissonDiskSample } from './poisson';
import { chunkKey, getActiveChunkKeys, updateChunkVisibility, worldToChunk } from './chunks';

test('kinematics: 2-bone IK produces valid finite angles and handles reach clamping', () => {
  const res = solveTwoBoneIK(0.2, 0.72, 0.42, 0.4, 1);
  assert.equal(res.reachable, true);
  assert.ok(Number.isFinite(res.hipPitch));
  assert.ok(Number.isFinite(res.kneePitch));
  assert.ok(res.kneePitch >= 0); // Forward knee bend

  const over = solveTwoBoneIK(0, 5, 0.4, 0.4, 1);
  assert.equal(over.reachable, false);
  assert.ok(Number.isFinite(over.hipPitch));
});

test('kinematics: spring-damper converges smoothly toward target', () => {
  let value = 0;
  let velocity = 0;
  for (let i = 0; i < 60; i++) {
    const step = stepSpringDamper(value, velocity, 1, 24, 6, 0.05);
    value = step.value;
    velocity = step.velocity;
  }
  assert.ok(Math.abs(value - 1) < 0.05);
});

test('poisson: respects minimum spacing and filter predicate', () => {
  const pts = poissonDiskSample(-40, 40, -40, 40, 6, 80, 99, (x, z) => Math.hypot(x, z) > 8);
  assert.ok(pts.length > 10);
  for (let i = 0; i < pts.length; i++) {
    assert.ok(Math.hypot(pts[i].x, pts[i].z) > 8);
    for (let j = i + 1; j < pts.length; j++) {
      assert.ok(Math.hypot(pts[i].x - pts[j].x, pts[i].z - pts[j].z) >= 5.99);
    }
  }
});

test('chunks: tracks active neighborhood and updates visibility cleanly', () => {
  assert.deepEqual(worldToChunk(10, -10, 50), { cx: 0, cz: -1 });
  const active = getActiveChunkKeys(0, 0, 1, 50);
  assert.equal(active.size, 9);
  assert.ok(active.has(chunkKey(0, 0)));
  assert.ok(active.has(chunkKey(-1, 1)));

  const list = [
    { key: '0,0', cx: 0, cz: 0, visible: false, setVisible: () => {} },
    { key: '5,5', cx: 5, cz: 5, visible: true, setVisible: () => {} },
  ];
  const visible = updateChunkVisibility(list, 0, 0, 1, 50);
  assert.equal(visible, 1);
  assert.equal(list[0].visible, true);
  assert.equal(list[1].visible, false);
});
