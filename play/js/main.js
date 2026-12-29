import { loadAvatarParts, renderAvatar, renderItem, footX, defaultLook, randomLook, PALETTES, hairStyles } from './avatar.js';
import { buildMap, sortDepth, walkable, SPOTS, el } from './village.js';
import { strum, blip, chime, unlockAudio, setSound, soundOn } from './audio.js';

const $ = id => document.getElementById(id);
const SAVE_KEY = 'guitarcadia-proto-v1';
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ------------------------------------------------------------ save */
let save = load();
function load() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } }
function store() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } }
if (save.sound === false) setSound(false);

function show(id) { document.querySelectorAll('.scene').forEach(s => { s.hidden = s.id !== id; }); }

/* ------------------------------------------------------------ 1. title */
function title() {
  show('title');
  const has = !!save.look;
  $('play').textContent = has ? 'Continue' : "Let's Play";
  $('newchar').hidden = !has;
}
$('play').onclick = () => {
  unlockAudio(); blip();
  if (!save.look) return creator({ fresh: true });
  if (!save.introDone) return cutscene();
  game();
};
$('newchar').onclick = () => { unlockAudio(); blip(); save = { sound: save.sound }; store(); creator({ fresh: true }); };

/* ------------------------------------------------------------ 2. creator */
const TABS = [
  ['skin', 'Skin'], ['eyes', 'Eyes'], ['hairStyle', 'Hair style'], ['hair', 'Hair colour'],
  ['top', 'T-shirt'], ['legs', 'Jeans'], ['feet', 'Sneakers'], ['hand', 'Handedness']
];
let look = null, tab = 'skin', fromGame = false, previewToken = 0;
const thumbCache = new Map();

async function creator({ fresh = false, editing = false } = {}) {
  show('creator');
  fromGame = editing;
  await loadAvatarParts();
  look = fresh ? defaultLook() : { ...save.look };
  $('cName').value = save.name || '';
  $('cDone').textContent = editing ? 'Save my look' : 'This is me!';
  $('cTabs').innerHTML = TABS.map(([k, t]) => `<button role="tab" data-t="${k}" aria-selected="${k === tab}">${t}</button>`).join('');
  $('cTabs').querySelectorAll('button').forEach(b => b.onclick = () => { tab = b.dataset.t; blip(); creatorTabs(); });
  creatorTabs(); preview();
}
function creatorTabs() {
  $('cTabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === tab));
  const box = $('cSwatches');
  if (tab === 'hand') {
    box.className = 'swatches hands';
    const cur = look.hand || 'right';
    box.innerHTML = [['right', 'Right-handed', 'Headstock on the right'], ['left', 'Left-handed', 'Headstock on the left']]
      .map(([v, t, d]) => `<button class="handpick" data-v="${v}" aria-pressed="${cur === v}"><b>${t}</b><span>${d}</span></button>`).join('');
    box.querySelectorAll('.handpick').forEach(b => b.onclick = () => pick('hand', b.dataset.v));
  } else if (tab === 'hairStyle') {
    box.className = 'swatches styles';
    const styles = hairStyles();
    box.innerHTML = styles.map(s => `<button class="style" data-v="${s}" aria-pressed="${look.hairStyle === s}"><span>${s.slice(5)}</span></button>`).join('');
    box.querySelectorAll('.style').forEach(b => { b.onclick = () => pick('hairStyle', b.dataset.v); hairThumb(b, b.dataset.v); });
  } else {
    box.className = 'swatches';
    box.innerHTML = PALETTES[tab].map(c => `<button class="sw" data-v="${c}" style="background:${c}" aria-label="${c}" aria-pressed="${look[tab] === c}"></button>`).join('');
    box.querySelectorAll('.sw').forEach(b => b.onclick = () => pick(tab, b.dataset.v));
  }
}
async function hairThumb(btn, style) {
  const key = style + look.hair + look.skin;
  let c = thumbCache.get(key);
  if (!c) {
    const full = await renderAvatar({ ...look, hairStyle: style, guitar: false }, { scale: 0.4 });
    c = document.createElement('canvas'); c.width = 110; c.height = 110;
    c.getContext('2d').drawImage(full, 35, 0, 110, 110, 0, 0, 110, 110);
    thumbCache.set(key, c);
  }
  const copy = document.createElement('canvas'); copy.width = c.width; copy.height = c.height;
  copy.getContext('2d').drawImage(c, 0, 0);
  btn.prepend(copy);
}
function pick(k, v) {
  look[k] = v; blip();
  $('cSwatches').querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v));
  preview();
}
async function preview() {
  const t = ++previewToken;
  const c = await renderAvatar(look);
  if (t !== previewToken) return;
  $('cPreview').replaceChildren(c);
  placePodium();
}
// keep the floor shadow under the feet, not under body plus guitar
function placePodium() {
  const c = $('cPreview').querySelector('canvas'), pod = document.querySelector('.podium');
  if (!c || !pod || !look) return;
  const r = c.getBoundingClientRect(), pr = pod.offsetParent.getBoundingClientRect();
  if (!r.width) return requestAnimationFrame(placePodium);
  const w = r.width * 0.62;
  Object.assign(pod.style, { width: w + 'px', left: (r.left - pr.left + footX(look) * r.width - w / 2) + 'px' });
}
addEventListener('resize', placePodium);
$('cRandom').onclick = () => { look = { ...randomLook(), hand: look.hand || 'right' }; blip(); creatorTabs(); preview(); };
$('cDone').onclick = () => {
  save.look = look;
  save.name = ($('cName').value.trim() || 'Guitarcadian').slice(0, 16);
  store(); chime();
  if (fromGame) return game().then(() => openWindow('character'));
  cutscene();
};

/* ------------------------------------------------------------ 3. cutscene */
let skipCut = false;
async function cutscene() {
  show('cutscene'); skipCut = false;
  const spark = $('spark'), story = $('story'), flash = $('flash');
  spark.className = 'spark'; flash.classList.remove('on'); story.classList.remove('on');
  const line = async (text, cls, hold = 3200) => {
    if (skipCut) return;
    story.textContent = text; spark.className = 'spark ' + cls;
    story.classList.add('on'); await wait(hold); story.classList.remove('on'); await wait(900);
  };
  await wait(900);
  await line('A tiny spark of light, an idea, a thought or maybe…', '');
  await line('What could it be? What is it? A feeling? Or is it…', 'l2');
  if (!skipCut) { spark.className = 'spark l3'; await wait(1400); flash.classList.add('on'); await wait(1500); }
  if (!skipCut) { story.style.color = '#5c0d16'; story.textContent = 'A calling…'; story.classList.add('on'); await wait(2600); story.classList.remove('on'); story.style.color = ''; await wait(700); }
  if (skipCut) return;
  save.introDone = true; save.docksDone = false; store();
  game();
}
$('skip').onclick = () => { skipCut = true; save.introDone = true; store(); game(); };

/* ------------------------------------------------------------ the island */
const map = $('map');
let depthG = null, player = null, actors = [], loopOn = false, busy = false, emoteUntil = 0;

function svgPoint(e) {
  const p = map.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
  return p.matrixTransform(map.getScreenCTM().inverse());
}
const persp = y => 0.5 + 0.14 * Math.max(0, Math.min(1, (y - 400) / 650));

async function makeActor(lk, x, y, { id, npc } = {}) {
  const [front, right, left] = await Promise.all([-0, 1, -1].map(g => renderAvatar(lk, { gaze: g, scale: 0.6 })));
  const w = front.width, h = front.height;
  const g = el('g', { class: 'actor' }, depthG);
  if (npc) { g.dataset.npc = npc; g.setAttribute('role', 'button'); }
  const shadow = el('ellipse', { cx: (footX(lk) - 0.5) * w, cy: -2, rx: w * 0.27, ry: 20, fill: 'rgba(60,35,10,.28)' }, g);
  const body = el('g', {}, g);
  const image = el('image', { href: front.toDataURL(), x: -w / 2, y: -h + 6, width: w, height: h }, body);
  const a = { g, body, image, shadow, x, y, tx: x, ty: y, w, h, front: image.getAttribute('href'), right: right.toDataURL(), left: left.toDataURL(), facing: 'front', moving: false, seed: Math.random() * 6, onArrive: null, sleep: false, alpha: 1 };
  actors.push(a);
  return a;
}
function setFacing(a, f) {
  if (a.facing === f) return;
  a.facing = f;
  a.image.setAttribute('href', a[f]);
}

function frame(t) {
  if (!loopOn) return;
  requestAnimationFrame(frame);
  const now = t / 1000, dt = Math.min(0.05, now - (frame.last || now)); frame.last = now;
  for (const a of actors) {
    if (a.moving) {
      const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy), step = (a.speed || 330) * dt;
      if (d <= step) { a.x = a.tx; a.y = a.ty; a.moving = false; setFacing(a, 'front'); const cb = a.onArrive; a.onArrive = null; cb && cb(); }
      else {
        let nx = a.x + dx / d * step, ny = a.y + dy / d * step;
        if (a === player && !walkable(nx, ny)) {
          if (walkable(nx, a.y)) ny = a.y; else if (walkable(a.x, ny)) nx = a.x;
          else { a.moving = false; setFacing(a, 'front'); a.onArrive = null; }
        }
        if (a.moving) { if (Math.abs(dx) > 4) setFacing(a, dx > 0 ? 'right' : 'left'); a.x = nx; a.y = ny; }
      }
    }
    const s = persp(a.y), ph = now + a.seed;
    let inner;
    if (a.sleep) inner = `translate(${-a.h * 0.12} -24) rotate(90)`;
    else if (a === player && now < emoteUntil) inner = `translate(0 ${-Math.abs(Math.sin(ph * 14)) * 14}) rotate(${Math.sin(ph * 18) * 7})`;
    else if (a.moving) {
      // a step on every bump, leaning into each step, with a little squash on landing
      const st = Math.sin(ph * 10), lean = a.facing === 'left' ? -2 : a.facing === 'right' ? 2 : 0;
      inner = `translate(${st * 6} ${-Math.abs(st) * 20}) rotate(${st * 6 + lean}) scale(${1 + (1 - Math.abs(st)) * 0.03} ${1 - (1 - Math.abs(st)) * 0.04})`;
    }
    else inner = `scale(1 ${1 + Math.sin(ph * 2.4) * 0.015})`;
    a.g.setAttribute('transform', `translate(${a.x.toFixed(1)} ${a.y.toFixed(1)}) scale(${s})`);
    a.body.setAttribute('transform', inner);
    a.g.setAttribute('opacity', a.alpha);
    a.g.dataset.y = a.y;
  }
  sortDepth(depthG);
}
function walkTo(a, x, y, speed) { return new Promise(res => { a.tx = x; a.ty = y; a.speed = speed; a.moving = true; a.onArrive = res; }); }

function notes(x, y) {
  for (let i = 0; i < 5; i++) {
    const n = el('text', { class: 'note', x: x + (Math.random() - 0.5) * 120, y: y - 160 }, map);
    n.textContent = ['♪', '♫', '♬'][i % 3];
    n.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${(Math.random() - 0.5) * 80}px,-140px)`, opacity: 0 }],
      { duration: 1300, delay: i * 180, easing: 'ease-out', fill: 'forwards' }).onfinish = () => n.remove();
  }
}
function hint(text, ms = 4500) {
  const h = $('hint'); h.textContent = text; h.hidden = false;
  clearTimeout(hint.t); hint.t = setTimeout(() => { h.hidden = true; }, ms);
}

/* ------------------------------------------------------------ dialogue */
function say(name, text, choices = []) {
  return new Promise(res => {
    const box = $('dialog'), p = $('dText'), ch = $('dChoices');
    box.hidden = false; $('dName').textContent = name; ch.innerHTML = ''; p.textContent = '';
    let i = 0, typing = true;
    const finish = () => {
      typing = false; clearInterval(timer); p.textContent = text;
      if (choices.length) {
        ch.innerHTML = choices.map((c, k) => `<button data-k="${k}">${c}</button>`).join('');
        ch.querySelectorAll('button').forEach(b => b.onclick = e => { e.stopPropagation(); blip(); box.hidden = true; res(+b.dataset.k); });
      } else ch.innerHTML = '<button class="next">Tap to continue ▸</button>';
    };
    const timer = setInterval(() => { i += 2; p.textContent = text.slice(0, i); if (i >= text.length) finish(); }, 28);
    box.onclick = () => {
      if (typing) return finish();
      if (!choices.length) { blip(false); box.hidden = true; box.onclick = null; res(0); }
    };
  });
}

/* ------------------------------------------------------------ village */
const SAILOR = { ...defaultLook(), skin: '#c79465', eyes: '#3b6fb6', hairStyle: 'hair:Buzzcut', hair: '#8a8a96', topStyle: 'top:Striped Jersey', top: '#2f5fa8', legs: '#2a2f3a', feet: '#3a3d44', extras: ['facial:Medium Beard', 'head:Cap'], c1: '#2a3a6a', c2: '#e9e4d8', guitar: false };
const MASTER = { ...defaultLook(), skin: '#dcb084', eyes: '#6b4a2b', hairStyle: 'hair:Long Wavy', hair: '#c9c9c9', topStyle: 'top:Striped Golf Shirt', top: '#8c5a3a', legsStyle: 'legs:Summer Shorts', legs: '#2f5a3a', feet: '#e8823a', extras: ['facial:Medium Beard', 'eyewear:Round Specs'] };

// placeholder lines for spots the design doc leaves for later versions
const SPOT_TALK = {
  clubhouse: ["Beginner's Club House", 'A note is pinned to the door: "Training starts here. Speak to me first! — the Island Master"'],
  stage: ['Island Stage', 'A little stage with speakers and a microphone. One day the whole village will gather here to hear you play. (Coming soon)'],
  campfire: ['Village Campfire', 'The fire crackles warmly. A good place to rest, chat and swap stories with other Guitarcadians. (Coming soon)'],
  dummy: ['Training Dummy', 'A straw training dummy with a cheeky face. It looks ready for some guitar battle practice. (Coming soon)'],
  gate: ['Village Gate', "It's locked tight. The Island Master holds the key, so you'll need their say-so to explore beyond."],
  docks: ['Docks', "The Sailor's boat is long gone. No way off the island until the Island Master says you're ready."]
};

async function game() {
  show('game');
  $('who').textContent = save.name || '';
  actors = []; busy = false;
  ({ depth: depthG } = buildMap(map));
  const start = save.docksDone ? (save.pos || [560, 470]) : [110, 580];
  player = await makeActor(save.look, start[0], start[1]);
  player.g.id = 'player';
  const master = await makeActor(MASTER, 700, 425, { npc: 'master' });
  if (!loopOn) { loopOn = true; requestAnimationFrame(frame); }
  if (!save.docksDone) await docksScene();
  else hint(save.masterMet ? 'Explore the village. Tap places to look around.' : 'Find the Island Master by the Club House!');
  void master;
}

async function docksScene() {
  busy = true;
  const boat = el('g', { transform: 'translate(70 470)' }, depthG);
  boat.dataset.y = 515;
  boat.innerHTML = `<path d="M-120 0 H120 L90 50 H-90Z" fill="#b6402f" stroke="#4a1a12" stroke-width="6"/><path d="M-110 12 H110" stroke="#f4e2b8" stroke-width="6"/>
    <path d="M0 0 V-190" stroke="#5a3a22" stroke-width="8"/><path d="M6 -180 Q90 -110 6 -20Z" fill="#f4e2b8" stroke="#6b5420" stroke-width="5"/>
    <path d="M-6 -150 Q-70 -100 -6 -40Z" fill="#ecdcb2" stroke="#6b5420" stroke-width="5"/>`;
  player.sleep = true;
  const zz = el('text', { class: 'note', x: 120, y: 470 }, map); zz.textContent = 'Zzz';
  zz.animate([{ opacity: .3 }, { opacity: 1 }], { duration: 900, iterations: Infinity, direction: 'alternate' });
  const sailor = await makeActor(SAILOR, 335, 566, { npc: 'sailor' });
  await wait(900);
  await say('Sailor', 'Oi - time to wake up - we\'re here!');
  zz.remove(); player.sleep = false; blip();
  await wait(400);
  const k = await say(save.name || 'You', '…', ['Where\'s "Here"?', 'Finally!', 'I had the weirdest dream…']);
  const replies = [
    'This is "Beginner\'s Isle!" where all ambitious Guitarcadians come to begin honing their Guitar skills.',
    'You seem excited to start your Guitarcadian training - well good luck and welcome to Beginner\'s Isle!',
    'You did look a little confused while you were sleeping - well it\'s time to start your training on Beginner\'s Isle - you did ask to come here remember?'
  ];
  await say('Sailor', replies[k]);
  await say('Sailor', 'Go chat to the Island Master when you\'re ready to start your training - there\'s no way off this island until the Island Master says you are ready, so I guess all that\'s left to say is.. Good luck and work hard! See ya!');
  await walkTo(sailor, 70, 560, 260);
  sailor.alpha = 0; actors = actors.filter(a => a !== sailor); sailor.g.remove();
  await boat.animate([{ transform: 'translate(70px,470px)' }, { transform: 'translate(-260px,300px)' }], { duration: 3200, easing: 'ease-in', fill: 'forwards' }).finished;
  boat.remove();
  save.docksDone = true; save.pos = [player.x, player.y]; store();
  busy = false;
  hint('Tap anywhere to walk. Tap yourself to rock out! Find the Island Master by the Club House.', 7000);
}

async function talkMaster() {
  busy = true;
  // placeholder conversation until the training quests are designed
  if (!save.masterMet) {
    await say('Island Master', `Ah, a new Guitarcadian! Welcome to Beginner's Isle, ${save.name || 'friend'}. The Sailor said you'd be coming.`);
    const k = await say('Island Master', 'Every great player starts right here, with a battered old guitar and a bit of courage. Are you ready to train?', ["I'm ready!", 'What will I learn?']);
    if (k === 1) await say('Island Master', 'Chords, scales, rhythm, ears… and how to keep your nerve on stage. One step at a time.');
    await say('Island Master', 'Your first training quest is being prepared. Explore the village for now, and come back to me soon!');
    save.masterMet = true; store(); chime();
  } else {
    await say('Island Master', 'Patience, young Guitarcadian. Your training quests arrive very soon. Have you tried tapping yourself to rock out?');
  }
  busy = false;
}

map.addEventListener('pointerdown', async e => {
  if (busy || !player) return;
  const p = svgPoint(e);
  const npc = e.target.closest('[data-npc]'), spot = e.target.closest('[data-spot]');
  if (e.target.closest('.actor') === player.g) { emoteUntil = performance.now() / 1000 + 1.6; strum(); notes(player.x, player.y); return; }
  if (npc && npc.dataset.npc === 'master') {
    busy = true; await walkTo(player, 640, 440); save.pos = [player.x, player.y]; store(); return talkMaster();
  }
  if (spot) {
    const s = SPOTS[spot.dataset.spot]; busy = true;
    await walkTo(player, s.at[0], s.at[1]);
    save.pos = [player.x, player.y]; store();
    const [name, text] = SPOT_TALK[spot.dataset.spot];
    await say(name, text); busy = false; return;
  }
  if (!walkable(p.x, p.y)) {
    // walk as far as we can toward the tap
    let tx = player.x, ty = player.y;
    for (let k = 1; k <= 40; k++) { const x = player.x + (p.x - player.x) * k / 40, y = player.y + (p.y - player.y) * k / 40; if (!walkable(x, y)) break; tx = x; ty = y; }
    p.x = tx; p.y = ty;
  }
  walkTo(player, p.x, p.y).then(() => { save.pos = [player.x, player.y]; store(); });
});

/* ------------------------------------------------------------ menu */
$('menuBtn').onclick = () => { $('menu').hidden = !$('menu').hidden; $('mSound').textContent = 'Sound: ' + (soundOn ? 'on' : 'off'); };
$('mClose').onclick = () => { $('menu').hidden = true; };
$('mSound').onclick = () => { setSound(!soundOn); save.sound = soundOn; store(); $('mSound').textContent = 'Sound: ' + (soundOn ? 'on' : 'off'); };
document.querySelectorAll('[data-win]').forEach(b => b.onclick = () => { $('menu').hidden = true; blip(); openWindow(b.dataset.win); });
$('wClose').onclick = () => { $('win').hidden = true; busy = false; blip(); };
$('mRestart').onclick = () => {
  const b = $('mRestart');
  if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tap again to restart'; return; }
  b.dataset.sure = ''; b.textContent = 'Restart the story';
  $('menu').hidden = true; save = { look: save.look, name: save.name, sound: save.sound }; store(); cutscene();
};

title();

/* ------------------------------------------------------------ character, skill book, inventory */
const SKILLS = [
  ['chords', 'Chords', '#e2454f'], ['arpeggios', 'Arpeggios', '#5b6fe0'], ['scales', 'Scales', '#4fa968'],
  ['lead', 'Lead', '#57c7dd'], ['theory', 'Theory', '#949494'], ['songs', 'Songs', '#e8c93a'],
  ['singing', 'Singing', '#e08a3a'], ['technique', 'Technique', '#9b5de0'], ['songwriting', 'Songwriting', '#d4af37'],
  ['production', 'Production', '#2f6b3a']
];
const MAX_LEVEL = 60;
// XP to go from level n to n+1 grows gently: 100, 150, 200, ...
export function levelFor(xp) {
  let lv = 1, need = 100;
  while (xp >= need && lv < MAX_LEVEL) { xp -= need; lv++; need = 50 + lv * 50; }
  return { lv, into: xp, need };
}
// Everyone starts with the same four things, all worn.
const STARTER = [
  { key: 'top:T-Shirt', slot: 'topStyle', name: 'Guitarcadia Tee', colour: 'top' },
  { key: 'legs:Skinny Jeans', slot: 'legsStyle', name: 'Jeans', colour: 'legs' },
  { key: 'feet:Sneakers copy 7', slot: 'feetStyle', name: 'Sneakers', colour: 'feet' },
  { key: 'guitar:beginner', slot: 'guitar', name: 'Scratched Beginner Guitar' }
];
const owned = () => save.items || (save.items = STARTER.map(i => i.key));
const isEquipped = it => it.slot === 'guitar' ? save.look.guitar !== false : save.look[it.slot] === it.key;

async function openWindow(which) {
  busy = true;
  const body = $('wBody');
  $('win').hidden = false; $('win').dataset.kind = which;
  body.innerHTML = '';
  if (which === 'character') {
    $('wTitle').textContent = 'Character';
    const xp = save.xp || {};
    const total = SKILLS.reduce((n, [k]) => n + levelFor(xp[k] || 0).lv, 0);
    body.innerHTML = `<div class="charwin"><div class="charpic" id="wPic" style="--fx:${(footX(save.look) * 100).toFixed(1)}%"></div><div class="charinfo">
      <h3>${esc(save.name || 'Guitarcadian')}</h3>
      <dl><dt>Home</dt><dd>Beginner's Isle</dd><dt>Plays</dt><dd>${save.look.hand === 'left' ? 'Left-handed' : 'Right-handed'}</dd>
      <dt>Total level</dt><dd>${total}</dd><dt>Wearing</dt><dd>${STARTER.filter(isEquipped).map(i => i.name).join(', ')}</dd></dl>
      <div class="row"><button id="wLook">Change my look</button><button class="ghost" data-go="skills">Skill Book</button><button class="ghost" data-go="inventory">Inventory</button></div></div></div>`;
    renderAvatar(save.look).then(c => $('wPic') && $('wPic').replaceChildren(c));
    $('wLook').onclick = () => { $('win').hidden = true; busy = false; creator({ editing: true }); };
  } else if (which === 'skills') {
    $('wTitle').textContent = 'Skill Book';
    const xp = save.xp || {};
    body.innerHTML = `<div class="skillbook">${SKILLS.map(([k, n, c]) => {
      const L = levelFor(xp[k] || 0);
      return `<div class="skill" style="--c:${c}"><span class="badge">${L.lv}</span><div><b>${n}</b>
        <div class="bar"><i style="width:${Math.round(L.into / L.need * 100)}%"></i></div>
        <small>${L.lv >= MAX_LEVEL ? 'Max level' : `${L.into} / ${L.need} XP to level ${L.lv + 1}`}</small></div></div>`;
    }).join('')}</div><p class="note-line">Finish activities to earn XP in each skill. Your first activities arrive with the Island Master's training quests.</p>`;
  } else if (which === 'inventory') {
    $('wTitle').textContent = 'Inventory';
    const items = owned().map(k => STARTER.find(i => i.key === k)).filter(Boolean);
    const cells = 16;
    body.innerHTML = `<div class="inv">${Array.from({ length: cells }, (_, i) => {
      const it = items[i];
      if (!it) return '<div class="cell empty"></div>';
      return `<button class="cell${isEquipped(it) ? ' equipped' : ''}" data-i="${i}" title="${it.name}"><span class="pic"></span><span class="label">${it.name}</span>${isEquipped(it) ? '<span class="e">E</span>' : ''}</button>`;
    }).join('')}</div><p class="note-line" id="wInfo">Everything you own lives here. A gold frame with an E means it's equipped.</p>`;
    items.forEach(async (it, i) => {
      const c = await renderItem(save.look, it.key, 120);
      body.querySelector(`[data-i="${i}"] .pic`)?.replaceChildren(c);
    });
    body.querySelectorAll('.cell[data-i]').forEach(b => b.onclick = () => {
      const it = items[+b.dataset.i]; blip();
      $('wInfo').textContent = `${it.name}: ${isEquipped(it) ? 'equipped' : 'in your bag'}. Swapping gear opens up once you find new items.`;
    });
  }
  body.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { blip(); openWindow(b.dataset.go); });
}
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
