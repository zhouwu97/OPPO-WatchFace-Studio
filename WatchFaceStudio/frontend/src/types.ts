export type LayerType = 'text' | 'tickRing' | 'hands' | 'icon' | 'image' | 'arc';
export type Effect = 'none' | 'breathe' | 'blink' | 'spin' | 'beat';
export type Align = 'left' | 'center' | 'right';
export interface Low { mode: 'same' | 'override' | 'hide'; x?: number; y?: number; size?: number; w?: number; h?: number; color?: string; align?: Align; bind?: null }
export interface Tap { open: string; area: [number, number, number, number] }
export interface Layer {
  id: string; name: string; type: LayerType; x: number; y: number; size: number; color: string;
  hidden?: boolean; effect?: Effect; effectLoop?: boolean; low: Low; tap?: Tap;
  bind?: string | null; format?: string; empty?: string; text?: string; caption?: string; font?: string; align?: Align;
  inset?: number; radius?: number; count?: number; length?: number; majorEvery?: number; majorLength?: number; thickness?: number; activeColor?: string;
  secondColor?: string; showSecond?: boolean; icon?: string; file?: string; w?: number; h?: number; max?: number;
}
export interface Background { type: 'color' | 'image' | 'video'; color: string; file?: string; poster?: string; dim: number; loop?: boolean }
export interface Face {
  schemaVersion: 1; id: string; name: string; author: string; package: string; model: string; build: number;
  canvas: { width: number; height: number; cornerRadius: number; safeInset: number };
  theme: Record<string, string>; fonts: Record<string, string>; background: Background; layers: Layer[];
}
export interface Sim { hour: number; minute: number; second: number; month: number; day: number; week: number; battery: number | null; steps: number | null; heart: number | null }
