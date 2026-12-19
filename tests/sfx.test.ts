import { describe, expect, it } from 'vitest';
import { sfx, startHoofbeat, stopHoofbeat } from '../src/audio/sfx';
import { AUDIO_SE } from '../src/assets/audioSe';

describe('sfx API (module 5 / thick SE)', () => {
  it('exposes new callable methods', () => {
    for (const k of [
      'hoofbeat', 'hooves', 'hoofbeatBurst', 'startHoofbeat', 'stopHoofbeat',
      'bowDraw', 'arrowShoot', 'chant', 'magicBurst',
      'hpTick', 'hpTickUp', 'hpTickDown', 'expTick',
      'phaseHorn', 'turnHorn', 'phaseDrum', 'phaseChange', 'guard',
      'cursor', 'confirm', 'cancel', 'sword', 'slash', 'whoosh', 'clash',
      'hit', 'crit', 'cutin', 'charge', 'miss', 'magic', 'heal', 'death',
      'levelup', 'ding', 'coin', 'fanfare', 'turn', 'move', 'lance', 'axe', 'bow',
    ] as const) {
      expect(typeof (sfx as Record<string, unknown>)[k], k).toBe('function');
    }
    expect(typeof startHoofbeat).toBe('function');
    expect(typeof stopHoofbeat).toBe('function');
  });

  it('embeds every SE file as base64 ogg (snapshot text-only push)', () => {
    const keys = Object.keys(AUDIO_SE);
    expect(keys.length).toBe(38);
    for (const k of [
      'se_hoofbeat.ogg', 'se_chant.ogg', 'se_magic_burst.ogg',
      'se_hp_tick_up.ogg', 'se_hp_tick_down.ogg', 'se_exp_tick.ogg',
      'se_phase_horn.ogg', 'se_phase_drum.ogg', 'se_guard.ogg', 'se_fanfare.ogg',
    ]) {
      expect(AUDIO_SE[k]?.startsWith('data:audio/ogg;base64,'), k).toBe(true);
    }
    for (const v of Object.values(AUDIO_SE)) {
      expect(v.startsWith('data:audio/ogg;base64,')).toBe(true);
      expect(v.length).toBeGreaterThan(1000);
    }
  });
});
