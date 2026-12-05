import type {
  CameraMovement,
  Keyframe,
  KeyframeProperty,
  TimelineClip,
  TransformProps,
} from '../types/studio';

function applyEasing(
  t: number,
  easing: Keyframe['easing']
): number {
  const clamped = Math.max(0, Math.min(1, t));
  if (easing === 'linear') return clamped;
  if (easing === 'ease-in-out') {
    return clamped < 0.5
      ? 2 * clamped * clamped
      : 1 - Math.pow(-2 * clamped + 2, 2) / 2;
  }
  // Overshoot spring settle curve
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(clamped - 1, 3) + c1 * Math.pow(clamped - 1, 2);
}

export function interpolateProperty(
  keyframes: Keyframe[],
  property: KeyframeProperty,
  baseValue: number,
  localTime: number
): number {
  const propKeys = keyframes
    .filter((k) => k.property === property)
    .sort((a, b) => a.time - b.time);

  if (propKeys.length === 0) return baseValue;
  if (localTime <= propKeys[0].time) return propKeys[0].value;
  if (localTime >= propKeys[propKeys.length - 1].time) {
    return propKeys[propKeys.length - 1].value;
  }

  for (let i = 0; i < propKeys.length - 1; i++) {
    const k1 = propKeys[i];
    const k2 = propKeys[i + 1];
    if (localTime >= k1.time && localTime <= k2.time) {
      const span = Math.max(0.0001, k2.time - k1.time);
      const rawT = (localTime - k1.time) / span;
      const easedT = applyEasing(rawT, k2.easing);
      return k1.value + (k2.value - k1.value) * easedT;
    }
  }
  return baseValue;
}

export function computeCameraOffset(
  movement: CameraMovement,
  progress: number,
  beatImpulse: number
): { xOffset: number; yOffset: number; scaleMult: number; rotOffset: number } {
  const p = Math.max(0, Math.min(1, progress));
  const ease = p * (2 - p);

  switch (movement) {
    case 'zoom-in':
      return { xOffset: 0, yOffset: 0, scaleMult: 1 + 0.16 * ease, rotOffset: 0 };
    case 'zoom-out':
      return { xOffset: 0, yOffset: 0, scaleMult: 1.18 - 0.18 * ease, rotOffset: 0 };
    case 'pan-left':
      return { xOffset: 4 - 8 * ease, yOffset: 0, scaleMult: 1.08, rotOffset: 0 };
    case 'pan-right':
      return { xOffset: -4 + 8 * ease, yOffset: 0, scaleMult: 1.08, rotOffset: 0 };
    case 'ken-burns':
      return {
        xOffset: -3 + 6 * ease,
        yOffset: 2 - 4 * ease,
        scaleMult: 1.02 + 0.14 * ease,
        rotOffset: -0.6 + 1.2 * ease,
      };
    case 'dolly-3d':
      return {
        xOffset: Math.sin(p * Math.PI) * 2.5,
        yOffset: Math.cos(p * Math.PI) * 1.5,
        scaleMult: 1.04 + 0.12 * Math.sin(p * Math.PI * 0.5),
        rotOffset: Math.sin(p * Math.PI * 2) * 1.2,
      };
    case 'beat-pulse':
      return {
        xOffset: 0,
        yOffset: 0,
        scaleMult: 1.02 + beatImpulse * 0.09,
        rotOffset: beatImpulse * 0.5,
      };
    case 'static':
    default:
      return { xOffset: 0, yOffset: 0, scaleMult: 1, rotOffset: 0 };
  }
}

export function evaluateClipTransform(
  clip: TimelineClip,
  globalTime: number,
  beatImpulse = 0
): TransformProps {
  const localTime = Math.max(0, globalTime - clip.startTime);
  const progress = Math.min(1, localTime / Math.max(0.1, clip.duration));

  const x = interpolateProperty(clip.keyframes, 'x', clip.transform.x, localTime);
  const y = interpolateProperty(clip.keyframes, 'y', clip.transform.y, localTime);
  const scale = interpolateProperty(
    clip.keyframes,
    'scale',
    clip.transform.scale,
    localTime
  );
  const rotation = interpolateProperty(
    clip.keyframes,
    'rotation',
    clip.transform.rotation,
    localTime
  );
  const opacity = interpolateProperty(
    clip.keyframes,
    'opacity',
    clip.transform.opacity,
    localTime
  );
  const speed = interpolateProperty(
    clip.keyframes,
    'speed',
    clip.transform.speed,
    localTime
  );

  const cam = computeCameraOffset(clip.cameraMovement, progress, beatImpulse);
  const beatBoost =
    clip.beatSyncStrength && clip.beatSyncStrength > 0
      ? (clip.beatSyncStrength / 100) * beatImpulse * 0.06
      : 0;

  return {
    x: x + cam.xOffset,
    y: y + cam.yOffset,
    scale: Number((scale * (cam.scaleMult + beatBoost)).toFixed(4)),
    rotation: Number((rotation + cam.rotOffset).toFixed(3)),
    opacity: Math.max(0, Math.min(100, opacity)),
    speed,
  };
}
