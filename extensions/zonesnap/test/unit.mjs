import assert from 'assert';
await import('../lib.js');const ZS=globalThis.ZS;
const t=ZS.parseTime;
assert.deepStrictEqual(t('3pm'),{h:15,m:0});assert.deepStrictEqual(t('3:30 PM'),{h:15,m:30});assert.deepStrictEqual(t('12am'),{h:0,m:0});
assert.deepStrictEqual(t('12 pm'),{h:12,m:0});assert.deepStrictEqual(t('15:30'),{h:15,m:30});assert.deepStrictEqual(t('0930'),{h:9,m:30});
assert.deepStrictEqual(t('noon'),{h:12,m:0});assert.deepStrictEqual(t('9 a.m.'),{h:9,m:0});
['25:00','13pm','0pm','abc','','9:75'].forEach(x=>assert.strictEqual(t(x),null,x));
const r=ZS.convert(2026,12,26,15,0,'America/New_York',['Europe/London','Asia/Karachi','America/Los_Angeles','Asia/Kolkata']);
assert.strictEqual(r[0].time,'8:00 PM');assert.strictEqual(r[0].dayDiff,0);
assert.strictEqual(r[1].time,'1:00 AM');assert.strictEqual(r[1].dayDiff,1);assert.strictEqual(r[1].offset,'UTC+5');
assert.strictEqual(r[2].time,'12:00 PM');
assert.strictEqual(r[3].time,'1:30 AM');assert.strictEqual(r[3].offset,'UTC+5:30');
// DST: US switched on 2026-03-08, UK not until 2026-03-29
const d=ZS.convert(2026,3,9,9,0,'America/New_York',['Europe/London','UTC']);
assert.strictEqual(d[0].time,'1:00 PM');assert.strictEqual(d[1].time,'1:00 PM');
const d2=ZS.convert(2026,4,1,9,0,'America/New_York',['Europe/London']);assert.strictEqual(d2[0].time,'2:00 PM'); // both on summer time
// previous day
assert.strictEqual(ZS.convert(2026,12,26,1,0,'Asia/Karachi',['America/New_York'])[0].dayDiff,-1);
// nonexistent local time (spring-forward gap) must not throw
ZS.convert(2026,3,8,2,30,'America/New_York',['UTC']);
assert.strictEqual(ZS.cityName('America/Port_of_Spain'),'Port of Spain');
console.log('zonesnap unit tests passed');
