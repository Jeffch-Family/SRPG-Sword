import { describe,it,expect } from 'vitest'; // @ts-expect-error 無 @types/node
import { readFileSync } from 'node:fs';
const r=(p:string)=>readFileSync(p,'utf8');
describe('stage112 spec ef2b4c9',()=>{
 it('Gate150+打點+滿版',()=>{const s=r('docs/ARCHITECTURE.md');expect(s).toContain('150ms');expect(s).toContain('__battlePerf');expect(s).toContain('applyCamera()');});
 it('尾跡銀白+HUD去重',()=>{expect(r('docs/WEAPON_STYLE.md')).toContain('0xbfe3ff');expect(r('docs/BATTLE_ANIM_SPEC.md')).toContain('battleHudName()');expect(r('docs/UI_STYLE_GUIDE.md')).toContain('帝國槍兵・帝國槍兵');});
});
