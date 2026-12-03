/* LearnHub LMS: hash router, views and actions. Data lives in db.js. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const D = () => DB.data;
  const date = t => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  let me = null, quizResult = null;

  /* ---------- queries ---------- */
  const user = id => D().users.find(u => u.id === id);
  const course = id => D().courses.find(c => c.id === id);
  const items = c => c.modules.flatMap(m => m.items);
  const enrol = (uid, cid) => D().enrollments.find(e => e.userId === uid && e.courseId === cid);
  const attemptsOf = (uid, itemId) => D().attempts.filter(a => a.userId === uid && a.itemId === itemId);
  const best = (uid, itemId) => { const a = attemptsOf(uid, itemId); return a.length ? Math.max(...a.map(x => x.score)) : null; };
  const submission = (uid, itemId) => D().submissions.find(s => s.userId === uid && s.itemId === itemId);
  function isDone(c, uid, it) {
    const e = enrol(uid, c.id); if (!e) return false;
    if (it.type === 'quiz') { const b = best(uid, it.id); return b !== null && b >= c.passMark; }
    if (it.type === 'assignment') { const s = submission(uid, it.id); return !!s && s.grade !== null && (s.grade / it.points) * 100 >= c.passMark; }
    return !!e.done[it.id];
  }
  const progress = (c, uid) => { const all = items(c); return all.length ? Math.round((100 * all.filter(i => isDone(c, uid, i)).length) / all.length) : 0; };
  function courseScore(c, uid) {
    const parts = items(c).map(i => { if (i.type === 'quiz') return best(uid, i.id); if (i.type === 'assignment') { const s = submission(uid, i.id); return s && s.grade !== null ? (100 * s.grade) / i.points : null; } return null; }).filter(x => x !== null);
    return parts.length ? Math.round(parts.reduce((a, b) => a + b, 0) / parts.length) : null;
  }
  const canTeach = c => me && (me.role === 'admin' || (me.role === 'instructor' && c.instructorId === me.id));
  const myTeaching = () => D().courses.filter(canTeach);
  const pending = () => D().submissions.filter(s => s.grade === null && course(s.courseId) && canTeach(course(s.courseId)));

  /* ---------- helpers ---------- */
  function toast(msg, bad) { $$('.toast').forEach(t => t.remove()); const t = document.createElement('div'); t.className = 'toast' + (bad ? ' bad' : ''); t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 3200); }
  function persist(msg) { if (!DB.save()) toast('Could not save: browser storage is full or blocked. Changes will be lost on reload.', true); else if (msg) toast(msg); }
  const go = h => { if (location.hash === h) render(); else location.hash = h; };
  function md(src) {
    return String(src || '').split(/```/).map((part, i) => {
      if (i % 2) return `<pre><code>${esc(part.replace(/^\n/, '').replace(/\n$/, ''))}</code></pre>`;
      let html = '', list = false;
      part.split('\n').forEach(line => {
        const inline = t => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
        if (/^- /.test(line)) { if (!list) { html += '<ul>'; list = true; } html += `<li>${inline(line.slice(2))}</li>`; return; }
        if (list) { html += '</ul>'; list = false; }
        if (/^## /.test(line)) html += `<h2>${inline(line.slice(3))}</h2>`; else if (line.trim()) html += `<p>${inline(line)}</p>`;
      });
      return html + (list ? '</ul>' : '');
    }).join('');
  }
  const bar = p => `<div class="bar" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%"></i></div>`;
  const stat = (v, l) => `<div class="card stat"><b>${esc(v)}</b><span>${esc(l)}</span></div>`;
  const empty = t => `<div class="card muted">${t}</div>`;
  const icon = t => ({ lesson: '📄', quiz: '❓', assignment: '📝' }[t]);

  function courseCard(c) {
    const e = enrol(me.id, c.id), n = items(c).length, p = e ? progress(c, me.id) : 0;
    return `<a class="card course" href="#/course/${c.id}"><div class="thumb" style="background:linear-gradient(135deg,${esc(c.color)},#111633)">${esc(c.emoji)}</div><div class="body">
      <div class="row"><span class="tag">${esc(c.category)}</span><span class="tag">${esc(c.level)}</span>${c.published ? '' : '<span class="tag warn">Draft</span>'}</div>
      <h3>${esc(c.title)}</h3><div class="small">${esc(c.subtitle)}</div>
      <div class="small" style="margin-top:auto">${n} item${n === 1 ? '' : 's'} · ${esc((user(c.instructorId) || {}).name || 'Unknown')}</div>${e ? bar(p) + `<div class="small">${p}% complete</div>` : ''}</div></a>`;
  }

  /* ---------- views ---------- */
  const V = {};
  V.login = () => `<div class="login"><div class="card">
    <div class="brand"><i>🎓</i>LearnHub LMS</div>
    <form data-form="login"><label class="f">Email<input type="email" name="email" required autocomplete="username"/></label>
    <label class="f">Password<input type="password" name="password" required autocomplete="current-password"/></label>
    <button class="btn primary" style="width:100%">Sign in</button></form>
    <div class="small" style="margin:1rem 0 .4rem">Explore with a demo account:</div>
    <div class="row"><button class="btn sm" data-act="demo" data-id="u_student">Student</button><button class="btn sm" data-act="demo" data-id="u_teach">Instructor</button><button class="btn sm" data-act="demo" data-id="u_admin">Admin</button></div>
    <details class="edit" style="margin-top:1rem"><summary>Create a student account</summary><form data-form="register">
      <label class="f">Full name<input type="text" name="name" required maxlength="60"/></label><label class="f">Email<input type="email" name="email" required maxlength="80"/></label>
      <label class="f">Password (6+ characters)<input type="password" name="password" required minlength="6" autocomplete="new-password"/></label><button class="btn">Create account</button></form></details>
    <div class="notice" style="margin-top:.8rem">Portfolio demo: accounts and data are stored only in your browser. Do not use a real password. <a href="../../index.html#projects" style="color:var(--a2)">Back to portfolio</a></div>
  </div></div>`;

  V.dashboard = () => {
    if (me.role === 'student') {
      const mine = D().enrollments.filter(e => e.userId === me.id).map(e => course(e.courseId)).filter(Boolean);
      const done = mine.filter(c => progress(c, me.id) === 100);
      const news = D().announcements.filter(a => mine.some(c => c.id === a.courseId)).sort((a, b) => b.at - a.at).slice(0, 4);
      const next = mine.map(c => ({ c, it: items(c).find(i => !isDone(c, me.id, i)) })).find(x => x.it);
      return `<div class="head"><div><h1>Welcome back, ${esc(me.name)}</h1><div class="muted">Pick up where you left off.</div></div>${next ? `<a class="btn primary" href="#/learn/${next.c.id}/${next.it.id}">Continue: ${esc(next.it.title)}</a>` : ''}</div>
        <div class="grid g4">${stat(mine.length, 'Enrolled')}${stat(done.length, 'Completed')}${stat(mine.length ? Math.round(mine.reduce((a, c) => a + progress(c, me.id), 0) / mine.length) + '%' : '0%', 'Average progress')}${stat(done.length, 'Certificates')}</div>
        <h2 style="margin-top:1.4rem">My courses</h2>${mine.length ? `<div class="grid g3">${mine.map(courseCard).join('')}</div>` : empty('You have not enrolled yet. <a href="#/courses" style="color:var(--a2)">Browse the catalogue</a>.')}
        ${news.length ? `<h2 style="margin-top:1.4rem">Announcements</h2><div class="card">${news.map(a => `<div class="post"><b>${esc(course(a.courseId).title)}</b> <span class="small">${date(a.at)}</span><div>${esc(a.text)}</div></div>`).join('')}</div>` : ''}`;
    }
    const cs = myTeaching(), ids = new Set(cs.map(c => c.id)), en = D().enrollments.filter(e => ids.has(e.courseId)), at = D().attempts.filter(a => ids.has(a.courseId));
    return `<div class="head"><div><h1>${me.role === 'admin' ? 'Platform overview' : 'Teaching overview'}</h1><div class="muted">Signed in as ${esc(me.name)}</div></div><a class="btn primary" href="#/teach">Manage courses</a></div>
      <div class="grid g4">${stat(cs.length, 'Courses')}${stat(new Set(en.map(e => e.userId)).size, 'Learners')}${stat(en.length, 'Enrolments')}${stat(pending().length, 'To grade')}${stat(at.length ? Math.round(at.reduce((a, x) => a + x.score, 0) / at.length) + '%' : '–', 'Average quiz score')}</div>
      <div class="card scrollx" style="margin-top:1rem"><h2>Course performance</h2><table><tr><th>Course</th><th>Status</th><th>Enrolled</th><th>Average progress</th><th>Completed</th></tr>${cs.map(c => { const e = D().enrollments.filter(x => x.courseId === c.id), p = e.map(x => progress(c, x.userId)); return `<tr><td><a href="#/gradebook/${c.id}">${esc(c.title)}</a></td><td><span class="tag ${c.published ? 'good' : 'warn'}">${c.published ? 'Published' : 'Draft'}</span></td><td>${e.length}</td><td style="min-width:130px">${p.length ? Math.round(p.reduce((a, b) => a + b, 0) / p.length) : 0}%${bar(p.length ? Math.round(p.reduce((a, b) => a + b, 0) / p.length) : 0)}</td><td>${p.filter(x => x === 100).length}</td></tr>`; }).join('') || '<tr><td colspan="5" class="muted">No courses yet.</td></tr>'}</table></div>`;
  };

  V.courses = () => {
    const cats = [...new Set(D().courses.filter(c => c.published).map(c => c.category))];
    setTimeout(filterCourses, 0);
    return `<div class="head"><h1>Course catalogue</h1><div class="row"><input type="text" id="fq" placeholder="Search courses" style="width:200px" aria-label="Search courses"/><select id="fc" style="width:auto" aria-label="Category"><option value="">All categories</option>${cats.map(c => `<option>${esc(c)}</option>`).join('')}</select></div></div><div class="grid g3" id="catalog"></div>`;
  };
  function filterCourses() {
    const box = $('#catalog'); if (!box) return; const q = $('#fq').value.toLowerCase(), cat = $('#fc').value;
    const list = D().courses.filter(c => c.published && (!cat || c.category === cat) && (c.title + ' ' + c.subtitle + ' ' + c.description).toLowerCase().includes(q));
    box.innerHTML = list.map(courseCard).join('') || '<div class="muted">No course matches.</div>';
  }

  V.course = id => {
    const c = course(id); if (!c || (!c.published && !canTeach(c))) return empty('Course not found.');
    const e = enrol(me.id, c.id), p = e ? progress(c, me.id) : 0, all = items(c);
    const news = D().announcements.filter(a => a.courseId === c.id).sort((a, b) => b.at - a.at);
    const next = all.find(i => !isDone(c, me.id, i)) || all[0];
    return `<div class="head"><div><div class="row"><span class="tag">${esc(c.category)}</span><span class="tag">${esc(c.level)}</span></div><h1>${esc(c.emoji)} ${esc(c.title)}</h1><div class="muted">${esc(c.subtitle)}</div></div>
      <div class="row">${canTeach(c) ? `<a class="btn" href="#/edit/${c.id}">Edit course</a>` : ''}${me.role === 'student' ? (e ? `${next ? `<a class="btn primary" href="#/learn/${c.id}/${next.id}">${p ? 'Continue' : 'Start course'}</a>` : ''}${p === 100 ? `<a class="btn" href="#/certificate/${c.id}">Certificate</a>` : ''}<button class="btn danger" data-act="unenrol" data-id="${c.id}">Leave</button>` : `<button class="btn primary" data-act="enrol" data-id="${c.id}">Enrol in this course</button>`) : ''}</div></div>
      <div class="grid g2"><div><div class="card"><h2>About</h2><p>${esc(c.description)}</p><p class="small" style="margin-top:.7rem">Instructor: ${esc((user(c.instructorId) || {}).name)} · Pass mark ${c.passMark}%</p></div>
      ${news.length ? `<div class="card"><h2>Announcements</h2>${news.map(a => `<div class="post"><span class="small">${date(a.at)}</span><div>${esc(a.text)}</div></div>`).join('')}</div>` : ''}</div>
      <div class="card outline">${e ? `<h2>Your progress: ${p}%</h2>${bar(p)}` : '<h2>Contents</h2>'}${c.modules.map(m => `<div class="m">${esc(m.title)}</div>${m.items.map(i => { const d = isDone(c, me.id, i), inner = `<span class="st">${d ? '✓' : ''}</span><span class="t">${icon(i.type)} ${esc(i.title)}</span>${i.minutes ? `<span class="small">${i.minutes} min</span>` : ''}`; return e || canTeach(c) ? `<a class="it ${d ? 'done' : ''}" href="#/learn/${c.id}/${i.id}">${inner}</a>` : `<div class="it">${inner}</div>`; }).join('')}`).join('') || '<p class="muted">No content yet.</p>'}</div></div>`;
  };

  V.learn = (cid, iid) => {
    const c = course(cid); if (!c) return empty('Course not found.');
    const e = enrol(me.id, c.id); if (!e && !canTeach(c)) return empty(`Enrol first. <a href="#/course/${c.id}" style="color:var(--a2)">Go to the course page</a>.`);
    const all = items(c), idx = all.findIndex(i => i.id === iid), it = all[idx]; if (!it) return empty('Item not found.');
    const prev = all[idx - 1], next = all[idx + 1], done = isDone(c, me.id, it), student = me.role === 'student' && !!e;
    let body = '';
    if (it.type === 'lesson') {
      body = `${it.videoUrl && /^https:\/\//i.test(it.videoUrl) ? `<p><a class="btn" href="${esc(it.videoUrl)}" target="_blank" rel="noopener noreferrer">▶ Watch the video (opens a new tab)</a></p>` : ''}<div class="prose">${md(it.body)}</div>
        ${student ? `<div class="row" style="margin-top:1.2rem"><button class="btn ${done ? '' : 'primary'}" data-act="complete" data-id="${it.id}" data-c="${c.id}">${done ? '✓ Completed (undo)' : 'Mark as complete'}</button></div>` : ''}`;
    } else if (it.type === 'quiz') {
      const used = attemptsOf(me.id, it.id).length, left = Math.max(0, it.attempts - used), b = best(me.id, it.id), r = quizResult && quizResult.itemId === it.id && quizResult.userId === me.id ? quizResult : null;
      const head = `<p class="muted">${it.questions.length} questions · pass mark ${c.passMark}% · ${it.attempts} attempts allowed${student ? ` · ${left} left${b !== null ? ` · best ${b}%` : ''}` : ' · preview only'}</p>`;
      if (r) body = head + `<h2>You scored ${r.score}% (${r.correct}/${r.total}) <span class="tag ${r.score >= c.passMark ? 'good' : 'bad'}">${r.score >= c.passMark ? 'Passed' : 'Not passed'}</span></h2>` + it.questions.map((q, n) => `<div class="q"><h3>${n + 1}. ${esc(q.q)}</h3>${q.options.map((o, k) => { const chosen = (r.answers[q.id] || []).includes(k); const reveal = r.score >= c.passMark || left === 0; return `<div class="opt ${chosen ? (q.answer.includes(k) ? 'right' : 'wrong') : reveal && q.answer.includes(k) ? 'right' : ''}"><span>${chosen ? '●' : '○'}</span><span>${esc(o)}</span></div>`; }).join('')}${r.score >= c.passMark || left === 0 ? `<div class="small" style="margin-top:.4rem">${md(q.explain)}</div>` : ''}</div>`).join('') + (r.score < c.passMark && left > 0 ? `<p class="small">Correct answers are shown once you pass or use all attempts.</p><button class="btn primary" data-act="retry">Try again</button>` : '');
      else if (student && left === 0) body = head + `<p>You have used all attempts. Best score: <b>${b}%</b>.</p>`;
      else body = head + `<form data-form="quiz" data-c="${c.id}" data-id="${it.id}">${it.questions.map((q, n) => `<fieldset class="q"><legend><b>${n + 1}.</b> ${esc(q.q)} ${q.type === 'multi' ? '<span class="tag">choose all that apply</span>' : ''}</legend>${q.options.map((o, k) => `<label class="opt"><input type="${q.type === 'multi' ? 'checkbox' : 'radio'}" name="${q.id}" value="${k}"/><span>${esc(o)}</span></label>`).join('')}</fieldset>`).join('')}${student ? '<button class="btn primary">Submit quiz</button>' : ''}</form>`;
    } else {
      const s = submission(me.id, it.id);
      body = `<div class="prose">${md(it.body)}</div><p class="small">Worth ${it.points} points · pass mark ${c.passMark}%</p>` + (student ? `${s && s.grade !== null ? `<div class="notice" style="margin:.8rem 0"><b>Graded: ${s.grade}/${it.points}</b><br/>${esc(s.feedback || 'No written feedback.')}</div>` : s ? '<p><span class="tag warn">Submitted, waiting for grade</span></p>' : ''}
        <form data-form="submit" data-c="${c.id}" data-id="${it.id}"><label class="f">Your answer<textarea name="text" required maxlength="8000" style="min-height:180px">${esc(s ? s.text : '')}</textarea></label><button class="btn primary">${s ? 'Resubmit' : 'Submit'}</button>${s && s.grade !== null ? ' <span class="small">Resubmitting clears the current grade.</span>' : ''}</form>` : '');
    }
    const posts = D().posts.filter(p => p.itemId === it.id).sort((a, b) => a.at - b.at);
    return `<div class="head"><div><a class="small" href="#/course/${c.id}">← ${esc(c.title)}</a><h1>${icon(it.type)} ${esc(it.title)}</h1></div>${done ? '<span class="tag good">Completed</span>' : ''}</div>
      <div class="grid g2"><div><div class="card">${body}<div class="row" style="justify-content:space-between;margin-top:1.4rem">${prev ? `<a class="btn" href="#/learn/${c.id}/${prev.id}">← Previous</a>` : '<span></span>'}${next ? `<a class="btn" href="#/learn/${c.id}/${next.id}">Next →</a>` : e && progress(c, me.id) === 100 ? `<a class="btn primary" href="#/certificate/${c.id}">Get certificate</a>` : ''}</div></div>
      <div class="card"><h2>Discussion (${posts.length})</h2>${posts.map(p => { const u = user(p.userId) || {}; return `<div class="post"><b>${esc(u.name)}</b> ${u.role !== 'student' ? `<span class="tag">${esc(u.role)}</span>` : ''} <span class="small">${date(p.at)}</span> ${p.userId === me.id || canTeach(c) ? `<button class="btn sm danger" data-act="delpost" data-id="${p.id}">Delete</button>` : ''}<div>${esc(p.text)}</div></div>`; }).join('') || '<p class="muted">No questions yet.</p>'}
      <form data-form="post" data-c="${c.id}" data-id="${it.id}" style="margin-top:.7rem"><textarea name="text" required maxlength="1000" placeholder="Ask a question or reply" style="min-height:70px" aria-label="Your post"></textarea><button class="btn sm" style="margin-top:.4rem">Post</button></form></div></div>
      <div class="card outline">${e ? `<h3>${progress(c, me.id)}% complete</h3>${bar(progress(c, me.id))}` : '<h3>Preview</h3>'}${c.modules.map(m => `<div class="m">${esc(m.title)}</div>${m.items.map(i => `<a class="it ${isDone(c, me.id, i) ? 'done' : ''} ${i.id === it.id ? 'on' : ''}" href="#/learn/${c.id}/${i.id}"><span class="st">${isDone(c, me.id, i) ? '✓' : ''}</span><span class="t">${esc(i.title)}</span></a>`).join('')}`).join('')}</div></div>`;
  };

  V.certificates = () => {
    const done = D().enrollments.filter(e => e.userId === me.id).map(e => course(e.courseId)).filter(c => c && progress(c, me.id) === 100);
    return `<div class="head"><h1>My certificates</h1></div>${done.length ? `<div class="grid g3">${done.map(c => `<div class="card"><h3>${esc(c.emoji)} ${esc(c.title)}</h3><p class="small">Score ${courseScore(c, me.id) ?? '–'}%</p><a class="btn primary sm" href="#/certificate/${c.id}">View</a></div>`).join('')}</div>` : empty('Finish every lesson, pass the quizzes and get your assignments graded to earn a certificate.')}`;
  };
  const certId = (c, uid) => { let h = 2166136261; for (const ch of c.id + uid) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return 'LH-' + (h >>> 0).toString(36).toUpperCase().padStart(7, '0'); };
  V.certificate = cid => {
    const c = course(cid); if (!c || !enrol(me.id, cid) || progress(c, me.id) !== 100) return empty('This certificate is not earned yet.');
    setTimeout(() => drawCert(c), 0);
    return `<div class="head"><h1>Certificate</h1><div class="row"><button class="btn primary" data-act="dlcert">Download PNG</button></div></div><div class="card"><canvas id="cert" class="cert" width="1400" height="990" aria-label="Certificate of completion"></canvas><p class="small" style="margin-top:.6rem">Demonstration certificate from a portfolio project. It is not an accredited qualification.</p></div>`;
  };
  function drawCert(c) {
    const cv = $('#cert'); if (!cv) return; const x = cv.getContext('2d'), W = 1400, H = 990;
    x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, W, H); x.strokeStyle = '#3b2f8f'; x.lineWidth = 14; x.strokeRect(35, 35, W - 70, H - 70); x.lineWidth = 2; x.strokeRect(60, 60, W - 120, H - 120);
    const t = (text, y, font, color) => { x.font = font; x.fillStyle = color || '#1c1a3a'; x.textAlign = 'center'; x.fillText(text, W / 2, y, W - 220); };
    t('LearnHub LMS · DEMONSTRATION', 150, '600 26px system-ui', '#6b63a8'); t('Certificate of Completion', 270, '700 70px Georgia'); t('This certifies that', 370, '30px Georgia', '#555');
    t(me.name, 460, 'italic 700 64px Georgia', '#3b2f8f'); t('has completed the course', 540, '30px Georgia', '#555'); t(c.title, 625, '700 46px Georgia');
    const s = courseScore(c, me.id); t(`${s !== null ? 'Average assessment score ' + s + '%  ·  ' : ''}Issued ${date(Date.now())}`, 710, '26px system-ui', '#555');
    t(`Instructor: ${(user(c.instructorId) || {}).name || ''}`, 810, '26px system-ui'); t(`Certificate ID ${certId(c, me.id)} · not an accredited qualification`, 900, '20px ui-monospace,monospace', '#777');
  }

  V.teach = () => `<div class="head"><h1>Manage courses</h1><button class="btn primary" data-act="newcourse">+ New course</button></div>
    ${myTeaching().length ? `<div class="card scrollx"><table><tr><th>Course</th><th>Status</th><th>Items</th><th>Enrolled</th><th></th></tr>${myTeaching().map(c => `<tr><td>${esc(c.emoji)} <b>${esc(c.title)}</b><div class="small">${esc((user(c.instructorId) || {}).name)}</div></td><td><span class="tag ${c.published ? 'good' : 'warn'}">${c.published ? 'Published' : 'Draft'}</span></td><td>${items(c).length}</td><td>${D().enrollments.filter(e => e.courseId === c.id).length}</td><td><div class="row"><a class="btn sm" href="#/edit/${c.id}">Edit</a><a class="btn sm" href="#/gradebook/${c.id}">Gradebook</a><button class="btn sm" data-act="publish" data-id="${c.id}">${c.published ? 'Unpublish' : 'Publish'}</button><button class="btn sm danger" data-act="delcourse" data-id="${c.id}">Delete</button></div></td></tr>`).join('')}</table></div>` : empty('No courses yet. Create your first one.')}`;

  const qText = qs => qs.map(q => `? ${q.q}\n${q.options.map((o, k) => `${q.answer.includes(k) ? '*' : '-'} ${o}`).join('\n')}${q.explain ? '\n= ' + q.explain : ''}`).join('\n\n');
  function parseQuestions(text) {
    const out = [];
    text.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).forEach((block, n) => {
      const lines = block.split('\n').map(l => l.trim()).filter(Boolean), q = { id: DB.uid('q'), q: '', options: [], answer: [], explain: '' };
      lines.forEach(l => { if (l.startsWith('?')) q.q = l.slice(1).trim(); else if (l.startsWith('*')) { q.answer.push(q.options.length); q.options.push(l.slice(1).trim()); } else if (l.startsWith('-')) q.options.push(l.slice(1).trim()); else if (l.startsWith('=')) q.explain = l.slice(1).trim(); });
      if (!q.q || q.options.length < 2 || !q.answer.length) throw new Error(`Question ${n + 1} needs a "?" line, at least two options, and at least one option marked "*".`);
      q.type = q.answer.length > 1 ? 'multi' : 'single'; out.push(q);
    });
    if (!out.length) throw new Error('Add at least one question.');
    return out;
  }
  V.edit = id => {
    const c = course(id); if (!c || !canTeach(c)) return empty('You cannot edit this course.');
    const teachers = D().users.filter(u => u.role !== 'student' && u.active);
    return `<div class="head"><div><a class="small" href="#/teach">← All courses</a><h1>Edit: ${esc(c.title)}</h1></div><div class="row"><a class="btn" href="#/course/${c.id}">Preview</a><button class="btn primary" data-act="publish" data-id="${c.id}">${c.published ? 'Unpublish' : 'Publish'}</button></div></div>
      <div class="grid g2"><div class="card"><h2>Content</h2>${c.modules.map(m => `<div class="card" style="margin-bottom:.8rem"><form data-form="module" data-c="${c.id}" data-id="${m.id}" class="row" style="flex-wrap:nowrap"><input type="text" name="title" value="${esc(m.title)}" required maxlength="80" aria-label="Module title"/><button class="btn sm">Rename</button><button type="button" class="btn sm danger" data-act="delmodule" data-c="${c.id}" data-id="${m.id}">Delete</button></form>
        ${m.items.map((i, n) => `<details class="edit" id="d-${i.id}" style="margin-top:.55rem"><summary>${icon(i.type)} ${esc(i.title)}</summary><form data-form="item" data-c="${c.id}" data-id="${i.id}"><label class="f">Title<input type="text" name="title" value="${esc(i.title)}" required maxlength="100"/></label>
          ${i.type === 'lesson' ? `<label class="f">Minutes<input type="number" name="minutes" min="1" max="600" value="${i.minutes || 5}"/></label><label class="f">Video link (optional, https)<input type="url" name="videoUrl" value="${esc(i.videoUrl || '')}"/></label><label class="f">Lesson text (## heading, - list, \`code\`, **bold**, \`\`\` blocks)<textarea name="body" style="min-height:200px">${esc(i.body)}</textarea></label>` : ''}
          ${i.type === 'quiz' ? `<label class="f">Attempts allowed<input type="number" name="attempts" min="1" max="20" value="${i.attempts}"/></label><label class="f">Questions: "?" question, "*" correct option, "-" wrong option, "=" explanation, blank line between questions<textarea name="questions" style="min-height:220px">${esc(qText(i.questions))}</textarea></label>` : ''}
          ${i.type === 'assignment' ? `<label class="f">Points<input type="number" name="points" min="1" max="1000" value="${i.points}"/></label><label class="f">Instructions<textarea name="body">${esc(i.body)}</textarea></label>` : ''}
          <div class="row"><button class="btn sm primary">Save</button><button type="button" class="btn sm" data-act="move" data-d="-1" data-c="${c.id}" data-id="${i.id}" ${n === 0 ? 'disabled' : ''}>↑</button><button type="button" class="btn sm" data-act="move" data-d="1" data-c="${c.id}" data-id="${i.id}" ${n === m.items.length - 1 ? 'disabled' : ''}>↓</button><button type="button" class="btn sm danger" data-act="delitem" data-c="${c.id}" data-id="${i.id}">Delete</button></div></form></details>`).join('')}
        <div class="row" style="margin-top:.6rem"><button class="btn sm" data-act="additem" data-t="lesson" data-c="${c.id}" data-id="${m.id}">+ Lesson</button><button class="btn sm" data-act="additem" data-t="quiz" data-c="${c.id}" data-id="${m.id}">+ Quiz</button><button class="btn sm" data-act="additem" data-t="assignment" data-c="${c.id}" data-id="${m.id}">+ Assignment</button></div></div>`).join('')}
        <button class="btn" data-act="addmodule" data-c="${c.id}">+ Add module</button></div>
      <div><div class="card"><h2>Details</h2><form data-form="course" data-id="${c.id}"><label class="f">Title<input type="text" name="title" value="${esc(c.title)}" required maxlength="90"/></label><label class="f">Subtitle<input type="text" name="subtitle" value="${esc(c.subtitle)}" maxlength="120"/></label><label class="f">Description<textarea name="description" maxlength="1000">${esc(c.description)}</textarea></label>
        <label class="f">Category<input type="text" name="category" value="${esc(c.category)}" required maxlength="40"/></label><label class="f">Level<select name="level">${['Beginner', 'Intermediate', 'Advanced'].map(l => `<option ${l === c.level ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="f">Pass mark (%)<input type="number" name="passMark" min="1" max="100" value="${c.passMark}"/></label><label class="f">Icon (emoji)<input type="text" name="emoji" value="${esc(c.emoji)}" maxlength="4"/></label>
        ${me.role === 'admin' ? `<label class="f">Instructor<select name="instructorId">${teachers.map(u => `<option value="${u.id}" ${u.id === c.instructorId ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></label>` : ''}<button class="btn primary">Save details</button></form></div>
        <div class="card"><h2>Post an announcement</h2><form data-form="announce" data-c="${c.id}"><textarea name="text" required maxlength="600" style="min-height:70px" aria-label="Announcement"></textarea><button class="btn sm" style="margin-top:.4rem">Publish to learners</button></form></div></div></div>`;
  };

  V.grading = () => {
    if (me.role === 'student') return empty('Not available.');
    const list = D().submissions.filter(s => course(s.courseId) && canTeach(course(s.courseId))).sort((a, b) => (a.grade === null) === (b.grade === null) ? b.at - a.at : a.grade === null ? -1 : 1);
    return `<div class="head"><h1>Grading</h1><span class="tag ${pending().length ? 'warn' : 'good'}">${pending().length} waiting</span></div>${list.map(s => { const c = course(s.courseId), it = items(c).find(i => i.id === s.itemId); if (!it) return ''; return `<div class="card"><div class="row" style="justify-content:space-between"><div><b>${esc((user(s.userId) || {}).name)}</b> · ${esc(it.title)}<div class="small">${esc(c.title)} · ${date(s.at)}</div></div>${s.grade === null ? '<span class="tag warn">Waiting</span>' : `<span class="tag good">${s.grade}/${it.points}</span>`}</div><pre class="sub" style="margin:.7rem 0">${esc(s.text)}</pre>
      <form data-form="grade" data-id="${s.id}" class="grid" style="grid-template-columns:110px minmax(0,1fr) auto;gap:.5rem;align-items:start"><input type="number" name="grade" min="0" max="${it.points}" required placeholder="/ ${it.points}" value="${s.grade === null ? '' : s.grade}" aria-label="Grade"/><input type="text" name="feedback" maxlength="600" placeholder="Feedback to the learner" value="${esc(s.feedback)}" aria-label="Feedback"/><button class="btn primary">Save</button></form></div>`; }).join('') || empty('No submissions yet.')}`;
  };

  function gradeRows(c) {
    const graded = items(c).filter(i => i.type !== 'lesson');
    const rows = D().enrollments.filter(e => e.courseId === c.id).map(e => { const u = user(e.userId) || {}; return { name: u.name, email: u.email, progress: progress(c, e.userId), marks: graded.map(i => { if (i.type === 'quiz') { const b = best(e.userId, i.id); return b === null ? '' : b; } const s = submission(e.userId, i.id); return s && s.grade !== null ? Math.round((100 * s.grade) / i.points) : ''; }), total: courseScore(c, e.userId) }; });
    return { graded, rows };
  }
  V.gradebook = id => {
    const c = course(id); if (!c || !canTeach(c)) return empty('Not available.');
    const { graded, rows } = gradeRows(c);
    return `<div class="head"><div><a class="small" href="#/teach">← All courses</a><h1>Gradebook: ${esc(c.title)}</h1></div><button class="btn" data-act="csv" data-id="${c.id}">Export CSV</button></div><div class="card scrollx"><table><tr><th>Learner</th><th>Progress</th>${graded.map(i => `<th>${esc(i.title)} (%)</th>`).join('')}<th>Average</th></tr>${rows.map(r => `<tr><td><b>${esc(r.name)}</b><div class="small">${esc(r.email)}</div></td><td>${r.progress}%</td>${r.marks.map(m => `<td>${m === '' ? '<span class="muted">–</span>' : m}</td>`).join('')}<td><b>${r.total ?? '–'}</b></td></tr>`).join('') || `<tr><td colspan="${graded.length + 3}" class="muted">Nobody is enrolled.</td></tr>`}</table></div>`;
  };

  V.users = () => me.role !== 'admin' ? empty('Admins only.') : `<div class="head"><h1>Users</h1><span class="tag">${D().users.length} accounts</span></div><div class="card scrollx"><table><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr>${D().users.map(u => `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td><select data-change="role" data-id="${u.id}" ${u.id === me.id ? 'disabled' : ''} aria-label="Role">${['student', 'instructor', 'admin'].map(r => `<option ${r === u.role ? 'selected' : ''}>${r}</option>`).join('')}</select></td><td><span class="tag ${u.active ? 'good' : 'bad'}">${u.active ? 'Active' : 'Disabled'}</span></td><td>${u.id === me.id ? '<span class="small">you</span>' : `<button class="btn sm" data-act="toggle" data-id="${u.id}">${u.active ? 'Disable' : 'Enable'}</button>`}</td></tr>`).join('')}</table></div>
    <div class="card"><h2>Add a user</h2><form data-form="adduser" class="grid g4"><input type="text" name="name" required placeholder="Full name" aria-label="Full name"/><input type="email" name="email" required placeholder="Email" aria-label="Email"/><input type="password" name="password" required minlength="6" placeholder="Temporary password" autocomplete="new-password" aria-label="Temporary password"/><select name="role" aria-label="Role"><option>student</option><option>instructor</option><option>admin</option></select><button class="btn primary">Add user</button></form></div>
    <div class="card"><h2>Data</h2><div class="row"><button class="btn" data-act="export">Export backup (JSON)</button><label class="btn">Import backup<input type="file" id="import" accept="application/json,.json" hidden/></label><button class="btn danger" data-act="reset">Reset demo data</button></div></div>`;

  V.profile = () => `<div class="head"><h1>My profile</h1></div><div class="card" style="max-width:480px"><form data-form="profile"><label class="f">Name<input type="text" name="name" value="${esc(me.name)}" required maxlength="60"/></label><label class="f">Email<input type="email" value="${esc(me.email)}" disabled/></label><label class="f">New password (leave blank to keep)<input type="password" name="password" minlength="6" autocomplete="new-password"/></label><button class="btn primary">Save</button></form></div>
    <div class="notice" style="max-width:480px;margin-top:1rem">This is a browser-only demo. Passwords are hashed, but anyone with access to this browser can read or change the data. A production LMS needs a server to enforce logins and permissions.</div>`;

  /* ---------- router ---------- */
  function nav() {
    const links = me.role === 'student'
      ? [['dashboard', '🏠', 'Dashboard'], ['courses', '📚', 'Catalogue'], ['certificates', '🏅', 'Certificates'], ['profile', '👤', 'Profile']]
      : [['dashboard', '📊', 'Overview'], ['courses', '📚', 'Catalogue'], ['teach', '🛠️', 'Manage courses'], ['grading', '✅', 'Grading'], ...(me.role === 'admin' ? [['users', '👥', 'Users']] : []), ['profile', '👤', 'Profile']];
    const cur = location.hash.split('/')[1] || 'dashboard';
    return `<aside class="side" id="side"><div class="brand"><i>🎓</i>LearnHub</div><button class="btn sm menu-btn" data-act="menu" aria-label="Menu">☰</button>
      <nav class="nav">${links.map(([h, i, l]) => `<a href="#/${h}" class="${cur === h ? 'on' : ''}">${i} ${l}${h === 'grading' && pending().length ? ` <span class="tag warn">${pending().length}</span>` : ''}</a>`).join('')}</nav>
      <div class="foot"><b>${esc(me.name)}</b><div class="small" style="text-transform:capitalize">${esc(me.role)}</div><div class="row" style="margin-top:.5rem"><button class="btn sm" data-act="theme">Theme</button><button class="btn sm" data-act="logout">Sign out</button></div><div style="margin-top:.6rem"><a class="small" href="../../index.html#projects">← Portfolio</a></div></div></aside>`;
  }
  function render() {
    const id = DB.session.get(); me = id ? user(id) : null;
    if (me && !me.active) { DB.session.set(null); me = null; }
    if (!me) { $('#app').innerHTML = V.login(); return; }
    const [, view = 'dashboard', a, b] = location.hash.split('/');
    const open = $$('details.edit[open]').map(d => d.id).filter(Boolean);
    const body = Object.prototype.hasOwnProperty.call(V, view) && view !== 'login' ? V[view](a, b) : V.dashboard();
    $('#app').innerHTML = `<div class="shell">${nav()}<main class="main">${body}</main></div>`;
    open.forEach(d => { const el = document.getElementById(d); if (el) el.open = true; });
  }

  /* ---------- actions ---------- */
  const teachable = cid => { const c = course(cid); return c && canTeach(c) ? c : null; };
  const findItem = (c, iid) => { for (const m of c.modules) { const i = m.items.findIndex(x => x.id === iid); if (i >= 0) return { m, i, it: m.items[i] }; } return null; };
  function purgeItems(ids) { const s = new Set(ids); ['attempts', 'submissions', 'posts'].forEach(k => (D()[k] = D()[k].filter(x => !s.has(x.itemId)))); }
  function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1500); }
  const csvCell = v => { let s = String(v == null ? '' : v); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };

  const ACT = {
    demo(el) { const u = user(el.dataset.id); if (!u || !u.active) return toast('That demo account is unavailable. Reset the browser data.', true); DB.session.set(u.id); go('#/dashboard'); },
    logout() { DB.session.set(null); quizResult = null; go('#/login'); },
    menu() { $('#side').classList.toggle('open'); },
    theme() { const light = document.documentElement.dataset.theme !== 'light'; document.documentElement.dataset.theme = light ? 'light' : 'dark'; try { localStorage.setItem('theme', light ? 'light' : 'dark'); } catch (e) { /* ignore */ } },
    enrol(el) { const c = course(el.dataset.id); if (me.role !== 'student' || !c || !c.published || enrol(me.id, c.id)) return; D().enrollments.push({ userId: me.id, courseId: c.id, at: Date.now(), done: {} }); persist('Enrolled. Happy learning!'); render(); },
    unenrol(el) { if (!confirm('Leave this course? Your lesson ticks are removed; quiz scores and submissions are kept.')) return; D().enrollments = D().enrollments.filter(e => !(e.userId === me.id && e.courseId === el.dataset.id)); persist('You left the course.'); render(); },
    complete(el) { const e = enrol(me.id, el.dataset.c); if (!e) return; if (e.done[el.dataset.id]) delete e.done[el.dataset.id]; else e.done[el.dataset.id] = true; persist(); render(); },
    retry() { quizResult = null; render(); },
    delpost(el) { const p = D().posts.find(x => x.id === el.dataset.id); if (!p || (p.userId !== me.id && !teachable(p.courseId))) return; D().posts = D().posts.filter(x => x !== p); persist(); render(); },
    dlcert() { const cv = $('#cert'); const a = document.createElement('a'); a.href = cv.toDataURL('image/png'); a.download = 'certificate.png'; a.click(); },
    newcourse() { if (me.role === 'student') return; const c = { id: DB.uid('c'), title: 'Untitled course', subtitle: '', description: '', category: 'General', level: 'Beginner', emoji: '📘', color: '#4338ca', instructorId: me.id, published: false, passMark: 60, modules: [{ id: DB.uid('m'), title: 'Module 1', items: [] }] }; D().courses.push(c); persist('Draft created.'); go('#/edit/' + c.id); },
    publish(el) { const c = teachable(el.dataset.id); if (!c) return; if (!c.published && !items(c).length) return toast('Add at least one item before publishing.', true); c.published = !c.published; persist(c.published ? 'Course published.' : 'Course moved to draft.'); render(); },
    delcourse(el) { const c = teachable(el.dataset.id); if (!c || !confirm(`Delete "${c.title}" with all its enrolments and grades? This cannot be undone.`)) return; D().courses = D().courses.filter(x => x !== c); ['enrollments', 'attempts', 'submissions', 'posts', 'announcements'].forEach(k => (D()[k] = D()[k].filter(x => x.courseId !== c.id))); persist('Course deleted.'); render(); },
    addmodule(el) { const c = teachable(el.dataset.c); if (!c) return; c.modules.push({ id: DB.uid('m'), title: 'Module ' + (c.modules.length + 1), items: [] }); persist(); render(); },
    delmodule(el) { const c = teachable(el.dataset.c); if (!c) return; const m = c.modules.find(x => x.id === el.dataset.id); if (!m || (m.items.length && !confirm('Delete this module and everything in it?'))) return; purgeItems(m.items.map(i => i.id)); c.modules = c.modules.filter(x => x !== m); persist(); render(); },
    additem(el) { const c = teachable(el.dataset.c); if (!c) return; const m = c.modules.find(x => x.id === el.dataset.id), t = el.dataset.t, id = DB.uid('it'); const it = t === 'lesson' ? { id, type: t, title: 'New lesson', minutes: 5, videoUrl: '', body: '## Heading\nWrite your lesson here.' } : t === 'quiz' ? { id, type: t, title: 'New quiz', attempts: 3, body: '', questions: [{ id: DB.uid('q'), type: 'single', q: 'Your question?', options: ['Right answer', 'Wrong answer'], answer: [0], explain: '' }] } : { id, type: t, title: 'New assignment', points: 100, body: 'Describe the task.' }; m.items.push(it); persist(); render(); const d = document.getElementById('d-' + id); if (d) { d.open = true; d.scrollIntoView({ block: 'center' }); } },
    delitem(el) { const c = teachable(el.dataset.c); if (!c) return; const f = findItem(c, el.dataset.id); if (!f || !confirm(`Delete "${f.it.title}"?`)) return; purgeItems([f.it.id]); f.m.items.splice(f.i, 1); persist(); render(); },
    move(el) { const c = teachable(el.dataset.c); if (!c) return; const f = findItem(c, el.dataset.id), j = f.i + +el.dataset.d; if (j < 0 || j >= f.m.items.length) return; [f.m.items[f.i], f.m.items[j]] = [f.m.items[j], f.m.items[f.i]]; persist(); render(); },
    csv(el) { const c = teachable(el.dataset.id); if (!c) return; const { graded, rows } = gradeRows(c); const lines = [['Name', 'Email', 'Progress %', ...graded.map(i => i.title), 'Average'], ...rows.map(r => [r.name, r.email, r.progress, ...r.marks, r.total ?? ''])]; download('gradebook.csv', lines.map(l => l.map(csvCell).join(',')).join('\r\n'), 'text/csv'); },
    toggle(el) { if (me.role !== 'admin') return; const u = user(el.dataset.id); if (!u || u.id === me.id) return; u.active = !u.active; persist(); render(); },
    export() { if (me.role !== 'admin') return; download('lms-backup.json', JSON.stringify(D(), null, 2), 'application/json'); },
    async reset() { if (me.role !== 'admin' || !confirm('Replace all data with the original demo data?')) return; await DB.reset(); toast('Demo data restored.'); render(); },
  };

  const FORM = {
    async login(f) { const email = f.email.value.trim().toLowerCase(), h = await DB.hash(f.password.value), u = D().users.find(x => x.email.toLowerCase() === email); if (!u || u.pass !== h) return toast('Email or password is incorrect.', true); if (!u.active) return toast('This account is disabled.', true); DB.session.set(u.id); go('#/dashboard'); },
    async register(f) { const u = await createUser(f.elements.name.value, f.email.value, f.password.value, 'student'); if (!u) return; DB.session.set(u.id); go('#/courses'); },
    async adduser(f) { if (me.role !== 'admin') return; if (await createUser(f.elements.name.value, f.email.value, f.password.value, f.elements.role.value)) { toast('User added.'); render(); } },
    async profile(f) { me.name = f.elements.name.value.trim() || me.name; if (f.password.value) me.pass = await DB.hash(f.password.value); persist('Profile saved.'); render(); },
    quiz(f) {
      const c = course(f.dataset.c), it = items(c).find(i => i.id === f.dataset.id); if (me.role !== 'student' || !enrol(me.id, c.id) || attemptsOf(me.id, it.id).length >= it.attempts) return;
      const answers = {}; let correct = 0, blank = 0;
      it.questions.forEach(q => { const picked = [...f.querySelectorAll(`input[name="${q.id}"]:checked`)].map(i => +i.value); answers[q.id] = picked; if (!picked.length) blank++; if (picked.length === q.answer.length && q.answer.every(a => picked.includes(a))) correct++; });
      if (blank && !confirm(`${blank} question${blank > 1 ? 's are' : ' is'} unanswered. Submit anyway? This uses an attempt.`)) return;
      const score = Math.round((100 * correct) / it.questions.length);
      D().attempts.push({ id: DB.uid('at'), userId: me.id, courseId: c.id, itemId: it.id, score, correct, total: it.questions.length, at: Date.now() });
      quizResult = { userId: me.id, itemId: it.id, answers, score, correct, total: it.questions.length }; persist(); render(); window.scrollTo(0, 0);
    },
    submit(f) { const cid = f.dataset.c, iid = f.dataset.id, text = f.elements.text.value.trim(); if (me.role !== 'student' || !enrol(me.id, cid) || !text) return; const s = submission(me.id, iid); if (s) Object.assign(s, { text, at: Date.now(), grade: null, feedback: '' }); else D().submissions.push({ id: DB.uid('sb'), userId: me.id, courseId: cid, itemId: iid, text, at: Date.now(), grade: null, feedback: '' }); persist('Submitted. Your instructor will grade it.'); render(); },
    post(f) { const text = f.elements.text.value.trim(); if (!text || (!enrol(me.id, f.dataset.c) && !teachable(f.dataset.c))) return; D().posts.push({ id: DB.uid('p'), courseId: f.dataset.c, itemId: f.dataset.id, userId: me.id, text, at: Date.now() }); persist(); render(); },
    grade(f) { const s = D().submissions.find(x => x.id === f.dataset.id); if (!s || !teachable(s.courseId)) return; const it = items(course(s.courseId)).find(i => i.id === s.itemId), g = Number(f.elements.grade.value); if (!(g >= 0 && g <= it.points)) return toast(`Grade must be between 0 and ${it.points}.`, true); s.grade = g; s.feedback = f.elements.feedback.value.trim(); persist('Grade saved.'); render(); },
    course(f) { const c = teachable(f.dataset.id); if (!c) return; ['title', 'subtitle', 'description', 'category', 'level', 'emoji'].forEach(k => (c[k] = f.elements[k].value.trim())); c.title = c.title || 'Untitled course'; c.passMark = Math.min(100, Math.max(1, +f.elements.passMark.value || 60)); if (me.role === 'admin' && f.elements.instructorId) c.instructorId = f.elements.instructorId.value; persist('Course saved.'); render(); },
    module(f) { const c = teachable(f.dataset.c); if (!c) return; const m = c.modules.find(x => x.id === f.dataset.id); m.title = f.elements.title.value.trim() || m.title; persist('Module renamed.'); render(); },
    item(f) {
      const c = teachable(f.dataset.c); if (!c) return; const { it } = findItem(c, f.dataset.id);
      try {
        const questions = it.type === 'quiz' ? parseQuestions(f.elements.questions.value) : null;
        it.title = f.elements.title.value.trim() || it.title;
        if (it.type === 'lesson') { it.minutes = Math.max(1, +f.elements.minutes.value || 5); it.videoUrl = f.elements.videoUrl.value.trim(); it.body = f.elements.body.value; }
        if (it.type === 'quiz') { it.attempts = Math.max(1, +f.elements.attempts.value || 1); it.questions = questions; }
        if (it.type === 'assignment') { it.points = Math.max(1, +f.elements.points.value || 100); it.body = f.elements.body.value; }
        persist('Saved.'); render();
      } catch (e) { toast(e.message, true); }
    },
    announce(f) { const c = teachable(f.dataset.c), text = f.elements.text.value.trim(); if (!c || !text) return; D().announcements.push({ id: DB.uid('an'), courseId: c.id, userId: me.id, text, at: Date.now() }); persist('Announcement published.'); render(); },
  };
  async function createUser(name, email, password, role) {
    name = name.trim(); email = email.trim().toLowerCase();
    if (!name || !email || password.length < 6) { toast('Fill in every field; the password needs 6 or more characters.', true); return null; }
    if (D().users.some(u => u.email.toLowerCase() === email)) { toast('An account with that email already exists.', true); return null; }
    const u = { id: DB.uid('u'), name, email, pass: await DB.hash(password), role, active: true, created: Date.now() }; D().users.push(u); persist(); return u;
  }

  document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && !el.disabled && ACT[el.dataset.act]) { e.preventDefault(); ACT[el.dataset.act](el); } });
  document.addEventListener('submit', e => { const f = e.target.closest('[data-form]'); if (!f) return; e.preventDefault(); FORM[f.dataset.form](f); });
  document.addEventListener('input', e => { if (e.target.id === 'fq' || e.target.id === 'fc') filterCourses(); });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'fc') filterCourses();
    if (t.dataset.change === 'role' && me.role === 'admin') { const u = user(t.dataset.id); if (u && u.id !== me.id) { u.role = t.value; persist('Role updated.'); render(); } }
    if (t.id === 'import' && t.files[0] && me.role === 'admin') { const rd = new FileReader(); rd.onload = () => { try { const d = JSON.parse(rd.result); if (!confirm('Replace all current data with this backup?')) return; DB.replace(d); toast('Backup imported.'); render(); } catch (err) { toast(err.message || 'Could not read that file.', true); } }; rd.readAsText(t.files[0]); }
  });
  window.addEventListener('hashchange', () => { quizResult = null; render(); window.scrollTo(0, 0); });

  DB.init().then(render);
})();
