import charactersJson from '../../data/characters.json';
import classesJson from '../../data/classes.json';
import weaponsJson from '../../data/weapons.json';
import itemsJson from '../../data/items.json';
import skillsJson from '../../data/skills.json';
import terrainJson from '../../data/terrain.json';
import shopsJson from '../../data/shops.json';
import forgeJson from '../../data/forge.json';
import supportsJson from '../../data/supports.json';
import chapter01Json from '../../data/chapters/chapter01.json';
import chapter02Json from '../../data/chapters/chapter02.json';
import chapter03Json from '../../data/chapters/chapter03.json';
import chapter04Json from '../../data/chapters/chapter04.json';
import chapter05Json from '../../data/chapters/chapter05.json';
import chapter06Json from '../../data/chapters/chapter06.json';
import chapter07Json from '../../data/chapters/chapter07.json';
import chapter08Json from '../../data/chapters/chapter08.json';
import dlgOpening from '../../data/dialogues/chapter01.json';
import dlgReinforce from '../../data/dialogues/ch01_reinforce.json';
import dlgBoss from '../../data/dialogues/ch01_boss.json';
import dlgEnding from '../../data/dialogues/ch01_ending.json';
import dlg2Opening from '../../data/dialogues/ch02_opening.json';
import dlg2Reinforce from '../../data/dialogues/ch02_reinforce.json';
import dlg2Boss from '../../data/dialogues/ch02_boss.json';
import dlg2Ending from '../../data/dialogues/ch02_ending.json';
import dlg2TsukasaArrive from '../../data/dialogues/ch02_tsukasa_arrive.json';
import dlg3Opening from '../../data/dialogues/ch03_opening.json';
import dlg3Reinforce from '../../data/dialogues/ch03_reinforce.json';
import dlg3Boss from '../../data/dialogues/ch03_boss.json';
import dlg3Ending from '../../data/dialogues/ch03_ending.json';
import dlg4Opening from '../../data/dialogues/ch04_opening.json';
import dlg4SakuRenTalk from '../../data/dialogues/ch04_saku_ren_talk.json';
import dlg4Boss from '../../data/dialogues/ch04_boss.json';
import dlg4Ending from '../../data/dialogues/ch04_ending.json';
import dlg5Opening from '../../data/dialogues/ch05_opening.json';
import dlg5MarcusKotone from '../../data/dialogues/ch05_marcus_kotone.json';
import dlg5BossRetreat from '../../data/dialogues/ch05_boss_retreat.json';
import dlg5Ending from '../../data/dialogues/ch05_ending.json';
import dlg6Opening from '../../data/dialogues/ch06_opening.json';
import dlg6Boss from '../../data/dialogues/ch06_boss.json';
import dlg6MioAurelia from '../../data/dialogues/ch06_mio_aurelia.json';
import dlg6Ending from '../../data/dialogues/ch06_ending.json';
import dlg7Opening from '../../data/dialogues/ch07_opening.json';
import dlg7AyakaArrive from '../../data/dialogues/ch07_ayaka_arrive.json';
import dlg7VeteransTalk from '../../data/dialogues/ch07_veterans_talk.json';
import dlg7Boss from '../../data/dialogues/ch07_boss.json';
import dlg7Ending from '../../data/dialogues/ch07_ending.json';
import dlg8Opening from '../../data/dialogues/ch08_opening.json';
import dlg8RolandArrive from '../../data/dialogues/ch08_roland_arrive.json';
import dlg8KaiTsukasaTalk from '../../data/dialogues/ch08_kai_tsukasa_talk.json';
import dlg8RenSakuTalk from '../../data/dialogues/ch08_ren_saku_talk.json';
import dlg8Ending from '../../data/dialogues/ch08_ending.json';
import type {
  ChapterDef, CharacterDef, ClassDef, DialogueDef, ForgeConfig, GameData, ShopDef, SkillDef, SupportPairDef, TerrainDef, WeaponDef,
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

const DIALOGUE_JSON = [
  dlgOpening, dlgReinforce, dlgBoss, dlgEnding,
  dlg2Opening, dlg2Reinforce, dlg2Boss, dlg2Ending, dlg2TsukasaArrive,
  dlg3Opening, dlg3Reinforce, dlg3Boss, dlg3Ending,
  dlg4Opening, dlg4SakuRenTalk, dlg4Boss, dlg4Ending,
  dlg5Opening, dlg5MarcusKotone, dlg5BossRetreat, dlg5Ending,
  dlg6Opening, dlg6Boss, dlg6MioAurelia, dlg6Ending,
  dlg7Opening, dlg7AyakaArrive, dlg7VeteransTalk, dlg7Boss, dlg7Ending,
  dlg8Opening, dlg8RolandArrive, dlg8KaiTsukasaTalk, dlg8RenSakuTalk, dlg8Ending,
];

/** 載入 data/*.json（全部章節/商店/對話）並驗證引用；data.chapter 為 chapterId 指定章節。 */
export function loadGameData(chapterId = 'chapter01'): GameData {
  const characters = toMap(charactersJson as unknown as CharacterDef[], 'characters');
  const classes = toMap(classesJson as unknown as ClassDef[], 'classes');
  const items = toMap(itemsJson as unknown as WeaponDef[], 'items');
  const weapons = toMap(weaponsJson as unknown as WeaponDef[], 'weapons');
  for (const [id, def] of items) { if (weapons.has(id)) throw new Error(`duplicate weapon/item id ${id}`); weapons.set(id, def); } // 合併查找表，items另存分欄判定
  const skills = toMap(skillsJson as unknown as SkillDef[], 'skills');
  const terrains = toMap(terrainJson as unknown as TerrainDef[], 'terrains');
  const chapters = toMap([chapter01Json, chapter02Json, chapter03Json, chapter04Json, chapter05Json, chapter06Json, chapter07Json, chapter08Json] as unknown as ChapterDef[], 'chapters');
  const shops = new Map<string, ShopDef>((shopsJson as unknown as ShopDef[]).map((s) => [s.chapterId, s]));
  const dialogues = toMap(DIALOGUE_JSON as unknown as DialogueDef[], 'dialogues');
  const chapter = chapters.get(chapterId);
  if (!chapter) throw new Error(`loadGameData: unknown chapter ${chapterId}`);

  for (const c of characters.values()) {
    if (!classes.has(c.classId)) throw new Error(`character ${c.id}: unknown classId ${c.classId}`);
    for (const s of c.skillIds) if (!skills.has(s)) throw new Error(`character ${c.id}: unknown skill ${s}`);
    for (const w of c.inventory) if (!weapons.has(w)) throw new Error(`character ${c.id}: unknown weapon ${w}`);
  }
  for (const shop of shops.values()) {
    if (!chapters.has(shop.chapterId) && !/^chapter\d{2}$/.test(shop.chapterId)) throw new Error(`shop: unknown chapter ${shop.chapterId}`);
    for (const id of [...shop.armory, ...shop.itemShop]) {
      if (!weapons.has(id)) throw new Error(`shop ${shop.chapterId}: unknown item ${id}`);
    }
  }
  for (const dlg of dialogues.values()) {
    for (const line of dlg.lines) {
      if (line.speaker && !characters.has(line.speaker)) throw new Error(`dialogue ${dlg.id}: unknown speaker ${line.speaker}`);
    }
  }
  for (const ch of chapters.values()) {
    for (const [legendCh, terrainId] of Object.entries(ch.map.legend)) {
      if (!terrains.has(terrainId)) throw new Error(`chapter ${ch.id} legend '${legendCh}': unknown terrain ${terrainId}`);
    }
    if (ch.map.terrain.length !== ch.map.height) throw new Error(`chapter ${ch.id}: terrain rows != height`);
    for (const row of ch.map.terrain) {
      if (row.length !== ch.map.width) throw new Error(`chapter ${ch.id}: row length != width`);
      for (const c of row) if (!(c in ch.map.legend)) throw new Error(`chapter ${ch.id}: unknown legend char '${c}'`);
    }
    const deploys = [...ch.playerDeploy, ...(ch.allyNpcs ?? []), ...ch.enemies, ...ch.events.flatMap((e) => e.units ?? [])];
    for (const d of deploys) {
      if (!characters.has(d.characterId)) throw new Error(`chapter ${ch.id} deploy: unknown character ${d.characterId}`);
      for (const w of d.inventory ?? []) {
        if (!weapons.has(w)) throw new Error(`chapter ${ch.id} deploy ${d.characterId}: unknown weapon ${w}`);
      }
      if (d.x < 0 || d.y < 0 || d.x >= ch.map.width || d.y >= ch.map.height) {
        throw new Error(`chapter ${ch.id} deploy ${d.characterId}: out of bounds (${d.x},${d.y})`);
      }
    }
    for (const slot of ch.deploySlots ?? []) {
      if (slot.x < 0 || slot.y < 0 || slot.x >= ch.map.width || slot.y >= ch.map.height) {
        throw new Error(`chapter ${ch.id}: deploy slot out of bounds (${slot.x},${slot.y})`);
      }
    }
    for (const dlgId of Object.values(ch.dialogues ?? {})) {
      if (dlgId && !dialogues.has(dlgId)) throw new Error(`chapter ${ch.id}: unknown dialogue ${dlgId}`);
    }
    for (const ev of ch.events) {
      if (ev.dialogueId && !dialogues.has(ev.dialogueId)) throw new Error(`chapter ${ch.id}: unknown event dialogue ${ev.dialogueId}`);
    }
    for (const chest of ch.chests ?? []) {
      if (chest.x < 0 || chest.y < 0 || chest.x >= ch.map.width || chest.y >= ch.map.height) {
        throw new Error(`chapter ${ch.id}: chest out of bounds (${chest.x},${chest.y})`);
      }
      if (chest.itemId && !weapons.has(chest.itemId)) {
        throw new Error(`chapter ${ch.id}: unknown chest item ${chest.itemId}`);
      }
    }
    const villageIds = new Set<string>();
    for (const v of ch.villages ?? []) {
      if (!v.id || villageIds.has(v.id)) throw new Error(`chapter ${ch.id}: invalid or duplicate village id ${v.id}`);
      villageIds.add(v.id);
      if (v.x < 0 || v.y < 0 || v.x >= ch.map.width || v.y >= ch.map.height) {
        throw new Error(`chapter ${ch.id}: village ${v.id} out of bounds (${v.x},${v.y})`);
      }
      if (v.itemId && !weapons.has(v.itemId)) {
        throw new Error(`chapter ${ch.id}: unknown village item ${v.itemId}`);
      }
    }
    const cageIds = new Set<string>();
    for (const cage of ch.minerCages ?? []) {
      if (!cage.id || cageIds.has(cage.id)) throw new Error(`chapter ${ch.id}: invalid or duplicate minerCage id ${cage.id}`);
      cageIds.add(cage.id);
      if (cage.x < 0 || cage.y < 0 || cage.x >= ch.map.width || cage.y >= ch.map.height) {
        throw new Error(`chapter ${ch.id}: minerCage ${cage.id} out of bounds (${cage.x},${cage.y})`);
      }
      if (typeof cage.executeTurn !== 'number' || cage.executeTurn < 1) {
        throw new Error(`chapter ${ch.id}: minerCage ${cage.id} invalid executeTurn`);
      }
    }
  }
  const forge = forgeJson as unknown as ForgeConfig;
  for (const [lv, req] of Object.entries(forge.upgradeRequirements ?? {})) {
    for (const inp of req.materials ?? []) {
      if (!weapons.has(inp.itemId)) throw new Error(`forge upgrade +${lv}: unknown material ${inp.itemId}`);
    }
  }
  const recipeIds = new Set<string>();
  for (const rec of forge.recipes ?? []) {
    if (!rec.id || recipeIds.has(rec.id)) throw new Error(`forge recipe: invalid or duplicate id ${rec.id}`);
    recipeIds.add(rec.id);
    if (!weapons.has(rec.output)) throw new Error(`forge recipe ${rec.id}: unknown output ${rec.output}`);
    for (const inp of [...(rec.inputs ?? []), ...(rec.altInputs ?? [])]) {
      if (!weapons.has(inp.itemId)) throw new Error(`forge recipe ${rec.id}: unknown input ${inp.itemId}`);
    }
  }
  for (const dis of forge.dismantle ?? []) {
    if (!weapons.has(dis.itemId)) throw new Error(`forge dismantle: unknown target ${dis.itemId}`);
    for (const out of dis.outputs ?? []) {
      if (!weapons.has(out.itemId)) throw new Error(`forge dismantle ${dis.itemId}: unknown output ${out.itemId}`);
    }
  }
  if (forge.repair) {
    for (const matId of [
      forge.repair.earlySpecialMaterial,
      forge.repair.earlySpecialAltMaterial,
      forge.repair.specialMaterial,
      forge.repair.specialMagicMaterial,
    ]) {
      if (matId && !weapons.has(matId)) throw new Error(`forge repair: unknown material ${matId}`);
    }
  }
  const supports = supportsJson as unknown as SupportPairDef[];
  const supportIds = new Set<string>();
  for (const sp of supports) {
    if (!sp.id || supportIds.has(sp.id)) throw new Error(`supports: invalid or duplicate id ${sp.id}`);
    supportIds.add(sp.id);
    if (!Array.isArray(sp.pair) || sp.pair.length !== 2 || !sp.pair[0] || !sp.pair[1] || sp.pair[0] === sp.pair[1]) {
      throw new Error(`supports ${sp.id}: pair must contain two distinct character ids`);
    }
    for (const [k, v] of Object.entries(sp.bonuses ?? {})) {
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) {
        throw new Error(`supports ${sp.id}: invalid bonus ${k}=${String(v)}`);
      }
    }
  }
  return { characters, classes, weapons, skills, terrains, chapter, chapters, shops, dialogues, items, forge, supports };
}

/** 切換目前章節（同一份 data，MapScene 需重繪）。 */
export function setChapter(data: GameData, chapterId: string): ChapterDef {
  const ch = data.chapters.get(chapterId);
  if (!ch) throw new Error(`setChapter: unknown ${chapterId}`);
  data.chapter = ch;
  return ch;
}
