/* LMS data layer. Everything is stored in this browser (localStorage). All reads and writes go through
   this file, so a server backend could replace it without touching the views' data model. */
(function () {
  'use strict';
  const KEY = 'lms_db_v2', SESSION = 'lms_session';
  let mem = null;
  const uid = p => p + '_' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);

  /* SHA-256 of salt+password. Client side only: this protects nothing against someone with the browser. */
  async function hash(pw) {
    const s = 'lms-demo-salt:' + pw;
    if (window.crypto && crypto.subtle) {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
      return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
    }
    let h = 0; for (const c of s) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0; return 'x' + h;
  }

  const L = (title, minutes, body) => ({ id: uid('it'), type: 'lesson', title, minutes, body, videoUrl: '' });
  const Q = (q, options, answer, explain, type) => ({ id: uid('q'), type: type || 'single', q, options, answer, explain });
  const Z = (title, attempts, questions) => ({ id: uid('it'), type: 'quiz', title, attempts, questions, body: '' });
  const A = (title, points, body) => ({ id: uid('it'), type: 'assignment', title, points, body });
  const M = (title, items) => ({ id: uid('m'), title, items });

  function courses(instructorId) {
    return [
      {
        id: 'c_js', title: 'JavaScript Foundations', subtitle: 'From variables to async code', category: 'Programming', level: 'Beginner', emoji: '🟨', color: '#b7791f', instructorId, published: true, passMark: 60,
        description: 'The core ideas of the language that runs the web: values, functions, arrays, objects and asynchronous code, with short exercises along the way.',
        modules: [
          M('The basics', [
            L('Values and variables', 6, '## Values\nJavaScript has numbers, strings, booleans, `null`, `undefined`, objects, symbols and big integers.\n\n## Declaring variables\n- `const` cannot be reassigned. Use it by default.\n- `let` can be reassigned.\n- `var` is the old form and is function scoped; avoid it in new code.\n\n```\nconst name = "Sara";\nlet count = 0;\ncount = count + 1;\n```\n**Remember:** `const` stops reassignment, not mutation. You can still add to a `const` array.'),
            L('Functions', 8, '## Two ways to write them\n```\nfunction add(a, b) { return a + b; }\nconst addArrow = (a, b) => a + b;\n```\nArrow functions with a single expression return it automatically.\n\n## Functions are values\nYou can pass a function to another function:\n```\n[1, 2, 3].map(n => n * 2); // [2, 4, 6]\n```\n- `map` transforms every element\n- `filter` keeps some of them\n- `reduce` combines them into one value'),
          ]),
          M('Working with data', [
            L('Arrays and objects', 9, '## Arrays\nOrdered lists: `const xs = [10, 20, 30]`. Index starts at **0**.\n\n## Objects\nNamed fields:\n```\nconst book = { title: "Dune", pages: 412 };\nconst { title } = book;          // destructuring\nconst copy = { ...book, pages: 500 }; // spread copy\n```'),
            L('Asynchronous code', 10, '## Why\nNetwork requests take time. JavaScript does not stop and wait; it gives you a **Promise**.\n\n```\nasync function load() {\n  try {\n    const res = await fetch("/api/items");\n    if (!res.ok) throw new Error(res.status);\n    return await res.json();\n  } catch (err) {\n    console.error(err);\n  }\n}\n```\n- `await` pauses only inside an `async` function\n- `fetch` does not reject on HTTP errors, so check `res.ok`'),
            Z('Quiz: JavaScript basics', 3, [
              Q('Which keyword should you use by default for a value that will not be reassigned?', ['var', 'let', 'const', 'static'], [2], '`const` prevents reassignment.'),
              Q('What does [1,2,3].map(n => n * 2) return?', ['6', '[2,4,6]', '[1,2,3]', 'undefined'], [1], '`map` returns a new array of transformed values.'),
              Q('Select every array method that returns a new array.', ['map', 'filter', 'push', 'forEach'], [0, 1], '`push` changes the array and returns its length; `forEach` returns nothing.', 'multi'),
              Q('fetch() rejects its promise when the server answers with HTTP 404.', ['True', 'False'], [1], 'It only rejects on network failure. Check `res.ok`.'),
              Q('What is the index of the first element of an array?', ['0', '1', '-1', 'first'], [0], 'Arrays are zero indexed.'),
            ]),
            A('Assignment: shopping cart total', 100, 'Write a function `total(cart)` where `cart` is an array of `{ price, qty }`. Return the total price. Handle an empty cart. Paste your code and explain in one or two lines how it works.'),
          ]),
        ],
      },
      {
        id: 'c_pos', title: 'Designing a Point-of-Sale System', subtitle: 'Sales, stock and receipts done properly', category: 'Business software', level: 'Intermediate', emoji: '🧾', color: '#0f766e', instructorId, published: true, passMark: 70,
        description: 'How to model products, sales and stock so the numbers stay correct: data design, transactions, returns and daily closing.',
        modules: [
          M('Data model', [
            L('Products, sales and sale lines', 8, '## Core tables\n- **products**: id, name, price, cost\n- **sales**: id, time, cashier, total\n- **sale_lines**: sale_id, product_id, quantity, unit_price\n\n## Keep the price on the line\nCopy the price into `sale_lines` at the moment of sale. If you only store the product id, changing a price later rewrites history.'),
            L('Stock as a ledger', 7, '## Do not just overwrite a number\nRecord every movement (purchase, sale, return, adjustment) with a signed quantity. Stock on hand is the sum.\n\n- You can explain any difference found during a count\n- Mistakes are corrected with a new entry, not by editing the past'),
          ]),
          M('Operations', [
            L('Transactions and daily closing', 9, '## All or nothing\nSaving a sale, its lines and the stock movements must happen in **one database transaction**. If any step fails, none should be saved.\n\n## Closing the day\n- Expected cash = opening float + cash sales − cash refunds − payouts\n- Compare it with the counted cash and record the difference'),
            Z('Quiz: POS design', 2, [
              Q('Why store unit_price on each sale line?', ['To save space', 'So later price changes do not alter past sales', 'It is required by SQL', 'To speed up printing'], [1], 'History must stay as it happened.'),
              Q('The safest way to fix a wrong stock quantity is to:', ['Edit the old movement', 'Delete the product', 'Add an adjustment movement', 'Reset stock to zero'], [2], 'A new entry keeps the audit trail.'),
              Q('Which must be saved in the same transaction?', ['Sale header', 'Sale lines', 'Stock movements', 'The shop logo'], [0, 1, 2], 'These three together describe one sale.', 'multi'),
              Q('Expected closing cash includes the opening float.', ['True', 'False'], [0], 'The float is already in the drawer.'),
            ]),
            A('Assignment: returns', 100, 'Describe how you would handle a customer returning one item from a three-item sale. Which rows do you create, and what must never be edited?'),
          ]),
        ],
      },
      {
        id: 'c_ai', title: 'AI Agents from First Principles', subtitle: 'Loops, tools, memory and honesty', category: 'Artificial intelligence', level: 'Intermediate', emoji: '🤖', color: '#6d28d9', instructorId, published: true, passMark: 60,
        description: 'What makes something an agent, how the reason-act-observe loop works, how tools are called, and how to make an agent fail safely.',
        modules: [
          M('The loop', [
            L('What is an agent?', 6, '## A loop, not a single answer\nAn agent repeats: **think** about the goal, **act** with a tool, **observe** the result, and decide what to do next. It stops when the goal is met or it should give up.\n\n- A chatbot that only replies is not necessarily an agent\n- The decision maker can be rules or a language model'),
            L('Tools and memory', 8, '## Tools\nA tool is a function with a clear name, inputs and output, such as `search(query)` or `calculator(expression)`.\n\n## Memory\nShort-term memory holds the current task. Long-term memory stores facts to reuse later.\n\n## Fail safely\n- Report errors instead of inventing results\n- Ask before irreversible actions\n- Limit the number of steps'),
            Z('Quiz: agents', 3, [
              Q('Which is the usual agent cycle?', ['Compile, link, run', 'Think, act, observe', 'Read, write, close', 'Plan, deploy, forget'], [1], 'The loop repeats until a stop condition.'),
              Q('A tool call fails. A well built agent should:', ['Invent a plausible result', 'Report the failure and decide what to do', 'Loop forever', 'Hide it'], [1], 'Honest error handling matters.'),
              Q('Which actions should normally need a person to approve?', ['Sending an email', 'Deleting data', 'Reading a public page', 'Adding two numbers'], [0, 1], 'They are hard or impossible to undo.', 'multi'),
            ]),
          ]),
        ],
      },
    ];
  }

  async function seed() {
    const pw = await hash('demo1234');
    const u = (id, name, email, role) => ({ id, name, email, pass: pw, role, active: true, created: Date.now() });
    const users = [u('u_admin', 'Demo Admin', 'admin@demo.lms', 'admin'), u('u_teach', 'Demo Instructor', 'instructor@demo.lms', 'instructor'), u('u_student', 'Demo Student', 'student@demo.lms', 'student'), u('u_s2', 'Amina (sample)', 'amina@demo.lms', 'student'), u('u_s3', 'Bilal (sample)', 'bilal@demo.lms', 'student')];
    const cs = courses('u_teach');
    const js = cs[0], items = js.modules.flatMap(m => m.items), now = Date.now(), done = n => Object.fromEntries(items.slice(0, n).map(i => [i.id, true]));
    const quiz = items.find(i => i.type === 'quiz'), asg = items.find(i => i.type === 'assignment');
    const day = n => new Date(now + n * 864e5).toISOString().slice(0, 10);
    asg.due = day(5); quiz.due = day(2); cs[1].modules.flatMap(m => m.items).find(i => i.type === 'assignment').due = day(12);
    /* the demo student has a few days of history so streaks, badges and charts have something to show */
    const mine = { [items[0].id]: now - 2 * 864e5, [items[1].id]: now - 864e5, [items[2].id]: now - 3600e3 };
    return {
      users, courses: cs, notes: [{ userId: 'u_student', courseId: 'c_js', itemId: items[1].id, text: 'map returns a new array; forEach returns nothing.', bookmarked: true, at: now - 864e5 }],
      enrollments: [
        { userId: 'u_student', courseId: 'c_js', at: now - 3 * 864e5, done: mine },
        { userId: 'u_s2', courseId: 'c_js', at: now - 9 * 864e5, done: done(4) },
        { userId: 'u_s3', courseId: 'c_js', at: now - 4 * 864e5, done: done(2) },
        { userId: 'u_s2', courseId: 'c_ai', at: now - 3 * 864e5, done: {} },
      ],
      attempts: [{ id: uid('at'), userId: 'u_s2', courseId: 'c_js', itemId: quiz.id, score: 80, correct: 4, total: 5, at: now - 2 * 864e5 }],
      submissions: [{ id: uid('sb'), userId: 'u_s2', courseId: 'c_js', itemId: asg.id, text: 'function total(cart) {\n  return cart.reduce((sum, i) => sum + i.price * i.qty, 0);\n}\n\nreduce starts at 0, so an empty cart gives 0.', at: now - 864e5, grade: null, feedback: '' }],
      posts: [{ id: uid('p'), courseId: 'c_js', itemId: items[1].id, userId: 'u_s3', text: 'When should I use an arrow function instead of a normal one?', at: now - 2 * 864e5 }],
      announcements: [{ id: uid('an'), courseId: 'c_js', userId: 'u_teach', text: 'Welcome! Finish module 1 before attempting the quiz.', at: now - 8 * 864e5 }],
    };
  }

  const valid = d => d && ['users', 'courses', 'enrollments', 'attempts', 'submissions', 'posts', 'announcements'].every(k => Array.isArray(d[k]));
  function load() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (!valid(d)) return null; d.notes = Array.isArray(d.notes) ? d.notes : []; return d; } catch (e) { return null; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); return true; } catch (e) { return false; } }

  const need = (v, msg) => { if (!v) throw new Error(msg); return v; };
  const course = id => need(mem.courses.find(c => c.id === id), 'Course not found.');
  const module_ = (cid, mid) => need(course(cid).modules.find(m => m.id === mid), 'Module not found.');
  const find = (cid, iid) => { for (const m of course(cid).modules) { const i = m.items.findIndex(x => x.id === iid); if (i >= 0) return { m, i, it: m.items[i] }; } throw new Error('Item not found.'); };
  const commit = () => { if (!save()) throw new Error('Could not save: browser storage is full or blocked.'); };
  const drop = (keys, test) => keys.forEach(k => (mem[k] = mem[k].filter(x => !test(x))));
  const session = {
    get() { try { return sessionStorage.getItem(SESSION); } catch (e) { return this._v || null; } },
    set(id) { this._v = id; try { if (id) sessionStorage.setItem(SESSION, id); else sessionStorage.removeItem(SESSION); } catch (e) { /* storage blocked */ } },
  };
  const me = () => need(mem.users.find(u => u.id === session.get() && u.active), 'Please sign in again.');

  let pendingReset = null;   // kept in memory only: { userId, code, expires, tries }

  /* Every write the app makes goes through these methods. db-supabase.js provides the same set. */
  window.DB = {
    mode: 'local', uid, hash, defaults: courses,
    get data() { return mem; },
    userId: () => session.get(),
    async init() { mem = load(); if (!mem) { mem = await seed(); save(); } return mem; },
    async refresh() { /* local data is already current */ },
    async reset() { mem = await seed(); commit(); },
    replace(d) { if (!valid(d)) throw new Error('That file is not an LMS backup.'); d.notes = Array.isArray(d.notes) ? d.notes : []; mem = d; commit(); },

    async login(email, password) {
      const h = await hash(password), u = mem.users.find(x => x.email.toLowerCase() === email.trim().toLowerCase());
      need(u && u.pass === h, 'Email or password is incorrect.'); need(u.active, 'This account is disabled.'); session.set(u.id);
    },
    demoLogin(id) { need(mem.users.find(u => u.id === id && u.active), 'That demo account is unavailable. Reset the browser data.'); session.set(id); },
    async logout() { session.set(null); },
    recovering: () => false,
    async requestReset(email) {
      const u = mem.users.find(x => x.email.toLowerCase() === email.trim().toLowerCase() && x.active);
      const n = new Uint32Array(1); crypto.getRandomValues(n);
      const code = String(n[0] % 1000000).padStart(6, '0');
      pendingReset = u ? { userId: u.id, code, expires: Date.now() + 10 * 60000, tries: 0 } : null;
      return { demoCode: u ? code : null };
    },
    async completeReset(code, password) {
      need(password.length >= 6, 'The password needs 6 or more characters.');
      const p = pendingReset; need(p && Date.now() < p.expires, 'That code has expired. Request a new one.');
      if (++p.tries > 5) { pendingReset = null; throw new Error('Too many wrong codes. Request a new one.'); }
      need(code.trim() === p.code, 'That code is not correct.');
      const u = need(mem.users.find(x => x.id === p.userId), 'Account not found.'); u.pass = await hash(password); pendingReset = null; commit();
    },
    async addUser(name, email, password, role) {
      name = name.trim(); email = email.trim().toLowerCase();
      need(name && email && password.length >= 6, 'Fill in every field; the password needs 6 or more characters.');
      need(!mem.users.some(u => u.email.toLowerCase() === email), 'An account with that email already exists.');
      const u = { id: uid('u'), name, email, pass: await hash(password), role, active: true, created: Date.now() }; mem.users.push(u); commit(); return u;
    },
    async register(name, email, password) { const u = await this.addUser(name, email, password, 'student'); session.set(u.id); return {}; },
    async setUser(id, patch) { const u = need(mem.users.find(x => x.id === id), 'User not found.'); Object.assign(u, patch); commit(); },
    async saveProfile(name, password) { const u = me(); u.name = name || u.name; if (password) u.pass = await hash(password); commit(); },

    async enrol(courseId) { mem.enrollments.push({ userId: me().id, courseId, at: Date.now(), done: {} }); commit(); },
    async unenrol(courseId) { const id = me().id; drop(['enrollments'], e => e.userId === id && e.courseId === courseId); commit(); },
    async setDone(courseId, itemId, done) { const e = need(mem.enrollments.find(x => x.userId === me().id && x.courseId === courseId), 'Enrol first.'); if (done) e.done[itemId] = Date.now(); else delete e.done[itemId]; commit(); },
    async submitQuiz(courseId, itemId, answers) {
      const { it } = find(courseId, itemId), userId = me().id, used = mem.attempts.filter(a => a.userId === userId && a.itemId === itemId).length;
      need(used < it.attempts, 'No attempts left.');
      const correct = it.questions.filter(q => { const p = answers[q.id] || []; return p.length === q.answer.length && q.answer.every(a => p.includes(a)); }).length;
      const score = Math.round((100 * correct) / it.questions.length);
      mem.attempts.push({ id: uid('at'), userId, courseId, itemId, score, correct, total: it.questions.length, answers, at: Date.now() }); commit();
      const reveal = score >= course(courseId).passMark || used + 1 >= it.attempts;
      return { score, correct, total: it.questions.length, key: reveal ? Object.fromEntries(it.questions.map(q => [q.id, { answer: q.answer, explain: q.explain }])) : null };
    },
    async submitAssignment(courseId, itemId, text) {
      const userId = me().id, s = mem.submissions.find(x => x.userId === userId && x.itemId === itemId);
      if (s) Object.assign(s, { text, at: Date.now(), grade: null, feedback: '' }); else mem.submissions.push({ id: uid('sb'), userId, courseId, itemId, text, at: Date.now(), grade: null, feedback: '' }); commit();
    },
    async grade(submissionId, grade, feedback) { Object.assign(need(mem.submissions.find(s => s.id === submissionId), 'Submission not found.'), { grade, feedback }); commit(); },
    async addPost(courseId, itemId, text) { mem.posts.push({ id: uid('p'), courseId, itemId, userId: me().id, text, at: Date.now() }); commit(); },
    async deletePost(id) { drop(['posts'], p => p.id === id); commit(); },
    async saveNote(courseId, itemId, patch) {
      const userId = me().id; let n = mem.notes.find(x => x.userId === userId && x.itemId === itemId);
      if (!n) { n = { userId, courseId, itemId, text: '', bookmarked: false }; mem.notes.push(n); }
      Object.assign(n, patch, { at: Date.now() }); if (!n.text && !n.bookmarked) mem.notes.splice(mem.notes.indexOf(n), 1); commit();
    },
    async announce(courseId, text) { mem.announcements.push({ id: uid('an'), courseId, userId: me().id, text, at: Date.now() }); commit(); },

    async createCourse() {
      const c = { id: uid('c'), title: 'Untitled course', subtitle: '', description: '', category: 'General', level: 'Beginner', emoji: '📘', color: '#4338ca', instructorId: me().id, published: false, passMark: 60, modules: [{ id: uid('m'), title: 'Module 1', items: [] }] };
      mem.courses.push(c); commit(); return c.id;
    },
    async updateCourse(id, patch) { Object.assign(course(id), patch); commit(); },
    async deleteCourse(id) { drop(['courses'], c => c.id === id); drop(['enrollments', 'attempts', 'submissions', 'posts', 'announcements', 'notes'], x => x.courseId === id); commit(); },
    async addModule(cid) { const c = course(cid); c.modules.push({ id: uid('m'), title: 'Module ' + (c.modules.length + 1), items: [] }); commit(); },
    async renameModule(cid, mid, title) { module_(cid, mid).title = title; commit(); },
    async deleteModule(cid, mid) { const ids = new Set(module_(cid, mid).items.map(i => i.id)); drop(['attempts', 'submissions', 'posts', 'notes'], x => ids.has(x.itemId)); const c = course(cid); c.modules = c.modules.filter(m => m.id !== mid); commit(); },
    async addItem(cid, mid, item) { const it = { ...item, id: uid('it') }; module_(cid, mid).items.push(it); commit(); return it.id; },
    async saveItem(cid, iid, patch) { Object.assign(find(cid, iid).it, patch); commit(); },
    async deleteItem(cid, iid) { const f = find(cid, iid); drop(['attempts', 'submissions', 'posts', 'notes'], x => x.itemId === iid); f.m.items.splice(f.i, 1); commit(); },
    async moveItem(cid, iid, delta) { const f = find(cid, iid), j = f.i + delta; if (j < 0 || j >= f.m.items.length) return; [f.m.items[f.i], f.m.items[j]] = [f.m.items[j], f.m.items[f.i]]; commit(); },
  };
})();
