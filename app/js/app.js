import { SUPABASE_URL, SUPABASE_KEY, ASSET_ROOT, TEST_MODE } from './config.js';

const demo = TEST_MODE ? await import('./demo.js') : null;
const sb = TEST_MODE
  ? demo.createDemoClient()
  : (await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm')).createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = id => document.getElementById(id);
const view = $('view');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const asset = p => !p ? '' : /^https?:/.test(p) ? p : ASSET_ROOT + p;
const slug = s => String(s).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

let session = null;
let me = null; // this person's roster row: { email, role, active, student_id }

const GOOGLE_SVG = '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.5 28.5c-.5-1.4-.8-2.9-.8-4.5s.3-3.1.8-4.5l-7.9-6.2C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>';

/* ------------------------------------------------------------ gate screens */

function showTestLogin() {
  $('top').hidden = true;
  view.innerHTML = `<div class="center"><div class="panel gate">
    <img src="../assets/shared/logo.png" alt="Guitarcadia">
    <h2>Guitarcadia test mode</h2>
    <p>Pick who to be. Everything here is sample data saved only in this browser, so try anything.</p>
    <div style="display:grid;gap:10px">${demo.DEMO_ACCOUNTS.map(a => `<button data-e="${esc(a.email)}">${esc(a.label)}</button>`).join('')}</div>
    <p><button class="ghost small" id="reset">Reset test data</button></p>
    <p class="msg" id="lm"></p>
  </div></div>`;
  view.querySelectorAll('[data-e]').forEach(b => b.onclick = () => sb.auth.signInWithOAuth({ provider: 'demo', options: { email: b.dataset.e } }));
  $('reset').onclick = () => { demo.resetDemo(); $('lm').textContent = 'Test data reset to the starting sample.'; };
}

function showLogin(note = '') {
  if (TEST_MODE) return showTestLogin();
  $('top').hidden = true;
  view.innerHTML = `<div class="center"><div class="panel gate">
    <img src="../assets/shared/logo.png" alt="Guitarcadia">
    <h2>Welcome to Guitarcadia</h2>
    <p>A private practice world for Nick's guitar students. Sign in with the Google account your teacher has on the list.</p>
    <button class="google" id="g">${GOOGLE_SVG}Sign in with Google</button>
    <p class="msg" id="lm">${esc(note)}</p>
  </div></div>`;
  $('g').onclick = async () => {
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: location.href.split('#')[0] }
    });
    if (error) $('lm').textContent = 'Sign-in could not start: ' + error.message;
  };
}

function showLocked() {
  $('top').hidden = false;
  $('nav').innerHTML = '';
  view.innerHTML = `<div class="center"><div class="panel gate">
    <img src="../assets/shared/logo.png" alt="">
    <h2>This is a private studio</h2>
    <p>You're signed in as <b>${esc(session.user.email)}</b>, but this account isn't on the student list, or its access is switched off.</p>
    <p class="muted">Ask your teacher to add this email, or sign out and try a different Google account.</p>
  </div></div>`;
}

/* ------------------------------------------------------------ navigation */

function nav(active) {
  const links = [];
  if (me.student_id) links.push(['#me', 'My profile', 'me']);
  links.push(['#studio', 'The studio', 'studio']);
  if (me.role === 'teacher') links.push(['#teacher', 'Teacher', 'teacher']);
  $('nav').innerHTML = links.map(([h, t, k]) => `<a href="${h}" class="${k === active ? 'on' : ''}">${t}</a>`).join('');
  $('top').hidden = false;
  if (TEST_MODE && !$('tbadge')) $('nav').insertAdjacentHTML('beforebegin', '<span id="tbadge" class="pill offp">Test mode</span>');
}

async function route() {
  if (!session) return showLogin();
  if (!me || !me.active) return showLocked();
  const [r, arg] = location.hash.slice(1).split('/');
  if (r === 'teacher' && me.role === 'teacher') { nav('teacher'); return teacherView(); }
  if (r === 'studio') { nav('studio'); return studioView(); }
  if (r === 'student' && arg) { nav(arg === me.student_id ? 'me' : 'studio'); return profileView(decodeURIComponent(arg)); }
  if (me.student_id) { nav('me'); return profileView(me.student_id); }
  location.hash = me.role === 'teacher' ? '#teacher' : '#studio';
}

/* ------------------------------------------------------------ profile */

async function profileView(id) {
  view.innerHTML = '<p class="muted">Loading profile…</p>';
  const [st, sk, skills, cur, curs, songs, priv] = await Promise.all([
    sb.from('students').select('*').eq('id', id).maybeSingle(),
    sb.from('student_skills').select('*').eq('student_id', id),
    sb.from('skills').select('*').order('sort'),
    sb.from('student_currencies').select('*').eq('student_id', id),
    sb.from('currencies').select('*').order('sort'),
    sb.from('songs').select('*').eq('student_id', id).order('sort'),
    sb.from('student_private').select('*').eq('student_id', id).maybeSingle()
  ]);
  const s = st.data;
  if (!s) { view.innerHTML = '<div class="panel"><h2>Student not found</h2></div>'; return; }
  const own = id === me.student_id;
  const amount = k => (cur.data || []).find(c => c.currency_key === k)?.amount ?? 0;
  const skillOf = k => (sk.data || []).find(x => x.skill_key === k) || { level: 0, score: 0 };
  const drive = priv.data?.drive_folder_url;

  view.innerHTML = `
    <div class="card-head t-${esc(s.prestige_tier)}">
      <div class="lvl"><b>${esc(s.total_level)}</b><small>Total level</small><br><small>Prestige ${esc(s.prestige_level)}</small></div>
      <div><h1>${esc(s.name)}</h1><div><b>${esc(s.prestige_tier)} tier</b> · ${esc(s.location)}</div></div>
    </div>
    <div class="cur">${(curs.data || []).map(c => `<div><img src="${esc(asset(c.icon))}" alt=""><span><b>${amount(c.key)}</b><small>${esc(c.name)}</small></span></div>`).join('')}</div>
    <div class="grid">
      <div class="panel avatar">${s.avatar_url ? `<img src="${esc(asset(s.avatar_url))}" alt="${esc(s.name)}'s avatar">` : '<p class="muted">No avatar yet</p>'}</div>
      <div class="panel"><h2>Skills</h2>${(skills.data || []).map(k => {
        const v = skillOf(k.key), pct = Math.min(100, v.score / k.max_score * 100);
        return `<div class="skill"><div class="top2"><span style="color:${esc(k.color)}">${esc(k.name)}</span><span>Lv ${v.level} · ${v.score}/${k.max_score}</span></div><div class="bar"><i style="width:${pct}%;background:${esc(k.color)}"></i></div></div>`;
      }).join('')}</div>
      <div class="panel"><h2>Repertoire</h2>${(songs.data || []).length ? `<ul class="songs">${songs.data.map(g => `<li><span><b>${esc(g.title)}</b><br><span class="muted">${esc(g.artist)}</span></span><span class="tag">${esc(g.status)}</span></li>`).join('')}</ul>` : '<p class="muted">No songs yet.</p>'}</div>
      <div class="panel"><h2>Let's practice</h2>${
        drive ? `<a class="drive" href="${esc(drive)}" target="_blank" rel="noopener"><img src="../assets/shared/icon_practice_folder.png" alt="">Open ${own ? 'my' : esc(s.name) + "'s"} practice folder</a>`
              : own ? '<p class="muted">Your practice folder link is on its way.</p>' : '<p class="muted">Practice folders are private to each student.</p>'
      }<p class="muted">Mini-games and adventures arrive here soon.</p></div>
    </div>`;
}

/* ------------------------------------------------------------ studio */

async function studioView() {
  view.innerHTML = '<p class="muted">Loading the studio…</p>';
  const { data } = await sb.from('students').select('id,name,total_level,prestige_tier,avatar_url').order('total_level', { ascending: false });
  view.innerHTML = `<h1>The studio</h1><p style="color:#fff;font-weight:700">Size up the competition. Tap a player to see their skills and songs.</p>
    <div class="studio">${(data || []).map(s => `<a class="panel" href="#student/${encodeURIComponent(s.id)}">
      ${s.avatar_url ? `<img src="${esc(asset(s.avatar_url))}" alt="">` : ''}<b>${esc(s.name)}</b><span>Level ${esc(s.total_level)} · ${esc(s.prestige_tier)}</span></a>`).join('')}</div>`;
}

/* ------------------------------------------------------------ teacher */

async function teacherView(flash = '') {
  const [ro, st, pr] = await Promise.all([
    sb.from('roster').select('*').order('role', { ascending: false }).order('email'),
    sb.from('students').select('id,name').order('name'),
    sb.from('student_private').select('student_id,drive_folder_url')
  ]);
  const students = st.data || [];
  const opts = sel => `<option value="">No student linked</option>` + students.map(s => `<option value="${esc(s.id)}"${s.id === sel ? ' selected' : ''}>${esc(s.name)}</option>`).join('');
  const driveOf = id => (pr.data || []).find(p => p.student_id === id)?.drive_folder_url || '';

  view.innerHTML = `
    <h1>Teacher</h1>
    <div class="panel" style="margin:16px 0">
      <h2>Who can get in</h2>
      <p class="muted">Only emails on this list can open the app. Switch someone off and they're locked out on their next visit.</p>
      <div class="scroll"><table><thead><tr><th>Email</th><th>Student</th><th>Role</th><th>Access</th><th></th></tr></thead><tbody>
      ${(ro.data || []).map(r => `<tr data-e="${esc(r.email)}">
        <td>${esc(r.email)}</td>
        <td><select data-a="link" aria-label="Linked student">${opts(r.student_id)}</select></td>
        <td>${esc(r.role)}</td>
        <td><span class="pill ${r.active ? 'on' : 'offp'}">${r.active ? 'On' : 'Off'}</span>
            ${r.email === me.email ? '' : `<button class="small" data-a="toggle">${r.active ? 'Switch off' : 'Switch on'}</button>`}</td>
        <td>${r.email === me.email ? '<span class="muted">You</span>' : '<button class="small ghost" data-a="del">Remove</button>'}</td>
      </tr>`).join('')}
      </tbody></table></div>
      <form class="row" id="addE" style="margin-top:14px">
        <label>Email<input id="ne" type="email" required placeholder="student@gmail.com"></label>
        <label>Student<select id="ns">${opts('')}</select></label>
        <label>Role<select id="nr"><option value="student">Student</option><option value="teacher">Teacher</option></select></label>
        <button>Add to list</button>
      </form>
    </div>
    <div class="panel">
      <h2>Students</h2>
      <div class="scroll"><table><thead><tr><th>Name</th><th>Practice folder link</th><th></th></tr></thead><tbody>
      ${students.map(s => `<tr data-s="${esc(s.id)}"><td><a href="#student/${encodeURIComponent(s.id)}">${esc(s.name)}</a></td>
        <td><input data-a="drive" value="${esc(driveOf(s.id))}" placeholder="https://drive.google.com/…" aria-label="Drive link for ${esc(s.name)}" style="width:100%"></td>
        <td><button class="small" data-a="savedrive">Save</button></td></tr>`).join('')}
      </tbody></table></div>
      <form class="row" id="addS" style="margin-top:14px">
        <label>New student's first name<input id="sn" required placeholder="Mia"></label>
        <button>Add student</button>
      </form>
    </div>
    <p class="msg" id="tm">${esc(flash)}</p>`;

  const done = async (res, ok) => { if (res.error) $('tm').textContent = 'That did not save: ' + res.error.message; else teacherView(ok); };

  view.querySelectorAll('tr[data-e]').forEach(tr => {
    const email = tr.dataset.e;
    tr.querySelector('[data-a=link]').onchange = async e =>
      done(await sb.from('roster').update({ student_id: e.target.value || null }).eq('email', email), 'Saved.');
    const tg = tr.querySelector('[data-a=toggle]');
    if (tg) tg.onclick = async () => {
      const row = (ro.data || []).find(r => r.email === email);
      done(await sb.from('roster').update({ active: !row.active }).eq('email', email), `${email} switched ${row.active ? 'off' : 'on'}.`);
    };
    const del = tr.querySelector('[data-a=del]');
    if (del) del.onclick = async () => {
      if (del.dataset.sure) return done(await sb.from('roster').delete().eq('email', email), `${email} removed.`);
      del.dataset.sure = '1'; del.textContent = 'Tap again to remove';
    };
  });
  view.querySelectorAll('tr[data-s]').forEach(tr => {
    const id = tr.dataset.s;
    tr.querySelector('[data-a=savedrive]').onclick = async () => {
      const url = tr.querySelector('[data-a=drive]').value.trim();
      done(await sb.from('student_private').upsert({ student_id: id, drive_folder_url: url || null }), 'Practice folder saved.');
    };
  });
  $('addE').onsubmit = async e => {
    e.preventDefault();
    const email = $('ne').value.trim().toLowerCase();
    done(await sb.from('roster').insert({ email, student_id: $('ns').value || null, role: $('nr').value }), `${email} added.`);
  };
  $('addS').onsubmit = async e => {
    e.preventDefault();
    const name = $('sn').value.trim(), id = slug(name);
    if (!id) return;
    done(await sb.from('students').insert({ id, name }), `${name} added. Now add their email above and link it.`);
  };
}

/* ------------------------------------------------------------ start */

async function loadMe() {
  me = null;
  if (!session) return;
  const email = (session.user.email || '').toLowerCase();
  const { data } = await sb.from('roster').select('*').eq('email', email).maybeSingle();
  me = data;
}

$('signout').onclick = async () => { await sb.auth.signOut(); location.hash = ''; };
window.addEventListener('hashchange', route);

sb.auth.onAuthStateChange((event, s) => {
  // run outside the auth callback, as supabase-js recommends
  setTimeout(async () => {
    const changed = (s?.user?.id || null) !== (session?.user?.id || null);
    session = s;
    if (changed || event === 'INITIAL_SESSION') { await loadMe(); route(); }
  }, 0);
});
