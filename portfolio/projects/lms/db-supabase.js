/* Supabase version of the data layer. Active only when config.js has a url and key.
   It offers the same methods as db.js. Permissions are enforced by the database (supabase/schema.sql). */
(function () {
  'use strict';
  const cfg = window.LMS_CONFIG || {};
  if (!cfg.url || !cfg.anonKey) return;
  const base = window.DB;
  const LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
  const empty = () => ({ users: [], courses: [], enrollments: [], attempts: [], submissions: [], posts: [], announcements: [], notes: [] });
  let sb = null, uid = null, mem = empty(), recovery = false;
  const FLAG = 'lms_recovery';
  const setRecovery = on => { recovery = on; try { if (on) sessionStorage.setItem(FLAG, '1'); else sessionStorage.removeItem(FLAG); } catch (e) { /* storage blocked */ } };

  function secretKey(k) {
    if (k.startsWith('sb_secret_')) return true;
    try { return JSON.parse(atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'; } catch (e) { return false; }
  }
  function loadLib() {
    if (window.supabase) return Promise.resolve();
    return new Promise((ok, no) => { const s = document.createElement('script'); s.src = LIB; s.onload = ok; s.onerror = () => no(new Error('Could not load the Supabase library. Check your connection.')); document.head.appendChild(s); });
  }
  /* Raise database errors instead of ignoring them. */
  async function q(request) { const { data, error } = await request; if (error) throw new Error(error.message || 'The server refused that request.'); return data; }
  /* Row level security makes a forbidden update or delete affect zero rows without an error, so check. */
  async function changed(request) { const rows = await q(request.select()); if (!rows || !rows.length) throw new Error('You are not allowed to do that, or it no longer exists.'); return rows; }
  const rpc = (name, args) => q(sb.rpc(name, args));
  async function all(table, ...order) {
    const out = [];
    for (let from = 0; ; from += 1000) {
      let req = sb.from(table).select('*'); order.forEach(c => (req = req.order(c)));
      const rows = await q(req.range(from, from + 999)); out.push(...rows); if (rows.length < 1000) return out;
    }
  }
  const ts = s => new Date(s).getTime();

  async function refresh() {
    if (!uid) { mem = empty(); return; }
    const [users, courses, modules, items, keys, enr, prog, att, sub, posts, ann, notes] = await Promise.all([
      rpc('lms_directory'), all('lms_courses', 'created_at', 'id'), all('lms_modules', 'position', 'id'), all('lms_items', 'position', 'id'), all('lms_quiz_keys', 'item_id'),
      all('lms_enrollments', 'user_id', 'course_id'), all('lms_progress', 'user_id', 'item_id'), all('lms_attempts', 'created_at', 'id'), all('lms_submissions', 'created_at', 'id'),
      all('lms_posts', 'created_at', 'id'), all('lms_announcements', 'created_at', 'id'), all('lms_notes', 'user_id', 'item_id'),
    ]);
    const key = Object.fromEntries(keys.map(k => [k.item_id, k.key]));
    const item = r => ({ id: r.id, type: r.type, title: r.title, body: r.body, videoUrl: r.video_url, minutes: r.type === 'lesson' ? r.minutes : undefined, points: r.points, attempts: r.attempts, position: r.position, due: r.due_on ? String(r.due_on).slice(0, 10) : '',
      questions: (r.questions || []).map(x => ({ ...x, answer: ((key[r.id] || {})[x.id] || {}).answer || [], explain: ((key[r.id] || {})[x.id] || {}).explain || '' })) });
    mem = {
      users,
      courses: courses.map(c => ({ id: c.id, title: c.title, subtitle: c.subtitle, description: c.description, category: c.category, level: c.level, emoji: c.emoji, color: c.color, instructorId: c.instructor_id, published: c.published, passMark: c.pass_mark,
        modules: modules.filter(m => m.course_id === c.id).map(m => ({ id: m.id, title: m.title, position: m.position, items: items.filter(i => i.module_id === m.id).map(item) })) })),
      enrollments: enr.map(e => ({ userId: e.user_id, courseId: e.course_id, at: ts(e.created_at), done: Object.fromEntries(prog.filter(p => p.user_id === e.user_id && p.course_id === e.course_id).map(p => [p.item_id, ts(p.created_at)])) })),
      attempts: att.map(a => ({ id: a.id, userId: a.user_id, courseId: a.course_id, itemId: a.item_id, score: a.score, correct: a.correct, total: a.total, answers: a.answers || {}, at: ts(a.created_at) })),
      submissions: sub.map(s => ({ id: s.id, userId: s.user_id, courseId: s.course_id, itemId: s.item_id, text: s.text, at: ts(s.created_at), grade: s.grade === null ? null : Number(s.grade), feedback: s.feedback })),
      posts: posts.map(p => ({ id: p.id, userId: p.user_id, courseId: p.course_id, itemId: p.item_id, text: p.text, at: ts(p.created_at) })),
      notes: notes.map(n => ({ userId: n.user_id, courseId: n.course_id, itemId: n.item_id, text: n.text, bookmarked: n.bookmarked, at: ts(n.updated_at) })),
      announcements: ann.map(a => ({ id: a.id, userId: a.user_id, courseId: a.course_id, text: a.text, at: ts(a.created_at) })),
    };
  }
  async function enter(user) {
    await rpc('lms_join', { p_name: (user.user_metadata || {}).name || '' });
    uid = user.id; await refresh();
    if (!mem.users.some(u => u.id === uid && u.active)) { await sb.auth.signOut(); uid = null; mem = empty(); throw new Error('This account is disabled.'); }
  }

  const course = id => { const c = mem.courses.find(x => x.id === id); if (!c) throw new Error('Course not found.'); return c; };
  const find = (cid, iid) => { for (const m of course(cid).modules) { const i = m.items.findIndex(x => x.id === iid); if (i >= 0) return { m, i, it: m.items[i] }; } throw new Error('Item not found.'); };
  const nextPos = list => list.reduce((a, x) => Math.max(a, x.position), -1) + 1;
  const columns = { title: 'title', subtitle: 'subtitle', description: 'description', category: 'category', level: 'level', emoji: 'emoji', color: 'color', published: 'published', passMark: 'pass_mark', instructorId: 'instructor_id' };
  const courseRow = p => Object.fromEntries(Object.entries(p).filter(([k]) => columns[k]).map(([k, v]) => [columns[k], v]));
  function itemRow(p) {
    const r = {}; ['type', 'title', 'body', 'minutes', 'points', 'attempts'].forEach(k => { if (p[k] !== undefined) r[k] = p[k]; });
    if (p.videoUrl !== undefined) r.video_url = p.videoUrl;
    if (p.due !== undefined) r.due_on = p.due || null;
    if (p.questions) r.questions = p.questions.map(x => ({ id: x.id, type: x.type, q: x.q, options: x.options }));   // answers are never stored here
    return r;
  }
  const keyOf = questions => Object.fromEntries(questions.map(x => [x.id, { answer: x.answer, explain: x.explain || '' }]));
  const saveKey = (itemId, courseId, questions) => q(sb.from('lms_quiz_keys').upsert({ item_id: itemId, course_id: courseId, key: keyOf(questions) }));
  async function insertItem(courseId, moduleId, item, position) {
    const row = await q(sb.from('lms_items').insert({ ...itemRow(item), course_id: courseId, module_id: moduleId, position }).select().single());
    if (item.type === 'quiz') await saveKey(row.id, courseId, item.questions);
    return row.id;
  }

  window.DB = {
    mode: 'supabase', uid: base.uid, hash: base.hash, defaults: base.defaults,
    get data() { return mem; },
    userId: () => uid,
    refresh,
    async init() {
      if (secretKey(cfg.anonKey)) throw new Error('config.js contains a SECRET key. Remove it, revoke it in Supabase, and use the anon (publishable) key.');
      await loadLib();
      /* Read the address before the library consumes it: a reset link arrives as #...type=recovery */
      const address = String(location.hash || '');
      try { recovery = sessionStorage.getItem(FLAG) === '1'; } catch (e) { /* storage blocked */ }
      if (/type=recovery/.test(address)) setRecovery(true);
      if (/error_code=|error=access_denied/.test(address)) window.DB.notice = 'That email link has expired or was already used. Request a new one.';
      sb = window.supabase.createClient(cfg.url, cfg.anonKey);
      sb.auth.onAuthStateChange(event => { if (event === 'PASSWORD_RECOVERY') setRecovery(true); });
      const { data } = await sb.auth.getSession();
      if (!data.session) setRecovery(false);
      if (data.session) { try { await enter(data.session.user); } catch (e) { await sb.auth.signOut(); uid = null; mem = empty(); } }
      return mem;
    },
    async login(email, password) { const d = await q(sb.auth.signInWithPassword({ email: email.trim(), password })); await enter(d.user); },
    demoLogin() { throw new Error('Demo accounts are not available on the server version.'); },
    async register(name, email, password) {
      const d = await q(sb.auth.signUp({ email: email.trim(), password, options: { data: { name: name.trim() }, emailRedirectTo: location.href.split('#')[0] } }));
      if (!d.session) return { confirm: true };
      await enter(d.user); return {};
    },
    async logout() { setRecovery(false); await sb.auth.signOut(); uid = null; mem = empty(); },
    recovering: () => recovery,
    async requestReset(email) { await q(sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.href.split('#')[0] })); return { sent: true }; },
    async completeReset(code, password) {
      if (!recovery || !uid) throw new Error('Open the reset link from your email first.');
      await q(sb.auth.updateUser({ password })); setRecovery(false);
    },
    async setUser(id, patch) { const u = mem.users.find(x => x.id === id); if (!u) throw new Error('User not found.'); await rpc('lms_admin_set', { p_user: id, p_role: patch.role ?? u.role, p_active: patch.active ?? u.active }); },
    async saveProfile(name, password) { if (name) await rpc('lms_set_name', { p_name: name }); if (password) await q(sb.auth.updateUser({ password })); },

    async enrol(courseId) { await q(sb.from('lms_enrollments').insert({ user_id: uid, course_id: courseId })); },
    async unenrol(courseId) { await changed(sb.from('lms_enrollments').delete().eq('user_id', uid).eq('course_id', courseId)); },
    async setDone(courseId, itemId, done) {
      if (done) await q(sb.from('lms_progress').insert({ user_id: uid, course_id: courseId, item_id: itemId }));
      else await changed(sb.from('lms_progress').delete().eq('user_id', uid).eq('item_id', itemId));
    },
    submitQuiz: (courseId, itemId, answers) => rpc('lms_submit_quiz', { p_item: itemId, p_answers: answers }),
    async submitAssignment(courseId, itemId, text) { await rpc('lms_submit_assignment', { p_item: itemId, p_text: text }); },
    async grade(submissionId, grade, feedback) { await rpc('lms_grade', { p_submission: submissionId, p_grade: grade, p_feedback: feedback }); },
    async addPost(courseId, itemId, text) { await q(sb.from('lms_posts').insert({ user_id: uid, course_id: courseId, item_id: itemId, text })); },
    async deletePost(id) { await changed(sb.from('lms_posts').delete().eq('id', id)); },
    async saveNote(courseId, itemId, patch) {
      const old = mem.notes.find(n => n.userId === uid && n.itemId === itemId) || { text: '', bookmarked: false }, n = { ...old, ...patch };
      const keep = n.text || n.bookmarked;
      if (!keep) await q(sb.from('lms_notes').delete().eq('user_id', uid).eq('item_id', itemId));
      else await q(sb.from('lms_notes').upsert({ user_id: uid, item_id: itemId, course_id: courseId, text: n.text, bookmarked: n.bookmarked, updated_at: new Date().toISOString() }));
      /* keep the local copy current, so a second change made before the next refresh does not undo this one */
      mem.notes = mem.notes.filter(x => !(x.userId === uid && x.itemId === itemId));
      if (keep) mem.notes.push({ userId: uid, courseId, itemId, text: n.text, bookmarked: n.bookmarked, at: Date.now() });
    },
    async announce(courseId, text) { await q(sb.from('lms_announcements').insert({ user_id: uid, course_id: courseId, text })); },

    async createCourse() {
      const c = await q(sb.from('lms_courses').insert({ title: 'Untitled course', instructor_id: uid }).select().single());
      await q(sb.from('lms_modules').insert({ course_id: c.id, title: 'Module 1', position: 0 }));
      return c.id;
    },
    async updateCourse(id, patch) { await changed(sb.from('lms_courses').update(courseRow(patch)).eq('id', id)); },
    async deleteCourse(id) { await changed(sb.from('lms_courses').delete().eq('id', id)); },
    async addModule(cid) { const c = course(cid); await q(sb.from('lms_modules').insert({ course_id: cid, title: 'Module ' + (c.modules.length + 1), position: nextPos(c.modules) })); },
    async renameModule(cid, mid, title) { await changed(sb.from('lms_modules').update({ title }).eq('id', mid)); },
    async deleteModule(cid, mid) { await changed(sb.from('lms_modules').delete().eq('id', mid)); },
    async addItem(cid, mid, item) { const m = course(cid).modules.find(x => x.id === mid); if (!m) throw new Error('Module not found.'); return insertItem(cid, mid, item, nextPos(m.items)); },
    async saveItem(cid, iid, patch) { await changed(sb.from('lms_items').update(itemRow(patch)).eq('id', iid)); if (patch.questions) await saveKey(iid, cid, patch.questions); },
    async deleteItem(cid, iid) { await changed(sb.from('lms_items').delete().eq('id', iid)); },
    async moveItem(cid, iid, delta) {
      const f = find(cid, iid), other = f.m.items[f.i + delta]; if (!other) return;
      await changed(sb.from('lms_items').update({ position: other.position }).eq('id', iid));
      await changed(sb.from('lms_items').update({ position: f.it.position }).eq('id', other.id));
    },
    async loadSamples() {
      for (const s of base.defaults(uid)) {
        const c = await q(sb.from('lms_courses').insert({ ...courseRow(s), instructor_id: uid, published: false }).select().single());
        for (const [mi, m] of s.modules.entries()) {
          const row = await q(sb.from('lms_modules').insert({ course_id: c.id, title: m.title, position: mi }).select().single());
          for (const [ii, it] of m.items.entries()) await insertItem(c.id, row.id, it, ii);
        }
        await changed(sb.from('lms_courses').update({ published: true }).eq('id', c.id));
      }
    },
  };
})();
