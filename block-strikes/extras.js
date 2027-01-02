/* Military aircraft list and the live picture. */
import { flyTo, setPlanes } from './globe.js';
const TYPES = { A332: 'Airbus A330 tanker or transport', E3TF: 'E-3 Sentry radar plane', E3CF: 'E-3 Sentry radar plane', E6: 'E-6 Mercury command plane', B762: 'Boeing 767', B763: 'Boeing 767', K35R: 'KC-135 tanker', K35E: 'KC-135 tanker', KC2: 'KC-2 tanker', C17: 'C-17 cargo plane', C5M: 'C-5 Galaxy cargo plane', C130: 'C-130 Hercules', C30J: 'C-130J Hercules', A400: 'A400M cargo plane', CN35: 'CN-235 transport', C295: 'C-295 transport', P8: 'P-8 Poseidon patrol plane', P3: 'P-3 Orion patrol plane', R135: 'RC-135 spy plane', RC135: 'RC-135 spy plane', Q4: 'RQ-4 Global Hawk drone', Q9: 'MQ-9 Reaper drone', U2: 'U-2 spy plane', B52: 'B-52 bomber', B1: 'B-1 bomber', B2: 'B-2 bomber', F16: 'F-16 fighter', F15: 'F-15 fighter', F18: 'F/A-18 fighter', F35: 'F-35 fighter', EUFI: 'Eurofighter Typhoon', RFAL: 'Rafale fighter', H60: 'Black Hawk helicopter', H47: 'Chinook helicopter', H64: 'Apache helicopter', V22: 'V-22 Osprey', EC45: 'H145 helicopter', S92: 'S-92 helicopter', GLF5: 'Gulfstream V', GLEX: 'Bombardier Global', CRJ2: 'CRJ200 jet', DA40: 'Diamond DA40' };
export const planeType = p => TYPES[p.type] || p.type || 'Unknown type';
export const planeFacts = p => [p.alt === null ? '' : p.alt.toLocaleString('en-US') + ' ft', Math.round(p.kn * 1.852) + ' km/h', p.reg].filter(Boolean).join(' · ');
// Within 900 km of the middle of a country at war.
const WARS = [[32.5, 53.5], [31.5, 35], [48.8, 33], [15.5, 46], [15, 30], [22.3, -79.5]], ZONE = p => WARS.some(([a, b]) => Math.hypot(p.lat - a, (p.lon - b) * Math.cos(a * Math.PI / 180)) * 111.2 < 900);
let at = 0;
async function pull() {
  try {
    const r = await fetch('api/planes', { signal: AbortSignal.timeout(20000) }); if (!r.ok || !/json/.test(r.headers.get('content-type'))) throw 0; const j = await r.json(); at = j.at; setPlanes(j.planes);
    const mil = j.planes.filter(p => p.mil).sort((a, b) => ZONE(b) - ZONE(a) || (b.alt || 0) - (a.alt || 0)), near = mil.filter(ZONE).length;
    $('planeSum').textContent = `${mil.length} military aircraft are showing their position right now, ${near} of them near a war zone. The map also shows ${j.planes.length - mil.length} other flights around the war zones.`;
    $('planeList').replaceChildren(...mil.map(p => { const li = el('li'), b = el('button', 'row plane'), i = el('img'), m = el('span', 'mid'); i.src = 'icons/plane.svg'; i.alt = ''; m.append(el('b', '', p.call || 'No callsign'), el('small', '', planeType(p)), el('small', '', planeFacts(p))); b.append(i, m); if (ZONE(p)) b.append(el('mark', '', 'Near a war')); b.onclick = () => flyTo(p.lat, p.lon, 5); li.append(b); return li; }));
  } catch { if (!at || Date.now() - at > 3 * 60e3) { setPlanes([]); $('planeSum').textContent = 'Aircraft positions are not available right now.'; $('planeList').replaceChildren(); } }
}
let now = '', list = [];
function play(v, user) {
  now = v.id; { const a = el('a', '', v.source + ' on YouTube'); a.href = 'https://www.youtube.com/watch?v=' + v.id; a.target = '_blank'; a.rel = 'noopener'; $('tvWho').replaceChildren(a); } $('tvTitle').textContent = v.title; const f = el('iframe'); f.src = `https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&mute=1&playsinline=1&rel=0`; f.title = `${v.source}: ${v.title}`; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin'; $('tvBox').replaceChildren(f); buttons(); if (user) store(v);
}
const store = v => { picked = v.source; }; let picked = '';
function buttons() { $('tvPick').replaceChildren(...list.map((v, i) => { const same = list.filter(x => x.source === v.source), b = el('button', '', same.length > 1 ? `${v.source} ${same.indexOf(v) + 1}` : v.source); b.title = v.title; b.setAttribute('aria-pressed', v.id === now); b.onclick = () => play(v, true); return b; })); }
async function tv() {
  try { const r = await fetch('api/tv', { signal: AbortSignal.timeout(20000) }); if (!r.ok || !/json/.test(r.headers.get('content-type'))) throw 0; list = (await r.json()).live; } catch { if (!list.length) $('tvTitle').textContent = 'No live video right now.'; return; }
  // Change the picture only when the stream being watched has ended.
  const shown = $('tv').offsetParent !== null; if (list.length && shown && !list.some(v => v.id === now)) play(list.find(v => v.source === picked) || list[0]); else buttons(); if (!list.length) { now = ''; $('tvBox').replaceChildren(); $('tvTitle').textContent = 'No live video right now.'; }
}
export function startExtras() {
  const wide = matchMedia('(min-width:1320px)'), place = () => { wide.matches ? document.querySelector('.mkt').prepend($('tv')) : $('p-tv').append($('tv')); now = ''; $('tvBox').replaceChildren(); tv(); }; place(); wide.addEventListener('change', place);
  addEventListener('tvopen', tv); addEventListener('tvclose', () => { if (!wide.matches) { now = ''; $('tvBox').replaceChildren(); } });   // No sound or data from a hidden player.
  pull(); setInterval(() => { if (!document.hidden) pull(); }, 20e3); setInterval(() => { if (!document.hidden) tv(); }, 120e3);
}
