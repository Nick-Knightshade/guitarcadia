// First Landing Village on Beginner's Isle, drawn from Nick's layout sketch.
// Placeholder art in SVG so it can be swapped for painted art later.

const NS = 'http://www.w3.org/2000/svg';
export const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
};
const svg = (parent, markup) => { const g = el('g', {}, parent); g.innerHTML = markup; return g; };

// where each spot is, where the player walks to before it reacts, and its depth line
export const SPOTS = {
  clubhouse: { label: "Beginner's Club House", at: [600, 400], y: 372 },
  stage: { label: 'Island Stage', at: [1245, 372], y: 342 },
  campfire: { label: 'Village Campfire', at: [990, 700], y: 600 },
  dummy: { label: 'Training Dummy', at: [760, 960], y: 1000 },
  gate: { label: 'Village Gate', at: [1760, 700], y: 1090 },
  docks: { label: 'Docks', at: [300, 570], y: 520 }
};

export function walkable(x, y) {
  if (x > 40 && x < 360 && y > 540 && y < 604) return true;           // the docks
  if (x < 305 || x > 1790 || y < 385 || y > 1050) return false;       // sea, fence, buildings, edge
  if (((x - 990) / 150) ** 2 + ((y - 600) / 95) ** 2 < 1) return false; // campfire ring
  if (Math.hypot(x - 690, y - 995) < 45) return false;                // training dummy
  if (Math.hypot(x - 455, y - 1010) < 40) return false;               // palm trunk
  return true;
}

function palm(x, y, s = 1, flip = 1) {
  const fr = (a, l) => `<path d="M0 0 q${30 * Math.cos(a) * l} ${-40 * l} ${110 * Math.cos(a) * l} ${40 * Math.sin(a) * l - 20} q${-50 * Math.cos(a) * l} ${-30 * l} ${-110 * Math.cos(a) * l} ${-40 * Math.sin(a) * l + 20}z" fill="#3f9b47" stroke="#1d4a23" stroke-width="4"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">
    <ellipse cx="10" cy="4" rx="60" ry="14" fill="rgba(80,50,20,.22)"/>
    <path d="M-12 0 C -6 -90, 30 -170, 60 -250 L 82 -244 C 52 -170, 18 -90, 14 0 Z" fill="#b9874f" stroke="#4a2e14" stroke-width="5"/>
    ${[-205, -160, -115, -70, -30].map(t => `<path d="M${(t + 250) * 0.24 - 6} ${t} l26 -6" stroke="#4a2e14" stroke-width="4"/>`).join('')}
    <g transform="translate(70 -250)">
      ${fr(0.2, 1.1)}${fr(-0.4, 1)}${fr(0.9, .95)}${fr(2.4, 1.05)}${fr(3, 1)}${fr(3.7, .9)}${fr(-1.4, .8)}
      <circle cx="-6" cy="12" r="11" fill="#7a4a22" stroke="#3a2210" stroke-width="3"/><circle cx="12" cy="14" r="11" fill="#7a4a22" stroke="#3a2210" stroke-width="3"/>
    </g></g>`;
}
const rock = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-70 0 L-80 -60 L-40 -120 L20 -130 L70 -80 L80 0 Z" fill="#9aa0a6" stroke="#3d4247" stroke-width="5"/><path d="M-40 -120 L-20 -40 L-80 -60 M20 -130 L10 -50 L70 -80 M-20 -40 L10 -50 L30 0" fill="none" stroke="#6b7177" stroke-width="4"/></g>`;
const star = (x, y, r = 14, a = 0) => `<path transform="translate(${x} ${y}) rotate(${a})" d="${Array.from({ length: 10 }, (_, i) => { const rr = i % 2 ? r * 0.45 : r, t = Math.PI / 5 * i - Math.PI / 2; return (i ? 'L' : 'M') + (rr * Math.cos(t)).toFixed(1) + ' ' + (rr * Math.sin(t)).toFixed(1); }).join('')}Z" fill="#f08a5d" stroke="#8a3a1d" stroke-width="2.5"/>`;
const label = (x, y, t) => `<text class="spotlabel" x="${x}" y="${y}" text-anchor="middle">${t}</text>`;

export function buildMap(root) {
  root.innerHTML = '';
  const defs = el('defs', {}, root);
  defs.innerHTML = `
    <radialGradient id="fireglow"><stop offset="0" stop-color="#ffcf6b" stop-opacity=".75"/><stop offset="1" stop-color="#ffcf6b" stop-opacity="0"/></radialGradient>
    <pattern id="sanddots" width="60" height="60" patternUnits="userSpaceOnUse"><circle cx="10" cy="14" r="2" fill="#e2bf7c"/><circle cx="42" cy="40" r="2.5" fill="#e8c88a"/><circle cx="30" cy="8" r="1.5" fill="#d9b06a"/></pattern>`;
  // ground and sea
  svg(root, `
    <rect width="1920" height="1080" fill="#f3d9a0"/><rect width="1920" height="1080" fill="url(#sanddots)"/>
    <path d="M0 0 H300 C340 160 250 300 300 450 C340 600 270 760 310 900 C335 990 300 1040 320 1080 H0Z" fill="#ecc988"/>
    <path d="M0 0 H262 C302 150 212 300 262 450 C302 600 232 750 272 900 C297 990 262 1040 282 1080 H0Z" fill="#3fb3c9" stroke="#fff" stroke-width="8"/>
    <path d="M0 0 H200 C240 150 150 300 200 450 C240 600 170 750 210 900 C235 990 200 1040 220 1080 H0Z" fill="#2f9cb8"/>
    <g class="wave"><path d="M60 120 q20 -12 40 0 q20 12 40 0 M90 330 q20 -12 40 0 q20 12 40 0 M40 760 q20 -12 40 0 q20 12 40 0" stroke="#bdeef5" stroke-width="5" fill="none" stroke-linecap="round"/></g>
    <g class="wave b"><path d="M120 220 q20 -12 40 0 q20 12 40 0 M30 480 q20 -12 40 0 q20 12 40 0 M110 900 q20 -12 40 0 q20 12 40 0" stroke="#bdeef5" stroke-width="5" fill="none" stroke-linecap="round"/></g>
    <path d="M1790 300 C1900 330 1900 360 1920 380 V1080 H1800 Z" fill="#e6c78c"/>
    ${star(450, 440, 12, 20)}${star(470, 690, 10, -10)}${star(960, 315, 12, 5)}${star(1575, 430, 11, 30)}${star(1300, 950, 13, -15)}${star(1500, 1020, 10, 10)}${star(900, 1050, 9, 0)}`);

  // depth-sorted things live in one group so the player can walk behind them
  const depth = el('g', { id: 'depth' }, root);
  const add = (y, markup, spot) => {
    const g = svg(depth, markup); g.dataset.y = y;
    if (spot) { g.dataset.spot = spot; g.setAttribute('role', 'button'); g.setAttribute('aria-label', SPOTS[spot].label); }
    return g;
  };

  // docks
  add(520, `<g>
    ${[60, 120, 180, 240, 300, 350].map(x => `<rect x="${x - 6}" y="600" width="12" height="40" fill="#6b4422" stroke="#3a2210" stroke-width="3"/>`).join('')}
    <rect x="40" y="520" width="320" height="90" rx="6" fill="#a8743f" stroke="#4a2e14" stroke-width="5"/>
    ${Array.from({ length: 10 }, (_, i) => `<path d="M${72 + i * 30} 522 V608" stroke="#7a5028" stroke-width="3"/>`).join('')}
    ${label(200, 505, 'Docks')}</g>`, 'docks');

  // club house
  add(372, `<g>
    <rect x="380" y="300" width="60" height="70" fill="#8a5a32" stroke="#3a2210" stroke-width="4"/><path d="M380 320 H440 M380 345 H440" stroke="#3a2210" stroke-width="3"/>
    <rect x="440" y="170" width="330" height="200" fill="#c98b4f" stroke="#4a2e14" stroke-width="6"/>
    ${[200, 230, 260, 290, 320, 350].map(y => `<path d="M440 ${y} H770" stroke="#a9703c" stroke-width="3"/>`).join('')}
    <path d="M405 195 L605 70 L805 195 Z" fill="#b6402f" stroke="#4a1a12" stroke-width="6"/>
    <path d="M450 170 L605 95 L760 170" fill="none" stroke="#8a2c20" stroke-width="5"/>
    <rect x="500" y="182" width="210" height="44" rx="6" fill="#f4e2b8" stroke="#4a2e14" stroke-width="4"/>
    <text x="605" y="215" text-anchor="middle" font-family="Bangers" font-size="32" fill="#8c1621" letter-spacing="3">WELCOME</text>
    <rect x="565" y="250" width="80" height="120" rx="4" fill="#6b3f22" stroke="#3a2210" stroke-width="5"/><circle cx="630" cy="315" r="5" fill="#e3ac3d"/>
    <rect x="465" y="245" width="70" height="60" fill="#9fd7e6" stroke="#4a2e14" stroke-width="5"/><path d="M500 245 V305 M465 275 H535" stroke="#4a2e14" stroke-width="4"/>
    <rect x="675" y="245" width="70" height="60" fill="#9fd7e6" stroke="#4a2e14" stroke-width="5"/><path d="M710 245 V305 M675 275 H745" stroke="#4a2e14" stroke-width="4"/>
    <path d="M425 230 v24" stroke="#3a2210" stroke-width="3"/><rect x="413" y="254" width="24" height="30" rx="5" fill="#ffd66b" stroke="#3a2210" stroke-width="3" class="glow"/>
    <rect x="775" y="285" width="70" height="70" fill="#c49a5c" stroke="#4a2e14" stroke-width="5"/><path d="M775 285 L845 355 M845 285 L775 355" stroke="#4a2e14" stroke-width="4"/>
    <path d="M610 90 C700 130 780 120 850 160" fill="none" stroke="#5a3a22" stroke-width="3"/>
    ${[0, 1, 2, 3, 4].map(i => { const x = 640 + i * 42, y = 104 + i * 11; return `<path d="M${x} ${y} l14 28 l14 -24z" fill="${['#e2454f', '#f2c94c', '#3aa7c9', '#5fb85a', '#7a4fb0'][i]}" stroke="#3a2210" stroke-width="2"/>`; }).join('')}
    ${label(605, 52, "Beginner's Club House")}</g>`, 'clubhouse');

  // island stage
  add(342, `<g>
    <rect x="1110" y="110" width="300" height="140" fill="#7a2a4a" stroke="#3a0f20" stroke-width="5"/>
    <path d="M1110 110 q75 40 150 0 q75 40 150 0" fill="#9a3a5f" stroke="#3a0f20" stroke-width="4"/>
    <path d="M1260 150 l28 10 q-2 40 -28 62 q-26 -22 -28 -62z" fill="#f4cf7a" stroke="#3a0f20" stroke-width="4"/>
    <path d="M1060 250 H1460 L1440 300 H1080Z" fill="#c08850" stroke="#4a2e14" stroke-width="5"/>
    <rect x="1080" y="300" width="360" height="42" fill="#8a5a32" stroke="#4a2e14" stroke-width="5"/>
    ${[1120, 1180, 1240, 1300, 1360, 1420].map(x => `<path d="M${x} 300 V342" stroke="#5a3a22" stroke-width="3"/>`).join('')}
    <rect x="1290" y="190" width="80" height="80" fill="#3a3d44" stroke="#111" stroke-width="5"/><circle cx="1330" cy="230" r="24" fill="#5a5f68" stroke="#111" stroke-width="4"/><circle cx="1330" cy="230" r="9" fill="#111"/>
    <rect x="1135" y="205" width="56" height="62" fill="#3a3d44" stroke="#111" stroke-width="5"/><circle cx="1163" cy="236" r="16" fill="#5a5f68" stroke="#111" stroke-width="4"/>
    <path d="M1250 290 V215 M1236 290 H1264" stroke="#2a2a2a" stroke-width="6"/><ellipse cx="1250" cy="208" rx="9" ry="12" fill="#555" stroke="#111" stroke-width="3"/>
    ${label(1262, 84, 'Island Stage')}</g>`, 'stage');

  // campfire
  const stumps = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2; return [990 + Math.cos(a) * 205, 600 + Math.sin(a) * 125]; });
  add(600, `<g>
    <ellipse cx="990" cy="600" rx="230" ry="150" fill="url(#fireglow)" class="glow"/>
    ${stumps.filter(s => s[1] < 600).map(([x, y]) => `<g transform="translate(${x} ${y})"><rect x="-24" y="-18" width="48" height="26" fill="#8a5a32" stroke="#3a2210" stroke-width="4"/><ellipse cy="-18" rx="24" ry="10" fill="#d9a865" stroke="#3a2210" stroke-width="4"/><ellipse cy="-18" rx="11" ry="4" fill="none" stroke="#a9703c" stroke-width="2.5"/></g>`).join('')}
    ${Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2; return `<ellipse cx="${990 + Math.cos(a) * 80}" cy="${612 + Math.sin(a) * 34}" rx="20" ry="13" fill="#8a8f98" stroke="#3d4247" stroke-width="4"/>`; }).join('')}
    <path d="M930 625 L1050 580 M935 585 L1045 628" stroke="#6b3f22" stroke-width="18" stroke-linecap="round"/>
    <path class="flame" d="M990 615 C930 600 950 540 970 520 C975 555 990 545 990 500 C1020 530 1050 580 990 615Z" fill="#ff8a2b" stroke="#a13a0f" stroke-width="4"/>
    <path class="flame b" d="M990 612 C960 600 965 570 978 555 C983 575 995 570 997 545 C1015 570 1025 598 990 612Z" fill="#ffd24a"/>
    ${stumps.filter(s => s[1] >= 600).map(([x, y]) => `<g transform="translate(${x} ${y})"><rect x="-24" y="-18" width="48" height="26" fill="#8a5a32" stroke="#3a2210" stroke-width="4"/><ellipse cy="-18" rx="24" ry="10" fill="#d9a865" stroke="#3a2210" stroke-width="4"/><ellipse cy="-18" rx="11" ry="4" fill="none" stroke="#a9703c" stroke-width="2.5"/></g>`).join('')}
    ${label(990, 440, 'Village Campfire')}</g>`, 'campfire');

  // training dummy
  add(1000, `<g>
    <ellipse cx="690" cy="1004" rx="46" ry="12" fill="rgba(80,50,20,.25)"/>
    <rect x="682" y="880" width="16" height="124" fill="#8a5a32" stroke="#3a2210" stroke-width="4"/>
    <path d="M620 905 H760" stroke="#8a5a32" stroke-width="14" stroke-linecap="round"/><path d="M620 905 H760" stroke="#3a2210" stroke-width="3" fill="none"/>
    <path d="M652 890 Q690 870 728 890 L735 975 Q690 990 645 975Z" fill="#e1c46b" stroke="#6b5420" stroke-width="5"/>
    <rect x="665" y="925" width="50" height="34" fill="#b6402f" stroke="#4a1a12" stroke-width="4"/>
    <circle cx="690" cy="845" r="40" fill="#e9d6a0" stroke="#6b5420" stroke-width="5"/>
    <path d="M668 830 l14 14 m0 -14 l-14 14 M700 830 l14 14 m0 -14 l-14 14 M675 866 q15 -8 30 0" stroke="#3a2210" stroke-width="4" fill="none"/>
    <path d="M655 820 q35 -30 70 0" fill="none" stroke="#6b5420" stroke-width="5"/>
    ${label(690, 785, 'Training Dummy')}</g>`, 'dummy');

  // village gate and fence
  add(1090, `<g>
    ${Array.from({ length: 14 }, (_, i) => 300 + i * 56).filter(y => y < 590 || y > 830).map(y => `<rect x="1822" y="${y}" width="22" height="70" rx="4" fill="#a8743f" stroke="#4a2e14" stroke-width="4"/>`).join('')}
    <path d="M1833 330 V580 M1833 840 V1080" stroke="#6b4422" stroke-width="6"/>
    <rect x="1806" y="560" width="30" height="300" fill="#8a5a32" stroke="#3a2210" stroke-width="5"/>
    <path d="M1795 560 Q1840 520 1900 560" fill="none" stroke="#6b3f22" stroke-width="16"/>
    <rect x="1840" y="600" width="70" height="230" fill="#b9874f" stroke="#4a2e14" stroke-width="5"/>
    ${[625, 670, 715, 760, 805].map(y => `<path d="M1840 ${y} H1910" stroke="#7a5028" stroke-width="3"/>`).join('')}
    <circle cx="1856" cy="715" r="8" fill="#e3ac3d" stroke="#3a2210" stroke-width="3"/>
    <rect x="1780" y="470" width="120" height="42" rx="6" fill="#f4e2b8" stroke="#4a2e14" stroke-width="4"/>
    <text x="1840" y="501" text-anchor="middle" font-family="Bangers" font-size="22" fill="#8c1621">VILLAGE GATE</text></g>`, 'gate');

  // scenery
  add(372, palm(820, 372, 1.05, 1));
  add(250, palm(1105, 250, .8, -1));
  add(245, palm(1440, 245, .85, 1));
  add(470, palm(1650, 470, 1.1, 1));
  add(1010, palm(440, 1010, 1.05, -1));
  add(1075, palm(1700, 1075, 1.1, 1));
  add(140, rock(410, 140, .9));
  add(150, rock(1730, 150, 1));
  add(830, rock(1755, 830, .9));
  add(1078, rock(540, 1078, .8));

  return { depth };
}

// keep things nearer the bottom of the screen drawn on top
export function sortDepth(depth) {
  const kids = [...depth.children];
  const sorted = [...kids].sort((a, b) => a.dataset.y - b.dataset.y);
  if (sorted.some((k, i) => k !== kids[i])) sorted.forEach(k => depth.appendChild(k));
}
