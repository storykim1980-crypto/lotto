#!/usr/bin/env python3
"""
Update data/numbers3.json, data/numbers4.json, CSV exports, and assets/numbers-fallback.js.
Fetches official public backnumber tables from Rakuten Takarakuji (Draw #1 Oct 1994 to latest).
"""
from __future__ import annotations

import argparse
import concurrent.futures
import csv
import datetime as dt
import json
import re
import time
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
DATA_DIR.mkdir(exist_ok=True)

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "ja,en;q=0.8",
}


def as_int(v: str) -> int:
    digits = re.sub(r"[^\d]", "", str(v or ""))
    return int(digits) if digits else 0


def norm_date(s: str) -> str:
    m = re.match(r"\s*(\d{4})[/-](\d{1,2})[/-](\d{1,2})\s*$", str(s))
    if not m:
        return str(s).strip()
    return f"{int(m.group(1))}/{int(m.group(2))}/{int(m.group(3))}"


def fetch_html(url: str, retries: int = 3) -> str:
    last_err: Exception | None = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=15) as resp:
                return resp.read().decode("utf-8", errors="ignore")
        except Exception as exc:
            last_err = exc
            time.sleep(0.4 * (attempt + 1))
    raise RuntimeError(f"Failed {url}: {last_err}")


def parse_rakuten_tables(html: str, digits_len: int) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    tables = re.findall(r'<table[^>]*class="[^"]*tblNumberGuid[^"]*"[^>]*>(.*?)</table>', html, flags=re.DOTALL)
    for tbl in tables:
        dm = re.search(r"第(\d+)回", tbl)
        if not dm:
            continue
        draw = int(dm.group(1))
        datem = re.search(r"抽せん日</th>\s*<td[^>]*>\s*([^<]+?)\s*</td>", tbl)
        numm = re.search(r"当せん番号</th>\s*<td[^>]*>\s*(\d{" + str(digits_len) + r"})\s*</td>", tbl)
        if not datem or not numm:
            continue
        date_str = norm_date(datem.group(1))
        number_str = numm.group(1).zfill(digits_len)

        def extract_tier(label: str) -> tuple[int, int]:
            pat = re.escape(label) + r"</th>\s*<td[^>]*>\s*([^<]*)\s*</td>\s*<td[^>]*>\s*([^<]*)\s*</td>"
            tm = re.search(pat, tbl)
            if not tm:
                return 0, 0
            return as_int(tm.group(1)), as_int(tm.group(2))

        st_w, st_p = extract_tier("ストレート")
        bx_w, bx_p = extract_tier("ボックス")
        ss_w, ss_p = extract_tier("セット（ストレート）")
        sb_w, sb_p = extract_tier("セット（ボックス）")
        prizes: dict[str, int] = {"straight": st_p, "box": bx_p, "setStraight": ss_p, "setBox": sb_p}
        winners: dict[str, int] = {"straight": st_w, "box": bx_w, "setStraight": ss_w, "setBox": sb_w}
        if digits_len == 3:
            mn_w, mn_p = extract_tier("ミニ")
            prizes["mini"] = mn_p
            winners["mini"] = mn_w

        rows.append({
            "draw": draw,
            "date": date_str,
            "num": number_str,
            "winners": winners,
            "prizes": prizes,
        })
    return rows


def month_slugs_since(start_year: int, start_month: int) -> list[str]:
    today = dt.date.today()
    y, m = start_year, start_month
    slugs = []
    while (y, m) <= (today.year, today.month):
        slugs.append(f"{y:04d}{m:02d}")
        m += 1
        if m == 13:
            m = 1
            y += 1
    return slugs


def recent_month_slugs(months: int) -> list[str]:
    today = dt.date.today()
    y, m = today.year, today.month
    slugs = []
    for _ in range(months):
        slugs.append(f"{y:04d}{m:02d}")
        m -= 1
        if m == 0:
            m = 12
            y -= 1
    return slugs


def update_game(kind: str, digits_len: int, slugs: list[str], workers: int = 12) -> list[dict[str, Any]]:
    json_path = DATA_DIR / f"{kind}.json"
    csv_path = DATA_DIR / f"{kind}.csv"
    existing: list[dict[str, Any]] = json.loads(json_path.read_text(encoding="utf-8")) if json_path.exists() else []
    by_draw: dict[int, dict[str, Any]] = {}
    for r in existing:
        r.pop("digits", None)
        by_draw[int(r["draw"])] = r

    urls = [f"https://takarakuji.rakuten.co.jp/backnumber/{kind}/"] + [
        f"https://takarakuji.rakuten.co.jp/backnumber/{kind}/{slug}/" for slug in slugs
    ]

    failed = 0
    def fetch_and_parse(url: str) -> list[dict[str, Any]]:
        html = fetch_html(url)
        return parse_rakuten_tables(html, digits_len)

    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as ex:
        fut_map = {ex.submit(fetch_and_parse, u): u for u in urls}
        for fut in concurrent.futures.as_completed(fut_map):
            u = fut_map[fut]
            try:
                for row in fut.result():
                    by_draw[row["draw"]] = row
            except Exception as exc:
                failed += 1
                print(f"[{kind}] error {u}: {exc}")

    merged = sorted(by_draw.values(), key=lambda r: r["draw"])
    # Compact JSON keeps 7,134 draws super lean & fast to load
    json_path.write_text(json.dumps(merged, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    fieldnames = ["draw", "date", "num", "straight_winners", "straight_prize", "box_winners", "box_prize", "set_straight_winners", "set_straight_prize", "set_box_winners", "set_box_prize"]
    if digits_len == 3:
        fieldnames += ["mini_winners", "mini_prize"]
    with csv_path.open("w", encoding="utf-8", newline="") as fp:
        w = csv.writer(fp)
        w.writerow(fieldnames)
        for r in merged:
            row_out = [
                r["draw"], r["date"], r["num"],
                r["winners"]["straight"], r["prizes"]["straight"],
                r["winners"]["box"], r["prizes"]["box"],
                r["winners"]["setStraight"], r["prizes"]["setStraight"],
                r["winners"]["setBox"], r["prizes"]["setBox"],
            ]
            if digits_len == 3:
                row_out += [r["winners"].get("mini", 0), r["prizes"].get("mini", 0)]
            w.writerow(row_out)

    expected = merged[-1]["draw"] if merged else 0
    missing = expected - len(merged)
    print(f"[{kind}] saved {len(merged)} draws (#{merged[0]['draw']}..#{merged[-1]['draw']}, missing={missing}, failed_urls={failed}, json={json_path.stat().st_size:,}B)")
    return merged


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--backfill", type=int, default=2, help="Recent months to fetch")
    parser.add_argument("--full", action="store_true", help="Backfill all months from 1994/10 to present")
    args = parser.parse_args()

    slugs = month_slugs_since(1994, 10) if args.full else recent_month_slugs(args.backfill)
    print(f"Fetching {len(slugs)} monthly archives per game...")
    n3 = update_game("numbers3", 3, slugs)
    n4 = update_game("numbers4", 4, slugs)

    meta = {
        "updatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
        "numbers3": {"count": len(n3), "firstDraw": n3[0]["draw"], "firstDate": n3[0]["date"], "latestDraw": n3[-1]["draw"], "latestDate": n3[-1]["date"], "latestNum": n3[-1]["num"]},
        "numbers4": {"count": len(n4), "firstDraw": n4[0]["draw"], "firstDate": n4[0]["date"], "latestDraw": n4[-1]["draw"], "latestDate": n4[-1]["date"], "latestNum": n4[-1]["num"]},
    }
    (DATA_DIR / "numbers_last_updated.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")

    # Keep lightweight 500-draw offline fallback (full 7,134 draws load live from data/numbers*.json)
    fallback_js = ROOT / "assets" / "numbers-fallback.js"
    if fallback_js.parent.exists():
        fallback_js.write_text(
            "window.NUMBERS_FALLBACK_DATA=" + json.dumps({"numbers3": n3[-500:], "numbers4": n4[-500:]}, ensure_ascii=False, separators=(",", ":")) + ";\n",
            encoding="utf-8",
        )
    print(json.dumps(meta, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
