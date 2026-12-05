import type {
  BeatAnalysis,
  MotionEffectInstance,
  TimelineClip,
  TimelineTrack,
} from '../types/studio';
import { evaluateClipTransform } from './keyframes';
import { getActiveClipsAtTime } from './timelineMath';

export interface MediaElementCache {
  images: Map<string, HTMLImageElement>;
  videos: Map<string, HTMLVideoElement>;
}

export function getBeatImpulse(time: number, beats: number[]): number {
  if (!beats.length) return 0;
  let minDist = 10;
  for (const b of beats) {
    const diff = time - b;
    if (diff >= -0.04 && diff < 0.24) {
      minDist = Math.min(minDist, Math.abs(diff));
    }
  }
  if (minDist > 0.24) return 0;
  return Math.max(0, 1 - minDist / 0.24);
}

function drawProceduralScene(
  ctx: CanvasRenderingContext2D,
  clip: TimelineClip,
  w: number,
  h: number,
  localTime: number,
  beatImpulse: number
): void {
  const theme = clip.procedural?.theme ?? 'aurora';
  const c1 = clip.procedural?.primaryColor ?? '#0EA5E9';
  const c2 = clip.procedural?.secondaryColor ?? '#6366F1';

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#07090f');
  bg.addColorStop(0.5, '#0f172a');
  bg.addColorStop(1, '#05070c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  if (theme === 'aurora' || theme === 'liquid-prism') {
    for (let i = 0; i < 3; i++) {
      const phase = localTime * (0.6 + i * 0.2) + i * 2.1;
      const cx = w * (0.5 + Math.sin(phase) * 0.25);
      const cy = h * (0.45 + Math.cos(phase * 0.8) * 0.2);
      const radius = Math.max(w, h) * (0.36 + beatImpulse * 0.06);
      const rad = ctx.createRadialGradient(cx, cy, 10, cx, cy, radius);
      rad.addColorStop(0, i % 2 === 0 ? `${c1}66` : `${c2}55`);
      rad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);
    }
  }

  if (theme === 'architectural-grid' || theme === 'cyber-horizon') {
    ctx.strokeStyle = `${c1}38`;
    ctx.lineWidth = Math.max(1, w / 960);
    const horizon = h * 0.56;
    const cols = 14;
    for (let i = -cols; i <= cols; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + i * (w / 40), horizon);
      ctx.lineTo(w / 2 + i * (w / 7), h);
      ctx.stroke();
    }
    const offset = (localTime * 1.4) % 1;
    for (let r = 0; r < 10; r++) {
      const p = Math.pow((r + offset) / 10, 1.8);
      const y = horizon + p * (h - horizon);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }

  if (theme === 'minimal-monolith') {
    ctx.fillStyle = `${c1}24`;
    const boxW = w * 0.28;
    const boxH = h * 0.52;
    ctx.fillRect((w - boxW) / 2, (h - boxH) / 2, boxW, boxH);
    ctx.strokeStyle = `${c2}88`;
    ctx.lineWidth = Math.max(1.5, w / 640);
    ctx.strokeRect((w - boxW) / 2, (h - boxH) / 2, boxW, boxH);
  }
  ctx.restore();
}

function drawCoverMedia(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement,
  w: number,
  h: number
): void {
  const mw =
    media instanceof HTMLVideoElement ? media.videoWidth || w : media.naturalWidth || w;
  const mh =
    media instanceof HTMLVideoElement ? media.videoHeight || h : media.naturalHeight || h;
  if (!mw || !mh) return;

  const scale = Math.max(w / mw, h / mh);
  const drawW = mw * scale;
  const drawH = mh * scale;
  ctx.drawImage(media, (w - drawW) / 2, (h - drawH) / 2, drawW, drawH);
}

function drawMotionEffect(
  ctx: CanvasRenderingContext2D,
  fx: MotionEffectInstance,
  w: number,
  h: number,
  localTime: number,
  clipDuration: number,
  beatImpulse: number,
  clipTitle: string
): void {
  if (!fx.enabled) return;

  const alpha = Math.max(0.1, Math.min(1, fx.intensity / 100));
  const t = localTime * fx.speed;
  const beatBoost = fx.beatReactive ? beatImpulse : 0;
  const progress = Math.min(1, localTime / Math.max(0.2, clipDuration));
  const accent = fx.accentColor || '#38BDF8';
  const secondary = fx.secondaryColor || '#818CF8';

  ctx.save();
  ctx.globalAlpha = alpha;

  switch (fx.type) {
    case '2d-motion': {
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(2, w / 420);
      const r = Math.min(w, h) * (0.28 + beatBoost * 0.04);
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, r, t * 1.4, t * 1.4 + Math.PI * 1.25);
      ctx.stroke();

      ctx.strokeStyle = secondary;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, r * 1.18, -t * 1.1, -t * 1.1 + Math.PI * 0.85);
      ctx.stroke();
      break;
    }

    case '3d-motion': {
      const cx = w / 2;
      const cy = h / 2;
      const tilt = Math.sin(t * 1.2) * 0.45;
      const planes = 4;
      for (let i = 0; i < planes; i++) {
        const s = (0.22 + i * 0.09 + beatBoost * 0.03) * Math.min(w, h);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * 0.35 + i * 0.3);
        ctx.scale(1, Math.cos(tilt + i * 0.25));
        ctx.strokeStyle = i % 2 === 0 ? accent : secondary;
        ctx.lineWidth = Math.max(1.5, w / 640);
        ctx.strokeRect(-s, -s, s * 2, s * 2);
        ctx.restore();
      }
      break;
    }

    case 'liquid-glass': {
      const waveY = h * (0.2 + ((t * 0.15) % 1) * 0.6);
      const grad = ctx.createLinearGradient(0, waveY - h * 0.14, w, waveY + h * 0.14);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.45, `${accent}2e`);
      grad.addColorStop(0.5, 'rgba(255,255,255,0.28)');
      grad.addColorStop(0.55, `${secondary}22`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, waveY - h * 0.1);
      ctx.bezierCurveTo(
        w * 0.33,
        waveY - h * 0.2 + Math.sin(t * 2) * h * 0.06,
        w * 0.66,
        waveY + h * 0.12 + Math.cos(t * 2) * h * 0.06,
        w,
        waveY - h * 0.06
      );
      ctx.lineTo(w, waveY + h * 0.16);
      ctx.lineTo(0, waveY + h * 0.16);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'glassmorphism':
    case 'animated-ui-cards':
    case 'ui-animation': {
      const cardW = w * 0.28;
      const cardH = h * 0.18;
      const cardX = w * 0.06;
      const floatY = Math.sin(t * 1.8) * h * 0.012;
      const cardY = h * 0.1 + floatY;
      const r = Math.max(10, w * 0.014);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = Math.max(1.2, w / 720);
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, cardH, r);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.font = `600 ${Math.round(h * 0.028)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(fx.cardTitle || 'Scene Telemetry', cardX + cardW * 0.08, cardY + cardH * 0.38);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = `700 ${Math.round(h * 0.052)}px "JetBrains Mono", monospace`;
      const metric =
        fx.cardMetric || `${Math.round(72 + Math.sin(t * 2) * 18 + beatBoost * 10)}%`;
      ctx.fillText(metric, cardX + cardW * 0.08, cardY + cardH * 0.76);
      break;
    }

    case 'growing-chart':
    case 'animated-infographics': {
      const values = fx.chartValues?.length ? fx.chartValues : [32, 54, 48, 79, 92];
      const boxW = w * 0.3;
      const boxH = h * 0.26;
      const boxX = w * 0.64;
      const boxY = h * 0.62;
      const r = Math.max(10, w * 0.012);

      ctx.fillStyle = 'rgba(10, 14, 24, 0.68)';
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = Math.max(1, w / 800);
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, r);
      ctx.fill();
      ctx.stroke();

      const grow = Math.min(1, progress * 1.45);
      const barAreaW = boxW * 0.82;
      const barGap = barAreaW / values.length;
      const barW = barGap * 0.58;
      values.forEach((val, idx) => {
        const barH = (val / 100) * (boxH * 0.62) * grow * (1 + beatBoost * 0.08);
        const bx = boxX + boxW * 0.09 + idx * barGap;
        const by = boxY + boxH * 0.84 - barH;
        const barGrad = ctx.createLinearGradient(bx, by, bx, by + barH);
        barGrad.addColorStop(0, accent);
        barGrad.addColorStop(1, secondary);
        ctx.fillStyle = barGrad;
        ctx.beginPath();
        ctx.roundRect(bx, by, barW, barH, Math.max(3, barW * 0.18));
        ctx.fill();
      });
      break;
    }

    case 'isometric': {
      const cols = 4;
      const size = Math.min(w, h) * 0.055;
      const originX = w * 0.78;
      const originY = h * 0.26;
      for (let gx = 0; gx < cols; gx++) {
        for (let gy = 0; gy < cols; gy++) {
          const lift = Math.sin(t * 2.2 + gx * 0.8 + gy * 0.6) * size * 0.45;
          const px = originX + (gx - gy) * size * 0.85;
          const py = originY + (gx + gy) * size * 0.45 - lift;
          ctx.fillStyle = (gx + gy) % 2 === 0 ? `${accent}aa` : `${secondary}99`;
          ctx.beginPath();
          ctx.moveTo(px, py - size * 0.45);
          ctx.lineTo(px + size * 0.75, py);
          ctx.lineTo(px, py + size * 0.45);
          ctx.lineTo(px - size * 0.75, py);
          ctx.closePath();
          ctx.fill();
        }
      }
      break;
    }

    case 'shape-morphing': {
      const cx = w * 0.5;
      const cy = h * 0.5;
      const baseR = Math.min(w, h) * (0.18 + beatBoost * 0.04);
      const pts = 8;
      ctx.strokeStyle = accent;
      ctx.fillStyle = `${accent}26`;
      ctx.lineWidth = Math.max(2, w / 480);
      ctx.beginPath();
      for (let i = 0; i <= pts; i++) {
        const ang = (i / pts) * Math.PI * 2;
        const wobble = Math.sin(ang * 3 + t * 2.4) * baseR * 0.22;
        const r = baseR + wobble;
        const px = cx + Math.cos(ang) * r;
        const py = cy + Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'particle-animation': {
      const count = fx.particleCount ?? 28;
      for (let i = 0; i < count; i++) {
        const seed = i * 137.5;
        const px = ((Math.sin(seed) * 0.5 + 0.5 + t * 0.03 * ((i % 3) + 1)) % 1) * w;
        const py = ((Math.cos(seed * 1.7) * 0.5 + 0.5 - t * 0.04) % 1 + 1) % 1 * h;
        const rad = (2 + (i % 4) * 1.6) * (w / 1280) * (1 + beatBoost * 0.6);
        ctx.fillStyle = i % 3 === 0 ? accent : '#E0F2FE';
        ctx.globalAlpha = alpha * (0.35 + (i % 5) * 0.12);
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'kinetic-typography':
    case '3d-typography':
    case 'text-mask':
    case 'dynamic-text': {
      const words = (clipTitle || 'AETHER STUDIO').toUpperCase().split(/\s+/);
      const fontSize = Math.round(h * 0.085 * (1 + beatBoost * 0.06));
      ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const line = words.slice(0, 4).join(' ');
      if (fx.type === '3d-typography') {
        for (let d = 6; d >= 1; d--) {
          ctx.fillStyle = `${secondary}${Math.round(28 + d * 12).toString(16).padStart(2, '0')}`;
          ctx.fillText(line, w / 2 + d * (w / 480), h * 0.5 + d * (h / 320));
        }
      }
      ctx.fillStyle = fx.type === 'text-mask' ? accent : '#F8FAFC';
      ctx.fillText(line, w / 2, h * 0.5);
      break;
    }

    case 'logo-animation': {
      const s = Math.min(w, h) * 0.14 * (0.85 + Math.min(0.25, progress * 0.5) + beatBoost * 0.06);
      ctx.save();
      ctx.translate(w / 2, h * 0.24);
      ctx.rotate(Math.sin(t * 0.9) * 0.06);
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(2.5, w / 420);
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.9, s * 0.7);
      ctx.lineTo(-s * 0.9, s * 0.7);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'cinematic-animation': {
      const barH = h * 0.095;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.92)';
      ctx.fillRect(0, 0, w, barH);
      ctx.fillRect(0, h - barH, w, barH);

      // Subtle warm anamorphic flare
      const flare = ctx.createRadialGradient(w * 0.18, h * 0.18, 0, w * 0.18, h * 0.18, w * 0.35);
      flare.addColorStop(0, `${accent}33`);
      flare.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = flare;
      ctx.fillRect(0, 0, w, h);
      break;
    }

    case 'camera-zoom':
    case 'parallax':
    case 'smooth-transition':
    default: {
      ctx.strokeStyle = `${accent}44`;
      ctx.lineWidth = Math.max(1, w / 960);
      const inset = w * 0.04;
      ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
      break;
    }
  }

  ctx.restore();
}

function drawTextOverlay(
  ctx: CanvasRenderingContext2D,
  clip: TimelineClip,
  w: number,
  h: number,
  localTime: number,
  beatImpulse: number
): void {
  const cfg = clip.textConfig;
  if (!cfg || !cfg.text.trim()) return;

  const transform = evaluateClipTransform(clip, clip.startTime + localTime, beatImpulse);
  const scaleFactor = h / 720;
  const fontSize = Math.max(16, Math.round(cfg.fontSize * scaleFactor * transform.scale));

  ctx.save();
  ctx.globalAlpha = transform.opacity / 100;

  const cx = w / 2 + (transform.x / 100) * (w / 2);
  const cy = h / 2 + (transform.y / 100) * (h / 2);
  ctx.translate(cx, cy);
  ctx.rotate((transform.rotation * Math.PI) / 180);

  let displayText = cfg.text;
  if (cfg.animationStyle === 'typewriter') {
    const charCount = Math.max(
      1,
      Math.floor((localTime / Math.max(0.4, clip.duration * 0.65)) * cfg.text.length)
    );
    displayText = cfg.text.slice(0, charCount);
  }

  ctx.font = `700 ${fontSize}px "${cfg.fontFamily || 'Plus Jakarta Sans'}", sans-serif`;
  ctx.textAlign = cfg.align;
  ctx.textBaseline = 'middle';

  const metrics = ctx.measureText(displayText);
  const padX = fontSize * 0.75;
  const padY = fontSize * 0.42;
  const boxW = metrics.width + padX * 2;
  const boxH = fontSize + padY * 2;
  const boxX = cfg.align === 'center' ? -boxW / 2 : cfg.align === 'left' ? -padX : -boxW + padX;

  if (cfg.backgroundGlass) {
    ctx.fillStyle = 'rgba(9, 12, 20, 0.72)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = Math.max(1, scaleFactor * 1.2);
    ctx.beginPath();
    ctx.roundRect(boxX, -boxH / 2, boxW, boxH, Math.max(8, fontSize * 0.28));
    ctx.fill();
    ctx.stroke();
  }

  if (cfg.animationStyle === '3d-extrude') {
    ctx.fillStyle = cfg.accentColor;
    ctx.fillText(displayText, 3 * scaleFactor, 3 * scaleFactor);
  }

  ctx.fillStyle = cfg.color;
  ctx.fillText(displayText, 0, 0);
  ctx.restore();
}

export function renderCompositionFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  time: number,
  clips: TimelineClip[],
  tracks: TimelineTrack[],
  mediaCache: MediaElementCache,
  beatAnalysis: BeatAnalysis | null,
  showSafeGuides = false
): void {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#07090e';
  ctx.fillRect(0, 0, width, height);

  const beats = beatAnalysis?.beats ?? [];
  const beatImpulse = getBeatImpulse(time, beats);
  const activeClips = getActiveClipsAtTime(clips, tracks, time);

  // Separate visual, motion, and text layers for clean compositing order
  const visualClips = activeClips.filter(
    (c) => c.kind === 'photo' || c.kind === 'video' || c.kind === 'procedural'
  );
  const motionClips = activeClips.filter((c) => c.kind === 'motion');
  const textClips = activeClips.filter((c) => c.kind === 'text');

  for (const clip of visualClips) {
    const localTime = Math.max(0, time - clip.startTime);
    const transform = evaluateClipTransform(clip, time, beatImpulse);

    // Transition-in opacity / wipe factor
    let transProgress = 1;
    if (clip.transitionIn !== 'none' && clip.transitionDuration > 0 && localTime < clip.transitionDuration) {
      const raw = Math.max(0, Math.min(1, localTime / clip.transitionDuration));
      transProgress = clip.startTime === 0 && clip.transitionIn === 'cinematic-fade'
        ? 0.35 + raw * 0.65
        : raw;
    }

    ctx.save();
    const filterParts = [
      `brightness(${clip.colorGrade.brightness}%)`,
      `contrast(${clip.colorGrade.contrast}%)`,
      `saturate(${clip.colorGrade.saturation}%)`,
    ];
    if (clip.transitionIn === 'whip-pan' && transProgress < 1) {
      filterParts.push(`blur(${((1 - transProgress) * 8).toFixed(1)}px)`);
    }
    ctx.filter = filterParts.join(' ');
    ctx.globalAlpha = (transform.opacity / 100) * transProgress;

    const cx = width / 2 + (transform.x / 100) * (width / 2);
    const cy = height / 2 + (transform.y / 100) * (height / 2);
    ctx.translate(cx, cy);
    ctx.rotate((transform.rotation * Math.PI) / 180);

    const zoomTransitionScale =
      clip.transitionIn === 'zoom-morph' && transProgress < 1
        ? 1 + (1 - transProgress) * 0.25
        : 1;
    ctx.scale(transform.scale * zoomTransitionScale, transform.scale * zoomTransitionScale);
    ctx.translate(-width / 2, -height / 2);

    if (clip.kind === 'procedural') {
      drawProceduralScene(ctx, clip, width, height, localTime, beatImpulse);
    } else if (clip.kind === 'video' && clip.srcUrl) {
      const vid = mediaCache.videos.get(clip.srcUrl);
      if (vid && vid.readyState >= 2) {
        drawCoverMedia(ctx, vid, width, height);
      } else {
        drawProceduralScene(ctx, clip, width, height, localTime, beatImpulse);
      }
    } else if (clip.kind === 'photo' && clip.srcUrl) {
      const img = mediaCache.images.get(clip.srcUrl);
      if (img && img.complete && img.naturalWidth > 0) {
        drawCoverMedia(ctx, img, width, height);
      } else {
        drawProceduralScene(ctx, clip, width, height, localTime, beatImpulse);
      }
    }

    ctx.restore();

    // Color warmth & vignette overlay
    if (clip.colorGrade.warmth !== 0) {
      ctx.save();
      ctx.fillStyle =
        clip.colorGrade.warmth > 0
          ? `rgba(245, 158, 11, ${(clip.colorGrade.warmth / 50) * 0.14})`
          : `rgba(56, 189, 248, ${(Math.abs(clip.colorGrade.warmth) / 50) * 0.14})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    if (clip.colorGrade.vignette > 0) {
      const vig = ctx.createRadialGradient(
        width / 2,
        height / 2,
        Math.min(width, height) * 0.3,
        width / 2,
        height / 2,
        Math.max(width, height) * 0.72
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, `rgba(0,0,0,${(clip.colorGrade.vignette / 100) * 0.75})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    }

    // Liquid glass transition highlight
    if (clip.transitionIn === 'liquid-glass' && transProgress < 1) {
      ctx.save();
      const sweepX = width * transProgress;
      const lg = ctx.createLinearGradient(sweepX - width * 0.25, 0, sweepX + width * 0.25, height);
      lg.addColorStop(0, 'rgba(255,255,255,0)');
      lg.addColorStop(0.5, 'rgba(125, 211, 252, 0.35)');
      lg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    for (const fx of clip.motionEffects) {
      drawMotionEffect(ctx, fx, width, height, localTime, clip.duration, beatImpulse, clip.name);
    }
  }

  for (const mClip of motionClips) {
    const localTime = Math.max(0, time - mClip.startTime);
    for (const fx of mClip.motionEffects) {
      drawMotionEffect(
        ctx,
        fx,
        width,
        height,
        localTime,
        mClip.duration,
        beatImpulse,
        mClip.name
      );
    }
  }

  for (const tClip of textClips) {
    const localTime = Math.max(0, time - tClip.startTime);
    drawTextOverlay(ctx, tClip, width, height, localTime, beatImpulse);
  }

  // Render synced lyrics from BeatAnalysis if no explicit text clip overrides bottom area
  if (beatAnalysis && beatAnalysis.lyrics.length > 0) {
    const activeLyric = beatAnalysis.lyrics.find(
      (l) => time >= l.startTime && time <= l.endTime
    );
    if (activeLyric) {
      const hasExplicitLyricClip = textClips.some(
        (c) => c.textConfig?.animationStyle === 'subtitle-lyric'
      );
      if (!hasExplicitLyricClip) {
        ctx.save();
        const fontSize = Math.round(height * 0.042);
        ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tw = ctx.measureText(activeLyric.text).width + fontSize * 1.4;
        const th = fontSize * 1.85;
        ctx.fillStyle = 'rgba(9, 12, 20, 0.72)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
        ctx.lineWidth = Math.max(1, height / 720);
        ctx.beginPath();
        ctx.roundRect(width / 2 - tw / 2, height * 0.85 - th / 2, tw, th, th * 0.35);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F8FAFC';
        ctx.fillText(activeLyric.text, width / 2, height * 0.85);
        ctx.restore();
      }
    }
  }

  if (showSafeGuides) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1;
    ctx.strokeRect(width * 0.05, height * 0.05, width * 0.9, height * 0.9);
    ctx.strokeRect(width * 0.1, height * 0.1, width * 0.8, height * 0.8);
    ctx.restore();
  }
}
