import charactersJson from '../../data/characters.json';
import classesJson from '../../data/classes.json';
import weaponsJson from '../../data/weapons.json';
import skillsJson from '../../data/skills.json';
import terrainJson from '../../data/terrain.json';
import chapter01Json from '../../data/chapters/chapter01.json';
import type {
  ChapterDef, CharacterDef, ClassDef, GameData, SkillDef, TerrainDef, WeaponDef,
} from '../core/types';

function toMap<T extends { id: string }>(list: T[], label: string): Map<string, T> {
  const map = new Map<string, T>();
  for (const item of list) {
    if (!item.id) throw new Error(`loadGameData: ${label} entry missing id`);
    if (map.has(item.id)) throw new Error(`loadGameData: duplicate ${label} id ${item.id}`);
    map.set(item.id, item);
  }
  return map;
}

/** 載入 data/*.json 與第一章並驗證引用，錯誤直接 throw。 */
export function loadGameData(): GameData {
  const characters = toMap(charactersJson as unknown as CharacterDef[], 'characters');
  const classes = toMap(classesJson as unknown as ClassDef[], 'classes');
  const weapons = toMap(weaponsJson as unknown as WeaponDef[], 'weapons');
  const skills = toMap(skillsJson as unknown as SkillDef[], 'skills');
  const terrains = toMap(terrainJson as unknown as TerrainDef[], 'terrains');
  const chapter = chapter01Json as unknown as ChapterDef;

  for (const c of characters.values()) {
    if (!classes.has(c.classId)) throw new Error(`character ${c.id}: unknown classId ${c.classId}`);
    for (const s of c.skillIds) if (!skills.has(s)) throw new Error(`character ${c.id}: unknown skill ${s}`);
    for (const w of c.inventory) if (!weapons.has(w)) throw new Error(`character ${c.id}: unknown weapon ${w}`);
  }
  for (const [ch, terrainId] of Object.entries(chapter.map.legend)) {
    if (!terrains.has(terrainId)) throw new Error(`chapter legend '${ch}': unknown terrain ${terrainId}`);
  }
  if (chapter.map.terrain.length !== chapter.map.height) {
    throw new Error('chapter map: terrain rows != height');
  }
  for (const row of chapter.map.terrain) {
    if (row.length !== chapter.map.width) throw new Error('chapter map: row length != width');
    for (const ch of row) {
      if (!(ch in chapter.map.legend)) throw new Error(`chapter map: unknown legend char '${ch}'`);
    }
  }
  const deploys = [
    ...chapter.playerDeploy, ...chapter.enemies,
    ...chapter.events.flatMap((e) => e.units ?? []),
  ];
  for (const d of deploys) {
    if (!characters.has(d.characterId)) throw new Error(`chapter deploy: unknown character ${d.characterId}`);
    for (const w of d.inventory ?? []) {
      if (!weapons.has(w)) throw new Error(`chapter deploy ${d.characterId}: unknown weapon ${w}`);
    }
    if (d.x < 0 || d.y < 0 || d.x >= chapter.map.width || d.y >= chapter.map.height) {
      throw new Error(`chapter deploy ${d.characterId}: out of bounds (${d.x},${d.y})`);
    }
  }
  return { characters, classes, weapons, skills, terrains, chapter };
}
