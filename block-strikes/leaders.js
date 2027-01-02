'use strict';
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
/* Parody characters. Every line here is invented; none is a real quote. */
const LEADERS = [
  { id: 'trump', name: 'Trump', lat: 20.6, lon: 62.5, skin: '#f2a65a', suit: '#1c2f6b', tie: '#e3121b', color: '#1d4ed8', role: 'Server owner (self-declared)',
    lines: ['This is the best block map. Nobody builds blocks like me.', 'I put my name on the map. Then I put it on the other map.', 'Who changed my hair to a 2x4 brick? Actually, keep it.', 'I asked for admin. They said I already took it.'] },
  { id: 'bibi', name: 'Netanyahu', lat: 29.6, lon: 33.2, skin: '#f0c39a', suit: '#2b2f3a', tie: '#3b82f6', color: '#0e7490', role: 'Has a chart for that',
    lines: ['I brought a diagram. It is a cube. I drew a red line on it.', 'One more slide. Then one more. Then the next 40.', 'My coalition is six blocks tall and one of them is wobbling.', 'Who put the exit button next to the election button?'] },
  { id: 'mojtaba', name: 'Mojtaba Khamenei', lat: 27.6, lon: 56.2, skin: '#e3b48a', suit: '#4a3b2f', tie: null, color: '#15803d', role: 'New to the role, hates the lobby',
    lines: ['I have had this job for months and still no tutorial.', 'Who approved this speech bubble? Nobody approved it.', 'The Wi-Fi is off. I know who turned it off. It was us.', 'I inherited the server. Nobody mentioned the bugs.'] }
];
function leaderLine(l) { l.i = ((l.i ?? -1) + 1) % l.lines.length; return l.lines[l.i]; }
