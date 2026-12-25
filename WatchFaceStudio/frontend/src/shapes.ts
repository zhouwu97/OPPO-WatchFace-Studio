// Hand and icon outlines. Dial.java holds the same strings; shapes.test.ts compares them.
// Hands are drawn for a length of 100, pointing up from 0,0.
//   r x y w h radius colour | c radius colour | p path colour
// Colours: m main, n minute hand, i insert, s second hand, k background.
export type Hand = [hour: string, minute: string, second: string, cap: string];
export const HANDS: Record<string, Hand> = {
  bar: ['r -4.25 -56 8.5 66 4.25 m', 'r -3 -86 6 96 3 n', 'r -1 -95 2 115 1 s', 'c 5 s'],
  lume: ['r -5.5 -52 11 58 5 m;r -2.75 -48 5.5 35 2.5 i', 'r -4.75 -84 9.5 90 4.5 n;r -2 -80 4 57 2 i', 'r -0.9 -82 1.8 106 0.9 s', 'c 6 m'],
  pilot: ['p M0 -62L8 -49L4.3 2L-4.3 2L-8 -49Z m', 'p M0 -98L6.2 -84L3 4L-3 4L-6.2 -84Z n', 'r -1 -95 2 121 1 s', 'c 6 s;c 2.2 k'],
  leaf: ['p M0 -55C8 -34 7 -16 1.9 0L1.9 18L-1.9 18L-1.9 0C-7 -16 -8 -34 0 -55Z m', 'p M0 -85C6.2 -53 5.6 -25 1.9 0L1.9 18L-1.9 18L-1.9 0C-5.6 -25 -6.2 -53 0 -85Z n', 'r -0.6 -90 1.2 112 0.6 s', 'c 4.6 m'],
  block: ['r -8.5 -62 17 70 0 m', 'r -4 -90 8 100 0 n', 'r -1 -92 2 110 0 s', 'c 15.5 m;c 5.4 s'],
  slim: ['r -1.8 -55 3.6 69 1.8 m', 'r -1.3 -88 2.6 102 1.3 n', 'r -0.6 -94 1.2 116 0.6 s', 'c 3.4 s'],
};
export const ICONS: Record<string, string> = {
  heart: 'M0 42C-70 -6 -48 -46 -22 -40C-8 -38 0 -26 0 -20C0 -26 8 -38 22 -40C48 -46 70 -6 0 42Z',
  bolt: 'M10 -50L-30 8L-4 8L-10 50L30 -10L4 -10Z',
  star: 'M0 -48L11.76 -16.18L45.65 -14.83L19.02 6.18L28.21 38.83L0 20L-28.21 38.83L-19.02 6.18L-45.65 -14.83L-11.76 -16.18Z',
  dot: 'M0 -40C22.09 -40 40 -22.09 40 0C40 22.09 22.09 40 0 40C-22.09 40 -40 22.09 -40 0C-40 -22.09 -22.09 -40 0 -40Z',
  moon: 'M10 -46C-16 -46 -42 -26 -42 4C-42 32 -20 48 4 48C24 48 38 36 44 18C10 26 -14 -8 10 -46Z',
  flame: 'M4 -50C10 -26 34 -16 34 14C34 36 18 48 0 48C-18 48 -34 36 -34 14C-34 0 -26 -8 -20 -20C-16 -10 -10 -6 -6 -6C-10 -22 -6 -38 4 -50Z',
};
