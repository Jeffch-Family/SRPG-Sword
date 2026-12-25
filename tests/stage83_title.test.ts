import { describe, expect, it } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
const mapScene = readFileSync(new URL('../src/render/mapScene.ts', import.meta.url), 'utf8');
describe('stage83 title not stuck', () => {
  it('start-btn 在任何 await 前綁定且未就緒排隊', () => {
    const initIdx = main.indexOf('async function init()');
    const bindIdx = main.indexOf("$('start-btn').onclick", initIdx);
    const awaitIdx = main.indexOf('await app.init', initIdx);
    expect(bindIdx).toBeGreaterThan(initIdx);
    expect(bindIdx).toBeLessThan(awaitIdx);
    expect(main).toContain('pendingStart = true');
    expect(main).toContain('initReady = true');
  });
  it('預載與 loadTexture 有逾時保底', () => {
    expect(main).toContain('Promise.race([Promise.all(Object.values(SPRITES)');
    expect(main).toContain('wait(4000)');
    expect(mapScene).toContain('image load timeout');
  });
});
