/* LMS data layer. Everything is stored in this browser (localStorage). All reads and writes go through
   this file, so a server backend could replace it without touching the views' data model. */
(function () {
  'use strict';
  const KEY = 'lms_db_v1', SESSION = 'lms_session';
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
    return {
      users, courses: cs,
      enrollments: [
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
  function load() { try { const d = JSON.parse(localStorage.getItem(KEY)); return valid(d) ? d : null; } catch (e) { return null; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); return true; } catch (e) { return false; } }

  window.DB = {
    uid, hash,
    get data() { return mem; },
    async init() { mem = load(); if (!mem) { mem = await seed(); save(); } return mem; },
    save,
    async reset() { mem = await seed(); save(); },
    replace(d) { if (!valid(d)) throw new Error('That file is not an LMS backup.'); mem = d; save(); },
    session: {
      get() { try { return sessionStorage.getItem(SESSION); } catch (e) { return this._v || null; } },
      set(id) { this._v = id; try { if (id) sessionStorage.setItem(SESSION, id); else sessionStorage.removeItem(SESSION); } catch (e) { /* storage blocked */ } },
    },
  };
})();
