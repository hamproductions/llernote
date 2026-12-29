"""Walks through New Year, a shared MyPick grid and a festival bingo card. look.py <dist> <out> <port>"""
import json
import subprocess
import sys
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

dist, out, port = Path(sys.argv[1]).resolve(), Path(sys.argv[2]), int(sys.argv[3])
out.mkdir(parents=True, exist_ok=True)
BASE = "https://hamproductions.github.io/llernote" if sys.argv[1] == "published" else f"http://localhost:{port}/llernote"
shows = {p["id"]: p for p in json.loads(Path("data/performance-info.json").read_text())}


class Site(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        path = path.split("?")[0].split("#")[0].removeprefix("/llernote")
        file = dist / path.strip("/")
        return str(file / "index.html" if file.is_dir() else file)

    def log_message(self, *_):
        pass


server = ThreadingHTTPServer(("localhost", port), Site)
threading.Thread(target=server.serve_forever, daemon=True).start()


def main(p):
    browser = p.chromium.launch(channel="chrome", args=["--no-sandbox"])
    blocked = []

    def open_page(path, now, storage, lang="en", zone="Asia/Tokyo"):
        context = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale=lang, timezone_id=zone, service_workers="block")
        context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(BASE) and route.request.method == "GET" else (blocked.append(f"{route.request.method} {route.request.url[:60]}"), route.abort()))
        page = context.new_page()
        page.set_default_timeout(20_000)
        page.on("pageerror", lambda e: print("  PAGE ERROR", str(e)[:200]))
        page.clock.install(time=now)
        page.add_init_script(f"if (!localStorage.getItem('seeded')) {{ for (const [k, v] of Object.entries({json.dumps({**storage, 'i18nextLng': lang, 'seeded': '1'})})) localStorage.setItem(k, v); }}")
        page.goto(f"{BASE}{path}")
        return page

    def solve(page):
        show = shows[json.loads(page.evaluate("localStorage.getItem('llernote-setlistdle-v2')"))["targetId"]]
        box = page.get_by_role("textbox").or_(page.get_by_role("combobox")).last
        box.fill(f"{show['tourName']} {show.get('performanceName') or ''}".strip())
        page.clock.run_for(800)
        page.get_by_text(show["date"]).first.click()
        page.clock.run_for(800)

    def puzzle(page):
        number = page.locator("text=/^#2\\d\\d$/").first.inner_text()
        stats = json.loads(page.evaluate("localStorage.getItem('llernote-setlistdle-stats-v1')"))
        state = json.loads(page.evaluate("localStorage.getItem('llernote-setlistdle-v2')"))["status"]
        return f"puzzle {number}, {state}, streak {stats['streak']}"

    def next_morning(page, day):
        page.clock.set_system_time(f"{day}T09:00:00+09:00")
        page.evaluate("document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus'))")
        page.clock.run_for(1500)

    def new_year(lang):
        stats = {"streak": 6, "max": 6, "played": 6, "wins": 6, "lastPlayedDate": "2026-12-30"}
        page = open_page("/setlistdle", "2026-12-31T21:00:00+09:00", {"llernote-setlistdle-stats-v1": json.dumps(stats)}, lang)
        page.locator("text=/^#2\\d\\d$/").first.wait_for()
        solve(page)
        print(f" {lang} 31 December, solved:", puzzle(page))
        page.evaluate("scrollTo(0, 0)")
        page.wait_for_timeout(700)
        page.screenshot(path=str(out / f"newyear-{lang}-1-dec31.png"))
        next_morning(page, "2027-01-01")
        print(f" {lang} 1 January, same tab:", puzzle(page))
        page.evaluate("scrollTo(0, 0)")
        page.wait_for_timeout(700)
        page.screenshot(path=str(out / f"newyear-{lang}-2-jan1.png"))
        if "playing" in puzzle(page):
            solve(page)
            print(f" {lang} 1 January, solved:", puzzle(page))
        next_morning(page, "2027-01-02")
        page.reload()
        page.locator("text=/^#2\\d\\d$/").first.wait_for()
        page.clock.run_for(800)
        solve(page)
        print(f" {lang} 2 January, page opened anew and solved:", puzzle(page))
        page.context.close()

    def unfinished():
        page = open_page("/setlistdle", "2026-12-31T23:58:00+09:00", {}, "ja")
        page.locator("text=/^#2\\d\\d$/").first.wait_for()
        box = page.get_by_role("textbox").or_(page.get_by_role("combobox")).last
        box.fill("2nd")
        page.clock.run_for(800)
        page.keyboard.press("Enter")
        page.clock.run_for(5 * 60_000)
        page.evaluate("scrollTo(0, 0)")
        page.wait_for_timeout(700)
        page.screenshot(path=str(out / "midnight-while-playing.png"))
        state = json.loads(page.evaluate("localStorage.getItem('llernote-setlistdle-v2')"))
        print(" started at 23:58, five minutes later:", page.locator("text=/^#2\\d\\d$/").first.inner_text(), "guesses", len(state["guesses"]))
        page.context.close()

    def calendar():
        page = open_page("/calendar?tab=upcoming", "2026-12-31T21:00:00+09:00", {})
        page.get_by_text("Upcoming Events").first.wait_for()
        page.clock.run_for(800)
        first = lambda: page.locator("main").inner_text().split("Timeline", 1)[-1].replace("\n", " ")[:90]
        print(" upcoming on 31 December:", first())
        next_morning(page, "2027-01-01")
        print(" upcoming on 1 January, same tab:", first())
        page.context.close()

    def mypick(lang):
        picks = {"cells": {"series:1|member": "1", "series:2|member": "13", "series:1|slot:song": "1", "series:2|slot:song": "100", "series:3|slot:event": "757"}, "updatedAt": "2026-12-01T00:00:00Z"}
        page = open_page("/mypick?d=3~a133-a134~y2026s-y2025s~", "2026-12-29T12:00:00+09:00", {"llernote-mypick": json.dumps(picks)}, lang)
        page.clock.run_for(2500)
        own = lambda: len(json.loads(page.evaluate("localStorage.getItem('llernote-mypick')"))["cells"])
        print(f" {lang} my picks after opening a friend's link:", own(), "of 5")
        page.wait_for_timeout(700)
        page.screenshot(path=str(out / f"mypick-{lang}-1-link.png"))
        take = page.get_by_role("button", name="Make your own" if lang == "en" else "自分のMyPickを作る")
        if take.count():
            take.click()
            page.clock.run_for(800)
            page.get_by_role("button", name="Slots" if lang == "en" else "スロット").click()
            page.clock.run_for(1200)
            slots = json.loads(page.evaluate("localStorage.getItem('llernote-mypick-slots')"))["slots"]
            print(f" {lang} after taking the friend's grid, slots:", [(s["name"], len(s["cells"])) for s in slots])
            page.wait_for_timeout(700)
            page.screenshot(path=str(out / f"mypick-{lang}-2-slots.png"))
        page.context.close()

    def bingo():
        setlist = json.loads(Path("data/performance-setlists.json").read_text())["756"]
        songs = list(dict.fromkeys(i["songId"] for i in setlist["items"] if i.get("songId")))[:24]
        card = {"v": 1, "performanceId": "-819", "freeIndex": 12, "cells": songs[:12] + [None] + songs[12:]}
        page = open_page("/bingo", "2026-12-29T12:00:00+09:00", {"llernote:bingo:v1": json.dumps(card), "llernote:bingo:v1:grids": json.dumps({"5": card})})
        page.locator("[data-bingo-cell]").first.wait_for()
        page.clock.run_for(1500)
        print(" card for February 2027, squares ticked:", page.locator("[data-hit]").count(), "of 25")
        page.wait_for_timeout(700)
        page.screenshot(path=str(out / "bingo-february.png"))
        page.context.close()

    for step in (lambda: new_year("ja"), lambda: new_year("en"), unfinished, calendar, lambda: mypick("ja"), lambda: mypick("en"), bingo):
        try:
            step()
        except Exception as error:
            print("  STEP FAILED", type(error).__name__, str(error)[:400])
    print(" blocked requests:", sorted(set(b.split("?")[0] for b in blocked))[:8])
    browser.close()


with sync_playwright() as p:
    main(p)
print("LOOKED AT", dist)
