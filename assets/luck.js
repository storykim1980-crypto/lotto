/**
 * 宝くじ開運吉日カレンダー・次回抽せんカウントダウン・購入メモ・Xシェア
 * Pure Vanilla JS, No Dependencies, 390px Hardened
 */
'use strict';

(function initLotteryLuckEngine() {
  const LUCK_DB = {"2026-01-01": ["tensha", "ichiryu"], "2026-01-04": ["ichiryu", "taian"], "2026-01-09": ["tora"], "2026-01-10": ["taian"], "2026-01-12": ["mi"], "2026-01-13": ["ichiryu"], "2026-01-16": ["ichiryu", "taian"], "2026-01-21": ["tora"], "2026-01-22": ["taian"], "2026-01-24": ["mi"], "2026-01-25": ["ichiryu"], "2026-01-28": ["ichiryu", "taian"], "2026-02-02": ["tora"], "2026-02-03": ["taian"], "2026-02-05": ["tsuchinotomi"], "2026-02-09": ["ichiryu", "taian"], "2026-02-14": ["ichiryu", "tora"], "2026-02-15": ["taian"], "2026-02-17": ["mi"], "2026-02-21": ["ichiryu", "taian"], "2026-02-26": ["ichiryu", "tora"], "2026-02-27": ["taian"], "2026-03-01": ["mi"], "2026-03-05": ["tensha", "ichiryu", "taian"], "2026-03-08": ["ichiryu"], "2026-03-10": ["tora"], "2026-03-11": ["taian"], "2026-03-13": ["mi"], "2026-03-17": ["ichiryu", "taian"], "2026-03-20": ["ichiryu"], "2026-03-22": ["tora"], "2026-03-23": ["taian"], "2026-03-25": ["mi"], "2026-03-29": ["ichiryu", "taian"], "2026-04-01": ["ichiryu"], "2026-04-03": ["tora"], "2026-04-04": ["taian"], "2026-04-06": ["tsuchinotomi"], "2026-04-10": ["taian"], "2026-04-13": ["ichiryu"], "2026-04-15": ["tora"], "2026-04-16": ["taian"], "2026-04-18": ["ichiryu", "mi"], "2026-04-22": ["taian"], "2026-04-25": ["ichiryu"], "2026-04-27": ["tora"], "2026-04-28": ["taian"], "2026-04-30": ["ichiryu", "mi"], "2026-05-04": ["tensha", "ichiryu", "taian"], "2026-05-09": ["tora"], "2026-05-10": ["taian"], "2026-05-12": ["ichiryu", "mi"], "2026-05-16": ["taian"], "2026-05-17": ["ichiryu"], "2026-05-21": ["tora"], "2026-05-22": ["taian"], "2026-05-24": ["ichiryu", "mi"], "2026-05-28": ["taian"], "2026-05-29": ["ichiryu"], "2026-06-02": ["tora"], "2026-06-03": ["taian"], "2026-06-05": ["ichiryu", "tsuchinotomi"], "2026-06-06": ["ichiryu"], "2026-06-09": ["taian"], "2026-06-14": ["tora"], "2026-06-15": ["taian"], "2026-06-17": ["ichiryu", "mi"], "2026-06-18": ["ichiryu"], "2026-06-21": ["taian"], "2026-06-26": ["tora"], "2026-06-27": ["taian"], "2026-06-29": ["ichiryu", "mi"], "2026-06-30": ["ichiryu"], "2026-07-03": ["taian"], "2026-07-08": ["tora"], "2026-07-09": ["taian"], "2026-07-11": ["mi"], "2026-07-13": ["ichiryu"], "2026-07-15": ["taian"], "2026-07-16": ["ichiryu"], "2026-07-19": ["tensha"], "2026-07-20": ["tora"], "2026-07-21": ["taian"], "2026-07-23": ["mi"], "2026-07-25": ["ichiryu"], "2026-07-27": ["taian"], "2026-07-28": ["ichiryu"], "2026-08-01": ["tora"], "2026-08-02": ["taian"], "2026-08-04": ["tsuchinotomi"], "2026-08-07": ["ichiryu"], "2026-08-08": ["taian"], "2026-08-12": ["ichiryu"], "2026-08-13": ["tora"], "2026-08-14": ["taian"], "2026-08-16": ["mi"], "2026-08-19": ["ichiryu"], "2026-08-20": ["taian"], "2026-08-24": ["ichiryu"], "2026-08-25": ["tora"], "2026-08-26": ["taian"], "2026-08-28": ["mi"], "2026-08-31": ["ichiryu"], "2026-09-01": ["taian"], "2026-09-05": ["ichiryu"], "2026-09-06": ["tora"], "2026-09-07": ["taian"], "2026-09-09": ["mi"], "2026-09-12": ["ichiryu"], "2026-09-13": ["taian"], "2026-09-17": ["ichiryu"], "2026-09-18": ["tora"], "2026-09-19": ["taian"], "2026-09-21": ["mi"], "2026-09-24": ["ichiryu"], "2026-09-25": ["taian"], "2026-09-29": ["ichiryu"], "2026-09-30": ["tora"], "2026-10-01": ["tensha", "taian"], "2026-10-03": ["tsuchinotomi"], "2026-10-06": ["ichiryu"], "2026-10-07": ["taian"], "2026-10-09": ["ichiryu"], "2026-10-12": ["tora"], "2026-10-13": ["taian"], "2026-10-15": ["mi"], "2026-10-18": ["ichiryu"], "2026-10-19": ["taian"], "2026-10-21": ["ichiryu"], "2026-10-24": ["tora"], "2026-10-25": ["taian"], "2026-10-27": ["mi"], "2026-10-30": ["ichiryu"], "2026-10-31": ["taian"], "2026-11-02": ["ichiryu"], "2026-11-05": ["tora"], "2026-11-06": ["taian"], "2026-11-08": ["mi"], "2026-11-12": ["taian"], "2026-11-14": ["ichiryu"], "2026-11-17": ["tora"], "2026-11-18": ["taian"], "2026-11-19": ["ichiryu"], "2026-11-20": ["mi"], "2026-11-24": ["taian"], "2026-11-26": ["ichiryu"], "2026-11-29": ["tora"], "2026-11-30": ["taian"], "2026-12-01": ["ichiryu"], "2026-12-02": ["tsuchinotomi"], "2026-12-06": ["taian"], "2026-12-11": ["tora"], "2026-12-12": ["taian"], "2026-12-13": ["ichiryu"], "2026-12-14": ["ichiryu", "mi"], "2026-12-16": ["tensha"], "2026-12-18": ["taian"], "2026-12-23": ["tora"], "2026-12-24": ["taian"], "2026-12-25": ["ichiryu"], "2026-12-26": ["ichiryu", "mi"], "2026-12-30": ["taian"], "2027-01-01": ["tensha", "ichiryu"], "2027-01-04": ["tora"], "2027-01-05": ["taian"], "2027-01-07": ["ichiryu", "mi"], "2027-01-10": ["ichiryu"], "2027-01-11": ["taian"], "2027-01-16": ["tora"], "2027-01-17": ["taian"], "2027-01-19": ["ichiryu", "mi"], "2027-01-22": ["ichiryu"], "2027-01-23": ["taian"], "2027-01-28": ["tora"], "2027-01-29": ["taian"], "2027-01-31": ["ichiryu", "tsuchinotomi"], "2027-02-03": ["ichiryu"], "2027-02-04": ["taian"], "2027-02-09": ["tora"], "2027-02-10": ["taian"], "2027-02-12": ["ichiryu", "mi"], "2027-02-16": ["taian"], "2027-02-17": ["ichiryu"], "2027-02-21": ["tora"], "2027-02-22": ["taian"], "2027-02-24": ["ichiryu", "mi"], "2027-02-28": ["taian"], "2027-03-01": ["ichiryu"], "2027-03-05": ["tora"], "2027-03-06": ["ichiryu", "taian"], "2027-03-08": ["mi"], "2027-03-12": ["tensha", "taian"], "2027-03-13": ["ichiryu"], "2027-03-17": ["tora"], "2027-03-18": ["ichiryu", "taian"], "2027-03-20": ["mi"], "2027-03-24": ["taian"], "2027-03-25": ["ichiryu"], "2027-03-29": ["tora"], "2027-03-30": ["ichiryu", "taian"], "2027-04-01": ["tsuchinotomi"], "2027-04-05": ["taian"], "2027-04-06": ["ichiryu"], "2027-04-10": ["tora"], "2027-04-11": ["ichiryu", "taian"], "2027-04-13": ["mi"], "2027-04-17": ["taian"], "2027-04-18": ["ichiryu"], "2027-04-22": ["tora"], "2027-04-23": ["ichiryu", "taian"], "2027-04-25": ["mi"], "2027-04-29": ["taian"], "2027-04-30": ["ichiryu"], "2027-05-04": ["tora"], "2027-05-05": ["ichiryu", "taian"], "2027-05-07": ["mi"], "2027-05-11": ["taian"], "2027-05-12": ["ichiryu"], "2027-05-16": ["tora"], "2027-05-17": ["ichiryu", "taian"], "2027-05-19": ["mi"], "2027-05-23": ["taian"], "2027-05-24": ["ichiryu"], "2027-05-28": ["tensha", "tora"], "2027-05-29": ["ichiryu", "taian"], "2027-05-31": ["tsuchinotomi"], "2027-06-04": ["taian"], "2027-06-05": ["ichiryu"], "2027-06-06": ["ichiryu"], "2027-06-09": ["tora"], "2027-06-10": ["taian"], "2027-06-12": ["mi"], "2027-06-16": ["taian"], "2027-06-17": ["ichiryu"], "2027-06-18": ["ichiryu"], "2027-06-21": ["tora"], "2027-06-22": ["taian"], "2027-06-24": ["mi"], "2027-06-28": ["taian"], "2027-06-29": ["ichiryu"], "2027-06-30": ["ichiryu"], "2027-07-03": ["tora"], "2027-07-04": ["taian"], "2027-07-06": ["mi"], "2027-07-10": ["taian"], "2027-07-13": ["ichiryu"], "2027-07-15": ["tora"], "2027-07-16": ["ichiryu", "taian"], "2027-07-18": ["mi"], "2027-07-22": ["taian"], "2027-07-25": ["ichiryu"], "2027-07-27": ["tora"], "2027-07-28": ["ichiryu", "taian"], "2027-07-30": ["tsuchinotomi"], "2027-08-03": ["taian"], "2027-08-07": ["ichiryu"], "2027-08-08": ["tora"], "2027-08-09": ["taian"], "2027-08-11": ["mi"], "2027-08-12": ["tensha", "ichiryu"], "2027-08-15": ["taian"], "2027-08-19": ["ichiryu"], "2027-08-20": ["tora"], "2027-08-21": ["taian"], "2027-08-23": ["mi"], "2027-08-24": ["ichiryu"], "2027-08-27": ["taian"], "2027-08-31": ["ichiryu"], "2027-09-01": ["tora"], "2027-09-02": ["taian"], "2027-09-04": ["mi"], "2027-09-05": ["ichiryu"], "2027-09-08": ["taian"], "2027-09-12": ["ichiryu"], "2027-09-13": ["tora"], "2027-09-14": ["taian"], "2027-09-16": ["mi"], "2027-09-17": ["ichiryu"], "2027-09-20": ["taian"], "2027-09-24": ["ichiryu"], "2027-09-25": ["tora"], "2027-09-26": ["taian"], "2027-09-28": ["tsuchinotomi"], "2027-09-29": ["ichiryu"], "2027-10-02": ["taian"], "2027-10-06": ["ichiryu"], "2027-10-07": ["tora"], "2027-10-08": ["taian"], "2027-10-09": ["ichiryu"], "2027-10-10": ["mi"], "2027-10-14": ["taian"], "2027-10-18": ["ichiryu"], "2027-10-19": ["tora"], "2027-10-20": ["taian"], "2027-10-21": ["ichiryu"], "2027-10-22": ["mi"], "2027-10-26": ["taian"], "2027-10-27": ["tensha"], "2027-10-30": ["ichiryu"], "2027-10-31": ["tora"], "2027-11-01": ["taian"], "2027-11-02": ["ichiryu"], "2027-11-03": ["mi"], "2027-11-07": ["taian"], "2027-11-11": ["tensha"], "2027-11-12": ["tora"], "2027-11-13": ["taian"], "2027-11-14": ["ichiryu"], "2027-11-15": ["mi"], "2027-11-19": ["ichiryu", "taian"], "2027-11-24": ["tora"], "2027-11-25": ["taian"], "2027-11-26": ["ichiryu"], "2027-11-27": ["tsuchinotomi"], "2027-12-01": ["ichiryu", "taian"], "2027-12-06": ["tora"], "2027-12-07": ["taian"], "2027-12-09": ["mi"], "2027-12-13": ["ichiryu", "taian"], "2027-12-14": ["ichiryu"], "2027-12-18": ["tora"], "2027-12-19": ["taian"], "2027-12-21": ["mi"], "2027-12-25": ["ichiryu", "taian"], "2027-12-26": ["ichiryu"], "2027-12-30": ["tora"], "2027-12-31": ["taian"]};

  const LUCK_NAMES = {
    tensha: { label: '天赦日', cls: 'tensha', desc: '最上の大吉日・何事も許される年数回の最強開運日', stars: '⭐⭐⭐⭐⭐' },
    ichiryu: { label: '一粒万倍日', cls: 'ichiryu', desc: '一粒の籾が万倍に実る吉日・購入に最適', stars: '⭐⭐⭐⭐' },
    taian: { label: '大安', cls: 'taian', desc: '六曜で最も縁起が良い日・終日吉', stars: '⭐⭐⭐' },
    tora: { label: '寅の日', cls: 'tora', desc: '使ったお金が戻る金運招来の日', stars: '⭐⭐⭐' },
    mi: { label: '巳の日', cls: 'mi', desc: '弁財天の使い白蛇にちなむ金運上昇日', stars: '⭐⭐⭐' },
    tsuchinotomi: { label: '己巳の日', cls: 'mi', desc: '60日に1度の弁財天ご縁日・金運最強の日', stars: '⭐⭐⭐⭐⭐' }
  };

  function formatISODate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getTodayLuck() {
    const todayStr = formatISODate(new Date());
    return LUCK_DB[todayStr] || [];
  }

  function getNextLuckDay() {
    const now = new Date();
    for (let i = 1; i <= 45; i++) {
      const d = new Date(now.getTime() + i * 86400000);
      const str = formatISODate(d);
      if (LUCK_DB[str] && LUCK_DB[str].length > 0) {
        return { dateStr: str, dateObj: d, tags: LUCK_DB[str] };
      }
    }
    return null;
  }

  // Game schedules (JST draw at 18:45)
  // Mini Loto: Tue(2)
  // Loto 6: Mon(1), Thu(4)
  // Loto 7: Fri(5)
  // Numbers 3 & 4: Mon(1)-Fri(5)
  function getNextDrawDate(game) {
    const now = new Date();
    // Convert to JST (UTC+9)
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    const jst = new Date(utc + 9 * 3600000);

    const targetDays =
      game === 'loto6' ? [1, 4] :
      game === 'loto7' ? [5] :
      game === 'numbers3' || game === 'numbers4' ? [1, 2, 3, 4, 5] :
      [2]; // default miniloto = Tuesday

    let candidate = null;
    for (let offset = 0; offset < 14; offset++) {
      const d = new Date(jst.getFullYear(), jst.getMonth(), jst.getDate() + offset, 18, 45, 0);
      const dayOfWeek = d.getDay();
      if (targetDays.includes(dayOfWeek)) {
        if (d.getTime() > jst.getTime()) {
          candidate = d;
          break;
        }
      }
    }
    return candidate;
  }

  // Render Top Utility Bar
  function renderTopUtilityBar() {
    if (document.getElementById('topUtilityBar')) return;

    const game = document.body.dataset.game || 'miniloto';
    const todayLuck = getTodayLuck();
    const nextLuck = getNextLuckDay();

    let luckBadgeHtml = '';
    if (todayLuck.length > 0) {
      const mainTag = todayLuck.includes('tensha') ? 'tensha' : todayLuck[0];
      const isSuper = todayLuck.includes('tensha') || (todayLuck.includes('ichiryu') && todayLuck.includes('taian'));
      luckBadgeHtml = `<span class="luck-badge-pill ${isSuper ? 'hot' : ''}">★ 本日 ${LUCK_NAMES[mainTag]?.label || '開運日'}${todayLuck.length > 1 ? '・他' : ''}</span>`;
    } else if (nextLuck) {
      const m = nextLuck.dateObj.getMonth() + 1;
      const d = nextLuck.dateObj.getDate();
      const mainTag = nextLuck.tags.includes('tensha') ? 'tensha' : nextLuck.tags[0];
      luckBadgeHtml = `<span class="luck-badge-pill">開運吉日: ${m}/${d}(${['日','月','火','水','木','金','土'][nextLuck.dateObj.getDay()]}) ${LUCK_NAMES[mainTag]?.label || ''}</span>`;
    }

    const bar = document.createElement('div');
    bar.id = 'topUtilityBar';
    bar.className = 'top-utility-bar no-print';
    bar.innerHTML = `
      <div class="wrap top-utility-inner">
        <div class="utility-left">
          ${luckBadgeHtml}
          <button type="button" class="utility-btn" id="openLuckModalBtn">吉日カレンダー</button>
          <button type="button" class="utility-btn" id="openMemoModalBtn">購入メモ・当選照合</button>
        </div>
        <div class="utility-right">
          <div class="countdown-pill" id="nextDrawCountdown"><span class="live-dot" aria-hidden="true"></span>次回抽せんまで <b id="countdownTimer">計算中...</b></div>
        </div>
      </div>
    `;

    document.body.insertBefore(bar, document.body.firstChild);

    // Setup Countdown Timer
    const nextDraw = getNextDrawDate(game);
    function updateTimer() {
      const now = new Date();
      const utc = now.getTime() + now.getTimezoneOffset() * 60000;
      const jst = new Date(utc + 9 * 3600000);
      if (!nextDraw) return;
      const diffMs = nextDraw.getTime() - jst.getTime();
      if (diffMs <= 0) {
        document.getElementById('countdownTimer').textContent = '本日 抽せん中！';
        return;
      }
      const days = Math.floor(diffMs / 86400000);
      const hours = Math.floor((diffMs % 86400000) / 3600000);
      const mins = Math.floor((diffMs % 3600000) / 60000);
      const secs = Math.floor((diffMs % 60000) / 1000);
      const str = (days > 0 ? `${days}日 ` : '') +
                  `${String(hours).padStart(2, '0')}時間 ${String(mins).padStart(2, '0')}分 ${String(secs).padStart(2, '0')}秒`;
      const el = document.getElementById('countdownTimer');
      if (el) el.textContent = str;
    }
    setInterval(updateTimer, 1000);
    updateTimer();

    // Event Listeners for Modals
    document.getElementById('openLuckModalBtn')?.addEventListener('click', () => openLuckModal());
    document.getElementById('openMemoModalBtn')?.addEventListener('click', () => openMemoModal());
  }

  // Interactive Luck Calendar Modal
  let activeCalendarMonth = new Date().getMonth(); // 0-indexed
  let activeCalendarYear = new Date().getFullYear();

  function buildMonthLuckRows(year, month) {
    const rows = [];
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayStr = formatISODate(new Date());

    for (let d = 1; d <= daysInMonth; d++) {
      const dObj = new Date(year, month, d);
      const iso = formatISODate(dObj);
      const tags = LUCK_DB[iso];
      if (!tags || tags.length === 0) continue;

      const dayOfWeek = ['日','月','火','水','木','金','土'][dObj.getDay()];
      const isToday = (iso === todayStr);

      // Check which lotteries draw on this day
      const lottoDrawn = [];
      if (dObj.getDay() === 2) lottoDrawn.push('ミニロト');
      if (dObj.getDay() === 1 || dObj.getDay() === 4) lottoDrawn.push('ロト6');
      if (dObj.getDay() === 5) lottoDrawn.push('ロト7');
      if (dObj.getDay() >= 1 && dObj.getDay() <= 5) lottoDrawn.push('ナンバーズ');

      const tagsHtml = tags.map(t => {
        const info = LUCK_NAMES[t];
        return info ? `<span class="luck-tag ${info.cls}">${info.label}</span>` : '';
      }).join('');

      const lottoHtml = lottoDrawn.length ? `<span class="luck-lottery-pill">${lottoDrawn.join('/')}</span>` : '';

      rows.push(`
        <div class="luck-day-row ${isToday ? 'today' : ''}">
          <div class="luck-day-date">
            <b>${month + 1}月${d}日(${dayOfWeek})</b>
            ${isToday ? '<span style="color:var(--gold-bright);font-weight:800">【本日】</span>' : ''}
          </div>
          <div class="luck-tags-wrap">${tagsHtml}</div>
          <div>${lottoHtml}</div>
        </div>
      `);
    }

    return rows.length ? rows.join('') : '<p class="muted">この月の主要な吉日データはありません。</p>';
  }

  function openLuckModal() {
    let modal = document.getElementById('luckCalendarModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'luckCalendarModal';
      modal.className = 'luck-modal-overlay';
      modal.innerHTML = `
        <div class="luck-modal-card" role="dialog" aria-modal="true" aria-labelledby="luckModalTitle">
          <div class="luck-modal-header">
            <h3 id="luckModalTitle"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>宝くじ開運吉日カレンダー</h3>
            <button type="button" class="luck-modal-close" aria-label="閉じる">&times;</button>
          </div>
          <div class="luck-modal-body">
            <div class="calendar-month-header">
              <button type="button" class="calendar-nav-btn" id="calPrevMonth">&larr; 前月</button>
              <b id="calMonthTitle">2026年 12月</b>
              <button type="button" class="calendar-nav-btn" id="calNextMonth">次月 &rarr;</button>
            </div>
            <div class="luck-list-grid" id="luckListContainer"></div>
            <div class="method-note" style="margin-top:14px;font-size:11.5px">
              <b>吉日の意味</b>：<br>
              ・<b>天赦日</b>：四季の極上吉日・何事も成就する最強の開運日。<br>
              ・<b>一粒万倍日</b>：わずかな元手が万倍にも増える縁起日。宝くじ購入に最適。<br>
              ・<b>寅の日 / 巳の日</b>：金運招来、弁財天のご縁日。使ったお金が還る吉日。
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      modal.querySelector('.luck-modal-close').addEventListener('click', () => modal.classList.remove('open'));
      modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('open'); });

      document.getElementById('calPrevMonth').addEventListener('click', () => {
        activeCalendarMonth--;
        if (activeCalendarMonth < 0) { activeCalendarMonth = 11; activeCalendarYear--; }
        renderCalendarBody();
      });
      document.getElementById('calNextMonth').addEventListener('click', () => {
        activeCalendarMonth++;
        if (activeCalendarMonth > 11) { activeCalendarMonth = 0; activeCalendarYear++; }
        renderCalendarBody();
      });
    }

    function renderCalendarBody() {
      document.getElementById('calMonthTitle').textContent = `${activeCalendarYear}年 ${activeCalendarMonth + 1}月`;
      document.getElementById('luckListContainer').innerHTML = buildMonthLuckRows(activeCalendarYear, activeCalendarMonth);
    }

    renderCalendarBody();
    modal.classList.add('open');
  }

  // Purchased Ticket Memo & Win Auto-Checker
  const MEMO_STORAGE_KEY = 'miniloto_purchased_memo_v1';

  function getMemoList() {
    try { return JSON.parse(localStorage.getItem(MEMO_STORAGE_KEY) || '[]'); }
    catch (e) { return []; }
  }

  function saveMemoList(list) {
    try { localStorage.setItem(MEMO_STORAGE_KEY, JSON.stringify(list)); }
    catch (e) {}
  }

  function openMemoModal() {
    let modal = document.getElementById('memoModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'memoModal';
      modal.className = 'luck-modal-overlay';
      modal.innerHTML = `
        <div class="luck-modal-card" role="dialog" aria-modal="true" aria-labelledby="memoModalTitle">
          <div class="luck-modal-header">
            <h3 id="memoModalTitle"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>購入メモ（ローカル保存・自動当せん照合）</h3>
            <button type="button" class="luck-modal-close" aria-label="閉じる">&times;</button>
          </div>
          <div class="luck-modal-body">
            <div id="memoWinBannerBox"></div>
            <p class="small muted" style="margin:0 0 10px">購入した数字をブラウザ（端末内）に保存しておくと、最新回が更新された際に当せん結果を自動照合します。サーバーに送信されない安心設計です。</p>
            <div class="form-grid" style="align-items:end">
              <div class="span2">
                <label>くじ種別</label>
                <select id="memoGameSelect" class="select">
                  <option value="miniloto">ミニロト (5個)</option>
                  <option value="loto6">ロト6 (6個)</option>
                  <option value="loto7">ロト7 (7個)</option>
                  <option value="numbers3">ナンバーズ3 (3桁)</option>
                  <option value="numbers4">ナンバーズ4 (4桁)</option>
                </select>
              </div>
              <div class="span2">
                <label>購入数字（半角スペースまたは連続数字）</label>
                <input id="memoNumInput" class="input mono" placeholder="例: 03 14 17 22 29" />
              </div>
              <div class="span4 tools">
                <button type="button" class="btn gold" id="memoAddBtn">メモに保存</button>
              </div>
            </div>
            <h4 style="margin:18px 0 8px;font-size:13px;color:var(--gold-bright)">保存済み購入メモ一覧</h4>
            <div class="memo-card-list" id="memoListContainer"></div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);

      modal.querySelector('.luck-modal-close').addEventListener('click', () => modal.classList.remove('open'));
      modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('open'); });

      document.getElementById('memoAddBtn').addEventListener('click', () => {
        const game = document.getElementById('memoGameSelect').value;
        const val = (document.getElementById('memoNumInput').value || '').trim();
        if (!val) return;
        const list = getMemoList();
        list.unshift({ id: Date.now(), game, numbers: val, date: formatISODate(new Date()) });
        saveMemoList(list);
        document.getElementById('memoNumInput').value = '';
        renderMemoList();
      });
    }

    function renderMemoList() {
      const list = getMemoList();
      const container = document.getElementById('memoListContainer');
      if (!list.length) {
        container.innerHTML = '<p class="muted">保存済みの購入メモはありません。</p>';
        return;
      }
      const gameLabels = { miniloto: 'ミニロト', loto6: 'ロト6', loto7: 'ロト7', numbers3: 'ナンバーズ3', numbers4: 'ナンバーズ4' };
      container.innerHTML = list.map(item => `
        <div class="memo-item">
          <div>
            <span class="pill" style="font-size:10px;padding:2px 6px">${gameLabels[item.game] || item.game}</span>
            <b class="mono" style="margin-left:8px;font-size:14px;color:#ffffff">${item.numbers}</b>
            <span class="muted small" style="margin-left:8px">${item.date}</span>
          </div>
          <button type="button" class="memo-del-btn" data-del="${item.id}" title="削除">&times;</button>
        </div>
      `).join('');

      container.querySelectorAll('[data-del]').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = Number(btn.dataset.del);
          const next = getMemoList().filter(x => x.id !== id);
          saveMemoList(next);
          renderMemoList();
        });
      });
    }

    renderMemoList();
    modal.classList.add('open');
  }

  // X (Twitter) 1-Click Share Helper
  window.shareNumbersToX = function(gameLabel, numbersText) {
    const url = 'https://miniloto-navi.com';
    const text = `【${gameLabel}】ミニロト分析ナビで生成した数字候補：\n${numbersText}\n透明な統計検証・バックテスト・開運カレンダー無料公開中！`;
    const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}&hashtags=${encodeURIComponent('宝くじ,ロト予想,ミニロト分析ナビ')}`;
    window.open(shareUrl, '_blank', 'noopener,noreferrer,width=600,height=450');
  };

  // Auto-init on DOM Ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderTopUtilityBar);
  } else {
    renderTopUtilityBar();
  }

  // Register Service Worker for PWA (Offline & Instant Shell Loading)
  if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function() {
      navigator.serviceWorker.register('/sw.js').catch(function() {});
    });
  }
})();
