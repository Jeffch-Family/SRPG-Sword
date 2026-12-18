# Audio Licenses / 音檔授權記錄

All audio in this folder is derived from real recordings / compositions released
under **CC0 1.0 (public domain dedication)** — https://creativecommons.org/publicdomain/zero/1.0/
No attribution is legally required; authors are credited here for provenance.
Downloaded 2026-12-18 from OpenGameArt.org. No copyrighted game music/SE
(e.g. TearRing Saga) was used or copied.

## Processing (all files, ffmpeg)

- BGM: trimmed to a loop segment; the segment tail is crossfaded (qsin, 4–5 s)
  into the segment head at the file start so the end wraps seamlessly to the
  beginning. Two-pass `loudnorm` to I=-16 LUFS / TP=-1.5 dBTP (measured
  ≈ -16.4 LUFS after MP3 encode), encoded MP3 128 kbps, 44.1 kHz stereo.
  `bgm_victory.mp3` is an exception: fanfare intro acrossfaded into the
  reprise, intended to loop as a whole (fanfare repeats each loop).
- SE: trimmed (long reverb tails cut), 60 ms fade-out, peak-normalized to the
  target peak noted per file (UI softer, impacts louder), encoded Ogg Vorbis
  q4, 44.1 kHz stereo. Layered files mix two CC0 sources as noted.

## BGM

| File | Source work / author | License | Source page | Direct file downloaded | Processing |
|---|---|---|---|---|---|
| bgm_title.mp3 | "A Legend Will Rise (Orchestral)" — CodeManu | CC0 | https://opengameart.org/content/a-legend-will-rise-orchestral | https://opengameart.org/sites/default/files/A%20Legend%20Will%20Rise.mp3 | 0:00–0:52 segment, 48 s loop, 4 s loop crossfade |
| bgm_prep.mp3 | "A Legend Will Rise (Orchestral)" — CodeManu (same source as title, different segment) | CC0 | https://opengameart.org/content/a-legend-will-rise-orchestral | (same as above) | 0:16–0:60 segment, 40 s loop, 4 s loop crossfade |
| bgm_map.mp3 | "Treasure Hunter" — TAD (orchestral loop) | CC0 | OpenGameArt "Treasure Hunter" by TAD | https://opengameart.org/sites/default/files/treasure_hunter_0.mp3 | 0:00–1:05 segment, 60 s loop, 5 s loop crossfade |
| bgm_battle.mp3 | "Battle Theme" — Wolfgang_ | CC0 | https://opengameart.org/content/battle-theme-0 | https://opengameart.org/sites/default/files/Battle.mp3 | 0:44–1:40 segment, 52 s loop, 4 s loop crossfade |
| bgm_boss.mp3 | "Knight Templar" — iamoneabe (epic loop, author loop point 56 s) | CC0 | https://opengameart.org/content/knight-templar-0 | https://opengameart.org/sites/default/files/knight_templar_0.mp3 | 0:04–1:00 segment, 52 s loop, 4 s loop crossfade |
| bgm_victory.mp3 | "Victory Fanfare" — ARoachIFoundOnMyPillow + "Hero's Reprise" — nene | CC0 / CC0 | https://opengameart.org/content/victory-fanfare ; https://opengameart.org/content/heros-reprise | https://opengameart.org/sites/default/files/fanfare1.mp3 ; https://opengameart.org/sites/default/files/hero_reprise.ogg | Fanfare 0–4.6 s acrossfade 0.8 s into Hero's Reprise 0–23.8 s, 27.6 s total |

## SE

Source packs (all CC0, OpenGameArt):

- [RPG] "RPG Sound Pack" — artisticdude — https://opengameart.org/content/rpg-sound-pack — file `rpg_sound_pack.zip`
- [80RPG] "80 CC0 RPG SFX" — rubberduck — https://opengameart.org/content/80-cc0-rpg-sfx — file `80-CC0-RPG-SFX_0.zip`
- [SWORD] "20 Sword Sound Effects (Attacks and Clashes)" — StarNinjas — https://opengameart.org/content/20-sword-sound-effects-attacks-and-clashes — files `sword_-_starninjas.zip`, `sword_clash_-_starninjas_0.zip`
- [MELEE] "3 Melee sounds" — remaxim — https://opengameart.org/content/3-melee-sounds — file `melee sounds.zip`
- [WOBBLE] "Level up, power up, Coin get (13 Sounds)" — wobbleboxx — OpenGameArt, file `SoundPack01.zip`
- [MAGIC] "Magic Spell SFX" — JaggedStone — https://opengameart.org/content/magic-spell-sfx — file `magical_1.ogg`
- [HEAL] "Magic Words + Healing Sound Effect" — Spring Spring — https://opengameart.org/content/magic-words-healing-sound-effect — file `health_restore.wav`
- [FANFARE] "Victory Fanfare" — ARoachIFoundOnMyPillow — https://opengameart.org/content/victory-fanfare — file `fanfare1.mp3`

Direct downloads were from `https://opengameart.org/sites/default/files/<file>`
(file names as listed above, URL-escaped where needed).

| File | Source | Original file | Processing / target peak |
|---|---|---|---|
| se_cursor.ogg | [RPG] artisticdude | interface/interface1.wav | trim 0.19 s, peak -6 dB |
| se_confirm.ogg | [RPG] artisticdude | interface/interface2.wav | trim 0.45 s, peak -4 dB |
| se_cancel.ogg | [WOBBLE] wobbleboxx | Downer01.aif (descending) | trim 0.8 s, peak -4 dB |
| se_move.ogg | [RPG] artisticdude | inventory/chainmail1.wav (armour movement) | trim 0.5 s, peak -5 dB |
| se_sword_slash.ogg | [SWORD] StarNinjas | sword.3.ogg | trim 0.62 s, peak -2 dB |
| se_whoosh.ogg | [MELEE] remaxim | sword sound.wav | trim 0.54 s, peak -3 dB |
| se_clash.ogg | [SWORD] StarNinjas | sword_clash.1.ogg | trim 0.95 s, peak -1.5 dB |
| se_hit.ogg | [80RPG] rubberduck (layered) | metal_01.ogg (lowpass 3.5 kHz) + blade_01.ogg (-4 dB) | mix, trim 0.58 s, peak -1.5 dB |
| se_crit.ogg | [SWORD] StarNinjas + [80RPG] rubberduck (layered) | sword_clash.6.ogg + item_gem_01.ogg (highpass 3 kHz, -6 dB, +40 ms) | mix, trim 1.1 s, peak -1.5 dB |
| se_miss.ogg | [SWORD] StarNinjas | sword.6.ogg (air swing) | trim 0.54 s, peak -3 dB |
| se_magic.ogg | [MAGIC] JaggedStone | magical_1.ogg | trim 1.61 s, peak -2.5 dB |
| se_heal.ogg | [HEAL] Spring Spring | health_restore.wav | trim 2.4 s, peak -3 dB |
| se_charge.ogg | [WOBBLE] wobbleboxx | Rise05.aif (rising charge) | trim 1.9 s, peak -3 dB |
| se_cutin.ogg | [WOBBLE] wobbleboxx + [RPG] artisticdude (layered) | Rise01.aif + battle/sword-unsheathe.wav (-5 dB, +60 ms) | mix, trim 1.2 s, peak -2 dB |
| se_levelup.ogg | [WOBBLE] wobbleboxx | Upper01.aif | trim 2.4 s, peak -2.5 dB |
| se_ding.ogg | [80RPG] rubberduck | item_gem_01.ogg | trim 0.25 s, peak -5 dB |
| se_coin.ogg | [80RPG] rubberduck | item_coins_02.ogg | trim 0.62 s, peak -4 dB |
| se_death.ogg | [80RPG] rubberduck | creature_die_01.ogg | trim 1.06 s, peak -2.5 dB |
| se_turn.ogg | [80RPG] rubberduck | misc_01.ogg | trim 0.34 s, peak -4 dB |
| se_fanfare.ogg | [FANFARE] ARoachIFoundOnMyPillow | fanfare1.mp3 | trim 4.6 s, peak -2.5 dB |

## Sizes

26 audio files, 4,871,598 bytes total (4.65 MiB; ≈6.19 MiB as base64).
Largest single BGM is bgm_map.mp3 at 938 KiB (< 1.5 MB).
