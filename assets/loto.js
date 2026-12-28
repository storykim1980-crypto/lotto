/**
 * ロト6・ロト7 分析ナビ — Unified High-End Analytical Engine
 * Pure Vanilla JavaScript (ES2022), Zero External Dependencies, 390px Hardened
 */
'use strict';

(function initLotoApp() {
  const GAME = document.body.dataset.game || 'loto6';
  const IS_LOTO7 = (GAME === 'loto7');
  const BALL_COUNT = IS_LOTO7 ? 7 : 6;
  const MAX_BALL = IS_LOTO7 ? 37 : 43;
  const BONUS_COUNT = IS_LOTO7 ? 2 : 1;
  const TICKET_PRICE = IS_LOTO7 ? 300 : 200;
  const GAME_LABEL = IS_LOTO7 ? 'ロト7' : 'ロト6';
  const DATA_URL = `./data/${GAME}.json`;
  const CFG = { key: GAME, maxBall: MAX_BALL, ballCount: BALL_COUNT };

  const state = {
    data: [],
    stats: null,
    generated: [],
    coveragePool: new Set(),
    printList: []
  };

  const $ = (id) => document.getElementById(id);

  function yen(v) {
    if (v === undefined || v === null || v === 0) return '該当なし';
    return '¥' + Number(v).toLocaleString('ja-JP');
  }

  function manYen(v) {
    if (!v || v <= 0) return '0円';
    const oku = Math.floor(v / 100000000);
    const man = Math.floor((v % 100000000) / 10000);
    if (oku > 0) {
      return man > 0 ? `${oku}億${man.toLocaleString('ja-JP')}万円` : `${oku}億円`;
    }
    return `${man.toLocaleString('ja-JP')}万円`;
  }

  function toast(msg, ms = 2500) {
    const t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove('show'), ms);
  }

  function ballsHTML(nums, bonus = null, small = false, hitSet = null) {
    const sz = small ? 'sm' : '';
    const mainHtml = nums.map((n) => {
      const isHit = hitSet && hitSet.has(n);
      const hitCls = isHit ? 'style="border-color:var(--gold-bright);box-shadow:0 0 10px rgba(242,192,65,0.7)"' : '';
      return `<span class="loto-ball ${sz}" ${hitCls}>${String(n).padStart(2, '0')}</span>`;
    }).join('');
    if (bonus === null || bonus === undefined) return `<div class="loto-balls-row">${mainHtml}</div>`;
    const bonusArr = Array.isArray(bonus) ? bonus : [bonus];
    const bonusHtml = bonusArr.map((b) => {
      const isHit = hitSet && hitSet.has(b);
      const hitCls = isHit ? 'style="border-color:#fff;box-shadow:0 0 10px rgba(255,255,255,0.8)"' : '';
      return `<span class="loto-ball bonus ${sz}" ${hitCls}>${String(b).padStart(2, '0')}</span>`;
    }).join('');
    return `<div class="loto-balls-row">${mainHtml}<span class="bonus-separator">B:</span>${bonusHtml}</div>`;
  }

  function sumArr(arr) {
    return arr.reduce((a, b) => a + b, 0);
  }

  function countOdd(arr) {
    return arr.filter((n) => n % 2 === 1).length;
  }

  function countConsecutive(arr) {
    let count = 0;
    const sorted = arr.slice().sort((a, b) => a - b);
    for (let i = 0; i < sorted.length - 1; i++) {
      if (sorted[i + 1] - sorted[i] === 1) count++;
    }
    return count;
  }

  // Arithmetic Complexity (AC Value)
  function calcAC(nums) {
    const diffs = new Set();
    const sorted = nums.slice().sort((a, b) => a - b);
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        diffs.add(sorted[j] - sorted[i]);
      }
    }
    return diffs.size - (BALL_COUNT - 1);
  }

  // Official prize tiers check
  function checkTicketPrize(ticketNums, drawRow) {
    const mainMatches = ticketNums.filter((n) => drawRow.nums.includes(n)).length;
    const bonusList = Array.isArray(drawRow.bonus) ? drawRow.bonus : [drawRow.bonus];
    const bonusMatches = ticketNums.filter((n) => bonusList.includes(n)).length;

    if (!IS_LOTO7) {
      if (mainMatches === 6) return { rank: 1, label: '1等当せん！', prize: drawRow.prizes.rank1 || 0, hits: mainMatches, bHits: bonusMatches };
      if (mainMatches === 5 && bonusMatches >= 1) return { rank: 2, label: '2等当せん！', prize: drawRow.prizes.rank2 || 0, hits: mainMatches, bHits: bonusMatches };
      if (mainMatches === 5) return { rank: 3, label: '3等当せん！', prize: drawRow.prizes.rank3 || 0, hits: mainMatches, bHits: bonusMatches };
      if (mainMatches === 4) return { rank: 4, label: '4等当せん！', prize: drawRow.prizes.rank4 || 0, hits: mainMatches, bHits: bonusMatches };
      if (mainMatches === 3) return { rank: 5, label: '5等当せん！', prize: drawRow.prizes.rank5 || 1000, hits: mainMatches, bHits: bonusMatches };
      return { rank: 0, label: `${mainMatches}個一致 (ハズレ)`, prize: 0, hits: mainMatches, bHits: bonusMatches };
    } else {
      if (mainMatches === 7) return { rank: 1, label: '1等当せん！', prize: drawRow.prizes.rank1 || 0, hits: mainMatches, bHits: bonusMatches };
      if (mainMatches === 6 && bonusMatches >= 1) return { rank: 2, label: '2等当せん！', prize: drawRow.prizes.rank2 || 0, hits: mainMatches, bHits: bonusMatches };
      if (mainMatches === 6) return { rank: 3, label: '3等当せん！', prize: drawRow.prizes.rank3 || 0, hits: mainMatches, bHits: bonusMatches };
      if (mainMatches === 5) return { rank: 4, label: '4等当せん！', prize: drawRow.prizes.rank4 || 0, hits: mainMatches, bHits: bonusMatches };
      if (mainMatches === 4) return { rank: 5, label: '5等当せん！', prize: drawRow.prizes.rank5 || 0, hits: mainMatches, bHits: bonusMatches };
      if (mainMatches === 3 && bonusMatches >= 1) return { rank: 6, label: '6等当せん！', prize: drawRow.prizes.rank6 || 1000, hits: mainMatches, bHits: bonusMatches };
      return { rank: 0, label: `${mainMatches}個一致${bonusMatches ? ' +B' + bonusMatches : ''} (ハズレ)`, prize: 0, hits: mainMatches, bHits: bonusMatches };
    }
  }

  function computeStats(rows) {
    const total = rows.length;
    const freq = {};
    const bonusFreq = {};
    const lastSeen = {};
    const intervals = {};
    const pairCounts = {};

    for (let i = 1; i <= MAX_BALL; i++) {
      freq[i] = 0;
      bonusFreq[i] = 0;
      lastSeen[i] = -1;
      intervals[i] = [];
    }

    let sumTotal = 0;
    rows.forEach((r, idx) => {
      sumTotal += sumArr(r.nums);
      r.nums.forEach((n) => {
        freq[n] = (freq[n] || 0) + 1;
        if (lastSeen[n] >= 0) intervals[n].push(idx - lastSeen[n]);
        lastSeen[n] = idx;
      });
      const bList = Array.isArray(r.bonus) ? r.bonus : [r.bonus];
      bList.forEach((b) => { bonusFreq[b] = (bonusFreq[b] || 0) + 1; });

      // Pairs
      const sorted = r.nums.slice().sort((a, b) => a - b);
      for (let i = 0; i < sorted.length; i++) {
        for (let j = i + 1; j < sorted.length; j++) {
          const key = `${sorted[i]}-${sorted[j]}`;
          pairCounts[key] = (pairCounts[key] || 0) + 1;
        }
      }
    });

    const drought = {};
    for (let i = 1; i <= MAX_BALL; i++) {
      drought[i] = (lastSeen[i] >= 0) ? (total - 1 - lastSeen[i]) : total;
    }

    const hotSorted = Object.keys(freq).map(Number).sort((a, b) => freq[b] - freq[a]);
    const droughtSorted = Object.keys(drought).map(Number).sort((a, b) => drought[b] - drought[a]);

    // Top pairs
    const topPairs = Object.entries(pairCounts)
      .map(([k, cnt]) => {
        const [a, b] = k.split('-').map(Number);
        return { a, b, count: cnt, pct: ((cnt / total) * 100).toFixed(1) };
      })
      .sort((x, y) => y.count - x.count)
      .slice(0, 20);

    return {
      total,
      freq,
      bonusFreq,
      drought,
      intervals,
      hotSorted,
      droughtSorted,
      topPairs,
      avgSum: total > 0 ? (sumTotal / total).toFixed(1) : 0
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

    const maxRank = IS_LOTO7 ? 6 : 5;
    let prizePills = '';
    for (let r = 1; r <= maxRank; r++) {
      const pz = target.prizes[`rank${r}`];
      const wn = target.winners[`rank${r}`];
      const isTop = (r === 1 && wn > 0);
      prizePills += `
        <div class="loto-prize-card ${isTop ? 'top-hit' : ''}">
          <b>${r}等</b>
          <span class="yen">${yen(pz)}</span>
          <span class="units">${wn.toLocaleString('ja-JP')}口</span>
        </div>
      `;
    }

    lb.innerHTML = `
      <div class="cockpit-draw-header">
        <div class="cockpit-draw-title">
          <span class="pill ${isLatest ? 'hot' : ''}">${isLatest ? '最新回 確定' : '過去回 参照'}</span>
          <b class="cockpit-draw-num">第${target.draw}回</b>
          <span class="muted small">${target.date} 抽せん</span>
        </div>
        <div class="cockpit-telemetry-tags">
          <span class="telemetry-tag">本数字合計: <b>${sumArr(target.nums)}</b></span>
          <span class="telemetry-tag">奇偶比: <b>${countOdd(target.nums)}:${BALL_COUNT - countOdd(target.nums)}</b></span>
          ${target.carryover > 0 ? `<span class="telemetry-tag" style="background:#fee2e2;color:#991b1b;border-color:#fca5a5">CO: <b>${manYen(target.carryover)}</b></span>` : ''}
        </div>
      </div>
      <div class="cockpit-balls-stage">
        ${ballsHTML(target.nums, target.bonus)}
      </div>
      <div class="loto-prize-grid">${prizePills}</div>
    `;
  }

  // 1. Dashboard Render
  function renderDashboard() {
    if (!state.data.length) return;
    const latest = state.data[state.data.length - 1];
    const s = state.stats;

    const badge = $('headerStatusBadge');
    if (badge) badge.innerHTML = `<span class="live-dot" aria-hidden="true"></span>最新 第${latest.draw}回更新済`;
    const ticker = $('officialTickerText');
    if (ticker && latest) {
      const numsStr = latest.nums.map(n => String(n).padStart(2, '0')).join(' · ');
      const boArr = Array.isArray(latest.bonus) ? latest.bonus : (latest.bonus != null ? [latest.bonus] : []);
      const boStr = boArr.map(n => String(n).padStart(2, '0')).join(' · ');
      const coStr = latest.carryover ? `次回キャリーオーバー <b>${Number(latest.carryover).toLocaleString('ja-JP')}円</b> 繰越中！` : 'キャリーオーバーなし';
      ticker.innerHTML = `【速報】第${latest.draw}回 ${CFG.label} 本数字 <b>${numsStr}</b>（ボーナス: <b>${boStr}</b>） ｜ ${coStr} ｜ 毎週${CFG.schedule || '定期'}20時更新`;
    }

    const hdc = $('heroDrawCount');
    if (hdc) hdc.textContent = `全${state.data.length.toLocaleString('ja-JP')}回収録`;

    // Carryover Alert Banner
    const coBanner = $('carryoverHeroBanner');
    if (coBanner) {
      if (latest.carryover > 0) {
        coBanner.className = 'carryover-hero-badge active';
        coBanner.innerHTML = `★ 次回キャリーオーバー発生中！ 繰越金: <span class="co-amount">${manYen(latest.carryover)}</span> （最高${IS_LOTO7 ? '10億' : '6億'}円の好機）`;
      } else {
        coBanner.className = 'carryover-hero-badge';
        coBanner.innerHTML = `キャリーオーバーなし（通常回 · 1等最高${IS_LOTO7 ? '6億' : '2億'}円）`;
      }
    }

    renderDrawRoundBar();
    renderCockpitDraw(latest.draw);

    // Dashboard Metrics
    const mc = $('dashboardMetrics');
    if (mc) {
      mc.innerHTML = `
        <div class="card metric"><div class="k">全収録回数</div><div class="v">${state.data.length.toLocaleString('ja-JP')}回</div><div class="tiny muted">第1回〜最新回まで完全網羅</div></div>
        <div class="card metric"><div class="k">最新キャリーオーバー</div><div class="v" style="color:var(--gold-dark)">${manYen(latest.carryover)}</div><div class="tiny muted">${latest.carryover > 0 ? '次回1等賞金増額' : '繰越なし'}</div></div>
        <div class="card metric"><div class="k">本数字平均合計値</div><div class="v">${s.avgSum}</div><div class="tiny muted">中央値近辺が最頻帯</div></div>
        <div class="card metric"><div class="k">連番含有率</div><div class="v">${((state.data.filter(r => countConsecutive(r.nums) > 0).length / state.data.length) * 100).toFixed(1)}%</div><div class="tiny muted">全抽せん中の連番発生割合</div></div>
      `;
    }

    // Quick Insights
    const qi = $('quickInsights');
    if (qi) {
      const top3 = s.hotSorted.slice(0, 3).map(n => String(n).padStart(2, '0')).join('・');
      const dry3 = s.droughtSorted.slice(0, 3).map(n => `${String(n).padStart(2, '0')}(${s.drought[n]}回無)`).join('・');
      qi.innerHTML = `
        <div class="callout" style="margin-bottom:10px">
          <b>頻出最上位TOP3：</b> 本数字で最も多く出ている数字は <span class="badge hot">${top3}</span> です。
        </div>
        <div class="callout" style="margin-bottom:10px">
          <b>長期未出現TOP3：</b> 現在最も間隔が空いている数字は <span class="badge">${dry3}</span> です。
        </div>
        <div class="callout">
          <b>キャリーオーバー状況：</b> ${latest.carryover > 0 ? `現在 <b style="color:var(--gold-dark)">${manYen(latest.carryover)}</b> が繰越されています。次回1等当選時の期待値が大幅に上昇しています。` : '現在繰越はありません。次回も通常上限賞金となります。'}
        </div>
      `;
    }

    // Recent 10 Draws Table
    const rt = $('recentTable');
    if (rt) {
      const rows = state.data.slice(-10).reverse();
      rt.innerHTML = `
        <thead>
          <tr>
            <th>回号</th>
            <th>抽せん日</th>
            <th>本数字 + ボーナス</th>
            <th>合計</th>
            <th>1等賞金</th>
            <th>1等口数</th>
            <th>繰越金</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((r) => `
            <tr>
              <td class="mono font-bold">第${r.draw}回</td>
              <td class="nowrap">${r.date}</td>
              <td>${ballsHTML(r.nums, r.bonus, true)}</td>
              <td class="mono">${sumArr(r.nums)}</td>
              <td class="mono nowrap">${yen(r.prizes.rank1)}</td>
              <td class="mono">${r.winners.rank1}口</td>
              <td class="mono nowrap">${r.carryover > 0 ? `<b style="color:var(--gold-dark)">${manYen(r.carryover)}</b>` : '<span class="muted">-</span>'}</td>
            </tr>`).join('')}
        </tbody>`;
    }
  }

  // 2. Stats & Compatibility Render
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

    // Top 10 frequency bars
    renderBars('freqTopBars', s.hotSorted.slice(0, 10).map((n) => ({ label: `${String(n).padStart(2, '0')}番`, val: s.freq[n], unit: '回' })), 'good');
    // Top 10 least frequency bars
    renderBars('freqBottomBars', s.hotSorted.slice(-10).reverse().map((n) => ({ label: `${String(n).padStart(2, '0')}番`, val: s.freq[n], unit: '回' })), '');

    // Drought / Overdue
    renderBars('droughtBars', s.droughtSorted.slice(0, 10).map((n) => ({ label: `${String(n).padStart(2, '0')}番`, val: s.drought[n], unit: '回連続無' })), 'warn');

    // Consecutive pairs and odd/even distribution
    let consecCount = 0;
    let oddDist = {};
    rows.forEach((r) => {
      if (countConsecutive(r.nums) > 0) consecCount++;
      const odds = countOdd(r.nums);
      oddDist[odds] = (oddDist[odds] || 0) + 1;
    });

    renderBars(
      'oddDistBars',
      Object.keys(oddDist)
        .sort((a, b) => Number(a) - Number(b))
        .map((k) => ({ label: `奇数 ${k}個 : 偶数 ${BALL_COUNT - Number(k)}個`, val: oddDist[k], unit: '回' }))
    );

    // Sum range distribution
    const sumBuckets = IS_LOTO7
      ? [
          { label: '〜100（極小）', min: 0, max: 100, count: 0 },
          { label: '101〜130（低め）', min: 101, max: 130, count: 0 },
          { label: '131〜160（中心帯）', min: 131, max: 160, count: 0 },
          { label: '161〜190（高め）', min: 161, max: 190, count: 0 },
          { label: '191〜（極大）', min: 191, max: 999, count: 0 }
        ]
      : [
          { label: '〜90（極小）', min: 0, max: 90, count: 0 },
          { label: '91〜120（低め）', min: 91, max: 120, count: 0 },
          { label: '121〜150（中心帯）', min: 121, max: 150, count: 0 },
          { label: '151〜180（高め）', min: 151, max: 180, count: 0 },
          { label: '181〜（極大）', min: 181, max: 999, count: 0 }
        ];

    rows.forEach(r => {
      const sVal = sumArr(r.nums);
      const b = sumBuckets.find(x => sVal >= x.min && sVal <= x.max);
      if (b) b.count++;
    });

    renderBars('sumDistBars', sumBuckets.map(x => ({ label: x.label, val: x.count, unit: '回' })), 'good');

    // Compatibility top 20 pairs table
    const pt = $('pairsTableBody');
    if (pt) {
      pt.innerHTML = s.topPairs.map((p, idx) => `
        <tr>
          <td class="mono font-bold">${idx + 1}</td>
          <td>${ballsHTML([p.a, p.b], null, true)}</td>
          <td class="mono font-bold">${p.count}回</td>
          <td class="mono text-muted">${p.pct}%</td>
        </tr>
      `).join('');
    }

    if ($('consecMetricBox')) {
      const pct = ((consecCount / s.total) * 100).toFixed(1);
      $('consecMetricBox').innerHTML = `
        <div class="metric"><div class="k">連番発生率</div><div class="v">${pct}%</div><div class="tiny muted">${consecCount}/${s.total}回で連番含む</div></div>
        <div class="metric"><div class="k">本数字平均合計</div><div class="v">${s.avgSum}</div><div class="tiny muted">中央値バランス目安</div></div>
      `;
    }
  }

  // 3. Backtest Simulation Engine
  function runBacktest() {
    const strategy = $('btStrategy')?.value || 'hot';
    const scopeVal = $('btScope')?.value || '200';
    const ticketCount = Number($('btTickets')?.value || '3');

    let testRows = state.data;
    if (scopeVal !== 'all') {
      const limit = Number(scopeVal);
      testRows = state.data.slice(-limit);
    }
    if (testRows.length < 10) {
      toast('バックテストには最低10回以上のデータが必要です。');
      return;
    }

    const maxRank = IS_LOTO7 ? 6 : 5;
    const rankHits = {};
    for (let r = 1; r <= maxRank; r++) rankHits[r] = 0;

    let totalCost = testRows.length * ticketCount * TICKET_PRICE;
    let totalPrize = 0;
    const auditRows = [];

    // Precompute global stats for strategy pools
    const s = state.stats;
    const hotPool = s.hotSorted.slice(0, 16);
    const coldPool = s.droughtSorted.slice(0, 16);

    function pickTicketForDraw(strat, seedIdx) {
      const chosen = new Set();
      let pool = [];
      if (strat === 'hot') pool = hotPool;
      else if (strat === 'cold') pool = coldPool;
      else if (strat === 'balanced') {
        // Half hot, half cold
        const hHalf = hotPool.slice(0, 8);
        const cHalf = coldPool.slice(0, 8);
        pool = [...hHalf, ...cHalf];
      }

      // Fill from pool first
      if (pool.length >= BALL_COUNT) {
        const shuffled = pool.slice().sort(() => (Math.sin(seedIdx++) * 10000) - Math.floor(Math.sin(seedIdx++) * 10000));
        for (const num of shuffled) {
          chosen.add(num);
          if (chosen.size === BALL_COUNT) break;
        }
      }
      // Fill remaining if needed
      while (chosen.size < BALL_COUNT) {
        const r = Math.floor(Math.random() * MAX_BALL) + 1;
        chosen.add(r);
      }
      return [...chosen].sort((a, b) => a - b);
    }

    testRows.forEach((drawRow, dIdx) => {
      let drawBestPrize = 0;
      let drawBestRank = 0;
      let drawBestTicket = null;

      for (let t = 0; t < ticketCount; t++) {
        const ticket = pickTicketForDraw(strategy, dIdx * 20 + t);
        const res = checkTicketPrize(ticket, drawRow);
        if (res.rank > 0) {
          rankHits[res.rank]++;
          totalPrize += (res.prize || 0);
          if (res.prize > drawBestPrize || drawBestRank === 0 || (res.rank < drawBestRank)) {
            drawBestPrize = res.prize;
            drawBestRank = res.rank;
            drawBestTicket = ticket;
          }
        } else if (!drawBestTicket) {
          drawBestTicket = ticket;
        }
      }

      if (dIdx >= testRows.length - 12) {
        auditRows.push({
          draw: drawRow,
          ticket: drawBestTicket,
          bestRank: drawBestRank,
          bestPrize: drawBestPrize
        });
      }
    });

    const recoveryRate = totalCost > 0 ? ((totalPrize / totalCost) * 100).toFixed(1) : 0;
    const totalHitCount = Object.values(rankHits).reduce((a, b) => a + b, 0);
    const hitRate = ((totalHitCount / (testRows.length * ticketCount)) * 100).toFixed(2);

    // Render Backtest Verdict
    const vb = $('btVerdictBox');
    if (vb) {
      const cls = recoveryRate >= 100 ? 'good' : (recoveryRate >= 45 ? 'warn' : 'bad');
      vb.className = `backtest-verdict-box ${cls}`;
      vb.innerHTML = `
        <div class="backtest-verdict-text">
          <strong>検証結果：回収率 ${recoveryRate}% · 当せん率 ${hitRate}%</strong>
          <p>対象 ${testRows.length.toLocaleString('ja-JP')}回 / 購入総数 ${(testRows.length * ticketCount).toLocaleString('ja-JP')}口 （戦略: ${$('btStrategy').options[$('btStrategy').selectedIndex].text}）</p>
        </div>
        <div class="backtest-return-pill">回収率 ${recoveryRate}%</div>
      `;
    }

    // Render Metrics
    const btm = $('btMetricsGrid');
    if (btm) {
      btm.innerHTML = `
        <div class="card metric"><div class="k">検証抽せん回数</div><div class="v">${testRows.length.toLocaleString('ja-JP')}回</div><div class="tiny muted">対象期間</div></div>
        <div class="card metric"><div class="k">総投資金額</div><div class="v">¥${totalCost.toLocaleString('ja-JP')}</div><div class="tiny muted">購入口数: ${testRows.length * ticketCount}口</div></div>
        <div class="card metric"><div class="k">払戻金合計</div><div class="v" style="color:var(--navy)">¥${totalPrize.toLocaleString('ja-JP')}</div><div class="tiny muted">当せん本数計: ${totalHitCount}口</div></div>
        <div class="card metric"><div class="k">総合回収率</div><div class="v" style="color:${recoveryRate >= 80 ? 'var(--gold-dark)' : 'var(--navy)'}">${recoveryRate}%</div><div class="tiny muted">期待回収率目安: 約45%</div></div>
      `;
    }

    // Render Rank Breakdown
    const btr = $('btRankCards');
    if (btr) {
      let html = '';
      for (let r = 1; r <= maxRank; r++) {
        html += `
          <div class="card" style="padding:12px;text-align:center">
            <b style="font-size:12px;color:var(--ink)">${r}等</b>
            <div style="font-size:20px;font-weight:900;color:var(--navy);margin:4px 0">${rankHits[r]}口</div>
            <span class="muted small">${((rankHits[r] / (testRows.length * ticketCount)) * 100).toFixed(3)}%</span>
          </div>
        `;
      }
      btr.innerHTML = html;
    }

    // Render Audit Table
    const btb = $('btAuditTableBody');
    if (btb) {
      btb.innerHTML = auditRows.reverse().map(ar => {
        const hitSet = new Set(ar.draw.nums);
        const bList = Array.isArray(ar.draw.bonus) ? ar.draw.bonus : [ar.draw.bonus];
        bList.forEach(b => hitSet.add(b));
        return `
          <tr>
            <td class="mono font-bold">第${ar.draw.draw}回</td>
            <td>${ballsHTML(ar.ticket, null, true, hitSet)}</td>
            <td>${ballsHTML(ar.draw.nums, ar.draw.bonus, true)}</td>
            <td>${ar.bestRank > 0 ? `<span class="pill" style="font-weight:900;background:var(--gold-soft);color:var(--gold-dark)">${ar.bestRank}等</span>` : '<span class="muted">-</span>'}</td>
            <td class="mono font-bold">${ar.bestPrize > 0 ? yen(ar.bestPrize) : '<span class="muted">¥0</span>'}</td>
          </tr>
        `;
      }).join('');
    }

    toast('バックテスト検証が完了しました。');
  }

  // 4. Expert Analysis Render
  function renderExpert() {
    if (!state.data.length) return;
    const rows = state.data;
    const total = rows.length;

    // Decade Zones
    const zones = IS_LOTO7
      ? [
          { label: '01〜09（1桁）', min: 1, max: 9, count: 0 },
          { label: '10〜19（10代）', min: 10, max: 19, count: 0 },
          { label: '20〜29（20代）', min: 20, max: 29, count: 0 },
          { label: '30〜37（30代）', min: 30, max: 37, count: 0 }
        ]
      : [
          { label: '01〜09（1桁）', min: 1, max: 9, count: 0 },
          { label: '10〜19（10代）', min: 10, max: 19, count: 0 },
          { label: '20〜29（20代）', min: 20, max: 29, count: 0 },
          { label: '30〜39（30代）', min: 30, max: 39, count: 0 },
          { label: '40〜43（40代）', min: 40, max: 43, count: 0 }
        ];

    let totalBallsCount = total * BALL_COUNT;
    rows.forEach(r => {
      r.nums.forEach(n => {
        const z = zones.find(x => n >= x.min && n <= x.max);
        if (z) z.count++;
      });
    });

    const zg = $('zoneBarsContainer');
    if (zg) {
      zg.innerHTML = zones.map(z => {
        const pct = ((z.count / totalBallsCount) * 100).toFixed(1);
        return `
          <div class="zone-row">
            <div><b>${z.label}</b></div>
            <div class="zone-track"><div class="zone-fill" style="width:${pct}%"></div></div>
            <div class="mono font-bold text-right">${pct}%</div>
          </div>
        `;
      }).join('');
    }

    // AC Value Distribution
    const acCounts = {};
    rows.forEach(r => {
      const ac = calcAC(r.nums);
      acCounts[ac] = (acCounts[ac] || 0) + 1;
    });

    renderBars(
      'acDistBars',
      Object.keys(acCounts)
        .sort((a, b) => Number(a) - Number(b))
        .map(k => ({ label: `AC値 ${k}`, val: acCounts[k], unit: '回' })),
      'good'
    );

    // Repeat Numbers from Previous Draw (引っ張り数字)
    let repeat1 = 0, repeat2 = 0, repeat3plus = 0, repeatNone = 0;
    for (let i = 1; i < rows.length; i++) {
      const prevSet = new Set(rows[i - 1].nums);
      const matched = rows[i].nums.filter(n => prevSet.has(n)).length;
      if (matched === 0) repeatNone++;
      else if (matched === 1) repeat1++;
      else if (matched === 2) repeat2++;
      else repeat3plus++;
    }
    const compareTotal = total - 1;
    const repeatAnyPct = (((compareTotal - repeatNone) / compareTotal) * 100).toFixed(1);

    const rmb = $('repeatMetricBox');
    if (rmb) {
      rmb.innerHTML = `
        <div class="metric"><div class="k">前回到来率 (1個以上)</div><div class="v">${repeatAnyPct}%</div><div class="tiny muted">直前回の数字が次回も出現</div></div>
        <div class="metric"><div class="k">1個だけ継続</div><div class="v">${((repeat1 / compareTotal) * 100).toFixed(1)}%</div><div class="tiny muted">${repeat1}回</div></div>
        <div class="metric"><div class="k">2個継続出現</div><div class="v">${((repeat2 / compareTotal) * 100).toFixed(1)}%</div><div class="tiny muted">${repeat2}回</div></div>
        <div class="metric"><div class="k">継続なし (完全入替)</div><div class="v">${((repeatNone / compareTotal) * 100).toFixed(1)}%</div><div class="tiny muted">${repeatNone}回</div></div>
      `;
    }
  }

  // 5. Advanced Predict / Generate Engine
  function generateNumbers() {
    const count = Math.min(10, Math.max(1, Number($('genCount')?.value || 5)));
    const mode = $('genMode')?.value || 'balanced';
    const axisVal = ($('genAxisInput')?.value || '').trim();
    const excludeVal = ($('genExcludeInput')?.value || '').trim();

    const axisNums = axisVal.split(/[\s,]+/).map(Number).filter(n => n >= 1 && n <= MAX_BALL);
    const excludeSet = new Set(excludeVal.split(/[\s,]+/).map(Number).filter(n => n >= 1 && n <= MAX_BALL));

    const s = state.stats;
    const results = [];

    for (let c = 0; c < count; c++) {
      const chosen = new Set(axisNums);
      let attempts = 0;

      while (chosen.size < BALL_COUNT && attempts < 500) {
        attempts++;
        let candidate;
        if (mode === 'hot' && Math.random() < 0.7) {
          candidate = s.hotSorted[Math.floor(Math.random() * Math.min(15, s.hotSorted.length))];
        } else if (mode === 'cold' && Math.random() < 0.7) {
          candidate = s.droughtSorted[Math.floor(Math.random() * Math.min(15, s.droughtSorted.length))];
        } else {
          candidate = Math.floor(Math.random() * MAX_BALL) + 1;
        }

        if (!excludeSet.has(candidate)) {
          chosen.add(candidate);
        }
      }

      const arr = [...chosen].sort((a, b) => a - b);
      if (arr.length === BALL_COUNT) {
        results.push(arr);
      }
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
      QuantEngine.renderSoloEVWidget("quantSoloEVMount", state.generated[0], GAME);
      QuantEngine.render3SigmaWidget("quant3SigmaMount", state.generated[0], state.data, MAX_BALL);
    }

    container.innerHTML = state.generated.map((nums, idx) => {
      const sVal = sumArr(nums);
      const odd = countOdd(nums);
      const str = nums.map(n => String(n).padStart(2, '0')).join(' ');
      return `
        <div class="gen-loto-card">
          <div>
            <div style="font-size:11px;font-weight:900;color:var(--muted);margin-bottom:6px">候補 ${idx + 1} / 合計 ${sVal} / 奇偶 ${odd}:${BALL_COUNT - odd}</div>
            ${ballsHTML(nums)}
          </div>
          <div class="gen-loto-tools">
            <button type="button" class="btn ghost copy-btn" data-nums="${str}">コピー</button>
            
            <button type="button" class="btn ghost share-btn" data-nums="${str}">X共有</button>
            <button type="button" class="btn gold add-print-btn" data-nums="${str}">印刷へ追加</button>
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
        const nums = b.dataset.nums.split(' ').map(Number);
        state.printList.push(nums);
        renderPrintSlip();
        toast('マークシート印刷控えに追加しました。');
      });
    });
  }

  // 6. Coverage & Wheeling System
  function renderCoverageBoard() {
    const board = $('coveragePoolBoard');
    if (!board) return;

    board.innerHTML = Array.from({ length: MAX_BALL }, (_, i) => i + 1).map(n => {
      const active = state.coveragePool.has(n) ? 'active' : '';
      return `<button type="button" class="num-pool-btn ${active}" data-num="${n}">${String(n).padStart(2, '0')}</button>`;
    }).join('');

    board.querySelectorAll('[data-num]').forEach(btn => {
      btn.addEventListener('click', () => {
        const n = Number(btn.dataset.num);
        if (state.coveragePool.has(n)) state.coveragePool.delete(n);
        else state.coveragePool.add(n);
        renderCoverageBoard();
        syncCoverageCount();
      });
    });
  }

  function syncCoverageCount() {
    const badge = $('coverageCountBadge');
    if (badge) badge.textContent = `選択中: ${state.coveragePool.size}個`;
  }

  function runCoverageWheel() {
    const pool = [...state.coveragePool].sort((a, b) => a - b);
    if (pool.length < BALL_COUNT) {
      toast(`候補数字を最低${BALL_COUNT}個以上選択してください。`);
      return;
    }

    // Generate wheel sets
    const tickets = [];
    const poolSize = pool.length;
    const setsTarget = Math.min(10, Math.max(4, poolSize - (BALL_COUNT - 2)));

    for (let s = 0; s < setsTarget; s++) {
      const t = [];
      for (let i = 0; i < BALL_COUNT; i++) {
        t.push(pool[(s + i) % poolSize]);
      }
      tickets.push(t.sort((a, b) => a - b));
    }

    const container = $('coverageResultsContainer');
    if (container) {
      container.innerHTML = tickets.map((t, idx) => `
        <div class="gen-loto-card">
          <div>
            <span class="pill" style="font-size:11px;font-weight:900;margin-bottom:6px">セット ${idx + 1}</span>
            ${ballsHTML(t)}
          </div>
          <div class="gen-loto-tools">
            <button type="button" class="btn ghost copy-btn" data-nums="${t.map(n=>String(n).padStart(2,'0')).join(' ')}">コピー</button>
            <button type="button" class="btn gold add-print-btn" data-nums="${t.map(n=>String(n).padStart(2,'0')).join(' ')}">印刷へ追加</button>
          </div>
        </div>
      `).join('');

      container.querySelectorAll('.copy-btn').forEach(b => {
        b.addEventListener('click', () => {
          navigator.clipboard.writeText(b.dataset.nums).then(() => toast(`コピーしました: ${b.dataset.nums}`));
        });
      });

      container.querySelectorAll('.add-print-btn').forEach(b => {
        b.addEventListener('click', () => {
          const nums = b.dataset.nums.split(' ').map(Number);
          state.printList.push(nums);
          renderPrintSlip();
          toast('印刷控えに追加しました。');
        });
      });
    }
    toast(`${tickets.length}組のカバレッジ組合せを展開しました。`);
  }

  // 7. Check Ticket Logic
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
      ${ballsHTML(draw.nums, draw.bonus, true)}
    `;
  }

  function runCheck() {
    const draw = selectedCheckDraw();
    if (!draw) { toast('抽せん回が見つかりません。'); return; }

    const inputVal = ($('checkInput')?.value || '').trim();
    const lines = inputVal.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) { toast('確認する数字を入力してください。'); return; }

    const resBox = $('checkResultBox');
    if (!resBox) return;

    let totalWon = 0;
    const hitsArr = [];

    lines.forEach((line, idx) => {
      const nums = line.split(/[\s,]+/).map(Number).filter(n => n >= 1 && n <= MAX_BALL);
      if (nums.length !== BALL_COUNT) {
        hitsArr.push(`<div class="callout bad">口${idx + 1}: 数字が${BALL_COUNT}個ではありません (${line})</div>`);
        return;
      }
      const res = checkTicketPrize(nums, draw);
      if (res.rank > 0) totalWon += (res.prize || 0);

      const hitSet = new Set(draw.nums);
      const bList = Array.isArray(draw.bonus) ? draw.bonus : [draw.bonus];
      bList.forEach(b => hitSet.add(b));

      hitsArr.push(`
        <div class="gen-loto-card">
          <div>
            <div style="font-size:11px;font-weight:900;margin-bottom:4px">口 ${idx + 1}：${res.label} ${res.prize > 0 ? yen(res.prize) : ''}</div>
            ${ballsHTML(nums, null, true, hitSet)}
          </div>
          <div>
            ${res.rank > 0 ? `<span class="pill" style="background:var(--gold-soft);color:var(--gold-dark);font-weight:900">${res.rank}等当せん！</span>` : '<span class="muted small">不的中</span>'}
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

  // 8. Print Mark Slip
  function renderPrintSlip() {
    if (!$('printSlipContainer')) return;
    const card = $('printSlipCard');
    if (!card) return;
    if (!state.printList.length) {
      card.innerHTML = '<p class="muted">数字生成やカバレッジ画面から「印刷へ追加」を押すと、ここにマークシート控えが追加されます。</p>';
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
        ${state.printList.map((nums, idx) => `
          <div class="marksheet-row">
            <div>
              <span class="mono font-bold" style="font-size:13px;margin-right:12px">組合せ ${String.fromCharCode(65 + (idx % 26))}：</span>
              ${ballsHTML(nums, null, true)}
            </div>
            <div class="mono small muted">1口 (¥${TICKET_PRICE})</div>
          </div>
        `).join('')}
      </div>
    `;

    $('printTriggerBtn')?.addEventListener('click', () => window.print());
  }

  // 9. Data Search Table
  function renderDataTable() {
    const query = ($('dataSearch')?.value || '').trim();
    const limitVal = $('dataLimit')?.value || '100';
    let rows = state.data.slice().reverse();

    if (query) {
      rows = rows.filter(r => {
        if (String(r.draw).includes(query) || r.date.includes(query)) return true;
        const numsStr = r.nums.map(n => String(n).padStart(2, '0')).join(' ');
        return numsStr.includes(query);
      });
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
        <td>${ballsHTML(r.nums, r.bonus, true)}</td>
        <td class="mono font-bold">${sumArr(r.nums)}</td>
        <td class="mono nowrap">${yen(r.prizes.rank1)}</td>
        <td class="mono">${r.winners.rank1}口</td>
        <td class="mono nowrap">${r.carryover > 0 ? `<b style="color:var(--gold-dark)">${manYen(r.carryover)}</b>` : '<span class="muted">-</span>'}</td>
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
    if (id === 'advanced') runBacktest();
    if (id === 'expert') renderExpert();
    if (id === 'coverage') {
      renderCoverageBoard();
      syncCoverageCount();
      if (state.coveragePool.size === 0 && state.stats && state.stats.hotSorted) {
        state.coveragePool = new Set(state.stats.hotSorted.slice(0, BALL_COUNT + 4));
        renderCoverageBoard();
        syncCoverageCount();
        runCoverageWheel();
      }
    }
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
    renderExpert();
    renderCheckOptions();
    renderDataTable();
    renderQuantModules();
  }

  function renderQuantModules() {
    if (typeof QuantEngine === "undefined" || !state.data || !state.data.length) return;
    const maxBall = MAX_BALL;
    const gameType = GAME;
    QuantEngine.renderMultiFactorWidget("quantDashboardMount", state.data, maxBall);
    QuantEngine.renderBayesWidget("quantBayesMount", state.data, maxBall);
    const sample = (state.generated && state.generated.length) ? state.generated[0] : (state.data[state.data.length - 1]?.nums || [1, 10, 20, 30, 40, 42]);
    QuantEngine.renderSoloEVWidget("quantSoloEVMount", sample, gameType);
    QuantEngine.render3SigmaWidget("quant3SigmaMount", sample, state.data, maxBall);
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

    $('coverageSelectHotBtn')?.addEventListener('click', () => {
      state.coveragePool = new Set(state.stats.hotSorted.slice(0, 10));
      renderCoverageBoard();
      syncCoverageCount();
    });
    $('coverageClearBtn')?.addEventListener('click', () => {
      state.coveragePool.clear();
      renderCoverageBoard();
      syncCoverageCount();
    });
    $('runCoverageBtn')?.addEventListener('click', runCoverageWheel);

    $('checkDraw')?.addEventListener('change', () => { if ($('checkDrawInput')) $('checkDrawInput').value = ''; renderCheckTarget(); });
    $('checkDrawInput')?.addEventListener('input', renderCheckTarget);
    $('checkBtn')?.addEventListener('click', runCheck);
    $('checkSampleBtn')?.addEventListener('click', () => {
      const target = selectedCheckDraw() || state.data[state.data.length - 1];
      if (target) $('checkInput').value = target.nums.join(' ');
    });

    $('dataSearch')?.addEventListener('input', renderDataTable);
    $('dataLimit')?.addEventListener('change', renderDataTable);
    $('exportCsvBtn')?.addEventListener('click', () => {
      const maxR = IS_LOTO7 ? 6 : 5;
      let header = 'draw,date,nums,bonus';
      for (let r = 1; r <= maxR; r++) header += `,rank${r}_prize,rank${r}_winners`;
      header += ',carryover\n';
      const body = state.data.map((r) => {
        const cols = [r.draw, r.date, `"${r.nums.join(' ')}"`, `"${Array.isArray(r.bonus) ? r.bonus.join(' ') : r.bonus}"`];
        for (let rk = 1; rk <= maxR; rk++) cols.push(r.prizes[`rank${rk}`] || 0, r.winners[`rank${rk}`] || 0);
        cols.push(r.carryover || 0);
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
      if (window.LOTO_FALLBACK_DATA?.[GAME]) return resolve(window.LOTO_FALLBACK_DATA[GAME]);
      const sc = document.createElement('script');
      sc.src = './assets/loto-fallback.js';
      sc.onload = () => resolve(window.LOTO_FALLBACK_DATA?.[GAME] || []);
      sc.onerror = () => resolve([]);
      document.head.appendChild(sc);
    });
  }

  async function boot() {
    bindEvents();
    if (window.LOTO_FALLBACK_DATA?.[GAME] && window.LOTO_FALLBACK_DATA[GAME].length) {
      state.data = window.LOTO_FALLBACK_DATA[GAME];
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
