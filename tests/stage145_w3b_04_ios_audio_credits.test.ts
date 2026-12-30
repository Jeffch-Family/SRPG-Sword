import { describe, it, expect } from 'vitest';
// @ts-expect-error 無 @types/node
import { existsSync, readFileSync, statSync } from 'node:fs';
import { AUDIO_SE } from '../src/assets/audioSe';
import {
  ALL_SE_FILES,
  SE_FILE_COUNT,
  detectPreferredSeFormat,
  seFileCandidates,
  getBgmVolume,
  setBgmVolume,
  getSeVolume,
  setSeVolume,
  handleVisibilityChange,
  isPageHidden,
  getAudioEngineState,
} from '../src/audio/sfx';
import {
  SETTINGS_STORAGE_KEY,
  CREDITS_DATA,
  loadUserSettings,
  saveUserSettings,
  settingsModalHtml,
  creditsModalHtml,
} from '../src/core/settings';

const urlOf = (p: string) => new URL(`../${p}`, import.meta.url);
const readText = (p: string): string => readFileSync(urlOf(p), 'utf8');

function isLikelyMp3(buf: Uint8Array): boolean {
  if (buf.length < 4) return false;
  // ID3v2 header
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) return true;
  // MPEG audio frame sync (11 set bits: 0xFF 0xE0)
  return buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0;
}

describe('stage145 W3B-04: Q7 iOS GainNode audio, 43 SE MP3s, visibility mute, settings & Credits', () => {
  it('all 43 AUDIO_SE entries have valid MP3 counterparts under public/assets/audio/', () => {
    const keys = Object.keys(AUDIO_SE);
    expect(keys.length).toBe(43);
    expect(ALL_SE_FILES.length).toBe(43);
    expect(SE_FILE_COUNT).toBe(43);

    for (const oggFile of ALL_SE_FILES) {
      const mp3File = oggFile.replace(/\.ogg$/i, '.mp3');
      const fullUrl = urlOf(`public/assets/audio/${mp3File}`);
      expect(existsSync(fullUrl), `missing ${mp3File}`).toBe(true);
      const size = statSync(fullUrl).size;
      expect(size, `${mp3File} too small`).toBeGreaterThan(500);
      const bytes = readFileSync(fullUrl) as Uint8Array;
      expect(isLikelyMp3(bytes.subarray(0, 16)), `${mp3File} invalid MP3 header`).toBe(true);
    }

    const licenses = readText('public/assets/audio/LICENSES_AUDIO.md');
    expect(licenses).toContain('Q7 iOS 跨平台 MP3 轉碼');
    expect(licenses).toContain('convert-se-mp3.mjs');
    expect(existsSync(urlOf('scripts/convert-se-mp3.mjs'))).toBe(true);
  });

  it('detects preferred SE format cross-platform and builds ordered fallback candidates', () => {
    expect(detectPreferredSeFormat((m) => (m === 'audio/mpeg' ? 'probably' : ''))).toBe('mp3');
    expect(detectPreferredSeFormat((m) => (m.includes('audio/mp4') ? 'probably' : ''))).toBe('m4a');
    expect(detectPreferredSeFormat((m) => (m.includes('audio/ogg') ? 'probably' : ''))).toBe('ogg');
    expect(detectPreferredSeFormat(() => '')).toBe('mp3');

    expect(seFileCandidates('se_sword.ogg', 'mp3')).toEqual(['se_sword.mp3', 'se_sword.ogg']);
    expect(seFileCandidates('se_sword.ogg', 'm4a')).toEqual(['se_sword.m4a', 'se_sword.mp3', 'se_sword.ogg']);
    expect(seFileCandidates('se_sword.ogg', 'ogg')).toEqual(['se_sword.ogg', 'se_sword.mp3']);
  });

  it('implements Web Audio GainNode volume graph with clamping and engine telemetry', () => {
    const prevBgm = getBgmVolume();
    const prevSe = getSeVolume();
    try {
      setBgmVolume(0.45);
      expect(getBgmVolume()).toBeCloseTo(0.45, 5);
      setBgmVolume(-0.5);
      expect(getBgmVolume()).toBe(0);
      setBgmVolume(2.5);
      expect(getBgmVolume()).toBe(1);

      setSeVolume(0.35);
      expect(getSeVolume()).toBeCloseTo(0.35, 5);
      setSeVolume(-1);
      expect(getSeVolume()).toBe(0);
      setSeVolume(4);
      expect(getSeVolume()).toBe(1);

      const state = getAudioEngineState();
      expect(state.bgmVolume).toBe(1);
      expect(state.seVolume).toBe(1);
      expect(['mp3', 'm4a', 'ogg']).toContain(state.preferredSeFormat);
    } finally {
      setBgmVolume(prevBgm);
      setSeVolume(prevSe);
    }

    const sfxSrc = readText('src/audio/sfx.ts');
    expect(sfxSrc).toContain('createGain');
    expect(sfxSrc).toContain('createMediaElementSource');
    expect(sfxSrc).toContain('decodeAudioData');
    expect(sfxSrc).toContain('masterGain');
    expect(sfxSrc).toContain('bgmMasterGain');
    expect(sfxSrc).toContain('seMasterGain');
  });

  it('mutes on visibilitychange hidden and wires installVisibilityAudioGuard in main.ts', () => {
    try {
      handleVisibilityChange(true);
      expect(isPageHidden()).toBe(true);
      handleVisibilityChange(false);
      expect(isPageHidden()).toBe(false);
    } finally {
      handleVisibilityChange(false);
    }

    const mainSrc = readText('src/main.ts');
    expect(mainSrc).toContain('installVisibilityAudioGuard()');
    expect(mainSrc).toContain("document.addEventListener('visibilitychange'");
    expect(mainSrc).toContain('warAmbience.stop()');
  });

  it('migrates legacy storage keys and persists user settings cleanly', () => {
    const map = new Map<string, string>([
      ['srpg-muted', 'on'],
      ['srpg-battle-anim', 'off'],
    ]);
    const store = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => { map.set(k, v); },
    };

    const migrated = loadUserSettings(store);
    expect(migrated).toEqual({
      bgmVolume: 100,
      seVolume: 100,
      muted: true,
      battleAnim: false,
      warAmbience: true,
    });

    const saved = saveUserSettings(store, {
      bgmVolume: 120,
      seVolume: -10,
      muted: false,
      battleAnim: true,
      warAmbience: false,
    });
    expect(saved).toEqual({
      bgmVolume: 100,
      seVolume: 0,
      muted: false,
      battleAnim: true,
      warAmbience: false,
    });
    expect(map.get('srpg-muted')).toBe('off');
    expect(map.get('srpg-battle-anim')).toBe('on');
    expect(JSON.parse(map.get(SETTINGS_STORAGE_KEY)!)).toEqual(saved);

    const html = settingsModalHtml(saved, { formatLabel: 'MP3 (iOS 相容)', gainNodeActive: true });
    expect(html).toContain('id="set-bgm-vol"');
    expect(html).toContain('id="set-se-vol"');
    expect(html).toContain('id="set-mute-toggle"');
    expect(html).toContain('id="set-anim-toggle"');
    expect(html).toContain('id="set-ambience-toggle"');
    expect(html).toContain('MP3 (iOS 相容)');
  });

  it('aligns Credits modal with LICENSES_AUDIO.md and keeps #title-screen clean of music credits', () => {
    const html = creditsModalHtml();
    const licenses = readText('public/assets/audio/LICENSES_AUDIO.md');

    expect(html).toContain('音楽：魔王魂（森田交一）／効果音：魔王魂・効果音ラボ');
    expect(CREDITS_DATA.bgmTracks.length).toBe(10);
    for (const track of CREDITS_DATA.bgmTracks) {
      expect(html).toContain(track.credit);
      expect(licenses, `LICENSES_AUDIO.md missing ${track.file}`).toContain(track.file);
    }
    expect(html).toContain('43 個');
    expect(html).toContain('MP3');
    expect(html).toContain('SIL Open Font License 1.1');
    expect(html).toContain('PixiJS v8');
    expect(html).toContain('Vite 6');

    const indexHtml = readText('index.html');
    const titleStart = indexHtml.indexOf('<div id="title-screen"');
    const titleEnd = indexHtml.indexOf('<div id="debug">');
    expect(titleStart).toBeGreaterThan(-1);
    expect(titleEnd).toBeGreaterThan(titleStart);
    const titleBlock = indexHtml.slice(titleStart, titleEnd);
    expect(titleBlock).toContain('id="settings-btn-title"');
    expect(titleBlock).toContain('id="credits-btn-title"');
    expect(titleBlock).not.toContain('魔王魂');
    expect(titleBlock).not.toContain('製作名單');
  });
});
