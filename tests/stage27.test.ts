import { describe, it, expect } from 'vitest';
import { loadGameData } from '../src/data/loader';
import { terrainAt, keyOf } from '../src/core/grid';

describe('stage2.7 出生站位地形', () => {
  it('所有章節單位出生格對其 movType 可通行（moveCost < 99）', () => {
    const data = loadGameData('chapter01');
    for (const chapter of data.chapters.values()) {
      const deploys = [
        ...chapter.playerDeploy,
        ...chapter.enemies,
        ...chapter.events.flatMap((e) => e.units ?? []),
      ];
      for (const d of deploys) {
        const char = data.characters.get(d.characterId)!;
        const movType = data.classes.get(char.classId)?.movType ?? 'foot';
        const terrain = terrainAt(data, chapter, d.x, d.y);
        expect(
          terrain.moveCost[movType] ?? 99,
          `${chapter.id} ${d.characterId} (${d.x},${d.y}) 站在 ${terrain.id}，${movType} 不可通行`,
        ).toBeLessThan(99);
      }
      // 出擊格對所有地面移動類型皆可通行
      for (const slot of chapter.deploySlots ?? []) {
        const terrain = terrainAt(data, chapter, slot.x, slot.y);
        for (const movType of ['foot', 'mounted', 'armored'] as const) {
          expect(
            terrain.moveCost[movType] ?? 99,
            `${chapter.id} deploySlot (${slot.x},${slot.y}) 為 ${terrain.id}，${movType} 不可通行`,
          ).toBeLessThan(99);
        }
      }
      // 初始單位不重疊站位
      const seen = new Set<string>();
      for (const d of [...chapter.playerDeploy, ...chapter.enemies]) {
        const k = keyOf(d.x, d.y);
        expect(seen.has(k), `${chapter.id} (${d.x},${d.y}) 有單位重疊出生`).toBe(false);
        seen.add(k);
      }
    }
  });
});
