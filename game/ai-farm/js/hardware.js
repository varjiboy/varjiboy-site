/* AI Farm — catalog: icons, hardware, economy constants */

// Stroke-based 24x24 icon paths (white stroke on colored tile)
const ICONS = {
  cpu:   '<rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M15 2v2"/><path d="M15 20v2"/><path d="M2 15h2"/><path d="M2 9h2"/><path d="M20 15h2"/><path d="M20 9h2"/><path d="M9 2v2"/><path d="M9 20v2"/>',
  ram:   '<path d="M6 19v-3"/><path d="M10 19v-3"/><path d="M14 19v-3"/><path d="M18 19v-3"/><path d="M8 11V9"/><path d="M16 11V9"/><path d="M12 11V9"/><path d="M2 15h20"/><path d="M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z"/>',
  disk:  '<line x1="22" x2="2" y1="12" y2="12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" x2="6.01" y1="16" y2="16"/><line x1="10" x2="10.01" y1="16" y2="16"/>',
  net:   '<rect x="16" y="16" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="9" y="2" width="6" height="6" rx="1"/><path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3"/><path d="M12 12V8"/>',
  psu:   '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  gpu:   '<rect x="3" y="8" width="18" height="8" rx="1.5"/><circle cx="9" cy="12" r="2.2"/><circle cx="15" cy="12" r="2.2"/><path d="M7 8V5.5"/><path d="M17 8V5.5"/><path d="M3 12H1"/>',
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
