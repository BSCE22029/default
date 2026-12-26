const assert=require('assert');const {expandText,findTrigger,validShortcut,FREE_LIMIT}=require('../lib.js');
const sn=[{shortcut:';hi',text:'Hello'},{shortcut:';hi2',text:'Hello2'}];
assert.strictEqual(findTrigger('say ;hi ',sn,true).snippet.text,'Hello');
assert.strictEqual(findTrigger(';hi2 ',sn,true).snippet.text,'Hello2');      // longest wins, no prefix clash
assert.strictEqual(findTrigger('x;hi ',sn,true),null);                        // must follow whitespace
assert.strictEqual(findTrigger(';hi',sn,true),null);                          // needs trailing space
assert.strictEqual(findTrigger('a\n;hi ',sn,true).length,4);
const many=Array.from({length:12},(_,i)=>({shortcut:';s'+i,text:'t'+i}));
assert.strictEqual(findTrigger(';s11 ',many,false),null);                     // locked on free
assert.ok(findTrigger(';s9 ',many,false));
assert.ok(findTrigger(';s11 ',many,true));
assert.strictEqual(expandText('{date} {time} {day} {month} {year} {x}',new Date(2026,11,26,9,5)),'2026-12-26 09:05 Saturday December 2026 {x}');
assert.ok(validShortcut(';a')&&!validShortcut('a')&&!validShortcut(';a b'));
console.log('lib tests passed, FREE_LIMIT',FREE_LIMIT);
