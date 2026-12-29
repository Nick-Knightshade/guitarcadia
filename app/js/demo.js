// Test mode: a stand-in for the Supabase client that keeps a sample studio in
// this browser's localStorage. It understands the small set of queries app.js
// uses, and applies the same "who can see what" rules as the real database, so
// flows behave the same when we switch to real logins.
//
// Nothing here is real student data. Reset it any time with resetDemo().

const KEY = 'gc-demo-db-v1';
const SESSION_KEY = 'gc-demo-session';

export const DEMO_ACCOUNTS = [
  { email: 'student@test.guitarcadia', label: 'Test as a student (Nick, test account)' },
  { email: 'teacher@test.guitarcadia', label: 'Test as the teacher' },
  { email: 'switched-off@test.guitarcadia', label: 'Test a student whose access is off' }
];

function seed() {
  const skills = [
    ['chords', 'Chords', '#e2454f'], ['arpeggios', 'Arpeggios', '#5b6fe0'], ['scales', 'Scales', '#4fa968'],
    ['lead', 'Lead', '#57c7dd'], ['theory', 'Theory', '#949494'], ['songs', 'Songs', '#e8c93a'],
    ['singing', 'Singing', '#e08a3a'], ['technique', 'Technique', '#9b5de0'],
    ['songwriting', 'Songwriting', '#d4af37'], ['production', 'Production', '#2f6b3a']
  ].map(([key, name, color], i) => ({ key, name, color, sort: i + 1, max_score: 60 }));
  const avatar = 'assets/students/new/new_avatar.png';
  const students = [
    { id: 'nick-test', name: 'Nick (test)', total_level: 42, prestige_level: 0, prestige_tier: 'iron', avatar_url: avatar, location: 'Default Studio' },
    { id: 'sample-ava', name: 'Ava (sample)', total_level: 87, prestige_level: 1, prestige_tier: 'bronze', avatar_url: avatar, location: 'Default Studio' },
    { id: 'sample-leo', name: 'Leo (sample)', total_level: 18, prestige_level: 0, prestige_tier: 'wood', avatar_url: avatar, location: 'Default Studio' },
    { id: 'sample-off', name: 'Sam (sample, off)', total_level: 5, prestige_level: 0, prestige_tier: 'wood', avatar_url: avatar, location: 'Default Studio' }
  ];
  const rnd = (id, k) => { let h = 0; for (const c of id + k) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
  const student_skills = [];
  students.forEach(s => skills.forEach(k => {
    const r = rnd(s.id, k.key);
    student_skills.push({ student_id: s.id, skill_key: k.key, level: r % Math.max(2, Math.round(s.total_level / 8)), score: r % 60 });
  }));
  const currencies = [
    { key: 'fragments', name: 'Golden Fragments', icon: 'assets/shared/icon_fragments.png', sort: 1 },
    { key: 'chests', name: 'Golden Pick Chests', icon: 'assets/shared/icon_chests.png', sort: 2 },
    { key: 'picks', name: 'Golden Picks', icon: 'assets/shared/icon_picks.png', sort: 3 }
  ];
  const student_currencies = [];
  students.forEach(s => currencies.forEach(c => student_currencies.push({ student_id: s.id, currency_key: c.key, amount: rnd(s.id, c.key) % 25 })));
  let sid = 1;
  const songs = [
    ['nick-test', 'Practice Song One', 'Sample Artist', 'learning'],
    ['nick-test', 'Practice Song Two', 'Sample Artist', 'mastered'],
    ['sample-ava', 'Sample Riff', 'Sample Band', 'mastered'],
    ['sample-leo', 'First Chords Song', 'Sample Band', 'learning']
  ].map(([student_id, title, artist, status], i) => ({ id: sid++, student_id, title, artist, status, sort: i }));
  return {
    students, skills, student_skills, currencies, student_currencies, songs,
    student_private: [{ student_id: 'nick-test', drive_folder_url: 'https://drive.google.com/', teacher_notes: null }],
    roster: [
      { email: 'teacher@test.guitarcadia', student_id: null, role: 'teacher', active: true },
      { email: 'student@test.guitarcadia', student_id: 'nick-test', role: 'student', active: true },
      { email: 'ava@test.guitarcadia', student_id: 'sample-ava', role: 'student', active: true },
      { email: 'leo@test.guitarcadia', student_id: 'sample-leo', role: 'student', active: true },
      { email: 'switched-off@test.guitarcadia', student_id: 'sample-off', role: 'student', active: false }
    ],
    games: [], reward_settings: [{ key: 'skill_max_score', value: 60 }], reward_events: [],
    _seq: 100
  };
}

const KEYS = { students: ['id'], student_private: ['student_id'], roster: ['email'], skills: ['key'], currencies: ['key'],
  student_skills: ['student_id', 'skill_key'], student_currencies: ['student_id', 'currency_key'], songs: ['id'],
  games: ['id'], reward_settings: ['key'], reward_events: ['id'] };

function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.students) return d; } catch (e) { /* fall through */ }
  const d = seed(); save(d); return d;
}
function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* private mode: keep in memory */ } }
export function resetDemo() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }

/* ---- the same access rules as supabase/migrations/001_foundation.sql ---- */
function access(db, email) {
  const r = db.roster.find(x => x.email === email && x.active);
  return { member: !!r, teacher: !!r && r.role === 'teacher', mine: r ? r.student_id : null, email };
}
function canRead(t, row, a) {
  if (t === 'roster') return a.teacher || row.email === a.email;
  if (t === 'student_private' || t === 'reward_events') return a.teacher || (a.member && row.student_id === a.mine);
  return a.member;
}

class Query {
  constructor(client, table) { this.c = client; this.t = table; this.f = []; this.o = []; this.op = 'select'; this.one = false; }
  select() { return this; }
  eq(col, v) { this.f.push(r => String(r[col]) === String(v)); return this; }
  order(col, opt = {}) { this.o.push([col, opt.ascending !== false]); return this; }
  maybeSingle() { this.one = true; return this; }
  insert(v) { this.op = 'insert'; this.v = v; return this; }
  update(v) { this.op = 'update'; this.v = v; return this; }
  upsert(v) { this.op = 'upsert'; this.v = v; return this; }
  delete() { this.op = 'delete'; return this; }
  then(res, rej) { return Promise.resolve().then(() => this.run()).then(res, rej); }
  run() {
    const db = load(), a = access(db, this.c.email()), rows = db[this.t];
    if (!rows) return { data: null, error: { message: 'Unknown table ' + this.t } };
    const match = r => canRead(this.t, r, a) && this.f.every(f => f(r));
    if (this.op === 'select') {
      let out = rows.filter(match);
      for (const [col, asc] of [...this.o].reverse()) out.sort((x, y) => (x[col] > y[col] ? 1 : x[col] < y[col] ? -1 : 0) * (asc ? 1 : -1));
      out = JSON.parse(JSON.stringify(out));
      return { data: this.one ? (out[0] ?? null) : out, error: null };
    }
    if (!a.teacher) return { data: null, error: { message: 'Only the teacher can change this.' } };
    const keys = KEYS[this.t], same = (x, y) => keys.every(k => String(x[k]) === String(y[k]));
    const list = Array.isArray(this.v) ? this.v : [this.v];
    if (this.op === 'insert' || this.op === 'upsert') {
      for (const v of list) {
        const row = { ...v };
        if (keys[0] === 'id' && row.id == null) row.id = ++db._seq;
        const i = rows.findIndex(r => same(r, row));
        if (i >= 0 && this.op === 'insert') return { data: null, error: { message: 'That already exists.' } };
        if (i >= 0) rows[i] = { ...rows[i], ...row }; else rows.push(row);
      }
    } else if (this.op === 'update') {
      rows.forEach((r, i) => { if (match(r)) rows[i] = { ...r, ...this.v }; });
    } else if (this.op === 'delete') {
      db[this.t] = rows.filter(r => !match(r));
    }
    save(db);
    return { data: null, error: null };
  }
}

export function createDemoClient() {
  const listeners = [];
  const read = () => { try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)); } catch (e) { return null; } };
  const emit = (ev, s) => listeners.forEach(fn => fn(ev, s));
  const client = {
    demo: true,
    email: () => (read()?.user?.email || '').toLowerCase(),
    from: t => new Query(client, t),
    auth: {
      getSession: async () => ({ data: { session: read() } }),
      onAuthStateChange(fn) { listeners.push(fn); setTimeout(() => fn('INITIAL_SESSION', read()), 0); return { data: { subscription: { unsubscribe() {} } } }; },
      async signInWithOAuth({ options }) {
        const s = { user: { id: options.email, email: options.email } };
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)); emit('SIGNED_IN', s); return { error: null };
      },
      async signOut() { sessionStorage.removeItem(SESSION_KEY); emit('SIGNED_OUT', null); return { error: null }; }
    }
  };
  return client;
}
