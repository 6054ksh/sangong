import { firebaseConfig } from './firebase-config.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
import { getFirestore, collection, addDoc, serverTimestamp, query, orderBy, limit, getDocs } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js';

// ---------- Firebase ----------
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// ---------- DOM helpers ----------
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

// Screens
const screens = ['screen-1','screen-2','screen-3'];
function showScreen(id){
  screens.forEach(s => {
    const el = document.getElementById(s);
    if (!el) return;
    el.classList.toggle('active', s === id);
  });
}

// ---------- Elements ----------
const gridEl = $('#item-grid');
const capacityEl = $('#capacity');
const weightEl = $('#weight');
const remainEl = $('#remain');
const valueEl = $('#value');
const timerEl = $('#timer');
const finalValueEl = $('#final-value');
const optimalValueEl = $('#optimal-value');
const finalWeightEl = $('#final-weight');
const playerNameEl = $('#player-name');
const boardTbody = $('#board tbody');
const bgm = $('#bgm');

// Buttons
const btnStart = $('#btn-start');
const btnReset = $('#btn-reset');
const btnOpt = $('#btn-opt');
const btnAutofill = $('#btn-autofill');
const btnFinish = $('#btn-finish');
const btnSubmitScore = $('#btn-submit-score');
const btnRetry = $('#btn-retry');
const btnBgm = $('#btn-bgm');

// Nav buttons
$$('[data-nav]').forEach(b => b.addEventListener('click', () => showScreen(b.dataset.nav)));

// ---------- Game State ----------
let items = [];
let capacity = 49;
let selected = new Set();
let timerMs = 120000;
let tick = null;
let optimalCache = null;
const fmt = (ms) => {
  const s = Math.max(0, Math.floor(ms/1000));
  const m = Math.floor(s/60), r = s%60;
  return `${String(m).padStart(2,'0')}:${String(r).padStart(2,'0')}`;
};

async function fetchJSON(url){ const r = await fetch(url); if(!r.ok) throw new Error('네트워크'); return r.json(); }
function sumWeight(){ let w=0; selected.forEach(id => { const it = items.find(x=>x.id===id); if(it) w += it.weight; }); return w; }
function sumValue(){ let v=0; selected.forEach(id => { const it = items.find(x=>x.id===id); if(it) v += it.value; }); return v; }
function updateStats(){ const w=sumWeight(), v=sumValue(); weightEl.textContent=w; valueEl.textContent=v; remainEl.textContent=Math.max(0,capacity-w); }

function renderItems(){
  gridEl.innerHTML = '';
  items.forEach(it => {
    const card = document.createElement('button');
    card.className='item-card'; card.dataset.id = it.id; card.setAttribute('role','listitem');
    const imgBox = document.createElement('div'); imgBox.className='item-image';
    if(it.image){ const img=document.createElement('img'); img.src=it.image; img.alt=`${it.name} 이미지`; imgBox.appendChild(img); }
    else { const s=document.createElement('span'); s.className='placeholder'; s.textContent='이미지 자리'; imgBox.appendChild(s); }
    const meta = document.createElement('div'); meta.className='item-meta';
    const name = document.createElement('div'); name.className='item-name'; name.textContent=it.name;
    const badges = document.createElement('div'); badges.className='badges';
    const b1=document.createElement('span'); b1.className='badge'; b1.textContent=`${it.weight} kg`;
    const b2=document.createElement('span'); b2.className='badge'; b2.textContent=`${it.value} pts`;
    badges.appendChild(b1); badges.appendChild(b2);
    meta.appendChild(name); meta.appendChild(badges);
    card.appendChild(imgBox); card.appendChild(meta);
    card.addEventListener('click', () => toggleSelect(it.id, card));
    gridEl.appendChild(card);
  });
}
function toggleSelect(id, el){
  if(selected.has(id)){ selected.delete(id); el.classList.remove('selected'); updateStats(); return; }
  const it = items.find(x=>x.id===id); if(!it) return;
  if(sumWeight()+it.weight > capacity){
    el.style.transform='translateX(-4px)'; setTimeout(()=>{el.style.transform='translateX(4px)';},60); setTimeout(()=>{el.style.transform='';},120);
    return;
  }
  selected.add(id); el.classList.add('selected'); updateStats();
}

function resetSelection(){
  selected.clear(); Array.from(document.querySelectorAll('.item-card')).forEach(e=>e.classList.remove('selected'));
  updateStats();
}

function startTimer(){
  clearInterval(tick); timerEl.textContent = fmt(timerMs);
  tick = setInterval(()=>{
    timerMs -= 100;
    if(timerMs <= 0){ clearInterval(tick); timerMs=0; timerEl.textContent=fmt(timerMs); endGame(); }
    else { timerEl.textContent = fmt(timerMs); }
  }, 100);
}

// 0/1 Knapsack DP
function knapsack01(items, cap){
  const n = items.length, W = cap;
  const dp = new Array(W+1).fill(0);
  const take = Array.from({length:n}, ()=> new Array(W+1).fill(false));
  const weights = items.map(i=>Math.max(0, Math.round(i.weight)));
  const values  = items.map(i=>Math.max(0, Math.round(i.value)));
  for(let i=0;i<n;i++){
    const w=weights[i], v=values[i];
    if(w<=0) continue;
    for(let c=W; c>=w; c--){
      if(dp[c-w]+v > dp[c]){ dp[c]=dp[c-w]+v; take[i][c]=true; }
    }
  }
  let c=W, totalW=0; const ids=[];
  for(let i=n-1;i>=0;i--){ if(take[i][c]){ ids.push(String(items[i].id)); c -= Math.max(0, Math.round(items[i].weight)); totalW += Math.max(0, Math.round(items[i].weight)); } }
  ids.reverse();
  return { selected_ids: ids, total_value: dp[W], total_weight: totalW };
}
async function computeOptimal(){
  const res = knapsack01(items, capacity);
  optimalCache = res; optimalValueEl.textContent = String(res.total_value ?? 0);
  return res;
}
function autofillSelection(){
  if(!optimalCache || !optimalCache.selected_ids) return;
  resetSelection();
  optimalCache.selected_ids.forEach(id => {
    const card = document.querySelector(`.item-card[data-id="${id}"]`);
    if(card){ selected.add(id); card.classList.add('selected'); }
  });
  updateStats();
}

// End game -> move to result screen
async function endGame(){
  if(!optimalCache){ try{ await computeOptimal(); } catch(e){} }
  finalValueEl.textContent = String(sumValue());
  finalWeightEl.textContent = String(sumWeight());
  showScreen('screen-3');
  await loadBoard(); // 최신 리더보드
}

// Leaderboard
function cleanName(name){
  name = (name||'').trim(); if(name.length>24) name = name.slice(0,24);
  return name.replace(/[^0-9A-Za-z가-힣 _\-·∙•~!@#$%^&*()\[\]{}+=:;,.?<>|/\\♥☆★☘️🌟🚀🪙🎯🎮🗺️🧭🗿]/g, '');
}
async function submitScore(){
  const payload = {
    name: cleanName(playerNameEl.value || '무명 탐험가'),
    score: sumValue(),
    time_ms: 120000 - timerMs,
    capacity,
    createdAt: serverTimestamp(),
  };
  if(!(payload.score>=0 && payload.score<=100000 && payload.time_ms>=0 && payload.time_ms<=120000)) return;
  try { await addDoc(collection(db,'scores'), payload); }
  catch(e){}
  await loadBoard();
}
async function loadBoard(){
  const q = query(collection(db,'scores'), orderBy('score','desc'), orderBy('time_ms','asc'), limit(10));
  const snap = await getDocs(q);
  boardTbody.innerHTML='';
  let rank=1; snap.forEach(doc => {
    const d = doc.data();
    const tr = document.createElement('tr');
    [String(rank++), d.name || '익명', String(d.score||0), fmt(d.time_ms||0)].forEach(t => { const td=document.createElement('td'); td.textContent=t; tr.appendChild(td); });
    boardTbody.appendChild(tr);
  });
}

// ---------- Events ----------
btnStart.addEventListener('click', async ()=>{
  // Reset state for new run
  selected = new Set(); timerMs = 120000; optimalCache = null;
  capacity = 49; capacityEl.textContent = String(capacity); timerEl.textContent = fmt(timerMs);
  renderItems(); resetSelection(); startTimer();
  btnReset.disabled = false;
  showScreen('screen-2');
  if (bgm.paused){ bgm.volume=.5; bgm.play().catch(()=>{}); btnBgm.textContent='BGM 끄기'; }
});
btnReset.addEventListener('click', ()=>{ resetSelection(); });
btnOpt.addEventListener('click', async ()=>{
  btnOpt.disabled=true; try{ await computeOptimal(); btnOpt.textContent='최적 계산 완료'; setTimeout(()=>btnOpt.textContent='자동 최적화',1500);} finally{ btnOpt.disabled=false; }
});
btnAutofill.addEventListener('click', ()=>autofillSelection());
btnFinish.addEventListener('click', ()=>endGame());
btnSubmitScore.addEventListener('click', async ()=>{ await submitScore(); });
btnRetry.addEventListener('click', ()=>{ showScreen('screen-1'); });

btnBgm.addEventListener('click', ()=>{ if (bgm.paused){ bgm.play().catch(()=>{}); btnBgm.textContent='BGM 끄기'; } else { bgm.pause(); btnBgm.textContent='BGM 켜기'; } });

// ---------- Bootstrap ----------
(async function init(){
  try {
    items = await fetchJSON('./data/items.json');
  } catch(e){ items = []; }
  renderItems(); updateStats();
  capacityEl.textContent = String(capacity);
  timerEl.textContent = fmt(timerMs);
  await loadBoard();
})();
