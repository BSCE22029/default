import assert from 'assert';
await import('../lib.js');const F=globalThis.FG;
const n=F.normalizeSite;
assert.strictEqual(n('https://www.Facebook.com/groups/x?y=1'),'facebook.com');
assert.strictEqual(n('reddit.com'),'reddit.com');assert.strictEqual(n('  old.reddit.com/r/all '),'old.reddit.com');
assert.strictEqual(n('localhost:3000'),null);assert.strictEqual(n('http://example.com:8080/a'),'example.com');
['','   ','nodot','a b.com','-bad.com','bad-.com','http://','javascript:alert(1)',null,5,'exa$mple.com'].forEach(x=>assert.strictEqual(n(x),null,String(x)));
const d=F.withDefaults({sites:['https://www.A.com','a.com','bad','b.org'],mode:'weird',focusMin:'999',breakMin:'x'});
assert.deepStrictEqual(d.sites,['a.com','b.org']);assert.strictEqual(d.mode,'focus');assert.strictEqual(d.focusMin,180);assert.strictEqual(d.breakMin,5);assert.strictEqual(d.session,null);
assert.strictEqual(F.withDefaults({session:{phase:'x',endsAt:1}}).session,null);
assert.strictEqual(F.withDefaults(undefined).focusMin,25);
// blocking rules
const base=()=>F.withDefaults({sites:['a.com']});
assert.strictEqual(F.isBlocking(base()),false,'focus mode, no session => not blocking');
let s=F.startSession(base(),1000);assert.strictEqual(F.isBlocking(s),true);
s.session.phase='break';assert.strictEqual(F.isBlocking(s),false,'break unblocks');
assert.strictEqual(F.isBlocking(F.withDefaults({sites:['a.com'],mode:'always'})),true);
assert.strictEqual(F.isBlocking(F.withDefaults({sites:['a.com'],mode:'off',session:{phase:'focus',endsAt:9}})),false);
assert.strictEqual(F.isBlocking(F.withDefaults({sites:[],mode:'always'})),false,'empty list never blocks');
// phase advance + stats
const t0=Date.UTC(2026,11,26,12,0,0);
s=F.startSession(F.withDefaults({sites:['a.com'],focusMin:25,breakMin:5}),t0);
assert.strictEqual(F.advance(s,t0+60000).changed,false);
let r=F.advance(s,t0+25*60000);assert.ok(r.changed);assert.strictEqual(r.st.session.phase,'break');assert.strictEqual(r.st.session.endsAt,t0+30*60000);
const k=F.dayKey(t0+25*60000);assert.deepStrictEqual(r.st.stats[k],{sessions:1,focusMin:25,blocked:0});
r=F.advance(r.st,t0+30*60000);assert.strictEqual(r.st.session.phase,'focus');assert.strictEqual(r.st.stats[k].sessions,1,'break end adds no session');
F.bump(r.st,t0,'blocked',1);F.bump(r.st,t0,'blocked',2);assert.strictEqual(r.st.stats[F.dayKey(t0)].blocked,3);
// stats pruned to 60 days
const big=F.withDefaults({});for(let i=0;i<80;i++)F.bump(big,t0+i*864e5,'blocked',1);assert.strictEqual(Object.keys(big.stats).length,60);
assert.strictEqual(F.fmt(25*60000),'25:00');assert.strictEqual(F.fmt(61000),'1:01');assert.strictEqual(F.fmt(500),'0:01');assert.strictEqual(F.fmt(-5),'0:00');
const rules=F.buildRules(['a.com','b.org'],'chrome-extension://x/blocked.html');
assert.strictEqual(rules.length,2);assert.strictEqual(rules[1].id,2);assert.deepStrictEqual(rules[0].condition.requestDomains,['a.com']);
assert.strictEqual(rules[0].action.redirect.url,'chrome-extension://x/blocked.html?site=a.com');assert.deepStrictEqual(rules[0].condition.resourceTypes,['main_frame']);
console.log('focusguard unit: all passed');
