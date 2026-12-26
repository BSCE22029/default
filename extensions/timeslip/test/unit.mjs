import assert from 'assert';
await import('../lib.js');const TS=globalThis.TS;
assert.strictEqual(TS.fmtDur(0),'0:00:00');assert.strictEqual(TS.fmtDur(3661000),'1:01:01');assert.strictEqual(TS.fmtDur(-5),'0:00:00');
const sat=new Date(2026,11,26,12,0).getTime();
assert.strictEqual(TS.dateStr(TS.startOfWeek(sat)),'2026-12-21'); // Monday
const mon=new Date(2026,11,21,10,0).getTime();assert.strictEqual(TS.dateStr(TS.startOfWeek(mon)),'2026-12-21');
const sun=new Date(2026,11,27,10,0).getTime();assert.strictEqual(TS.dateStr(TS.startOfWeek(sun)),'2026-12-21');
const H=3600000,e=(p,s,h,rate)=>({project:p,start:s,end:s+h*H,rate});
const day=new Date(2026,11,26,9,0).getTime();
const entries=[e('A',day,2,50),e('B',day+3*H,1,100),e('A',new Date(2026,11,22,9,0).getTime(),1,50)];
const wk=TS.summarize(entries,null,TS.startOfWeek(sat),Infinity,sat);
assert.strictEqual(wk.byProject.A.ms,3*H);assert.strictEqual(TS.money(wk.byProject.A.money),'150.00');assert.strictEqual(TS.money(wk.totalMoney),'250.00');
const td=TS.summarize(entries,null,TS.startOfDay(sat),Infinity,sat);assert.strictEqual(td.totalMs,3*H);
// running timer counts up to now
const run=TS.summarize([],{project:'R',start:day,rate:10},TS.startOfDay(day),Infinity,day+30*60000);assert.strictEqual(run.totalMs,30*60000);
// overlap clipping at midnight
const night=[{project:'N',start:new Date(2026,11,25,23,0).getTime(),end:new Date(2026,11,26,1,0).getTime(),rate:60}];
assert.strictEqual(TS.summarize(night,null,TS.startOfDay(sat),Infinity,sat).totalMs,H);
// CSV
const csv=TS.toCSV([{project:'=cmd|calc, "x"',start:day,end:day+90*60000,rate:40}]);
const lines=csv.trim().split('\r\n');assert.strictEqual(lines[0],'Date,Project,Start,End,Hours,Rate,Amount');
assert.ok(lines[1].includes('"\'=cmd|calc, ""x"""'),lines[1]); // formula neutralised + escaped
assert.ok(lines[1].endsWith('1.50,40.00,60.00'),lines[1]);
console.log('timeslip unit tests passed');
