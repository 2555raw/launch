'use strict';
/* Parody characters. Every line here is invented; none is a real quote. */
const LEADERS = [
  { id: 'trump', name: 'Trump', lat: 22.6, lon: 61.5, skin: '#f2a65a', suit: '#1c2f6b', tie: '#e3121b', color: '#1d4ed8', role: 'Server owner (self-declared)',
    lines: ['This is the best block map. Nobody builds blocks like me.', 'I put my name on the map. Then I put it on the other map.', 'Who changed my hair to a 2x4 brick? Actually, keep it.', 'I asked for admin. They said I already took it.'] },
  { id: 'bibi', name: 'Netanyahu', lat: 29.6, lon: 33.2, skin: '#f0c39a', suit: '#2b2f3a', tie: '#3b82f6', color: '#0e7490', role: 'Has a chart for that',
    lines: ['I brought a diagram. It is a cube. I drew a red line on it.', 'One more slide. Then one more. Then the next 40.', 'My coalition is six blocks tall and one of them is wobbling.', 'Who put the exit button next to the election button?'] },
  { id: 'mojtaba', name: 'Mojtaba Khamenei', lat: 29.9, lon: 56.5, skin: '#e3b48a', suit: '#4a3b2f', tie: null, color: '#15803d', role: 'New to the role, hates the lobby',
    lines: ['I have had this job for months and still no tutorial.', 'Who approved this speech bubble? Nobody approved it.', 'The Wi-Fi is off. I know who turned it off. It was us.', 'I inherited the server. Nobody mentioned the bugs.'] }
];
/* Draws a block figure centred on x, feet at y. s is the size of one block. */
function drawLeader(c, l, x, y, s, bob = 0) {
  const r = (col, a, b, w, h) => { c.fillStyle = col; c.fillRect(x + a * s, y + (b + (b < -4 ? bob : 0)) * s, w * s, h * s); };
  r('rgba(0,0,0,.3)', -5, -0.4, 10, 1);
  r('#15171f', -3, -4, 2.8, 4); r('#1e212b', 0.2, -4, 2.8, 4);
  r(l.suit, -3.2, -10, 6.4, 6.2); r('rgba(0,0,0,.25)', 2, -10, 1.2, 6.2);
  r(l.suit, -5.4, -10, 2, 5); r(l.suit, 3.4, -10, 2, 5); r(l.skin, -5.4, -5, 2, 1.2); r(l.skin, 3.4, -5, 2, 1.2);
  if (l.tie) { r('#fff', -1.2, -10, 2.4, 2); r(l.tie, -0.5, -10, 1, l.id === 'trump' ? 6.2 : 4.2); } else { r('#eee6d8', -0.9, -10, 1.8, 6.2); }
  r(l.skin, -3, -16, 6, 6); r('rgba(0,0,0,.12)', 2, -16, 1, 6);
  r('#14161f', -1.7, -13.8, 0.9, 1.1); r('#14161f', 0.8, -13.8, 0.9, 1.1);
  if (l.id === 'trump') {
    r('#ffcf4a', -3.5, -17.8, 7, 2.3); r('#ffe08a', -3.5, -17.8, 7, 0.7); r('#ffcf4a', -4.3, -16.8, 2.4, 1.7); r('#ffcf4a', 2.8, -16, 0.9, 2.2);
    r('#d98a2b', -2, -14.7, 1.5, 0.5); r('#d98a2b', 0.5, -14.7, 1.5, 0.5); r('#8c3b22', -0.9, -11.6, 1.8, 0.9);
  } else if (l.id === 'bibi') {
    r('#cfd4dc', -3.3, -17.2, 6.6, 1.6); r('#eef1f5', -1.5, -17.6, 4.8, 0.8); r('#b4bac4', -3.4, -16, 0.9, 2.6); r('#b4bac4', 2.5, -16, 0.9, 2.6);
    r('#8d939d', -2, -14.8, 1.5, 0.5); r('#8d939d', 0.5, -14.8, 1.5, 0.5); r('#8c4a3a', -1.3, -11.6, 2.6, 0.5);
  } else {
    r('#15171d', -3.6, -18.4, 7.2, 3); r('#2b2f3a', -3.6, -17.4, 7.2, 0.5); r('#15171d', -2.8, -19, 5.6, 0.8);
    r('#4b4a4a', -3, -12.4, 6, 2.6); r('#6b6967', -1.4, -10.2, 2.8, 1); r('#8c4a3a', -0.9, -11.7, 1.8, 0.5);
    for (const a of [-2.1, 0.4]) { r('#14161f', a, -14.1, 1.8, 0.3); r('#14161f', a, -12.7, 1.8, 0.3); }
    r('#14161f', -0.4, -13.7, 0.8, 0.3);
  }
}
function leaderLine(l) { l.i = ((l.i ?? -1) + 1) % l.lines.length; return l.lines[l.i]; }
document.getElementById('memeGrid').append(...LEADERS.map(l => {
  const card = document.createElement('article'); card.className = 'meme';
  const c = document.createElement('canvas'); c.width = 320; c.height = 340; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Block cartoon of ${l.name}`);
  const x = c.getContext('2d'); drawLeader(x, l, 160, 328, 16);
  const mk = (t, cls, s) => { const n = document.createElement(t); n.className = cls; n.textContent = s; return n; };
  const q = mk('p', 'meme-q', leaderLine(l)), b = mk('button', 'meme-b', 'Make them say something else'); q.setAttribute('aria-live', 'polite');
  b.style.background = l.color; b.onclick = () => { q.textContent = leaderLine(l); c.classList.remove('hop'); void c.offsetWidth; c.classList.add('hop'); };
  card.append(mk('span', 'parody', 'PARODY'), q, c, mk('h3', '', l.name), mk('small', '', l.role), b); return card;
}));
