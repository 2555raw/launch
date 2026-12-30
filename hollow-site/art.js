/* Drawing: the hollow cube, its wireframe states, the pixel "working" canvas,
   the tiling pattern and the card art. Everything is generated, no images. */
(function () {
  const C = { red: '#F21414', redD: '#8E0808', redDD: '#5C0306', coral: '#FF5050', pink: '#FFD9D9', ink: '#140003', white: '#fff' };
  const R = 90, S = R * Math.sqrt(3) / 2; // hexagon radius, half width
  const V = { top: [0, -R], ur: [S, -R / 2], lr: [S, R / 2], bot: [0, R], ll: [-S, R / 2], ul: [-S, -R / 2], c: [0, 0] };
  const pts = (...ks) => ks.map(k => V[k].join(',')).join(' ');
  let uid = 0;

  // One face of the cube as a parallelogram from the centre along a and b, with a round hole.
  function face(id, a, b, fill, hole) {
    const m = `matrix(${V[a][0]} ${V[a][1]} ${V[b][0]} ${V[b][1]} 0 0)`;
    return `<mask id="${id}" maskUnits="userSpaceOnUse" x="-100" y="-100" width="200" height="200">
        <rect x="-100" y="-100" width="200" height="200" fill="#000"/>
        <g transform="${m}"><rect x="0" y="0" width="1" height="1" fill="#fff"/><circle cx=".5" cy=".5" r="${hole}" fill="#000"/></g>
      </mask>
      <g mask="url(#${id})"><g transform="${m}"><rect x="0" y="0" width="1" height="1" fill="${fill}"/></g></g>`;
  }

  // The hollow cube: inner back faces first, then the three visible faces with holes cut.
  function cube(opts = {}) {
    const k = ++uid;
    const col = Object.assign({ top: C.redD, left: C.red, right: C.coral, inTop: C.pink, inL: C.coral, inR: C.redD }, opts.colors || {});
    const hole = opts.hole || 0.4;
    return `<svg viewBox="-100 -100 200 200" xmlns="http://www.w3.org/2000/svg">
      <polygon points="${pts('top', 'ur', 'lr', 'c')}" fill="${col.inR}"/>
      <polygon points="${pts('lr', 'bot', 'll', 'c')}" fill="${col.inTop}"/>
      <polygon points="${pts('ll', 'ul', 'top', 'c')}" fill="${col.inL}"/>
      ${face('ft' + k, 'ul', 'ur', col.top, hole)}
      ${face('fl' + k, 'ul', 'bot', col.left, hole)}
      ${face('fr' + k, 'ur', 'bot', col.right, hole)}
    </svg>`;
  }

  const PETAL = 'M6 0 C10 -5 13 -13.5 24 -13.5 A13.5 13.5 0 0 1 24 13.5 C13 13.5 10 5 6 0 Z';

  // Wireframe hexagon with petals, in the states of the step path.
  function wire(state) {
    const stroke = state === 'ghost' ? 'rgba(255,80,80,.55)' : state === 'nodes' ? '#FFB3B3' : '#fff';
    const hex = '0,-48 41.57,-24 41.57,24 0,48 -41.57,24 -41.57,-24';
    let petals = '';
    for (let i = 0; i < 6; i++) petals += `<path d="${PETAL}" transform="rotate(${i * 60}) scale(1.35)" />`;
    let rings = '';
    for (let i = 0; i < 6; i++) rings += `<circle r="22" cx="0" cy="-22" transform="rotate(${i * 60 + 30})"/>`;
    let nodes = '';
    if (state === 'nodes') {
      hex.split(' ').forEach(p => { const [x, y] = p.split(','); nodes += `<circle cx="${x}" cy="${y}" r="3.4" fill="#FFB3B3" stroke="none"/>`; });
      nodes += `<circle cx="0" cy="0" r="3.4" fill="#FFB3B3" stroke="none"/>`;
    }
    const lines = `<line x1="0" y1="-48" x2="0" y2="48"/><line x1="-41.57" y1="-24" x2="41.57" y2="24"/><line x1="41.57" y1="-24" x2="-41.57" y2="24"/>`;
    return `<svg viewBox="-55 -55 110 110" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="${stroke}" stroke-width=".7">
      <polygon points="${hex}"/>${state === 'nodes' ? lines : ''}<g opacity="${state === 'ghost' ? .7 : 1}">${rings}</g><g>${petals}</g>${nodes}</g></svg>`;
  }

  function striped() {
    const k = ++uid;
    let bars = '';
    for (let x = -100; x < 100; x += 6) bars += `<rect x="${x}" y="-100" width="3.6" height="200" fill="#fff"/>`;
    return cube({}).replace('<polygon', `<defs><mask id="st${k}" maskUnits="userSpaceOnUse" x="-100" y="-100" width="200" height="200">${bars}</mask></defs><g mask="url(#st${k})"><polygon`).replace(/<\/svg>$/, '</g></svg>');
  }

  // Petal tiling for the red section.
  function tiles(svg) {
    const w = svg.clientWidth || 1200, h = svg.clientHeight || 560;
    const cell = 154, rowH = cell * Math.sqrt(3) / 2;
    let out = '<g fill="none" stroke="rgba(255,217,217,.42)" stroke-width="1">';
    for (let row = -1; row * rowH < h + cell; row++) {
      for (let col = -1; col * cell < w + cell; col++) {
        const x = col * cell + (row % 2 ? cell / 2 : 0), y = row * rowH;
        out += `<g transform="translate(${x} ${y})"><circle r="${cell / 2}"/>`;
        for (let i = 0; i < 6; i++) out += `<path d="${PETAL}" transform="rotate(${i * 60}) scale(2.6)"/>`;
        out += '</g>';
      }
    }
    for (let x = 0; x < w + cell; x += cell / 2) out += `<line x1="${x}" y1="0" x2="${x}" y2="${h}" stroke-opacity=".5"/>`;
    out += '</g>';
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = out;
  }

  // Pixel "working" canvas: draws the cube on a small grid, quantised to the
  // palette with moving noise. `fade` controls how much breaks up across x.
  const PAL = [[20, 0, 3], [92, 3, 6], [142, 8, 8], [242, 20, 20], [255, 80, 80], [255, 217, 217]];
  function nearest(r, g, b) {
    let best = 0, bd = 1e9;
    for (let i = 0; i < PAL.length; i++) { const p = PAL[i], d = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2; if (d < bd) { bd = d; best = i; } }
    return best;
  }
  function pixelCanvas(canvas, opts = {}) {
    const grid = opts.grid || 72, ctx = canvas.getContext('2d');
    const off = document.createElement('canvas'); off.width = off.height = grid;
    const octx = off.getContext('2d');
    const img = new Image();
    const svg = cube(opts.cube || {});
    img.onload = () => {
      octx.clearRect(0, 0, grid, grid);
      const pad = grid * (opts.pad ?? 0.06);
      octx.drawImage(img, pad, pad, grid - pad * 2, grid - pad * 2);
      const data = octx.getImageData(0, 0, grid, grid).data;
      const base = new Int8Array(grid * grid);
      for (let i = 0; i < grid * grid; i++) base[i] = data[i * 4 + 3] < 40 ? -1 : nearest(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
      let t = 0, last = 0, visible = true;
      const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; });
      io.observe(canvas);
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      function frame(now) {
        requestAnimationFrame(frame);
        if (!visible || (window.__scrolling || window.__still) || now - last < (opts.speed || 110)) return;
        last = now; t++;
        const W = canvas.width, cs = W / grid;
        ctx.clearRect(0, 0, W, W);
        if (opts.bg) { ctx.fillStyle = opts.bg; ctx.fillRect(0, 0, W, W); }
        for (let y = 0; y < grid; y++) for (let x = 0; x < grid; x++) {
          let idx = base[y * grid + x];
          const fx = opts.dir === 'rtl' ? 1 - x / grid : x / grid;
          const breakup = Math.min(1, Math.max(0, (fx - (opts.from ?? 0.25)) * (opts.gain ?? 1.6)));
          const n = Math.random();
          if (idx === -1) {
            if (n < breakup * 0.22) idx = n < breakup * 0.07 ? 3 : 1; else continue;
          } else if (n < breakup * 0.55) {
            idx = Math.max(0, idx - 1 - (n < breakup * 0.25 ? 2 : 0));
          } else if (n > 1 - breakup * 0.08) idx = 5;
          if (idx === 0 && !opts.bg) continue;
          const p = PAL[idx];
          ctx.fillStyle = `rgb(${p[0]},${p[1]},${p[2]})`;
          const gap = breakup > 0.15 ? cs * 0.18 : 0;
          ctx.fillRect(x * cs + gap / 2, y * cs + gap / 2, cs - gap + 0.5, cs - gap + 0.5);
        }
        if (reduce && t > 1) last = Infinity;
      }
      requestAnimationFrame(frame);
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  // Card art: one of a few cube compositions picked by seed.
  function cardArt(seed) {
    const v = seed % 4, k = ++uid;
    const bgs = ['#18181b', '#0f0f11', '#D9D7D5', '#232326'];
    const bg = bgs[v];
    const coilCol = v === 2 ? C.red : v === 1 ? '#3a3a40' : C.coral;
    let coil = '';
    for (let i = 0; i < 16; i++) {
      const cx = v % 2 ? 40 + i * 13 : 60 + i * 12;
      coil += `<ellipse cx="${cx}" cy="${95 + (v === 3 ? -i * 2 : i * 1.5)}" rx="${18 + i * 1.6}" ry="${62 + i * 2.2}" transform="rotate(${v % 2 ? 28 : -28} ${cx} 95)" fill="none" stroke="${coilCol}" stroke-width="${v === 2 ? 4 : 5}"/>`;
    }
    const cubeCol = v === 1 ? { top: '#2a2a2e', left: '#3a3a40', right: '#4a4a52', inTop: C.red, inL: '#1a1a1d', inR: C.coral } : v === 2 ? { top: '#fff', left: '#eee', right: '#cfcaca', inTop: '#8f8a8a', inL: '#bdb7b7', inR: '#6f6a6a' } : {};
    const cubeSvg = cube({ colors: cubeCol }).replace('<svg viewBox="-100 -100 200 200" xmlns="http://www.w3.org/2000/svg">', '').replace('</svg>', '');
    const cx = v % 2 ? 250 : 60, cy = v === 3 ? 170 : 70;
    return `<svg viewBox="0 0 320 190" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <rect width="320" height="190" fill="${bg}"/>
      <g opacity=".95">${coil}</g>
      <g transform="translate(${cx} ${cy}) scale(1.15)">${cubeSvg}</g></svg>`;
  }

  function stamp(text) {
    const k = ++uid;
    return `<svg class="stamp" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs><path id="sp${k}" d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0"/></defs>
      <circle cx="50" cy="50" r="47" fill="none" stroke="#F21414" stroke-width="1.2"/>
      <circle cx="50" cy="50" r="27" fill="none" stroke="#F21414" stroke-width="1.2"/>
      <g class="spin"><text><textPath href="#sp${k}">${text}</textPath></text></g>
      <g transform="translate(50 50) scale(.36)" fill="none" stroke="#F21414" stroke-width="2.4">
        <polygon points="0,-48 41.57,-24 41.57,24 0,48 -41.57,24 -41.57,-24"/>
        ${[0, 60, 120, 180, 240, 300].map(a => `<path d="${PETAL}" transform="rotate(${a})"/>`).join('')}
      </g></svg>`;
  }

  // the Hollow logo: a 7×7 pixel glyph on a violet square
  const LOGO = `<rect x="4" y="2" width="1" height="1"/><rect x="6" y="2" width="1" height="1"/><rect x="5" y="3" width="1" height="1"/><rect x="2" y="4" width="1" height="1"/><rect x="8" y="4" width="1" height="1"/><rect x="3" y="5" width="1" height="1"/><rect x="7" y="5" width="1" height="1"/><rect x="2" y="6" width="1" height="1"/><rect x="8" y="6" width="1" height="1"/><rect x="5" y="7" width="1" height="1"/><rect x="4" y="8" width="1" height="1"/><rect x="6" y="8" width="1" height="1"/>`;
  function mark(bg = '#6C629E', px = '#fff') {
    return `<svg viewBox="0 0 11 11" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" aria-hidden="true"><rect width="11" height="11" rx="1.8" fill="${bg}"/><g fill="${px}">${LOGO}</g></svg>`;
  }

  window.Art = { mark, cube, wire, striped, tiles, pixelCanvas, cardArt, stamp, C };
})();
