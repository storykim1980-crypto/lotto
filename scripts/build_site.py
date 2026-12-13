#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Build static deploy folder for Cloudflare Pages.

Only public files are copied to ./public so internal docs, updater scripts,
GitHub workflow files, and notes are not served as website assets.

빌드 내용:
  - index.html + 정책/안내 페이지 7개 (애드센스 심사 대응)
  - data/ (results.json / results.csv / last_updated.json)
  - ads.txt (Google AdSense 게시자 확인용 — 필수, 루트에 위치해야 함)
  - robots.txt / sitemap.xml / _headers
"""
from __future__ import annotations

import shutil
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
DOMAIN = "https://miniloto-navi.com"

# 공개할 HTML 페이지 목록 (메인 + 정책/안내) — 사이트맵에 포함
PAGES = [
    ("index.html",      "1.0",  "weekly"),
    ("numbers3.html",   "0.9",  "daily"),
    ("numbers4.html",   "0.9",  "daily"),
    ("about.html",      "0.5",  "monthly"),
    ("privacy.html",    "0.4",  "yearly"),
    ("terms.html",      "0.4",  "yearly"),
    ("cookies.html",    "0.4",  "yearly"),
    ("ads-policy.html", "0.4",  "yearly"),
    ("disclaimer.html", "0.4",  "yearly"),
    ("contact.html",    "0.5",  "yearly"),
]

# 사이트맵에는 넣지 않지만 배포는 필요한 파일
EXTRA_FILES = ["404.html", "og-image.jpg", "google070dfffc762f16cb.html", "CNAME"]

# Google AdSense 게시자 ID (ads.txt 는 도메인 루트 /ads.txt 로 접근 가능해야 함)
ADS_PUB_ID = "pub-3122957517118825"


def copy_file(src: Path, dst: Path) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst)


def main() -> None:
    if PUBLIC.exists():
        shutil.rmtree(PUBLIC)
    PUBLIC.mkdir(parents=True, exist_ok=True)

    for name, _priority, _freq in PAGES:
        copy_file(ROOT / name, PUBLIC / name)
    for name in EXTRA_FILES:
        src = ROOT / name
        if src.exists():
            copy_file(src, PUBLIC / name)

    # 블로그(コラム) 페이지: blog/ 아래 전체를 복사하고 사이트맵에도 추가
    blog_urls: list[tuple[str, str, str]] = []  # (경로, 우선도, 갱신주기)
    blog_dir = ROOT / "blog"
    if blog_dir.exists():
        for f in sorted(blog_dir.glob("*.html")):
            copy_file(f, PUBLIC / "blog" / f.name)
            if f.name == "index.html":
                blog_urls.append(("blog/index.html", "0.8", "weekly"))
            else:
                blog_urls.append((f"blog/{f.name}", "0.7", "monthly"))

    assets_src = ROOT / "assets"
    if assets_src.exists():
        for f in sorted(assets_src.rglob("*")):
            if f.is_file():
                copy_file(f, PUBLIC / "assets" / f.relative_to(assets_src))

    data_src = ROOT / "data"
    data_dst = PUBLIC / "data"
    data_dst.mkdir(parents=True, exist_ok=True)
    for name in ["results.json", "results.csv", "last_updated.json", "numbers3.json", "numbers3.csv", "numbers4.json", "numbers4.csv", "numbers_last_updated.json"]:
        if not (data_src / name).exists():
            continue
        copy_file(data_src / name, data_dst / name)

    (PUBLIC / "ads.txt").write_text(
        f"google.com, {ADS_PUB_ID}, DIRECT, f08c47fec0942fa0\n",
        encoding="utf-8",
    )

    (PUBLIC / "robots.txt").write_text(
        "User-agent: *\nAllow: /\nSitemap: https://miniloto-navi.com/sitemap.xml\n",
        encoding="utf-8",
    )

    today = date.today().isoformat()
    sitemap_rows = PAGES + blog_urls
    urls = "\n".join(
        f"""  <url>
    <loc>{DOMAIN}/{'' if name == 'index.html' else name}</loc>
    <lastmod>{today}</lastmod>
    <changefreq>{freq}</changefreq>
    <priority>{priority}</priority>
  </url>"""
        for name, priority, freq in sitemap_rows
    )
    (PUBLIC / "sitemap.xml").write_text(
        f"""<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
{urls}
</urlset>
""",
        encoding="utf-8",
    )

    # Cloudflare Pages supports _headers.
    # ※ AdSense 광고 로딩에 영향을 주지 않도록 CSP는 넣지 않습니다.
    (PUBLIC / "_headers").write_text(
        """/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
  Permissions-Policy: geolocation=(), microphone=(), camera=()

/index.html
  Cache-Control: no-cache

/numbers3.html
  Cache-Control: no-cache

/numbers4.html
  Cache-Control: no-cache

/ads.txt
  Content-Type: text/plain; charset=utf-8
  Cache-Control: public, max-age=86400

/assets/*
  Cache-Control: public, max-age=604800

/data/*
  Cache-Control: no-cache, no-store, must-revalidate
""",
        encoding="utf-8",
    )

    # Keep root deployment config files in sync for GitHub Pages / root deploys
    for sync_name in ["ads.txt", "robots.txt", "sitemap.xml", "_headers"]:
        copy_file(PUBLIC / sync_name, ROOT / sync_name)

    print(f"Built {PUBLIC}")
    for p in sorted(PUBLIC.rglob('*')):
        if p.is_file():
            print(' -', p.relative_to(PUBLIC))


if __name__ == "__main__":
    main()
