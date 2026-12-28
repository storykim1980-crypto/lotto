/**
 * ナンバーズ3・ナンバーズ4 分析ナビ — Unified High-End Analytical Engine
 * Pure Vanilla JavaScript (ES2022), Zero External Dependencies, 390px Hardened
 */
'use strict';

(function initNumbersApp() {
  const GAME = document.body.dataset.game || 'numbers3';
  const DIGITS = (GAME === 'numbers4') ? 4 : 3;
  const GAME_LABEL = (GAME === 'numbers4') ? 'ナンバーズ4' : 'ナンバーズ3';
  const TOTAL_COMBOS = Math.pow(10, DIGITS);
  const TICKET_PRICE = 200;
  const DATA_URL = `./data/${GAME}.json`;
  const CFG = { key: GAME, digits: DIGITS };

  const state = {
    data: [],
    stats: null,
    generated: [],
    printList: []
  };

  const $ = (id) => document.getElementById(id);

  function yen(v) {
    if (v === undefined || v === null || v === 0) return '該当なし';
    return '¥' + Number(v).toLocaleString('ja-JP');
  }

  function toast(msg, ms = 2500) {
    const t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('show'), ms);
  }

  function getPrize(r, key) {
    if (!r) return 0;
    if (r.prizes && r.prizes[key] !== undefined) return r.prizes[key];
    if (key === 'straight') return r.straight_prize || 0;
    if (key === 'box') return r.box_prize || 0;
    if (key === 'setStraight') return r.set_straight_prize || 0;
    if (key === 'setBox') return r.set_box_prize || 0;
    if (key === 'mini') return r.mini_prize || 0;
    return 0;
  }

  function getWinners(r, key) {
    if (!r) return 0;
    if (r.winners && r.winners[key] !== undefined) return r.winners[key];
    if (key === 'straight') return r.straight_winners || 0;
    if (key === 'box') return r.box_winners || 0;
    if (key === 'setStraight') return r.set_straight_winners || 0;
    if (key === 'setBox') return r.set_box_winners || 0;
    if (key === 'mini') return r.mini_winners || 0;
    return 0;
  }

  function boxKey(str) {
    return str.split('').sort().join('');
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
    const counts = {};
    digits.forEach((d) => { counts[d] = (counts[d] || 0) + 1; });
    const vals = Object.values(counts).sort((a, b) => b - a);

    if (DIGITS === 3) {
      if (vals[0] === 3) return { type: 'triple', label: 'トリプル（ゾロ目）', perms: 1, pbox: 0 };
      if (vals[0] === 2) return { type: 'double', label: 'ダブル（2桁同数）', perms: 3, pbox: 3 };
      return { type: 'single', label: 'シングル（全て異数）', perms: 6, pbox: 6 };
    } else {
      if (vals[0] === 4) return { type: 'four', label: 'フォース（4桁ゾロ目）', perms: 1, pbox: 0 };
      if (vals[0] === 3) return { type: 'triple', label: 'トリプル（3桁同数）', perms: 4, pbox: 4 };
      if (vals[0] === 2 && vals[1] === 2) return { type: 'double-double', label: 'ダブルダブル（2組同数）', perms: 6, pbox: 6 };
      if (vals[0] === 2) return { type: 'double', label: 'ダブル（2桁同数）', perms: 12, pbox: 12 };
      return { type: 'single', label: 'シングル（全て異数）', perms: 24, pbox: 24 };
    }
  }

  function tilesHTML(numStr, small = false, showPos = false, hitDigits = null) {
    const posLabels = DIGITS === 4 ? ['千', '百', '十', '一'] : ['百', '十', '一'];
    const sz = small ? 'sm' : '';
    const digits = numStr.split('');
    const tiles = digits.map((d, idx) => {
      const isHit = hitDigits && hitDigits[idx];
      const hitCls = isHit ? 'style="border-color:var(--gold-bright);box-shadow:0 0 10px rgba(242,192,65,0.7)"' : '';
      return `
        <div class="digit-tile ${sz}" ${hitCls}>
          ${showPos ? `<span class="pos-tag">${posLabels[idx]}</span>` : ''}
          ${d}
        </div>
      `;
    }).join('');
    return `<div class="digit-row">${tiles}</div>`;
  }

  function computeStats(rows) {
    const total = rows.length;
    const posFreq = Array.from({ length: DIGITS }, () => Array(10).fill(0));
    const posLastSeen = Array.from({ length: DIGITS }, () => Array(10).fill(-1));
    const patternCounts = {};
    const oddDist = {};
    const hlDist = {};
    const sumDist = {};

    let sumTotal = 0;
    let prizeSums = { straight: 0, box: 0, setStraight: 0, setBox: 0, mini: 0 };
    let prizeCounts = { straight: 0, box: 0, setStraight: 0, setBox: 0, mini: 0 };

    rows.forEach((r, idx) => {
      const ds = r.num.split('').map(Number);
      sumTotal += digitSum(ds);

      ds.forEach((d, pos) => {
        posFreq[pos][d]++;
        posLastSeen[pos][d] = idx;
      });

      const pt = patternType(ds);
      patternCounts[pt.type] = (patternCounts[pt.type] || 0) + 1;

      const odds = oddCount(ds);
      oddDist[odds] = (oddDist[odds] || 0) + 1;

      const highs = highCount(ds);
      hlDist[highs] = (hlDist[highs] || 0) + 1;

      const s = digitSum(ds);
      sumDist[s] = (sumDist[s] || 0) + 1;

      const pSt = getPrize(r, 'straight');
      if (pSt > 0) { prizeSums.straight += pSt; prizeCounts.straight++; }
      const pBx = getPrize(r, 'box');
      if (pBx > 0) { prizeSums.box += pBx; prizeCounts.box++; }
      const pSetSt = getPrize(r, 'setStraight');
      if (pSetSt > 0) { prizeSums.setStraight += pSetSt; prizeCounts.setStraight++; }
      const pSetBx = getPrize(r, 'setBox');
      if (pSetBx > 0) { prizeSums.setBox += pSetBx; prizeCounts.setBox++; }
      const pMn = getPrize(r, 'mini');
      if (pMn > 0) { prizeSums.mini += pMn; prizeCounts.mini++; }
    });

    const posDrought = Array.from({ length: DIGITS }, (_, pos) =>
      Array.from({ length: 10 }, (_, d) => (posLastSeen[pos][d] >= 0 ? total - 1 - posLastSeen[pos][d] : total))
    );

    const avgPrizes = {
      straight: prizeCounts.straight ? Math.round(prizeSums.straight / prizeCounts.straight) : 0,
      box: prizeCounts.box ? Math.round(prizeSums.box / prizeCounts.box) : 0,
      setStraight: prizeCounts.setStraight ? Math.round(prizeSums.setStraight / prizeCounts.setStraight) : 0,
      setBox: prizeCounts.setBox ? Math.round(prizeSums.setBox / prizeCounts.setBox) : 0,
      mini: prizeCounts.mini ? Math.round(prizeSums.mini / prizeCounts.mini) : 0
    };

    return {
      total,
      posFreq,
      posDrought,
      patternCounts,
      oddDist,
      hlDist,
      sumDist,
      avgSum: total > 0 ? (sumTotal / total).toFixed(1) : 0,
      avgPrizes
    };
  }

  function renderBars(id, items, cls = '') {
    const el = $(id);
    if (!el) return;
    const maxVal = Math.max(...items.map((x) => x.val), 1);
    el.innerHTML = items.map((it) => {
      const pct = Math.max(4, Math.round((it.val / maxVal) * 100));
      return `
        <div class="bar-row">
          <div class="bar-label">${it.label}</div>
          <div class="bar-track">
            <div class="bar-fill ${cls}" style="width:${pct}%"></div>
          </div>
          <div class="bar-val">${it.val.toLocaleString('ja-JP')}${it.unit || ''}</div>
        </div>
      `;
    }).join('');
  }

  function renderDrawRoundBar() {
    const bar = $('drawRoundBar');
    if (!bar || !state.data.length) return;
    const recent = state.data.slice(-6).reverse();
    bar.innerHTML = `
      <span class="draw-round-label">抽せん回</span>
      ${recent.map((r, i) => `
        <button type="button" class="draw-round-pill ${i === 0 ? 'active' : ''}" data-draw="${r.draw}">
          第${r.draw}回${i === 0 ? ' (最新)' : ''}
        </button>
      `).join('')}
      <button type="button" class="draw-round-pill view-all" data-goto="data">過去全回データ ➔</button>
    `;
    bar.querySelectorAll('.draw-round-pill[data-draw]').forEach(btn => {
      btn.addEventListener('click', () => {
        renderCockpitDraw(Number(btn.dataset.draw));
      });
    });
  }

  function renderCockpitDraw(drawNum) {
    const target = state.data.find(x => x.draw === drawNum) || state.data[state.data.length - 1];
    const isLatest = (target.draw === state.data[state.data.length - 1].draw);
    document.querySelectorAll('#drawRoundBar .draw-round-pill[data-draw]').forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.draw) === target.draw);
    });

    const lb = $('latestBox');
    if (!lb) return;

    const ds = target.num.split('').map(Number);
    const pt = patternType(ds);
    let prizePills = `
      <div class="n-prize-card"><b>ストレート</b><span class="yen">${yen(getPrize(target, 'straight'))}</span><span class="units">${getWinners(target, 'straight').toLocaleString('ja-JP')}口</span></div>
      <div class="n-prize-card"><b>ボックス</b><span class="yen">${yen(getPrize(target, 'box'))}</span><span class="units">${getWinners(target, 'box').toLocaleString('ja-JP')}口</span></div>
      <div class="n-prize-card"><b>セット（ストレート）</b><span class="yen">${yen(getPrize(target, 'setStraight'))}</span><span class="units">${getWinners(target, 'setStraight').toLocaleString('ja-JP')}口</span></div>
      <div class="n-prize-card"><b>セット（ボックス）</b><span class="yen">${yen(getPrize(target, 'setBox'))}</span><span class="units">${getWinners(target, 'setBox').toLocaleString('ja-JP')}口</span></div>
    `;
    if (DIGITS === 3) {
      prizePills += `<div class="n-prize-card"><b>ミニ（下2桁）</b><span class="yen">${yen(getPrize(target, 'mini'))}</span><span class="units">${getWinners(target, 'mini').toLocaleString('ja-JP')}口</span></div>`;
    }

    lb.innerHTML = `
      <div class="cockpit-draw-header">
        <div class="cockpit-draw-title">
          <span class="pill ${isLatest ? 'hot' : ''}">${isLatest ? '最新回 確定' : '過去回 参照'}</span>
          <b class="cockpit-draw-num">第${target.draw}回</b>
          <span class="muted small">${target.date} 抽せん</span>
        </div>
        <div class="cockpit-telemetry-tags">
          <span class="telemetry-tag">${pt.label}</span>
          <span class="telemetry-tag">合計: <b>${digitSum(ds)}</b></span>
        </div>
      </div>
      <div class="cockpit-balls-stage">
        ${tilesHTML(target.num, false, true)}
      </div>
      <div class="n-prize-grid">${prizePills}</div>
    `;
  }

  // 1. Dashboard Render
  function renderDashboard() {
    if (!state.data.length) return;
    if (!state.stats) state.stats = computeStats(state.data);
    const latest = state.data[state.data.length - 1];
    const s = state.stats;
    if (!s) return;

    const badge = $('headerStatusBadge');
    if (badge) badge.innerHTML = `<span class="live-dot" aria-hidden="true"></span>最新 第${latest.draw}回更新済`;
    const ticker = $('officialTickerText');
    if (ticker && latest) {
      ticker.innerHTML = `【速報】第${latest.draw}回 ${CFG.label} 当せん番号確定：<b>${latest.num}</b> ｜ 全${state.data.length.toLocaleString('ja-JP')}回データ・桁別ヒートマップ完全照合済 ｜ 毎週月〜金曜20時速報更新！`;
    }

    const hdc = $('heroDrawCount');
    if (hdc) hdc.textContent = `全${state.data.length.toLocaleString('ja-JP')}回収録`;

    renderDrawRoundBar();
    renderCockpitDraw(latest.draw);
    const lb = null; if (false) {
      const ds = latest.num.split('').map(Number);
      const pt = patternType(ds);
      let prizePills = `
        <div class="n-prize-card"><b>ストレート</b><span class="yen">${yen(getPrize(latest, 'straight'))}</span><span class="units">${getWinners(latest, 'straight').toLocaleString('ja-JP')}口</span></div>
        <div class="n-prize-card"><b>ボックス</b><span class="yen">${yen(getPrize(latest, 'box'))}</span><span class="units">${getWinners(latest, 'box').toLocaleString('ja-JP')}口</span></div>
        <div class="n-prize-card"><b>セット（ストレート）</b><span class="yen">${yen(getPrize(latest, 'setStraight'))}</span><span class="units">${getWinners(latest, 'setStraight').toLocaleString('ja-JP')}口</span></div>
        <div class="n-prize-card"><b>セット（ボックス）</b><span class="yen">${yen(getPrize(latest, 'setBox'))}</span><span class="units">${getWinners(latest, 'setBox').toLocaleString('ja-JP')}口</span></div>
      `;
      if (DIGITS === 3) {
        prizePills += `<div class="n-prize-card"><b>ミニ（下2桁）</b><span class="yen">${yen(getPrize(latest, 'mini'))}</span><span class="units">${getWinners(latest, 'mini').toLocaleString('ja-JP')}口</span></div>`;
      }

      lb.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;flex-wrap:wrap;gap:8px">
          <div>
            <span class="pill" style="font-size:11px;font-weight:900">第${latest.draw}回</span>
            <span class="muted" style="font-size:13px;margin-left:8px">${latest.date} 抽せん</span>
          </div>
          <div><span class="pill good">${pt.label}</span> <span class="muted small">合計: <b class="mono" style="color:var(--navy)">${digitSum(ds)}</b></span></div>
        </div>
        ${tilesHTML(latest.num, false, true)}
        <div class="n-prize-grid">${prizePills}</div>
      `;
    }

    const mc = $('dashboardMetrics');
    if (mc) {
      mc.innerHTML = `
        <div class="card metric"><div class="k">全収録回数</div><div class="v">${state.data.length.toLocaleString('ja-JP')}回</div><div class="tiny muted">1994年10月〜最新回</div></div>
        <div class="card metric"><div class="k">平均ストレート賞金</div><div class="v">${yen(s.avgPrizes.straight)}</div><div class="tiny muted">実測全回平均</div></div>
        <div class="card metric"><div class="k">平均ボックス賞金</div><div class="v">${yen(s.avgPrizes.box)}</div><div class="tiny muted">実測全回平均</div></div>
        <div class="card metric"><div class="k">数字合計平均値</div><div class="v">${s.avgSum}</div><div class="tiny muted">理論中央値: ${DIGITS === 4 ? '18.0' : '13.5'}</div></div>
      `;
    }

    const qi = $('quickInsights');
    if (qi) {
      const posLabels = DIGITS === 4 ? ['千', '百', '十', '一'] : ['百', '十', '一'];
      const topDigits = posLabels.map((lbl, pos) => {
        const topD = Array.from({ length: 10 }, (_, d) => d).sort((a, b) => s.posFreq[pos][b] - s.posFreq[pos][a])[0];
        return `${lbl}:${topD}番`;
      }).join(' · ');
      qi.innerHTML = `
        <div class="callout" style="margin-bottom:10px">
          <b>桁別最頻出数字：</b> 各桁で最も多く出ている数字は <span class="badge hot">${topDigits}</span> です。
        </div>
        <div class="callout" style="margin-bottom:10px">
          <b>構成比率傾向：</b> 全${state.data.length.toLocaleString('ja-JP')}回中、シングル出現率は <b>${((s.patternCounts.single / state.data.length) * 100).toFixed(1)}%</b>（理論比率: ${DIGITS === 4 ? '50.4%' : '72.0%'}）でほぼ理論値通りに収束しています。
        </div>
        <div class="callout">
          <b>次回抽せん案内：</b> ナンバーズは毎週月曜日〜金曜日の毎日（祝日除く）抽せんが行われます。
        </div>
      `;
    }

    const rt = $('recentTable');
    if (rt) {
      const rows = state.data.slice(-10).reverse();
      rt.innerHTML = `
        <thead><tr><th>回号</th><th>抽せん日</th><th>当選番号</th><th>合計</th><th>ストレート賞金</th><th>口数</th><th>ボックス賞金</th><th>口数</th></tr></thead>
        <tbody>
          ${rows.map((r) => `
            <tr>
              <td class="mono font-bold">第${r.draw}回</td>
              <td class="nowrap">${r.date}</td>
              <td>${tilesHTML(r.num, true, false)}</td>
              <td class="mono font-bold">${digitSum(r.num.split('').map(Number))}</td>
              <td class="mono nowrap">${yen(getPrize(r, 'straight'))}</td>
              <td class="mono">${getWinners(r, 'straight')}口</td>
              <td class="mono nowrap">${yen(getPrize(r, 'box'))}</td>
              <td class="mono">${getWinners(r, 'box')}口</td>
            </tr>
          `).join('')}
        </tbody>
      `;
    }
  }

  // 2. Digit Heatmap Screen
  function renderStats() {
    const scope = $('statsScope')?.value || 'all';
    let rows = state.data;
    if (scope !== 'all') {
      const limit = Number(scope);
      rows = state.data.slice(-limit);
    }
    const s = computeStats(rows);

    if ($('statsScopeBadge')) {
      $('statsScopeBadge').textContent = `集計対象：${s.total.toLocaleString('ja-JP')}回分`;
    }

    const hm = $('posHeatmap');
    if (hm) {
      const posLabels = DIGITS === 4 ? ['千の位', '百の位', '十の位', '一の位'] : ['百の位', '十の位', '一の位'];
      const maxF = Math.max(...s.posFreq.flat(), 1);
      const minF = Math.min(...s.posFreq.flat(), 0);

      let head = '<thead><tr><th>桁</th>';
      for (let d = 0; d <= 9; d++) head += `<th>${d}</th>`;
      head += '</tr></thead>';

      let body = '<tbody>';
      posLabels.forEach((lbl, pos) => {
        body += `<tr><td class="font-bold nowrap">${lbl}</td>`;
        for (let d = 0; d <= 9; d++) {
          const val = s.posFreq[pos][d];
          const drought = s.posDrought[pos][d];
          const ratio = (val - minF) / (maxF - minF || 1);
          const cls = ratio > 0.7 ? 'hm-hi' : (ratio > 0.4 ? 'hm-mid' : 'hm-lo');
          body += `<td class="${cls}"><div class="mono font-bold">${val}</div><div class="tiny muted" title="未出現">${drought}無</div></td>`;
        }
        body += '</tr>';
      });
      body += '</tbody>';
      hm.innerHTML = `<table class="hm-pos-table">${head}${body}</table>`;
    }
  }

  // 3. Pattern & Type Detailed Screen
  function renderPattern() {
    if (!state.stats && state.data && state.data.length) {
      state.stats = computeStats(state.data);
    }
    const s = state.stats;
    if (!s || !s.patternCounts) return;
    const total = state.data.length || 1;

    const pc = $('patternCardsContainer');
    if (pc) {
      if (DIGITS === 3) {
        const sCnt = s.patternCounts.single || 0;
        const dCnt = s.patternCounts.double || 0;
        const tCnt = s.patternCounts.triple || 0;
        pc.innerHTML = `
          <div class="card" style="text-align:center">
            <b>シングル（全て異数）</b>
            <div style="font-size:22px;font-weight:900;color:var(--navy);margin:6px 0">${((sCnt / total) * 100).toFixed(1)}%</div>
            <span class="muted small">${sCnt}回 / 理論: 72.0%</span>
          </div>
          <div class="card" style="text-align:center">
            <b>ダブル（2桁同数）</b>
            <div style="font-size:22px;font-weight:900;color:var(--navy);margin:6px 0">${((dCnt / total) * 100).toFixed(1)}%</div>
            <span class="muted small">${dCnt}回 / 理論: 27.0%</span>
          </div>
          <div class="card" style="text-align:center">
            <b>トリプル（3桁ゾロ目）</b>
            <div style="font-size:22px;font-weight:900;color:var(--navy);margin:6px 0">${((tCnt / total) * 100).toFixed(1)}%</div>
            <span class="muted small">${tCnt}回 / 理論: 1.0%</span>
          </div>
        `;
      } else {
        const sCnt = s.patternCounts.single || 0;
        const dCnt = s.patternCounts.double || 0;
        const ddCnt = s.patternCounts['double-double'] || 0;
        const tCnt = s.patternCounts.triple || 0;
        const fCnt = s.patternCounts.four || 0;
        pc.innerHTML = `
          <div class="card" style="text-align:center"><b>シングル</b><div style="font-size:20px;font-weight:900;color:var(--navy);margin:4px 0">${((sCnt / total) * 100).toFixed(1)}%</div><span class="muted small">${sCnt}回 / 理論: 50.4%</span></div>
          <div class="card" style="text-align:center"><b>ダブル</b><div style="font-size:20px;font-weight:900;color:var(--navy);margin:4px 0">${((dCnt / total) * 100).toFixed(1)}%</div><span class="muted small">${dCnt}回 / 理論: 43.2%</span></div>
          <div class="card" style="text-align:center"><b>ダブルダブル</b><div style="font-size:20px;font-weight:900;color:var(--navy);margin:4px 0">${((ddCnt / total) * 100).toFixed(1)}%</div><span class="muted small">${ddCnt}回 / 理論: 2.7%</span></div>
          <div class="card" style="text-align:center"><b>トリプル</b><div style="font-size:20px;font-weight:900;color:var(--navy);margin:4px 0">${((tCnt / total) * 100).toFixed(1)}%</div><span class="muted small">${tCnt}回 / 理論: 3.6%</span></div>
          <div class="card" style="text-align:center"><b>フォース</b><div style="font-size:20px;font-weight:900;color:var(--navy);margin:4px 0">${((fCnt / total) * 100).toFixed(1)}%</div><span class="muted small">${fCnt}回 / 理論: 0.1%</span></div>
        `;
      }
    }

    renderBars(
      'oddDistBars',
      Object.keys(s.oddDist).sort((a,b)=>Number(a)-Number(b)).map(k => ({
        label: `奇数 ${k} : 偶数 ${DIGITS - Number(k)}`,
        val: s.oddDist[k],
        unit: '回'
      }))
    );

    renderBars(
      'hlDistBars',
      Object.keys(s.hlDist).sort((a,b)=>Number(a)-Number(b)).map(k => ({
        label: `大(5〜9) ${k} : 小(0〜4) ${DIGITS - Number(k)}`,
        val: s.hlDist[k],
        unit: '回'
      }))
    );

    const sumBuckets = DIGITS === 3
      ? [
          { label: '00〜08（極小）', min: 0, max: 8, count: 0 },
          { label: '09〜12（低め）', min: 9, max: 12, count: 0 },
          { label: '13〜15（最頻中心）', min: 13, max: 15, count: 0 },
          { label: '16〜19（高め）', min: 16, max: 19, count: 0 },
          { label: '20〜27（極大）', min: 20, max: 27, count: 0 }
        ]
      : [
          { label: '00〜11（極小）', min: 0, max: 11, count: 0 },
          { label: '12〜16（低め）', min: 12, max: 16, count: 0 },
          { label: '17〜19（最頻中心）', min: 17, max: 19, count: 0 },
          { label: '20〜24（高め）', min: 20, max: 24, count: 0 },
          { label: '25〜36（極大）', min: 25, max: 36, count: 0 }
        ];

    state.data.forEach(r => {
      const sVal = digitSum(r.num.split('').map(Number));
      const b = sumBuckets.find(x => sVal >= x.min && sVal <= x.max);
      if (b) b.count++;
    });

    renderBars('sumDistBars', sumBuckets.map(x => ({ label: x.label, val: x.count, unit: '回' })), 'good');
  }

  // 4. Advanced Backtest & Repeat Numbers Engine
  function runBacktest() {
    const strategy = $('btStrategy')?.value || 'custom';
    const scopeVal = $('btScope')?.value || '500';
    const betType = $('btBetType')?.value || 'straight';
    const customInput = ($('btCustomNum')?.value || '').replace(/[^\d]/g, '');

    let testRows = state.data;
    if (scopeVal !== 'all') {
      const limit = Number(scopeVal);
      testRows = state.data.slice(-limit);
    }
    if (testRows.length < 10) { toast('バックテストには最低10回以上が必要です。'); return; }

    const s = state.stats;
    let targetNum = customInput;
    if (strategy !== 'custom' || targetNum.length !== DIGITS) {
      if (strategy === 'hot') {
        targetNum = Array.from({ length: DIGITS }, (_, pos) =>
          Array.from({ length: 10 }, (_, d) => d).sort((a, b) => s.posFreq[pos][b] - s.posFreq[pos][a])[0]
        ).join('');
      } else if (strategy === 'single') {
        targetNum = DIGITS === 4 ? '1234' : '123';
      } else if (strategy === 'double') {
        targetNum = DIGITS === 4 ? '1123' : '112';
      } else {
        targetNum = DIGITS === 4 ? '1234' : '518';
      }
    }

    const targetBK = boxKey(targetNum);
    const targetMini = targetNum.slice(-2);

    let hitCount = 0;
    let totalPrize = 0;
    const totalCost = testRows.length * TICKET_PRICE;
    const auditRows = [];

    testRows.forEach((r, idx) => {
      let isHit = false;
      let won = 0;

      if (betType === 'straight') {
        if (r.num === targetNum) { isHit = true; won = getPrize(r, 'straight'); }
      } else if (betType === 'box') {
        if (boxKey(r.num) === targetBK) { isHit = true; won = getPrize(r, 'box'); }
      } else if (betType === 'set') {
        if (r.num === targetNum) { isHit = true; won = getPrize(r, 'setStraight') || (getPrize(r, 'straight') / 2); }
        else if (boxKey(r.num) === targetBK) { isHit = true; won = getPrize(r, 'setBox') || (getPrize(r, 'box') / 2); }
      } else if (betType === 'mini' && DIGITS === 3) {
        if (r.num.slice(-2) === targetMini) { isHit = true; won = getPrize(r, 'mini'); }
      }

      if (isHit) {
        hitCount++;
        totalPrize += won;
        auditRows.push({ draw: r, prize: won });
      }
    });

    const recoveryRate = totalCost > 0 ? ((totalPrize / totalCost) * 100).toFixed(1) : 0;
    const hitRate = ((hitCount / testRows.length) * 100).toFixed(2);

    const vb = $('btVerdictBox');
    if (vb) {
      const cls = recoveryRate >= 100 ? 'good' : (recoveryRate >= 45 ? 'warn' : 'bad');
      vb.className = `backtest-verdict-box ${cls}`;
      vb.innerHTML = `
        <div class="backtest-verdict-text">
          <strong>検証数字: ${targetNum} （申込: ${$('btBetType').options[$('btBetType').selectedIndex].text}）</strong>
          <p>対象期間 ${testRows.length.toLocaleString('ja-JP')}回中、的中のべ ${hitCount}回 （当せん率: ${hitRate}%）</p>
        </div>
        <div class="backtest-return-pill">回収率 ${recoveryRate}%</div>
      `;
    }

    const btm = $('btMetricsGrid');
    if (btm) {
      btm.innerHTML = `
        <div class="card metric"><div class="k">検証抽せん回数</div><div class="v">${testRows.length.toLocaleString('ja-JP')}回</div><div class="tiny muted">対象期間</div></div>
        <div class="card metric"><div class="k">総購入金額</div><div class="v">¥${totalCost.toLocaleString('ja-JP')}</div><div class="tiny muted">¥200 × ${testRows.length}回</div></div>
        <div class="card metric"><div class="k">払戻金合計</div><div class="v" style="color:var(--navy)">¥${totalPrize.toLocaleString('ja-JP')}</div><div class="tiny muted">的中回数: ${hitCount}回</div></div>
        <div class="card metric"><div class="k">総合回収率</div><div class="v" style="color:${recoveryRate >= 80 ? 'var(--gold-dark)' : 'var(--navy)'}">${recoveryRate}%</div><div class="tiny muted">期待回収率目安: 約45%</div></div>
      `;
    }

    const btb = $('btAuditTableBody');
    if (btb) {
      if (!auditRows.length) {
        btb.innerHTML = '<tr><td colspan="4" class="text-center muted">この期間での的中実績はありませんでした。</td></tr>';
      } else {
        btb.innerHTML = auditRows.slice(-15).reverse().map(ar => `
          <tr>
            <td class="mono font-bold">第${ar.draw.draw}回</td>
            <td>${ar.draw.date}</td>
            <td>${tilesHTML(ar.draw.num, true, false)}</td>
            <td class="mono font-bold" style="color:var(--navy)">${yen(ar.prize)}</td>
          </tr>
        `).join('');
      }
    }

    // Repeat Digits Metric
    let repeatCount = 0;
    for (let i = 1; i < state.data.length; i++) {
      const prev = state.data[i - 1].num.split('');
      const cur = state.data[i].num.split('');
      if (cur.some(d => prev.includes(d))) repeatCount++;
    }
    const rmb = $('repeatMetricBox');
    if (rmb) {
      const rPct = ((repeatCount / (state.data.length - 1)) * 100).toFixed(1);
      rmb.innerHTML = `
        <div class="metric"><div class="k">前回到来率 (引っ張り)</div><div class="v">${rPct}%</div><div class="tiny muted">前回の数字が1桁以上連続出現</div></div>
        <div class="metric"><div class="k">連続なし (完全入替)</div><div class="v">${(100 - Number(rPct)).toFixed(1)}%</div><div class="tiny muted">前回の数字を含まない回</div></div>
      `;
    }

    toast('バックテスト検証が完了しました。');
  }

  // 5. Generator
  function generateNumbers() {
    const count = Math.min(10, Math.max(1, Number($('genCount')?.value || 5)));
    const mode = $('genMode')?.value || 'balanced';
    const axis = ($('genAxisInput')?.value || '').replace(/[^\d]/g, '');
    const exclude = ($('genExcludeInput')?.value || '').replace(/[^\d]/g, '');

    const excludeSet = new Set(exclude.split(''));
    const s = state.stats;
    const results = [];

    for (let c = 0; c < count; c++) {
      let attempts = 0;
      let digits = [];

      while (attempts < 500) {
        attempts++;
        digits = [];
        for (let pos = 0; pos < DIGITS; pos++) {
          if (pos < axis.length) {
            digits.push(Number(axis[pos]));
          } else {
            let d;
            if (mode === 'hot' && Math.random() < 0.6) {
              const topList = Array.from({ length: 10 }, (_, i) => i).sort((x, y) => s.posFreq[pos][y] - s.posFreq[pos][x]);
              d = topList[Math.floor(Math.random() * 4)];
            } else {
              d = Math.floor(Math.random() * 10);
            }
            digits.push(d);
          }
        }

        if (digits.some(d => excludeSet.has(String(d)))) continue;

        const pt = patternType(digits);
        if (mode === 'single' && pt.type !== 'single') continue;
        if (mode === 'double' && !pt.type.includes('double')) continue;

        break;
      }

      results.push(digits.join(''));
    }

    state.generated = results;
    renderGeneratedResults();
    toast(`${results.length}組の数字を生成しました。`);
  }

  function renderGeneratedResults() {
    const container = $('generatedResultsContainer');
    if (!container) return;

    if (!state.generated.length) {
      container.innerHTML = '<p class="muted">条件を選択して「数字を生成する」ボタンを押してください。</p>';
      return;
    }

    if (typeof QuantEngine !== "undefined" && state.generated.length) {
      const ds = state.generated[0].split("").map(Number);
      QuantEngine.renderSoloEVWidget("quantSoloEVMount", ds, GAME);
    }

    container.innerHTML = state.generated.map((numStr, idx) => {
      const ds = numStr.split('').map(Number);
      const pt = patternType(ds);
      return `
        <div class="gen-loto-card">
          <div>
            <div style="font-size:11px;font-weight:900;color:var(--muted);margin-bottom:6px">候補 ${idx + 1} / ${pt.label} / 合計 ${digitSum(ds)}</div>
            ${tilesHTML(numStr, false, true)}
          </div>
          <div class="gen-loto-tools">
            <button type="button" class="btn ghost copy-btn" data-nums="${numStr}">コピー</button>
            
            <button type="button" class="btn ghost share-btn" data-nums="${numStr}">X共有</button>
            <button type="button" class="btn gold add-print-btn" data-nums="${numStr}">印刷へ追加</button>
          </div>
        </div>
      `;
    }).join('');

    container.querySelectorAll('.copy-btn').forEach(b => {
      b.addEventListener('click', () => {
        navigator.clipboard.writeText(b.dataset.nums).then(() => toast(`コピーしました: ${b.dataset.nums}`));
      });
    });

    container.querySelectorAll('.share-btn').forEach(b => {
      b.addEventListener('click', () => {
        if (window.shareNumbersToX) window.shareNumbersToX(GAME_LABEL, b.dataset.nums);
      });
    });

    container.querySelectorAll('.add-print-btn').forEach(b => {
      b.addEventListener('click', () => {
        state.printList.push(b.dataset.nums);
        renderPrintSlip();
        toast('マークシート控えに追加しました。');
      });
    });
  }

  // 6. Prize Checker
  function renderCheckOptions() {
    if (!$('checkDraw')) return;
    const sel = $('checkDraw');
    if (!sel || !state.data.length) return;
    const latest = state.data[state.data.length - 1];
    sel.innerHTML = `
      <option value="${latest.draw}">最新 第${latest.draw}回 (${latest.date})</option>
      ${state.data.slice(-30).reverse().map(r => `<option value="${r.draw}">第${r.draw}回 (${r.date})</option>`).join('')}
    `;
    renderCheckTarget();
  }

  function selectedCheckDraw() {
    const manual = parseInt($('checkDrawInput')?.value, 10);
    if (!isNaN(manual) && manual > 0) {
      return state.data.find(r => r.draw === manual) || null;
    }
    const val = parseInt($('checkDraw')?.value, 10);
    return state.data.find(r => r.draw === val) || state.data[state.data.length - 1];
  }

  function renderCheckTarget() {
    const draw = selectedCheckDraw();
    const box = $('checkTargetBox');
    if (!box || !draw) return;
    box.innerHTML = `
      <div style="font-size:12px;color:var(--muted);margin-bottom:6px">判定対象：第${draw.draw}回 (${draw.date})</div>
      ${tilesHTML(draw.num, false, true)}
    `;
  }

  function runCheck() {
    const draw = selectedCheckDraw();
    if (!draw) { toast('抽せん回が見つかりません。'); return; }

    const inputVal = ($('checkInput')?.value || '').trim();
    const betType = $('checkBetType')?.value || 'straight';
    const lines = inputVal.split('\n').map(l => l.replace(/[^\d]/g, '')).filter(Boolean);
    if (!lines.length) { toast('確認する数字を入力してください。'); return; }

    const resBox = $('checkResultBox');
    if (!resBox) return;

    let totalWon = 0;
    const hitsArr = [];
    const drawBK = boxKey(draw.num);
    const drawMini = draw.num.slice(-2);

    lines.forEach((numStr, idx) => {
      if (numStr.length !== DIGITS) {
        hitsArr.push(`<div class="callout bad">口${idx + 1}: 数字が${DIGITS}桁ではありません (${numStr})</div>`);
        return;
      }

      let won = 0;
      let label = '不的中';
      if (betType === 'straight') {
        if (numStr === draw.num) { won = getPrize(draw, 'straight'); label = 'ストレート当せん！'; }
      } else if (betType === 'box') {
        if (boxKey(numStr) === drawBK) { won = getPrize(draw, 'box'); label = 'ボックス当せん！'; }
      } else if (betType === 'set') {
        if (numStr === draw.num) { won = getPrize(draw, 'setStraight') || (getPrize(draw, 'straight') / 2); label = 'セット（ストレート）当せん！'; }
        else if (boxKey(numStr) === drawBK) { won = getPrize(draw, 'setBox') || (getPrize(draw, 'box') / 2); label = 'セット（ボックス）当せん！'; }
      } else if (betType === 'mini' && DIGITS === 3) {
        if (numStr.slice(-2) === drawMini) { won = getPrize(draw, 'mini'); label = 'ミニ当せん！'; }
      }

      if (won > 0) totalWon += won;
      const hitDigits = numStr.split('').map((d, i) => d === draw.num[i]);

      hitsArr.push(`
        <div class="gen-loto-card">
          <div>
            <div style="font-size:11px;font-weight:900;margin-bottom:4px">口 ${idx + 1}：${label} ${won > 0 ? yen(won) : ''}</div>
            ${tilesHTML(numStr, true, true, hitDigits)}
          </div>
          <div>
            ${won > 0 ? `<span class="pill good" style="font-weight:900">${label}</span>` : '<span class="muted small">ハズレ</span>'}
          </div>
        </div>
      `);
    });

    resBox.innerHTML = `
      <div class="callout ${totalWon > 0 ? 'good' : ''}" style="margin-bottom:14px">
        <b>判定結果合計：</b> 当せん金額合計 <span class="badge ${totalWon > 0 ? 'hot' : ''}" style="font-size:16px">${yen(totalWon)}</span>
      </div>
      ${hitsArr.join('')}
    `;
    toast('当せん判定を完了しました。');
  }

  // 7. Print Slip
  function renderPrintSlip() {
    if (!$('printSlipContainer')) return;
    const card = $('printSlipCard');
    if (!card) return;
    if (!state.printList.length) {
      card.innerHTML = '<p class="muted">数字生成画面から「印刷へ追加」を押すと、ここにマークシート購入控えが追加されます。</p>';
      return;
    }

    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;border-bottom:2px solid var(--gold);padding-bottom:10px">
        <div>
          <b style="font-size:16px;color:var(--navy)">${GAME_LABEL} マークシート購入控え</b>
          <div class="muted small">合計 ${state.printList.length}口 / ¥${(state.printList.length * TICKET_PRICE).toLocaleString('ja-JP')}</div>
        </div>
        <button type="button" class="btn gold" id="printTriggerBtn">印刷する (Ctrl+P)</button>
      </div>
      <div class="marksheet-list">
        ${state.printList.map((numStr, idx) => `
          <div class="marksheet-row">
            <div>
              <span class="mono font-bold" style="font-size:13px;margin-right:12px">組合せ ${String.fromCharCode(65 + (idx % 26))}：</span>
              ${tilesHTML(numStr, true, true)}
            </div>
            <div class="mono small muted">ストレート 1口 (¥${TICKET_PRICE})</div>
          </div>
        `).join('')}
      </div>
    `;

    $('printTriggerBtn')?.addEventListener('click', () => window.print());
  }

  // 8. Data Search Table
  function renderDataTable() {
    const query = ($('dataSearch')?.value || '').trim();
    const limitVal = $('dataLimit')?.value || '100';
    let rows = state.data.slice().reverse();

    if (query) {
      rows = rows.filter(r => String(r.draw).includes(query) || r.date.includes(query) || r.num.includes(query));
    }

    if (limitVal !== 'all') {
      rows = rows.slice(0, Number(limitVal));
    }

    const tb = $('dataTableBody');
    if (!tb) return;
    tb.innerHTML = rows.map(r => `
      <tr>
        <td class="mono font-bold">第${r.draw}回</td>
        <td class="nowrap">${r.date}</td>
        <td>${tilesHTML(r.num, true, false)}</td>
        <td class="mono font-bold">${digitSum(r.num.split('').map(Number))}</td>
        <td class="mono nowrap">${yen(getPrize(r, 'straight'))}</td>
        <td class="mono">${getWinners(r, 'straight')}口</td>
        <td class="mono nowrap">${yen(getPrize(r, 'box'))}</td>
        <td class="mono">${getWinners(r, 'box')}口</td>
      </tr>
    `).join('');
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
    if (id === 'pattern') renderPattern();
    if (id === 'advanced') runBacktest();
    if (id === 'print') renderPrintSlip();

    if (id === 'dashboard') {
      window.scrollTo?.({ top: 0, behavior: 'smooth' });
    } else {
      const mainEl = document.getElementById('mainContent');
      const target = document.getElementById('screen-' + id);
      if (mainEl || target) {
        const offset = Math.max(0, (mainEl ? mainEl.offsetTop : target.offsetTop) - 12);
        window.scrollTo?.({ top: offset, behavior: 'smooth' });
      }
    }
  }

  function renderAll() {
    state.stats = computeStats(state.data);
    renderDashboard();
    renderStats();
    renderPattern();
    renderCheckOptions();
    renderDataTable();
    renderQuantModules();
  }

  function renderQuantModules() {
    if (typeof QuantEngine === "undefined" || !state.data || !state.data.length) return;
    const sampleDigits = (state.generated && state.generated.length) ? state.generated[0].split("").map(Number) : (state.data[state.data.length - 1]?.num?.split("").map(Number) || [1, 9, 8]);
    QuantEngine.renderSoloEVWidget("quantSoloEVMount", sampleDigits, GAME);
  }

  function bindEvents() {
    if (state.eventsBound) return;
    state.eventsBound = true;
    $('tabbar')?.addEventListener('click', (e) => {
      const b = e.target.closest('.tab');
      if (b) switchScreen(b.dataset.screen);
    });

    const mb = $('mobileMenuBtn'), navEl = document.querySelector('nav.tabs');
    if (mb && navEl) {
      const closeMenu = () => { navEl.classList.remove('open'); mb.classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); };
      mb.addEventListener('click', () => {
        const o = navEl.classList.toggle('open');
        mb.classList.toggle('open', o);
        mb.setAttribute('aria-expanded', o ? 'true' : 'false');
      });
      document.addEventListener('click', (e) => {
        if (!navEl.classList.contains('open')) return;
        if (navEl.contains(e.target) || mb.contains(e.target)) return;
        closeMenu();
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && navEl.classList.contains('open')) closeMenu();
      });
    }

    $('openLuckCalendarTileBtn')?.addEventListener('click', () => { if (typeof window.openLuckModal === 'function') window.openLuckModal(); else document.getElementById('openLuckModalBtn')?.click(); });
    document.body.addEventListener('click', (e) => {
      const g = e.target.closest('[data-goto]');
      if (g && g.dataset.goto) {
        switchScreen(g.dataset.goto);
      }
    });

    $('statsScope')?.addEventListener('change', renderStats);
    $('runBacktestBtn')?.addEventListener('click', runBacktest);
    $('genBtn')?.addEventListener('click', generateNumbers);

    $('checkDraw')?.addEventListener('change', () => { if ($('checkDrawInput')) $('checkDrawInput').value = ''; renderCheckTarget(); });
    $('checkDrawInput')?.addEventListener('input', renderCheckTarget);
    $('checkBtn')?.addEventListener('click', runCheck);
    $('checkSampleBtn')?.addEventListener('click', () => {
      const target = selectedCheckDraw() || state.data[state.data.length - 1];
      if (target) $('checkInput').value = target.num;
    });

    $('dataSearch')?.addEventListener('input', renderDataTable);
    $('dataLimit')?.addEventListener('change', renderDataTable);
    $('exportCsvBtn')?.addEventListener('click', () => {
      let header = (DIGITS === 3)
        ? 'draw,date,number,straight_prize,straight_winners,box_prize,box_winners,set_straight_prize,set_straight_winners,set_box_prize,set_box_winners,mini_prize,mini_winners\n'
        : 'draw,date,number,straight_prize,straight_winners,box_prize,box_winners,set_straight_prize,set_straight_winners,set_box_prize,set_box_winners\n';
      const body = state.data.map(r => {
        const cols = [
          r.draw, r.date, `"${r.num}"`,
          getPrize(r, 'straight'), getWinners(r, 'straight'),
          getPrize(r, 'box'), getWinners(r, 'box'),
          getPrize(r, 'setStraight'), getWinners(r, 'setStraight'),
          getPrize(r, 'setBox'), getWinners(r, 'setBox')
        ];
        if (DIGITS === 3) {
          cols.push(getPrize(r, 'mini'), getWinners(r, 'mini'));
        }
        return cols.join(',');
      }).join('\n');
      downloadFile(`${GAME}_results.csv`, header + body, 'text/csv;charset=utf-8');
    });

    $('exportJsonBtn')?.addEventListener('click', () => {
      downloadFile(`${GAME}_results.json`, JSON.stringify(state.data, null, 2), 'application/json');
    });

    const stBtn = $('scrollTopBtn');
    if (stBtn) {
      const sync = () => stBtn.classList.toggle('show', window.scrollY > 360);
      window.addEventListener('scroll', sync, { passive: true });
      stBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
      sync();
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
    if (window.NUMBERS_FALLBACK_DATA?.[GAME] && window.NUMBERS_FALLBACK_DATA[GAME].length) {
      state.data = window.NUMBERS_FALLBACK_DATA[GAME];
      try { renderAll(); } catch (err) { console.error("renderAll error:", err); }
    }
    let rows = [];
    try {
      const res = await fetch(DATA_URL + '?t=' + Date.now(), { cache: 'no-store' });
      if (res.ok) rows = await res.json();
    } catch (e) {}
    if (rows && rows.length) {
      state.data = rows;
      try { renderAll(); } catch (err) { console.error("renderAll error:", err); }
    } else if (!state.data || !state.data.length) {
      rows = await loadFallback();
      state.data = rows;
      if (state.data.length) {
        try { renderAll(); } catch (err) { console.error("renderAll error:", err); }
      }
    }
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
