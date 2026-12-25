/// <reference types="vite/client" />
import { expect, it } from 'vitest';
import java from '../../engine/src/studio/engine/Shapes.java?raw';
import { HANDS, ICONS } from './shapes';
it('keeps the watch engine and the editor on the same outlines', () => {
  for (const [k, v] of Object.entries(HANDS)) expect(java).toContain(`HANDS.put("${k}",new String[]{${v.map(x => `"${x}"`).join(',')}});`);
  for (const [k, v] of Object.entries(ICONS)) expect(java).toContain(`ICONS.put("${k}","${v}");`);
  expect(java.match(/\.put\("/g)).toHaveLength(Object.keys(HANDS).length + Object.keys(ICONS).length);
});
