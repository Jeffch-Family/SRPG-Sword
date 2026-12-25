// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
describe('stage84 title boot fallback', () => {
  it('inline script binds before module and shows version/error', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html.indexOf('__bootPendingStart')).toBeLessThan(html.indexOf('type="module"'));
    expect(html).toContain('boot v2026-12-26-title2');
    expect(html).toContain('boot-error');
    expect(readFileSync('src/main.ts', 'utf8')).toContain('__bootPendingStart');
  });
});
