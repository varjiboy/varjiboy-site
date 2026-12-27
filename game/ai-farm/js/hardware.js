/* AI Farm — catalog: icons, hardware, economy constants */

// Stroke-based 24x24 icon paths (white stroke on colored tile)
const ICONS = {
  cpu:   '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>',
  ram:   '<path d="M6 19v-3"/><path d="M10 19v-3"/><path d="M14 19v-3"/><path d="M18 19v-3"/><path d="M8 11V9"/><path d="M16 11V9"/><path d="M12 11V9"/><path d="M2 15h20"/><path d="M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z"/>',
  disk:  '<line x1="22" x2="2" y1="12" y2="12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" x2="6.01" y1="16" y2="16"/><line x1="10" x2="10.01" y1="16" y2="16"/>',
  net:   '<rect x="16" y="16" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="9" y="2" width="6" height="6" rx="1"/><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3"/><path d="M12 12V8"/>',
  psu:   '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  gpu:   '<rect x="3" y="8" width="18" height="8" rx="1.5"/><circle cx="9" cy="12" r="2.2"/><circle cx="15" cy="12" r="2.2"/><path d="M7 8V5.5"/><path d="M17 8V5.5"/><path d="M3 12H1"/>',
  bolt:  '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  fan:   '<circle cx="12" cy="12" r="2"/><path d="M12 10V2"/><path d="M14.6 13.7 21 18"/><path d="M9.4 13.7 3 18"/><path d="M13.7 9.4 18 3"/><path d="M10.3 9.4 6 3"/>',
  palette:'<circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2a10 10 0 0 0 0 20 2 2 0 0 0 2-2 2 2 0 0 1 2-2h2.5a2.5 2.5 0 0 0 2.5-2.5A10.5 10.5 0 0 0 12 2z"/>',
  shield: '<path d="M12 2 4 5v6c0 5 3.4 8.7 8 11 4.6-2.3 8-6 8-11V5l-8-3z"/><path d="m9 12 2 2 4-4"/>',
  cart:   '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h2l2.4 12.2a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.6L21 7H6"/>',
  trophy: '<path d="M6 4h12v4a6 6 0 0 1-12 0V4z"/><path d="M6 6H3v1a3 3 0 0 0 3 3"/><path d="M18 6h3v1a3 3 0 0 1-3 3"/><path d="M12 14v3"/><path d="M8 21h8"/><path d="M10 17h4"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.5-.5-.5-2.5 2.6-2.6z"/>',
};

function icon(name){
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
}

// hardware catalog.
// kind: 'compute' = flat TFLOPS each | 'ram' = +5% global each
//       | 'switch' = +3% global per CPU+GPU owned | 'psu' = +600W capacity
const HW = [
  {name:'CPU Node',       icon:'cpu',  kind:'compute', tf:1,  watts:120, base:15,  desc:'a single compute node for the rack'},
  {name:'RAM Stick',      icon:'ram',  kind:'ram',     tf:0,  watts:15,  base:25,  desc:'+5% global compute per stick'},
  {name:'Storage Array',  icon:'disk', kind:'compute', tf:5,  watts:80,  base:60,  desc:'big NVMe for weights and datasets'},
  {name:'Network Switch', icon:'net',  kind:'switch',  tf:0,  watts:35,  base:120, desc:'+3% compute per CPU/GPU owned'},
  {name:'Power Unit',     icon:'psu',  kind:'psu',     tf:0,  watts:0,   base:150, desc:'+600W capacity, adds no load'},
  {name:'GPU (4090)',     icon:'gpu',  kind:'compute', tf:30, watts:450, base:300, desc:'the real workhorse — tensor cores go brrr'},
];

const GROWTH = 1.15;          // cost multiplier per purchase
const SEED_MONEY = 20;        // starting cash so you can buy your first CPU

const BASE_CAPACITY = 600;    // W, before Power Units
const PSU_CAPACITY = 600;     // W per Power Unit
const RAM_BONUS = 0.05;       // +5% global compute per RAM stick
const SWITCH_BONUS = 0.03;    // +3% global per CPU+GPU owned, per switch
const BROWN_OUT_MULT = 0.5;   // income multiplier during brownout
const MILESTONES = [10, 25, 50]; // unit counts that double that unit's output
const OFFLINE_CAP_S = 4 * 3600;  // offline earnings capped at 4 hours

// achievements: check(state) returns true when unlocked
const ACHIEVEMENTS = [
  {id:'first-cpu',  name:'First compute',   desc:'own your first CPU node',        check:s=>s.counts[0] >= 1},
  {id:'cpu-10',     name:'Double digits',   desc:'own 10 CPU nodes',               check:s=>s.counts[0] >= 10},
  {id:'gpu-1',      name:'Workhorse',       desc:'own a GPU (4090)',               check:s=>s.counts[5] >= 1},
  {id:'ram-5',      name:'Memory is fast',  desc:'own 5 RAM sticks',               check:s=>s.counts[1] >= 5},
  {id:'psu-1',      name:'Stable power',    desc:'own a Power Unit',               check:s=>s.counts[4] >= 1},
  {id:'tflops-100', name:'100 TFLOPS',      desc:'reach 100 TFLOPS compute',       check:s=>s.tflops >= 100},
  {id:'tflops-1k',  name:'Terascale',       desc:'reach 1,000 TFLOPS compute',     check:s=>s.tflops >= 1000},
  {id:'money-10k',  name:'Ten grand',       desc:'hold $10,000',                   check:s=>s.money >= 10000},
  {id:'money-1m',   name:'Millionaire',     desc:'hold $1,000,000',                check:s=>s.money >= 1e6},
  {id:'brownout',   name:'Brownout',        desc:'survive a brownout',             check:s=>s.sawBrownout === true},
  {id:'units-25',   name:'Racked',          desc:'own 25 total units',             check:s=>s.totalUnits >= 25},
  {id:'units-100',  name:'Data center',     desc:'own 100 total units',            check:s=>s.totalUnits >= 100},
];

// ---------- market: purchasable theme packs & mechanic upgrades ----------
// theme packs: id matches a swatch/theme key; once bought the theme is usable in the switcher.
const THEME_PACKS = [
  {theme:'ocean',  name:'Ocean pack', price:10000, desc:'unlocks the ocean theme'},
  {theme:'sunset', name:'Sunset pack',price:25000, desc:'unlocks the sunset theme'},
  {theme:'forest', name:'Forest pack',price:60000, desc:'unlocks the forest theme'},
  {theme:'violet', name:'Violet pack',price:150000,desc:'unlocks the violet theme'},
  {theme:'sand',   name:'Sand pack',   price:400000,desc:'unlocks the sand theme'},
];
// the four original themes are always unlocked
const STARTER_THEMES = ['light','dark','cherry','lime'];

// mechanic upgrades: one-time purchases that change the economy.
// apply(state) returns a plain object of deltas; effect text is human-facing.
const UPGRADES = [
  {id:'ram-double', icon:'ram',  name:'Memory bus',   price:5000,   desc:'RAM sticks give +10% instead of +5%',
    effect:'RAM bonus 5% → 10%', apply:()=>({ramBonus:0.10})},
  {id:'switch-boost', icon:'net', name:'Backbone',    price:15000,  desc:'Network switches give +6% per CPU/GPU instead of +3%',
    effect:'switch bonus 3% → 6%', apply:()=>({switchBonus:0.06})},
  {id:'psu-x2', icon:'psu',  name:'Dense power',     price:40000,  desc:'Power Units supply 1200W instead of 600W',
    effect:'PSU capacity 600W → 1200W', apply:()=>({psuCapacity:1200})},
  {id:'overclock', icon:'cpu', name:'Overclock',     price:100000, desc:'all compute +25%',
    effect:'global compute +25%', apply:()=>({computeMult:1.25})},
  {id:'brownout-shield', icon:'shield', name:'UPS backup', price:250000, desc:'brownouts no longer halve income',
    effect:'brownout penalty removed', apply:()=>({brownoutMult:1})},
  {id:'milestone-100', icon:'trophy', name:'Deep racks', price:500000, desc:'add a ×100 milestone to every row',
    effect:'adds ×100 milestone pips', apply:()=>({extraMilestone:100})},
];
