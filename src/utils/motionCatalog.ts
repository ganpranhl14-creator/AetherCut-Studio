import type { MotionEffectType } from '../types/studio';

export interface MotionCatalogItem {
  type: MotionEffectType;
  label: string;
  category: '2D & Typography' | '3D & Camera' | 'Glass & UI' | 'Data & Particles';
  description: string;
  defaultAccent: string;
}

export const MOTION_GRAPHICS_CATALOG: MotionCatalogItem[] = [
  {
    type: '2d-motion',
    label: '2D Motion Graphics',
    category: '2D & Typography',
    description: 'Clean geometric arcs, sweeping vector lines, and orbital accents.',
    defaultAccent: '#38bdf8',
  },
  {
    type: '3d-motion',
    label: '3D Motion Graphics',
    category: '3D & Camera',
    description: 'Perspective-projected rotating wireframe planes and spatial rings.',
    defaultAccent: '#60a5fa',
  },
  {
    type: 'kinetic-typography',
    label: 'Kinetic Typography',
    category: '2D & Typography',
    description: 'Word-by-word rhythmically staggered display typography.',
    defaultAccent: '#f8fafc',
  },
  {
    type: 'animated-infographics',
    label: 'Animated Infographics',
    category: 'Data & Particles',
    description: 'Live animated KPI dials, progress arcs, and metric counters.',
    defaultAccent: '#34d399',
  },
  {
    type: 'ui-animation',
    label: 'UI Animation',
    category: 'Glass & UI',
    description: 'Animated interface chrome, interactive toggles, and cursor sweeps.',
    defaultAccent: '#38bdf8',
  },
  {
    type: 'liquid-glass',
    label: 'Liquid Glass Effect',
    category: 'Glass & UI',
    description: 'Refractive specular wave sheen and fluid glass distortion.',
    defaultAccent: '#7dd3fc',
  },
  {
    type: 'glassmorphism',
    label: 'Glassmorphism',
    category: 'Glass & UI',
    description: 'Frosted translucent floating cards with subtle rim highlights.',
    defaultAccent: '#cbd5e1',
  },
  {
    type: 'isometric',
    label: 'Isometric Animation',
    category: '3D & Camera',
    description: 'Elevated isometric cubic grid blocks oscillating in depth.',
    defaultAccent: '#818cf8',
  },
  {
    type: 'camera-zoom',
    label: 'Camera Zoom & Movement',
    category: '3D & Camera',
    description: 'Smooth optical zoom ramps and beat-reactive focal pushes.',
    defaultAccent: '#38bdf8',
  },
  {
    type: 'animated-ui-cards',
    label: 'Animated UI Cards',
    category: 'Glass & UI',
    description: 'Layered glassmorphic HUD cards with live numeric callouts.',
    defaultAccent: '#38bdf8',
  },
  {
    type: 'text-mask',
    label: 'Text Mask Animation',
    category: '2D & Typography',
    description: 'Bold knockout headline masking dynamic gradient & footage motion.',
    defaultAccent: '#f8fafc',
  },
  {
    type: 'growing-chart',
    label: 'Growing Chart Animation',
    category: 'Data & Particles',
    description: 'Smooth ease-out bar and trendline growth synchronized to clip time.',
    defaultAccent: '#22d3ee',
  },
  {
    type: 'shape-morphing',
    label: 'Shape Morphing',
    category: '2D & Typography',
    description: 'Fluid bezier morphing between organic curves and crisp polygons.',
    defaultAccent: '#a78bfa',
  },
  {
    type: 'particle-animation',
    label: 'Particle Animation',
    category: 'Data & Particles',
    description: 'Depth-layered luminous bokeh and drifting atmospheric dust.',
    defaultAccent: '#bae6fd',
  },
  {
    type: 'logo-animation',
    label: 'Logo Animation',
    category: '3D & Camera',
    description: 'Specular light sweep, radial lockup reveal, and settle bounce.',
    defaultAccent: '#f8fafc',
  },
  {
    type: '3d-typography',
    label: '3D Typography',
    category: '2D & Typography',
    description: 'Multi-layered extruded 3D perspective text with directional shading.',
    defaultAccent: '#38bdf8',
  },
  {
    type: 'smooth-transition',
    label: 'Smooth Transition',
    category: '3D & Camera',
    description: 'Silky directional motion blur and optical cross-fade blending.',
    defaultAccent: '#94a3b8',
  },
  {
    type: 'parallax',
    label: 'Parallax Effect',
    category: '3D & Camera',
    description: 'Multi-plane depth drift separating foreground, media, and backdrop.',
    defaultAccent: '#60a5fa',
  },
  {
    type: 'cinematic-animation',
    label: 'Cinematic Animation',
    category: '3D & Camera',
    description: 'Anamorphic 2.39:1 letterbox framing, warm light leak, and film bloom.',
    defaultAccent: '#f59e0b',
  },
  {
    type: 'dynamic-text',
    label: 'Dynamic Text Animation',
    category: '2D & Typography',
    description: 'Beat-responsive lyric and subtitle emphasis with glass backing.',
    defaultAccent: '#38bdf8',
  },
];
