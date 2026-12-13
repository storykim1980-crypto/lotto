'use strict';
/* =========================================================
   ナンバーズ3・ナンバーズ4 統合分析エンジン (v16)
   Real official backnumber data · Pure Japanese · Zero Dependencies
   ========================================================= */
(function () {
  const GAME = document.body.dataset.game === 'numbers4' ? 'numbers4' : 'numbers3';
  const DIGITS = GAME === 'numbers4' ? 4 : 3;
  const POS_NAMES = DIGITS === 4 ? ['千の位', '百の位', '十の位', '一の位'] : ['百の位', '十の位', '一の位'];
  const TOTAL_COMBOS = DIGITS === 4 ? 10000 : 1000;
  const DATA_URL = `./data/${GAME}.json`;
  const $ = (id) => document.getElementById(id);

  let state = { data: [], stats: null, generated: [] };

  function yen(v) {
    return Number(v || 0) > 0 ? Number(v).toLocaleString('ja-JP') + '円' : '該当なし';
  }
  function toast(msg, ms = 2500) {
    const t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._tm);
    t._tm = setTimeout(() => t.classList.remove('show'), ms);
  }
  function boxKey(str) {
    return String(str).split('').sort().join('');
  }
  function digitSum(digits) {
    return digits.reduce((a, b) => a + b, 0);
  }
  function oddCount(digits) {
    return digits.filter((d) => d % 2 === 1).length;
  }
  function highCount(digits) {
    return digits.filter((d) => d >= 5).length;
  }
  function patternType(digits) {
    const counts = Object.values(digits.reduce((m, d) => ((m[d] = (m[d] || 0) + 1), m), {})).sort((a, b) => b - a);
    if (DIGITS === 3) {
      if (counts[0] === 3) return { code: 'triple', label: 'トリプル', perms: 1 };
      if (counts[0] === 2) return { code: 'double', label: 'ダブル', perms: 3 };
      return { code: 'single', label: 'シングル', perms: 6 };
    }
    if (counts[0] === 4) return { code: 'quad', label: 'クアッド', perms: 1 };
    if (counts[0] === 3) return { code: 'triple', label: 'トリプル', perms: 4 };
    if (counts[0] === 2 && counts[1] === 2) return { code: 'double2', label: 'ダブルダブル', perms: 6 };
    if (counts[0] === 2) return { code: 'double', label: 'ダブル', perms: 12 };
    return { code: 'single', label: 'シングル', perms: 24 };
  }
  function tilesHTML(numStr, small = false, showPos = false) {
    const arr = String(numStr).padStart(DIGITS, '0').split('');
    if (showPos) {
      return `<div class="digit-row">${arr.map((ch, i) => `<div class="digit-col"><span class="digit-pos">${POS_NAMES[i]}</span><span class="digit-tile${small ? ' sm' : ''}">${ch}</span></div>`).join('')}</div>`;
    }
    return `<div class="digit-row">${arr.map((ch) => `<span class="digit-tile${small ? ' sm' : ''}">${ch}</span>`).join('')}</div>`;
  }

  function computeStats(rows) {
    const total = rows.length;
    const freq = Array(10).fill(0);
    const posFreq = Array.from({ length: DIGITS }, () => Array(10).fill(0));
    const lastSeen = Array(10).fill(-1);
    const patterns = {};
    let sumTotal = 0;
    let repeatDraws = 0;
    let stPrizeSum = 0, stPrizeCnt = 0;
    let bxPrizeSum = 0, bxPrizeCnt = 0;
    let ssPrizeSum = 0, ssPrizeCnt = 0;
    let sbPrizeSum = 0, sbPrizeCnt = 0;
    let mnPrizeSum = 0, mnPrizeCnt = 0;

    rows.forEach((r, idx) => {
      const ds = r.digits;
      sumTotal += digitSum(ds);
      const pt = patternType(ds).label;
      patterns[pt] = (patterns[pt] || 0) + 1;
      ds.forEach((d, pos) => {
        freq[d]++;
        posFreq[pos][d]++;
        lastSeen[d] = idx;
      });
      if (idx > 0) {
        const prev = new Set(rows[idx - 1].digits);
        if (ds.some((d) => prev.has(d))) repeatDraws++;
      }
      if (r.prizes?.straight > 0) { stPrizeSum += r.prizes.straight; stPrizeCnt++; }
      if (r.prizes?.box > 0) { bxPrizeSum += r.prizes.box; bxPrizeCnt++; }
      if (r.prizes?.setStraight > 0) { ssPrizeSum += r.prizes.setStraight; ssPrizeCnt++; }
      if (r.prizes?.setBox > 0) { sbPrizeSum += r.prizes.setBox; sbPrizeCnt++; }
      if (r.prizes?.mini > 0) { mnPrizeSum += r.prizes.mini; mnPrizeCnt++; }
    });

    const absence = lastSeen.map((idx) => (idx < 0 ? total : total - 1 - idx));
    return {
      total,
      freq,
      posFreq,
      absence,
      patterns,
      avgSum: total ? sumTotal / total : 0,
      repeatRate: total > 1 ? repeatDraws / (total - 1) : 0,
      avgPrizes: {
        straight: stPrizeCnt ? Math.round(stPrizeSum / stPrizeCnt) : 0,
        box: bxPrizeCnt ? Math.round(bxPrizeSum / bxPrizeCnt) : 0,
        setStraight: ssPrizeCnt ? Math.round(ssPrizeSum / ssPrizeCnt) : 0,
        setBox: sbPrizeCnt ? Math.round(sbPrizeSum / sbPrizeCnt) : 0,
        mini: mnPrizeCnt ? Math.round(mnPrizeSum / mnPrizeCnt) : 0,
      },
    };
  }

  function renderBars(id, items, cls = '') {
    const el = $(id);
    if (!el) return;
    el.innerHTML = items.map((r) => `<div class="bar-row"><b>${r.label}</b><div class="bar-track"><div class="bar-fill ${cls}" style="width:${Math.max(4, (100 * r.value) / (r.max || 1))}%"></div></div><span class="right mono">${r.display ?? r.value}</span></div>`).join('');
  }

  function renderDigitChart(id, values) {
    const el = $(id);
    if (!el) return;
    const max = Math.max(...values, 1);
    const sorted = [...values].sort((a, b) => b - a);
    const cut = sorted[2] || max;
    el.innerHTML = values.map((v, d) => `<div class="vbar${v >= cut ? ' is-top' : ''}" title="数字 ${d}: ${v}回"><span class="c">${v}</span><div class="col" style="height:${Math.max(6, (v / max) * 145)}px"></div><span class="n">${d}</span></div>`).join('');
  }

  function prizeCardsHTML(r) {
    const tiers = [
      ['ストレート', r.prizes.straight, r.winners.straight],
      ['ボックス', r.prizes.box, r.winners.box],
      ['セット（ストレート）', r.prizes.setStraight, r.winners.setStraight],
      ['セット（ボックス）', r.prizes.setBox, r.winners.setBox],
    ];
    if (DIGITS === 3) tiers.push(['ミニ（下2桁）', r.prizes.mini || 0, r.winners.mini || 0]);
    return `<div class="n-prize-grid">${tiers.map(([name, p, w]) => `<div class="n-prize-card"><b>${name}</b><span class="yen">${yen(p)}</span><span class="units">${Number(w || 0).toLocaleString('ja-JP')}口当選</span></div>`).join('')}</div>`;
  }

  function renderDashboard() {
    const d = state.data;
    const s = state.stats;
    const latest = d[d.length - 1];
    if (!latest) return;

    if ($('headerStatusBadge')) {
      $('headerStatusBadge').innerHTML = `<span class="live-dot" aria-hidden="true"></span>最新 第${latest.draw}回 · ${latest.date}`;
    }
    if ($('heroDrawCount')) {
      $('heroDrawCount').textContent = `全${s.total.toLocaleString('ja-JP')}回データ収録`;
    }

    const pt = patternType(latest.digits);
    $('latestBox').innerHTML = `
      <div class="latest-head-row">
        <div class="big">第${latest.draw}回</div>
        <span class="latest-date-badge">${latest.date} 抽選</span>
      </div>
      <div style="margin:16px 0 12px">${tilesHTML(latest.num, false, true)}</div>
      <div>
        <span class="pill">合計 ${digitSum(latest.digits)}</span>
        <span class="pill">奇偶 ${oddCount(latest.digits)}:${DIGITS - oddCount(latest.digits)}</span>
        <span class="pill good">${pt.label}（ボックス${pt.perms}通り）</span>
      </div>
      ${prizeCardsHTML(latest)}
      <div class="freshness-ok">公式バックナンバー（第${d[0].draw}回〜第${latest.draw}回）を反映済みです。購入・換金前には必ず<a href="https://www.mizuhobank.co.jp/takarakuji/check/numbers/${GAME}/index.html" target="_blank" rel="noopener noreferrer" style="font-weight:800;text-decoration:underline">みずほ銀行の公式発表 ↗</a>をご確認ください。</div>
    `;

    // Position top picks spotlight card
    const posTop = s.posFreq.map((arr, idx) => {
      const ranked = arr.map((c, digit) => ({ digit, c })).sort((a, b) => b.c - a.c).slice(0, 3);
      return { pos: POS_NAMES[idx], ranked };
    });
    $('positionTopCard').innerHTML = `
      <div class="premium-recommend-card">
        <div>
          <div class="premium-recommend-head">
            <div>
              <div class="section-kicker" style="margin-bottom:6px">桁別出現ランキング</div>
              <div class="premium-recommend-title">各桁の頻出数字 TOP 3</div>
              <div class="muted small" style="margin-top:3px">第${d[0].draw}回〜第${latest.draw}回（${s.total}回分）の桁別実績</div>
            </div>
            <span class="premium-badge">DATA LIVE</span>
          </div>
          <div style="display:grid;gap:10px;margin-top:16px">
            ${posTop.map((row) => `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:12px;background:#fff;border:1px solid var(--gold-line)">
              <b style="color:var(--navy);font-size:13.5px">${row.pos}</b>
              <div style="display:flex;gap:8px;align-items:center">${row.ranked.map((x, i) => `<span style="display:inline-flex;align-items:center;gap:5px"><span class="tiny muted">#${i + 1}</span><span class="digit-tile sm">${x.digit}</span><span class="tiny mono muted">${x.c}回</span></span>`).join('')}</div>
            </div>`).join('')}
          </div>
        </div>
        <div class="recommend-footer">
          <a class="small" data-goto="stats" style="cursor:pointer;font-weight:800;color:var(--navy)">桁別ヒートマップを詳しく見る →</a>
          <button class="btn gold" data-goto="generate" style="min-height:36px;padding:6px 14px;font-size:12.5px">条件を決めて数字生成</button>
        </div>
      </div>
    `;

    $('summaryCards').innerHTML = [
      ['収録抽選回数', `${s.total.toLocaleString('ja-JP')}回`, `第${d[0].draw}回〜第${latest.draw}回`],
      ['最新抽選日', latest.date, '毎週月〜金曜日 抽選'],
      ['ストレート平均賞金', yen(s.avgPrizes.straight), `理論値 ${DIGITS === 4 ? '900,000円' : '90,000円'}（1/${TOTAL_COMBOS.toLocaleString('ja-JP')}）`],
      ['ボックス平均賞金', yen(s.avgPrizes.box), `引っ張り出現率 ${(s.repeatRate * 100).toFixed(1)}%`],
    ].map(([k, v, sub]) => `<div class="card stat-card"><div class="label">${k}</div><div class="value">${v}</div><div class="sub">${sub}</div></div>`).join('');

    renderDigitChart('digitFreqChart', s.freq);

    const hot = [...Array(10).keys()].sort((a, b) => s.freq[b] - s.freq[a]).slice(0, 5);
    renderBars('hotDigitList', hot.map((n) => ({ label: `数字 ${n}`, value: s.freq[n], max: Math.max(...s.freq), display: `${s.freq[n]}回` })));
    const due = [...Array(10).keys()].sort((a, b) => s.absence[b] - s.absence[a]).slice(0, 5);
    renderBars('dueDigitList', due.map((n) => ({ label: `数字 ${n}`, value: s.absence[n], max: Math.max(...s.absence, 1), display: `${s.absence[n]}回未出` })), 'warn');

    const recent = d.slice(-15).reverse();
    $('recentTable').innerHTML = `<thead><tr><th>回号</th><th>抽選日</th><th>当せん番号</th><th>構成</th><th>合計</th><th>ストレート賞金</th><th>ボックス賞金</th></tr></thead><tbody>${recent.map((r) => {
      const p = patternType(r.digits);
      return `<tr><td class="mono"><b>第${r.draw}回</b></td><td class="nowrap">${r.date}</td><td>${tilesHTML(r.num, true)}</td><td><span class="pill">${p.label}</span></td><td class="mono">${digitSum(r.digits)}</td><td class="nowrap"><b>${yen(r.prizes.straight)}</b></td><td class="nowrap">${yen(r.prizes.box)}</td></tr>`;
    }).join('')}</tbody>`;
  }

  function renderStats() {
    const scope = $('statsScope')?.value || 'all';
    const rows = scope === 'all' ? state.data : state.data.slice(-Math.min(Number(scope), state.data.length));
    const s = computeStats(rows);
    if ($('statsScopeBadge')) {
      $('statsScopeBadge').textContent = `${rows.length}回基準 · 第${rows[0].draw}〜第${rows[rows.length - 1].draw}回`;
    }

    // Position heatmap table
    const maxCell = Math.max(...s.posFreq.flat(), 1);
    const minCell = Math.min(...s.posFreq.flat());
    const span = Math.max(1, maxCell - minCell);
    $('posHeatmap').innerHTML = `<table class="hm-pos-table"><thead><tr><th>桁</th>${[...Array(10).keys()].map((d) => `<th>${d}</th>`).join('')}</tr></thead><tbody>${s.posFreq.map((arr, pos) => `<tr><td><b>${POS_NAMES[pos]}</b></td>${arr.map((c) => {
      const ratio = (c - minCell) / span;
      const cls = ratio >= 0.72 ? 'hm-hi' : ratio >= 0.35 ? 'hm-mid' : 'hm-lo';
      return `<td class="${cls}">${c}</td>`;
    }).join('')}</tr>`).join('')}</tbody></table>`;

    // Pattern distribution bars
    const pEntries = Object.entries(s.patterns).sort((a, b) => b[1] - a[1]);
    renderBars('patternDistBars', pEntries.map(([k, v]) => ({ label: k, value: v, max: s.total, display: `${v}回 (${((v / s.total) * 100).toFixed(1)}%)` })), 'good');

    // Odd/Even & High/Low & Sum summary
    const oddDist = {};
    const hlDist = {};
    rows.forEach((r) => {
      const ok = `${oddCount(r.digits)}:${DIGITS - oddCount(r.digits)}`;
      oddDist[ok] = (oddDist[ok] || 0) + 1;
      const hk = `${highCount(r.digits)}:${DIGITS - highCount(r.digits)}`;
      hlDist[hk] = (hlDist[hk] || 0) + 1;
    });
    renderBars('oddDistBars', Object.entries(oddDist).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: `奇偶 ${k}`, value: v, max: s.total, display: `${v}回 (${((v / s.total) * 100).toFixed(1)}%)` })));
    renderBars('hlDistBars', Object.entries(hlDist).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: `大小 ${k}`, value: v, max: s.total, display: `${v}回 (${((v / s.total) * 100).toFixed(1)}%)` })), 'warn');

    if ($('statsSummaryMetrics')) {
      $('statsSummaryMetrics').innerHTML = `
        <div class="metric"><div class="k">平均合計値</div><div class="v">${s.avgSum.toFixed(1)}</div></div>
        <div class="metric"><div class="k">前回引っ張り発生率</div><div class="v">${(s.repeatRate * 100).toFixed(1)}%</div></div>
        <div class="metric"><div class="k">ストレート平均</div><div class="v">${yen(s.avgPrizes.straight)}</div></div>
        <div class="metric"><div class="k">ボックス平均</div><div class="v">${yen(s.avgPrizes.box)}</div></div>
      `;
    }
  }

  function renderRulesAndAnalyzer() {
    const s = state.stats;
    if ($('rulesTableBox')) {
      const rows = DIGITS === 3
        ? [
            ['ストレート', '3桁の数字と並び順が一致', '1 / 1,000（0.10%）', '90,000円', yen(s.avgPrizes.straight)],
            ['ボックス（シングル時）', '3桁の数字が順不同で一致', '6 / 1,000（0.60%）', '15,000円', yen(s.avgPrizes.box)],
            ['セット（ストレート）', 'ストレート＋ボックス半分ずつ', '1 / 1,000（0.10%）', '52,500円', yen(s.avgPrizes.setStraight)],
            ['セット（ボックス）', 'ストレート＋ボックス半分ずつ', '5 / 1,000（0.50%）', '7,500円', yen(s.avgPrizes.setBox)],
            ['ミニ（下2桁）', '下2桁の数字と並び順が一致', '1 / 100（1.00%）', '9,000円', yen(s.avgPrizes.mini)],
          ]
        : [
            ['ストレート', '4桁の数字と並び順が一致', '1 / 10,000（0.01%）', '900,000円', yen(s.avgPrizes.straight)],
            ['ボックス（シングル時）', '4桁の数字が順不同で一致', '24 / 10,000（0.24%）', '37,500円', yen(s.avgPrizes.box)],
            ['セット（ストレート）', 'ストレート＋ボックス半分ずつ', '1 / 10,000（0.01%）', '468,700円', yen(s.avgPrizes.setStraight)],
            ['セット（ボックス）', 'ストレート＋ボックス半分ずつ', '23 / 10,000（0.23%）', '18,700円', yen(s.avgPrizes.setBox)],
          ];
      $('rulesTableBox').innerHTML = `<table><thead><tr><th>申込タイプ</th><th>当選条件</th><th>理論確率</th><th>理論当選金</th><th>実測平均（${s.total}回）</th></tr></thead><tbody>${rows.map((r) => `<tr><td><b>${r[0]}</b></td><td>${r[1]}</td><td class="mono">${r[2]}</td><td class="mono">${r[3]}</td><td class="mono"><b>${r[4]}</b></td></tr>`).join('')}</tbody></table>`;
    }
    analyzeInputNumber();
  }

  function analyzeInputNumber() {
    const input = $('myNumInput');
    const out = $('myNumResult');
    if (!input || !out) return;
    const raw = (input.value || '').replace(/[^\d]/g, '');
    if (raw.length !== DIGITS) {
      out.innerHTML = `<p class="muted">${DIGITS}桁の数字（例: ${DIGITS === 4 ? '1234' : '518'}）を入力すると、パターン分類・ボックス通り数・過去${state.data.length}回での一致履歴を診断します。</p>`;
      return;
    }
    const ds = raw.split('').map(Number);
    const pt = patternType(ds);
    const bk = boxKey(raw);
    const stHits = state.data.filter((r) => r.num === raw);
    const bxHits = state.data.filter((r) => boxKey(r.num) === bk);
    const mnHits = DIGITS === 3 ? state.data.filter((r) => r.num.slice(-2) === raw.slice(-2)) : [];

    out.innerHTML = `
      <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-top:10px">
        ${tilesHTML(raw, false, true)}
        <div>
          <span class="pill good">${pt.label}</span>
          <span class="pill">合計 ${digitSum(ds)}</span>
          <span class="pill">奇偶 ${oddCount(ds)}:${DIGITS - oddCount(ds)}</span>
          <span class="pill">ボックス ${pt.perms}通り</span>
        </div>
      </div>
      <div class="pattern-result-grid">
        <div class="metric"><div class="k">ストレート理論確率</div><div class="v">1 / ${TOTAL_COMBOS.toLocaleString('ja-JP')}</div></div>
        <div class="metric"><div class="k">ボックス理論確率</div><div class="v">${pt.perms} / ${TOTAL_COMBOS.toLocaleString('ja-JP')}</div></div>
        <div class="metric"><div class="k">過去ストレート一致</div><div class="v">${stHits.length}回</div></div>
        <div class="metric"><div class="k">過去ボックス一致</div><div class="v">${bxHits.length}回</div></div>
      </div>
      ${DIGITS === 3 ? `<p class="small muted" style="margin-top:10px">下2桁「*${raw.slice(-2)}」のミニ過去一致：<b>${mnHits.length}回</b>（直近${state.data.length}回中 / 期待値 ${(state.data.length / 100).toFixed(1)}回）</p>` : ''}
      ${bxHits.length ? `<p class="small muted" style="margin-top:6px">ボックス一致の直近出現回：${bxHits.slice(-5).reverse().map((r) => `第${r.draw}回(${r.num})`).join(' / ')}</p>` : ''}
    `;
  }

  function generateNumbers() {
    const mode = $('genMode').value;
    const patFilter = $('genPattern').value;
    const count = Math.max(1, Math.min(20, Number($('genCount').value || 5)));
    const sumMin = Number($('genSumMin').value || 0);
    const sumMax = Number($('genSumMax').value || DIGITS * 9);
    const excluded = new Set(($('genExclude').value || '').replace(/[^\d]/g, '').split('').map(Number));
    const fixed = Array.from({ length: DIGITS }, (_, i) => {
      const v = $(`fixPos${i}`)?.value.trim();
      return v !== '' && /^[0-9]$/.test(v) ? Number(v) : null;
    });

    const s = state.stats;
    const pickDigit = (pos) => {
      if (fixed[pos] !== null) return fixed[pos];
      const cands = [...Array(10).keys()].filter((d) => !excluded.has(d));
      const pool = cands.length ? cands : [...Array(10).keys()];
      const weights = pool.map((d) => {
        if (mode === 'random') return 1;
        if (mode === 'hot') return s.posFreq[pos][d] + 1;
        if (mode === 'due') return s.absence[d] + 1.5;
        return (s.posFreq[pos][d] / Math.max(1, s.total / 10)) * 0.6 + (s.absence[d] + 1) * 0.25 + 0.5;
      });
      const sumW = weights.reduce((a, b) => a + b, 0);
      let r = Math.random() * sumW;
      for (let i = 0; i < pool.length; i++) {
        r -= weights[i];
        if (r <= 0) return pool[i];
      }
      return pool[pool.length - 1];
    };

    const out = [];
    const seen = new Set();
    let guard = 0;
    while (out.length < count && guard < count * 250) {
      guard++;
      const ds = Array.from({ length: DIGITS }, (_, pos) => pickDigit(pos));
      const numStr = ds.join('');
      if (seen.has(numStr)) continue;
      const sm = digitSum(ds);
      if (sm < sumMin || sm > sumMax) continue;
      const pt = patternType(ds);
      if (patFilter !== 'any' && pt.code !== patFilter) continue;
      seen.add(numStr);
      out.push({ num: numStr, digits: ds, pt, sum: sm, odd: oddCount(ds) });
    }
    state.generated = out;
    if (!out.length) {
      $('generatedBox').innerHTML = `<div class="warnbox">条件が厳しすぎるため生成できませんでした。合計範囲や除外数字を緩めて再実行してください。</div>`;
      return;
    }
    $('generatedBox').innerHTML = out.map((x, idx) => `
      <div class="pick-card">
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
          <span class="small muted mono">#${idx + 1}</span>
          ${tilesHTML(x.num, true)}
        </div>
        <div class="pick-meta">
          <span class="tag good">${x.pt.label}（${x.pt.perms}通り）</span>
          <span class="tag">合計 ${x.sum}</span>
          <span class="tag">奇偶 ${x.odd}:${DIGITS - x.odd}</span>
          <button class="btn ghost copy-num" data-copy="${x.num}" style="min-height:34px;padding:5px 11px;font-size:12px">コピー</button>
        </div>
      </div>
    `).join('');
  }

  function selectedCheckDraw() {
    const direct = Number($('checkDrawInput')?.value || 0);
    const drawNo = direct > 0 ? direct : Number($('checkDraw')?.value || 0);
    return state.data.find((x) => x.draw === drawNo) || state.data[state.data.length - 1];
  }

  function renderCheckOptions() {
    const sel = $('checkDraw');
    if (!sel) return;
    sel.innerHTML = state.data.slice(-300).reverse().map((r) => `<option value="${r.draw}">第${r.draw}回 (${r.date}) · ${r.num}</option>`).join('');
    renderCheckTarget();
  }

  function renderCheckTarget() {
    const r = selectedCheckDraw();
    if (!r || !$('checkTarget')) return;
    $('checkTarget').innerHTML = `<div class="callout"><b>確認対象：第${r.draw}回（${r.date}）</b><div style="margin:10px 0">${tilesHTML(r.num, false, true)}</div>${prizeCardsHTML(r)}</div>`;
  }

  function runCheck() {
    const r = selectedCheckDraw();
    const bet = $('checkType').value;
    const lines = ($('checkInput').value || '').split(/\r?\n/).map((l) => l.replace(/[^\d]/g, '')).filter((l) => l.length === DIGITS);
    if (!lines.length) {
      $('checkResult').innerHTML = `<div class="warnbox">${DIGITS}桁の数字を1行につき1つ入力してください。</div>`;
      return;
    }
    const targetBox = boxKey(r.num);
    let totalWon = 0;
    const rows = lines.map((num, idx) => {
      const isSt = num === r.num;
      const isBx = boxKey(num) === targetBox;
      const isMn = DIGITS === 3 && num.slice(-2) === r.num.slice(-2);
      let status = 'はずれ', prize = 0, cls = 'pill';
      if (bet === 'straight' && isSt) { status = 'ストレート当選'; prize = r.prizes.straight; cls = 'pill good'; }
      else if (bet === 'box' && isBx) { status = 'ボックス当選'; prize = r.prizes.box; cls = 'pill good'; }
      else if (bet === 'set') {
        if (isSt) { status = 'セット（ストレート）当選'; prize = r.prizes.setStraight; cls = 'pill good'; }
        else if (isBx) { status = 'セット（ボックス）当選'; prize = r.prizes.setBox; cls = 'pill good'; }
      } else if (bet === 'mini' && isMn) { status = 'ミニ当選'; prize = r.prizes.mini || 0; cls = 'pill good'; }
      totalWon += prize;
      return `<tr><td class="mono">#${idx + 1}</td><td>${tilesHTML(num, true)}</td><td><span class="${cls}">${status}</span></td><td class="mono"><b>${prize > 0 ? yen(prize) : '-'}</b></td></tr>`;
    }).join('');
    $('checkResult').innerHTML = `
      <div class="callout" style="margin-bottom:12px">照合口数：<b>${lines.length}口</b>（購入目安 ${(lines.length * 200).toLocaleString('ja-JP')}円） ｜ 当選合計：<b>${yen(totalWon)}</b></div>
      <div class="table-wrap"><table><thead><tr><th>#</th><th>申込数字</th><th>判定</th><th>当選金（参考）</th></tr></thead><tbody>${rows}</tbody></table></div>
    `;
  }

  function renderDataTable() {
    const q = ($('dataSearch')?.value || '').trim();
    const lim = $('dataLimit')?.value || '100';
    let rows = state.data.slice().reverse();
    if (q) {
      const qDigits = q.replace(/[^\d]/g, '');
      const qBox = qDigits.length === DIGITS ? boxKey(qDigits) : '';
      rows = rows.filter((r) => String(r.draw).includes(q) || r.date.includes(q) || r.num.includes(q) || (qBox && boxKey(r.num) === qBox));
    }
    const matchedTotal = rows.length;
    const cap = lim === 'all' ? (q ? 1000 : 500) : Number(lim);
    rows = rows.slice(0, cap);
    if ($('dataCountInfo')) {
      $('dataCountInfo').textContent = q
        ? `検索一致 ${matchedTotal.toLocaleString()}件中 ${rows.length.toLocaleString()}件を表示（全${state.data.length.toLocaleString()}回対象）`
        : `全${state.data.length.toLocaleString()}回中 最新${rows.length.toLocaleString()}件を表示（回号・日付・数字検索で最大1,000件表示／全件はCSV・JSON保存対応）`;
    }
    $('dataTable').innerHTML = `<thead><tr><th>回号</th><th>抽選日</th><th>当せん番号</th><th>構成</th><th>合計</th><th>ストレート</th><th>ボックス</th><th>セット（ST）</th><th>セット（BX）</th>${DIGITS === 3 ? '<th>ミニ</th>' : ''}</tr></thead><tbody>${rows.length ? rows.map((r) => `<tr><td class="mono"><b>${r.draw}</b></td><td class="nowrap">${r.date}</td><td>${tilesHTML(r.num, true)}</td><td>${patternType(r.digits).label}</td><td class="mono">${digitSum(r.digits)}</td><td class="nowrap mono">${yen(r.prizes.straight)}</td><td class="nowrap mono">${yen(r.prizes.box)}</td><td class="nowrap mono">${yen(r.prizes.setStraight)}</td><td class="nowrap mono">${yen(r.prizes.setBox)}</td>${DIGITS === 3 ? `<td class="nowrap mono">${yen(r.prizes.mini)}</td>` : ''}</tr>`).join('') : `<tr><td colspan="${DIGITS === 3 ? 10 : 9}" class="muted">該当する抽選データが見つかりませんでした。</td></tr>`}</tbody>`;
  }

  function downloadFile(filename, text, type) {
    const blob = new Blob([text], { type });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }

  function switchScreen(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === `screen-${id}`));
    document.querySelectorAll('.tab').forEach((t) => {
      const on = t.dataset.screen === id;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    const tb = document.querySelector(`.tab[data-screen="${id}"]`);
    const cur = $('mobileMenuCurrent');
    if (tb && cur) cur.textContent = tb.textContent.trim();
    const navEl = document.querySelector('nav.tabs'), mb = $('mobileMenuBtn');
    if (navEl && navEl.classList.contains('open')) {
      navEl.classList.remove('open');
      if (mb) { mb.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); }
    }
  }

  function renderAll() {
    state.stats = computeStats(state.data);
    renderDashboard();
    renderStats();
    renderRulesAndAnalyzer();
    renderCheckOptions();
    renderDataTable();
  }

  function bindEvents() {
    $('tabbar')?.addEventListener('click', (e) => {
      const b = e.target.closest('.tab');
      if (b) switchScreen(b.dataset.screen);
    });
    $('tabbar')?.addEventListener('keydown', (e) => {
      const tabs = Array.from(document.querySelectorAll('#tabbar .tab'));
      const idx = tabs.indexOf(e.target.closest('.tab'));
      if (idx < 0) return;
      let next = -1;
      if (e.key === 'ArrowRight') next = (idx + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') next = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = tabs.length - 1;
      if (next >= 0) {
        e.preventDefault();
        tabs[next].focus();
        switchScreen(tabs[next].dataset.screen);
      }
    });
    document.body.addEventListener('click', (e) => {
      const g = e.target.closest('[data-goto]');
      if (g) { switchScreen(g.dataset.goto); window.scrollTo({ top: 0, behavior: 'smooth' }); }
      const c = e.target.closest('.copy-num');
      if (c && navigator.clipboard) {
        navigator.clipboard.writeText(c.dataset.copy).then(() => toast(`数字をコピーしました: ${c.dataset.copy}`));
      }
    });
    const mb = $('mobileMenuBtn'), navEl = document.querySelector('nav.tabs');
    if (mb && navEl) {
      const close = () => { navEl.classList.remove('open'); mb.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); };
      mb.addEventListener('click', () => { const o = navEl.classList.toggle('open'); mb.classList.toggle('open', o); mb.setAttribute('aria-expanded', o ? 'true' : 'false'); });
      document.addEventListener('click', (e) => { if (navEl.classList.contains('open') && !navEl.contains(e.target) && !mb.contains(e.target)) close(); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && navEl.classList.contains('open')) close(); });
    }
    $('statsScope')?.addEventListener('change', renderStats);
    $('myNumBtn')?.addEventListener('click', analyzeInputNumber);
    $('myNumInput')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); analyzeInputNumber(); } });
    $('myNumLatestBtn')?.addEventListener('click', () => {
      const latest = state.data[state.data.length - 1];
      if (latest) { $('myNumInput').value = latest.num; analyzeInputNumber(); }
    });
    $('genBtn')?.addEventListener('click', generateNumbers);
    $('genCsvBtn')?.addEventListener('click', () => {
      if (!state.generated.length) return toast('先に数字を生成してください。');
      const csv = 'num,pattern,perms,sum,odd\n' + state.generated.map((x) => `${x.num},${x.pt.label},${x.pt.perms},${x.sum},${x.odd}`).join('\n');
      downloadFile(`${GAME}_generated.csv`, csv, 'text/csv;charset=utf-8');
    });
    $('checkDraw')?.addEventListener('change', () => { if ($('checkDrawInput')) $('checkDrawInput').value = ''; renderCheckTarget(); });
    $('checkDrawInput')?.addEventListener('input', renderCheckTarget);
    $('checkDrawInput')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); renderCheckTarget(); runCheck(); } });
    $('checkBtn')?.addEventListener('click', runCheck);
    $('checkSampleBtn')?.addEventListener('click', () => {
      const target = selectedCheckDraw() || state.data[state.data.length - 1];
      if (target) $('checkInput').value = target.num + '\n' + target.num.split('').reverse().join('');
    });
    $('dataSearch')?.addEventListener('input', renderDataTable);
    $('dataLimit')?.addEventListener('change', renderDataTable);
    $('exportCsvBtn')?.addEventListener('click', () => {
      const header = DIGITS === 3
        ? 'draw,date,num,straight_winners,straight_prize,box_winners,box_prize,set_straight_winners,set_straight_prize,set_box_winners,set_box_prize,mini_winners,mini_prize\n'
        : 'draw,date,num,straight_winners,straight_prize,box_winners,box_prize,set_straight_winners,set_straight_prize,set_box_winners,set_box_prize\n';
      const body = state.data.map((r) => {
        const cols = [
          r.draw, r.date, r.num,
          r.winners.straight, r.prizes.straight,
          r.winners.box, r.prizes.box,
          r.winners.setStraight, r.prizes.setStraight,
          r.winners.setBox, r.prizes.setBox,
        ];
        if (DIGITS === 3) cols.push(r.winners.mini || 0, r.prizes.mini || 0);
        return cols.join(',');
      }).join('\n');
      downloadFile(`${GAME}_results.csv`, header + body, 'text/csv;charset=utf-8');
    });
    $('exportJsonBtn')?.addEventListener('click', () => {
      const clean = state.data.map(({ digits, ...rest }) => rest);
      downloadFile(`${GAME}_results.json`, JSON.stringify(clean), 'application/json');
    });

    const stBtn = $('scrollTopBtn');
    if (stBtn) {
      const sync = () => stBtn.classList.toggle('show', window.scrollY > 360);
      window.addEventListener('scroll', sync, { passive: true });
      stBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
      sync();
    }

    const revealEls = document.querySelectorAll('.reveal');
    if (revealEls.length) {
      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
          entries.forEach((en) => {
            if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); }
          });
        }, { threshold: 0.08 });
        revealEls.forEach((el) => io.observe(el));
      } else {
        revealEls.forEach((el) => el.classList.add('is-visible'));
      }
    }
  }

  async function loadFallback() {
    return new Promise((resolve) => {
      if (window.NUMBERS_FALLBACK_DATA?.[GAME]) return resolve(window.NUMBERS_FALLBACK_DATA[GAME]);
      const sc = document.createElement('script');
      sc.src = './assets/numbers-fallback.js';
      sc.onload = () => resolve(window.NUMBERS_FALLBACK_DATA?.[GAME] || []);
      sc.onerror = () => resolve([]);
      document.head.appendChild(sc);
    });
  }

  async function boot() {
    bindEvents();
    let rows = [];
    try {
      const res = await fetch(DATA_URL + '?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      rows = await res.json();
    } catch (e) {
      rows = await loadFallback();
    }
    if (Array.isArray(rows) && rows.length) {
      state.data = rows.map((r) => ({ ...r, digits: r.digits || String(r.num).padStart(DIGITS, '0').split('').map(Number) })).sort((a, b) => a.draw - b.draw);
      renderAll();
    }
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
