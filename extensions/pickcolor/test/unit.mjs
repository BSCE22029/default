import assert from 'assert';
await import('../lib.js');const PC=globalThis.PC;
assert.deepStrictEqual(PC.parseColor('#fff'),{r:255,g:255,b:255});
assert.deepStrictEqual(PC.parseColor('1A73E8'),{r:26,g:115,b:232});
assert.deepStrictEqual(PC.parseColor('rgb(10, 20, 30)'),{r:10,g:20,b:30});
assert.deepStrictEqual(PC.parseColor('rgba(10,20,30,0.5)'),{r:10,g:20,b:30});
assert.deepStrictEqual(PC.parseColor('hsl(0, 100%, 50%)'),{r:255,g:0,b:0});
assert.deepStrictEqual(PC.parseColor('hsl(120deg 100% 25%)'),{r:0,g:128,b:0});
['', 'abc1', '#12345', 'rgb(300,0,0)', 'hsl(1,2,3)', 'red', null, 5].forEach(x=>assert.strictEqual(PC.parseColor(x),null,String(x)));
assert.strictEqual(PC.toHex({r:26,g:115,b:232}),'#1A73E8');
assert.strictEqual(PC.toHex({r:0,g:0,b:0}),'#000000');
assert.deepStrictEqual(PC.rgbToHsl({r:255,g:0,b:0}),{h:0,s:100,l:50});
assert.deepStrictEqual(PC.rgbToHsl({r:255,g:255,b:255}),{h:0,s:0,l:100});
assert.deepStrictEqual(PC.rgbToHsl({r:0,g:0,b:255}),{h:240,s:100,l:50});
// round trip within rounding error
for(const hex of ['#1A73E8','#FF8800','#7C3AED','#0F766E','#BADA55']){const c=PC.parseColor(hex);const h=PC.rgbToHsl(c);const b=PC.hslToRgb(h.h,h.s,h.l);
  assert.ok(Math.abs(b.r-c.r)<=3&&Math.abs(b.g-c.g)<=3&&Math.abs(b.b-c.b)<=3,hex);}
const f=PC.formats({r:255,g:0,b:0});assert.deepStrictEqual(f,{hex:'#FF0000',rgb:'rgb(255, 0, 0)',hsl:'hsl(0, 100%, 50%)'});
// WCAG reference values
assert.strictEqual(PC.contrast({r:0,g:0,b:0},{r:255,g:255,b:255}).toFixed(2),'21.00');
assert.strictEqual(PC.contrast({r:119,g:119,b:119},{r:255,g:255,b:255}).toFixed(2),'4.48'); // #777 on white just fails AA
assert.strictEqual(PC.contrast({r:118,g:118,b:118},{r:255,g:255,b:255}).toFixed(2),'4.54'); // #767676 passes
const w=PC.wcag(4.54);assert.ok(w.aaNormal&&w.aaLarge&&!w.aaaNormal&&w.aaaLarge);
assert.strictEqual(PC.contrast({r:5,g:5,b:5},{r:5,g:5,b:5}),1);
assert.strictEqual(PC.shades({r:124,g:58,b:237}).length,9);
assert.deepStrictEqual(PC.shades({r:124,g:58,b:237})[4],{r:124,g:58,b:237});
assert.ok(PC.luminance(PC.shades({r:124,g:58,b:237})[0])>PC.luminance(PC.shades({r:124,g:58,b:237})[8]));
assert.strictEqual(PC.textOn({r:255,g:255,b:0}),'#000000');assert.strictEqual(PC.textOn({r:0,g:0,b:80}),'#FFFFFF');
assert.deepStrictEqual(PC.pushHistory(['#111111','#222222'],'#222222'),['#222222','#111111']);
assert.strictEqual(PC.pushHistory(Array.from({length:30},(_,i)=>'#'+String(i).padStart(6,'0')),'#ABCDEF').length,24);
console.log('pickcolor unit: all passed');
