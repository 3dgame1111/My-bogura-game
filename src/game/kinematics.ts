/**
 * Analytical 2-bone Inverse Kinematics solver (for grounded leg foot-placement
 * and arm target reach during chopping / farming interactions).
 */
export interface TwoBoneIKResult {
  hipPitch: number;
  kneePitch: number;
  reachable: boolean;
}

/**
 * Solves a planar 2-bone limb in the Y-Z plane (sagittal plane).
 * - targetForward: +Z forward offset relative to hip/shoulder joint
 * - targetDown: positive distance downward from joint to target
 * - upperLen / lowerLen: segment lengths (> 0)
 * - bendDir: +1 for knee bending forward, -1 for elbow bending backward
 */
export function solveTwoBoneIK(
  targetForward: number,
  targetDown: number,
  upperLen: number,
  lowerLen: number,
  bendDir = 1,
): TwoBoneIKResult {
  const minDist = Math.max(0.02, Math.abs(upperLen - lowerLen) + 0.01);
  const maxDist = upperLen + lowerLen - 0.005;
  const rawDist = Math.hypot(targetForward, targetDown);
  const d = Math.max(minDist, Math.min(maxDist, rawDist));

  const baseAngle = Math.atan2(targetForward, Math.max(0.0001, targetDown));

  // Law of cosines for hip offset angle & knee interior angle
  const cosHip = Math.max(-1, Math.min(1, (upperLen * upperLen + d * d - lowerLen * lowerLen) / (2 * upperLen * d)));
  const cosKnee = Math.max(-1, Math.min(1, (upperLen * upperLen + lowerLen * lowerLen - d * d) / (2 * upperLen * lowerLen)));

  const hipOffset = Math.acos(cosHip);
  const kneeInterior = Math.acos(cosKnee);

  // Convert to Three.js rotation.x (negative rotates forward around +X)
  const hipPitch = -(baseAngle + bendDir * hipOffset);
  const kneePitch = bendDir * (Math.PI - kneeInterior);

  return {
    hipPitch,
    kneePitch,
    reachable: rawDist <= maxDist && rawDist >= minDist,
  };
}

/**
 * Spring-damper helper for vehicle body pitch/roll suspension feel.
 */
export function stepSpringDamper(
  value: number,
  velocity: number,
  target: number,
  stiffness: number,
  damping: number,
  dt: number,
): { value: number; velocity: number } {
  const force = (target - value) * stiffness;
  const nextVel = (velocity + force * dt) * Math.max(0, 1 - damping * dt);
  return {
    value: value + nextVel * dt,
    velocity: nextVel,
  };
}
