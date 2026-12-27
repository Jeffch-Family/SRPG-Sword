import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { readdirSync, readFileSync, existsSync } from 'node:fs';
// @ts-expect-error 無 @types/node
import { join, basename } from 'node:path';

function collectDocs(dir: string, relBase = 'docs'): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    const rel = `${relBase}/${entry.name}`;
    if (entry.isDirectory()) out.push(...collectDocs(full, rel));
    else if (entry.name.endsWith('.md')) out.push(rel);
  }
  return out;
}

describe('stage115 全文件交叉引用永久防線與商業級規格完備檢查', () => {
  const allDocs = collectDocs('docs');
  const allLeafNames = new Set(allDocs.map((p) => basename(p)));
  const readme = readFileSync('docs/README.md', 'utf8');
  const authority = readFileSync('docs/SPEC_AUTHORITY_INDEX.md', 'utf8');

  it('docs/ 底下全部 .md 文件（含 scripts/）皆已收錄於 docs/README.md', () => {
    const missing = allDocs.filter((p) => {
      if (p === 'docs/README.md') return false;
      return !readme.includes(p) && !readme.includes(basename(p));
    });
    expect(missing).toEqual([]);
  });

  it('所有頂層企劃文件皆已明確登記於 docs/SPEC_AUTHORITY_INDEX.md', () => {
    const topLevel = allDocs.filter((p) => !p.startsWith('docs/scripts/') && p !== 'docs/SPEC_AUTHORITY_INDEX.md');
    const missing = topLevel.filter((p) => !authority.includes(basename(p)));
    expect(missing).toEqual([]);
  });

  it('全 docs/ 現行規格書不得出現斷裂的 .md 檔名引用（歷史稽核歸檔除外）', () => {
    const broken: string[] = [];
    for (const p of allDocs) {
      if (p === 'docs/DESIGN_AUDIT_2026-12-26.md') continue; // 歷史歸檔紀錄舊建議檔名
      const txt = readFileSync(p, 'utf8');
      const refs = new Set([...txt.matchAll(/(?:public\/assets\/audio\/|docs\/)?(?:scripts\/)?([A-Za-z0-9_-]+\.md)\b/g)].map((m) => m[0]));
      for (const r of refs) {
        const leaf = basename(r);
        if (leaf === 'LICENSES_AUDIO.md') {
          expect(existsSync('public/assets/audio/LICENSES_AUDIO.md')).toBe(true);
          continue;
        }
        if (leaf === 'AGENTS.md' || leaf === 'CLAUDE.md' || leaf === 'README.md') continue;
        // 允許 ASSETS_NEEDED.md L6 說明修正舊筆誤 LICENSES.md
        if (p === 'docs/ASSETS_NEEDED.md' && leaf === 'LICENSES.md') continue;
        if (!allLeafNames.has(leaf)) broken.push(`${p} -> ${r}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it('商業級完成度規格已補齊：設定與製作名單、新手引導與敗北重試、存檔版本遷移、效能與記憶體預算', () => {
    const ui = readFileSync('docs/UI_STYLE_GUIDE.md', 'utf8');
    expect(ui).toContain('設定選單（Settings）');
    expect(ui).toContain('製作名單／授權標示頁（Credits）');

    const gdd = readFileSync('docs/GDD.md', 'utf8');
    expect(gdd).toContain('新手引導');
    expect(gdd).toContain('敗北重試流程');
    expect(gdd).toContain('支援／羈絆系統定案');

    const schema = readFileSync('docs/DATA_SCHEMA.md', 'utf8');
    expect(schema).toContain('存檔版本遷移契約');
    expect(schema).toContain('normalizeCampaign()');

    const arch = readFileSync('docs/ARCHITECTURE.md', 'utf8');
    expect(arch).toContain('效能、記憶體與資源釋放預算');
    expect(arch).toContain('releaseChapterAssets');
  });

  it('全 43 名具名角色＋3 名據點 NPC 性別／年齡／瞳色 100% 定案（零待確認）', () => {
    const chars = readFileSync('docs/CHARACTERS_43.md', 'utf8');
    const sec5 = chars.slice(chars.indexOf('## 五、'));
    expect(sec5).not.toContain('待確認');
    const rows = [...sec5.matchAll(/^\| C\d{2} /gm)];
    expect(rows).toHaveLength(43);
    expect(sec5).toContain('npc_tetsu');
    expect(sec5).toContain('npc_makoto_shop');
    expect(sec5).toContain('npc_aoi');
  });
});
