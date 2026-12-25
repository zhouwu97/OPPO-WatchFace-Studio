export type LayerType = 'text' | 'tickRing' | 'hands' | 'icon' | 'image' | 'arc' | 'dial' | 'numerals' | 'pointer' | 'shape' | 'bar';
export type Effect = 'none' | 'breathe' | 'blink' | 'spin' | 'beat';
export type Align = 'left' | 'center' | 'right';
export interface Low { mode: 'same' | 'override' | 'hide' | 'only'; x?: number; y?: number; size?: number; w?: number; h?: number; color?: string; align?: Align; bind?: null }
export interface Tap { open: string; area: [number, number, number, number] }
export interface Layer {
  id: string; name: string; type: LayerType; x: number; y: number; size: number; color: string;
  /** Layers with the same group move, copy and delete together. */
  group?: string; hidden?: boolean; effect?: Effect; effectLoop?: boolean; low: Low; tap?: Tap; opacity?: number; rotate?: number;
  /** Evenly spaced stops. Angle 0 runs downwards, 90 to the right. */
  gradient?: string[]; gradientAngle?: number;
  bind?: string | null; format?: string; empty?: string; text?: string; caption?: string; font?: string; align?: Align; cn?: boolean; vertical?: boolean;
  inset?: number; radius?: number; count?: number; length?: number; majorEvery?: number; majorLength?: number; thickness?: number; activeColor?: string;
  /** dial, numerals, arc, pointer: degrees clockwise from the top. */
  from?: number; to?: number; screen?: boolean; skip?: number; dot?: number; majorColor?: string; majorThickness?: number; hotFrom?: number; hotColor?: string;
  labels?: string[]; textSize?: number; textColor?: string; inner?: number; cap?: 'round' | 'butt';
  shape?: 'rect' | 'ellipse' | 'path'; d?: string; vw?: number; vh?: number; stroke?: number; gap?: number;
  style?: string; secondColor?: string; minuteColor?: string; insertColor?: string; showSecond?: boolean; icon?: string; file?: string; w?: number; h?: number; max?: number;
}
export interface Background { type: 'color' | 'image' | 'video'; color: string; file?: string; poster?: string; dim: number; loop?: boolean }
export interface Face {
  schemaVersion: 1; id: string; name: string; author: string; package: string; model: string; build: number; tag?: string;
  canvas: { width: number; height: number; cornerRadius: number; safeInset: number };
  theme: Record<string, string>; theme0?: Record<string, string>; fonts: Record<string, string>; background: Background; layers: Layer[];
}
export interface Sim { hour: number; minute: number; second: number; month: number; day: number; week: number; battery: number | null; steps: number | null; heart: number | null }
