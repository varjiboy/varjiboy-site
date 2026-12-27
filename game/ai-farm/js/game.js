/* AI Farm — game logic */

// ---------- theme switcher ----------
const switcher = document.getElementById('switcher');
const swBtn = document.getElementById('switcher-btn');
const curSwatch = document.getElementById('cur-swatch');
const curLabel = document.getElementById('cur-label');
const menuBtns = [...document.querySelectorAll('.menu button')];
const themeMap = { light:['sw-light','light'], dark:['sw-dark','dark'], lime:['sw-lime','lime'], cherry:['sw-cherry','cherry'],
                   ocean:['sw-ocean','ocean'], sunset:['sw-sunset','sunset'], forest:['sw-forest','forest'],
                   violet:['sw-violet','violet'], sand:['sw-sand','sand'] };
// owned theme packs (persisted); the four original themes are always unlocked
let ownedThemes = new Set(STARTER_THEMES);
function themeUnlocked(t){ return ownedThemes.has(t); }
function applyTheme(t){
  document.documentElement.setAttribute('data-theme', t); // keep :root in sync (pre-paint)
  document.body.dataset.theme = t;
  const [cls,label] = themeMap[t];
  curSwatch.className='swatch '+cls; curLabel.textContent=label;
  menuBtns.forEach(b=>b.classList.toggle('active', b.dataset.theme===t));
}
// hide theme options the player hasn't bought yet
function syncThemeMenu(){
  menuBtns.forEach(b=>{ b.hidden = !themeUnlocked(b.dataset.theme); });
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

// ---------- market state: purchased upgrades + owned themes ----------
let ownedUpgrades = new Set();
// live economy modifiers (start at base values; upgrades override via apply())
let mods = { ramBonus: RAM_BONUS, switchBonus: SWITCH_BONUS, psuCapacity: PSU_CAPACITY,
             computeMult: 1, brownoutMult: BROWN_OUT_MULT, extraMilestone: null };
function applyUpgrades(){
  ownedUpgrades.forEach(id=>{
    const u = UPGRADES.find(x=>x.id===id);
    if(u) Object.assign(mods, u.apply());
  });
}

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
    if(Array.isArray(s.achievements)) achUnlocked = new Set(s.achievements.filter(id=>ACHIEVEMENTS.some(a=>a.id===id)));
    sawBrownout = s.sawBrownout === true;
    if(Array.isArray(s.ownedThemes)) ownedThemes = new Set([...STARTER_THEMES, ...s.ownedThemes]);
    if(Array.isArray(s.upgrades)) ownedUpgrades = new Set(s.upgrades.filter(id=>UPGRADES.some(u=>u.id===id)));
    applyUpgrades();
  }catch(e){ console.warn('bad save', e); }
}
function save(){
  localStorage.setItem(SAVE_KEY, JSON.stringify({
    money: money.val, counts, theme: document.body.dataset.theme,
    buyQty, lastSaved: Date.now(),
    achievements: [...achUnlocked], sawBrownout,
    ownedThemes: [...ownedThemes], upgrades: [...ownedUpgrades],
  }));
  flashSave();
}

let saveTimer = null;
function pushNotif(title, body, dur){
  const stack = document.getElementById('notif-stack');
  if(!stack) return;

  // FLIP: capture positions of existing notifications before inserting
  const existing = [...stack.querySelectorAll('.notif')];
  const before = existing.map(el=>el.getBoundingClientRect().top);

  const n = document.createElement('div');
  n.className = 'notif';
  n.innerHTML = `<span class="n-title"></span><span class="n-body"></span>`;
  n.querySelector('.n-title').textContent = title;
  n.querySelector('.n-body').textContent = body || '';
  stack.appendChild(n);

  // after layout, slide existing ones up to their new spots
  const settle = ()=>{
    n.classList.add('show');
    existing.forEach((el, k)=>{
      const after = el.getBoundingClientRect().top;
      const delta = before[k] - after;
      if(delta !== 0){
        el.style.transition = 'none';
        el.style.transform = `translateY(${delta}px)`;
        requestAnimationFrame(()=>{
          el.style.transition = 'transform .35s cubic-bezier(.22,1,.36,1)';
          el.style.transform = '';
        });
      }
    });
  };
  // force a reflow so the entrance transition has a starting point, then show
  void n.offsetWidth;
  // defer one tick so the browser paints the idle state before transitioning
  setTimeout(settle, 10);
  requestAnimationFrame(settle); // also try on the next frame (rAF may be throttled)

  const life = dur ?? 2600;
  setTimeout(()=>{
    n.classList.add('leaving');   // fade/drift out (keep .show so it animates)
    setTimeout(()=>n.remove(), 320);
  }, life);
}
// save = push notification (replaces the old inline "saved ✓" flash)
function flashSave(){
  const n = document.getElementById('save-note');
  if(n){ n.textContent = ''; }
  pushNotif('saved', 'farm progress saved', 1800);
}

const grid = document.getElementById('grid');
const el = { money:document.getElementById('money'), income:document.getElementById('income'),
             tflops:document.getElementById('tflops'), power:document.getElementById('power'),
             capacity:document.getElementById('capacity'), incomeSub:document.getElementById('income-sub'),
             units:document.getElementById('units'), eff:document.getElementById('eff'),
             headroom:document.getElementById('headroom') };

// ---------- economy ----------
// per-unit TFLOPS for one unit of kind i, accounting for synergies + milestones
function unitOutput(i){
  const h = HW[i];
  if(h.kind !== 'compute') return 0;
  const cpuGpu = counts[0] + counts[5];              // CPU nodes + GPUs
  const switches = counts[3];
  const ram = counts[1];
  let out = h.tf;
  out *= 1 + ram * mods.ramBonus;                        // RAM: +5% (or upgraded) global each
  out *= 1 + switches * mods.switchBonus * cpuGpu;       // switch: +3% (or upgraded) per CPU/GPU per switch
  out *= mods.computeMult;                               // overclock: global compute multiplier
  // milestone doubling per row
  MILESTONES.forEach(m=>{ if(counts[i] >= m) out *= 2; });
  if(mods.extraMilestone && counts[i] >= mods.extraMilestone) out *= 2;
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
function capacity(){ return BASE_CAPACITY + counts[4] * mods.psuCapacity; }
function brownout(){ return load() > capacity(); }
function incomeRate(){ return tflops() * (brownout() ? mods.brownoutMult : 1); }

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
// write a metric value into its .val span so sibling unit labels survive
function setVal(el, v){
  if(!el) return;
  const span = el.querySelector('.val');
  if(span) span.textContent = v;
  else el.textContent = v;
}

function buy(i, n){
  const qty = n ?? qtyFor(i);
  if(!Number.isFinite(qty) || qty <= 0) return; // NaN guard
  const c = costN(i, qty);
  if(!Number.isFinite(c) || money.val < c) return;
  money.val -= c;
  counts[i] += qty;
  bumpCount(i);
  render();
}

// quick scale pop on the owned counter when a purchase lands
function bumpCount(i){
  const elC = document.getElementById('c'+i);
  if(!elC) return;
  elC.classList.remove('bump');
  void elC.offsetWidth;
  elC.classList.add('bump');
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
  const milestones = mods.extraMilestone ? [...MILESTONES, mods.extraMilestone] : MILESTONES;
  milestones.forEach(m=>{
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
  // set values inside the .val spans so the unit labels stay intact
  setVal(el.tflops, fmt(tf));
  setVal(el.power, fmt(ld));
  if(el.capacity) el.capacity.textContent='of '+fmt(cap)+'W';

  // extra metrics: units installed, efficiency (TFLOPS/W), headroom (W free)
  const units = counts.reduce((a,b)=>a+b,0);
  if(el.units) setVal(el.units, units);
  if(el.eff) setVal(el.eff, ld > 0 ? fmt(tf/ld) : '0');
  if(el.headroom){
    const hr = Math.max(0, cap - ld);
    setVal(el.headroom, fmt(hr));
    el.headroom.closest('.metric').classList.toggle('warn', bo);
  }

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
    if(h.kind === 'psu') specEl.textContent = '+' + mods.psuCapacity + 'W capacity';
    else if(h.kind === 'ram') specEl.textContent = '+' + (mods.ramBonus*100) + '% global';
    else if(h.kind === 'switch') specEl.textContent = '+' + (mods.switchBonus*100) + '% per CPU/GPU';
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

// ---------- achievements ----------
let achUnlocked = new Set();
let sawBrownout = false;

function achState(){
  return { counts, money: money.val, tflops: tflops(),
           totalUnits: counts.reduce((a,b)=>a+b,0), sawBrownout };
}
function checkAchievements(notify){
  let newly = [];
  ACHIEVEMENTS.forEach(a=>{
    if(achUnlocked.has(a.id)) return;
    if(a.check(achState())){
      achUnlocked.add(a.id);
      newly.push(a);
    }
  });
  if(notify !== false){
    newly.forEach(a=>pushNotif('achievement unlocked', a.name + ' — ' + a.desc, 3500));
  }
  return newly;
}

// build achievement grid
const achGrid = document.getElementById('ach-grid');
ACHIEVEMENTS.forEach(a=>{
  const elA = document.createElement('div');
  elA.className = 'ach';
  elA.id = 'ach-'+a.id;
  elA.innerHTML = `
    <span class="ach-ico" aria-hidden="true">${icon(a.id==='brownout'?'bolt':'gpu')}</span>
    <div class="ach-txt"><h4>${a.name}</h4><p>${a.desc}</p></div>
    <span class="ach-check">✓</span>`;
  achGrid.appendChild(elA);
});
function renderAchievements(){
  const unlocked = achUnlocked.size;
  const total = ACHIEVEMENTS.length;
  const noteEl = document.getElementById('ach-note');
  const totalEl = document.getElementById('ach-total');
  if(totalEl) totalEl.textContent = total;         // span holds the total
  if(noteEl){
    // rebuild the note while KEEPING the ach-total span so it survives re-renders
    noteEl.innerHTML = unlocked + ' / <span id="ach-total">' + total + '</span> unlocked';
  }
  ACHIEVEMENTS.forEach(a=>{
    const elA = document.getElementById('ach-'+a.id);
    if(elA) elA.classList.toggle('unlocked', achUnlocked.has(a.id));
  });
}

// ---------- market ----------
// builds the market section (theme packs + upgrades) and wires purchases
function buildMarket(){
  const market = document.getElementById('market-body');
  if(!market) return;
  market.innerHTML = '';

  // --- theme packs ---
  const themeWrap = document.createElement('div');
  themeWrap.className = 'market-group';
  themeWrap.innerHTML = `<div class="market-head"><h3>Themes</h3><p>buy a color palette to unlock it in the switcher</p></div>`;
  const themeGrid = document.createElement('div');
  themeGrid.className = 'market-grid';
  THEME_PACKS.forEach(p=>{
    const [cls] = themeMap[p.theme];
    const card = document.createElement('div');
    card.className = 'mcard' + (ownedThemes.has(p.theme) ? ' owned' : '');
    card.id = 'mk-theme-' + p.theme;
    card.innerHTML = `
      <span class="mcard-ico" aria-hidden="true"><span class="swatch ${cls}"></span></span>
      <div class="mcard-txt"><h4>${p.name}</h4><p>${p.desc}</p></div>
      <button class="buy mcard-btn" data-theme="${p.theme}">$${fmt(p.price)}</button>`;
    themeGrid.appendChild(card);
  });
  themeWrap.appendChild(themeGrid);
  market.appendChild(themeWrap);

  // --- upgrades ---
  const upWrap = document.createElement('div');
  upWrap.className = 'market-group';
  upWrap.innerHTML = `<div class="market-head"><h3>Upgrades</h3><p>one-time purchases that change how the farm works</p></div>`;
  const upGrid = document.createElement('div');
  upGrid.className = 'market-grid';
  UPGRADES.forEach(u=>{
    const card = document.createElement('div');
    card.className = 'mcard' + (ownedUpgrades.has(u.id) ? ' owned' : '');
    card.id = 'mk-up-' + u.id;
    card.innerHTML = `
      <span class="mcard-ico" aria-hidden="true">${icon(u.icon)}</span>
      <div class="mcard-txt"><h4>${u.name}</h4><p>${u.desc}</p><p class="mcard-effect">${u.effect}</p></div>
      <button class="buy mcard-btn" data-up="${u.id}">$${fmt(u.price)}</button>`;
    upGrid.appendChild(card);
  });
  upWrap.appendChild(upGrid);
  market.appendChild(upWrap);

  // --- purchase handlers ---
  market.querySelectorAll('[data-theme]').forEach(btn=>{
    btn.addEventListener('click', ()=>buyThemePack(btn.dataset.theme));
  });
  market.querySelectorAll('[data-up]').forEach(btn=>{
    btn.addEventListener('click', ()=>buyUpgrade(btn.dataset.up));
  });
}

function buyThemePack(theme){
  const pack = THEME_PACKS.find(p=>p.theme===theme);
  if(!pack || ownedThemes.has(theme)) return;
  if(money.val < pack.price){ pushNotif('market', 'not enough money for the ' + pack.name, 2200); return; }
  money.val -= pack.price;
  ownedThemes.add(theme);
  syncThemeMenu();
  render(); renderMarket();
  save();
  pushNotif('theme unlocked', pack.name + ' — pick it from the switcher', 2800);
}

function buyUpgrade(id){
  const u = UPGRADES.find(x=>x.id===id);
  if(!u || ownedUpgrades.has(id)) return;
  if(money.val < u.price){ pushNotif('market', 'not enough money for ' + u.name, 2200); return; }
  money.val -= u.price;
  ownedUpgrades.add(id);
  mods = { ramBonus: RAM_BONUS, switchBonus: SWITCH_BONUS, psuCapacity: PSU_CAPACITY,
           computeMult: 1, brownoutMult: BROWN_OUT_MULT, extraMilestone: null };
  applyUpgrades();               // recompute all deltas from owned set
  render(); renderMarket();
  save();
  pushNotif('upgrade installed', u.name + ' — ' + u.effect, 3200);
}

// reflect owned state on market cards
function renderMarket(){
  document.querySelectorAll('.mcard').forEach(card=>{
    const themeBtn = card.querySelector('[data-theme]');
    const upBtn = card.querySelector('[data-up]');
    const owned = themeBtn ? ownedThemes.has(themeBtn.dataset.theme)
                           : (upBtn ? ownedUpgrades.has(upBtn.dataset.up) : false);
    card.classList.toggle('owned', owned);
    const btn = themeBtn || upBtn;
    if(btn){ btn.disabled = owned; btn.textContent = owned ? 'owned' : btn.textContent; }
  });
}

// the market button opens the market section (or closes it)
let marketOpen = false;
function toggleMarket(){
  const sec = document.getElementById('market');
  if(!sec) return;
  marketOpen = !marketOpen;
  sec.classList.toggle('open', marketOpen);
  document.getElementById('market-btn').classList.toggle('active', marketOpen);
  if(marketOpen){ sec.scrollIntoView({ behavior:'smooth', block:'start' }); renderMarket(); }
}
document.getElementById('market-btn').addEventListener('click', ()=>{
  toggleMarket();
  pushNotif('market', marketOpen ? 'the market is open — spend your money' : 'market closed', 1800);
});

// ---------- top nav ----------
const navLinks = [...document.querySelectorAll('.nav-link')];
const navTag = document.getElementById('nav-tag');
// sections to scroll to; market has no section yet (placeholder)
const navSections = { rack: document.querySelector('.readout'), achievements: document.querySelector('.ach-section') };
navLinks.forEach(link=>{
  link.addEventListener('click', e=>{
    e.preventDefault();
    const view = link.dataset.view;
    navLinks.forEach(l=>l.classList.toggle('active', l===link));
    if(view === 'market'){
      if(!marketOpen) toggleMarket();
      else document.getElementById('market')?.scrollIntoView({ behavior:'smooth', block:'start' });
    } else {
      const sec = navSections[view];
      if(sec) sec.scrollIntoView({ behavior:'smooth', block:'start' });
    }
  });
});
// default active = rack
navLinks[0].classList.add('active');

// ---------- debug ----------
const debugBtn = document.getElementById('debug-btn');
let debugOpen = false;
const DBG = { log: [] };
function dlog(msg){ DBG.log.push(msg); console.log('[debug]', msg); }
function renderDebug(){
  const pre = document.getElementById('debug-out');
  if(!pre) return;
  const tf = tflops();
  pre.textContent = [
    'money: ' + money.val.toFixed(2),
    'income/s: ' + incomeRate().toFixed(2),
    'tflops: ' + tf.toFixed(2),
    'load: ' + load().toFixed(0) + 'W / cap ' + capacity().toFixed(0) + 'W',
    'brownout: ' + brownout(),
    'counts: [' + counts.join(', ') + ']',
    'buyQty: ' + buyQty,
    'achievements: ' + achUnlocked.size + ' / ' + ACHIEVEMENTS.length,
    'lastSaved: ' + new Date(lastSaved).toLocaleTimeString(),
    '--- log ---',
    DBG.log.slice(-20).join('\n') || '(empty)',
  ].join('\n');
}
debugBtn.addEventListener('click', ()=>{
  if(!debugOpen){
    const panel = document.createElement('div');
    panel.className = 'debug-panel';
    panel.id = 'debug-panel';
    panel.innerHTML = `
      <div class="debug-head"><strong>debug</strong><button class="ghost debug-close" id="debug-close">close</button></div>
      <pre id="debug-out"></pre>
      <div class="debug-actions">
        <button class="ghost" id="dbg-money">+$1k</button>
        <button class="ghost" id="dbg-money2">+$1m</button>
        <button class="ghost" id="dbg-tf">+100 TFLOPS</button>
        <button class="ghost" id="dbg-cpu">+5 CPU</button>
        <button class="ghost" id="dbg-unlock">unlock all</button>
        <button class="ghost" id="dbg-notif">notify</button>
      </div>`;
    document.body.appendChild(panel);
    debugOpen = true;
    panel.querySelector('#debug-close').addEventListener('click', ()=>{
      panel.remove(); debugOpen = false; dlog('debug closed');
    });
    panel.querySelector('#dbg-money').addEventListener('click', ()=>{ money.val += 1000; dlog('+$1k'); render(); renderDebug(); });
    panel.querySelector('#dbg-money2').addEventListener('click', ()=>{ money.val += 1e6; dlog('+$1m'); render(); renderDebug(); });
    panel.querySelector('#dbg-tf').addEventListener('click', ()=>{ counts[5] += 3; dlog('+~100 TFLOPS'); render(); renderDebug(); });
    panel.querySelector('#dbg-cpu').addEventListener('click', ()=>{ counts[0] += 5; dlog('+5 CPU'); render(); renderDebug(); });
    panel.querySelector('#dbg-unlock').addEventListener('click', ()=>{
      money.val = 1e7; counts[0]=60; counts[1]=20; counts[2]=15; counts[3]=10; counts[4]=8; counts[5]=12;
      sawBrownout = true; dlog('unlock all');
      render(); checkAchievements(); renderAchievements(); renderDebug();
    });
    panel.querySelector('#dbg-notif').addEventListener('click', ()=>{
      dlog('test notification');
      pushNotif('test notification', 'this is a test — if you can read this, the push system works', 3000);
    });
    dlog('debug opened');
    renderDebug();
  }
});

// ---------- loop ----------
setInterval(()=>{
  money.val += incomeRate()/10;
  const bo = brownout();
  if(bo) sawBrownout = true;
  render();
  checkAchievements();
}, 100);
setInterval(save, 10000);
window.addEventListener('beforeunload', save);

loadSave();
syncThemeMenu();
buildMarket();
render();
renderAchievements();
checkAchievements(false);
// offline progress after initial render
const away = offlineEarnings();
if(away > 0){ money.val += away; showOfflineToast(away); render(); save(); }

// ---------- reset (via styled modal, not confirm()) ----------
const resetBtn = document.getElementById('reset');
const resetOverlay = document.getElementById('reset-overlay');
const resetCancel = document.getElementById('reset-cancel');
const resetConfirm = document.getElementById('reset-confirm');

function openResetModal(){
  resetOverlay.hidden = false;
  resetCancel.focus();
}
function closeResetModal(){
  resetOverlay.hidden = true;
}
function doReset(){
  localStorage.removeItem(SAVE_KEY);
  money.val = SEED_MONEY;
  counts.fill(0);
  buyQty = 1;
  achUnlocked = new Set();
  sawBrownout = false;
  ownedThemes = new Set(STARTER_THEMES);
  ownedUpgrades = new Set();
  mods = { ramBonus: RAM_BONUS, switchBonus: SWITCH_BONUS, psuCapacity: PSU_CAPACITY,
           computeMult: 1, brownoutMult: BROWN_OUT_MULT, extraMilestone: null };
  syncThemeMenu();
  render();
  renderAchievements();
  renderMarket();
  save();
  closeResetModal();
  pushNotif('farm reset', 'your farm has been wiped clean', 2500);
}
resetBtn.addEventListener('click', openResetModal);
resetCancel.addEventListener('click', closeResetModal);
resetConfirm.addEventListener('click', doReset);
resetOverlay.addEventListener('click', e=>{ if(e.target === resetOverlay) closeResetModal(); });
document.addEventListener('keydown', e=>{
  if(e.key === 'Escape' && !resetOverlay.hidden) closeResetModal();
});
