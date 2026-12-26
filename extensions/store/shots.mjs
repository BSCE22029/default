import fs from 'fs';
const now=Date.now(),H=3600e3,D=864e5;
const defs={
 pagemd:{w:360,title:'Copy any page as clean Markdown',sub:'Paste it into ChatGPT or Claude without menus, ads or clutter. Runs locally.',data:{},post:`
  document.getElementById('st').textContent='Copied. 4,128 characters, about 1,032 tokens';
  const o=document.getElementById('out');o.style.display='block';o.value='# How to Choose a Standing Desk\\n\\nSource: https://example.com/standing-desk-guide\\n\\n## What to look for\\n\\n- **Height range**: at least 25 to 50 inches\\n- **Motor**: dual motors lift heavier loads\\n\\n| Model | Price |\\n| --- | --- |\\n| Basic | $249 |';`},
 timeslip:{w:360,title:'Track time. Invoice with confidence.',sub:'One-click project timer with hourly rates, weekly totals and CSV export.',data:{running:{project:'Client website redesign',start:now-47*60e3-12e3,rate:45},rates:{'Client website redesign':45,'Firmware support':60,'Logo animation':35},entries:[
   {id:'a',project:'Firmware support',start:now-1*D-9*H,end:now-1*D-6.5*H,rate:60},{id:'b',project:'Client website redesign',start:now-2*D-8*H,end:now-2*D-4*H,rate:45},
   {id:'c',project:'Logo animation',start:now-2*D-3*H,end:now-2*D-1.5*H,rate:35},{id:'d',project:'Firmware support',start:now-3*D-9*H,end:now-3*D-5.25*H,rate:60}]},post:''},
 zonesnap:{w:360,title:'One time. Every client time zone.',sub:'Daylight saving and day changes handled. Copy a ready-to-send summary.',data:{from:'America/New_York',targets:['Europe/London','Asia/Karachi','America/Los_Angeles','Asia/Dubai','Australia/Sydney']},post:`document.getElementById('time').value='3:00 pm';document.getElementById('time').dispatchEvent(new Event('input'));`}
};
for(const [n,d] of Object.entries(defs)){
 let h=fs.readFileSync(`../${n}/popup.html`,'utf8');
 const stub=`<script>window.chrome={storage:{local:{get:(k,cb)=>cb(${JSON.stringify(d.data)}),set(){}},onChanged:{addListener(){}}}};</script>`;
 h=h.replace(/<script src="([^"]+)"><\/script>/g,(m,s)=>`<script src="../${n}/${s}"></script>`);
 h=h.replace('<script src="../'+n,stub+'<script src="../'+n);
 h=h.replace('<body>',`<div class="wrap"><div class="t">${d.title}<small>${d.sub}</small></div><div class="card"><div class="in">`).replace(/<\/body>/,'</div></div></div></body>');
 h=h.replace('</head>',`<style>html{background:linear-gradient(135deg,#f4f7fb,#fbf6ff)}body{width:auto!important;padding:0!important;margin:0}.wrap{width:1280px;height:800px;display:flex;align-items:center;justify-content:center;gap:70px}.card{background:#fff;box-shadow:0 20px 60px rgba(40,50,90,.25);border-radius:14px;transform:scale(1.15)}.in{width:${d.w}px;padding:14px}.t{width:430px;font:700 40px/1.2 system-ui;color:#1f2a44}.t small{display:block;margin-top:16px;font:400 19px/1.5 system-ui;color:#556}</style></head>`);
 h=h.replace('</div></div></div></body>',`</div></div></div><script>setTimeout(()=>{${d.post}},150)</script></body>`);
 fs.writeFileSync(`${n}-shot.html`,h);
}
