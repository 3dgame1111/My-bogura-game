import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampToWorld,
  getAreaNameBn,
  groundHeightAt,
  isInRiver,
  isOnBridge,
  isOnRoad,
  resolveCircleVsAabb,
  resolveCircleVsCircle,
  resolveVehicleVsVehicle,
  riverCenterXAt,
} from './worldMath';

test('worldMath: Karatoya River and bridges work accurately', () => {
  const rxBridge = riverCenterXAt(-15);
  assert.equal(isOnBridge(rxBridge, -15), true);
  assert.equal(isInRiver(rxBridge, -15), false);
  assert.ok(groundHeightAt(rxBridge, -15) > 1.0); // Elevated Fateh Ali bridge deck

  const rxMid = riverCenterXAt(-110);
  assert.equal(isOnBridge(rxMid, -110), false);
  assert.equal(isInRiver(rxMid, -110), true);
  assert.ok(groundHeightAt(rxMid, -110) < 0); // Riverbed dip
});

test('worldMath: roads and landmarks match satellite Bogura geography', () => {
  assert.equal(isOnRoad(0, 0), true);
  assert.equal(getAreaNameBn(0, 0), 'সাতমাথা (বীর শ্রেষ্ঠ চত্বর)');
  assert.equal(getAreaNameBn(0, -368), 'মহাস্থানগড় দুর্গ');
  assert.equal(getAreaNameBn(-296, -165), 'আপনার বাগান ও খামার (শিবগঞ্জ)');
  assert.equal(getAreaNameBn(-205, 45), 'চারমাথা কেন্দ্রীয় বাস টার্মিনাল');
  assert.equal(getAreaNameBn(46, 245), 'শহীদ চান্দু স্টেডিয়াম');
});

test('worldMath: collisions separate overlapping circles, AABBs, and vehicles', () => {
  const aabbHit = resolveCircleVsAabb(0.5, 0, 1, { minX: -2, maxX: 0, minZ: -2, maxZ: 2 });
  assert.equal(aabbHit.hit, true);
  assert.ok(aabbHit.x >= 1);

  const circleHit = resolveCircleVsCircle(1, 0, 1, { x: 0, z: 0, r: 1 });
  assert.equal(circleHit.hit, true);
  assert.ok(circleHit.x >= 1.99);

  const vHit = resolveVehicleVsVehicle(
    { x: 0, z: 0, yaw: 0, width: 2.5, length: 9.8 },
    { x: 1.0, z: 0.5, yaw: 0, width: 2.5, length: 7.5 },
    false,
  );
  assert.equal(vHit.hit, true);
  assert.ok(Math.hypot(vHit.ax - vHit.bx, vHit.az - vHit.bz) > Math.hypot(-1.0, -0.5));

  const clamped = clampToWorld(999, -999, 10);
  assert.equal(clamped.x, 430);
  assert.equal(clamped.z, -430);
});
