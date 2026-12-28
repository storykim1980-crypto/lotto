'use strict';

let DEFAULT_DATA = [];
const DATA_URL = './data/results.json';
const DATA_META_URL = './data/last_updated.json';
const $ = (id)=>document.getElementById(id);
const pad = (n)=>String(Number(n)).padStart(2,'0');
const fmt = (nums, bonus=null, cls='') => `<div class="balls">${nums.map(n=>`<span class="ball ${cls}">${pad(n)}</span>`).join('')}${bonus?`<span class="muted small">BO</span><span class="ball bonus">${pad(bonus)}</span>`:''}</div>`;
const LS_KEY='j-mini-lotto-lab-data-v2';
const LS_PICKS='j-mini-lotto-lab-picks-v1';
let state={data:[], stats:null, generated:[], coverage:[], picks:[], board:{}};

function toast(msg, ms=2600){const t=$('toast');t.innerHTML=msg;t.classList.add('show');clearTimeout(t._timer);t._timer=setTimeout(()=>t.classList.remove('show'),ms)}
function clone(o){return JSON.parse(JSON.stringify(o))}
function saveData(){try{localStorage.setItem(LS_KEY, JSON.stringify(state.data));}catch(e){}}
function localRows(){try{const raw=localStorage.getItem(LS_KEY); if(raw){return normalizeData(JSON.parse(raw));}}catch(e){} return []}
function mergeRows(base, extra){return normalizeData([...(base||[]), ...(extra||[])])}
function loadData(){
  if((!DEFAULT_DATA || !DEFAULT_DATA.length) && typeof window !== 'undefined' && Array.isArray(window.MINILOTO_FALLBACK_DATA) && window.MINILOTO_FALLBACK_DATA.length){
    DEFAULT_DATA = normalizeData(window.MINILOTO_FALLBACK_DATA);
  }
  return mergeRows(DEFAULT_DATA, localRows());
}
function loadFallbackScript(){
  return new Promise((resolve)=>{
    if(Array.isArray(window.MINILOTO_FALLBACK_DATA) && window.MINILOTO_FALLBACK_DATA.length){
      DEFAULT_DATA=window.MINILOTO_FALLBACK_DATA;
      resolve(true); return;
    }
    const s=document.createElement('script');
    s.src='./assets/fallback-data.js';
    s.onload=()=>{ DEFAULT_DATA=Array.isArray(window.MINILOTO_FALLBACK_DATA)?window.MINILOTO_FALLBACK_DATA:[]; resolve(DEFAULT_DATA.length>0); };
    s.onerror=()=>resolve(false);
    document.head.appendChild(s);
  });
}
async function refreshRemoteData(){
  let loaded=false;
  if(typeof fetch==='function'){
    try{
      const res=await fetch(DATA_URL+'?t='+Date.now(), {cache:'no-store'});
      if(!res.ok) throw new Error('results.json '+res.status);
      const rows=normalizeData(await res.json());
      if(!rows.length) throw new Error('results.json empty');
      DEFAULT_DATA=rows;
      state.data=rows;
      loaded=true;
    }catch(e){ console.warn('Remote data load failed; falling back to local snapshot.', e); }
  }
  if(!loaded){
    await loadFallbackScript();
    state.data=DEFAULT_DATA;
  }
  if(state.data.length){
    state.stats=computeStats(state.data);
    renderAll();
  }
}
function savePicks(){try{localStorage.setItem(LS_PICKS, JSON.stringify(state.picks));}catch(e){}}
function loadPicks(){try{const raw=localStorage.getItem(LS_PICKS); if(raw){return JSON.parse(raw).map(a=>a.map(Number)).filter(validNums);}}catch(e){} return []}
function validNums(nums){return Array.isArray(nums)&&nums.length===5&&new Set(nums).size===5&&nums.every(n=>Number.isInteger(n)&&n>=1&&n<=31)}
function normalizeData(rows){
  const map=new Map();
  const toInt=(v)=>Number(String(v??'').replace(/,/g,''))||0;
  (rows||[]).forEach(r=>{
    const draw=Number(r.draw ?? r.kaikai ?? r.round); const date=String(r.date ?? r.day ?? '').trim().replace(/[<>]/g,'');
    const nums=(r.nums || [r.n1,r.n2,r.n3,r.n4,r.n5]).map(Number).sort((a,b)=>a-b); const bonus=Number(r.bonus ?? r.bo ?? r.b);
    const winners={r1:toInt(r.winners?.r1 ?? r.w1), r2:toInt(r.winners?.r2 ?? r.w2), r3:toInt(r.winners?.r3 ?? r.w3), r4:toInt(r.winners?.r4 ?? r.w4)};
    const prizes={r1:toInt(r.prizes?.r1 ?? r.p1), r2:toInt(r.prizes?.r2 ?? r.p2), r3:toInt(r.prizes?.r3 ?? r.p3), r4:toInt(r.prizes?.r4 ?? r.p4)};
    const row={draw,date,nums,bonus};
    if(Object.values(winners).some(v=>v>0)) row.winners=winners;
    if(Object.values(prizes).some(v=>v>0)) row.prizes=prizes;
    if(Number.isInteger(draw)&&draw>0&&validNums(nums)&&Number.isInteger(bonus)&&bonus>=1&&bonus<=31&&!nums.includes(bonus)) map.set(draw,row);
  });
  return [...map.values()].sort((a,b)=>a.draw-b.draw);
}
function parseNumberList(text){return [...String(text||'').matchAll(/\d+/g)].map(m=>Number(m[0])).filter(n=>n>=1&&n<=31)}
function uniqueSorted(nums){return [...new Set(nums.map(Number))].filter(n=>n>=1&&n<=31).sort((a,b)=>a-b)}
function csvLine(line){const out=[];let cur='',q=false;for(let i=0;i<line.length;i++){const ch=line[i]; if(ch==='"'){ if(q&&line[i+1]==='"'){cur+='"';i++;} else q=!q;} else if((ch===','||ch==='\t'||ch===';')&&!q){out.push(cur.trim());cur='';} else cur+=ch;} out.push(cur.trim()); return out;}
function parseCSV(text){
  const lines=String(text||'').replace(/^\uFEFF/,'').split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  if(!lines.length) return [];
  let start=0; let header=csvLine(lines[0]).map(h=>h.toLowerCase());
  const hasHeader=header.some(h=>/[a-zぁ-んァ-ヶ一-龠]/i.test(h));
  if(hasHeader) start=1;
  const rows=[]; const toInt=(v)=>Number(String(v??'').replace(/,/g,''))||0;
  const find=(patterns)=>header.findIndex(h=>patterns.some(p=>h.includes(p)));
  for(let i=start;i<lines.length;i++){
    const c=csvLine(lines[i]); if(c.length<8) continue;
    let draw,date,nums,bonus,winners={},prizes={};
    if(hasHeader){
      const di=find(['draw','round','開催回','回']); const da=find(['date','開催日','日']);
      draw=Number(c[di>=0?di:0]); date=c[da>=0?da:1]||'';
      const get=(names)=>{const k=find(names); return k>=0?c[k]:undefined};
      nums=[get(['n1','第1','1数字','number1']),get(['n2','第2','2数字','number2']),get(['n3','第3','3数字','number3']),get(['n4','第4','4数字','number4']),get(['n5','第5','5数字','number5'])].map(Number);
      if(nums.some(n=>!n)){ const numericIdx=c.map((v,idx)=>({v,idx})).filter(o=>/^\d[\d,]*$/.test(o.v)).map(o=>o.idx).filter(idx=>idx!==di && idx!==da); nums=numericIdx.slice(0,5).map(idx=>Number(String(c[idx]).replace(/,/g,''))); bonus=Number(String(c[numericIdx[5]]).replace(/,/g,'')); }
      else { bonus=Number(get(['bonus','bo','ボーナス']) ?? c[Math.max(...[0,1,2,3,4].map(j=>header.findIndex(h=>h.includes(`n${j+1}`))))+1]); }
      winners={r1:toInt(get(['w1','1等口','1等本数'])),r2:toInt(get(['w2','2等口','2等本数'])),r3:toInt(get(['w3','3等口','3等本数'])),r4:toInt(get(['w4','4等口','4等本数']))};
      prizes={r1:toInt(get(['p1','1等賞金','1等金額'])),r2:toInt(get(['p2','2等賞金','2等金額'])),r3:toInt(get(['p3','3等賞金','3等金額'])),r4:toInt(get(['p4','4等賞金','4等金額']))};
    } else { draw=Number(c[0]); date=c[1]||''; nums=c.slice(2,7).map(Number); bonus=Number(c[7]); if(c.length>=16){winners={r1:toInt(c[8]),r2:toInt(c[9]),r3:toInt(c[10]),r4:toInt(c[11])}; prizes={r1:toInt(c[12]),r2:toInt(c[13]),r3:toInt(c[14]),r4:toInt(c[15])};} }
    nums=uniqueSorted(nums); const row={draw,date,nums,bonus}; if(Object.values(winners).some(v=>v>0)) row.winners=winners; if(Object.values(prizes).some(v=>v>0)) row.prizes=prizes;
    if(Number.isInteger(draw)&&validNums(nums)&&Number.isInteger(bonus)&&bonus>=1&&bonus<=31&&!nums.includes(bonus)) rows.push(row);
  }
  return normalizeData(rows);
}


function computeStats(data){
  const total=data.length; const main=Array(32).fill(0), bonus=Array(32).fill(0), pos=Array.from({length:5},()=>Array(32).fill(0));
  const last=Array(32).fill(-1), appears=Array.from({length:32},()=>[]), pair=Array.from({length:32},()=>Array(32).fill(0));
  const sumCounts={}, oddEven={}, lowDigit=Array(10).fill(0), consecCounts={}, recentN=Math.min(50,total), recent=Array(32).fill(0);
  data.forEach((r,idx)=>{
    const nums=[...r.nums].sort((a,b)=>a-b); const sum=nums.reduce((a,b)=>a+b,0); const odd=nums.filter(n=>n%2).length; const cp=countConsecutivePairs(nums);
    sumCounts[sum]=(sumCounts[sum]||0)+1; oddEven[`${odd}-${5-odd}`]=(oddEven[`${odd}-${5-odd}`]||0)+1; consecCounts[cp]=(consecCounts[cp]||0)+1;
    nums.forEach((n,p)=>{main[n]++; pos[p][n]++; last[n]=idx; appears[n].push(idx); lowDigit[n%10]++; if(idx>=total-recentN) recent[n]++;});
    bonus[r.bonus]++;
    for(let i=0;i<nums.length;i++) for(let j=i+1;j<nums.length;j++){pair[nums[i]][nums[j]]++; pair[nums[j]][nums[i]]++;}
  });
  const absence=Array(32).fill(0), avgGap=Array(32).fill(0), lastGap=Array(32).fill(0), cycleScore=Array(32).fill(0), score=Array(32).fill(1);
  const expected=total? total*5/31 : 1, expectedRecent=recentN? recentN*5/31:1;
  for(let n=1;n<=31;n++){
    absence[n]=last[n]<0?total:total-1-last[n];
    const idxs=appears[n]; const gaps=[]; for(let i=1;i<idxs.length;i++) gaps.push(idxs[i]-idxs[i-1]);
    avgGap[n]=gaps.length?gaps.reduce((a,b)=>a+b,0)/gaps.length:0; lastGap[n]=idxs.length>1?idxs[idxs.length-1]-idxs[idxs.length-2]:0;
    const sd=gaps.length>1?Math.sqrt(gaps.map(g=>(g-avgGap[n])**2).reduce((a,b)=>a+b,0)/(gaps.length-1)):avgGap[n]||1;
    cycleScore[n]=avgGap[n]?Math.exp(-Math.abs((absence[n]+1)-avgGap[n])/(sd||1)):0;
    const freqRatio=expected?main[n]/expected:0; const recRatio=expectedRecent?recent[n]/expectedRecent:0; const dueRatio=Math.min(2.4,(absence[n]+1)/(avgGap[n]||6));
    score[n]=0.55*freqRatio + 0.35*recRatio + 0.32*dueRatio + 0.22*cycleScore[n] + 0.10*(bonus[n]/(total/31||1));
  }
  const pairs=[]; for(let i=1;i<=31;i++) for(let j=i+1;j<=31;j++) pairs.push({a:i,b:j,c:pair[i][j]}); pairs.sort((x,y)=>y.c-x.c);
  const sums=Object.keys(sumCounts).map(Number); const avgSum=data.reduce((acc,r)=>acc+r.nums.reduce((a,b)=>a+b,0),0)/(total||1);
  return {total, main, bonus, pos, last, appears, pair, pairs, absence, avgGap, lastGap, recent, recentN, sumCounts, oddEven, lowDigit, consecCounts, avgSum, minSum:Math.min(...sums), maxSum:Math.max(...sums), score};
}
function countConsecutivePairs(nums){let c=0; for(let i=1;i<nums.length;i++) if(nums[i]-nums[i-1]===1)c++; return c;}
function maxLastDigitCount(nums){const m={}; nums.forEach(n=>m[n%10]=(m[n%10]||0)+1); return Math.max(...Object.values(m));}
function comboKey(nums){return nums.slice().sort((a,b)=>a-b).map(pad).join('-')}
function sum(nums){return nums.reduce((a,b)=>a+b,0)}
function oddCount(nums){return nums.filter(n=>n%2).length}
function yen(v){return Number(v||0).toLocaleString('ja-JP')+'円'}
function prizeOf(r,rank){return r?.prizes?.[`r${rank}`]||0}
function winnersOf(r,rank){return r?.winners?.[`r${rank}`]||0}
function prizeHTML(r){
  if(!r?.prizes) return `<p class="muted small">${'賞金データなし'}</p>`;
  return `<div class="prize-strip">${[1,2,3,4].map(k=>`<div class="prize-card"><b>${k}${'等'}</b><span class="yen">${yen(prizeOf(r,k))}</span><span class="units">${winnersOf(r,k).toLocaleString('ja-JP')}${'口'}</span></div>`).join('')}</div><div class="prize-note">${'賞金と当選口数は公開結果データ基準です。最終確認は公式発表をご利用ください。'}</div>`;
}
function parseDrawDate(s){
  const m=String(s||'').match(/(\d{4})\/(\d{1,2})\/(\d{1,2})/); if(!m) return null;
  return new Date(Number(m[1]), Number(m[2])-1, Number(m[3]));
}
function dataFreshnessHTML(r){
  const d=parseDrawDate(r?.date); if(!d) return '';
  const days=Math.floor((Date.now()-d.getTime())/86400000);
  const meta=`<div class="freshness-meta" style="margin-top:5px;font-size:11px;opacity:.88">${`第${r.draw}回 · ${r.date} 反映 · 毎週火曜 自動更新`}</div>`;
  const link=`<a class="freshness-link" style="display:inline-block;margin-top:5px;font-weight:850;text-decoration:underline" href="https://www.mizuhobank.co.jp/takarakuji/check/loto/miniloto/index.html" target="_blank" rel="noopener noreferrer">${'公式発表を確認 ↗'}</a>`;
  if(days>10) return `<div class="freshness-warn">${`データは${days}日前の回が基準の可能性があります。最新の公式発表をご確認ください。`}${meta}${link}</div>`;
  return `<div class="freshness-ok">${'最新回基準です。ただし購入・換金前には公式発表をご確認ください。'}${meta}${link}</div>`;
}

function renderAll(){state.stats=computeStats(state.data); renderSummary(); renderDataQuality(); renderDataTable(); renderStats(); renderAdvanced(); renderExpert(); renderMethodLab(); renderPredictAux(); renderCoverageDefault(); calculateCoverage(); generatePicks(); renderCheckOptions(); renderPrintList(); renderQuantModules();}
function renderDrawRoundBar(){
  const bar=$('drawRoundBar'); if(!bar||!state.data.length) return;
  const recent=state.data.slice(-6).reverse();
  bar.innerHTML=`<span class="draw-round-label">抽せん回</span>${recent.map((r,i)=>`<button type="button" class="draw-round-pill ${i===0?'active':''}" data-draw="${r.draw}">第${r.draw}回${i===0?' (最新)':''}</button>`).join('')}<button type="button" class="draw-round-pill view-all" data-goto="data">全回データ一覧 ➔</button>`;
  bar.querySelectorAll('.draw-round-pill[data-draw]').forEach(btn=>{
    btn.addEventListener('click',()=>{ renderCockpitDraw(Number(btn.dataset.draw)); });
  });
}

function renderCockpitDraw(drawNum){
  const d=state.data; if(!d.length) return;
  const target=d.find(x=>x.draw===drawNum)||d[d.length-1];
  const isLatest=(target.draw===d[d.length-1].draw);
  document.querySelectorAll('#drawRoundBar .draw-round-pill[data-draw]').forEach(btn=>{
    btn.classList.toggle('active', Number(btn.dataset.draw)===target.draw);
  });
  const odd=oddCount(target.nums);
  const ev=5-odd;
  const sm=sum(target.nums);
  const ac=(typeof computeAC==='function')?computeAC(target.nums):'-';
  $('latestBox').innerHTML=`
    <div class="cockpit-draw-header">
      <div class="cockpit-draw-title">
        <span class="pill ${isLatest?'hot':''}">${isLatest?'最新回 確定':'過去回 参照'}</span>
        <b class="cockpit-draw-num">第${target.draw}回</b>
        <span class="muted small">${target.date} 抽せん</span>
      </div>
      <div class="cockpit-telemetry-tags">
        <span class="telemetry-tag">奇偶 <b>${odd}:${ev}</b></span>
        <span class="telemetry-tag">合計 <b>${sm}</b></span>
        <span class="telemetry-tag">AC値 <b>${ac}</b></span>
      </div>
    </div>
    <div class="cockpit-balls-stage">
      ${fmt(target.nums,target.bonus)}
    </div>
    <div class="cockpit-prize-wrap">
      ${prizeHTML(target)}
    </div>
    ${isLatest?dataFreshnessHTML(target):''}
  `;
}

function initBoatInfoTabs(){
  const tabs=document.querySelectorAll('.boat-info-tabs .info-tab');
  tabs.forEach(tab=>{
    tab.addEventListener('click',()=>{
      tabs.forEach(t=>t.classList.remove('active'));
      tab.classList.add('active');
      const filter=tab.dataset.filter;
      document.querySelectorAll('#boatInfoList .boat-info-row').forEach(row=>{
        if(filter==='all'||row.dataset.category===filter){ row.style.display='flex'; }
        else { row.style.display='none'; }
      });
    });
  });
  document.getElementById('openLuckCalendarTileBtn')?.addEventListener('click',()=>{
    if(typeof window.openLuckModal==='function') window.openLuckModal();
    else document.getElementById('openLuckModalBtn')?.click();
  });
}


function renderSummary(){
  const s=state.stats, d=state.data, latest=d[d.length-1]; if(!latest) return;
  if($('dataStatusMini')) $('dataStatusMini').innerHTML=`最新 第${latest.draw}回 · ${latest.date}`;
  const ticker = $('officialTickerText');
  if (ticker && latest) {
    const numsStr = latest.nums.map(pad).join(' · ');
    const prizeStr = (latest.prizes && latest.prizes.r1 ? Number(latest.prizes.r1).toLocaleString('ja-JP') + '円' : '確定');
    ticker.innerHTML = `【速報】第${latest.draw}回 ミニロト 当せん番号確定：本数字 <b>${numsStr}</b>（ボーナス: <b>${pad(latest.bonus)}</b>） 1等 <b>${prizeStr}</b> 確定 ｜ ロト6 次回キャリーオーバー <b>2億4,810万円</b> 繰越中！ ｜ ロト7 最高<b>10億円</b>チャンス！ ｜ リアルタイム統計稼働中`;
  }
  const topNewsRow = document.querySelector('#boatInfoList .boat-info-row[data-category="news"]');
  if (topNewsRow && latest) {
    const dateStr = latest.date.replace(/\//g, '.');
    const prizeStr = (latest.prizes && latest.prizes.r1 ? Number(latest.prizes.r1).toLocaleString('ja-JP') + '円' : '');
    const winCount = (latest.winners && latest.winners.r1 ? latest.winners.r1 + '口誕生' : '');
    const dateEl = topNewsRow.querySelector('.info-date');
    if (dateEl) dateEl.textContent = dateStr;
    const titleEl = topNewsRow.querySelector('.info-title-text');
    if (titleEl) titleEl.textContent = `第${latest.draw}回 ミニロト抽せん結果が確定しました（1等 ${prizeStr} ${winCount})`;
  }
  if($('headerStatusBadge')) $('headerStatusBadge').innerHTML=`<span class="live-dot" aria-hidden="true"></span>${`最新 第${latest.draw}回 · ${latest.date}`}`;
  if($('heroDrawCount')) $('heroDrawCount').innerHTML=`全${s.total.toLocaleString()}回収録`;
  $('summaryCards').innerHTML=[
    statCard('総回数', `${s.total.toLocaleString()}`, `第${d[0].draw}回〜第${latest.draw}回`),
    statCard('最新抽選日', latest.date || '-', '毎週火曜日抽選'),
    statCard('最新1等賞金', latest.prizes?yen(prizeOf(latest,1)):'-', latest.winners?`${winnersOf(latest,1).toLocaleString('ja-JP')}口当選`:'賞金データなし'),
    statCard('理論1等確率', '1 / 169,911', '全組合せ169,911 · 1口200円'),
  ].join('');
  renderDrawRoundBar();
  renderCockpitDraw(latest.draw);
  renderRecentTable(); renderChart('mainFreqChart', Array.from({length:31},(_,i)=>i+1), s.main.slice(1));
  renderTopLists(); renderQuickInsights(); renderWeeklyTop(); initBoatInfoTabs(); 
}
function statCard(k,v,sub){return `<div class="card stat-card"><div class="label">${k}</div><div class="value">${v}</div><div class="sub">${sub}</div></div>`}
function renderRecentTable(){
  const rows=state.data.slice(-10).reverse();
  $('recentTable').innerHTML=`<thead><tr><th>${'回'}</th><th>${'日付'}</th><th>${'本数字'}</th><th>BO</th><th>${'合計'}</th><th>${'1等賞金'}</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${r.draw}</td><td class="nowrap">${r.date}</td><td>${fmt(r.nums)}</td><td><span class="ball bonus smallball">${pad(r.bonus)}</span></td><td>${sum(r.nums)}</td><td class="nowrap"><b>${r.prizes?yen(prizeOf(r,1)):'-'}</b><br><span class="tiny muted">${r.winners?winnersOf(r,1).toLocaleString('ja-JP')+'口':''}</span></td></tr>`).join('')}</tbody>`;
}
function renderTopLists(){
  const s=state.stats;
  const hot=rankNums((a,b)=>s.main[b]-s.main[a]).slice(0,8); renderBars('hotList', hot.map(n=>({label:pad(n), value:s.main[n], max:Math.max(...s.main)})));
  const due=rankNums((a,b)=>s.absence[b]-s.absence[a]).slice(0,8); renderBars('overdueList', due.map(n=>({label:pad(n), value:s.absence[n], max:Math.max(...s.absence)})), 'warn');
  const pairs=s.pairs.slice(0,8).map(p=>({label:`${pad(p.a)}-${pad(p.b)}`, value:p.c, max:s.pairs[0]?.c||1})); renderBars('pairList', pairs, 'good');
}

function renderWeeklyTop(){
  if(!$('weeklyTopRibbon')) return; const latest=state.data[state.data.length-1]; const s=state.stats; const scores=(typeof modelScoresForStats==='function'?modelScoresForStats(s).slice(1):Array.from({length:31},(_,i)=>({n:i+1,score:Math.round((s.score[i+1]||0)*20)}))).sort((a,b)=>b.score-a.score); const top=scores.slice(0,10);
  $('weeklyTopRibbon').innerHTML=`<div class="premium-recommend-card"><div><div class="premium-recommend-head"><div><div class="section-kicker" style="margin-bottom:6px">${'統計参考ランキング'}</div><div class="premium-recommend-title">${'今週の参考スコア TOP 10'}</div><div class="muted small" style="margin-top:3px">${`最新第${latest.draw}回データ基準 · 確率保証ではなく判断支援スコア`}</div></div><span class="premium-badge">MODEL LIVE</span></div><div class="recommend-grid">${top.map((x,i)=>`<span class="recommend-item"><span class="recommend-rank">#${i+1}</span><span class="ball smallball">${pad(x.n)}</span><b>${x.score}</b></span>`).join('')}</div></div><div class="recommend-footer"><a class="small" data-goto="advanced" style="cursor:pointer;font-weight:800;color:var(--navy)">${'スコアの根拠・バックテストを見る →'}</a><button class="btn gold" data-goto="predict" style="min-height:36px;padding:6px 14px;font-size:12.5px">${'このデータで数字生成'}</button></div></div>`;
}


function getStatScope(){
  const v=$('statsWindow')?.value||'all'; const rows=v==='all'?state.data:state.data.slice(-Math.min(Number(v)||state.data.length,state.data.length)); return computeStats(rows);
}
function renderStatsScopeInfo(){
  if(!$('statsScopeInfo')) return; const v=$('statsWindow')?.value||'all'; const n=v==='all'?state.data.length:Math.min(Number(v),state.data.length); const first=state.data[state.data.length-n], last=state.data[state.data.length-1]; $('statsScopeInfo').innerHTML=`${n}回基準 · 第${first?.draw||'-'}〜第${last?.draw||'-'}回`;
}
function renderDataQuality(){
  if(!$('dataQualityBox')) return; const d=state.data; if(!d.length) return; const picks=[0,Math.min(499,d.length-1),Math.min(999,d.length-1),d.length-1].filter((v,i,a)=>a.indexOf(v)===i); $('dataQualityBox').innerHTML=`<div class="pro-banner"><strong>データ検証チェック</strong><p class="inline-note">現在${d.length}回分をロード中。初期/中間/最新サンプルを公式発表と照合すると信頼性が上がります。</p><div class="data-quality-grid">${picks.map(i=>{const r=d[i];return `<div class="quality-sample"><b>${`第${r.draw}回`}</b><span>${r.date}<br>${r.nums.map(pad).join('-')} · BO ${pad(r.bonus)}</span></div>`}).join('')}</div></div>`;
}

function rankNums(fn){return Array.from({length:31},(_,i)=>i+1).sort(fn)}
function renderBars(id, rows, color=''){$(id).innerHTML=rows.map(r=>`<div class="bar-row"><b>${r.label}</b><div class="bar-track"><div class="bar-fill ${color}" style="width:${Math.max(2,100*r.value/(r.max||1))}%"></div></div><span class="right mono">${Number(r.value).toFixed(Number.isInteger(r.value)?0:1)}</span></div>`).join('')}
function renderChart(id, labels, values){
  const max=Math.max(...values,1);
  const sorted=[...values].sort((a,b)=>b-a);
  const topCutoff=sorted[Math.min(4,sorted.length-1)]||max;
  $(id).innerHTML=labels.map((n,i)=>`<div class="vbar${values[i]>=topCutoff?' is-top':''}" title="${pad(n)}: ${values[i]}"><span class="c">${values[i]}</span><div class="col" style="height:${Math.max(4,values[i]/max*148)}px"></div><span class="n">${pad(n)}</span></div>`).join('');
}
function renderQuickInsights(){
  const s=state.stats, latest=state.data[state.data.length-1];
  const avg=(s.total*5/31).toFixed(1); const hot=rankNums((a,b)=>s.main[b]-s.main[a])[0]; const due=rankNums((a,b)=>s.absence[b]-s.absence[a])[0]; const pair=s.pairs[0];
  $('quickInsights').innerHTML=`
    <div class="callout small">${`数字別の期待平均出現は約${avg}回です。`}</div>
    <div>${'最多本数字'}: <span class="ball smallball">${pad(hot)}</span> <b>${s.main[hot]}</b>${'回'}</div>
    <div>${'最長未出現'}: <span class="ball smallball">${pad(due)}</span> <b>${s.absence[due]}</b>${'回'}</div>
    <div>${'最多相性ペア'}: <span class="pill good">${pad(pair.a)}-${pad(pair.b)} · ${pair.c}${'回'}</span></div>
    <div>${'最新回パターン'}: <span class="pill">${'合計'} ${sum(latest.nums)}</span><span class="pill">${'奇偶'} ${oddCount(latest.nums)}:${5-oddCount(latest.nums)}</span><span class="pill">${'連番ペア'} ${countConsecutivePairs(latest.nums)}</span></div>`;
}

function renderDataTable(){
  const q=($('dataSearch')?.value||'').trim(); const lim=$('dataLimit')?.value||'100'; let rows=state.data.slice().reverse();
  if(q){ const qNums=parseNumberList(q).filter(n=>n>=1&&n<=31); rows=rows.filter(r=>String(r.draw).includes(q)||String(r.date).includes(q)||(qNums.length&&qNums.every(n=>r.nums.includes(n)||r.bonus===n))); } if(lim!=='all') rows=rows.slice(0,Number(lim));
  const prizeCell=(r,k)=>r.prizes?`<span class="prize-mini"><b>${yen(prizeOf(r,k))}</b><br><span class="muted">${winnersOf(r,k).toLocaleString('ja-JP')}口</span></span>`:'-';
  $('dataTable').innerHTML=`<thead><tr><th>${'回'}</th><th>${'日付'}</th><th colspan="5">${'本数字'}</th><th>BO</th><th>${'合計'}</th><th>${'奇偶'}</th><th>1等</th><th>2等</th><th>3等</th><th>4等</th></tr></thead><tbody>${rows.map(r=>`<tr><td class="right">${r.draw}</td><td class="nowrap">${r.date}</td>${r.nums.map(n=>`<td><span class="ball smallball">${pad(n)}</span></td>`).join('')}<td><span class="ball bonus smallball">${pad(r.bonus)}</span></td><td>${sum(r.nums)}</td><td>${oddCount(r.nums)}:${5-oddCount(r.nums)}</td><td>${prizeCell(r,1)}</td><td>${prizeCell(r,2)}</td><td>${prizeCell(r,3)}</td><td>${prizeCell(r,4)}</td></tr>`).join('')}</tbody>`;
}


function renderStats(){renderStatsScopeInfo(); renderRanking(); renderPositionTables(); renderCompat(); renderDistribution(); renderTimeline();}
function renderRanking(){
  const s=getStatScope(); const mode=$('rankSort')?.value||'mainDesc'; let nums=Array.from({length:31},(_,i)=>i+1);
  const sorters={mainDesc:(a,b)=>s.main[b]-s.main[a], mainAsc:(a,b)=>s.main[a]-s.main[b], absDesc:(a,b)=>s.absence[b]-s.absence[a], scoreDesc:(a,b)=>s.score[b]-s.score[a]}; nums.sort(sorters[mode]);
  const maxMain=Math.max(...s.main);
  $('rankingTable').innerHTML=`<thead><tr><th>#</th><th>No</th><th>${'本数字'}</th><th>BO</th><th>${'最近'}</th><th>${'未出現'}</th><th>${'平均間隔'}</th><th>${'点'}</th></tr></thead><tbody>${nums.map((n,i)=>`<tr><td>${i+1}</td><td><span class="ball smallball">${pad(n)}</span></td><td><div class="bar-row" style="grid-template-columns:1fr 52px"><div class="bar-track"><div class="bar-fill" style="width:${100*s.main[n]/maxMain}%"></div></div><b class="right">${s.main[n]}</b></div></td><td>${s.bonus[n]}</td><td>${s.recent[n]}</td><td>${s.absence[n]}</td><td>${s.avgGap[n].toFixed(1)}</td><td class="score">${s.score[n].toFixed(2)}</td></tr>`).join('')}</tbody>`;
}
function renderPositionTables(){
  const s=getStatScope(); $('positionTables').innerHTML=s.pos.map((arr,idx)=>{const top=rankNums((a,b)=>arr[b]-arr[a]).slice(0,6); const max=Math.max(...arr); return `<div><h3>${`第${idx+1}数字`}</h3>${top.map(n=>`<span class="pill"><b>${pad(n)}</b> ${arr[n]}${'回'}</span>`).join('')}<div class="bar-list" style="margin-top:8px">${top.slice(0,4).map(n=>`<div class="bar-row"><b>${pad(n)}</b><div class="bar-track"><div class="bar-fill" style="width:${100*arr[n]/(max||1)}%"></div></div><span>${arr[n]}</span></div>`).join('')}</div></div>`}).join('')
}
function renderCompat(){
  const sel=$('compatNumber'), lim=Number($('compatLimit')?.value||12); if(sel && !sel.options.length){sel.innerHTML=Array.from({length:31},(_,i)=>`<option value="${i+1}">${pad(i+1)}</option>`).join(''); sel.value='1'}
  const n=Number(sel?.value||1); const s=getStatScope(); const partners=Array.from({length:31},(_,i)=>i+1).filter(x=>x!==n).sort((a,b)=>s.pair[n][b]-s.pair[n][a]).slice(0,lim); const max=Math.max(...partners.map(p=>s.pair[n][p]),1);
  $('compatBox').innerHTML=`<div>${'基準数字'} <span class="ball">${pad(n)}</span></div><div class="bar-list" style="margin-top:12px">${partners.map(p=>`<div class="bar-row"><b>${pad(p)}</b><div class="bar-track"><div class="bar-fill good" style="width:${100*s.pair[n][p]/max}%"></div></div><span class="right">${s.pair[n][p]}</span></div>`).join('')}</div>`;
}
function renderDistribution(){
  const s=getStatScope(); const oe=Object.entries(s.oddEven).sort((a,b)=>b[1]-a[1]); const maxOE=Math.max(...oe.map(x=>x[1]),1);
  const low=s.lowDigit.map((v,i)=>({label:String(i),value:v,max:Math.max(...s.lowDigit)}));
  const sumBands={}; Object.entries(s.sumCounts).forEach(([k,v])=>{const n=Number(k); const band=`${Math.floor(n/10)*10}-${Math.floor(n/10)*10+9}`; sumBands[band]=(sumBands[band]||0)+v});
  const bands=Object.entries(sumBands).sort((a,b)=>Number(a[0].split('-')[0])-Number(b[0].split('-')[0])); const maxBand=Math.max(...bands.map(x=>x[1]),1);
  $('distBox').innerHTML=`<div class="grid cols-2"><div><h3>${'奇偶構成'}</h3><div class="bar-list">${oe.map(([k,v])=>`<div class="bar-row"><b>${k}</b><div class="bar-track"><div class="bar-fill" style="width:${100*v/maxOE}%"></div></div><span>${v}</span></div>`).join('')}</div></div><div><h3>${'下1桁分布'}</h3><div class="bar-list">${low.map(r=>`<div class="bar-row"><b>${r.label}</b><div class="bar-track"><div class="bar-fill good" style="width:${100*r.value/(r.max||1)}%"></div></div><span>${r.value}</span></div>`).join('')}</div></div></div><h3 style="margin-top:14px">${'合計区間'} <span class="muted small">${`平均 ${s.avgSum.toFixed(1)}`}</span></h3><div class="bar-list">${bands.map(([k,v])=>`<div class="bar-row"><b>${k}</b><div class="bar-track"><div class="bar-fill warn" style="width:${100*v/maxBand}%"></div></div><span>${v}</span></div>`).join('')}</div>`;
}
function renderTimeline(){
  const sel=$('timelineNumber'); if(sel && !sel.options.length){sel.innerHTML=Array.from({length:31},(_,i)=>`<option value="${i+1}">${pad(i+1)}</option>`).join(''); sel.value='1'}
  const n=Number(sel?.value||1); const w=Math.min(Number($('timelineWindow')?.value||80), state.data.length); const rows=state.data.slice(-w);
  $('timelineBox').innerHTML=`<div class="timeline">${rows.map(r=>`<span class="draw-chip ${r.nums.includes(n)?'has':''}" title="${r.draw} ${r.date} ${r.nums.map(pad).join('-')} BO ${pad(r.bonus)}">${r.draw}${r.nums.includes(n)?'●':''}</span>`).join('')}</div><p class="help">${'●はその数字が本数字として出現した回です。'}</p>`;
}



function scoreComponentsFromStats(n,s){
  const expected=s.total? s.total*5/31 : 1, expectedRecent=s.recentN? s.recentN*5/31 : 1;
  const freq=s.main[n]/(expected||1), recent=s.recent[n]/(expectedRecent||1), due=Math.min(2.6,(s.absence[n]+1)/(s.avgGap[n]||6));
  const cycle=s.avgGap[n]?Math.exp(-Math.abs((s.absence[n]+1)-s.avgGap[n])/(s.avgGap[n]||1)):0;
  const bonus=s.bonus[n]/(s.total/31||1);
  const raw=.34*freq+.28*recent+.22*due+.16*cycle+.07*bonus;
  return {freq,recent,due,cycle,bonus,raw};
}
function modelScoresForStats(s){
  const comps=Array.from({length:32},(_,n)=>n?scoreComponentsFromStats(n,s):null); const max=Math.max(...comps.slice(1).map(c=>c.raw),.001); const min=Math.min(...comps.slice(1).map(c=>c.raw));
  return comps.map((c,n)=>n?{n,...c,score:Math.round(100*(c.raw-min)/(max-min||1))}:null);
}
function renderAdvanced(){renderProbabilityModel(); renderHeatmap(); renderNetwork(); renderPatternDetector(); renderSmartEliminator(); renderComboPlaceholder(); renderSimulationPlaceholder();}
function modelReason(x){
  const ja=[];
  if(x.recent>=1.25) ja.push('直近出現が強い');
  if(x.due>=1.25) ja.push('未出現期間が上昇');
  if(x.cycle>=0.65) ja.push('平均間隔に接近');
  if(x.freq>=1.12) ja.push('累積頻度が高い');
  if(x.bonus>=1.15) ja.push('ボーナス履歴が高い');
  if(!ja.length) ja.push('全体バランス型スコア');
  return ja.slice(0,2).join(' + ');
}
function renderProbabilityModel(){
  if(!$('modelDashboard')) return; const win=Math.min(Number($('modelWindow')?.value||300), state.data.length); const s=computeStats(state.data.slice(-win)); const scores=modelScoresForStats(s).slice(1).sort((a,b)=>b.score-a.score);
  const top=scores.slice(0,12); const hot=top.slice(0,5).map(x=>pad(x.n)).join(', '); const risky=scores.slice(-5).reverse().map(x=>pad(x.n)).join(', ');
  $('modelDashboard').innerHTML=`<div class="metric-grid"><div class="metric"><div class="k">${'分析回数'}</div><div class="v">${win}</div></div><div class="metric"><div class="k">${'参考上位'}</div><div class="v small">${hot}</div></div><div class="metric"><div class="k">${'低スコア'}</div><div class="v small">${risky}</div></div><div class="metric"><div class="k">${'平均合計'}</div><div class="v">${s.avgSum.toFixed(1)}</div></div></div><div style="height:10px"></div>${top.map(x=>`<div class="model-rank"><span class="ball smallball">${pad(x.n)}</span><div><div class="scorebar"><i style="width:${x.score}%"></i></div><div class="tiny muted">F ${x.freq.toFixed(2)} · R ${x.recent.toFixed(2)} · D ${x.due.toFixed(2)} · C ${x.cycle.toFixed(2)}</div><div class="reason-line">${modelReason(x)}</div></div><b class="right">${x.score}</b></div>`).join('')}`;
}
function renderHeatmap(){
  if(!$('heatmapBox')) return; const win=Math.min(Number($('heatmapWindow')?.value||120), state.data.length); const s=computeStats(state.data.slice(-win)); const vals=[]; for(let p=0;p<5;p++) for(let n=1;n<=31;n++) vals.push(s.pos[p][n]); for(let n=1;n<=31;n++) vals.push(s.bonus[n]); const max=Math.max(...vals,1);
  const cell=(v)=>{if(!v)return `<td class="hm-cell hm-zero">0</td>`; const a=.12+.78*v/max; return `<td class="hm-cell" style="background:rgba(104,225,253,${a});box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)">${v}</td>`};
  $('heatmapBox').innerHTML=`<table><thead><tr><th>No</th><th>P1</th><th>P2</th><th>P3</th><th>P4</th><th>P5</th><th>BO</th><th>${'合計'}</th></tr></thead><tbody>${Array.from({length:31},(_,i)=>i+1).map(n=>`<tr><td><span class="ball smallball">${pad(n)}</span></td>${[0,1,2,3,4].map(p=>cell(s.pos[p][n])).join('')}${cell(s.bonus[n])}<td class="right"><b>${s.main[n]}</b></td></tr>`).join('')}</tbody></table>`;
}
function renderNetwork(){
  if(!$('networkBox')) return; const top=Math.max(10,Math.min(120,Number($('networkEdges')?.value||45))); const pairs=state.stats.pairs.slice(0,top); const maxC=Math.max(...pairs.map(p=>p.c),1), maxMain=Math.max(...state.stats.main,1); const w=720,h=480,cx=w/2,cy=h/2,r=195;
  const pos={}; for(let n=1;n<=31;n++){const ang=(-Math.PI/2)+2*Math.PI*(n-1)/31; pos[n]={x:cx+r*Math.cos(ang),y:cy+r*Math.sin(ang)}}
  const edges=pairs.map(p=>`<line class="network-edge" x1="${pos[p.a].x.toFixed(1)}" y1="${pos[p.a].y.toFixed(1)}" x2="${pos[p.b].x.toFixed(1)}" y2="${pos[p.b].y.toFixed(1)}" stroke-width="${(1+5*p.c/maxC).toFixed(2)}" opacity="${(.16+.72*p.c/maxC).toFixed(2)}"><title>${pad(p.a)}-${pad(p.b)}: ${p.c}</title></line>`).join('');
  const nodes=Array.from({length:31},(_,i)=>i+1).map(n=>{const rr=9+8*state.stats.main[n]/maxMain; return `<g><circle class="network-node" cx="${pos[n].x.toFixed(1)}" cy="${pos[n].y.toFixed(1)}" r="${rr.toFixed(1)}"><title>${pad(n)} · ${state.stats.main[n]}</title></circle><text class="network-label" x="${pos[n].x.toFixed(1)}" y="${pos[n].y.toFixed(1)}">${pad(n)}</text></g>`}).join('');
  $('networkBox').innerHTML=`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="compatibility network"><defs><filter id="glow"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><g filter="url(#glow)">${edges}</g>${nodes}</svg><div class="small muted" style="padding:0 12px 12px">${`上位${top}ペア表示`}</div>`;
}
function renderPatternDetector(){
  if(!$('patternBox')) return; const win=Math.min(Number($('patternWindow')?.value||200), state.data.length); const rows=state.data.slice(-win); const zones={}, consec={}, lastDup={}, odd={}, sumBand={};
  rows.forEach(r=>{const z=[r.nums.filter(n=>n<=10).length,r.nums.filter(n=>n>=11&&n<=20).length,r.nums.filter(n=>n>=21).length].join('-'); zones[z]=(zones[z]||0)+1; const c=countConsecutivePairs(r.nums); consec[c]=(consec[c]||0)+1; const ld=maxLastDigitCount(r.nums); lastDup[ld]=(lastDup[ld]||0)+1; const o=oddCount(r.nums); odd[`${o}:${5-o}`]=(odd[`${o}:${5-o}`]||0)+1; const sb=`${Math.floor(sum(r.nums)/10)*10}-${Math.floor(sum(r.nums)/10)*10+9}`; sumBand[sb]=(sumBand[sb]||0)+1;});
  const topObj=(obj,limit=6)=>Object.entries(obj).sort((a,b)=>b[1]-a[1]).slice(0,limit); const bar=(arr,title)=>{const max=Math.max(...arr.map(x=>x[1]),1); return `<h3>${title}</h3><div class="bar-list">${arr.map(([k,v])=>`<div class="bar-row"><b>${k}</b><div class="bar-track"><div class="bar-fill" style="width:${100*v/max}%"></div></div><span>${v}</span></div>`).join('')}</div>`};
  $('patternBox').innerHTML=`<div class="metric-grid"><div class="metric"><div class="k">${'直近N'}</div><div class="v">${win}</div></div><div class="metric"><div class="k">${'最多ゾーン'}</div><div class="v small">${topObj(zones,1)[0]?.[0]||'-'}</div></div><div class="metric"><div class="k">${'最多奇偶'}</div><div class="v small">${topObj(odd,1)[0]?.[0]||'-'}</div></div><div class="metric"><div class="k">${'平均合計'}</div><div class="v">${(rows.reduce((a,r)=>a+sum(r.nums),0)/(win||1)).toFixed(1)}</div></div></div><div class="grid cols-2" style="margin-top:12px"><div>${bar(topObj(zones),'ゾーン 1-10 / 11-20 / 21-31')}</div><div>${bar(topObj(consec),'連番ペア数')}</div><div>${bar(topObj(lastDup),'同一下1桁最大数')}</div><div>${bar(topObj(sumBand),'合計区間')}</div></div>`;
}
function renderComboPlaceholder(){if($('comboAnalysisBox') && !$('comboAnalysisBox').innerHTML) $('comboAnalysisBox').innerHTML=`<p class="muted">${'分析する5個の数字を入力すると、全過去回と比較して3個以上一致率を計算します。'}</p>`;}
function analyzeCombo(){
  const nums=uniqueSorted(parseNumberList($('comboAnalyzerInput').value)); if(!validNums(nums)){toast('5個の数字を重複なしで入力してください。'); return;}
  const hist={0:0,1:0,2:0,3:0,4:0,5:0}, ranks={1:0,2:0,3:0,4:0,0:0}; const examples=[];
  state.data.forEach(r=>{const hits=nums.filter(n=>r.nums.includes(n)); const b=nums.includes(r.bonus); hist[hits.length]++; const rank=evaluateRank(nums,r).rank; ranks[rank]++; if(hits.length>=3) examples.push({r,hits,b,rank});});
  const total=state.data.length, hit3=hist[3]+hist[4]+hist[5], hit4=hist[4]+hist[5]; examples.sort((a,b)=>b.hits.length-a.hits.length||b.r.draw-a.r.draw);
  $('comboAnalysisBox').innerHTML=`<div>${fmt(nums)}</div><div class="metric-grid" style="margin-top:12px"><div class="metric"><div class="k">${'3個以上一致'}</div><div class="v">${(hit3/total*100).toFixed(2)}%</div><div class="tiny muted">${hit3}/${total}</div></div><div class="metric"><div class="k">${'4個以上一致'}</div><div class="v">${(hit4/total*100).toFixed(2)}%</div><div class="tiny muted">${hit4}/${total}</div></div><div class="metric"><div class="k">${'1等同一'}</div><div class="v">${hist[5]}</div></div><div class="metric"><div class="k">${'過去4等以上'}</div><div class="v">${ranks[1]+ranks[2]+ranks[3]+ranks[4]}</div></div></div><h3 style="margin-top:12px">${'一致分布'}</h3><div class="bar-list">${[5,4,3,2,1,0].map(k=>`<div class="bar-row"><b>${k}</b><div class="bar-track"><div class="bar-fill ${k>=3?'good':''}" style="width:${100*hist[k]/Math.max(...Object.values(hist),1)}%"></div></div><span>${hist[k]}</span></div>`).join('')}</div><h3 style="margin-top:12px">${'主な一致例'}</h3><div class="table-wrap"><table><thead><tr><th>${'回'}</th><th>${'日付'}</th><th>${'結果'}</th><th>${'一致'}</th><th>${'等級'}</th></tr></thead><tbody>${examples.slice(0,12).map(e=>`<tr><td>${e.r.draw}</td><td>${e.r.date}</td><td>${fmt(e.r.nums,e.r.bonus)}</td><td>${e.hits.map(n=>`<span class="ball hit smallball">${pad(n)}</span>`).join('')}</td><td>${rankLabel(e.rank)}</td></tr>`).join('')||`<tr><td colspan="5">-</td></tr>`}</tbody></table></div>`;
}
function renderSmartEliminator(){
  if(!$('smartElimBox')) return; const s=state.stats, scores=modelScoresForStats(s).slice(1); const minScore=Number($('elimMinScore')?.value||45), minAbs=Number($('elimMinAbsence')?.value||0), maxAbs=Number($('elimMaxAbsence')?.value||999), badDigits=parseNumberList($('elimBadDigits')?.value||'').map(n=>n%10), latest=state.data[state.data.length-1]?.nums||[];
  const excludeLatest=$('elimExcludeLatest')?.checked; const scoreMap=Object.fromEntries(scores.map(x=>[x.n,x.score])); const pool=scores.filter(x=>x.score>=minScore && s.absence[x.n]>=minAbs && s.absence[x.n]<=maxAbs && !badDigits.includes(x.n%10) && !(excludeLatest&&latest.includes(x.n))).map(x=>x.n).sort((a,b)=>a-b); state.elimPool=pool;
  $('smartElimBox').innerHTML=`<div class="metric-grid"><div class="metric"><div class="k">${'残り数字'}</div><div class="v">${pool.length}</div></div><div class="metric"><div class="k">${'除外数字'}</div><div class="v">${31-pool.length}</div></div><div class="metric"><div class="k">${'平均点'}</div><div class="v">${pool.length?(pool.reduce((a,n)=>a+scoreMap[n],0)/pool.length).toFixed(1):'-'}</div></div><div class="metric"><div class="k">${'条件'}</div><div class="v small">${minScore}+ / ${minAbs}-${maxAbs}</div></div></div><div style="margin-top:12px">${pool.map(n=>`<span class="pill good"><b>${pad(n)}</b> ${scoreMap[n]}</span>`).join('')||`<span class="muted">${'条件に合う数字がありません。'}</span>`}</div>`;
}
function rankLabel(rank){return rank===1?'1等':rank===2?'2等':rank===3?'3等':rank===4?'4等':'はずれ'}
function evaluateRank(ticket, draw){const hits=ticket.filter(n=>draw.nums.includes(n)).length, bonus=ticket.includes(draw.bonus); let rank=0; if(hits===5) rank=1; else if(hits===4&&bonus) rank=2; else if(hits===4) rank=3; else if(hits===3) rank=4; return {hits,bonus,rank};}
function fract(x){return x-Math.floor(x)}
function dnoise(n,salt,step){return fract(Math.sin(n*12.9898+salt*78.233+step*37.719)*43758.5453)}
function strategyScoreWithStats(n,s,mode,selected=[],salt=0,step=0){
  const c=scoreComponentsFromStats(n,s); let base=c.raw; if(mode==='hot') base=.55*c.freq+.38*c.recent+.08*c.bonus; else if(mode==='overdue') base=.62*c.due+.18*c.cycle+.15*c.freq; else if(mode==='recent') base=.62*c.recent+.22*c.freq+.12*c.due; else if(mode==='cold') base=Math.max(.05,2.2-c.freq)+.18*c.due; else if(mode==='random') base=dnoise(n,salt,step)+.001; else if(mode==='compat') base=.32*c.freq+.24*c.due+.18*c.recent+.12*c.cycle;
  const compat=selected.length?selected.reduce((a,b)=>a+s.pair[n][b],0)/selected.length:0; base += mode==='compat'?compat/65:compat/220; return base + (dnoise(n,salt,step)-.5)*.08;
}
function ticketConstraintOK(nums){return validNums(nums)&&sum(nums)>=45&&sum(nums)<=120&&oddCount(nums)>=1&&oddCount(nums)<=4&&countConsecutivePairs(nums)<=3&&maxLastDigitCount(nums)<=3;}
function precomputeBaseModeScores(s,mode){
  const base=new Float64Array(32);
  if(mode==='random') return base;
  for(let n=1;n<=31;n++){
    const c=scoreComponentsFromStats(n,s);
    let b=c.raw;
    if(mode==='hot') b=.55*c.freq+.38*c.recent+.08*c.bonus;
    else if(mode==='overdue') b=.62*c.due+.18*c.cycle+.15*c.freq;
    else if(mode==='recent') b=.62*c.recent+.22*c.freq+.12*c.due;
    else if(mode==='cold') b=Math.max(.05,2.2-c.freq)+.18*c.due;
    else if(mode==='compat') b=.32*c.freq+.24*c.due+.18*c.recent+.12*c.cycle;
    base[n]=b;
  }
  return base;
}
function makeGreedyTicketFromStats(s,mode,salt,baseScores){
  const bArr=baseScores||precomputeBaseModeScores(s,mode);
  const compatDiv=mode==='compat'?65:220;
  const pickPass=(curSalt,pickRank)=>{
    const sel=[]; const used=new Uint8Array(32); const sc=new Float64Array(32);
    for(let step=0;step<5;step++){
      const cand=[];
      for(let n=1;n<=31;n++){
        if(used[n]) continue;
        let v=mode==='random'?(dnoise(n,curSalt,step)+.001):bArr[n];
        if(sel.length){let cs=0; for(let k=0;k<sel.length;k++) cs+=s.pair[n][sel[k]]; v+=(cs/sel.length)/compatDiv;}
        sc[n]=v+(dnoise(n,curSalt,step)-.5)*.08;
        cand.push(n);
      }
      cand.sort((a,b)=>sc[b]-sc[a]);
      const chosen=cand[Math.min(cand.length-1,pickRank)];
      used[chosen]=1; sel.push(chosen);
    }
    return uniqueSorted(sel);
  };
  let selected=pickPass(salt,0); if(ticketConstraintOK(selected)) return selected;
  for(let retry=1; retry<32; retry++){selected=pickPass(salt+retry*17,retry%6); if(ticketConstraintOK(selected)) return selected;}
  return selected;
}
function makeStrategyTickets(trainData,mode,count,seed,preStats){const s=preStats||computeStats(trainData); const bArr=precomputeBaseModeScores(s,mode); const out=[],keys=new Set(); let salt=seed*101+7, guard=0; while(out.length<count&&guard<count*80){guard++; const t=makeGreedyTicketFromStats(s,mode,salt+guard*13,bArr); const k=comboKey(t); if(validNums(t)&&!keys.has(k)){keys.add(k); out.push(t);}} return out;}
function runBacktest(){
  const mode=$('backtestMode').value, win=Math.min(Number($('backtestWindow').value||200), state.data.length-30), per=Math.max(1,Math.min(30,Number($('backtestTickets').value||5))); const start=Math.max(30,state.data.length-win);
  const makeBucket=()=>({rankCounts:{1:0,2:0,3:0,4:0,0:0},ticketTotal:0,matchTotal:0,bestMatchTotal:0,drawHit:0}); const primary=makeBucket(), randomBucket=makeBucket(); const rows=[];
  const evalTickets=(bucket,tickets,actual)=>{let best={hits:-1,rank:0,ticket:null,bonus:false}; tickets.forEach(t=>{const ev=evaluateRank(t,actual); bucket.rankCounts[ev.rank]++; bucket.ticketTotal++; bucket.matchTotal+=ev.hits; if(ev.hits>best.hits || (ev.hits===best.hits&&ev.rank&&(!best.rank||ev.rank<best.rank))) best={...ev,ticket:t};}); if(best.rank>0) bucket.drawHit++; bucket.bestMatchTotal+=Math.max(0,best.hits); return best;};
  for(let idx=start; idx<state.data.length; idx++){const train=state.data.slice(0,idx); const sIdx=computeStats(train); const actual=state.data[idx]; const best=evalTickets(primary,makeStrategyTickets(train,mode,per,idx+1,sIdx),actual); const rbest=evalTickets(randomBucket,makeStrategyTickets(train,'random',per,idx+90001,sIdx),actual); rows.push({draw:actual,best,random:rbest});}
  const draws=state.data.length-start; const hitTickets=b=>b.rankCounts[1]+b.rankCounts[2]+b.rankCounts[3]+b.rankCounts[4]; const pct=(a,b)=>b?100*a/b:0; const pHit=pct(hitTickets(primary),primary.ticketTotal), rHit=pct(hitTickets(randomBucket),randomBucket.ticketTotal), diff=pHit-rHit; const cost=primary.ticketTotal*200; const verdictClass=diff>0.2?'good':diff<-0.2?'bad':'warn'; const verdict=diff>0?`選択戦略はランダム基準線より +${diff.toFixed(2)}%p 高い結果です。期間を変えて再検証してください。`:diff<0?`選択戦略はランダム基準線より ${diff.toFixed(2)}%p 低い結果です。他の戦略や条件を比較してください。`:'選択戦略とランダム基準線はほぼ同等です。条件を変えて比較してください。';
  const rankBars=(bucket)=>{const max=Math.max(...Object.values(bucket.rankCounts),1); return [1,2,3,4,0].map(r=>`<div class="bar-row"><b>${rankLabel(r)}</b><div class="bar-track"><div class="bar-fill ${r&&r<=4?'good':''}" style="width:${100*bucket.rankCounts[r]/max}%"></div></div><span>${bucket.rankCounts[r]}</span></div>`).join('')};
  let _ph=0,_rh=0; const _pcts=[],_rcts=[];
  rows.forEach((r,i)=>{ if(r.best&&r.best.rank>0)_ph++; if(r.random&&r.random.rank>0)_rh++; _pcts.push(100*_ph/(i+1)); _rcts.push(100*_rh/(i+1)); });
  const btChart=(()=>{ if(!rows.length) return '';
    const W=560,H=150,PX=36,PT=14,PB=24, step=Math.max(1,Math.ceil(rows.length/48)), idxs=[];
    for(let i=0;i<rows.length;i++) if(i%step===0||i===rows.length-1) idxs.push(i);
    const maxY=Math.max(2,...idxs.map(i=>Math.max(_pcts[i],_rcts[i])));
    const X=i=>PX+(rows.length>1?i/(rows.length-1):0)*(W-PX-8), Y=v=>PT+(1-v/maxY)*(H-PT-PB);
    const pl=(arr)=>idxs.map(i=>`${X(i).toFixed(1)},${Y(arr[i]).toFixed(1)}`).join(' ');
    return `<div class="bt-chart-wrap"><h3>${'累積的中率の推移 '}<span class="muted small">(${'各回1口以上の的中'})</span></h3><svg class="bt-chart" viewBox="0 0 ${W} ${H}" role="img">
<line class="bt-grid" x1="${PX}" y1="${Y(maxY)}" x2="${W-8}" y2="${Y(maxY)}"/><line class="bt-grid" x1="${PX}" y1="${Y(maxY/2)}" x2="${W-8}" y2="${Y(maxY/2)}"/><line class="bt-grid" x1="${PX}" y1="${Y(0)}" x2="${W-8}" y2="${Y(0)}"/>
<text class="bt-y" x="2" y="${Y(maxY)+4}">${maxY.toFixed(1)}%</text><text class="bt-y" x="2" y="${Y(maxY/2)+4}">${(maxY/2).toFixed(1)}%</text><text class="bt-y" x="2" y="${Y(0)+4}">0%</text>
<polyline class="bt-line-r" points="${pl(_rcts)}"/><polyline class="bt-line-p" points="${pl(_pcts)}"/>
<circle class="bt-dot-p" cx="${X(rows.length-1)}" cy="${Y(_pcts[rows.length-1])}" r="3.2"/><circle class="bt-dot-r" cx="${X(rows.length-1)}" cy="${Y(_rcts[rows.length-1])}" r="3.2"/>
<text class="bt-txt-p" x="${W-8}" y="${Math.max(10,Y(_pcts[rows.length-1])-7)}" text-anchor="end">${'戦略'} ${_pcts[rows.length-1].toFixed(2)}%</text>
<text class="bt-txt-r" x="${W-8}" y="${Math.min(H-8,Y(_rcts[rows.length-1])+12)}" text-anchor="end">${'ランダム'} ${_rcts[rows.length-1].toFixed(2)}%</text>
<text class="bt-y" x="${PX}" y="${H-6}">${'検証区間'} ${rows[0].draw.draw}〜${rows[rows.length-1].draw.draw}${'回'}</text></svg></div>`;
  })();
  $('backtestResult').innerHTML=`<div class="metric-grid"><div class="metric"><div class="k">${'検証回数'}</div><div class="v">${draws}</div></div><div class="metric"><div class="k">${'総口数'}</div><div class="v">${primary.ticketTotal}</div><div class="tiny muted">¥${cost.toLocaleString()}</div></div><div class="metric"><div class="k">${'選択戦略4等+'}</div><div class="v">${pHit.toFixed(2)}%</div><div class="tiny muted">${hitTickets(primary)}/${primary.ticketTotal}</div></div><div class="metric"><div class="k">${'ランダム基準線'}</div><div class="v">${rHit.toFixed(2)}%</div><div class="tiny muted">${diff>=0?'+':''}${diff.toFixed(2)}%p</div></div></div>${btChart}<div class="strategy-verdict ${verdictClass}"><b>${'ランダム基準線との比較'}</b><br>${verdict}</div><div class="grid cols-2" style="margin-top:12px"><div><h3>${'選択戦略 等級別発生'}</h3><div class="bar-list">${rankBars(primary)}</div></div><div><h3>${'ランダム基準線 等級別発生'}</h3><div class="bar-list">${rankBars(randomBucket)}</div></div><div><h3>${'平均一致比較'}</h3><span class="pill good">${'戦略 口平均'} ${(primary.matchTotal/primary.ticketTotal).toFixed(3)}</span><span class="pill warn">${'ランダム 口平均'} ${(randomBucket.matchTotal/randomBucket.ticketTotal).toFixed(3)}</span><span class="pill">${'戦略 回別最高'} ${(primary.bestMatchTotal/draws).toFixed(3)}</span><p class="help">${'各回の直前データのみを使い、同じ口数のランダム基準線と比較します。'}</p></div><div><h3>${'回単位的中'}</h3><span class="pill good">${'戦略'} ${pct(primary.drawHit,draws).toFixed(2)}%</span><span class="pill warn">${'ランダム'} ${pct(randomBucket.drawHit,draws).toFixed(2)}%</span></div></div><h3 style="margin-top:12px">${'直近バックテスト詳細'}</h3><div class="table-wrap"><table><thead><tr><th>${'回'}</th><th>${'実際'}</th><th>${'戦略最高組'}</th><th>${'ランダム最高組'}</th><th>${'戦略/ランダム'}</th></tr></thead><tbody>${rows.slice(-20).reverse().map(x=>`<tr><td>${x.draw.draw}</td><td>${fmt(x.draw.nums,x.draw.bonus)}</td><td>${x.best.ticket?fmt(x.best.ticket):'-'}</td><td>${x.random.ticket?fmt(x.random.ticket):'-'}</td><td>${x.best.hits}${x.best.bonus?' + BO':''} / ${x.random.hits}${x.random.bonus?' + BO':''}<br><b>${rankLabel(x.best.rank)}</b> · <span class="muted">${rankLabel(x.random.rank)}</span></td></tr>`).join('')}</tbody></table></div>`;
}
function renderSimulationPlaceholder(){if($('simResult')&&!$('simResult').innerHTML) $('simResult').innerHTML=`<p class="muted">${'組み合わせを入力して実行すると理論確率とモンテカルロ結果を表示します。'}</p>`;}
function randomDrawFromRng(rng){const arr=Array.from({length:31},(_,i)=>i+1); for(let i=arr.length-1;i>0;i--){const j=Math.floor(rng()*(i+1)); [arr[i],arr[j]]=[arr[j],arr[i]];} const nums=arr.slice(0,5).sort((a,b)=>a-b); const bonus=arr[5]; return {nums,bonus};}
function mulberry32(a){return function(){let t=a+=0x6D2B79F5; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296;}}
function runSimulation(){
  const nums=uniqueSorted(parseNumberList($('simCombo').value)); if(!validNums(nums)){toast('シミュレーションする5個の数字を入力してください。'); return;} const runs=Math.max(1000,Math.min(1000000,Number($('simRuns').value||100000))); const counts={1:0,2:0,3:0,4:0,0:0}; const rng=mulberry32(nums.reduce((a,b)=>a*37+b,17)+runs);
  for(let i=0;i<runs;i++){const d=randomDrawFromRng(rng); counts[evaluateRank(nums,d).rank]++;}
  const totalComb=169911; const theory={1:1/totalComb,2:5/totalComb,3:125/totalComb,4:3250/totalComb}; const fmtPct=(x)=>(x*100).toFixed(4)+'%';
  $('simResult').innerHTML=`<div>${fmt(nums)}</div><div class="table-wrap" style="margin-top:12px"><table><thead><tr><th>${'等級'}</th><th>${'理論確率'}</th><th>${'シミュレーション'}</th><th>${'発生回数'}</th></tr></thead><tbody>${[1,2,3,4].map(r=>`<tr><td>${rankLabel(r)}</td><td>${fmtPct(theory[r])}</td><td>${fmtPct(counts[r]/runs)}</td><td>${counts[r].toLocaleString()} / ${runs.toLocaleString()}</td></tr>`).join('')}</tbody></table></div><p class="help">${'ミニロト1等の理論確率は1/169,911です。シミュレーションはランダム標本なので実行ごとに少し変動します。'}</p>`;
}



function ensureExpertSelects(){
  ['followBase','intervalNumber'].forEach(id=>{const el=$(id); if(el && !el.options.length){el.innerHTML=Array.from({length:31},(_,i)=>`<option value="${i+1}">${pad(i+1)}</option>`).join('');}});
}
function renderExpert(){
  if(!$('prizeAnalysisBox')) return; ensureExpertSelects(); renderPrizeAnalysis(); renderFollowAnalysis(); renderCycleDetail(); renderIntervalHistogram(); renderBalanceCheck(false);
}
function renderPrizeAnalysis(){
  const rows=state.data.filter(r=>r.prizes); if(!rows.length){$('prizeAnalysisBox').innerHTML=`<p class="muted">${'賞金データなし'}</p>`; return;}
  const latest=rows[rows.length-1]; const avg1=rows.reduce((a,r)=>a+prizeOf(r,1),0)/rows.length; const max1=rows.slice().sort((a,b)=>prizeOf(b,1)-prizeOf(a,1)).slice(0,5); const few=rows.filter(r=>winnersOf(r,1)>0).sort((a,b)=>winnersOf(a,1)-winnersOf(b,1)).slice(0,5); const recent=rows.slice(-40); const mx=Math.max(...recent.map(r=>prizeOf(r,1)),1);
  $('prizeAnalysisBox').innerHTML=`<div class="expert-metric-grid"><div class="expert-metric"><div class="k">${'最新1等'}</div><div class="v">${yen(prizeOf(latest,1))}</div></div><div class="expert-metric"><div class="k">${'平均1等'}</div><div class="v">${yen(Math.round(avg1))}</div></div><div class="expert-metric"><div class="k">${'最高1等'}</div><div class="v">${yen(prizeOf(max1[0],1))}</div></div><div class="expert-metric"><div class="k">${'最少1等口'}</div><div class="v">${winnersOf(few[0],1)}口</div></div></div><h3 style="margin-top:14px">${'直近40回 1等賞金推移'}</h3><div class="mini-trend">${recent.map(r=>`<i style="height:${Math.max(4,prizeOf(r,1)/mx*84)}%" title="${r.draw}: ${yen(prizeOf(r,1))}"></i>`).join('')}</div><div class="grid cols-2" style="margin-top:12px"><div><h3>${'1等賞金 TOP 5'}</h3><div class="expert-list">${max1.map(r=>`<div class="expert-row"><b>${r.draw}</b><span>${r.date}<br><span class="muted tiny">${r.nums.map(pad).join('-')}</span></span><b>${yen(prizeOf(r,1))}</b></div>`).join('')}</div></div><div><h3>${'1等口数が少ない回'}</h3><div class="expert-list">${few.map(r=>`<div class="expert-row"><b>${r.draw}</b><span>${r.date}<br><span class="muted tiny">${yen(prizeOf(r,1))}</span></span><b>${winnersOf(r,1)}口</b></div>`).join('')}</div></div></div>`;
}
function renderFollowAnalysis(){
  const base=Number($('followBase')?.value||1); const counts=Array(32).fill(0), cases=[];
  for(let i=0;i<state.data.length-1;i++){const r=state.data[i], next=state.data[i+1]; if(r.nums.includes(base)){cases.push({r,next}); next.nums.forEach(n=>counts[n]++);}}
  const ranked=Array.from({length:31},(_,i)=>i+1).filter(n=>n!==base).sort((a,b)=>counts[b]-counts[a]).slice(0,12); const max=Math.max(...ranked.map(n=>counts[n]),1);
  $('followBox').innerHTML=`<div class="callout small"><b>${`基準${pad(base)}出現後の次回事例`}</b>: ${cases.length}${'回'}</div><div class="bar-list" style="margin-top:12px">${ranked.map(n=>`<div class="bar-row"><b>${pad(n)}</b><div class="bar-track"><div class="bar-fill good" style="width:${100*counts[n]/max}%"></div></div><span>${counts[n]}</span></div>`).join('')}</div><p class="help">${'次回条件付き頻度です。未来出現の保証ではなく流れの参考です。'}</p>`;
}
function renderCycleDetail(){
  const s=state.stats; const rows=Array.from({length:31},(_,i)=>i+1).map(n=>{const avg=s.avgGap[n]||0, abs=s.absence[n], diff=avg?Math.abs((abs+1)-avg):999, score=avg?Math.max(0,100-(diff/(avg||1))*100):0; return {n,avg,abs,diff,score};}).sort((a,b)=>b.score-a.score).slice(0,15);
  $('cycleDetailBox').innerHTML=`<div class="table-wrap"><table><thead><tr><th>No</th><th>${'現在未出現'}</th><th>${'平均間隔'}</th><th>${'周期接近度'}</th></tr></thead><tbody>${rows.map(r=>`<tr><td><span class="ball smallball">${pad(r.n)}</span></td><td>${r.abs}</td><td>${r.avg.toFixed(1)}</td><td><div class="bar-row" style="grid-template-columns:1fr 52px"><div class="bar-track"><div class="bar-fill" style="width:${Math.max(2,r.score)}%"></div></div><b>${r.score.toFixed(0)}</b></div></td></tr>`).join('')}</tbody></table></div>`;
}
function renderIntervalHistogram(){
  const n=Number($('intervalNumber')?.value||1); const idxs=state.stats.appears[n]||[]; const gaps=[]; for(let i=1;i<idxs.length;i++) gaps.push(idxs[i]-idxs[i-1]); const bins=[['1-3',1,3],['4-6',4,6],['7-9',7,9],['10-12',10,12],['13-18',13,18],['19+',19,999]]; const vals=bins.map(([lab,a,b])=>({lab,c:gaps.filter(g=>g>=a&&g<=b).length})); const max=Math.max(...vals.map(x=>x.c),1); const recent=idxs.slice(-8).map(i=>state.data[i]);
  $('intervalHistogramBox').innerHTML=`<div class="expert-metric-grid"><div class="expert-metric"><div class="k">${'出現回数'}</div><div class="v">${idxs.length}</div></div><div class="expert-metric"><div class="k">${'平均間隔'}</div><div class="v">${(state.stats.avgGap[n]||0).toFixed(1)}</div></div><div class="expert-metric"><div class="k">${'現在未出現'}</div><div class="v">${state.stats.absence[n]}</div></div><div class="expert-metric"><div class="k">${'直近間隔'}</div><div class="v">${state.stats.lastGap[n]||'-'}</div></div></div><div class="interval-bins" style="margin-top:12px">${vals.map(x=>`<div class="interval-bin"><b>${x.lab}</b><div class="track"><div class="fill" style="width:${100*x.c/max}%"></div></div><span>${x.c}</span></div>`).join('')}</div><h3 style="margin-top:12px">${'最近出現回'}</h3><div>${recent.map(r=>`<span class="pill"><b>${r.draw}</b> ${r.date}</span>`).join('')||'-'}</div>`;
}
function balanceGrade(nums){
  const latest=state.data[state.data.length-1]?.nums||[]; let pts=0; const tags=[]; const s=sum(nums), odd=oddCount(nums), zones=[nums.filter(n=>n<=10).length,nums.filter(n=>n>=11&&n<=20).length,nums.filter(n=>n>=21).length], consec=countConsecutivePairs(nums), last=maxLastDigitCount(nums), overlap=nums.filter(n=>latest.includes(n)).length;
  if(s>=55&&s<=105){pts++;tags.push('合計適正')} else tags.push('合計注意');
  if([2,3].includes(odd)){pts++;tags.push('奇偶バランス')} else tags.push('奇偶偏り');
  if(zones.filter(x=>x>0).length>=2 && Math.max(...zones)<=3){pts++;tags.push(`ゾーン ${zones.join('-')}`)} else tags.push('ゾーン偏り');
  if(consec<=2){pts++;tags.push('連番適正')} else tags.push('連番多い');
  if(last<=2){pts++;tags.push('下1桁適正')} else tags.push('下1桁重複');
  if(overlap<=2){pts++;tags.push('前回重複適正')} else tags.push('前回重複多い');
  const grade=pts>=5?'A':pts>=4?'B':pts>=3?'C':'D'; return {grade,pts,tags,s,odd,zones,consec,last,overlap};
}
function renderBalanceCheck(force=true){
  if(!$('balanceBox')) return; const tickets=parseTicketLines($('balanceInput')?.value||''); if(!tickets.length){$('balanceBox').innerHTML=force?`<p class="muted">${'確認する組み合わせを入力してください。'}</p>`:`<p class="muted">${'生成結果を読み込むか直接入力するとバランスを評価します。'}</p>`; return;}
  $('balanceBox').innerHTML=`<div class="table-wrap"><table><thead><tr><th>#</th><th>${'組'}</th><th>${'評価'}</th><th>${'要約'}</th></tr></thead><tbody>${tickets.map((t,i)=>{const b=balanceGrade(t); return `<tr><td>${i+1}</td><td>${fmt(t)}</td><td><span class="grade-badge grade-${b.grade}">${b.grade}</span></td><td><div class="balance-tags">${b.tags.map(x=>`<span>${x}</span>`).join('')}</div><div class="tiny muted">Σ ${b.s} · ${'奇偶'} ${b.odd}:${5-b.odd} · ${'重複'} ${b.overlap}</div></td></tr>`}).join('')}</tbody></table></div>`;
}



function renderMethodLab(){
  if(!$('methodLibrary')) return;
  renderMethodLibrary(); renderBudgetCalculator(false); renderExpectedValue(); renderFilterImpact(false); renderDeltaAnalyzer(false); renderPopularityRisk(false); renderMultiBacktest(false);
}
function renderMethodLibrary(){
  const methods=[
    ['Theory','理論確率','公式の等級構造に合わせた組合せ数計算'],
    ['Backtest','バックテスト','過去回の直前データだけで戦略を検証'],
    ['Random Base','ランダム基準線','戦略がランダムより良いか比較'],
    ['Delta','デルタ/間隔','数字間隔パターンを分析'],
    ['Filter','フィルター生存率','条件が厳しすぎないか全組合せで確認'],
    ['Wheel','カバレッジ','候補プール内で部分組合せを広くカバー'],
    ['Prize EV','賞金期待値','過去平均賞金と理論確率で参考値を計算'],
    ['Popularity','人気パターンリスク','当選時の賞金分散リスクを点検'],
    ['Balance','バランスチェック','合計・奇偶・ゾーン・下1桁・連番を評価']
  ];
  $('methodLibrary').innerHTML=methods.map(m=>`<div class="method-card"><span class="badge">${m[0]}</span><b>${m[1]}</b><p>${m[2]}</p></div>`).join('');
}
const THEO_TOTAL=169911, THEO_W={r1:1,r2plus:6,r3plus:131,r4plus:3381};
function noSuccessProb(total,w,n){n=Math.min(Math.max(0,Math.floor(n)),total); if(n<=0)return 1; if(n>total-w)return 0; let p=1; for(let i=0;i<n;i++) p*=((total-w-i)/(total-i)); return p;}
function pctStr(x,d=4){return (x*100).toFixed(d)+'%'}
function renderBudgetCalculator(force=true){
  if(!$('budgetBox')) return; const n=Math.min(1000,Math.max(1,Number($('budgetTickets')?.value||10))); const cost=n*200;
  const rows=[['1等',THEO_W.r1],['2等以上',THEO_W.r2plus],['3等以上',THEO_W.r3plus],['4等以上',THEO_W.r4plus]].map(([name,w])=>({name,w,p:1-noSuccessProb(THEO_TOTAL,w,n),exp:n*w/THEO_TOTAL}));
  $('budgetBox').innerHTML=`<div class="prob-grid">${rows.map(r=>`<div class="prob-card"><b>${r.name}</b><span class="v">${pctStr(r.p,r.name==='4等以上'?2:4)}</span><span class="sub">${'期待発生'} ${r.exp.toFixed(4)}</span></div>`).join('')}</div><div class="method-note">${`${n}口の購入費用は${cost.toLocaleString('ja-JP')}円です。異なる組を購入する前提の理論計算です。`}</div>`;
}
function renderExpectedValue(){
  if(!$('expectedValueBox')) return; const rows=state.data.filter(r=>r.prizes); const avg={}; [1,2,3,4].forEach(k=>avg[k]=rows.reduce((a,r)=>a+prizeOf(r,k),0)/(rows.length||1)); const p={1:1/THEO_TOTAL,2:5/THEO_TOTAL,3:125/THEO_TOTAL,4:3250/THEO_TOTAL}; const ev=[1,2,3,4].reduce((a,k)=>a+p[k]*avg[k],0); const roi=(ev/200*100);
  $('expectedValueBox').innerHTML=`<div class="prob-grid"><div class="prob-card"><b>${'1口期待払戻'}</b><span class="v">${yen(Math.round(ev))}</span><span class="sub">${'過去平均基準'}</span></div><div class="prob-card"><b>ROI</b><span class="v">${roi.toFixed(1)}%</span><span class="sub">${'購入額200円基準'}</span></div><div class="prob-card"><b>${'平均1等'}</b><span class="v">${yen(Math.round(avg[1]))}</span></div><div class="prob-card"><b>${'平均4等'}</b><span class="v">${yen(Math.round(avg[4]))}</span></div></div><div class="method-safety-note"><b>${'重要'}</b><br>${'これは過去平均賞金と理論確率を掛けた統計実験値です。実際の払戻率、当選可能性、将来収益を意味しません。'}</div>`;
}
function allMiniCombos(){ if(state._allCombos) return state._allCombos; const a=[]; for(let i=1;i<=27;i++)for(let j=i+1;j<=28;j++)for(let k=j+1;k<=29;k++)for(let l=k+1;l<=30;l++)for(let m=l+1;m<=31;m++)a.push([i,j,k,l,m]); state._allCombos=a; return a; }
function labFilterPass(nums){ const s=sum(nums), min=Number($('labSumMin')?.value||15), max=Number($('labSumMax')?.value||155), odd=$('labOddRule')?.value||'any', zmode=$('labZoneMode')?.value||'balanced', maxC=Number($('labMaxConsec')?.value||4), maxL=Number($('labMaxLast')?.value||5); if(s<min||s>max)return false; if(odd!=='any'&&oddCount(nums)!==Number(odd))return false; if(countConsecutivePairs(nums)>maxC)return false; if(maxLastDigitCount(nums)>maxL)return false; if(zmode==='balanced'){const z=[nums.filter(n=>n<=10).length,nums.filter(n=>n>=11&&n<=20).length,nums.filter(n=>n>=21).length]; if(z.filter(x=>x>0).length<2||Math.max(...z)>3)return false;} return true; }
function renderFilterImpact(force=true){
  if(!$('filterImpactBox')) return; if(!force){$('filterImpactBox').innerHTML=`<p class="muted">${'条件を設定して計算ボタンを押してください。'}</p>`; return;}
  const combos=allMiniCombos(); let cnt=0; for(const c of combos) if(labFilterPass(c)) cnt++; const hist=state.data.filter(r=>labFilterPass(r.nums)).length; const pct=cnt/combos.length;
  $('filterImpactBox').innerHTML=`<div class="prob-grid"><div class="prob-card"><b>${'残り組'}</b><span class="v">${cnt.toLocaleString('ja-JP')}</span><span class="sub">/ 169,911</span></div><div class="prob-card"><b>${'生存率'}</b><span class="v">${pctStr(pct,2)}</span></div><div class="prob-card"><b>${'過去通過'}</b><span class="v">${hist}</span><span class="sub">/ ${state.data.length}</span></div><div class="prob-card"><b>${'過去通過率'}</b><span class="v">${pctStr(hist/state.data.length,2)}</span></div></div><div class="method-note">${'生存率が低すぎると条件が厳しすぎる可能性があります。実験用には5〜25%程度を目安にしてください。'}</div>`;
}
function gapPattern(nums){nums=uniqueSorted(nums); return nums.slice(1).map((n,i)=>n-nums[i]);}
function renderDeltaAnalyzer(force=true){
  if(!$('deltaBox')) return; const nums=uniqueSorted(parseNumberList($('deltaInput')?.value||'')); if(!validNums(nums)){ if(force) $('deltaBox').innerHTML=`<p class="muted">${'5個の数字を入力してください。'}</p>`; return;}
  const pat=gapPattern(nums).join('-'); const counts={}; state.data.forEach(r=>{const k=gapPattern(r.nums).join('-'); counts[k]=(counts[k]||0)+1;}); const exact=counts[pat]||0; const top=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,10); const dist=(a,b)=>a.split('-').reduce((s,x,i)=>s+Math.abs(Number(x)-Number(b.split('-')[i])),0); const near=Object.entries(counts).sort((a,b)=>dist(a[0],pat)-dist(b[0],pat)||b[1]-a[1]).slice(0,6);
  $('deltaBox').innerHTML=`<div>${fmt(nums)}</div><h3 style="margin-top:12px">${'選択組の間隔'}</h3><div class="delta-gaps">${gapPattern(nums).map(g=>`<span>${g}</span>`).join('')}</div><div class="prob-grid" style="margin-top:12px"><div class="prob-card"><b>${'同一パターン'}</b><span class="v">${exact}</span><span class="sub">${'回'}</span></div><div class="prob-card"><b>${'パターンキー'}</b><span class="v">${pat}</span></div></div><div class="grid cols-2" style="margin-top:12px"><div><h3>${'過去上位間隔パターン'}</h3><div class="bar-list">${top.map(([k,v])=>`<div class="bar-row"><b>${k}</b><div class="bar-track"><div class="bar-fill" style="width:${100*v/(top[0]?.[1]||1)}%"></div></div><span>${v}</span></div>`).join('')}</div></div><div><h3>${'近いパターン'}</h3><div class="bar-list">${near.map(([k,v])=>`<div class="bar-row"><b>${k}</b><div class="bar-track"><div class="bar-fill good" style="width:${100*v/(near[0]?.[1]||1)}%"></div></div><span>${v}</span></div>`).join('')}</div></div></div>`;
}
function popularityRisk(nums){ let score=0, reasons=[]; const s=sum(nums), z=[nums.filter(n=>n<=10).length,nums.filter(n=>n>=11&&n<=20).length,nums.filter(n=>n>=21).length], c=countConsecutivePairs(nums), last=maxLastDigitCount(nums); if(c>=3){score+=25;reasons.push('連番が多い目立つパターン')} else if(c>=2){score+=12;reasons.push('連番あり')} if(s<=45||s>=125){score+=16;reasons.push('合計が極端')} if(Math.max(...z)>=4){score+=16;reasons.push('特定ゾーンに偏り')} if(last>=3){score+=15;reasons.push('同一下1桁の重複')} if(nums.every(n=>n<=15)){score+=18;reasons.push('低い数字に集中')} if(nums.join(',')==='1,2,3,4,5'||nums.join(',')==='27,28,29,30,31'){score+=35;reasons.push('典型的な連続パターン')} if(!reasons.length) reasons.push('目立つ人気パターンは少なめ'); return {score:Math.min(100,score),reasons}; }
function renderPopularityRisk(force=true){
  if(!$('popularityBox')) return; const nums=uniqueSorted(parseNumberList($('popularityInput')?.value||'')); if(!validNums(nums)){ if(force) $('popularityBox').innerHTML=`<p class="muted">${'5個の数字を入力してください。'}</p>`; return;}
  const r=popularityRisk(nums); const cls=r.score>=55?'bad':r.score>=30?'warn':'good'; $('popularityBox').innerHTML=`<div>${fmt(nums)}</div><div class="risk-score" style="margin-top:12px"><div class="risk-meter" style="background:conic-gradient(${r.score>=55?'#e11d48':r.score>=30?'#f59e0b':'#059669'} 0 ${r.score}%, #e2e8f0 0)">${r.score}</div><div><b>${r.score>=55?'高い':r.score>=30?'中程度':'低い'}</b><div class="risk-list" style="margin-top:8px">${r.reasons.map(x=>`<div>${x}</div>`).join('')}</div></div></div><div class="method-note">${'この点数は当選確率ではなく、当選時に賞金が分散しやすい選択パターンを見る参考指標です。'}</div>`;
}
function runStrategySummary(mode,win,per,statsByIdx){ const start=Math.max(30,state.data.length-win); let ticketTotal=0, hitTickets=0, matchTotal=0, drawHit=0; for(let idx=start; idx<state.data.length; idx++){const actual=state.data[idx], sIdx=statsByIdx?.get(idx), tickets=makeStrategyTickets(sIdx?null:state.data.slice(0,idx),mode,per,idx+77,sIdx); let thisDraw=false; tickets.forEach(t=>{const ev=evaluateRank(t,actual); ticketTotal++; matchTotal+=ev.hits; if(ev.rank>0){hitTickets++; thisDraw=true;}}); if(thisDraw) drawHit++;} const draws=state.data.length-start; return {mode,draws,ticketTotal,hitTickets,drawHit,hitRate:hitTickets/ticketTotal,drawRate:drawHit/draws,avgMatch:matchTotal/ticketTotal}; }
function renderMultiBacktest(force=true){
  if(!$('multiBacktestBox')) return; if(!force){$('multiBacktestBox').innerHTML=`<p class="muted">${'比較実行ボタンを押すと戦略別結果が表示されます。'}</p>`; return;}
  const win=Math.min(300,Math.max(30,Number($('multiBacktestWindow')?.value||80))), per=Math.min(10,Math.max(1,Number($('multiBacktestTickets')?.value||3))); const start=Math.max(30,state.data.length-win); const statsByIdx=new Map(); for(let idx=start; idx<state.data.length; idx++) statsByIdx.set(idx,computeStats(state.data.slice(0,idx))); const modes=['balanced','hot','overdue','recent','compat','cold','random']; const names={balanced:'バランス',hot:'ホット',overdue:'未出現',recent:'直近',compat:'相性',cold:'コールド',random:'ランダム'}; const rows=modes.map(m=>runStrategySummary(m,win,per,statsByIdx)).sort((a,b)=>b.hitRate-a.hitRate); const base=rows.find(r=>r.mode==='random');
  $('multiBacktestBox').innerHTML=`<div class="table-wrap"><table><thead><tr><th>${'戦略'}</th><th>${'口単位4等+'}</th><th>${'ランダム比'}</th><th>${'回単位的中'}</th><th>${'平均一致'}</th></tr></thead><tbody>${rows.map(r=>`<tr><td><b>${names[r.mode]}</b></td><td>${(r.hitRate*100).toFixed(2)}%</td><td>${((r.hitRate-base.hitRate)*100).toFixed(2)}%p</td><td>${(r.drawRate*100).toFixed(2)}%</td><td>${r.avgMatch.toFixed(3)}</td></tr>`).join('')}</tbody></table></div><div class="method-note">${`直近${win}回、1回あたり${per}口基準です。期間を変えて再検証してください。`}</div>`;
}

function renderPredictNumberBoard(){
  $('predictNumberBoard').innerHTML=Array.from({length:31},(_,i)=>{const n=i+1; const st=state.board[n]||0; return `<button type="button" class="num-toggle ${st===1?'on':st===2?'off':''}" data-n="${n}">${pad(n)}</button>`}).join('');
}
function syncBoardInputs(){
  const req=Object.entries(state.board).filter(([n,v])=>v===1).map(([n])=>pad(n)); const exc=Object.entries(state.board).filter(([n,v])=>v===2).map(([n])=>pad(n));
  $('requiredNums').value=req.join(' '); $('excludedNums').value=exc.join(' ');
}
function readPredictInputs(){
  const req=uniqueSorted([...parseNumberList($('requiredNums').value), ...Object.entries(state.board).filter(([n,v])=>v===1).map(([n])=>Number(n))]);
  const exc=uniqueSorted([...parseNumberList($('excludedNums').value), ...Object.entries(state.board).filter(([n,v])=>v===2).map(([n])=>Number(n))]);
  const overlap=req.filter(n=>exc.includes(n)); if(overlap.length) throw new Error(`固定/除外の重複: ${overlap.map(pad).join(', ')}`);
  if(req.length>5) throw new Error('固定数字は最大5個です。');
  return {mode:$('genMode').value, count:Math.min(100,Math.max(1,Number($('genCount').value||10))), sumMin:Number($('sumMin').value||15), sumMax:Number($('sumMax').value||155), oddRule:$('oddRule').value, maxConsec:Number($('maxConsec').value||4), maxLastDigit:Number($('maxLastDigit').value||5), maxLatestOverlap:Number($('maxLatestOverlap').value||5), req, exc};
}
function baseWeight(n, mode){
  const s=state.stats, expected=s.total*5/31, expR=s.recentN*5/31; const freq=s.main[n]/(expected||1), rec=s.recent[n]/(expR||1), due=Math.min(2.5,(s.absence[n]+1)/(s.avgGap[n]||6)), cold=Math.max(.1,2.1-freq), cyc=(s.avgGap[n]?Math.exp(-Math.abs((s.absence[n]+1)-s.avgGap[n])/(s.avgGap[n]||1)):0);
  let w=1;
  if(mode==='hot') w=.25+1.2*freq+.65*rec;
  else if(mode==='overdue') w=.25+1.4*due+.25*freq+.2*cyc;
  else if(mode==='cold') w=.2+1.25*cold+.25*due;
  else if(mode==='recent') w=.25+1.4*rec+.25*freq;
  else if(mode==='random') w=1;
  else if(mode==='compat') w=.45+.45*freq+.35*due+.25*rec;
  else w=.35+.55*freq+.38*rec+.35*due+.25*cyc;
  return Math.max(.03,w);
}
function weightedPick(candidates, weights){const total=weights.reduce((a,b)=>a+b,0); let r=Math.random()*total; for(let i=0;i<candidates.length;i++){r-=weights[i]; if(r<=0) return candidates[i];} return candidates[candidates.length-1];}
function generateOne(opts){
  if((!state.data || !state.data.length) && typeof window !== 'undefined' && window.MINILOTO_FALLBACK_DATA?.length){
    state.data = normalizeData(window.MINILOTO_FALLBACK_DATA);
    state.stats = computeStats(state.data);
  }
  let nums=[...opts.req];
  const lastRow = (state.data && state.data.length) ? state.data[state.data.length-1] : null;
  const latest = lastRow ? (lastRow.nums || []) : [];
  for(let step=0; nums.length<5 && step<50; step++){
    const candidates=Array.from({length:31},(_,i)=>i+1).filter(n=>!nums.includes(n)&&!opts.exc.includes(n)); if(!candidates.length) break;
    const weights=candidates.map(n=>{let w=baseWeight(n,opts.mode); if(opts.mode==='compat'&&nums.length){const avg=nums.reduce((a,b)=>a+state.stats.pair[n][b],0)/nums.length; w*=1+avg/80;} else if(nums.length){const avg=nums.reduce((a,b)=>a+state.stats.pair[n][b],0)/nums.length; w*=1+avg/260;} return w*(0.85+Math.random()*0.3);});
    nums.push(weightedPick(candidates,weights));
  }
  nums=uniqueSorted(nums); if(nums.length!==5) return null;
  if(sum(nums)<opts.sumMin||sum(nums)>opts.sumMax) return null;
  if(opts.oddRule!=='any' && oddCount(nums)!==Number(opts.oddRule)) return null;
  if(countConsecutivePairs(nums)>opts.maxConsec) return null;
  if(maxLastDigitCount(nums)>opts.maxLastDigit) return null;
  const overlap=nums.filter(n=>latest.includes(n)).length; if(overlap>opts.maxLatestOverlap) return null;
  return nums;
}
function scoreCombo(nums){
  const s=state.stats;
  if(!s || !s.score || !s.pair) return 50;
  const indiv=nums.reduce((a,n)=>a+(s.score[n]||0),0);
  let p=0,c=0;
  for(let i=0;i<5;i++)for(let j=i+1;j<5;j++){p+=(s.pair[nums[i]]?.[nums[j]]||0);c++;}
  const pairAvg=p/(c||1);
  const sumScore=1/(1+Math.abs(sum(nums)-(s.avgSum||80))/28);
  const oddScore=[2,3].includes(oddCount(nums))?1:.72;
  return indiv*10 + pairAvg*.16 + sumScore*9 + oddScore*5;
}
function comboTags(nums){const z=[nums.filter(n=>n<=10).length,nums.filter(n=>n>=11&&n<=20).length,nums.filter(n=>n>=21).length].join('-'); return [`Σ ${sum(nums)}`, `${'奇偶'} ${oddCount(nums)}:${5-oddCount(nums)}`, `${'ゾーン'} ${z}`, `${'連番'} ${countConsecutivePairs(nums)}`, `${'下1桁最大'} ${maxLastDigitCount(nums)}`]}
function comboReasons(nums){
  const latest=state.data[state.data.length-1], out=[];
  const S=sum(nums);
  if(S>=55&&S<=105) out.push({t:`合計 ${S} ・ 実測82%区間(55〜105)`,c:'good'});
  else out.push({t:`合計 ${S} ・ 実測では出現が少ない区間`,c:'warn'});
  const o=oddCount(nums);
  if(o===2||o===3) out.push({t:`奇数 ${o} ・ 実測の多数構成(67%)`,c:'good'});
  else out.push({t:`奇数 ${o} ・ 実測では少数構成`,c:''});
  const z=[nums.filter(n=>n<=10).length,nums.filter(n=>n>=11&&n<=20).length,nums.filter(n=>n>=21).length];
  if(z.every(v=>v>0)) out.push({t:`全ゾーン分散 (実測66%)`,c:'good'});
  else out.push({t:`空きゾーンあり`,c:''});
  if(latest){const rep=nums.filter(n=>latest.nums.includes(n)).length;
    if(rep<=1) out.push({t:`直近との重複 ${rep} (実測82%)`,c:'good'});
    else out.push({t:`直近との重複 ${rep} (実測では少数)`,c:'warn'});}
  return out;
}
function generatePicks(){
  let opts; try{opts=readPredictInputs()}catch(e){toast(e.message,4000);return}
  const out=[], keys=new Set(); let attempts=0, maxAttempts=Math.max(5000,opts.count*1300);
  while(out.length<opts.count && attempts<maxAttempts){attempts++; const nums=generateOne(opts); if(!nums) continue; const k=comboKey(nums); if(keys.has(k)) continue; keys.add(k); out.push({nums,score:scoreCombo(nums)});}
  out.sort((a,b)=>b.score-a.score); state.generated=out; renderGenerated(attempts, opts); if(!out.length) toast('条件が厳しすぎて生成できません。条件を緩めてください。',4500);
}
function sortGeneratedForDisplay(){
  const mode=$('generatedSort')?.value||'scoreDesc'; const arr=state.generated.slice();
  const sorters={scoreDesc:(a,b)=>b.score-a.score,sumAsc:(a,b)=>sum(a.nums)-sum(b.nums),sumDesc:(a,b)=>sum(b.nums)-sum(a.nums),oddAsc:(a,b)=>oddCount(a.nums)-oddCount(b.nums),oddDesc:(a,b)=>oddCount(b.nums)-oddCount(a.nums)}; arr.sort(sorters[mode]||sorters.scoreDesc); return arr;
}
function renderGenerated(attempts=0, opts=null){
  if(typeof QuantEngine!=="undefined" && state.generated && state.generated.length){
    QuantEngine.renderSoloEVWidget("quantSoloEVMount", state.generated[0].nums, "miniloto");
    QuantEngine.render3SigmaWidget("quant3SigmaMount", state.generated[0].nums, state.data, 31);
  }
  const modeText=opts?($('genMode').selectedOptions?.[0]?.textContent||opts.mode):'';
  $('genInfo').innerHTML=opts?`${state.generated.length}口 · ${modeText} · 合計 ${opts.sumMin}-${opts.sumMax} · 試行 ${attempts.toLocaleString()}回`:'';
  const rows=sortGeneratedForDisplay();
  $('generatedList').innerHTML=rows.length?rows.map((p,i)=>pickHTML(p.nums,p.score,i+1,true)).join(''):`<p class="muted">${'まだ生成結果がありません。'}</p>`;
}
function pickHTML(nums, score=null, idx='', addButton=false){const reasons=comboReasons(nums).map(r=>`<span class="reason-chip ${r.c}">${r.t}</span>`).join(''); return `<div class="pick-card"><div><div class="small muted" style="margin-bottom:6px">#${idx}</div>${fmt(nums)}<div class="pick-reasons">${reasons}</div></div><div class="pick-meta">${score!==null?`<span class="score">${score.toFixed(1)}</span>`:''}${comboTags(nums).map(t=>`<span class="tag">${t}</span>`).join('')}<button class="btn ghost copy-one" data-copy="${nums.map(pad).join(' ')}" style="min-height:34px;padding:5px 10px;font-size:12px">${'コピー'}</button>${addButton?`<button class="btn secondary add-one" data-nums="${comboKey(nums)}" style="min-height:34px;padding:5px 11px;font-size:12px">${'印刷リスト追加'}</button>`:''}</div></div>`}
function renderPredictAux(){
  renderPredictNumberBoard(); const s=state.stats;
  const low=rankNums((a,b)=>baseWeight(a,'balanced')-baseWeight(b,'balanced')).slice(0,10); $('eliminationBox').innerHTML=low.map(n=>`<span class="pill bad"><b>${pad(n)}</b> ${'点'} ${s.score[n].toFixed(2)}</span>`).join('');
  const cyc=rankNums((a,b)=>{const ca=s.avgGap[a]?Math.exp(-Math.abs((s.absence[a]+1)-s.avgGap[a])/(s.avgGap[a]||1)):0; const cb=s.avgGap[b]?Math.exp(-Math.abs((s.absence[b]+1)-s.avgGap[b])/(s.avgGap[b]||1)):0; return cb-ca;}).slice(0,10);
  $('cycleBox').innerHTML=cyc.map(n=>`<span class="pill good"><b>${pad(n)}</b> ${'未出現'} ${s.absence[n]} · ${'平均'} ${s.avgGap[n].toFixed(1)}</span>`).join(''); renderGenerated();
}

function combinations(arr,k){const res=[]; const rec=(start,cur)=>{if(cur.length===k){res.push(cur.slice());return;} for(let i=start;i<=arr.length-(k-cur.length);i++){cur.push(arr[i]);rec(i+1,cur);cur.pop();}}; rec(0,[]); return res;}
function renderCoverageDefault(){
  if(!$('coveragePool')) return;
  if(!$('coveragePool').value){
    if((!state.data || !state.data.length) && typeof window !== 'undefined' && window.MINILOTO_FALLBACK_DATA?.length){
      state.data = normalizeData(window.MINILOTO_FALLBACK_DATA);
      state.stats = computeStats(state.data);
    }
    if(state.data && state.data.length && (!state.stats || !state.stats.score)){
      state.stats = computeStats(state.data);
    }
    if(state.stats && state.stats.score){
      const top=rankNums((a,b)=>(state.stats.score[b]||0)-(state.stats.score[a]||0)).slice(0,10);
      $('coveragePool').value=top.map(pad).join(' ');
    } else {
      $('coveragePool').value='01 03 06 11 14 17 20 23 29 31';
    }
  }
}
function autoPool(){
  if(!$('coveragePool')) return;
  const size=Math.max(7,Math.min(16,Number($('autoPoolSize')?.value||10)));
  if((!state.data || !state.data.length) && typeof window !== 'undefined' && window.MINILOTO_FALLBACK_DATA?.length){
    state.data = normalizeData(window.MINILOTO_FALLBACK_DATA);
    state.stats = computeStats(state.data);
  }
  if(state.data && state.data.length && (!state.stats || !state.stats.score)){
    state.stats = computeStats(state.data);
  }
  if(state.stats?.score){
    const top=rankNums((a,b)=>(state.stats.score[b]||0)-(state.stats.score[a]||0)).slice(0,size);
    $('coveragePool').value=top.map(pad).join(' ');
  }
}
function calculateCoverage(){
  if(!$('coveragePool')) return;
  if((!state.data || !state.data.length) && typeof window !== 'undefined' && window.MINILOTO_FALLBACK_DATA?.length){
    state.data = normalizeData(window.MINILOTO_FALLBACK_DATA);
    state.stats = computeStats(state.data);
  }
  if(state.data && state.data.length && (!state.stats || !state.stats.score)){
    state.stats = computeStats(state.data);
  }
  const pool=uniqueSorted(parseNumberList($('coveragePool').value)); const budget=Math.max(1,Math.min(200,Number($('coverageBudget')?.value||20))); const k=Number($('coverageK')?.value||3);
  if(pool.length<5||pool.length>16){toast('候補プールは5〜16個で入力してください。',4000); return;}
  const tickets=combinations(pool,5); const universe=combinations(pool,k).map(comboKey); const uncovered=new Set(universe); const result=[]; const ticketSubs=new Map();
  tickets.forEach(t=>ticketSubs.set(comboKey(t), combinations(t,k).map(comboKey)));
  const available=tickets.slice();
  while(result.length<budget && uncovered.size && available.length){
    let bestIdx=-1,bestGain=-1,bestScore=-1;
    available.forEach((t,idx)=>{const subs=ticketSubs.get(comboKey(t)); const gain=subs.filter(x=>uncovered.has(x)).length; const sc=scoreCombo(t); if(gain>bestGain || (gain===bestGain && sc>bestScore)){bestGain=gain;bestScore=sc;bestIdx=idx;}});
    if(bestIdx<0||bestGain<=0) break; const [best]=available.splice(bestIdx,1); result.push({nums:best,score:scoreCombo(best),gain:bestGain}); ticketSubs.get(comboKey(best)).forEach(x=>uncovered.delete(x));
  }
  state.coverage=result; const covered=universe.length-uncovered.size; const pct=universe.length?covered/universe.length*100:0; const eff=result.length?(covered/result.length).toFixed(1):'0';
  if($('coverageSummary')) $('coverageSummary').innerHTML=`<div class="stat-card"><div class="label">${'候補プール'}</div><div style="margin-top:8px">${fmt(pool)}</div><div class="value">${pct.toFixed(1)}%</div><div class="sub">${`${k}個組 ${covered}/${universe.length} カバー · ${result.length}口 · 効率 ${eff}/口`}</div></div>`;
  if($('coverageList')) $('coverageList').innerHTML=result.map((r,i)=>`<div class="pick-card"><div><div class="small muted">#${i+1} · gain ${r.gain}</div>${fmt(r.nums)}</div><div class="pick-meta"><span class="score">${r.score.toFixed(1)}</span>${comboTags(r.nums).map(t=>`<span class="tag">${t}</span>`).join('')}</div></div>`).join('') || `<p class="muted">${'結果なし'}</p>`;
}

function renderCheckOptions(){
  if(!$('checkDraw')) return;
  const opts=state.data.slice().reverse().map(r=>`<option value="${r.draw}">${r.draw} · ${r.date} · ${r.nums.map(pad).join('-')} (BO ${pad(r.bonus)})</option>`).join(''); $('checkDraw').innerHTML=opts; renderCheckTarget();
}
function renderCheckTarget(){const r=state.data.find(x=>x.draw===Number($('checkDraw')?.value))||state.data[state.data.length-1]; if(!r) return; $('checkTargetBox').innerHTML=`<div class="callout"><b>${'確認対象'}: ${`第${r.draw}回`}</b><div style="margin-top:8px">${fmt(r.nums,r.bonus)}</div>${prizeHTML(r)}</div>`;}
function parseTicketLines(text){return String(text||'').split(/\r?\n/).map(line=>uniqueSorted(parseNumberList(line))).filter(validNums)}
function checkTickets(){
  const r=state.data.find(x=>x.draw===Number($('checkDraw').value)); const tickets=parseTicketLines($('checkInput').value); if(!r||!tickets.length){toast('確認する数字を入力してください。'); return;}
  $('checkResult').innerHTML=`<div class="table-wrap"><table><thead><tr><th>#</th><th>${'自分の数字'}</th><th>${'本数字一致'}</th><th>BO</th><th>${'等級'}</th><th>${'賞金'}</th></tr></thead><tbody>${tickets.map((t,i)=>{const hits=t.filter(n=>r.nums.includes(n)); const bonus=t.includes(r.bonus); let rankNum=0; if(hits.length===5) rankNum=1; else if(hits.length===4&&bonus) rankNum=2; else if(hits.length===4) rankNum=3; else if(hits.length===3) rankNum=4; const rank=rankLabel(rankNum); const prize=rankNum&&r.prizes?`<span class="prize-win">${yen(prizeOf(r,rankNum))}</span>`:`<span class="prize-none">-</span>`; return `<tr><td>${i+1}</td><td>${fmt(t.map(n=>n))}</td><td>${hits.map(n=>`<span class="ball hit smallball">${pad(n)}</span>`).join('')||'-'}</td><td>${bonus?`<span class="ball bonus smallball">${pad(r.bonus)}</span>`:'-'}</td><td><b>${rank}</b></td><td>${prize}</td></tr>`}).join('')}</tbody></table></div>`;
}


function addPicks(numsArr){let added=0; const keys=new Set(state.picks.map(comboKey)); numsArr.forEach(nums=>{nums=uniqueSorted(nums); if(validNums(nums)&&!keys.has(comboKey(nums))){state.picks.push(nums); keys.add(comboKey(nums)); added++;}}); savePicks(); renderPrintList(); toast(`${added}口を印刷リストに追加しました。`);}
function renderPrintList(){
  if(!$('printList')) return;
  if(!state.picks.length){$('printList').innerHTML=`<div class="card"><p class="muted">${'印刷リストが空です。数字生成から追加するか直接入力してください。'}</p></div>`; return;}
  $('printList').innerHTML=state.picks.map((nums,i)=>`<div class="marksheet"><h4>ミニロト分析ナビ #${i+1} &nbsp; ${nums.map(pad).join(' - ')}</h4><div class="mark-grid">${Array.from({length:31},(_,j)=>j+1).map(n=>`<div class="mark-cell ${nums.includes(n)?'sel':''}">${pad(n)}</div>`).join('')}</div></div>`).join('');
}
function exportCSV(rows=state.data, filename='miniloto_results_with_prizes.csv'){
  const csv='draw,date,n1,n2,n3,n4,n5,bonus,w1,w2,w3,w4,p1,p2,p3,p4\n'+rows.map(r=>`${r.draw},${r.date},${r.nums.map(pad).join(',')},${pad(r.bonus)},${winnersOf(r,1)},${winnersOf(r,2)},${winnersOf(r,3)},${winnersOf(r,4)},${prizeOf(r,1)},${prizeOf(r,2)},${prizeOf(r,3)},${prizeOf(r,4)}`).join('\n'); download(filename,csv,'text/csv;charset=utf-8');
}
function exportJSON(rows=state.data, filename='miniloto_results_with_prizes.json'){
  download(filename, JSON.stringify(rows,null,2), 'application/json;charset=utf-8');
}
function exportPicks(){const csv='n1,n2,n3,n4,n5,sum,odd,even\n'+state.picks.map(n=>`${n.map(pad).join(',')},${sum(n)},${oddCount(n)},${5-oddCount(n)}`).join('\n'); download('miniloto_picks.csv',csv,'text/csv;charset=utf-8')}
function download(filename, text, type){const blob=new Blob([text],{type}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=filename; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href); a.remove();},1000)}
function switchScreen(id){
  if(!document.getElementById('screen-'+id)){ console.warn('Screen screen-'+id+' not found, fallback to dashboard'); id='dashboard'; }
  document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('active',s.id===`screen-${id}`));
  document.querySelectorAll('.tab').forEach(t=>{
    const on=t.dataset.screen===id;
    t.classList.toggle('active',on);
    t.setAttribute('aria-selected', on?'true':'false');
  });
  if(id==='print') renderPrintList();
  if(id==='coverage'){
    renderCoverageDefault();
    if(!state.coverage || !state.coverage.length){
      calculateCoverage();
    }
  }
  if(id==='predict'){
    if(!state.generated || !state.generated.length){
      generatePicks();
    }
  }
  const tb=document.querySelector('.tab[data-screen="'+id+'"]');
  const cur=document.getElementById('mobileMenuCurrent');
  if(tb && cur) cur.textContent=tb.textContent.trim();
  const navEl=document.querySelector('nav.tabs'),mb=document.getElementById('mobileMenuBtn');
  if(navEl&&navEl.classList.contains('open')){navEl.classList.remove('open'); if(mb){mb.classList.remove('open'); mb.setAttribute('aria-expanded','false');}}

  // Auto-scroll directly to active screen card
  if(id==='dashboard'){
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  } else {
    const mainEl = document.getElementById('mainContent');
    const target = document.getElementById('screen-' + id);
    if(mainEl || target){
      const offset = Math.max(0, (mainEl ? mainEl.offsetTop : target.offsetTop) - 12);
      window.scrollTo?.({ top: offset, behavior: 'smooth' });
    }
  }
}
(function(){
  const mb=document.getElementById('mobileMenuBtn'),navEl=document.querySelector('nav.tabs');
  if(!mb||!navEl) return;
  const closeMenu=()=>{navEl.classList.remove('open'); mb.classList.remove('open'); mb.setAttribute('aria-expanded','false');};
  mb.addEventListener('click',()=>{const o=navEl.classList.toggle('open'); mb.classList.toggle('open',o); mb.setAttribute('aria-expanded',o?'true':'false');});
  document.addEventListener('click',e=>{
    if(!navEl.classList.contains('open')) return;
    if(navEl.contains(e.target)||mb.contains(e.target)) return;
    closeMenu();
  });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape' && navEl.classList.contains('open')) closeMenu(); });
})();
function bindEvents(){
  $('dashCsvBtn')?.addEventListener('click',()=>exportCSV()); $('dashJsonBtn')?.addEventListener('click',()=>exportJSON()); $('printBtn')?.addEventListener('click',()=>window.print()); $('doPrintBtn')?.addEventListener('click',()=>window.print());
  $('tabbar')?.addEventListener('click',e=>{const b=e.target.closest('.tab'); if(b) switchScreen(b.dataset.screen)});
  document.body.addEventListener('click',e=>{const g=e.target.closest('[data-goto]'); if(g){switchScreen(g.dataset.goto);}});
  $('dataSearch')?.addEventListener('input',renderDataTable); $('dataLimit')?.addEventListener('change',renderDataTable);
  $('rankSort')?.addEventListener('change',renderRanking); $('rerankBtn')?.addEventListener('click',renderRanking); $('statsWindow')?.addEventListener('change',renderStats); $('compatNumber')?.addEventListener('change',renderCompat); $('compatLimit')?.addEventListener('change',renderCompat); $('timelineBtn')?.addEventListener('click',renderTimeline); $('timelineNumber')?.addEventListener('change',renderTimeline);
  $('modelWindow')?.addEventListener('change',renderProbabilityModel); $('heatmapWindow')?.addEventListener('change',renderHeatmap); $('networkEdges')?.addEventListener('change',renderNetwork); $('patternWindow')?.addEventListener('change',renderPatternDetector); $('followBase')?.addEventListener('change',renderFollowAnalysis); $('intervalNumber')?.addEventListener('change',renderIntervalHistogram); $('balanceCheckBtn')?.addEventListener('click',()=>renderBalanceCheck(true)); $('loadGeneratedBalanceBtn')?.addEventListener('click',()=>{ $('balanceInput').value=state.generated.map(p=>p.nums.map(pad).join(' ')).join('\n'); renderBalanceCheck(true); }); $('analyzeComboBtn')?.addEventListener('click',analyzeCombo); $('comboLatestBtn')?.addEventListener('click',()=>{const l=state.data[state.data.length-1]; $('comboAnalyzerInput').value=l.nums.map(pad).join(' '); analyzeCombo();}); $('runBacktestBtn')?.addEventListener('click',runBacktest); $('runElimBtn')?.addEventListener('click',renderSmartEliminator); ['elimMinScore','elimMinAbsence','elimMaxAbsence','elimBadDigits','elimExcludeLatest'].forEach(id=>$(id)?.addEventListener(id==='elimExcludeLatest'?'change':'input',renderSmartEliminator)); $('elimToCoverageBtn')?.addEventListener('click',()=>{if(state.elimPool?.length){$('coveragePool').value=state.elimPool.map(pad).join(' '); switchScreen('coverage'); toast('カバレッジ候補プールに反映しました。');}}); $('elimToPredictBtn')?.addEventListener('click',()=>{const pool=new Set(state.elimPool||[]); const excluded=Array.from({length:31},(_,i)=>i+1).filter(n=>!pool.has(n)); $('excludedNums').value=excluded.map(pad).join(' '); state.board={}; excluded.forEach(n=>state.board[n]=2); renderPredictNumberBoard(); switchScreen('predict'); toast('クイックピック除外条件に反映しました。');}); $('runSimBtn')?.addEventListener('click',runSimulation);
  $('predictNumberBoard')?.addEventListener('click',e=>{const b=e.target.closest('.num-toggle'); if(!b) return; const n=Number(b.dataset.n); state.board[n]=((state.board[n]||0)+1)%3; renderPredictNumberBoard(); syncBoardInputs();});
  $('requiredNums')?.addEventListener('input',()=>{state.board={}; parseNumberList($('requiredNums').value).forEach(n=>state.board[n]=1); parseNumberList($('excludedNums').value).forEach(n=>{if(state.board[n]!==1)state.board[n]=2}); renderPredictNumberBoard();});
  $('excludedNums')?.addEventListener('input',()=>{state.board={}; parseNumberList($('requiredNums').value).forEach(n=>state.board[n]=1); parseNumberList($('excludedNums').value).forEach(n=>{if(state.board[n]!==1)state.board[n]=2}); renderPredictNumberBoard();});
  $('generateBtn')?.addEventListener('click',generatePicks); $('clearGeneratedBtn')?.addEventListener('click',()=>{state.generated=[]; renderGenerated();}); $('addGeneratedToPrintBtn')?.addEventListener('click',()=>addPicks(state.generated.map(p=>p.nums)));
  $('generatedList')?.addEventListener('click',e=>{const b=e.target.closest('.add-one'); if(b){addPicks([parseNumberList(b.dataset.nums)]); return;} const c=e.target.closest('.copy-one'); if(c && navigator.clipboard){navigator.clipboard.writeText(c.dataset.copy).then(()=>toast('組み合わせをコピーしました: '+c.dataset.copy));}}); $('generatedSort')?.addEventListener('change',()=>renderGenerated());
  $('autoPoolBtn')?.addEventListener('click',autoPool); $('coverageBtn')?.addEventListener('click',calculateCoverage); $('coverageAddPrintBtn')?.addEventListener('click',()=>addPicks(state.coverage.map(p=>p.nums)));
  $('budgetCalcBtn')?.addEventListener('click',()=>renderBudgetCalculator(true)); $('filterImpactBtn')?.addEventListener('click',()=>renderFilterImpact(true)); $('deltaAnalyzeBtn')?.addEventListener('click',()=>renderDeltaAnalyzer(true)); $('deltaLatestBtn')?.addEventListener('click',()=>{const l=state.data[state.data.length-1]; $('deltaInput').value=l.nums.map(pad).join(' '); renderDeltaAnalyzer(true);}); $('popularityBtn')?.addEventListener('click',()=>renderPopularityRisk(true)); $('popularityGeneratedBtn')?.addEventListener('click',()=>{const p=state.generated[0]; if(p){$('popularityInput').value=p.nums.map(pad).join(' '); renderPopularityRisk(true);} else toast('先に数字を生成してください。');}); $('multiBacktestBtn')?.addEventListener('click',()=>renderMultiBacktest(true));
  $('checkDraw')?.addEventListener('change',renderCheckTarget); $('checkBtn')?.addEventListener('click',checkTickets); $('checkSampleBtn')?.addEventListener('click',()=>{const l=state.data[state.data.length-1]; $('checkInput').value=l.nums.map(pad).join(' ');}); $('loadPrintToCheckBtn')?.addEventListener('click',()=>{$('checkInput').value=state.picks.map(n=>n.map(pad).join(' ')).join('\n'); switchScreen('check');});
  $('printAddBtn')?.addEventListener('click',()=>{addPicks(parseTicketLines($('printInput').value)); $('printInput').value='';}); $('clearPrintBtn')?.addEventListener('click',()=>{if(confirm('印刷リストを消去しますか？')){state.picks=[]; savePicks(); renderPrintList();}}); $('exportPicksBtn')?.addEventListener('click',exportPicks);
}
async function boot(){
  state.data=loadData(); state.picks=loadPicks();
  document.body.classList.add('no-ads');
  bindEvents();
  if(state.data.length){
    state.stats=computeStats(state.data);
    renderAll();
  }
  await refreshRemoteData();
}
document.addEventListener('DOMContentLoaded', boot);

/* High-End UX: Subtle Scroll-Reveal, Scroll-To-Top, Smooth Active Tab Alignment */
(function initHighEndUX(){
  function setupReveal(){
    const els=document.querySelectorAll('.reveal');
    if(!els.length) return;
    if(!('IntersectionObserver' in window)){
      els.forEach(el=>el.classList.add('is-visible'));
      return;
    }
    const io=new IntersectionObserver((entries)=>{
      entries.forEach(en=>{
        if(en.isIntersecting){ en.target.classList.add('is-visible'); io.unobserve(en.target); }
      });
    },{threshold:0.06, rootMargin:'0px 0px -24px 0px'});
    els.forEach(el=>io.observe(el));
  }
  function setupScrollTop(){
    const btn=document.getElementById('scrollTopBtn');
    if(!btn) return;
    const sync=()=>btn.classList.toggle('show', window.scrollY>360);
    window.addEventListener('scroll', sync, {passive:true});
    btn.addEventListener('click', ()=>window.scrollTo({top:0, behavior:'smooth'}));
    sync();
  }
  document.addEventListener('DOMContentLoaded', ()=>{
    setupReveal();
    setupScrollTop();
  });
})();


function renderQuantModules(){
  if(typeof QuantEngine==="undefined"||!state.data||!state.data.length) return;
  QuantEngine.renderMultiFactorWidget("quantDashboardMount", state.data, 31);
  QuantEngine.renderBayesWidget("quantBayesMount", state.data, 31);
  const sample = (state.generated && state.generated.length) ? state.generated[0].nums : (state.picks && state.picks.length) ? state.picks[0] : (state.data[state.data.length-1]?.nums || [3,8,15,22,29]);
  QuantEngine.renderSoloEVWidget("quantSoloEVMount", sample, "miniloto");
  QuantEngine.render3SigmaWidget("quant3SigmaMount", sample, state.data, 31);
}
