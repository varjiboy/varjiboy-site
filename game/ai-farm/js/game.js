/* AI Farm — game logic */

// ---------- theme switcher ----------
const switcher = document.getElementById('switcher');
const swBtn = document.getElementById('switcher-btn');
const curSwatch = document.getElementById('cur-swatch');
const curLabel = document.getElementById('cur-label');
const menuBtns = [...document.querySelectorAll('.menu button')];
const themeMap = { light:['sw-light','light'], dark:['sw-dark','dark'], lime:['sw-lime','lime'], cherry:['sw-cherry','cherry'],
                   ocean:['sw-ocean','ocean'], sunset:['sw-sunset','sunset'], forest:['sw-forest','forest'],
                   violet:['sw-violet','violet'], sand:['sw-sand','sand'],
                   poop:['sw-poop','poop cream'], pee:['sw-pee','dehydrated pee yellow'] };
function applyTheme(t){
  document.body.dataset.theme = t;
  const [cls,label] = themeMap[t];
  curSwatch.className='swatch '+cls; curLabel.textContent=label;
  menuBtns.forEach(b=>b.classList.toggle('active', b.dataset.theme===t));
}
swBtn.addEventListener('click',()=>{
  const open=switcher.classList.toggle('open');
  swBtn.setAttribute('aria-expanded',open);
});
menuBtns.forEach(b=>b.addEventListener('click',()=>{
  applyTheme(b.dataset.theme);
  switcher.classList.remove('open'); swBtn.setAttribute('aria-expanded','false');
  save(); // persist theme immediately so it survives refresh
}));
document.addEventListener('click',e=>{
  if(!switcher.contains(e.target)){ switcher.classList.remove('open'); swBtn.setAttribute('aria-expanded','false'); }
});

const SAVE_KEY = 'ai-farm-save-v1';

// ---------- the farm ----------
let money = { val: SEED_MONEY };
let counts = new Array(HW.length).fill(0);
let buyQty = 1;              // 1 | 10 | 'max'
let lastSaved = Date.now();  // for offline progress

// ---------- load / save ----------
function loadSave(){
  try{
    const raw = localStorage.getItem(SAVE_KEY);
    if(!raw) return;
    const s = JSON.parse(raw);
    money.val = Number.isFinite(s.money) ? s.money : SEED_MONEY;
    counts = s.counts.map((c,i)=>Number.isFinite(c) ? Math.min(c, 999) : 0).slice(0, HW.length);
    while(counts.length < HW.length) counts.push(0);
    if(s.theme && themeMap[s.theme]) applyTheme(s.theme);
    buyQty = (s.buyQty==='max' || s.buyQty===1 || s.buyQty===10) ? s.buyQty : 1;
    if(Number.isFinite(s.lastSaved)) lastSaved = s.lastSaved;
  }catch(e){ console.warn('bad save', e); }
}
function save(){
  localStorage.setItem(SAVE_KEY, JSON.stringify({
    money: money.val, counts, theme: document.body.dataset.theme,
    buyQty, lastSaved: Date.now(),
  }));
  flashSave();
}

let saveTimer = null;
function flashSave(){
  const n = document.getElementById('save-note');
  if(!n) return;
  n.textContent = 'saved ✓';
  n.classList.add('save-note');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(()=>{ n.textContent=''; n.classList.remove('save-note'); }, 1500);
}

const grid = document.getElementById('grid');
const el = { money:document.getElementById('money'), income:document.getElementById('income'),
             tflops:document.getElementById('tflops'), power:document.getElementById('power'),
             capacity:document.getElementById('capacity'), incomeSub:document.getElementById('income-sub') };

// ---------- economy ----------
// per-unit TFLOPS for one unit of kind i, accounting for synergies + milestones
function unitOutput(i){
  const h = HW[i];
  if(h.kind !== 'compute') return 0;
  const cpuGpu = counts[0] + counts[5];              // CPU nodes + GPUs
  const switches = counts[3];
  const ram = counts[1];
  let out = h.tf;
  out *= 1 + ram * RAM_BONUS;                        // RAM: +5% global each
  out *= 1 + switches * SWITCH_BONUS * cpuGpu;       // switch: +3% per CPU/GPU per switch
  // milestone doubling per row
  MILESTONES.forEach(m=>{ if(counts[i] >= m) out *= 2; });
  return out;
}
function tflops(){
  let t = 0;
  HW.forEach((h,i)=>{ t += counts[i] * unitOutput(i); });
  return t;
}
function load(){                       // total draw (PSU adds 0)
  let w = 0;
  HW.forEach((h,i)=>{ w += counts[i] * h.watts; });
  return w;
}
function capacity(){ return BASE_CAPACITY + counts[4] * PSU_CAPACITY; }
function brownout(){ return load() > capacity(); }
function incomeRate(){ return tflops() * (brownout() ? BROWN_OUT_MULT : 1); }

function cost(i){ return Math.round(HW[i].base * Math.pow(GROWTH, counts[i])); }
// cost of `n` more units of kind i (1-based, from current count)
function costN(i, n){
  let total = 0;
  for(let k=0; k<n; k++) total += Math.round(HW[i].base * Math.pow(GROWTH, counts[i]+k));
  return total;
}
// how many units of kind i the current money buys at the selected qty
function qtyFor(i){
  if(buyQty === 'max'){
    let n = 0;
    while(money.val >= costN(i, n+1) && counts[i]+n < 999) n++;
    return n;
  }
  return Number.isFinite(buyQty) && buyQty > 0 ? buyQty : 1;
}
function fmt(n){
  return n>=1e9 ? (n/1e9).toFixed(2)+'B'
       : n>=1e6 ? (n/1e6).toFixed(2)+'M'
       : n>=1e3 ? (n/1e3).toFixed(1)+'k'
       : n.toFixed(2);
}

function buy(i, n){
  const qty = n ?? qtyFor(i);
  if(!Number.isFinite(qty) || qty <= 0) return; // NaN guard
  const c = costN(i, qty);
  if(!Number.isFinite(c) || money.val < c) return;
  money.val -= c;
  counts[i] += qty;
  splash(document.getElementById('b'+i));
  render();
}

// pee-theme splash: droplets burst from the buy button
function splash(btn){
  if(!btn || document.body.dataset.theme !== 'pee') return;
  const r = btn.getBoundingClientRect();
  const x = r.left + r.width/2, y = r.top + r.height/2;
  const n = 12;
  for(let k=0; k<n; k++){
    const d = document.createElement('span');
    d.className = 'drop';
    const ang = (Math.PI * 2 * k)/n + Math.random()*0.4;
    const dist = 34 + Math.random()*26;
    d.style.setProperty('--dx', Math.cos(ang)*dist + 'px');
    d.style.setProperty('--dy', Math.sin(ang)*dist - 6 + 'px');
    d.style.left = x+'px'; d.style.top = y+'px';
    document.body.appendChild(d);
    setTimeout(()=>d.remove(), 600);
  }
}

// ---------- build rack ledger rows ----------
HW.forEach((h,i)=>{
  const row=document.createElement('div');
  row.className='row';
  row.innerHTML=`
    <span class="ico" aria-hidden="true">${icon(h.icon)}</span>
    <div class="meta">
      <h3>${h.name}</h3>
      <p>${h.desc}</p>
      <div class="pips" id="p${i}"></div>
    </div>
    <div class="spec"><b id="s${i}">+${h.tf||0} TFLOPS</b> · <span id="w${i}">${h.watts}W</span></div>
    <div class="owned" id="c${i}">0</div>
    <button class="buy" id="b${i}">buy — $${h.base}</button>`;
  grid.appendChild(row);
  row.querySelector('.buy').addEventListener('click',()=>buy(i));
});

// milestone pips
function renderPips(i){
  const wrap = document.getElementById('p'+i);
  if(!wrap) return;
  wrap.innerHTML = '';
  MILESTONES.forEach(m=>{
    const lit = counts[i] >= m;
    const pip = document.createElement('span');
    pip.className = 'pip' + (lit ? ' on' : '');
    pip.textContent = '×' + m;
    pip.title = `${m} owned: output doubled`;
    wrap.appendChild(pip);
  });
}

// ---------- buy-quantity toggle ----------
const qtyBtns = [...document.querySelectorAll('.qty button')];
const VALID_QTY = [1, 10, 'max'];
function setQty(q){
  if(!VALID_QTY.includes(q)) return; // guard: never let NaN or junk in
  buyQty = q;
  qtyBtns.forEach(b=>b.classList.toggle('active', b.dataset.qty===String(q)));
  render();
}
qtyBtns.forEach(b=>b.addEventListener('click',()=>setQty(b.dataset.qty==='max'?'max':parseInt(b.dataset.qty,10))));

// ---------- keyboard shortcuts 1–6 ----------
document.addEventListener('keydown', e=>{
  if(e.target.tagName === 'INPUT') return;
  const n = parseInt(e.key, 10);
  if(n >= 1 && n <= HW.length) buy(n-1);
});

// ---------- offline progress ----------
function offlineEarnings(){
  const elapsed = Math.min((Date.now() - lastSaved) / 1000, OFFLINE_CAP_S);
  if(elapsed < 5) return 0;
  return tflops() * elapsed * (brownout() ? BROWN_OUT_MULT : 1);
}
function showOfflineToast(amount){
  if(amount <= 0) return;
  const t = document.getElementById('offline-toast');
  if(!t) return;
  t.innerHTML = `<strong>while you were away</strong> your farm earned <strong>$${fmt(amount)}</strong>
                 <button class="toast-dismiss" id="toast-x" aria-label="dismiss">×</button>`;
  t.classList.add('show');
  t.querySelector('#toast-x').addEventListener('click',()=>t.classList.remove('show'));
  clearTimeout(showOfflineToast._t);
  showOfflineToast._t = setTimeout(()=>t.classList.remove('show'), 10000);
}

// ---------- render ----------
function render(){
  const tf = tflops();
  const ld = load();
  const cap = capacity();
  const bo = brownout();
  const rate = incomeRate();

  el.money.textContent='$'+fmt(money.val);
  el.income.textContent='$'+fmt(rate)+'/s';
  if(el.incomeSub) el.incomeSub.textContent = bo
    ? 'brownout — income halved'
    : (ld >= cap * 0.85 ? 'approaching capacity' : '');
  el.tflops.textContent=fmt(tf);
  el.power.textContent=fmt(ld);
  if(el.capacity) el.capacity.textContent='of '+fmt(cap)+'W';

  // brownout highlight on load metric
  el.power.closest('.metric').classList.toggle('warn', bo);
  document.body.classList.toggle('brownout', bo);

  // rack note: real installed state
  const rackNote=document.getElementById('rack-note');
  if(rackNote){
    const units=counts.reduce((a,b)=>a+b,0);
    rackNote.textContent = units===0 ? 'no hardware installed' : `${units} unit${units>1?'s':''} · ${fmt(tf)} TFLOPS · ${fmt(ld)}W`;
  }

  HW.forEach((h,i)=>{
    document.getElementById('c'+i).textContent=counts[i];
    // per-unit spec (current output, or capacity/global for specials)
    const specEl = document.getElementById('s'+i);
    if(h.kind === 'psu') specEl.textContent = '+' + PSU_CAPACITY + 'W capacity';
    else if(h.kind === 'ram') specEl.textContent = '+' + (RAM_BONUS*100) + '% global';
    else if(h.kind === 'switch') specEl.textContent = '+' + (SWITCH_BONUS*100) + '% per CPU/GPU';
    else specEl.textContent = '+' + unitOutput(i).toFixed(1) + ' TFLOPS';
    document.getElementById('w'+i).textContent = h.watts ? h.watts+'W' : '0W';

    const b=document.getElementById('b'+i);
    const qty = qtyFor(i);
    b.textContent = qty>0 ? `buy ${qty==='max'?qty:'×'+qty} — $${costN(i, qty>0?qty:1)}` : 'buy — $'+cost(i);
    b.disabled = qty <= 0;
    renderPips(i);
  });
  // buy-qty buttons reflect state
  qtyBtns.forEach(b=>b.classList.toggle('active', b.dataset.qty===String(buyQty)));
}

// ---------- loop ----------
setInterval(()=>{ money.val += incomeRate()/10; render(); }, 100);
setInterval(save, 10000);
window.addEventListener('beforeunload', save);

loadSave();
render();
// offline progress after initial render
const away = offlineEarnings();
if(away > 0){ money.val += away; showOfflineToast(away); render(); save(); }

// reset
document.getElementById('reset').addEventListener('click', ()=>{
  if(!confirm('reset your farm? all progress will be lost.')) return;
  localStorage.removeItem(SAVE_KEY);
  money.val = SEED_MONEY;
  counts.fill(0);
  buyQty = 1;
  render();
  save();
});
