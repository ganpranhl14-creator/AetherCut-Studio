export type AspectRatio = '16:9' | '9:16' | '1:1' | '4:5';

export type WorkspaceTab = 'editor' | 'ai-generator' | 'motion-studio' | 'assets';

export type LeftDockTab = 'media' | 'motion' | 'text' | 'audio' | 'ai-director';

export type AssetCategory =
  | 'photo'
  | 'video'
  | 'music'
  | 'sfx'
  | 'font'
  | 'motion_graphic'
  | 'template'
  | 'transition'
  | 'logo'
  | 'rendered';

export type MotionEffectType =
  | '2d-motion'
  | '3d-motion'
  | 'kinetic-typography'
  | 'animated-infographics'
  | 'ui-animation'
  | 'liquid-glass'
  | 'glassmorphism'
  | 'isometric'
  | 'camera-zoom'
  | 'animated-ui-cards'
  | 'text-mask'
  | 'growing-chart'
  | 'shape-morphing'
  | 'particle-animation'
  | 'logo-animation'
  | '3d-typography'
  | 'smooth-transition'
  | 'parallax'
  | 'cinematic-animation'
  | 'dynamic-text';

export type TransitionType =
  | 'none'
  | 'cross-dissolve'
  | 'liquid-glass'
  | 'whip-pan'
  | 'zoom-morph'
  | 'cinematic-fade';

export type CameraMovement =
  | 'static'
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'ken-burns'
  | 'dolly-3d'
  | 'beat-pulse';

export interface MotionEffectInstance {
  id: string;
  type: MotionEffectType;
  label: string;
  enabled: boolean;
  intensity: number; // 0..100
  speed: number; // 0.2..3
  accentColor: string;
  secondaryColor?: string;
  blurAmount?: number;
  depth3d?: number;
  particleCount?: number;
  chartValues?: number[];
  cardTitle?: string;
  cardMetric?: string;
  beatReactive: boolean;
}

export interface TransformProps {
  x: number; // -100..100 (% offset from center)
  y: number; // -100..100 (% offset from center)
  scale: number; // 0.1..3.0
  rotation: number; // -180..180 deg
  opacity: number; // 0..100
  speed: number; // 0.25..4.0
}

export interface ColorGradeProps {
  brightness: number; // 50..150
  contrast: number; // 50..150
  saturation: number; // 0..200
  warmth: number; // -50..50
  vignette: number; // 0..100
  filmGrain: number; // 0..100
}

export type KeyframeProperty = keyof TransformProps;

export interface Keyframe {
  id: string;
  time: number; // local offset in seconds from clip start
  property: KeyframeProperty;
  value: number;
  easing: 'linear' | 'ease-in-out' | 'spring';
}

export interface TextOverlayConfig {
  text: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  accentColor: string;
  align: 'left' | 'center' | 'right';
  animationStyle: 'kinetic' | 'typewriter' | 'mask-reveal' | '3d-extrude' | 'subtitle-lyric';
  letterSpacing: number;
  backgroundGlass: boolean;
}

export interface ProceduralSceneConfig {
  theme: 'aurora' | 'architectural-grid' | 'liquid-prism' | 'cyber-horizon' | 'minimal-monolith';
  primaryColor: string;
  secondaryColor: string;
  caption?: string;
}

export interface MediaAsset {
  id: string;
  name: string;
  category: AssetCategory;
  url?: string;
  duration?: number;
  width?: number;
  height?: number;
  mimeType?: string;
  createdAt: string;
  tags: string[];
  description?: string;
  fontFamily?: string;
  effectPreset?: MotionEffectType;
  transitionPreset?: TransitionType;
  isBuiltin?: boolean;
}

export type TrackType = 'video' | 'motion' | 'text' | 'audio';

export interface TimelineTrack {
  id: string;
  name: string;
  type: TrackType;
  muted: boolean;
  hidden: boolean;
  locked: boolean;
}

export interface TimelineClip {
  id: string;
  trackId: string;
  assetId?: string;
  name: string;
  kind: 'photo' | 'video' | 'procedural' | 'motion' | 'text' | 'audio';
  startTime: number; // seconds on timeline
  duration: number; // seconds on timeline
  sourceOffset: number; // seconds trim start inside media
  srcUrl?: string;
  procedural?: ProceduralSceneConfig;
  transform: TransformProps;
  colorGrade: ColorGradeProps;
  cameraMovement: CameraMovement;
  transitionIn: TransitionType;
  transitionDuration: number;
  motionEffects: MotionEffectInstance[];
  keyframes: Keyframe[];
  textConfig?: TextOverlayConfig;
  volume?: number; // 0..100 for audio/video
  fadeIn?: number;
  fadeOut?: number;
  beatSyncStrength?: number; // 0..100
}

export interface SongSection {
  id: string;
  label: 'Intro' | 'Verse' | 'Chorus' | 'Bridge' | 'Outro';
  startTime: number;
  endTime: number;
  energy: number; // 0..1
  color: string;
}

export interface LyricLine {
  id: string;
  startTime: number;
  endTime: number;
  text: string;
  section?: SongSection['label'];
}

export interface BeatAnalysis {
  bpm: number;
  beats: number[]; // timestamps in seconds
  energyCurve: number[]; // normalized 0..1 bins (e.g. 10 bins/sec)
  sections: SongSection[];
  lyrics: LyricLine[];
  duration: number;
  sourceName: string;
}

export interface ExportSettings {
  resolution: '720p' | '1080p' | '2k' | '4k';
  format: 'mp4' | 'mov' | 'webm';
  fps: 24 | 30 | 60;
  bitrateMbps: 8 | 18 | 45;
  aspectRatio: AspectRatio;
  includeAudio: boolean;
}

export interface AiDirectorScenePlan {
  title: string;
  visualConcept: string;
  duration: number;
  cameraMovement: CameraMovement;
  transitionIn: TransitionType;
  motionEffect: MotionEffectType;
  overlayText: string;
  primaryColor: string;
  secondaryColor: string;
  suggestedAssetId?: string;
}
