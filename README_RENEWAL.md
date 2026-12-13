# ミニロト分析ナビ (miniloto-navi.com) — 통합 리뉴얼 가이드 (일본어 전용)

기존 저장소(`storykim1980-crypto/lotto`)의 모든 기능·데이터·자동화·AdSense/SEO 구성을 유지하면서 한국어 UI를 완전히 폐지(순수 일본어 전용)하고, 메인 앱 + 넘버즈3·넘버즈4 전 회차(7,134회) 분석기 + 블로그 26페이지 + 정책 7종 + 404 전체를 **딥 네이비 & 버니시드 골드** 통합 디자인 시스템으로 리뉴얼했습니다.

## 주요 변경 구조
- `index.html`: 기존 450KB 단일 파일에서 한국어 중복 마크업·인라인 240KB 데이터·인라인 스타일을 분리해 **70KB**로 84% 경량화 (FAQPage JSON-LD, Skip Link, ARIA 탭 속성, 브랜드 히어로, 인라인 SVG 아이콘 적용)
- `assets/tokens.css`: 전 페이지 공통 컬러·일본어 타이포그래피(`Noto Sans JP` + `Shippori Mincho`)·여백 토큰
- `assets/app.css`, `assets/app.js`: 메인 분석 앱 11개 탭 전용 스타일·순수 일본어 로직 (다국어 분기 제거로 경량·무결성 확보)
- `assets/fallback-data.js`: `./data/results.json` 네트워크 로드 실패 시 자동 폴백용 데이터 스냅샷 (`update_miniloto.py`가 매주 화요일 자동 동기화)
- `assets/hero-visual.jpg`: 대시보드 브랜드 히어로 전용 네이비·골드 배경 이미지
- `assets/subpage.css`, `assets/subpage.js`: 블로그 26페이지 + 정책 7종 공통 에디토리얼 스타일, 상단 읽기 진행 바, 맨 위로 이동 버튼

## Google AdSense 활성화 (`assets/app.js`)
- 승인 후 `const FEATURE_ADS = false;` → `true`로 변경하고, `index.html`의 `data-ad-slot` 3곳을 실제 슬롯 ID로 교체하세요.

## 빌드 및 배포 (Cloudflare Pages / GitHub Pages)
1. 블로그 기사 추가 시: `scripts/build_blog.py` 수정 후 `python3 scripts/build_blog.py` 실행 (25편 전체 목록 자동 유지)
2. 정적 배포 빌드: `python3 scripts/build_site.py` 실행 → `public/` 생성 및 루트 설정(`_headers`, `sitemap.xml`, `robots.txt`, `ads.txt`) 자동 동기화
3. 자동 회차 업데이트: `.github/workflows/update-miniloto.yml`이 매주 화요일 밤 `scripts/update_miniloto.py`를 실행해 `data/` 및 `assets/fallback-data.js`를 자동 커밋합니다.

## ナンバーズ3・ナンバーズ4 分析ツール
- `numbers3.html` / `numbers4.html`: 宝くじ公式ルール（1口200円・月〜金抽選・ストレート/ボックス/セット/ミニ）と実測データ（第1回（1994/10/7）〜最新第7134回・全7,134回分）に基づく桁別ヒートマップ・構成パターン統計・確率診断・条件付き数字生成・当せん確認ツール
- `scripts/update_numbers.py` & `.github/workflows/update-numbers.yml`: 毎週月〜金曜夜に最新回を自動取得し `data/numbers3.*`・`data/numbers4.*`・`assets/numbers-fallback.js` を自動更新
