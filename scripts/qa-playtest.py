#!/usr/bin/env python3
"""Reusable L2 Playwright QA runner for SRPG-Sword (Ch.08–14+).

Usage:
  python3 scripts/qa-playtest.py --chapter chapter08
  python3 scripts/qa-playtest.py --chapter chapter08 --only=D,E
  python3 scripts/qa-playtest.py --chapter chapter09 --config scripts/qa-configs/chapter09.json

Primitives exported for direct reuse:
  enterBattleFromPrep, ensureIdle, openCommandsAt, runBattle, endTurnWithConfirm, suspendAndReload
"""

import argparse
import json
import re
import subprocess
import time
import urllib.request
from io import BytesIO
from pathlib import Path
from typing import Callable, Optional

from PIL import Image, ImageStat
from playwright.sync_api import Page, sync_playwright

REPO = Path(__file__).resolve().parent.parent
ALL_STEPS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"]


def avg_brightness(png_bytes: bytes) -> float:
    im = Image.open(BytesIO(png_bytes)).convert("L")
    return round(ImageStat.Stat(im).mean[0], 2)


def get_bgm(page: Page) -> dict:
    return page.evaluate(
        """() => ({
            datasetBgm: document.body.dataset.bgm || '',
            datasetTrack: document.body.dataset.bgmTrack || '',
            dbg: (document.getElementById('dbg-bgm-state')?.textContent || '').trim(),
        })"""
    )


def get_state(page: Page) -> Optional[dict]:
    return page.evaluate("() => window.__SRPG_QA__?.getState?.() || null")


def collapse_qa_bar(page: Page) -> None:
    bar = page.locator("#qa-bar")
    if bar.count() == 0:
        return
    if bar.locator("button:has-text('Ch.01')").is_visible():
        bar.locator("button:has-text('🛠 QA')").click(force=True)
        page.wait_for_timeout(150)


def dismiss_dialogue(page: Page, max_clicks: int = 25, use_skip: bool = False) -> None:
    dlg = page.locator("#dialogue")
    for _ in range(max_clicks):
        if not dlg.is_visible():
            break
        if use_skip:
            sk = dlg.locator("button:has-text('SKIP')").first
            if sk.count() > 0 and sk.is_visible():
                sk.click(force=True)
                page.wait_for_timeout(350)
                continue
        dlg.click(position={"x": 640, "y": 620}, force=True)
        page.wait_for_timeout(300)
    close_btn = page.locator("#dialogue button:has-text('關閉')")
    if close_btn.count() > 0 and close_btn.is_visible():
        close_btn.click(force=True)
        page.wait_for_timeout(200)


def ensureIdle(page: Page) -> None:
    """Return battlefield UI cleanly to mode === 'idle' (dismissing confirm/detail/selection)."""
    cfm_no = page.locator("#ux-cfm-no")
    if cfm_no.count() > 0 and cfm_no.is_visible():
        cfm_no.click(force=True)
        page.wait_for_timeout(150)
    if page.locator("#unit-detail").is_visible():
        page.keyboard.press("Escape")
        page.wait_for_timeout(150)
        if page.locator("#unit-detail").is_visible():
            page.locator("#unit-detail").click(position={"x": 10, "y": 10}, force=True)
            page.wait_for_timeout(150)
    for _ in range(3):
        st = get_state(page)
        if st and st.get("mode") == "idle":
            return
        cancel_btn = page.locator("button:has-text('取消')").first
        if cancel_btn.count() > 0 and cancel_btn.is_visible():
            cancel_btn.click(force=True)
        else:
            page.keyboard.press("Escape")
        page.wait_for_timeout(180)


def enterBattleFromPrep(page: Page) -> None:
    """Click #prep-start, clear pre-battle mentor dialogue, wait for Turn 1 banner & idle."""
    page.locator("#prep-start").click(force=True)
    page.wait_for_timeout(900)
    for _ in range(35):
        if page.locator("#dialogue").is_visible():
            dismiss_dialogue(page, max_clicks=12, use_skip=True)
        st = get_state(page)
        if (
            st
            and st.get("mode") == "idle"
            and not page.locator("#dialogue").is_visible()
            and page.locator("#anim-toggle").is_visible()
        ):
            break
        page.wait_for_timeout(350)
    page.wait_for_timeout(1500)
    banner = page.locator("#phase-banner")
    if banner.count() > 0 and banner.is_visible():
        banner.click(force=True)
        page.wait_for_timeout(500)
    collapse_qa_bar(page)


def openCommandsAt(page: Page, x: int, y: int) -> None:
    """Focus (x,y) and double-click tile to enter mode==='move' then open command menu."""
    page.evaluate(f"() => window.__SRPG_QA__.focusTile({x}, {y})")
    page.wait_for_timeout(350)
    pos = page.evaluate(f"() => window.__SRPG_QA__.tileScreenPos({x}, {y})")
    page.mouse.click(pos["x"], pos["y"])
    page.wait_for_timeout(300)
    page.mouse.click(pos["x"], pos["y"])
    page.wait_for_timeout(400)


def runBattle(
    page: Page,
    telemetry: dict,
    attacker_id: str,
    ax: int,
    ay: int,
    target_x: int,
    target_y: int,
    label: str,
    capture_path: Optional[Path] = None,
) -> dict:
    """Move attacker, open forecast, confirm #fc-go, sample brightness & record __battlePerf."""
    ensureIdle(page)
    page.evaluate(f"() => window.__SRPG_QA__.moveUnit('{attacker_id}', {ax}, {ay})")
    openCommandsAt(page, ax, ay)
    atk_btn = page.locator(".cmd-attack, button:has-text('攻擊')").first
    if atk_btn.count() == 0 or not atk_btn.is_visible():
        return {"ok": False, "reason": "no_attack_btn", "mode": (get_state(page) or {}).get("mode")}
    atk_btn.click(force=True)
    page.wait_for_timeout(350)
    page.evaluate(f"() => window.__SRPG_QA__.focusTile({target_x}, {target_y})")
    page.wait_for_timeout(250)
    tpos = page.evaluate(f"() => window.__SRPG_QA__.tileScreenPos({target_x}, {target_y})")
    page.mouse.click(tpos["x"], tpos["y"])
    page.wait_for_timeout(500)
    fc_go = page.locator("#fc-go")
    if fc_go.count() == 0 or not fc_go.is_visible():
        return {"ok": False, "reason": "no_fc_go", "mode": (get_state(page) or {}).get("mode")}
    fc_go.click(force=True)

    samples = []
    captured = False
    battle_bgm = None
    for i in range(90):
        page.wait_for_timeout(120)
        raw = page.screenshot()
        samples.append(avg_brightness(raw))
        st = get_state(page)
        mode_now = st.get("mode") if st else None
        if battle_bgm is None and (mode_now == "battle" or i == 2):
            battle_bgm = get_bgm(page)
            telemetry["bgm_history"].append({"stage": f"battle_{label}", **battle_bgm})
        if capture_path and not captured and ((mode_now == "battle" and i >= 1) or i == 3):
            capture_path.write_bytes(raw)
            captured = True
        if i >= 4 and mode_now == "idle" and not page.locator("#dialogue").is_visible():
            break
    perf = page.evaluate("() => window.__battlePerf || null")
    telemetry["battle_perf"] = [b for b in telemetry["battle_perf"] if b.get("label") != label]
    telemetry["battle_perf"].append({"label": label, "perf": perf})
    telemetry["brightness_samples"] = [b for b in telemetry["brightness_samples"] if b.get("label") != label]
    telemetry["brightness_samples"].append(
        {"label": label, "minAvg": min(samples) if samples else 0, "maxAvg": max(samples) if samples else 0, "count": len(samples)}
    )
    return {"ok": True, "captured": captured, "perf": perf, "minAvg": min(samples) if samples else 0}


def endTurnWithConfirm(page: Page, target_turn: int, max_wait_iters: int = 360) -> None:
    """Click #end-turn, accept #ux-cfm-yes if unacted units exist, wait until target_turn or dialogue."""
    for _ in range(max(1, target_turn)):
        st_cur = get_state(page)
        if st_cur and st_cur.get("turn", 1) >= target_turn:
            break
        ensureIdle(page)
        prev_turn = st_cur.get("turn", 1) if st_cur else 1
        page.locator("#end-turn").click(force=True)
        page.wait_for_timeout(400)
        cfm_yes = page.locator("#ux-cfm-yes")
        if cfm_yes.count() > 0 and cfm_yes.is_visible():
            cfm_yes.click(force=True)
        for _ in range(max_wait_iters):
            page.wait_for_timeout(500)
            st_chk = get_state(page)
            if st_chk and st_chk.get("turn", 1) >= target_turn and page.locator("#dialogue").is_visible():
                return
            if page.locator("#dialogue").is_visible():
                dismiss_dialogue(page, max_clicks=10, use_skip=True)
                continue
            if st_chk and st_chk.get("turn", 1) > prev_turn and st_chk.get("mode") == "idle":
                break


def suspendAndReload(page: Page, chapter_id: str, capture_path: Path) -> dict:
    """Click #suspend-btn, wait for reload + async init(), click #suspend-btn-title, verify restoration."""
    page.locator("#suspend-btn").click(force=True)
    page.wait_for_timeout(1500)
    resume_btn = page.locator("#suspend-btn-title")
    try:
        resume_btn.wait_for(state="visible", timeout=12000)
    except Exception:
        has_key = page.evaluate("() => Boolean(localStorage.getItem('srpg-sword:suspend'))")
        capture_path.write_bytes(page.screenshot())
        return {"resume_btn_visible": False, "has_suspend_key": has_key}
    resume_btn.click(force=True)
    for _ in range(40):
        page.wait_for_timeout(250)
        st_r = get_state(page)
        if st_r and st_r.get("chapterId") == chapter_id and st_r.get("mode") == "idle":
            break
    collapse_qa_bar(page)
    page.wait_for_timeout(400)
    st_resumed = get_state(page)
    terrain_txt = " ".join(page.locator("#terrain-info").all_inner_texts())
    capture_path.write_bytes(page.screenshot())
    return {
        "resume_btn_visible": True,
        "resumed_chapter": st_resumed.get("chapterId") if st_resumed else None,
        "resumed_mode": st_resumed.get("mode") if st_resumed else None,
        "resumed_turn": st_resumed.get("turn") if st_resumed else None,
        "terrain_text": terrain_txt,
        "stale_bridge": "橋" in terrain_txt,
    }


def check_broken_imgs(page: Page) -> list:
    return page.evaluate(
        """() => Array.from(document.querySelectorAll('img'))
            .filter(img => {
                const st = getComputedStyle(img);
                return st.display !== 'none' && st.visibility !== 'hidden' && img.complete && img.naturalWidth === 0;
            })
            .map(img => img.getAttribute('src'))"""
    )


def default_overview_name(chapter_id: str) -> str:
    m = re.search(r"(\d+)$", chapter_id)
    suffix = m.group(1) if m else chapter_id
    return f"ch{suffix}_qa_overview.png"


def jump_to_prep(page: Page, chapter_id: str) -> None:
    page.evaluate(f"() => window.__SRPG_QA__.jumpChapter('{chapter_id}')")
    page.wait_for_timeout(500)
    collapse_qa_bar(page)
    page.locator("#dialogue").wait_for(state="visible", timeout=10000)


def load_or_init_telemetry(telemetry_path: Path, merge: bool) -> dict:
    if merge and telemetry_path.exists():
        data = json.loads(telemetry_path.read_text(encoding="utf-8"))
        data.setdefault("checks", {})
        data.setdefault("bgm_history", [])
        data.setdefault("battle_perf", [])
        data.setdefault("brightness_samples", [])
        data.setdefault("console_errors", [])
        data.setdefault("page_errors", [])
        data.setdefault("http_errors", [])
        data.setdefault("audio_errors", [])
        data.setdefault("broken_imgs", [])
        return data
    return {
        "console_errors": [],
        "page_errors": [],
        "http_errors": [],
        "audio_errors": [],
        "broken_imgs": [],
        "bgm_history": [],
        "battle_perf": [],
        "brightness_samples": [],
        "checks": {},
    }


def print_summary(chapter_id: str, steps: list, telemetry: dict, overview_path: Optional[Path]) -> None:
    ch = telemetry.get("checks", {})
    err_line = (
        f"console={len(telemetry['console_errors'])} "
        f"page={len(telemetry['page_errors'])} "
        f"http={len(telemetry['http_errors'])} "
        f"audio={len(telemetry['audio_errors'])} "
        f"broken_img={len(telemetry['broken_imgs'])} "
        f"audio_res={len(telemetry.get('audio_resources', []))}"
    )
    perf_items = [
        f"{b['label']}:g{b['perf'].get('gateMs')}ms/f{b['perf'].get('firstFrameMs')}ms"
        for b in telemetry.get("battle_perf", [])
        if b.get("perf")
    ]
    min_b = min((b["minAvg"] for b in telemetry.get("brightness_samples", [])), default=None)
    bgm_tracks = []
    for entry in telemetry.get("bgm_history", []):
        t = entry.get("datasetTrack") or entry.get("datasetBgm")
        if t and (not bgm_tracks or bgm_tracks[-1] != t):
            bgm_tracks.append(t)
    sr = ch.get("suspend_reload", {})
    print(f"=== QA SUMMARY: {chapter_id} (steps={','.join(steps)}) ===")
    print(f"errors: {err_line}")
    print(f"perf: {' | '.join(perf_items) if perf_items else 'n/a'} | min_brightness={min_b}")
    print(f"bgm: {' -> '.join(bgm_tracks)}")
    print(f"shop_ok: {ch.get('shop_ok')} | forge_ok: {ch.get('forge_ok')} | detail_ok: {ch.get('detail_ok')}")
    print(
        f"battle_on: melee={ch.get('battle_melee_on', {}).get('ok')} "
        f"ranged={ch.get('battle_ranged_on', {}).get('ok')} "
        f"arrowHit={ch.get('bow_has_arrowHit')} clash={ch.get('bow_has_clash')}"
    )
    print(
        f"events: talk={ch.get('talk_ok')} villages={ch.get('visitedVillages')} "
        f"reinforce={ch.get('reinforce_ok')} (turn={ch.get('reinforce_turn')})"
    )
    print(
        f"closing: result_ok={ch.get('result_ok')} "
        f"anim_off={ch.get('battle_melee_off', {}).get('ok')} "
        f"fullscreen_ok={ch.get('fullscreen_btn_ok')}"
    )
    print(
        f"suspend: visible={sr.get('resume_btn_visible')} "
        f"chapter={sr.get('resumed_chapter')} mode={sr.get('resumed_mode')} "
        f"stale_bridge={sr.get('stale_bridge')}"
    )
    if overview_path:
        print(f"overview: {overview_path}")


def parse_args() -> argparse.Namespace:
    ap = argparse.ArgumentParser(description="Reusable L2 Playwright QA runner for SRPG-Sword")
    ap.add_argument("--chapter", required=True, help="Chapter ID, e.g. chapter08")
    ap.add_argument("--config", help="Path to chapter QA config JSON (default scripts/qa-configs/<chapter>.json)")
    ap.add_argument("--only", help="Comma-separated steps to run, e.g. D,E (merges telemetry)")
    ap.add_argument("--out-dir", help="Output directory for PNGs & telemetry.json")
    ap.add_argument("--overview", help="Output path for composed chXX_qa_overview.png")
    ap.add_argument("--port", type=int, default=4173, help="Local preview server port")
    ap.add_argument("--no-compose", action="store_true", help="Skip compose-qa-overview.mjs")
    return ap.parse_args()


def main() -> None:
    args = parse_args()
    chapter_id = args.chapter
    cfg_path = Path(args.config) if args.config else REPO / "scripts" / "qa-configs" / f"{chapter_id}.json"
    cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
    out_dir = Path(args.out_dir) if args.out_dir else Path("/tmp/srpg-qa") / chapter_id
    out_dir.mkdir(parents=True, exist_ok=True)
    overview_path = Path(args.overview) if args.overview else out_dir / default_overview_name(chapter_id)
    steps = [s.strip().upper() for s in args.only.split(",") if s.strip()] if args.only else list(ALL_STEPS)
    unknown = [s for s in steps if s not in ALL_STEPS]
    if unknown:
        raise ValueError(f"Unknown steps: {unknown} (expected subset of {ALL_STEPS})")

    telemetry_path = out_dir / "telemetry.json"
    telemetry = load_or_init_telemetry(telemetry_path, merge=bool(args.only))
    if not args.only:
        for old_f in out_dir.glob("qa_*.png"):
            old_f.unlink(missing_ok=True)

    url = f"http://localhost:{args.port}/?qa=1"
    server = subprocess.Popen(
        ["npm", "run", "preview", "--", "--port", str(args.port), "--strictPort"],
        cwd=str(REPO),
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )

    try:
        for _ in range(40):
            try:
                urllib.request.urlopen(f"http://localhost:{args.port}/", timeout=1).read()
                break
            except Exception:
                time.sleep(0.25)
        else:
            raise RuntimeError(f"preview server failed to start on :{args.port}")

        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path="/usr/bin/google-chrome",
                headless=True,
                args=[
                    "--use-gl=angle",
                    "--use-angle=swiftshader",
                    "--enable-webgl",
                    "--ignore-gpu-blocklist",
                    "--no-sandbox",
                ],
            )
            context = browser.new_context(viewport={"width": 1280, "height": 720})
            page = context.new_page()

            run_errors = {"console": [], "page": [], "http": []}
            page.on("console", lambda m: run_errors["console"].append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: run_errors["page"].append(str(e)))
            page.on(
                "response",
                lambda r: run_errors["http"].append({"status": r.status, "url": r.url}) if r.status >= 400 else None,
            )
            page.add_init_script(
                """() => {
                    window.__qaAudioErrors = [];
                    window.addEventListener('srpg-audio-error', (e) => window.__qaAudioErrors.push(e.detail || String(e)));
                }"""
            )

            page.goto(url, wait_until="networkidle", timeout=30000)
            page.wait_for_timeout(1200)
            page.mouse.click(640, 360)
            page.wait_for_timeout(400)
            if "A" in steps:
                telemetry["bgm_history"].append({"stage": "title", **get_bgm(page)})

            jump_to_prep(page, chapter_id)

            # A: Opening cutscene
            if "A" in steps:
                page.wait_for_timeout(3000)
                page.locator("#dialogue").click(position={"x": 640, "y": 620}, force=True)
                page.wait_for_timeout(500)
                telemetry["bgm_history"].append({"stage": "opening_line1", **get_bgm(page)})
                page.screenshot(path=str(out_dir / "qa_a_opening_cutscene.png"))
                hints = cfg.get("openingLine2Hint", [])
                for _ in range(5):
                    txt = page.locator("#dialogue").inner_text()
                    if hints and any(h in txt for h in hints):
                        page.wait_for_timeout(1800)
                        break
                    page.locator("#dialogue").click(position={"x": 640, "y": 620}, force=True)
                    page.wait_for_timeout(800)
                telemetry["bgm_history"].append({"stage": "opening_line2", **get_bgm(page)})
                page.screenshot(path=str(out_dir / "qa_a2_opening_plains.png"))
                telemetry["broken_imgs"].extend(check_broken_imgs(page))

            dismiss_dialogue(page, max_clicks=15, use_skip=True)
            page.locator("#prep").wait_for(state="visible", timeout=10000)
            page.wait_for_timeout(400)

            # B: Prep Hall Shop & Forge
            if "B" in steps:
                telemetry["bgm_history"].append({"stage": "prep", **get_bgm(page)})
                page.locator('#prep-tabs button[data-tab="shop"]').click(force=True)
                page.wait_for_timeout(400)
                shop_txt = page.locator("#prep-body").inner_text()
                must_have = cfg.get("shopMustHave", [])
                must_forbid = cfg.get("shopMustForbid", [])
                telemetry["checks"]["shop_ok"] = (
                    all(k in shop_txt for k in must_have) and not any(k in shop_txt for k in must_forbid)
                )
                page.screenshot(path=str(out_dir / "qa_b_prep_shop_forge.png"))
                telemetry["broken_imgs"].extend(check_broken_imgs(page))
                forge_btn = page.locator('#prep-tabs button[data-tab="forge"]')
                if forge_btn.count() > 0:
                    forge_btn.click(force=True)
                    page.wait_for_timeout(350)
                    synth = page.locator("#prep-body button:has-text('合成')").first
                    if synth.count() > 0 and synth.is_visible():
                        synth.click(force=True)
                        page.wait_for_timeout(300)
                    ftxt = page.locator("#prep-body").inner_text()
                    telemetry["checks"]["forge_ok"] = all(k in ftxt for k in cfg.get("forgeMustHave", []))
                    page.screenshot(path=str(out_dir / "qa_b2_prep_forge.png"))

            need_map = any(s in steps for s in ["C", "D", "E", "F", "G", "H", "I", "J"])
            if need_map:
                enterBattleFromPrep(page)
                ensureIdle(page)
                if "C" in steps:
                    telemetry["bgm_history"].append({"stage": "map_player", **get_bgm(page)})

            # C: Map overview
            if "C" in steps:
                fx, fy = cfg.get("mapFocus", [10, 10])
                page.evaluate(f"() => window.__SRPG_QA__.focusTile({fx}, {fy})")
                page.wait_for_timeout(450)
                page.screenshot(path=str(out_dir / "qa_c_map_overview.png"))

            # D: Unit Detail
            if "D" in steps and cfg.get("detailUnit"):
                du = cfg["detailUnit"]
                page.evaluate(f"() => window.__SRPG_QA__.focusTile({du['x']}, {du['y']})")
                page.wait_for_timeout(350)
                pos = page.evaluate(f"() => window.__SRPG_QA__.tileScreenPos({du['x']}, {du['y']})")
                page.mouse.click(pos["x"], pos["y"])
                page.wait_for_timeout(450)
                dbtn = page.locator("#uc-detail-btn")
                if dbtn.count() > 0 and dbtn.is_visible():
                    dbtn.click(force=True)
                    page.wait_for_timeout(450)
                    dtxt = page.locator("#unit-detail").inner_text()
                    telemetry["checks"]["detail_ok"] = (
                        all(k in dtxt for k in du.get("mustHave", []))
                        and not any(k in dtxt for k in du.get("mustNotHave", []))
                    )
                    page.screenshot(path=str(out_dir / "qa_d_unit_detail.png"))
                else:
                    telemetry["checks"]["detail_ok"] = False
                ensureIdle(page)

            # E: Anim ON melee + ranged consecutive battles
            if "E" in steps and cfg.get("meleeBattle"):
                mb = cfg["meleeBattle"]
                telemetry["checks"]["anim_initially_on"] = "ON" in page.locator("#anim-toggle").inner_text()
                telemetry["checks"]["battle_melee_on"] = runBattle(
                    page, telemetry, mb["attacker"], mb["ax"], mb["ay"], mb["tx"], mb["ty"],
                    "melee_on", out_dir / "qa_e_battle_2w_anim.png",
                )
                page.wait_for_timeout(600)
                telemetry["bgm_history"].append({"stage": "after_melee_map", **get_bgm(page)})

                st_mid = get_state(page)
                player_ids = [u["charId"] for u in st_mid["units"] if u["faction"] == "player" and u["alive"]]
                bow_char = next((cid for cid in cfg.get("rangedCandidates", []) if cid in player_ids), None)
                sfx_idx = page.evaluate("() => (window.__SRPG_QA_SFX__ || []).length")
                if bow_char:
                    occ = {(u["x"], u["y"]) for u in st_mid["units"] if u["alive"]}
                    tgt = next(
                        (
                            u for u in st_mid["units"]
                            if u["faction"] == "enemy" and u["alive"]
                            and not (u["x"] == mb["tx"] and u["y"] == mb["ty"])
                            and u["charId"] in ("soldier", "enemy_archer", "enemy_mage")
                        ),
                        None,
                    )
                    if tgt:
                        spots = [
                            (tgt["x"], tgt["y"] + 2), (tgt["x"] - 2, tgt["y"]),
                            (tgt["x"] + 2, tgt["y"]), (tgt["x"] - 1, tgt["y"] + 1), (tgt["x"] + 1, tgt["y"] + 1),
                        ]
                        spot = next((c for c in spots if 0 <= c[0] < 30 and 0 <= c[1] < 20 and c not in occ), None)
                        if spot:
                            telemetry["checks"]["battle_ranged_on"] = runBattle(
                                page, telemetry, bow_char, spot[0], spot[1], tgt["x"], tgt["y"],
                                f"ranged_{bow_char}", out_dir / "qa_e2_battle_ranged.png",
                            )
                page.wait_for_timeout(500)
                bow_sfx = page.evaluate("() => window.__SRPG_QA_SFX__ || []")[sfx_idx:]
                telemetry["checks"]["bow_has_arrowHit"] = "arrowHit" in bow_sfx
                telemetry["checks"]["bow_has_clash"] = "clash" in bow_sfx

            # F: Special talk event + village visit
            if "F" in steps:
                te = cfg.get("talkEvent")
                if te:
                    ensureIdle(page)
                    page.evaluate(f"() => window.__SRPG_QA__.moveUnit('{te['actor']}', {te['ax']}, {te['ay']})")
                    openCommandsAt(page, te["ax"], te["ay"])
                    talk_btn = page.locator("button:has-text('對話')").first
                    if talk_btn.count() > 0 and talk_btn.is_visible():
                        talk_btn.click(force=True)
                        page.wait_for_timeout(1200)
                        if page.locator("#dialogue").is_visible():
                            hint = te.get("dialogueHint", "")
                            for _ in range(5):
                                if hint and hint in page.locator("#dialogue").inner_text():
                                    page.wait_for_timeout(1800)
                                    break
                                page.locator("#dialogue").click(position={"x": 640, "y": 620}, force=True)
                                page.wait_for_timeout(850)
                            page.screenshot(path=str(out_dir / "qa_f_special_event_talk.png"))
                            dismiss_dialogue(page, max_clicks=10, use_skip=True)
                    st_t = get_state(page)
                    flag_key = te.get("flagKey")
                    telemetry["checks"]["talk_ok"] = bool((st_t.get("flags") or {}).get(flag_key)) if flag_key else True

                vl = cfg.get("village")
                if vl:
                    ensureIdle(page)
                    page.evaluate(f"() => window.__SRPG_QA__.moveUnit('{vl['actor']}', {vl['x']}, {vl['y']})")
                    openCommandsAt(page, vl["x"], vl["y"])
                    vbtn = page.locator("button:has-text('拜訪')").first
                    if vbtn.count() > 0 and vbtn.is_visible():
                        vbtn.click(force=True)
                        page.wait_for_timeout(700)
                        if page.locator("#dialogue").is_visible():
                            dismiss_dialogue(page, max_clicks=6, use_skip=True)
                    telemetry["checks"]["visitedVillages"] = (get_state(page) or {}).get("visitedVillages", [])

            # G: Advance turns to reinforcement turn
            if "G" in steps and cfg.get("reinforce"):
                rf = cfg["reinforce"]
                endTurnWithConfirm(page, rf["targetTurn"])
                st_rf = get_state(page) or {}
                telemetry["checks"]["reinforce_turn"] = st_rf.get("turn")
                telemetry["checks"]["reinforce_ok"] = any(
                    u["charId"] == rf["expectedUnitId"] for u in st_rf.get("units", [])
                )
                if page.locator("#dialogue").is_visible():
                    page.wait_for_timeout(1800)
                    page.screenshot(path=str(out_dir / "qa_g_turn_reinforce_ai.png"))
                    dismiss_dialogue(page, max_clicks=12, use_skip=True)
                else:
                    page.screenshot(path=str(out_dir / "qa_g_turn_reinforce_ai.png"))
                for _ in range(120):
                    st_w = get_state(page)
                    if st_w and st_w.get("mode") == "idle" and not page.locator("#dialogue").is_visible():
                        break
                    if page.locator("#dialogue").is_visible():
                        dismiss_dialogue(page, max_clicks=10, use_skip=True)
                    page.wait_for_timeout(500)
                banner = page.locator("#phase-banner")
                if banner.count() > 0 and banner.is_visible():
                    banner.click(force=True)
                    page.wait_for_timeout(400)
                page.evaluate(f"() => window.__SRPG_QA__.focusTile({rf['focusX']}, {rf['focusY']})")
                page.wait_for_timeout(450)
                page.screenshot(path=str(out_dir / "qa_g2_turn3_map.png"))
                telemetry["bgm_history"].append({"stage": f"turn{rf['targetTurn']}_map", **get_bgm(page)})

            # H: Ending cutscene & victory settlement
            if "H" in steps:
                for _ in range(60):
                    st_h = get_state(page)
                    if st_h and st_h.get("mode") == "idle" and not page.locator("#dialogue").is_visible():
                        break
                    page.wait_for_timeout(500)
                ensureIdle(page)
                page.evaluate("() => window.__SRPG_QA__.winChapter()")
                page.wait_for_timeout(1500)
                if page.locator("#dialogue").is_visible():
                    page.screenshot(path=str(out_dir / "qa_h_ending_cutscene.png"))
                    telemetry["bgm_history"].append({"stage": "ending_dialogue", **get_bgm(page)})
                    dismiss_dialogue(page, max_clicks=15, use_skip=True)
                page.locator("#result").wait_for(state="visible", timeout=12000)
                page.wait_for_timeout(500)
                telemetry["bgm_history"].append({"stage": "victory_result", **get_bgm(page)})
                telemetry["checks"]["result_ok"] = "勝利" in page.locator("#result").inner_text()
                page.screenshot(path=str(out_dir / "qa_h2_result.png"))

            # I: Animation OFF quick battle + Mobile 844x390 + Fullscreen
            if "I" in steps:
                if "H" in steps:
                    jump_to_prep(page, chapter_id)
                    dismiss_dialogue(page, max_clicks=15, use_skip=True)
                    page.locator("#prep").wait_for(state="visible", timeout=12000)
                    enterBattleFromPrep(page)
                ensureIdle(page)
                page.locator("#anim-toggle").click(force=True)
                page.wait_for_timeout(200)
                st_i = get_state(page) or {}
                tgt_i = next(
                    (u for u in st_i.get("units", []) if u["faction"] == "enemy" and u["alive"] and u["charId"] == "soldier"),
                    None,
                )
                if tgt_i:
                    telemetry["checks"]["battle_melee_off"] = runBattle(
                        page, telemetry, cfg.get("meleeBattle", {}).get("attacker", "kai"),
                        tgt_i["x"], tgt_i["y"] + 1, tgt_i["x"], tgt_i["y"], "melee_off", None,
                    )
                page.locator("#anim-toggle").click(force=True)
                ensureIdle(page)
                page.set_viewport_size({"width": 844, "height": 390})
                mx, my = cfg.get("mobileFocus", [10, 10])
                page.evaluate(f"() => window.__SRPG_QA__.focusTile({mx}, {my})")
                page.wait_for_timeout(450)
                try:
                    page.locator("#fullscreen-btn").click(force=True)
                    page.wait_for_timeout(250)
                    telemetry["checks"]["fullscreen_btn_ok"] = True
                except Exception as ex:
                    telemetry["checks"]["fullscreen_btn_ok"] = str(ex)
                page.screenshot(path=str(out_dir / "qa_i_anim_off_and_mobile.png"))
                page.set_viewport_size({"width": 1280, "height": 720})
                ensureIdle(page)

            # Dump telemetry BEFORE suspend reload!
            audio_errs = page.evaluate("() => window.__qaAudioErrors || []")
            telemetry["console_errors"] = run_errors["console"] if not args.only else sorted(set(telemetry["console_errors"] + run_errors["console"]))
            telemetry["page_errors"] = run_errors["page"] if not args.only else sorted(set(telemetry["page_errors"] + run_errors["page"]))
            telemetry["http_errors"] = run_errors["http"] if not args.only else telemetry["http_errors"] + run_errors["http"]
            telemetry["audio_errors"] = audio_errs if not args.only else sorted(set(telemetry["audio_errors"] + audio_errs))
            res_entries = page.evaluate(
                "() => performance.getEntriesByType('resource').map(r => r.name).filter(n => n.includes('/assets/audio/'))"
            )
            telemetry["audio_resources"] = sorted(set(telemetry.get("audio_resources", []) + [u.split("/assets/audio/")[-1] for u in res_entries]))
            telemetry["broken_imgs"] = sorted(set(telemetry["broken_imgs"] + check_broken_imgs(page)))
            telemetry_path.write_text(json.dumps(telemetry, ensure_ascii=False, indent=2), encoding="utf-8")

            # J: Suspend & Reload (LAST STEP!)
            if "J" in steps:
                telemetry["checks"]["suspend_reload"] = suspendAndReload(
                    page, chapter_id, out_dir / "qa_j_suspend_reload.png"
                )
                telemetry_path.write_text(json.dumps(telemetry, ensure_ascii=False, indent=2), encoding="utf-8")

            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()

    composed = None
    if not args.no_compose:
        subprocess.run(
            [
                "node",
                str(REPO / "scripts" / "compose-qa-overview.mjs"),
                "--chapter", chapter_id,
                "--config", str(cfg_path),
                "--qa-dir", str(out_dir),
                "--out", str(overview_path),
            ],
            cwd=str(REPO),
            check=True,
            stdout=subprocess.DEVNULL,
        )
        composed = overview_path

    print_summary(chapter_id, steps, telemetry, composed)


if __name__ == "__main__":
    main()
