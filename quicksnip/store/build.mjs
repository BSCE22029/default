import fs from 'fs';
const stub=(snips)=>`<script>window.chrome={storage:{local:{get:(k,cb)=>cb({snippets:${JSON.stringify(snips)},license:null,seeded:true}),set(){}},onChanged:{addListener(){}}}};</script>`;
const full=[
 {id:'1',shortcut:';proposal',text:"Hi Sam,\n\nI read your brief carefully. Here is how I would approach it:\n\n1. Audit the current setup\n2. Build and test in two milestones\n3. Hand over with documentation\n\nI can start Monday. Would you like a short call first?\n\nBest regards,\nMoiz"},
 {id:'2',shortcut:';followup',text:'Hi, just following up on my message from {day}. Is this still something you are looking at?'},
 {id:'3',shortcut:';thanks',text:'Thank you for your time today. Happy to answer any questions.'},
 {id:'4',shortcut:';sig',text:'Best regards,\nMoiz Ahmad\natronm.com'},
 {id:'5',shortcut:';hi',text:'Hi,\n\nThanks for reaching out. I will get back to you shortly.'},
 {id:'6',shortcut:';invoice',text:'Hi, attached is the invoice for the work completed in {month}. Payment is due within 7 days.'}];
// popup shot
let p=fs.readFileSync('../popup.html','utf8').replace('<link rel="stylesheet" href="popup.css">','<link rel="stylesheet" href="../popup.css"><style>html{background:linear-gradient(135deg,#eef0ff,#f8f4ff)}.wrap{width:1280px;height:800px;display:flex;align-items:center;justify-content:center;gap:60px}.card{box-shadow:0 20px 60px rgba(60,50,150,.25);border-radius:14px;overflow:hidden;background:#fff;transform:scale(.98)}.t{width:420px;font:700 38px/1.2 system-ui;color:#27235e}.t small{display:block;margin-top:14px;font:400 18px/1.5 system-ui;color:#555}body{width:auto;padding:0;background:transparent}.card>.in{width:380px;padding:14px}</style>')
 .replace(/<script src="(lib|config|popup)\.js"><\/script>/g,(m,n)=>`<script src="../${n}.js"></script>`)
 .replace('<script src="../lib.js">',stub(full)+'<script src="../lib.js">')
 .replace('<header>','<div class="wrap"><div class="t">Save it once.<br>Type a short code.<small>Replies, proposals, follow-ups and signatures, inserted anywhere you type.</small></div><div class="card"><div class="in"><header>')
 .replace('<script src="../lib.js">','</div></div></div><script src="../lib.js">');
fs.writeFileSync('popup-shot.html',p);
// demo page
const demo=`<!doctype html><meta charset=utf-8><style>
*{box-sizing:border-box}body{margin:0;width:1280px;height:800px;font:16px system-ui,sans-serif;background:linear-gradient(135deg,#eef0ff,#f8f4ff);display:flex;flex-direction:column;align-items:center;padding-top:34px}
h1{margin:0 0 6px;font-size:34px;color:#27235e}p.s{margin:0 0 22px;color:#555;font-size:18px}
.win{width:860px;background:#fff;border-radius:14px;box-shadow:0 20px 60px rgba(60,50,150,.25);overflow:hidden}
.bar{background:#27235e;color:#fff;padding:10px 16px;font-weight:600}
.f{padding:9px 16px;border-bottom:1px solid #eceef5;color:#667;display:flex;gap:10px}.f b{color:#222;font-weight:500}
#ce{min-height:420px;padding:16px;outline:0;font-size:16px;line-height:1.5;white-space:pre-wrap}
.btn{margin:10px 16px 16px;display:inline-block;background:#4f46e5;color:#fff;padding:8px 22px;border-radius:99px;font-weight:600}
.tag{position:absolute;right:40px;top:40px;background:#4f46e5;color:#fff;padding:6px 12px;border-radius:99px;font:600 14px system-ui}
</style><h1>Type <code>;proposal</code> + Space</h1><p class=s>QuickSnip turns it into your saved reply, anywhere you type.</p>
<div class=win><div class=bar>New message</div><div class=f>To <b>sam@client.com</b></div><div class=f>Subject <b>Re: Project brief</b></div>
<div id=ce contenteditable=true></div><span class=btn>Send</span></div>
${stub(full)}<script src="../lib.js"></script><script src="../content.js"></script>
<script>
const N=+new URLSearchParams(location.search).get('n')||0, S='Thanks for the brief! ;proposal ';
const ce=document.getElementById('ce');ce.focus();
(async()=>{for(let i=0;i<Math.min(N,S.length);i++){document.execCommand('insertText',false,S[i]);await new Promise(r=>setTimeout(r,5));}})();
</script>`;
fs.writeFileSync('demo.html',demo);
