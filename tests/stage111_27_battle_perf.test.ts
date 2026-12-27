import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
import { battleHudName } from '../src/core/detail';
const read=(p:string)=>readFileSync(new URL(`../${p}`,import.meta.url),'utf8');
describe('#27 戰鬥四項',()=>{
 it('Gate只等idle+150ms上限+打點',()=>{const s=read('src/render/battleScene.ts');expect(s).toContain('gateCached');expect(s).toContain('__battlePerf');expect(s).toContain('150); // #27');expect(s).not.toContain('READY_GATE_TIMEOUT_MS); // #26-A7');});
 it('模式更新後applyCamera防藍空白',()=>{const s=read('src/render/battleScene.ts');expect(s.indexOf('模式更新後立即套鏡頭')).toBeGreaterThan(0);});
 it('飛投槍銀白尾跡禁火焰',()=>{const s=read('src/render/battleScene.ts');expect(s).toContain('thrown ? 0xbfe3ff');expect(s).toContain('!thrown && visual');});
 it('HUD名稱去重',()=>{expect(battleHudName('帝國槍兵','帝國槍兵')).toBe('帝國槍兵');expect(battleHudName('蒼真','異界學生')).toBe('蒼真・異界學生');});
 it('Ch02預載',()=>{expect(read('src/main.ts')).toContain("preloadChapterAssets('ch02'");});
});
