/* LearnHub look and advanced learning features: dashboard, gamification, calendar, notes,
   search, notifications, reading tools and teaching analytics. Works with either data layer,
   because everything here is calculated from the data the signed-in user is allowed to read. */
(function () {
  'use strict';
  const L = window.LMS, V = L.V, esc = L.esc;
  const $ = s => document.querySelector(s);
  const D = () => L.data;
  const store = { get(k, d) { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* blocked */ } } };

  /* ---------- icons and artwork (inline SVG) ---------- */
  const P = {
    home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10', book: 'M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19V5', cal: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5',
    trophy: 'M8 4h8v5a4 4 0 01-8 0zM8 6H4a3 3 0 004 4M16 6h4a3 3 0 01-4 4M12 13v4M8 21h8M9 21l1-4h4l1 4', note: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7',
    medal: 'M12 15a5 5 0 100-10 5 5 0 000 10zM9 14l-2 7 5-3 5 3-2-7', user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0', users: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21a7 7 0 0114 0M16 3.5a4 4 0 010 7.5M18 14a7 7 0 014 7',
    chart: 'M4 20V4M4 20h16M8 16v-5M12 16V7M16 16v-8', tool: 'M14 6a4 4 0 015 5l-9 9-4 1 1-4zM13 7l4 4', check: 'M4 12l5 5L20 6', bell: 'M6 9a6 6 0 0112 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 004 0', search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
  };
  const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
  /* A cover drawn from the course colour, with a motif chosen by its category. */
  function cover(c) {
    const color = /^#[0-9a-f]{6}$/i.test(c.color) ? c.color : '#4338ca', cat = (c.category || '').toLowerCase();
    const motif = /program|code|software/.test(cat) && !/business/.test(cat) ? '<g font-family="monospace" font-size="22" fill="#fff" opacity=".28"><text x="18" y="34">{ }</text><text x="232" y="48">&lt;/&gt;</text><text x="196" y="112">=&gt;</text><text x="52" y="108">;</text></g>'
      : /business|commerce|finance/.test(cat) ? '<g fill="#fff" opacity=".22"><rect x="20" y="74" width="16" height="34"/><rect x="44" y="52" width="16" height="56"/><rect x="236" y="38" width="16" height="70"/><rect x="260" y="62" width="16" height="46"/></g>'
        : /intelligence|data|science/.test(cat) ? '<g stroke="#fff" fill="#fff" opacity=".3"><path d="M30 30L80 90M80 90L40 112M30 30L90 36M230 28L270 84M270 84L214 104M230 28L214 104" fill="none"/><circle cx="30" cy="30" r="6"/><circle cx="80" cy="90" r="6"/><circle cx="90" cy="36" r="4"/><circle cx="230" cy="28" r="6"/><circle cx="270" cy="84" r="6"/><circle cx="214" cy="104" r="4"/></g>'
          : '<g fill="none" stroke="#fff" stroke-width="3" opacity=".25"><circle cx="36" cy="40" r="22"/><path d="M232 100l24-44 24 44z"/><rect x="206" y="20" width="26" height="26" rx="5"/></g>';
    return `<svg class="cover" viewBox="0 0 300 128" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="300" height="128" fill="${color}"/><circle cx="270" cy="-10" r="90" fill="#fff" opacity=".12"/><circle cx="20" cy="150" r="80" fill="#000" opacity=".14"/>${motif}</svg>`;
  }

  /* ---------- learning statistics, all derived from real activity ---------- */
  const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  function activity(uid) {
    const out = [];
    D().enrollments.filter(e => e.userId === uid).forEach(e => Object.values(e.done).forEach(t => typeof t === 'number' && out.push(t)));
    [D().attempts, D().submissions, D().posts].forEach(list => list.filter(x => x.userId === uid).forEach(x => out.push(x.at)));
    return out;
  }
  function stats(uid) {
    const acts = activity(uid), days = new Set(acts.map(dayKey));
    let streak = 0; const d = new Date(); if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
    while (days.has(dayKey(d))) { streak++; d.setDate(d.getDate() - 1); }
    const mine = D().enrollments.filter(e => e.userId === uid).map(e => L.course(e.courseId)).filter(Boolean);
    let lessons = 0, quizzes = 0, assignments = 0, xp = 0, perfect = false;
    mine.forEach(c => L.items(c).forEach(i => {
      if (!L.isDone(c, uid, i)) return;
      if (i.type === 'lesson') { lessons++; xp += 10; } else if (i.type === 'quiz') { quizzes++; const b = L.best(uid, i.id); xp += 30 + Math.round(b / 10); if (b === 100) perfect = true; } else { assignments++; xp += 50; }
    }));
    const posts = D().posts.filter(p => p.userId === uid).length; xp += posts * 2;
    const completed = mine.filter(c => L.progress(c, uid) === 100).length, notes = D().notes.filter(n => n.userId === uid && n.text).length;
    const level = Math.floor(Math.sqrt(xp / 50)) + 1, floor = 50 * (level - 1) ** 2, next = 50 * level ** 2;
    const badges = [
      ['🌱', 'First step', 'Complete your first lesson', lessons >= 1], ['🔥', 'On a roll', 'Learn 3 days in a row', streak >= 3], ['🎯', 'Sharp shooter', 'Score 100% on a quiz', perfect],
      ['✍️', 'Note taker', 'Write 3 lesson notes', notes >= 3], ['💬', 'Curious mind', 'Join a discussion', posts >= 1], ['🧩', 'Problem solver', 'Pass an assignment', assignments >= 1],
      ['📚', 'Explorer', 'Enrol in 3 courses', mine.length >= 3], ['🎓', 'Graduate', 'Finish a course', completed >= 1],
    ];
    return { streak, days, acts, xp, level, floor, next, lessons, quizzes, assignments, completed, mine, badges };
  }
  /* Quizzes and assignments with a date, for the courses this person learns or teaches. */
  function deadlines() {
    const me = L.me, student = me.role === 'student';
    const list = student ? D().enrollments.filter(e => e.userId === me.id).map(e => L.course(e.courseId)).filter(Boolean) : L.myTeaching();
    const today = dayKey(Date.now());
    return list.flatMap(c => L.items(c).filter(i => i.due && i.type !== 'lesson').map(i => {
      const done = student && (L.isDone(c, me.id, i) || (i.type === 'assignment' && !!L.submissionOf(me.id, i.id)));
      return { c, i, date: i.due, done, late: !done && student && i.due < today };
    })).sort((a, b) => a.date.localeCompare(b.date));
  }
  L.submissionOf = L.submission;
  const nice = key => new Date(key + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  function notifications() {
    const me = L.me, out = [], enrolled = new Set(D().enrollments.filter(e => e.userId === me.id).map(e => e.courseId)), teaching = new Set(L.myTeaching().map(c => c.id));
    D().announcements.filter(a => enrolled.has(a.courseId)).forEach(a => out.push({ at: a.at, icon: '📣', text: `${L.course(a.courseId).title}: ${a.text}`, href: `#/course/${a.courseId}` }));
    if (me.role === 'student') {
      D().submissions.filter(s => s.userId === me.id && s.grade !== null && L.course(s.courseId)).forEach(s => { const it = L.items(L.course(s.courseId)).find(i => i.id === s.itemId); if (it) out.push({ at: s.at, icon: '✅', text: `Your work "${it.title}" was graded: ${s.grade}/${it.points}`, href: `#/learn/${s.courseId}/${it.id}` }); });
      const soon = dayKey(Date.now() + 3 * 864e5), today = dayKey(Date.now());
      deadlines().filter(d => !d.done && d.date <= soon && d.date >= today).forEach(d => out.push({ at: Date.now(), icon: '⏰', text: `Due ${nice(d.date)}: ${d.i.title}`, href: `#/learn/${d.c.id}/${d.i.id}` }));
    } else {
      L.pending().forEach(s => out.push({ at: s.at, icon: '📝', text: `${(L.user(s.userId) || {}).name} is waiting for a grade`, href: '#/grading' }));
      D().posts.filter(p => teaching.has(p.courseId) && p.userId !== me.id).forEach(p => out.push({ at: p.at, icon: '💬', text: `${(L.user(p.userId) || {}).name} asked: ${p.text.slice(0, 90)}`, href: `#/learn/${p.courseId}/${p.itemId}` }));
    }
    return out.sort((a, b) => b.at - a.at).slice(0, 30);
  }
  const seenKey = () => 'lms_seen_' + L.me.id;
  const unread = () => notifications().filter(n => n.at > +store.get(seenKey(), 0)).length;

  /* ---------- shell ---------- */
  V.nav = () => {
    const me = L.me, cur = location.hash.split('/')[1] || 'dashboard', student = me.role === 'student';
    const link = ([h, i, label, pill]) => `<a href="#/${h}" class="${cur === h ? 'on' : ''}">${icon(i)}${label}${pill ? `<span class="pill">${pill}</span>` : ''}</a>`;
    const groups = student
      ? [['Learn', [['dashboard', 'home', 'My learning'], ['courses', 'book', 'Course library'], ['calendar', 'cal', 'Calendar'], ['notes', 'note', 'Notes & bookmarks']]], ['Progress', [['achievements', 'trophy', 'Achievements'], ['certificates', 'medal', 'Certificates']]], ['Account', [['profile', 'user', 'Profile']]]]
      : [['Teach', [['dashboard', 'home', 'Overview'], ['teach', 'tool', 'Manage courses'], ['grading', 'check', 'Grading', L.pending().length || ''], ['analytics', 'chart', 'Analytics'], ['calendar', 'cal', 'Calendar']]], ['Library', [['courses', 'book', 'Course library'], ['notes', 'note', 'Notes & bookmarks']]], [me.role === 'admin' ? 'Administration' : 'Account', [...(me.role === 'admin' ? [['users', 'users', 'Users']] : []), ['profile', 'user', 'Profile']]]];
    return `<aside class="side" id="side"><a class="brand" href="#/dashboard"><i>🎓</i>LearnHub</a><button class="btn sm menu-btn" data-act="menu" aria-label="Menu">☰ Menu</button>
      <nav class="nav" aria-label="Main">${groups.map(([g, ls]) => `<div class="group">${g}</div>${ls.map(link).join('')}`).join('')}</nav>
      <div class="foot"><b>${esc(me.name)}</b><div class="small" style="text-transform:capitalize">${esc(me.role)}</div><div class="row" style="margin-top:.55rem"><button class="btn sm" data-act="theme">Light / dark</button><button class="btn sm" data-act="logout">Sign out</button></div><div style="margin-top:.65rem"><a class="small" href="../../index.html#projects">← Portfolio</a></div></div></aside>`;
  };
  function topbar() {
    const s = L.me.role === 'student' ? stats(L.me.id) : null, n = unread();
    return `<div class="topbar noprint"><form id="searchform" role="search">${icon('search')}<input type="search" id="gsearch" placeholder="Search courses and lessons" aria-label="Search courses and lessons"/></form><div class="sp"></div>
      ${s ? `<span class="chipstat" title="Days in a row with learning activity">🔥 ${s.streak} day${s.streak === 1 ? '' : 's'}</span><a class="chipstat" href="#/achievements" title="Experience points">⭐ ${s.xp} XP · Level ${s.level}</a>` : ''}
      <a class="icon-link" href="#/notifications" aria-label="Notifications, ${n} unread">${icon('bell')}${n ? `<em>${n > 9 ? '9+' : n}</em>` : ''}</a></div>`;
  }

  /* ---------- course cards ---------- */
  V.card = c => {
    const me = L.me, e = L.enrol(me.id, c.id), list = L.items(c), p = e ? L.progress(c, me.id) : 0;
    const mins = list.reduce((a, i) => a + (i.type === 'lesson' ? i.minutes || 5 : 10), 0);
    return `<a class="card course" href="#/course/${c.id}"><div class="thumb">${cover(c)}<span class="em">${esc(c.emoji)}</span><span class="lv">${esc(c.level)}</span></div><div class="body">
      <div class="row"><span class="tag">${esc(c.category)}</span>${c.published ? '' : '<span class="tag warn">Draft</span>'}${p === 100 ? '<span class="tag good">Completed</span>' : ''}</div>
      <h3>${esc(c.title)}</h3><div class="small">${esc(c.subtitle)}</div>
      <div class="small" style="margin-top:auto">📖 ${list.filter(i => i.type === 'lesson').length} lessons · ❓ ${list.filter(i => i.type === 'quiz').length} quiz · ⏱ ${mins} min</div>
      <div class="small">👩‍🏫 ${esc((L.user(c.instructorId) || {}).name || 'Instructor')}</div>${e ? L.bar(p) + `<div class="small">${p}% complete</div>` : ''}</div></a>`;
  };

  /* ---------- sign in: a landing page that says what the platform is for ---------- */
  const signIn = V.login;
  V.login = () => `<div class="landing"><section class="pitch"><div class="brand"><i>🎓</i>LearnHub</div>
    <h1>Learn something <em>every day</em>.</h1><p>A learning platform for courses with lessons, quizzes and assignments. Students build a streak and earn certificates; teachers see exactly where a class is struggling.</p>
    <div class="features"><div><b>📖 Focused lessons</b>Listen aloud, resize text, bookmark and take private notes.</div><div><b>❓ Instant feedback</b>Auto-graded quizzes with explanations.</div><div><b>🏆 Motivation</b>Streaks, experience points, badges and certificates.</div><div><b>📊 Teaching insight</b>Completion funnels, hard questions and learners who need help.</div></div></section>${signIn()}</div>`;

  /* ---------- dashboard ---------- */
  const stat = (ic, v, l) => `<div class="card stat"><div class="ic">${ic}</div><div><b>${esc(v)}</b><span>${esc(l)}</span></div></div>`;
  function heat(days, acts) {
    const count = {}; acts.forEach(t => (count[dayKey(t)] = (count[dayKey(t)] || 0) + 1));
    const start = new Date(); start.setDate(start.getDate() - 7 * 15 - start.getDay());
    let cells = ''; for (const d = new Date(start); d <= new Date(); d.setDate(d.getDate() + 1)) { const n = count[dayKey(d)] || 0; cells += `<i class="${n ? 'l' + Math.min(3, n) : ''}" title="${dayKey(d)}: ${n} activit${n === 1 ? 'y' : 'ies'}"></i>`; }
    return `<div class="heat" role="img" aria-label="Learning activity over the last 16 weeks, ${days.size} active days">${cells}</div>`;
  }
  const dueList = list => list.map(d => `<a class="it" href="#/learn/${d.c.id}/${d.i.id}"><span class="t"><b>${esc(d.i.title)}</b><div class="small">${esc(d.c.title)}</div></span><span class="tag ${d.late ? 'bad' : d.done ? 'good' : 'warn'}">${d.done ? 'Done' : d.late ? 'Overdue' : nice(d.date)}</span></a>`).join('');
  const teacherHome = V.dashboard;
  V.dashboard = () => {
    const me = L.me; if (me.role !== 'student') return teacherHome();
    const s = stats(me.id), next = s.mine.map(c => ({ c, it: L.items(c).find(i => !L.isDone(c, me.id, i)) })).find(x => x.it);
    const upcoming = deadlines().filter(d => !d.done).slice(0, 4), hour = new Date().getHours();
    const suggest = D().courses.filter(c => c.published && !L.enrol(me.id, c.id)).slice(0, 3);
    return `<div class="hero"><div><div class="small">${hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'}</div><h1>${esc(me.name)}, ready to learn?</h1>
        <p>${next ? `Next up in <b>${esc(next.c.title)}</b>: ${esc(next.it.title)}` : s.mine.length ? 'You have finished everything you enrolled in. Pick a new course.' : 'Choose your first course from the library.'}</p>
        <div class="row" style="margin:.8rem 0">${next ? `<a class="btn" href="#/learn/${next.c.id}/${next.it.id}">▶ Continue learning</a>` : '<a class="btn" href="#/courses">Browse courses</a>'}</div>
        ${L.bar(Math.round((100 * (s.xp - s.floor)) / (s.next - s.floor)))}<div class="small">${s.next - s.xp} XP to level ${s.level + 1}</div></div>
        <div class="ring" style="--p:${Math.round((100 * (s.xp - s.floor)) / (s.next - s.floor))}"><div><div><b>${s.level}</b><span>level</span></div></div></div></div>
      <div class="grid g4">${stat('🔥', s.streak, 'Day streak')}${stat('📖', s.lessons, 'Lessons done')}${stat('❓', s.quizzes, 'Quizzes passed')}${stat('🎓', s.completed, 'Courses finished')}</div>
      <div class="grid g2" style="margin-top:1.1rem"><div><h2>My courses</h2>${s.mine.length ? `<div class="grid g3">${s.mine.map(c => V.card(c)).join('')}</div>` : '<div class="card muted">Nothing yet. <a href="#/courses" style="color:var(--a)">Open the library</a>.</div>'}
          <div class="card" style="margin-top:1.1rem"><h2>Study activity</h2>${heat(s.days, s.acts)}<div class="small">Each square is a day. Darker means more lessons, quizzes, submissions or posts.</div></div></div>
        <div><div class="card"><h2>Coming up</h2>${upcoming.length ? dueList(upcoming) : '<p class="muted">No deadlines. 🎉</p>'}</div>
          <div class="card"><h2>Latest badges</h2><div class="row">${s.badges.filter(b => b[3]).map(b => `<span class="chipstat" title="${esc(b[2])}">${b[0]} ${esc(b[1])}</span>`).join('') || '<span class="small">Complete a lesson to earn your first badge.</span>'}</div></div></div></div>
      ${suggest.length ? `<h2 style="margin-top:1.4rem">You might like</h2><div class="grid g3">${suggest.map(c => V.card(c)).join('')}</div>` : ''}`;
  };

  /* ---------- achievements, calendar, notes, notifications, search ---------- */
  V.achievements = () => {
    const s = stats(L.me.id);
    return `<div class="head"><div><h1>Achievements</h1><div class="muted">${s.badges.filter(b => b[3]).length} of ${s.badges.length} badges earned</div></div></div>
      <div class="grid g4">${stat('⭐', s.xp, 'Experience points')}${stat('🏅', s.level, 'Level')}${stat('🔥', s.streak, 'Day streak')}${stat('🗓️', s.days.size, 'Active days')}</div>
      <div class="card" style="margin-top:1.1rem"><h2>Badges</h2><div class="badges">${s.badges.map(([m, n, d, on]) => `<div class="badge ${on ? 'on' : 'off'}"><span class="m">${m}</span><b>${esc(n)}</b><span class="small">${esc(d)}</span>${on ? '<div class="tag good">Earned</div>' : ''}</div>`).join('')}</div></div>
      <div class="card"><h2>How points work</h2><p class="small">Lesson 10 XP · passed quiz 30 XP plus a tenth of your score · passed assignment 50 XP · discussion post 2 XP. Level ${s.level + 1} starts at ${s.next} XP.</p></div>`;
  };
  let month = 0;
  V.calendar = () => {
    const base = new Date(); base.setDate(1); base.setMonth(base.getMonth() + month);
    const first = new Date(base); first.setDate(1 - ((base.getDay() + 6) % 7));
    const list = deadlines(), today = dayKey(Date.now());
    let cells = ''; const d = new Date(first);
    for (let i = 0; i < 42; i++, d.setDate(d.getDate() + 1)) { const k = dayKey(d); cells += `<div class="d ${d.getMonth() !== base.getMonth() ? 'out' : ''} ${k === today ? 'today' : ''}">${d.getDate()}${list.filter(x => x.date === k).map(x => `<a class="ev ${x.done ? 'done' : ''}" href="#/learn/${x.c.id}/${x.i.id}" title="${esc(x.i.title)}">${esc(x.i.title)}</a>`).join('')}</div>`; }
    return `<div class="head"><h1>Calendar</h1><div class="row"><button class="btn sm" data-act="month" data-d="-1">← Previous</button><b>${base.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</b><button class="btn sm" data-act="month" data-d="1">Next →</button></div></div>
      <div class="card"><div class="cal">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => `<div class="dh">${x}</div>`).join('')}${cells}</div></div>
      <div class="card"><h2>All deadlines</h2>${list.length ? dueList(list) : '<p class="muted">No due dates yet. Teachers can add them when editing a quiz or assignment.</p>'}</div>`;
  };
  L.ACT.month = el => { month += +el.dataset.d; L.render(); };
  V.notes = () => {
    const mine = D().notes.filter(n => n.userId === L.me.id).sort((a, b) => b.at - a.at);
    return `<div class="head"><div><h1>Notes &amp; bookmarks</h1><div class="muted">Private to you.</div></div>${mine.some(n => n.text) ? '<button class="btn" data-act="exportnotes">Download my notes</button>' : ''}</div>${mine.map(n => { const c = L.course(n.courseId), it = c && L.items(c).find(i => i.id === n.itemId); return it ? `<div class="card"><div class="row" style="justify-content:space-between"><a href="#/learn/${c.id}/${it.id}"><h3>${n.bookmarked ? '🔖 ' : ''}${esc(it.title)}</h3><span class="small">${esc(c.title)}</span></a><span class="small">${L.date(n.at)}</span></div>${n.text ? `<pre class="sub" style="margin-top:.6rem">${esc(n.text)}</pre>` : ''}</div>` : ''; }).join('') || '<div class="card muted">Open any lesson to bookmark it or write a note.</div>'}`;
  };
  L.ACT.exportnotes = () => {
    const text = D().notes.filter(n => n.userId === L.me.id && n.text).map(n => { const c = L.course(n.courseId), it = c && L.items(c).find(i => i.id === n.itemId); return it ? `## ${c.title} - ${it.title}\n${n.text}\n` : ''; }).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' })); a.download = 'my-notes.md'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  };
  V.notifications = () => {
    const list = notifications(), seen = +store.get(seenKey(), 0); store.set(seenKey(), Date.now());
    return `<div class="head"><h1>Notifications</h1></div><div class="card">${list.map(n => `<a class="it" href="${n.href}"><span style="font-size:1.2rem">${n.icon}</span><span class="t">${esc(n.text)}<div class="small">${L.date(n.at)}</div></span>${n.at > seen ? '<span class="tag">New</span>' : ''}</a>`).join('') || '<p class="muted">You are all caught up.</p>'}</div>`;
  };
  V.search = q => {
    let term = ''; try { term = decodeURIComponent(q || '').trim().toLowerCase(); } catch (e) { term = ''; }
    const me = L.me, visible = D().courses.filter(c => c.published || L.canTeach(c)), courses = [], lessons = [];
    if (term) visible.forEach(c => {
      if ((c.title + ' ' + c.subtitle + ' ' + c.description + ' ' + c.category).toLowerCase().includes(term)) courses.push(c);
      const open = L.enrol(me.id, c.id) || L.canTeach(c);
      L.items(c).forEach(i => { const body = open ? i.body || '' : '', at = body.toLowerCase().indexOf(term); if (i.title.toLowerCase().includes(term) || at >= 0) lessons.push({ c, i, open, snip: at >= 0 ? body.slice(Math.max(0, at - 50), at + 90).replace(/[#*`]/g, '') : '' }); });
    });
    return `<div class="head"><h1>Search: “${esc(term)}”</h1><span class="muted">${courses.length} course${courses.length === 1 ? '' : 's'}, ${lessons.length} item${lessons.length === 1 ? '' : 's'}</span></div>
      ${courses.length ? `<div class="grid g3">${courses.map(c => V.card(c)).join('')}</div>` : ''}
      <div class="card" style="margin-top:1.1rem">${lessons.map(x => `<a class="it" href="${x.open ? `#/learn/${x.c.id}/${x.i.id}` : `#/course/${x.c.id}`}"><span class="t"><b>${esc(x.i.title)}</b><div class="small">${esc(x.c.title)}${x.open ? '' : ' · enrol to read'}${x.snip ? ' · …' + esc(x.snip) + '…' : ''}</div></span><span class="tag">${esc(x.i.type)}</span></a>`).join('') || '<p class="muted">No lessons match.</p>'}</div>`;
  };

  /* ---------- teaching analytics ---------- */
  let focus = null;
  V.analytics = () => {
    if (L.me.role === 'student') return '<div class="card muted">Not available.</div>';
    const list = L.myTeaching(); if (!list.length) return '<div class="card muted">You have no courses yet.</div>';
    const c = list.find(x => x.id === focus) || list[0], en = D().enrollments.filter(e => e.courseId === c.id), n = en.length;
    const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
    const funnel = L.items(c).map(i => ({ i, p: pct(en.filter(e => L.isDone(c, e.userId, i)).length, n) }));
    const hard = L.items(c).filter(i => i.type === 'quiz').flatMap(i => i.questions.map(q => {
      const tries = D().attempts.filter(a => a.itemId === i.id && a.answers && a.answers[q.id]);
      const right = tries.filter(a => { const p = a.answers[q.id]; return p.length === q.answer.length && q.answer.every(x => p.includes(x)); }).length;
      return { q, quiz: i.title, tries: tries.length, p: pct(right, tries.length) };
    })).filter(x => x.tries).sort((a, b) => a.p - b.p).slice(0, 6);
    const risk = en.map(e => { const last = Math.max(e.at, 0, ...activity(e.userId)); return { u: L.user(e.userId) || {}, p: L.progress(c, e.userId), idle: Math.floor((Date.now() - last) / 864e5) }; }).filter(r => r.p < 100 && (r.idle >= 3 || (r.p < 40 && r.idle >= 1))).sort((a, b) => b.idle - a.idle);
    const scores = en.map(e => L.courseScore(c, e.userId)).filter(x => x !== null);
    return `<div class="head"><h1>Analytics</h1><select id="acourse" style="width:auto" aria-label="Course">${list.map(x => `<option value="${x.id}" ${x.id === c.id ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select></div>
      <div class="grid g4">${stat('👥', n, 'Enrolled')}${stat('📈', pct(en.reduce((a, e) => a + L.progress(c, e.userId), 0), n * 100) + '%', 'Average progress')}${stat('🎓', pct(en.filter(e => L.progress(c, e.userId) === 100).length, n) + '%', 'Completion rate')}${stat('🎯', scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) + '%' : '–', 'Average score')}</div>
      <div class="grid g2" style="margin-top:1.1rem"><div class="card"><h2>Where learners drop off</h2><p class="small">Share of enrolled learners who completed each item, in order.</p>${funnel.map(f => `<div class="hbar"><span>${esc(f.i.title)}</span>${L.bar(f.p)}<b>${f.p}%</b></div>`).join('') || '<p class="muted">No content.</p>'}</div>
        <div><div class="card"><h2>Hardest questions</h2>${hard.map(h => `<div class="post"><b>${h.p}% correct</b> <span class="small">${h.tries} answer${h.tries === 1 ? '' : 's'} · ${esc(h.quiz)}</span><div>${esc(h.q.q)}</div></div>`).join('') || '<p class="muted">No recorded answers yet. This fills in when learners take a quiz.</p>'}</div>
        <div class="card"><h2>May need help</h2>${risk.map(r => `<div class="post"><b>${esc(r.u.name)}</b> <span class="tag ${r.idle >= 7 ? 'bad' : 'warn'}">${r.idle} day${r.idle === 1 ? '' : 's'} idle</span><div class="small">${r.p}% complete${r.u.email ? ' · ' + esc(r.u.email) : ''}</div></div>`).join('') || '<p class="muted">Everyone is active. 👏</p>'}</div></div></div>`;
  };

  /* ---------- lesson reading tools: listen, text size, bookmark, private notes ---------- */
  const learn = V.learn;
  let speaking = null;
  const stopSpeaking = () => { if (window.speechSynthesis) speechSynthesis.cancel(); speaking = null; };
  V.learn = (cid, iid) => {
    const html = learn(cid, iid), c = L.course(cid), it = c && L.items(c).find(i => i.id === iid);
    if (!it || !(L.enrol(L.me.id, c.id) || L.canTeach(c))) return html;
    const note = D().notes.find(n => n.userId === L.me.id && n.itemId === it.id) || { text: '', bookmarked: false };
    const words = (it.body || '').split(/\s+/).filter(Boolean).length;
    const tools = `<div class="tools noprint">${it.type === 'lesson' ? `<span class="small">⏱ about ${Math.max(1, Math.round(words / 180))} min read</span>${window.speechSynthesis ? `<button class="btn sm" data-act="listen" data-c="${c.id}" data-id="${it.id}">🔊 Listen</button>` : ''}<button class="btn sm" data-act="size" data-d="-1" aria-label="Smaller text">A−</button><button class="btn sm" data-act="size" data-d="1" aria-label="Larger text">A+</button>` : ''}${it.due ? `<span class="tag warn">Due ${nice(it.due)}</span>` : ''}<button class="btn sm ${note.bookmarked ? 'on' : ''}" data-act="bookmark" data-c="${c.id}" data-id="${it.id}" aria-pressed="${note.bookmarked}">🔖 ${note.bookmarked ? 'Bookmarked' : 'Bookmark'}</button></div>`;
    const notebox = `<div class="card"><h2>My notes</h2><form data-form="note" data-c="${c.id}" data-id="${it.id}"><textarea name="text" maxlength="4000" placeholder="Only you can see these." aria-label="My private notes" style="min-height:90px">${esc(note.text)}</textarea><button class="btn sm" style="margin-top:.45rem">Save note</button></form></div>`;
    return html.replace('<div class="card">', '<div class="card reading">' + tools).replace('<div class="card"><h2>Discussion', notebox + '<div class="card"><h2>Discussion');
  };
  L.ACT.listen = el => {
    if (speaking) { stopSpeaking(); el.textContent = '🔊 Listen'; return; }
    const it = L.items(L.course(el.dataset.c)).find(i => i.id === el.dataset.id);
    const u = new SpeechSynthesisUtterance(it.title + '. ' + it.body.replace(/```[\s\S]*?```/g, ' Code example. ').replace(/[#*`]/g, '')); u.rate = 1; u.onend = () => { speaking = null; el.textContent = '🔊 Listen'; };
    speaking = u; speechSynthesis.speak(u); el.textContent = '⏹ Stop';
  };
  const applySize = () => document.documentElement.style.setProperty('--read', store.get('lms_read', '1.02') + 'rem');
  L.ACT.size = el => { const v = Math.min(1.45, Math.max(0.85, +store.get('lms_read', '1.02') + 0.08 * +el.dataset.d)); store.set('lms_read', v.toFixed(2)); applySize(); };
  L.ACT.bookmark = async el => { const n = D().notes.find(x => x.userId === L.me.id && x.itemId === el.dataset.id), on = !(n && n.bookmarked); await L.run(() => window.DB.saveNote(el.dataset.c, el.dataset.id, { bookmarked: on }), on ? 'Bookmarked.' : 'Bookmark removed.'); };
  L.FORM.note = async f => { await L.run(() => window.DB.saveNote(f.dataset.c, f.dataset.id, { text: f.elements.text.value.trim() }), 'Note saved.'); };

  /* ---------- wire up after every render ---------- */
  L.hooks.push(() => {
    const main = $('.main'); if (!main) return;
    if (!main.querySelector('.content')) { const body = document.createElement('div'); body.className = 'content'; while (main.firstChild) body.appendChild(main.firstChild); main.insertAdjacentHTML('afterbegin', topbar()); main.appendChild(body); }
  });
  document.addEventListener('submit', e => { if (e.target.id !== 'searchform') return; e.preventDefault(); const q = $('#gsearch').value.trim(); if (q) L.go('#/search/' + encodeURIComponent(q)); });
  document.addEventListener('change', e => { if (e.target.id === 'acourse') { focus = e.target.value; L.render(); } });
  window.addEventListener('hashchange', stopSpeaking);
  applySize();
  L.start();
})();
