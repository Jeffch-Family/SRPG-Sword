import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { HERO_PORTRAITS } from '../src/assets/heroPortraits';
describe('stage85 mio indigo eyes', () => {
  it('澪立繪內嵌且瞳色規格入docs', () => {
    expect(HERO_PORTRAITS.mio.startsWith('data:image/webp;base64,')).toBe(true);
    expect(readFileSync('docs/CHARACTERS_43.md','utf8')).toContain('深藍／靛藍瞳');
    expect(readFileSync('docs/STYLE_LOCK.md','utf8')).toContain('勿用楓的琥珀棕瞳');
  });
});
