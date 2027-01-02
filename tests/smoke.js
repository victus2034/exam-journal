// Click-through + bad-input test. Run: node tests/smoke.js  (needs Playwright + Chromium)
// Serves the folder itself, blocks Firebase so the app runs in "this device" mode.
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');const os=require('os');
const root=path.join(__dirname,'..');let fails=0;
const ok=(c,msg)=>{console.log((c?'PASS ':'FAIL ')+msg);if(!c)fails++;};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0])==='/'?'index.html':decodeURIComponent(q.url.split('?')[0]));
 fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end();}r.writeHead(200,{'content-type':f.endsWith('.html')?'text/html':f.endsWith('.js')?'text/javascript':'application/octet-stream'});r.end(d);});});
// Study plan, Exam dates and Subjects across exams live under More; Backup too.
const SUB=['guide','common','exams','stats','bookmarks','ready','chapwt','expref','insights'];
async function go(q,t){await q.evaluate(()=>{if(curTab==='notes')showTab('more');});if(SUB.includes(t)||t==='more')await q.click('#t-more');if(t!=='more')await q.click(SUB.includes(t)?`#v-more [data-tab=${t}]`:`[data-tab=${t}]`);}
async function backup(q){await go(q,'more');await q.click('#bkBtn');}
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
(async()=>{
 await new Promise(r=>srv.listen(0,r));const url=`http://localhost:${srv.address().port}/index.html`;
 const b=await chromium.launch();const ctx=await b.newContext();const p=await ctx.newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));const dialogs=[];p.on('dialog',d=>{dialogs.push(d.message());d.accept();});
 await p.route(/gstatic|googleapis/,r=>r.abort());
 // small fixed question bank so the PYQ tab can be tested whatever pyq.js holds
 await p.route(/pyq\.js/,r=>r.fulfill({contentType:'text/javascript',body:'window.PYQ_DATA={v:1,q:['+[['t1','sscje',2024,'sm',0,0],['t2','sscje',2023,'sm',1,2],['t3','rrbje',2024,'bm',0,1]].map(([id,ex,y,m,k,a])=>JSON.stringify({id,ex,y,sh:'S1',m,k,q:'Question '+id,o:['a','b','c','d'],a,s:'',key:'solved'})).join(',')+']};'}));
 await p.goto(url);await p.waitForFunction(()=>document.getElementById('mode').textContent.includes('device'));
 ok(await p.title()==='Victus Study'&&JSON.parse(fs.readFileSync(path.join(root,'manifest.json'))).name==='Victus Study','has its new name');
 // every tab renders
 for(const t of ['overview','guide','syllabus','common','journal','exams','more']){await go(p,t);ok(await p.isVisible('#v-'+t),'tab '+t+' shows');}
 // syllabus: tick a topic, mark all done, reset
 await go(p,'syllabus');await p.click('[data-mod=rcc]');await p.click('[data-m=rcc][data-k="0"]');
 ok((await p.textContent('[data-m=rcc][data-k="0"]'))==='Learning','topic cycles to Learning');
 await p.click('[data-all=rcc][data-v="2"]');ok((await p.textContent('[data-mod=rcc]')).includes('17/17'),'mark all done');
 await p.click('[data-all=rcc][data-v="0"]');ok((await p.textContent('[data-mod=rcc]')).includes('0/17'),'reset');
 // common filters
 await go(p,'common');await p.click('[data-cmt=tech]');await p.click('[data-cmx=ibps]');
 ok((await p.textContent('#cmtable')).includes('No subject matches'),'common: tech + IBPS = none');await p.click('[data-cmclr]');
 // journal
 await go(p,'journal');const today=iso(new Date());
 const tom=new Date();tom.setDate(tom.getDate()+1);
 async function entry(o){await p.selectOption('#jType',o.type||'Study');for(const k of ['jDate','jHours','jScore','jTotal']){if(o[k]!==undefined&&await p.isVisible('#'+k))await p.fill('#'+k,String(o[k]));}
  await p.evaluate(()=>document.getElementById('jtoast').textContent='');
  await p.evaluate(()=>{const f=document.getElementById('jform');f.noValidate=true;f.requestSubmit();});await p.waitForTimeout(80);
  return {toast:await p.textContent('#jtoast'),n:await p.$$eval('#ledger .entry',e=>e.length)};}
 let r=await entry({jDate:today,jHours:'3.5'});ok(r.toast==='Saved'&&r.n===1,'valid entry saves');
 r=await entry({jDate:iso(tom),jHours:'2'});ok(r.n===1&&/future/.test(r.toast),'future date refused');
 r=await entry({jDate:today,jHours:'-2'});ok(r.n===1&&/between 0 and 18/.test(r.toast),'negative hours refused');
 r=await entry({jDate:today,jHours:'500'});ok(r.n===1&&/between 0 and 18/.test(r.toast),'500 hours refused');
 r=await entry({jDate:today,jHours:'18'});r=await entry({jDate:today,jHours:'3'});ok(r.n===2&&/24h/.test(r.toast),'over 24h a day refused');
 r=await entry({jDate:'',jHours:'1'});ok(r.n===2&&/real date/.test(r.toast),'empty date refused');
 r=await entry({jDate:'2026-10-01',jHours:'2',type:'Mock',jScore:'150',jTotal:''});ok(r.n===2&&/total/.test(r.toast),'mock without total refused');
 r=await entry({jDate:'2026-10-01',jHours:'2',type:'Mock',jScore:'250',jTotal:'200'});ok(r.n===2&&/more than the total/.test(r.toast),'mock score over total refused');
 r=await entry({jDate:'2026-10-01',jHours:'2',type:'Mock',jScore:'150',jTotal:'0'});ok(r.n===2&&/total/.test(r.toast),'mock total 0 refused');
 r=await entry({jDate:'2026-10-01',jHours:'2',type:'Mock',jScore:'-10',jTotal:'200'});ok(r.n===3,'negative marking score allowed');
 // this week ignores future-dated entries stored by older builds
 await p.evaluate(()=>{state.journal.push({id:'fut',date:'2099-01-01',hours:9,type:'Study'});saveLocal();});
 await go(p,'overview');ok((await p.textContent('#stats')).includes('This week21.5h'),'this week skips future entries');
 // dashboard: PYQ correct / tried, accuracy, red alert, bookmarks, goal, stats, theme
 await go(p,'journal');await p.evaluate(()=>{const m=document.getElementById('jModule');if(![...m.options].some(o=>o.value==='sm'))m.add(new Option('SOM','sm'));m.value='sm';});
 r=await entry({type:'PYQ',jDate:'2026-10-02',jHours:'1',jScore:'25',jTotal:'20'});ok(/more than questions tried/.test(r.toast),'PYQ: correct over tried refused');
 r=await entry({type:'PYQ',jDate:'2026-10-02',jHours:'1',jScore:'5',jTotal:''});ok(/fill both/.test(r.toast),'PYQ: only one of correct/tried refused');
 r=await entry({type:'PYQ',jDate:'2026-10-02',jHours:'1',jScore:'4.5',jTotal:'20'});ok(/whole numbers/.test(r.toast),'PYQ: fractional correct refused');
 await p.evaluate(()=>{const m=document.getElementById('jModule');m.value='sm';});
 r=await entry({type:'PYQ',jDate:'2026-10-02',jHours:'1',jScore:'3',jTotal:'20'});ok(r.toast==='Saved','PYQ: 3 of 20 saves');
 ok((await p.textContent('#ledger')).includes('3/20 correct · 15%'),'PYQ entry shows accuracy');
 await go(p,'overview');ok((await p.textContent('#stats')).includes('PYQ accuracy15%'),'progress card shows PYQ accuracy');
 ok((await p.textContent('#oalert')).includes('PYQ accuracy 15%'),'red alert lists a subject under 50%');
 await p.selectOption('#goalSel','8');ok(await p.evaluate(()=>state.plan.goal===8&&JSON.parse(localStorage.getItem(LKEY)).plan.goal===8),'daily goal saved');
 await go(p,'syllabus');if((await p.getAttribute('[data-mod=rcc]','aria-expanded'))!=='true')await p.click('[data-mod=rcc]');await p.click('[data-bm="rcc|0"]');ok(await p.evaluate(()=>state.plan.bm.length===1),'star bookmarks a topic');
 await go(p,'bookmarks');ok((await p.$$('#bmbody .unr')).length===1,'bookmark listed under More');await p.click('#bmbody [data-bm="rcc|0"]');ok((await p.textContent('#bmbody')).includes('No bookmarks yet'),'unstar removes it');
 ok(await p.evaluate(()=>normalize({plan:{bm:['rcc|nope','zz|x',5,'sm|'+MODS.sm.ids[0],'sm|'+MODS.sm.ids[0]],goal:99}}).plan.bm.length===1&&normalize({plan:{goal:99}}).plan.goal===18),'bad bookmarks and goal cleaned');
 await go(p,'stats');ok((await p.$$('#stbody .hm i')).length===84&&(await p.textContent('#stbody')).includes('Strength'),'stats: 12-week heatmap + subject table');
 await p.click('#themeBtn');const th1=await p.evaluate(()=>document.documentElement.dataset.theme);await p.click('#themeBtn');const th2=await p.evaluate(()=>document.documentElement.dataset.theme);
 ok(th1&&th2&&th1!==th2&&(await p.evaluate(()=>localStorage.getItem('ej-theme')))===th2,'theme button toggles and remembers');
 // PYQ bank: practice records attempts, filters, save, timed test, log prefill, bad attempt data cleaned
 await p.click('#t-bank');await p.waitForSelector('[data-qa]');ok((await p.textContent('#bkbody')).includes('3 Qs'),'bank loads questions');
 await p.click('[data-qa="t1|1"]');ok(await p.evaluate(()=>state.pq.a.t1.r===0&&state.pq.a.t1.n===1),'wrong answer recorded');
 ok(!!(await p.$('.qo.right'))&&!!(await p.$('.qo.wrong'))&&(await p.textContent('.qsol')).includes('Answer: A'),'answer and key shown after a pick');
 await p.click('[data-qa="t1|0"]').catch(()=>{});ok(await p.evaluate(()=>state.pq.a.t1.n===1),'second tap on a revealed question not counted');
 await p.click('[data-bkst=wrong]');ok((await p.textContent('#bkbody')).includes('1 question match'),'Got wrong filter');await p.click('[data-bkst=all]');
 {const az=a=>a.length>1&&a.every((x,i)=>!i||a[i-1].localeCompare(x,'en',{sensitivity:'base'})<=0);
 const opts=(await p.$$eval('#bkM option',o=>o.slice(1).map(x=>x.textContent.replace(/ \(\d+\)$/,''))));ok(az(opts)&&opts[0]==='Building Materials','PYQ subject filter is A–Z');
 const tbl=await p.$$eval('#bkbody [data-bkm]',b=>b.map(x=>x.textContent));ok(az(tbl)&&tbl.join()===opts.join(),'By subject table is A–Z (not by question count)');
 ok(await p.evaluate(()=>{const keep=bankBy;bankBy=Object.fromEntries(CIVIL.map(m=>[m,{n:1,k:{}}]));const L=bankMods().map(modName);bankBy=keep;return L.length===CIVIL.length&&L.every((x,i)=>!i||L[i-1].localeCompare(x,'en',{sensitivity:'base'})<=0);}),'all 16 civil subjects sort A–Z');}
 // PYQ area filter: chips with counts, narrows subjects, works for timed test and exam paper
 {const body=()=>p.textContent('#bkbody');
 ok((await p.textContent('[data-bkar=str]')).includes('Structural 2')&&(await p.textContent('[data-bkar=bmc]')).includes('Building & construction 1')&&!(await p.$('[data-bkar=wat]'))&&(await p.textContent('[data-bkar=""]')).includes('All areas 3'),'PYQ area chips show only areas with questions, with counts');
 await p.click('[data-bkar=str]');ok((await body()).includes('2 questions match')&&(await p.$$eval('#bkM option',o=>o.slice(1).map(x=>x.value).join()))==='sm'&&(await p.$$eval('#bkbody [data-bkm]',b=>b.map(x=>x.dataset.bkm).join()))==='sm','Structural: only its questions, subjects and table rows');
 await p.selectOption('#bkM','sm');await p.click('[data-bkar=bmc]');ok(await p.evaluate(()=>bk.ar==='bmc'&&bk.m===''&&bk.k===null)&&(await body()).includes('1 question match'),'switching area clears a subject from another area');
 ok((await p.textContent('[data-bkar=str]')).includes('Structural 2'),'area counts ignore the picked subject');
 await p.click('[data-bkmode=test]');ok((await body()).includes('Timed test · Building & construction'),'timed test names the area');
 await p.click('[data-bkar=str]');await p.click('[data-bkmode=paper]');ok((await body()).includes('Exam paper · Structural'),'exam paper names the area');
 await p.click('[data-ppstart="2|3"]');ok(await p.evaluate(()=>bk.paper&&bk.paper.ar==='str'&&bk.paper.qs.length===2&&bk.paper.qs.every(id=>PYQ_DATA.q.find(q=>q.id===id).m==='sm'))&&(await body()).includes('Question 1 of 2 · Structural'),'area paper: only that area, area shown while solving');
 await p.click('[data-ppsubmit]');ok((await body()).includes('Paper result · Structural'),'area paper result names the area');
 await p.click('[data-pplog]');ok((await p.inputValue('#jTopics')).includes('Structural')||(await p.evaluate(()=>document.getElementById('jNotes')&&document.getElementById('jNotes').value.includes('Structural'))),'logged area paper mentions the area');
 await p.click('#t-bank');await p.waitForSelector('[data-bkar]');
 await p.evaluate(()=>{localStorage.setItem('ej-paper',JSON.stringify({qs:['t1'],ar:'zz',pick:{},t0:Date.now(),lim:60000,neg:0,cur:0}));bk.paper=null;loadPaper();});ok(await p.evaluate(()=>bk.paper&&bk.paper.ar===''),'saved paper with a bad area is cleaned');
 await p.evaluate(()=>{bk.paper=null;savePaper();bk.mode='prac';renderBank();});
 await p.click('[data-bkm=sm]');ok(await p.evaluate(()=>bk.ar==='str'&&bk.m==='sm'),'subject link keeps a matching area');
 await p.evaluate(()=>{bk.ar='bmc';renderBank();});await p.evaluate(()=>{const b=document.createElement('button');b.dataset.bkm='sm';document.getElementById('bkbody').appendChild(b);b.click();});ok(await p.evaluate(()=>bk.ar===''&&bk.m==='sm'),'subject from another area clears the area');
 await p.selectOption('#bkM','');await p.click('[data-bkar=""]');ok((await body()).includes('3 questions match'),'All areas back to every question');}
 await p.selectOption('#bkEx','rrbje');ok((await p.textContent('#bkbody')).includes('1 question match'),'exam filter');await p.selectOption('#bkEx','');
 await p.click('[data-qbm]');ok(await p.evaluate(()=>state.pq.bm.length===1),'question saved');
 await p.click('[data-bkmode=test]');await p.click('[data-bktest="3"]');ok(await p.evaluate(()=>bk.test&&bk.test.qs.length===3),'timed test starts with 3 questions');
 await p.click('[data-tqa="t2|2"]');await p.click('[data-tqa="t3|0"]');await p.click('[data-bksubmit]');
 ok(await p.evaluate(()=>bk.test.done.c===1&&bk.test.done.a===2&&state.pq.a.t2.r===1&&state.pq.a.t3.r===0),'test scored, answered questions recorded');
 await p.click('[data-bklog]');ok((await p.inputValue('#jType'))==='PYQ'&&(await p.inputValue('#jScore'))==='1'&&(await p.inputValue('#jTotal'))==='2'&&await p.isVisible('#jScore'),'Log this test fills the log form');
 ok(await p.evaluate(()=>JSON.parse(localStorage.getItem(LKEY)).pq.a.t2.n===1),'bank attempts saved on device');
 ok(await p.evaluate(()=>{const c=cleanPq({a:{ok1:{r:1,n:2,w:9,d:'x'},'bad id!':{n:1},z:{n:0}},bm:['ok1','ok1','../x',3]});return Object.keys(c.a).join()==='ok1'&&c.a.ok1.w===2&&c.a.ok1.d===''&&c.bm.join()==='ok1';}),'bad bank data cleaned');
 // topic filter, numerical vs theory, exam paper (random, palette, mark for review, negative marking, survives reload, time up)
 await p.click('#t-bank');await p.waitForSelector('#bkM');ok(!(await p.$('#bkK')),'no topic picker until a subject is picked');
 await p.selectOption('#bkM','sm');ok((await p.$$eval('#bkK option',o=>o.length))===3,'topic picker lists the subject topics that have questions');
 await p.selectOption('#bkK','1');ok((await p.textContent('#bkbody')).includes('1 question match')&&await p.evaluate(()=>bk.k===1),'topic filter');
 await p.selectOption('#bkK','');await p.selectOption('#bkM','');ok(await p.evaluate(()=>bk.k===null&&bk.m===''),'topic filter cleared');
 ok(await p.evaluate(()=>{const N=(q,o)=>nuCalc({q,o});return N('A 2 m long cantilever carries a point load of 10 kN at its free end. Find the maximum bending moment.',['10 kN-m','20 kN-m','5 kN-m','40 kN-m'])
  &&N('A soil has a liquid limit of 62% and a plastic limit of 25%. Its USCS group symbol is:',['ML','CL','MH','CH'])
  &&!N('As per IS 456:2000, the minimum grade of concrete for RCC is:',['M15','M20','M25','M30'])
  &&!N('Which test is used to find the initial setting time of cement?',['Vicat test','Slump test','Soundness test','Fineness test'])
  &&!N('The dynamic gauge used for cant on broad gauge (IRS 2024) is:',['1750 mm','1850 mm','1950 mm','2050 mm']);}),'numerical vs theory rule');
 await p.evaluate(()=>{window.PYQ_DATA.q[1].nu=1;nuMemo=new Map();renderBank();});ok((await p.textContent('[data-bknu=num]')).includes('1'),'Numerical chip counts');
 await p.click('[data-bknu=num]');ok((await p.textContent('#bkbody')).includes('1 question match')&&(await p.textContent('#bkbody')).includes('Numerical'),'numerical filter and tag');
 await p.click('[data-bknu=thy]');ok((await p.textContent('#bkbody')).includes('2 questions match'),'theory filter');
 await p.click('[data-bknu=""]');await p.evaluate(()=>{delete window.PYQ_DATA.q[1].nu;nuMemo=new Map();renderBank();});
 // practice: Random order, In order carries on where it was, the question just answered stays on screen under Got wrong
 {const qt=()=>p.textContent('.qcard .qtext'),body=()=>p.textContent('#bkbody');
 await p.click('[data-bkmode=prac]');await p.evaluate(()=>{bk.i=0;bk.shown={};renderBank();});
 ok((await p.getAttribute('[data-bkrnd]','aria-pressed'))==='false'&&(await qt())==='Question t1','practice starts in order');
 await p.click('[data-bknav="1"]');ok((await qt())==='Question t2'&&!(await body()).includes('random order'),'In order: Next goes to Q 2');
 await p.click('[data-bkrnd]');ok(await p.evaluate(()=>bk.rnd&&!!bk.ro&&bk.ro.ids.slice().sort().join()==='t1,t2,t3')&&(await body()).includes('Q 1 / 3 · random order')&&(await p.getAttribute('[data-bkrnd]','aria-pressed'))==='true','Random on: a shuffled order of the same questions');
 const seen=[];for(let i=0;i<3;i++){seen.push(await qt());if(i<2)await p.click('[data-bknav="1"]');}
 ok(new Set(seen).size===3&&seen.join()===(await p.evaluate(()=>bk.ro.ids.map(id=>'Question '+id).join())),'Random: Next walks every question once, in the shuffled order');
 ok(await p.$eval('[data-bknav="1"]',b=>b.disabled)&&!(await p.$eval('[data-bknav="-1"]',b=>b.disabled)),'Random: Next stops at the last, Prev goes back');
 await p.click('[data-bknav="-1"]');ok((await qt())===seen[1],'Random: Prev shows the one before');
 await p.click('[data-bknew]');ok((await body()).includes('random order'),'Next not tried keeps Random on');
 await p.selectOption('#bkEx','rrbje');ok((await body()).includes('Q 1 / 1 · random order'),'Random follows the filters');await p.selectOption('#bkEx','');
 ok(await p.evaluate(()=>bk.ro.ids.length===3&&bk.ro.p===0),'changing filters makes a new random order');
 await p.click('[data-bkrnd]');ok((await qt())==='Question t1'&&(await body()).includes('Q 1 / 3')&&(await p.getAttribute('[data-bkrnd]','aria-pressed'))==='false','Random off: back in order');
 await p.click('[data-bknav="1"]');await p.click('[data-bkrnd]');await p.click('[data-bkrnd]');ok((await qt())==='Question t2'&&(await body()).includes('Q 2 / 3'),'Random off carries on from the in-order place');
 ok(await p.evaluate(()=>{const s=new Set();for(let i=0;i<30;i++){bk.ro=null;bk.rnd=true;pracList();s.add(bk.ro.ids.join());}bk.rnd=false;bk.ro=null;return s.size>1;}),'each Random switch-on makes a fresh order');
 await p.evaluate(()=>{bk.shown={};renderBank();});await p.click('[data-bkst=wrong]');ok((await body()).includes('2 questions match')&&(await qt())==='Question t1','Got wrong lists the 2 wrong ones');
 await p.click('[data-qa="t1|0"]');ok(await p.evaluate(()=>state.pq.a.t1.r===1)&&(await qt())==='Question t1'&&!!(await p.$('.qsol'))&&(await body()).includes('Q 1 / 2')&&(await body()).includes('1 question match'),'Got wrong: question answered right stays on screen with its answer');
 await p.click('[data-bknav="1"]');ok((await qt())==='Question t3','Got wrong: Next still goes on to the next');
 await p.click('[data-bkst=all]');await p.click('[data-bkst=wrong]');ok((await body()).includes('Q 1 / 1')&&(await qt())==='Question t3','Got wrong: answered-right question drops out after the filter changes');
 await p.click('[data-bkst=all]');}
 ok(await p.evaluate(()=>{const L=[];for(let i=0;i<20;i++)L.push({id:'b'+i,m:'bm'},{id:'s'+i,m:'sa'});const P=pickPaper(L,18,'sscje');return P.length===18&&new Set(P.map(q=>q.id)).size===18&&P.filter(q=>q.m==='bm').length===17;}),'paper mixes subjects by SSC JE weight (17 BMC : 1 TOS, never fewer than 1)');
 ok(await p.evaluate(()=>{const L=[];for(let i=0;i<20;i++)L.push({id:'g'+i,m:'ga'},{id:'s'+i,m:'soil'});const e0=bk.ex;bk.ex='gate';const P=pickPaper(L,29);const s=paperEx();bk.ex=e0;return s==='gatece'&&P.filter(q=>q.m==='ga').length===15;}),'paper with the GATE filter uses GATE marks (15 aptitude : 14 soil)');
 await p.click('[data-bkmode=paper]');ok((await p.$$eval('[data-ppstart]',b=>b.map(x=>x.dataset.ppstart).join()))==='3|4','paper size fits a small bank');
 await p.click('[data-ppneg="0.25"]');await p.click('[data-ppstart="3|4"]');
 ok(await p.evaluate(()=>bk.paper&&bk.paper.qs.length===3&&new Set(bk.paper.qs).size===3&&bk.paper.neg===0.25),'paper starts with 3 different questions');
 ok((await p.$$eval('.ppal .pp',x=>x.length))===3&&(await p.textContent('#bkbody')).includes('Question 1 of 3'),'one question at a time with a palette');
 {const ids=await p.evaluate(()=>bk.paper.qs),key={t1:0,t2:2,t3:1};
 await p.click(`[data-ppa="${ids[0]}|${key[ids[0]]}"]`);await p.click('[data-ppnav="1"]');await p.click(`[data-ppa="${ids[1]}|${(key[ids[1]]+1)%4}"]`);await p.click('[data-ppmark]');
 ok(await p.evaluate(()=>bk.paper.cur===2&&bk.paper.mark[bk.paper.qs[1]]===1)&&!!(await p.$('.ppal .pp.am'))&&!!(await p.$('.ppal .pp.an')),'mark for review moves on and shows in the palette');
 await p.click('[data-ppgo="0"]');await p.click('[data-ppclr]');ok(await p.evaluate(()=>bk.paper.pick[bk.paper.qs[0]]==null),'Clear removes an answer');await p.click(`[data-ppa="${ids[0]}|${key[ids[0]]}"]`);}
 await p.reload();await p.click('#t-bank');await p.waitForSelector('[data-ppsubmit]');ok(await p.evaluate(()=>Object.keys(bk.paper.pick).length===2&&bk.paper.mark[bk.paper.qs[1]]===1),'paper in progress survives a reload');
 {const n0=await p.evaluate(()=>bk.paper.qs.reduce((a,id)=>a+(state.pq.a[id]?state.pq.a[id].n:0),0));
 dialogs.length=0;await p.click('[data-ppsubmit]');ok(dialogs.some(d=>/1 question not answered/.test(d)),'submit warns about an unanswered question');
 ok(await p.evaluate(n0=>{const r=paperScore(bk.paper,bankById());return r.c===1&&r.w===1&&r.s===1&&r.marks===0.75&&bk.paper.qs.reduce((a,id)=>a+(state.pq.a[id]?state.pq.a[id].n:0),0)===n0+2;},n0)&&(await p.textContent('#bkbody')).includes('0.75'),'paper scored with −¼, answered questions recorded');}
 await p.click('[data-pprv=wrong]');ok((await p.$$eval('#bkbody .qcard',x=>x.length))===1,'review shows only the wrong answer');
 await p.click('[data-pplog]');ok((await p.inputValue('#jScore'))==='1'&&(await p.inputValue('#jTotal'))==='2'&&/exam paper/.test(await p.inputValue('#jTopics'))&&!(await p.evaluate(()=>localStorage.getItem('ej-paper'))),'Log this paper fills the form and clears the paper');
 await p.evaluate(()=>localStorage.setItem('ej-paper',JSON.stringify({qs:['t1','t2'],pick:{t1:0,t2:'x'},t0:Date.now()-120000,lim:60000,neg:5,cur:9})));
 await p.reload();await p.click('#t-bank');await p.waitForSelector('[data-pplog]');ok(await p.evaluate(()=>bk.paper.done&&bk.paper.neg===0&&bk.paper.done.ms===60000&&paperScore(bk.paper,bankById()).c===1),'paper whose time ran out is submitted on open, bad saved data cleaned');
 await p.click('[data-ppexit]');await p.click('[data-bkmode=prac]');
 // question packs: import from a file, private, bad rows dropped, answered, replace keeps answers, remove
 {const pf=path.join(os.tmpdir(),'ej-pack.json');fs.writeFileSync(pf,JSON.stringify({pack:'exam-journal-qpack',v:1,id:'som-dpp',name:'SOM DPPs',q:[{id:'d1-1',m:'sm',k:0,q:'Pack Q one',o:['w','x','y','z'],a:2,s:'because',src:'DPP 01'},{id:'d1-2',m:'sm',k:99,q:'Pack Q two',o:['w','x','y','z'],a:0},{id:'bad',m:'nope',q:'x',o:['a','b','c','d'],a:0},{id:'bad2',m:'sm',q:'x',o:['a','b'],a:0},{id:'bad3',m:'sm',q:'<img src=x onerror=alert(1)>',o:['a','b','c','d'],a:7}]}));
 await p.click('#t-bank');await p.setInputFiles('#pkFile',pf);await p.waitForTimeout(200);
 ok(await p.evaluate(()=>packs['som-dpp']&&packs['som-dpp'].q.length===2&&bankQ().length===5&&packs['som-dpp'].q[1].k===null),'pack imported, bad rows dropped, bad topic cleared');
 ok(await p.evaluate(()=>!!JSON.parse(localStorage.getItem('ej-qpacks'))['som-dpp']&&!JSON.stringify(JSON.parse(localStorage.getItem(LKEY))).includes('Pack Q one')),'pack kept on device, outside the journal data');
 ok((await p.textContent('#bkbody')).includes('SOM DPPs')&&(await p.textContent('#bkbody')).includes('5 Qs'),'pack listed and counted');
 await p.evaluate(()=>{bk.test=null;bk.mode='prac';renderBank();});await p.selectOption('#bkEx','dpp');ok((await p.textContent('#bkbody')).includes('2 questions match'),'Your packs filter');
 await p.click('[data-qa="p-som-dpp-d1-1|2"]');ok(await p.evaluate(()=>state.pq.a['p-som-dpp-d1-1'].r===1)&&(await p.textContent('.qsol')).includes('answer key from your pack'),'pack question answered with pack key');
 dialogs.length=0;await p.setInputFiles('#pkFile',pf);await p.waitForTimeout(200);ok(dialogs.some(d=>/Replace your pack/.test(d))&&await p.evaluate(()=>state.pq.a['p-som-dpp-d1-1'].n===1),'re-import asks to replace and keeps answers');
 fs.writeFileSync(pf,'{"nope":1}');dialogs.length=0;await p.setInputFiles('#pkFile',pf);await p.waitForTimeout(200);ok(dialogs.some(d=>/isn't a question pack/.test(d)),'wrong file refused');
 await p.reload();await p.click('#t-bank');await p.waitForSelector('[data-pkdel]');ok(await p.evaluate(()=>bankQ().length===5),'pack survives reload');
 await p.click('[data-pkdel="som-dpp"]');ok(await p.evaluate(()=>!packs['som-dpp']&&bankQ().length===3&&!JSON.parse(localStorage.getItem('ej-qpacks'))['som-dpp']),'pack removed');}

 // short notes: imported from a file, private, cleaned (no scripts), opened from a topic in Subjects, fit a phone, survive reload, removed
 {const nf=path.join(os.tmpdir(),'ej-notes.json');const big='<div class="g"><div class="c w"><h3>Card</h3><div class="tw"><table><tr>'+'<td>cell</td>'.repeat(30)+'</tr></table></div><span class="f">σ = P/A</span> '+'long text '.repeat(200)+'</div></div>';
  fs.writeFileSync(nf,JSON.stringify({pack:'exam-journal-notes',v:1,id:'t-notes',m:'sm',name:'T notes',ch:[{id:'c1',n:1,t:'Chapter one',sub:'sub one',k:[0],qn:'3/1',html:'<div class="intro">Big idea ONE<img src=x onerror="parent.hacked=1"><script>parent.hacked=2<\/script><a href="javascript:parent.hacked=3">link</a></div>'+big},{id:'c2',n:2,t:'Chapter two',k:[1,99],html:'<p>Two body</p>'},{id:'c3',n:3,t:'Empty',k:[2],html:'  '}]}));
  await go(p,'more');await p.click('#v-more [data-tab=notes]');ok((await p.textContent('#ntbar')).includes('No short notes yet'),'notes: empty state');
  await p.setInputFiles('#ntFile',nf);await p.waitForTimeout(200);
  ok(await p.evaluate(()=>notes['t-notes']&&notes['t-notes'].ch.length===2&&notes['t-notes'].ch[1].k.join()==='1'&&!!JSON.parse(localStorage.getItem('ej-notes'))['t-notes']&&!JSON.stringify(JSON.parse(localStorage.getItem(LKEY))).includes('Big idea ONE')),'notes: imported, empty chapter and bad topic dropped, kept outside journal data');
  ok((await p.textContent('#ntbar')).includes('Chapter one')&&(await p.textContent('#ntbar')).includes('2 chapters'),'notes: chapter list');
  await p.click('[data-ntopen="t-notes|0"]');await p.waitForFunction(()=>{const f=document.querySelector('.ntf');return f&&f.contentDocument&&f.contentDocument.body&&f.contentDocument.body.textContent.includes('Big idea ONE');});await p.waitForTimeout(150);
  ok(await p.evaluate(()=>{const d=document.querySelector('.ntf').contentDocument;return !d.querySelector('script,img,a')&&!window.hacked&&document.querySelector('.ntf').sandbox.value==='allow-same-origin';}),'notes: scripts, images and links stripped, frame sandboxed');
  ok(await p.evaluate(()=>{const f=document.querySelector('.ntf');return Math.abs(f.offsetHeight-f.contentDocument.body.getBoundingClientRect().height)<3;}),'notes: frame sized to its content (no inner scroll)');
  // 2027-01-02.56: no scrollbar of its own (even with too-wide or overhanging note content), one left and right edge, interactive pictures
  ok(await p.evaluate(async()=>{const f=document.querySelector('.ntf'),b=f.contentDocument.body,x=f.contentDocument.createElement('div');x.innerHTML='<div style="width:3000px;height:20px"></div><p style="margin-bottom:40px">end</p>';b.append(x);await new Promise(r=>setTimeout(r,200));
   const d=f.contentDocument.documentElement,c=f.contentDocument.defaultView.getComputedStyle(d),good=f.scrolling==='no'&&c.overflowY==='hidden'&&c.overflowX==='hidden'&&d.clientWidth===f.clientWidth&&b.scrollWidth>=3000&&f.clientHeight>=x.getBoundingClientRect().bottom+39;x.remove();await new Promise(r=>setTimeout(r,200));return good;}),'notes: only the page scrolls, never the frame; wide content still reachable');
  await p.waitForSelector('.picp svg.pic');
  ok(await p.evaluate(()=>{const e=['.ntnav','.nth','.picp','.ntf','.ntdn'].map(s=>document.querySelector(s).getBoundingClientRect());return e.every(r=>Math.abs(r.left-e[0].left)<1&&Math.abs(r.right-e[0].right)<1);}),'notes: bar, title, picture, notes and buttons share both edges');
  {const a=await p.textContent('.pico');await p.fill('.picp input[data-k=p]','-40');ok((await p.textContent('.pico'))!==a&&(await p.textContent('.picsay')).includes('compression'),'picture: moving a control changes the drawing and numbers');
   await p.click('.picp [data-k=e][data-v="70"]');ok(await p.getAttribute('.picp [data-k=e][data-v="70"]','aria-pressed')==='true','picture: buttons switch');await p.click('[data-picr]');ok(await p.textContent('.pico')===a,'picture: Reset');
   ok(await p.evaluate(()=>{const bad=[];for(const k in PICS.sm){const P=PICS.sm[k];let L=[{}];for(const x of P.c){const o=x.o?x.o.map(y=>y[0]):[x.r[0],x.d,x.r[1],...(x.r[0]<0?[0]:[])];L=L.flatMap(s=>o.map(v=>({...s,[x.k]:v})));}for(const s of L)if(/NaN|Infinity|undefined/.test(JSON.stringify(P.f(s))))bad.push(k);}return Object.keys(PICS.sm).length===MODS.sm.t.length&&!bad.length;}),'pictures: every SOM topic has one, no broken numbers at any end of a control');
   ok(await p.evaluate(()=>Object.values(PICS.sm).every(x=>x.w&&x.w.length===4&&x.w.every(y=>y.length>15))&&document.querySelectorAll('.picw dd').length===4),'pictures: each has high, low, good and a real-life example');
   const o=(k,v)=>p.evaluate(([k,v])=>PICS.sm[k].f(v).o.map(x=>x[1]).join('|'),[k,v]);
   ok((await o(6,{m:20,b:100,d:200,y:100})).includes('30 MPa')&&(await o(8,{x:80,y:20,t:40,a:0})).includes('100 / 0 MPa')&&(await o(13,{e:1,l:3})).includes('114 kN')&&(await o(4,{y:0,w:20,a:2,q:10})).includes('26.7 kN·m')&&(await o(11,{t:1.5,d:60,k:0})).includes('35.4 MPa')&&(await o(16,{z:0,a:10,b:20,w:100})).includes('6.67 N/mm'),'pictures: numbers match hand-worked answers');}
  // 2027-01-02.57: Structural Analysis, RCC and Building Materials have their own picture files, loaded for the subject being read
  ok(await p.evaluate(()=>Object.keys(PICS).join()==='sm'),'pictures: another subject is not loaded before it is needed');
  ok(await p.evaluate(async()=>{const bad=[];for(const m of PICMODS){await loadPics(m);const S=PICS[m]||{};if(Object.keys(S).length!==MODS[m].t.length)bad.push(m+' count');
   for(const k in S){const P=S[k];let L=[{}];for(const x of P.c){const o=x.o?x.o.map(y=>y[0]):[x.r[0],x.d,x.r[1],...(x.r[0]<0?[0]:[])];L=L.flatMap(s=>o.map(v=>({...s,[x.k]:v})));}for(const s of L)if(/NaN|Infinity|undefined/.test(JSON.stringify(P.f(s))))bad.push(m+k);if(!P.w||P.w.length!==4||!P.w.every(y=>y.length>15))bad.push(m+k+' text');}}return bad.join()==='';}),'pictures: every Structural Analysis, RCC and Building Materials topic has one, with its four lines and no broken numbers');
  {const o=(m,k,v)=>p.evaluate(([m,k,v])=>PICS[m][k].f(v).o.map(x=>x[1]).join('|'),[m,k,v]);
   ok((await o('sa',4,{d:10,w:10})).startsWith('1250 kN|500 kN|1346 kN')&&(await o('rcc',4,{y:415,a:900,d:450})).includes('121.6 kN·m')&&(await o('rcc',8,{t:12,v:60,m:80})).startsWith('124 kN|18.8 kN·m|98.8 kN·m')&&(await o('rcc',14,{h:4,b:2.4,f:30})).startsWith('48 kN/m')&&(await o('rcc',15,{h:4,d:8,y:100})).includes('1207 mm²')&&(await o('bm',1,{d:3,w:3.4,s:8})).startsWith('13.3 %')&&(await o('bm',10,{f:25,s:4})).startsWith('31.6 MPa'),'pictures: new subjects match hand-worked answers');
   ok(await p.evaluate(async()=>{const b=notes;notes={r:cleanNotes({id:'r',m:'rcc',name:'R',ch:[{id:'a',n:1,t:'Beams',k:[4],html:'<div class="syg"><div class="sy"><span class="sk">Sapwood</span><span class="sm">word</span><span class="su">mm</span></div><div class="sy"><span class="sk">b</span><span class="sm">width</span><span class="su">mm</span></div></div>'}]})};openNote('r',0);await new Promise(r=>setTimeout(r,500));
    const d=document.querySelector('.ntf').contentDocument,k=[...d.querySelectorAll('.sk')].map(e=>e.getBoundingClientRect()),pic=!!document.querySelector('.picp svg.pic')&&document.querySelector('.picp').textContent.includes('beam turns brittle');notes=b;openNote('t-notes',0);await new Promise(r=>setTimeout(r,300));return pic&&Math.abs(k[0].height-k[1].height)<1;}),'notes: an RCC chapter shows its own picture, and a long symbol stays on one line');}
  await p.setViewportSize({width:390,height:800});await p.waitForTimeout(300);
  ok(await p.evaluate(()=>{const d=document.querySelector('.ntf').contentDocument;return d.documentElement.scrollWidth<=d.documentElement.clientWidth+1&&document.documentElement.scrollWidth<=391;}),'notes: no sideways scroll on a phone (wide table scrolls in its box)');
  ok(await p.evaluate(()=>{const f=document.querySelector('.ntf');return Math.abs(f.offsetHeight-f.contentDocument.body.getBoundingClientRect().height)<3;}),'notes: frame re-fits after resize');
  ok(!(await p.isVisible('nav.tabs')),'phone: bottom bar hidden while reading notes');
  await p.evaluate(()=>scrollTo(0,document.body.scrollHeight));await p.waitForTimeout(150);ok(await p.isVisible('#toTop.on'),'phone: back-to-top arrow shows after scrolling');
  await p.click('#toTop');await p.waitForFunction(()=>scrollY<5,null,{timeout:3000}).catch(()=>{});ok(await p.evaluate(()=>scrollY<5),'back-to-top arrow scrolls to the top');
  await p.click('#ntback');ok(await p.isVisible('nav.tabs'),'bottom bar back after leaving notes');await p.evaluate(()=>openNote('t-notes',0));await p.waitForTimeout(150);
  await p.setViewportSize({width:1280,height:720});
  await p.click('[data-ntgo="t-notes|1"]');await p.waitForFunction(()=>document.querySelector('.ntf').contentDocument.body&&document.querySelector('.ntf').contentDocument.body.textContent.includes('Two body'));ok(await p.$eval('#ntSel',e=>e.value)==='t-notes|1','notes: next chapter');
  await go(p,'syllabus');await p.selectOption('#exSel','sscje').catch(()=>{});if(!(await p.$('[data-note="sm|0"]')))await p.click('[data-mod=sm]');
  ok(!!(await p.$('[data-note="sm|0"]'))&&!!(await p.$('[data-note="sm|1"]'))&&!(await p.$('[data-note="sm|2"]')),'notes: 📘 button on covered topics only');
  await p.click('[data-note="sm|1"]');ok(await p.isVisible('#v-notes')&&await p.evaluate(()=>nt.c===1)&&(await p.textContent('#ntback')).includes('Subjects'),'notes: topic opens its chapter');
  // 2027-01-01.52: Mark chapter done, then practise its questions
  await p.click('[data-note="sm|0"]').catch(()=>{});
  await p.evaluate(()=>{openNote('t-notes',0,'syllabus');});await p.waitForTimeout(150);
  {const before=await p.evaluate(()=>(state.progress.sm||{})[MODS.sm.ids[0]]||0);
   await p.evaluate(()=>{if(state.progress.sm)delete state.progress.sm[MODS.sm.ids[0]];renderNotes();});
   ok(!!(await p.$('[data-ntdone="t-notes|0"]')),'notes: chapter shows Mark chapter done');
   await p.click('[data-ntdone="t-notes|0"]');ok(await p.evaluate(()=>state.progress.sm[MODS.sm.ids[0]]===2),'Mark chapter done ticks its topic');
   const n=await p.evaluate(()=>pyqCount('sm',0));ok(n>0&&/Chapter done/.test(await p.textContent('#ntdone'))&&!!(await p.$('#ntdone [data-pyqt="sm|0"]')),'after Done: practise button for that chapter ('+n+' Qs)');
   await p.click('[data-ntundo]');ok(await p.evaluate(()=>!(state.progress.sm||{})[MODS.sm.ids[0]])&&!!(await p.$('[data-ntdone="t-notes|0"]')),'Undo puts the topic back');
   await p.click('[data-ntdone="t-notes|0"]');await p.click('#ntdone [data-pyqt="sm|0"]');ok(await p.isVisible('#v-bank')&&await p.evaluate(()=>bk.m==='sm'&&bk.k===0),'practise opens PYQ on that topic');
   await p.evaluate(v=>{if(v)state.progress.sm[MODS.sm.ids[0]]=v;else delete state.progress.sm[MODS.sm.ids[0]];saveLocal();},before);
   await p.evaluate(()=>{openNote('t-notes',1,'syllabus');});await p.waitForTimeout(100);await p.click('[data-ntdone="t-notes|1"]');ok(await p.evaluate(()=>pyqCount('sm',1))>0||!(await p.$('#ntdone [data-pyqt]')),'no questions: no practise button');
   await p.evaluate(()=>{delete state.progress.sm[MODS.sm.ids[1]];saveLocal();openNote('t-notes',1,'syllabus');});}
  await p.click('#ntback');ok(await p.isVisible('#v-syllabus'),'notes: back returns to Subjects');
  // 2027-01-01.51: Topics · Weightage · Notes inside a subject
  ok((await p.$$eval('[data-mv^="sm|"]',b=>b.map(x=>x.textContent).join()))==='Topics,Weightage,Notes · 2','subject: Topics, Weightage, Notes tabs');
  await p.click('[data-mv="sm|nt"]');ok((await p.$$eval('[data-ntsub]',b=>b.length))===2&&!(await p.$('[data-m=sm]')),'subject Notes tab lists its chapters');
  await p.click('[data-ntsub="t-notes|1"]');ok(await p.isVisible('#v-notes')&&await p.evaluate(()=>nt.c===1),'subject Notes tab opens the chapter');await p.click('#ntback');
  await p.click('[data-mv="sm|wt"]');{const w=await p.$$eval('.mwt .cwt b',b=>b.map(x=>+x.textContent));ok(w.length>3&&w.every((v,i)=>i===0||w[i-1]>=v)&&/SSC JE/.test(await p.textContent('.mwt')),'subject Weightage tab ranks topics, highest first ('+w.slice(0,4).join(' ')+')');}
  await p.click('[data-mv="sm|tp"]');ok(!!(await p.$('[data-m=sm]')),'back to Topics');
  ok(await p.evaluate(()=>{const x=examMods(EXBY.cgl).find(m=>!CIVIL.includes(m));curExam='cgl';modView[x]='wt';openMods.add(x);renderSyllabus();const r=mv(x)==='tp'&&!modWtEx(x)&&!document.querySelector(`[data-mv="${x}|wt"]`);delete modView[x];openMods.delete(x);curExam='sscje';renderSyllabus();return r;}),'no weightage data: no Weightage tab, shows Topics');
  await p.evaluate(()=>setTheme('dark'));await go(p,'more');await p.click('#v-more [data-tab=notes]');await p.click('[data-ntopen="t-notes|0"]');await p.waitForTimeout(200);
  ok(await p.evaluate(()=>document.querySelector('.ntf').contentDocument.documentElement.classList.contains('dk')),'notes: dark theme');await p.evaluate(()=>setTheme('light'));
  fs.writeFileSync(nf,JSON.stringify({pack:'exam-journal-notes',v:1,id:'t2',m:'nope',ch:[{html:'x'}]}));dialogs.length=0;await p.setInputFiles('#ntFile',nf);await p.waitForTimeout(200);ok(dialogs.some(d=>/No usable chapters/.test(d))&&await p.evaluate(()=>!notes.t2),'notes: unknown subject refused');
  await p.reload();await p.waitForFunction(()=>window.PYQ_DATA,null,{timeout:8000});await go(p,'more');await p.click('#v-more [data-tab=notes]');ok((await p.textContent('#ntbar')).includes('T notes'),'notes: survive reload');
  await p.click('[data-ntdel="t-notes"]');ok(await p.evaluate(()=>!notes['t-notes']&&!JSON.parse(localStorage.getItem('ej-notes'))['t-notes']),'notes: removed');await p.click('#t-bank');await p.waitForSelector('#bkEx');}

 // GATE question types: MSQ (exact set), NAT (range), OR keys, marks to all, GATE marking (wrong MCQ loses a third of its marks, nothing off MSQ/NAT)
 ok(await p.evaluate(()=>{const m={id:'x',a:[0,2],t:'msq',o:[1,2,3,4]},n={id:'y',t:'nat',o:[],a:[2.5,2.7],alt:[[-2.7,-2.5]]},c={id:'z',a:1,alt:[2],o:[1,2,3,4]},z={id:'w',a:0,mta:1,o:[1,2,3,4]};
  return isRight(m,[2,0])&&!isRight(m,[0])&&!isRight(m,[0,1,2])&&isRight(n,'2.6')&&isRight(n,-2.6)&&!isRight(n,2.71)&&!isRight(n,'')&&isRight(c,2)&&!isRight(c,0)&&isRight(z,3)&&!isRight(z,null);}),'GATE answer types: MSQ exact set, NAT range with alternatives, OR keys, marks to all');
 ok(await p.evaluate(()=>{const by={a:{id:'a',m:'ga',a:0,o:[1,2,3,4],mk:2},b:{id:'b',m:'sm',t:'msq',a:[1],o:[1,2,3,4],mk:1},c:{id:'c',m:'soil',t:'nat',o:[],a:[1,1],mk:2}};const r=paperScore({qs:['a','b','c'],pick:{a:1,b:[2],c:1},neg:-1},by);return r.tot===5&&Math.abs(r.marks-(2-2/3))<1e-9&&r.c===1&&r.w===2;}),'GATE marking: 2-mark MCQ wrong loses 2/3, MSQ wrong 0, NAT right +2');
 await p.evaluate(()=>{PYQ_DATA.q.push({id:'gm',ex:'gate',y:2025,sh:'GATE 2025 · CE1',n:1,m:'sm',k:4,t:'msq',q:'MSQ q',o:['w','x','y','z'],a:[0,2],s:'',key:'official',mk:2},{id:'gn',ex:'gate',y:2025,sh:'GATE 2025 · CE1',n:2,m:'soil',k:1,t:'nat',q:'NAT q',o:[],a:[2.5,2.7],s:'',key:'official',mk:2});allQ=null;bankIdx();Object.assign(bk,{ex:'gate',y:'',ar:'',m:'',k:null,nu:'',st:'all',mode:'prac',i:0,rnd:false,kp:null});renderBank();});await p.selectOption('#bkEx','gate');
 await p.click('[data-qa="gm|0"]');await p.click('[data-qa="gm|2"]');ok(!(await p.$('.qsol')),'MSQ: picks wait for Check answer');
 await p.click('[data-qchk="gm"]');ok((await p.textContent('.qsol')).includes('Answer: A, C')&&await p.evaluate(()=>state.pq.a.gm.r===1),'MSQ: exact picks count as right');
 await p.click('[data-bknav="1"]');await p.fill('[data-nat="data-qa|gn"]','2.65');await p.click('[data-qchk="gn"]');ok(await p.evaluate(()=>state.pq.a.gn.r===1)&&(await p.textContent('.qsol')).includes('2.5 to 2.7'),'NAT: a typed number in range is right');
 await p.click('[data-bkmode=paper]');ok(await p.evaluate(()=>bk.pneg===-1)&&!!(await p.$('[data-ppfull]')),'GATE filter: GATE marking and full GATE paper button');
 await p.evaluate(()=>{PYQ_DATA.q.splice(PYQ_DATA.q.findIndex(q=>q.id==='gm'),2);allQ=null;bankIdx();Object.assign(bk,{ex:'',mode:'prac',pneg:0.25,kp:null});delete state.pq.a.gm;delete state.pq.a.gn;savePq();renderBank();});
 // Your packs source filter (DPP / class notes / mixed) and a file that joins an existing pack
 {const send=o=>p.setInputFiles('#pkFile',{name:'p.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(o))}),Q=(id,src)=>({id,m:'sm',k:0,q:'Src '+id,o:['w','x','y','z'],a:0,src});
  await p.evaluate(()=>{bk.test=null;bk.paper=null;Object.assign(bk,{ex:'',y:'',ar:'',m:'',k:null,st:'all',nu:'',sr:'',rnd:false,mode:'prac'});renderBank();});
  ok(await p.locator('[data-bksr]').count()===0,'source filter hidden outside Your packs');
  await send({pack:'exam-journal-qpack',v:1,id:'j-dpp',name:'J DPP',q:[Q('d1','Sheet DPP 01 · Q1'),Q('d2','Sheet DPP 01 · Q2')]});await p.waitForTimeout(200);
  await p.selectOption('#bkEx','dpp');await p.click('[data-qa="p-j-dpp-d1|0"]');dialogs.length=0;
  await send({pack:'exam-journal-qpack',v:1,id:'j-notes',add:'j-dpp',addName:'J all',name:'J notes',q:[Q('n1','Class 01 · notes p3'),Q('n2','Class 01 · notes Q2'),Q('n3','Class 02 · notes p9')]});await p.waitForTimeout(200);
  ok(dialogs.some(d=>/Add 3 questions to your pack "J DPP"/.test(d))&&await p.evaluate(()=>!packs['j-notes']&&packs['j-dpp'].q.length===5&&packs['j-dpp'].name==='J all'&&state.pq.a['p-j-dpp-d1'].r===1),'file with add joins the pack and keeps answers');
  const n=async v=>{await p.click(`[data-bksr="${v}"]`);return p.evaluate(()=>bankList().length);};
  ok(await n('dpp')===2&&await n('notes')===3&&await n('')===5,'source filter: DPP, class notes, mixed');
  await p.click('[aria-label="Question source"] [data-bkrnd]');ok(await p.evaluate(()=>bk.rnd),'random order switch by the source filter');
  await n('notes');await p.selectOption('#bkEx','');ok(await p.evaluate(()=>bankList().length===bankQ().length),'source filter only counts inside Your packs');
  await p.evaluate(()=>{Object.assign(bk,{sr:'',rnd:false,ro:null});});await p.click('[data-pkdel="j-dpp"]');}
 // packs in the account: split into docs under the 1 MB limit, rebuilt from docs, stale docs and removal deleted (fake Firestore)
 ok(await p.evaluate(async()=>{const st={},del=[];const sm=mode,sd=db;mode='db';db={doc:path=>({set:d=>{st[path]=JSON.parse(JSON.stringify(d));return Promise.resolve();},delete:()=>{del.push(path);delete st[path];return Promise.resolve();}})};
  const mk=n=>({pack:'exam-journal-qpack',id:'big',name:'Big',q:Array.from({length:n},(_,i)=>({id:'q'+i,m:'rcc',k:1,q:'Q'+i,o:['a','b','c','d'],a:i%4}))});
  try{addPack(cleanPack(mk(450)));await new Promise(r=>setTimeout(r,0));const n1=Object.keys(st).length,big=Math.max(...Object.values(st).map(d=>JSON.stringify(d).length));
   packsFromDocs(Object.entries(st).map(([k,v])=>({id:k.split('/')[1],data:()=>v})));const back=packs.big&&packs.big.q.length===450&&packs.big.q[449].a===1;
   const ok1=n1===3&&big<1e6&&back;addPack(cleanPack(mk(150)));await new Promise(r=>setTimeout(r,0));const ok2=Object.keys(st).length===1&&del.length===2;
   packsFromDocs(Object.entries(st).map(([k,v])=>({id:k.split('/')[1],data:()=>v})));removePack('big');await new Promise(r=>setTimeout(r,0));
   return ok1&&ok2&&Object.keys(st).length===0&&!packs.big;}finally{mode=sm;db=sd;loadPacksLocal();}}),'packs saved to account in parts, rebuilt, shrunk and removed');
 await go(p,'overview');ok((await p.textContent('#stats')).includes('PYQ accuracy'),'bank feeds dashboard');
 // exam dates: bad year refused
 await go(p,'exams');await p.evaluate(()=>{const set=v=>{const el=document.getElementById('d-sscje');el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}));};set('2026-11-02');set('0201-11-02');});
 ok(dialogs.some(d=>/date doesn't look right/.test(d))&&(await p.inputValue('#d-sscje'))==='2026-11-02','bad exam date refused');
 // guide: PYQ count cleaned
 await go(p,'guide');await p.click('#gphd summary');await p.fill('[data-pyq=sm]','2.6');await p.dispatchEvent('[data-pyq=sm]','change');ok((await p.inputValue('[data-pyq=sm]'))==='3','PYQ rounded');
 // sync mode offline: save must not hang (Firestore set never resolves offline)
 await p.evaluate(()=>{window.__w=[];mode='db';db={collection:()=>({doc:()=>({set:x=>{__w.push(x);return new Promise(()=>{});}})})};});
 await go(p,'journal');r=await entry({jDate:today,jHours:'1'});
 ok(r.toast==='Saved'&&(await p.evaluate(()=>__w.length))===1&&(await p.inputValue('#jHours'))==='','offline save in sync mode returns at once');
 await p.evaluate(()=>{mode='local';db=null;});
 // restore: broken backup must not brick the app, restored entries get ids
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'ej-'));const bad=path.join(tmp,'bad.json');
 fs.writeFileSync(bad,JSON.stringify({app:'shiva-exam-journal',journal:'oops',plan:{pyq:null,cur:null},progress:[1,2],exams:{nope:{}}}));
 await backup(p);await p.setInputFiles('#bkIn',bad);await p.waitForTimeout(200);
 for(const t of ['overview','guide','journal'])await go(p,t);
 const noid=path.join(tmp,'noid.json');fs.writeFileSync(noid,JSON.stringify({app:'shiva-exam-journal',journal:[{date:'2026-10-29',hours:2,type:'Study'},{date:'2026-10-28',hours:1,type:'Study',id:'x'},{date:'2026-10-27',hours:1,type:'Study',id:'x'}]}));
 await backup(p);await p.setInputFiles('#bkIn',noid);await p.waitForTimeout(200);await go(p,'journal');
 const ids=await p.$$eval('#ledger [data-del]',e=>e.map(x=>x.dataset.del));ok(ids.length===3&&ids.every(Boolean)&&new Set(ids).size===3,'restored entries get unique ids');
 await p.click('#ledger [data-del]');await p.click('[data-confirm]');ok((await p.$$eval('#ledger .entry',e=>e.length))===2,'restored entry can be deleted');
 // bad data already in storage must not break boot
 await p.evaluate(()=>localStorage.setItem('shiva-exam-journal-v1',JSON.stringify({journal:'oops',plan:{pyq:null},progress:'x'})));await p.reload();await p.waitForTimeout(300);
 for(const t of ['overview','guide','journal','syllabus'])await go(p,t);
 // odd values in storage / backups (numbers for dates, conf 9, html in counts) must not crash or inject
 for(const [name,data] of [['conf 9',{journal:[{date:'2026-11-01',hours:2,type:'Study',conf:9}]}],['date as number',{journal:[{date:20261101,hours:'x',type:5}]}],
   ['exam date as number',{exams:{sscje:{date:123,status:'zzz'}}}],['html in PYQ count',{plan:{pyq:{sm:'"><b id=pwn>x</b>'},cur:{tech:'nope'}}}],['bad progress',{progress:{rcc:{a:'9',b:-3}},dates:{rcc:{a:7}}}]]){
  const before=errs.length;await p.evaluate(d=>localStorage.setItem('shiva-exam-journal-v1',JSON.stringify(d)),data);await p.reload();await p.waitForTimeout(250);
  for(const t of ['overview','guide','journal','syllabus','exams','common'])await go(p,t);await go(p,'guide');
  ok(errs.length===before&&!(await p.$('#pwn')),'survives '+name);}
 await p.evaluate(()=>localStorage.clear());await p.reload();await p.waitForTimeout(250);
 // RRB-style -1/3 marking score
 await go(p,'journal');await p.selectOption('#jType','Mock');await p.fill('#jScore','61.67');ok(await p.$eval('#jScore',e=>e.checkValidity()),'mock score 61.67 accepted');
 // Reset asks first (dismiss keeps progress)
 await go(p,'syllabus');if(await p.getAttribute('[data-mod=rcc]','aria-expanded')!=='true')await p.click('[data-mod=rcc]');await p.click('[data-all=rcc][data-v="2"]');
 p.removeAllListeners('dialog');p.once('dialog',d=>{dialogs.push(d.message());d.dismiss();});await p.click('[data-all=rcc][data-v="0"]');
 ok(dialogs.some(d=>/Reset every topic/.test(d))&&(await p.textContent('[data-mod=rcc]')).includes('17/17'),'reset asks and cancel keeps progress');
 p.on('dialog',d=>{dialogs.push(d.message());d.accept();});await p.click('[data-all=rcc][data-v="0"]');ok((await p.textContent('[data-mod=rcc]')).includes('0/17'),'reset after OK');
 // app left open past midnight: journal date + max roll over
 await p.evaluate(()=>{const y=new Date();y.setDate(y.getDate()-1);shownDay=iso(y);const jd=document.getElementById('jDate');jd.value=shownDay;jd.max=shownDay;dayCheck();});
 ok((await p.inputValue('#jDate'))===today&&(await p.getAttribute('#jDate','max'))===today,'new day rolls journal date');
 // sync mode: a tick waiting in the batch is sent when the app is hidden/closed
 await p.evaluate(()=>{window.__s=[];mode='db';db={doc:k=>({set:x=>{__s.push(k);return Promise.resolve();}})};setTopic('sm',MODS.sm.ids[0],1);flushProgress();});
 ok((await p.evaluate(()=>__s))[0]==='progress/sm','pending tick flushed on close');await p.evaluate(()=>{mode='local';db=null;});
 // week 3: 1h40m hours, double-save guard, appeared exams, paged journal, offline badge
 await go(p,'journal');await p.fill('#jHours','1.67');ok(await p.$eval('#jHours',e=>e.checkValidity()),'1.67 hours accepted');
 r=await entry({jDate:'2026-10-02',jHours:'1.67'});const n0=r.n;r=await entry({jDate:'2026-10-02',jHours:'1.67'});ok(r.n===n0&&/just saved/.test(r.toast),'double tap does not log twice');
 await p.evaluate(()=>{const f=new Date();f.setDate(f.getDate()+1);const g=new Date();g.setDate(g.getDate()+2);state.exams.cgl={date:iso(f),confirmed:false,status:'appeared',notes:''};state.exams.ntpc={date:iso(g),confirmed:false,status:'prep',notes:''};saveLocal();});
 await go(p,'overview');ok(/Next exam\d+d · NTPC/.test(await p.textContent('#stats')),'appeared exam is not the next exam');
 await p.evaluate(()=>{for(let i=0;i<120;i++)state.journal.push({id:'p'+i,date:'2026-09-01',hours:1,type:'Study'});saveLocal();});
 await go(p,'journal');const c1=await p.$$eval('#ledger .entry',e=>e.length);await p.click('[data-more]');const c2=await p.$$eval('#ledger .entry',e=>e.length);
 ok(c1===50&&c2===100,'journal shows 50 at a time ('+c1+','+c2+')');
 await p.evaluate(()=>{mode='db';syncLabel='Synced · test';});await ctx.setOffline(true);await p.waitForTimeout(100);const off=await p.textContent('#mode');await ctx.setOffline(false);await p.waitForTimeout(100);
 ok(/Offline/.test(off)&&/Synced/.test(await p.textContent('#mode')),'sync badge shows offline');await p.evaluate(()=>{mode='local';});

 // week 4 (2026-11-21 audit)
 // long unbroken text (a pasted link) must not push the page wider than a phone / iPad screen; Guide sequence text not clipped
 await p.setViewportSize({width:390,height:844});
 await p.evaluate(()=>{state.journal.push({id:'lnk',date:'2026-09-15',hours:1,type:'Study',topics:'https://drive.google.com/drive/folders/'+'x'.repeat(240),miss:'y'.repeat(240),createdAt:Date.now()});saveLocal();renderAll();});
 for(const t of ['journal','overview','guide']){await go(p,t);ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),'phone: '+t+' fits the screen with a long link');}
 ok(await p.evaluate(()=>{const g=document.getElementById('gseq'),h=g.parentElement.firstElementChild;return h.getBoundingClientRect().right<=g.parentElement.getBoundingClientRect().right+1;}),'phone: Guide sequence text not cut off');
 await p.setViewportSize({width:820,height:1180});await go(p,'journal');ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),'iPad portrait: journal fits');
 await p.setViewportSize({width:1280,height:720});
 ok(await p.evaluate(()=>['jTopics','jMockName','jWell','jMiss','jNext','n-cgl'].every(id=>document.getElementById(id)?document.getElementById(id).maxLength===5000:true)&&document.getElementById('jWell').maxLength===5000),'free text capped at 5000 (longer was cut on reload)');
 ok(await p.evaluate(()=>entryHtml({id:'h',date:'2026-09-15',hours:1.3333333,type:'Study',conf:3},true).includes('>1.33h<')),'hours shown rounded');
 // Mark all done / Reset with a demand filter on: only the shown topics
 await p.evaluate(()=>{curExam='sscje';curSrc='';curDem='';openMods.clear();MODS.rcc.ids.forEach(i=>applyTopic('rcc',i,0));saveMod('rcc');});
 await go(p,'syllabus');await p.click('[data-mf]');await p.click('[data-dem=H]');const nH=await p.evaluate(()=>MODS.rcc.t.filter((_,k)=>topicDem('rcc',k,'sscje')==='H').length);
 ok((await p.textContent('[data-all=rcc][data-v="2"]'))==='Mark shown done','filtered button says "Mark shown done"');
 await p.click('[data-all=rcc][data-v="2"]');ok(await p.evaluate(()=>modPct('rcc').done)===nH&&nH<17,'filtered Mark done only ticks the '+nH+' shown topics');
 await p.click('[data-all=rcc][data-v="0"]');ok(dialogs.some(d=>/Reset the \d+ topics shown/.test(d))&&(await p.evaluate(()=>modPct('rcc').done))===0,'filtered Reset asks about the shown topics');
 await p.click('[data-dem=""]');ok((await p.textContent('[data-all=rcc][data-v="2"]'))==='Mark all done','no filter: "Mark all done"');await p.click('[data-mf]');
 // exam notes save while typing, and when the app is closed mid-note
 await go(p,'exams');await p.click('#n-cgl');await p.fill('#n-cgl','');await p.keyboard.type('Roll 42');await p.waitForTimeout(900);
 ok(await p.evaluate(()=>document.activeElement.id==='n-cgl'&&state.exams.cgl.notes==='Roll 42'&&JSON.parse(localStorage.getItem(LKEY)).exams.cgl.notes==='Roll 42'),'exam notes save while typing');
 await p.keyboard.type(' centre');await p.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
 ok(await p.evaluate(()=>JSON.parse(localStorage.getItem(LKEY)).exams.cgl.notes==='Roll 42 centre'),'exam notes kept when the app closes mid-note');
 await go(p,'journal');
 // an old "Saved" timer must not wipe a newer warning
 r=await entry({jDate:'2026-09-20',jHours:'0.5'});ok(r.toast==='Saved','toast: saved');r=await entry({jDate:'2026-09-20',jHours:'0.5'});await p.waitForTimeout(2600);
 ok(/just saved/.test(await p.textContent('#jtoast')),'toast: warning stays after the old Saved timer');
 // device storage full / blocked: say so instead of losing data silently
 await p.evaluate(()=>{window.__si=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('full','QuotaExceededError');};setTopic('sm',MODS.sm.ids[1],1);});
 ok(/Not saved/.test(await p.textContent('#mode')),'full storage shows a warning');
 await p.evaluate(()=>{Storage.prototype.setItem=window.__si;setTopic('sm',MODS.sm.ids[1],2);});ok((await p.textContent('#mode'))==='Saving on this device only','warning clears once a save works');
 // two tabs on this device: one tab's save must not wipe the other's
 const p2=await ctx.newPage();p2.on('pageerror',e=>errs.push('tab2: '+e.message));await p2.route(/gstatic|googleapis/,r=>r.abort());await p2.goto(url);await p2.waitForFunction(()=>document.getElementById('mode').textContent.includes('device'));
 await p2.evaluate(()=>addEntry({date:'2026-09-21',hours:1,type:'Study',topics:'from tab 2',conf:3,createdAt:Date.now()}));await p.waitForTimeout(200);
 await p.evaluate(()=>setTopic('sm',MODS.sm.ids[2],1));await p2.close();
 ok(await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem(LKEY));return s.journal.some(j=>j.topics==='from tab 2')&&s.progress.sm[MODS.sm.ids[2]]===1;}),'two tabs: both saves kept');
 // odd restore files: friendly messages, no crash
 await backup(p);const nul=path.join(tmp,'null.json');fs.writeFileSync(nul,'null');await p.setInputFiles('#bkIn',nul);await p.waitForTimeout(150);
 ok(dialogs.some(d=>/Could not restore: Not a Victus Study backup/.test(d)),'restore: "null" file refused plainly');
 const txt=path.join(tmp,'notes.txt');fs.writeFileSync(txt,'hello');await p.setInputFiles('#bkIn',txt);await p.waitForTimeout(150);ok(dialogs.some(d=>/not valid JSON/.test(d)),'restore: non-JSON file refused plainly');
 const odd=path.join(tmp,'odd.json');fs.writeFileSync(odd,JSON.stringify({app:'shiva-exam-journal',at:12345,journal:[]}));
 p.removeAllListeners('dialog');p.once('dialog',d=>{dialogs.push(d.message());d.dismiss();});await p.setInputFiles('#bkIn',odd);await p.waitForTimeout(150);p.on('dialog',d=>{dialogs.push(d.message());d.accept();});
 ok(dialogs[dialogs.length-1]==='Replace the data here with this backup?','restore: odd "at" value does not break restore');await p.click('#bkX');
 // Escape closes dialogs
 await p.click('#appVerPill');await p.keyboard.press('Escape');ok(!(await p.$('.dlg')),'Escape closes What\'s new');
 // week 5: tab bar keys, dialog focus
 await go(p,'overview');await p.focus('#t-overview');await p.keyboard.press('ArrowRight');
 ok((await p.evaluate(()=>document.activeElement.id))==='t-syllabus'&&await p.isVisible('#v-syllabus')&&(await p.getAttribute('#t-syllabus','aria-controls'))==='v-syllabus','arrow key moves to the next tab');
 await p.keyboard.press('End');ok((await p.evaluate(()=>document.activeElement.id))==='t-more','End goes to the last tab');await p.keyboard.press('ArrowRight');ok((await p.evaluate(()=>document.activeElement.id))==='t-overview','wraps to the first tab');
 await p.focus('#appVerPill');await p.keyboard.press('Enter');ok(await p.evaluate(()=>!!document.activeElement.closest('.dlg')),'What\'s new takes focus');
 await p.keyboard.press('Escape');ok(!(await p.$('.dlg'))&&(await p.evaluate(()=>document.activeElement.id))==='appVerPill','Escape closes and focus goes back');
 await backup(p);ok(await p.evaluate(()=>!!document.activeElement.closest('.bkdlg')),'Backup takes focus');await p.click('#bkX');ok((await p.evaluate(()=>document.activeElement.id))==='bkBtn','Backup close returns focus');
 // week 6: text colours readable (WCAG AA 4.5:1) in light and dark
 for(const sch of ['light','dark']){await p.emulateMedia({colorScheme:sch});
  const low=await p.evaluate(()=>{const cs=getComputedStyle(document.documentElement),v=n=>cs.getPropertyValue('--'+n).trim();
   const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(x=>x<=0.03928?x/12.92:((x+0.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];};
   const ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};const out=[];
   for(const fg of ['fg','muted','accent','tech','non','ok','warn','bad'])for(const bg of ['surface','bg','sunk',(['tech','non','ok','warn','bad','accent'].includes(fg)?fg+'-soft':'surface')]){const r=ratio(v(fg),v(bg));if(r<4.5)out.push(fg+'/'+bg+' '+r.toFixed(2));}return out;});
  ok(low.length===0,sch+' mode text contrast >= 4.5'+(low.length?': '+low.join(', '):''));}
 await p.emulateMedia({colorScheme:'light'});
 // week 7: plan start after the exam, revised-topic tap asks, exam today
 await p.evaluate(()=>{state.exams.ibps={date:iso(today()),confirmed:true,status:'prep',notes:''};state.exams.sscje={date:iso(today()),confirmed:true,status:'prep',notes:''};state.plan.nonStart='2099-12-01';saveLocal();});
 await go(p,'guide');await p.click('[data-track=non]');ok(/Starts after the exam/.test(await p.textContent('#gplan'))&&!/Short by/.test(await p.textContent('#gplan')),'plan start after the exam is called out');
 await p.click('[data-track=tech]');ok(/121 days/.test(await p.textContent('#gplan'))&&/Day 37/.test(await p.textContent('#gplan')),'civil plan shows the day plan with exam days');
 await go(p,'overview');ok((await p.textContent('#stats')).includes('Next examToday'),'exam today shows Today');
 await p.evaluate(()=>{state.exams={};state.plan.nonStart='';const m='rcc',id=MODS[m].ids[0];state.progress[m]={[id]:3};state.dates[m]={[id]:'2026-10-01'};state.revs[m]={[id]:2};saveLocal();});
 await go(p,'syllabus');await p.selectOption('#exsel','sscje');if(await p.getAttribute('[data-mod=rcc]','aria-expanded')!=='true')await p.click('[data-mod=rcc]');
 p.removeAllListeners('dialog');p.once('dialog',d=>{dialogs.push(d.message());d.dismiss();});await p.click('[data-m=rcc][data-k="0"]');
 ok(dialogs.some(d=>/back to Not started/.test(d))&&(await p.evaluate(()=>state.revs.rcc[MODS.rcc.ids[0]]))===2,'tap on Revised asks; cancel keeps revisions');
 p.on('dialog',d=>{dialogs.push(d.message());d.accept();});await p.click('[data-m=rcc][data-k="0"]');ok((await p.textContent('[data-m=rcc][data-k="0"]'))==='Not started','tap on Revised after OK resets');
 // 2026-12-15: clean syllabus view
 await p.evaluate(()=>{state.progress.sm={};state.progress.sm[MODS.sm.ids[0]]=2;state.progress.sm[MODS.sm.ids[5]]=1;state.plan.dayStart=addDays(iso(today()),-3);saveLocal();curExam='sscje';curSrc='';curDem='';hideDone=false;bookOrder=false;showMat=false;openMods.clear();openMods.add('sm');renderSyllabus();});
 await go(p,'overview');
 ok(/Today · Day 4 of 121/.test(await p.textContent('#todayplan'))&&(await p.textContent('#todayplan .unr .nm')).startsWith('Shear force'),'Today shows today\'s day-plan topic');
 ok(/Catch up · 3 topics/.test(await p.textContent('#todayplan')),'Today lists topics left from earlier days');
 await go(p,'syllabus');
 const order=await p.$$eval('[data-mod=sm]~.topics .topic .nm',n=>n.map(x=>x.textContent));
 ok(order[order.length-1].startsWith('Simple stress')&&!(await p.textContent('#mods')).match(/\d exams:/),'done topics sink to the bottom; no repeated exam lists');
 await go(p,'overview');await p.click('#todayplan [data-um=sm][data-uk="4"]');ok(await p.evaluate(()=>state.progress.sm[MODS.sm.ids[4]])===1,'Today\'s topic button changes the topic');await go(p,'syllabus');
 ok(!(await p.$('[data-hd]'))&&!(await p.$('[data-area]')),'filters folded by default');await p.click('[data-mf]');
 await p.click('[data-hd]');ok(!(await p.textContent('#mods')).includes('Simple stress and strain'),'Hide done hides done topics');ok(/Filters · 1/.test(await p.textContent('[data-mf]')),'Filters button counts active filters');await p.click('[data-hd]');
 ok(await p.isVisible('[data-src="="]'),'My material filter still reachable');await p.click('[data-src="="]');ok(await p.evaluate(()=>curSrc==='=')&&(await p.textContent('[data-all=sm][data-v="2"]'))==='Mark shown done','material filter still filters');
 await p.click('[data-fclr]');ok(await p.evaluate(()=>curSrc===''&&!hideDone&&!curDem&&!curArea),'Clear resets filters');await p.click('[data-mf]');ok(!(await p.$('[data-src]')),'Filters folds again');
 ok(await p.evaluate(()=>!!document.querySelector('#exdet #wtsrc')),'weightage source sits inside About this exam');
 await p.evaluate(()=>{state.exams.mpesb={date:'2026-10-07',confirmed:true,status:'prep',notes:''};saveLocal();});await go(p,'exams');
 await p.click('[data-usedef=mpesb]');ok(await p.evaluate(()=>state.exams.mpesb.date===EXBY.mpesb.def.date)&&(await p.inputValue('#d-mpesb'))===await p.evaluate(()=>EXBY.mpesb.def.date),'Use latest copies the new exam date');
 await p.setViewportSize({width:390,height:844});await go(p,'syllabus');ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),'phone: syllabus fits');await p.setViewportSize({width:1280,height:720});
 // 2026-12-15.25 redesign: four tabs, Today, More, Log today, exam picker
 ok((await p.$$eval('[role=tab]',t=>t.map(x=>x.id).join()))==='t-overview,t-syllabus,t-bank,t-journal,t-more','five tabs: Today, Subjects, PYQ, Log, More');
 await go(p,'overview');ok(!(await p.$('#excards'))&&!(await p.$('#recent'))&&(await p.$$eval('#stats > .panel',s=>s.length))===2&&!!(await p.$('#stats .ring'))&&!!(await p.$('#stats .wk')),'Today: progress ring + streak cards, no exam cards or recent list');
 await go(p,'guide');ok((await p.getAttribute('#t-more','aria-selected'))==='true','Study plan keeps More highlighted');await p.click('#v-guide .back');ok(await p.isVisible('#v-more'),'back goes to More');
 await go(p,'more');ok(await p.evaluate(()=>[...document.querySelectorAll('#v-more .mi .small')].every(e=>!e.offsetParent)),'More: titles only');await p.click('[data-whatsnew]');ok(!!(await p.$('.dlg')),'More: What\'s new opens');await p.keyboard.press('Escape');
 await p.evaluate(()=>{state.plan.dayStart=iso(today());saveLocal();});await go(p,'journal');await p.fill('#jTopics','');await p.selectOption('#jModule','');
 await go(p,'overview');await p.click('[data-logtoday]');
 ok(await p.isVisible('#v-journal')&&(await p.inputValue('#jTopics')).startsWith('Simple stress')&&(await p.inputValue('#jModule'))==='sm'&&(await p.evaluate(()=>document.activeElement.id))==='jHours','Log today fills today\'s subject and topics');
 await go(p,'syllabus');await p.selectOption('#exsel','mppscae');ok(await p.evaluate(()=>curExam==='mppscae')&&!(await p.evaluate(()=>document.getElementById('exdet').open)),'exam picker switches exam; details folded');await p.selectOption('#exsel','sscje');
 // Subjects tab area filter
 {const mods=()=>p.$$eval('#mods .modhead',b=>b.map(x=>x.dataset.mod));await p.click('[data-mf]');
 ok((await p.$$eval('[data-area]',b=>b.map(x=>x.dataset.area).join()))===',bmc,env,geo,str,srv,trn,wat,gen','Subjects: area chips (All, 7 civil areas A–Z, Non-technical)');
 ok(await p.$eval('#srcf [role=group][aria-label=Area]',e=>{const c=getComputedStyle(e);return c.display==='flex'&&c.borderLeftStyle==='none'&&c.backgroundColor==='rgba(0, 0, 0, 0)';}),'area row is a plain chip row (no alert styling)');
 await p.click('[data-area=str]');ok((await mods()).sort().join()==='rcc,sa,sm,steel'&&(await p.getAttribute('[data-area=str]','aria-pressed'))==='true','Structural shows SOM, TOS, RCC, Steel');
 await p.click('[data-area=wat]');ok((await mods()).sort().join()==='fm,hm,hyd,irr,ocf','Water resources shows FM, OCF, HM, Hydrology, Irrigation');
 await p.click('[data-area=gen]');ok((await mods()).length>0&&(await mods()).every(m=>!['sm','soil','fm','bm','trans','env','surv'].includes(m)),'Non-technical shows only non-civil subjects');
 await p.click('[data-dem=H]');ok((await mods()).every(m=>!['sm','soil'].includes(m)),'area works with the demand filter');await p.click('[data-dem=""]');
 await p.click('[data-area=""]');ok((await mods()).length===(await p.evaluate(()=>examMods(EXBY.sscje).length)),'All areas shows every subject');
 await p.click('[data-area=geo]');const nt=await p.evaluate(()=>EXAMS.find(e=>!examMods(e).some(m=>CIVIL.includes(m))).id);await p.selectOption('#exsel',nt);ok(!(await p.$('[data-area]'))&&await p.evaluate(()=>curArea==='')&&(await mods()).length>0,'non-tech exam: no area row, area cleared');
 await p.selectOption('#exsel','sscje');ok((await p.getAttribute('[data-area=""]','aria-pressed'))==='true','back on SSC JE: All areas');await p.click('[data-mf]');}
 // 2026-12-16.27 audit fixes 7
 await go(p,'journal');await p.fill('#jTopics','');await p.selectOption('#jModule','bm');await go(p,'overview');await p.click('[data-logtoday]');
 ok((await p.inputValue('#jModule'))==='sm'&&(await p.inputValue('#jTopics')).startsWith('Simple stress'),'Log today replaces a subject left from an earlier log');
 await p.evaluate(()=>{state.plan.dayStart=addDays(iso(today()),-36);saveLocal();});await go(p,'overview');
 ok(((await p.textContent('#todayplan')).match(/Exam day/g)||[]).length===1,'exam day says Exam day once');await p.evaluate(()=>{state.plan.dayStart=iso(today());saveLocal();});
 await p.evaluate(()=>{state.exams.sscje={date:addDays(iso(today()),-30),confirmed:true,status:'prep',notes:''};saveLocal();});await go(p,'exams');
 ok(/Clear old date/.test(await p.textContent('[data-usedef=sscje]')),'passed date with none announced offers Clear old date');
 await p.click('[data-usedef=sscje]');ok(await p.evaluate(()=>state.exams.sscje.date==='')&&(await p.inputValue('#d-sscje'))==='','Clear old date clears it');
 await p.setViewportSize({width:360,height:740});await go(p,'syllabus');ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),'360px phone: exam picker fits');await p.setViewportSize({width:1280,height:720});
 // New look (2026-12-18.33): hero, subject goal (max 3), quick log sheet, rhythm, readiness, exam order, insights
 await go(p,'overview');ok(await p.isVisible('#ohero .hero')&&await p.isVisible('#ohero .tiles'),'Today: hero countdown and tiles');
 await p.evaluate(()=>setPlan({sg:null}));await p.click('#ogoal [data-sg]');for(const m of ['soil','fm','sm'])await p.check(`#sgbox [data-sgm=${m}]`);
 ok(await p.$$eval('#sgbox [data-sgm]',L=>L.filter(c=>!c.checked).every(c=>c.disabled)),'goal: a 4th subject cannot be picked');
 await p.click('#sgbox [data-sgx=start]');ok(await p.evaluate(()=>state.plan.sg&&state.plan.sg.m.length===3),'goal: saved with 3 subjects');
 ok(/Day 1 of \d+/.test(await p.textContent('#ogoal')),'goal card shows the day count');
 // 31 Dec: a long "Next:" topic made the card wider than the phone and cut off Edit, the day blocks, the counts and Done
 for(const w of [393,320]){await p.setViewportSize({width:w,height:844});ok(await p.evaluate(()=>{const c=document.querySelector('.sgcard').getBoundingClientRect(),L=[...document.querySelectorAll('.sgcard [data-sg],.sgcard .segs i,.sgcard .sgsub,.sgcard .sgsub .num,.sgcard [data-sgdone]')].map(e=>e.getBoundingClientRect());return c.right<=innerWidth&&L.length>=10&&L.every(r=>r.width>0&&r.left>=c.left&&r.right<=c.right);}),w+'px phone: Edit, day blocks, counts and Done all fit inside the goal card');}
 await p.setViewportSize({width:1280,height:720});
 await p.click('#ogoal [data-sg]');await p.click('#sgbox [data-sgx=end]');ok(await p.evaluate(()=>state.plan.sg===null),'goal: end goal');
 await p.setViewportSize({width:390,height:844});ok(await p.isVisible('#qlBtn'),'phone: + button shows in the bottom bar');
 // 2 Jan: Study / English switch and the side menu
 ok(await p.evaluate(()=>{const a=[...document.querySelectorAll('.appsw a')],r=a.map(x=>x.getBoundingClientRect());return a.length===2&&/my-english\/$/.test(a[1].getAttribute('href'))&&a[0].getAttribute('aria-current')==='true'&&r.every(x=>x.height>=44&&x.right<=innerWidth);}),'switch: Study and English both show and fit on a phone');
 for(const w of [744,820,1024,1280]){await p.setViewportSize({width:w,height:900});const bad=[];for(const t of ['overview','syllabus','bank','journal','more']){await go(p,t);if(!await p.evaluate(()=>{scrollTo(0,600);const n=document.querySelector('nav.tabs').getBoundingClientRect(),h=document.querySelector('#pageT'),on=document.querySelector('nav.tabs [aria-selected=true] span');scrollTo(0,0);return n.left===0&&n.top===0&&n.width===200&&h.textContent===on.textContent&&document.documentElement.scrollWidth<=document.documentElement.clientWidth;}))bad.push(t);}ok(!bad.length,w+'px: side menu stays, title matches, nothing wider than the screen '+bad.join(', '));}
 await p.setViewportSize({width:390,height:844});
 // 31 Dec: the + sat between Subjects and PYQ, left of the middle. Now five equal tabs in a row, then the +
 for(const w of [430,393,360,320]){await p.setViewportSize({width:w,height:844});const bad=[];
  for(const t of ['overview','syllabus','bank','journal','more']){await go(p,t);const e=await p.evaluate(t=>{const R=e=>e.getBoundingClientRect(),n=R(document.querySelector('nav.tabs')),T=[...document.querySelectorAll('nav.tabs [role=tab]')],r=T.map(R),q=R(document.getElementById('qlBtn')),on=T.filter(b=>b.getAttribute('aria-selected')==='true'),near=(a,b,d=1)=>Math.abs(a-b)<=d,mid=x=>x.left+x.width/2;
    if(on.length!==1||on[0].dataset.tab!==t)return 'selection';if(!r.every(x=>near(x.width,r[0].width)&&near(x.top,r[0].top)))return 'tabs not equal';if(!r.every((x,i)=>!i||near(x.left,r[i-1].right)))return 'tabs not in one row';
    if(q.left<r[4].right)return '+ not after More';if(!near(q.top+q.height/2,n.top+n.height/2))return '+ not level';if(!near(n.left,innerWidth-n.right))return 'bar not centred';
    const s=R(on[0]);if(!near(s.top-n.top,n.bottom-s.bottom))return 'highlight not level';if(![...on[0].children].every(c=>near(mid(R(c)),mid(s))))return 'icon or label off centre';return '';},t);if(e)bad.push(t+': '+e);}
  ok(!bad.length,w+'px phone: bottom bar lines up on all five tabs '+bad.join(', '));}
 await p.setViewportSize({width:390,height:844});
 const nq=await p.evaluate(()=>state.journal.length);await p.click('#qlBtn');await p.click('#qlbox [data-qlset="2"]');await p.click('#qlbox [data-qlx=save]');
 ok(await p.evaluate(n=>state.journal.length===n+1&&!document.getElementById('qlbox'),nq),'quick log: + saves a 2h session');
 for(const t of ['overview','journal','ready','expref','insights']){await go(p,t);ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),'phone: new look '+t+' fits the screen');}
 await p.setViewportSize({width:360,height:740});for(const t of ['overview','journal','ready']){await go(p,t);ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),'360px phone: new look '+t+' fits');}
 await p.setViewportSize({width:1280,height:720});
 await go(p,'expref');const sec=await p.evaluate(()=>exActive()[1]);await p.click(`[data-exmv="${sec}|-1"]`);ok(await p.evaluate(s=>mainExam()===s,sec),'exam preference: ▲ makes it the main exam');
 await p.click('[data-exreset]');await go(p,'insights');ok(/Revision schedule/.test(await p.textContent('#inbody')),'insights renders');
 // week 10 (30 Dec): counted weightage. Each exam shows its own figures; estimates and one-website counts are marked; a counted 0 keeps the subject on screen
 {await go(p,'syllabus');const tag=async e=>{await p.selectOption('#exsel',e);return [await p.textContent('[data-mod=bm] .tags'),await p.textContent('#wtsrc')];};
  const S=await tag('sscje'),R=await tag('rrbje'),M=await tag('mpesb'),A=await tag('mppscae'),G=await tag('gatece');
  ok(/^Paper 2: 17 of 100 QsPaper 1 \(2026\): 7\.4$/.test(S[0])&&/^41\.7 of 100 Qs$/.test(R[0])&&/^3\* of 100 Qs$/.test(M[0])&&/^~17 of 100 Qs$/.test(A[0])&&/^0\.9 of 100 marks$/.test(G[0]),'weightage: Building Materials differs per exam ('+[S,R,M,A,G].map(x=>x[0]).join(' | ')+')');
  ok(/^Weightage · Paper 2: Counted/.test(S[1])&&/One website/.test(M[1])&&/^Estimated weightage · Part B: Estimate/.test(A[1])&&/10 official papers/.test(G[1]),'weightage: a line says counted, one website or estimate');
  await p.selectOption('#exsel','cgl');ok(!(await p.$('#wtsrc')),'weightage: no civil source line on a non-tech exam');
  await p.evaluate(()=>{curExam='sscje';curDem='';curSrc='';openMods.clear();openMods.add('bm');openMods.add('sa');renderSyllabus();});
  ok(/3 \/ 100 Qs/.test(await p.textContent('.topic:has([data-m=bm][data-k="8"])'))&&/0 \/ 100 Qs/.test(await p.textContent('.topic:has([data-m=sa][data-k="1"])'))&&/^Paper 2: 0 of 100/.test(await p.textContent('[data-mod=sa] .tags')),'topics show how often the exam asked them, 0 included');
  ok(await p.evaluate(()=>topicDem('bm',15,'sscje')==='L'&&topicDem('bm',15,'rrbje')==='H'&&topicDem('sa',1,'sscje')==='L'&&topicDem('sa',1,'gatece')==='H'),'topic demand follows the picked exam');
  await go(p,'ready');const rd=async e=>{await p.click(`[data-rdex="${e}"]`);return p.textContent('#rdbody');};
  const r1=await rd('rrbje'),r2=await rd('gatece'),r3=await rd('fcije'),r4=await rd('sscje');
  ok(/of 100 questions covered/.test(r1)&&/Building Materials41\.7 · /.test(r1)&&/of 100 marks covered/.test(r2)&&/General Aptitude \(GATE\)15 · /.test(r2)&&/of 60 questions covered/.test(r3)&&/Building Materials~10 · /.test(r3)&&/Structural Analysis0 · /.test(r4),'Readiness uses the picked exam\'s own weights');
  ok(await p.evaluate(()=>EXAMS.every(e=>{const r=readyData(e.id);return Number.isFinite(r.cov)&&r.cov>=0&&r.cov<=r.W+1e-9&&(r.civ.length>0)===(e.t==='tech');})),'Readiness numbers are sane for every exam');
  await p.evaluate(()=>setPlan({exo:['rrbje']}));await go(p,'overview');ok(/Subject weightage · RRB JE CBT 2 technical/.test(await p.textContent('#owt'))&&/Building Materials/.test(await p.textContent('#owt li')),'Today bars follow the main exam');
  await p.click('#owt li [data-open]');ok(await p.evaluate(()=>curExam==='rrbje'&&openMods.has('bm')),'tapping a bar opens the subject in that exam');
  await p.evaluate(()=>setPlan({exo:['cgl','gatece']}));await go(p,'overview');ok(/GATE CE/.test(await p.textContent('#owt')),'Today bars: a non-tech main exam falls back to the next technical one');
  await p.evaluate(()=>{setPlan({exo:[]});openMods.clear();curExam='sscje';});}
 // 31 Dec: Chapter weightage (More): chapters ranked, topics ranked inside, per exam, last 5 years combined
 {await go(p,'chapwt');ok(await p.isVisible('#v-chapwt'),'chapter weightage opens from More');
  const first=async e=>{await p.click(`[data-cwex="${e}"]`);return p.textContent('#cwbody details.cwch summary');};
  ok(/^1\.Building Materials/.test(await first('sscje'))&&/^1\.Building Materials.*41\.8/.test(await first('rrbje'))&&/^1\.General Aptitude.*15 marks/.test(await first('gatece'))&&/^1\.Geotechnical Engineering.*19\.3/.test(await first('mpesb')),'chapter weightage: top chapter per exam');
  ok(await p.evaluate(()=>CWEX.every(e=>{const D=cwData(e);return D.length>8&&D.every((c,i)=>Number.isFinite(c.v)&&(!i||D[i-1].v>=c.v)&&c.t.every((x,j)=>Number.isFinite(x.v)&&x.v>=0&&(!j||c.t[j-1].v>=x.v)));})),'chapter weightage: every exam sorted, numbers sane');
  ok(await p.evaluate(()=>{const D=cwData('mpesb');return D.every(c=>!c.t.length||!c.t.some(x=>x.v>0)||Math.abs(c.t.reduce((a,x)=>a+x.v,0)-c.v)<1e-6);}),'MPESB topic split adds up to the chapter figure');
  ok(await p.evaluate(()=>Math.abs(cwTopic('je','bm',15)-(twOf('sscje','bm',15)+twOf('rrbje','bm',15))/2)<1e-9),'SSC + RRB JE = average of both');
  await p.click('[data-cwex="sscje"]');await p.click('details.cwch[data-cwm="bm"] summary');await p.waitForSelector('details.cwch[data-cwm="bm"] .cwt');
  const tv=await p.$$eval('details.cwch[data-cwm="bm"] .cwt .num',e=>e.map(x=>+x.textContent.replace('~','')));
  ok(tv.length>5&&tv[0]===3&&tv.every((v,i)=>!i||tv[i-1]>=v),'opening a chapter lists its topics, highest first');
  await p.click('[data-cwmode="tp"]');const all=await p.$$eval('#cwbody .cwt .num',e=>e.map(x=>+x.textContent));ok(all.length>30&&all.every((v,i)=>!i||all[i-1]>=v),'All topics view ranks topics across chapters');
  await p.click('[data-cwmode="ch"]');await p.click('details.cwch[data-cwm="sm"] summary');await p.waitForSelector('details.cwch[data-cwm="sm"] [data-pyqt]');
  await p.click('details.cwch[data-cwm="sm"] [data-pyqt="sm|0"]');ok(await p.evaluate(()=>curTab==='bank'&&bk.m==='sm'&&bk.k===0),'PYQ button practises that topic');
  await p.setViewportSize({width:360,height:740});await go(p,'chapwt');ok(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),'360px phone: chapter weightage fits');await p.setViewportSize({width:1280,height:800});}
 // week 10b (30 Dec): MPESB-first day plan. Days 1–16 and saved progress stay; a split subject shows both date blocks
  {const keep=await p.evaluate(()=>{const k=JSON.stringify([state.progress,state.plan.dayStart||'']);state.plan.dayStart=addDays(iso(today()),-15);saveLocal();return k;});const T=()=>p.textContent('#todayplan'),at=async n=>{await p.evaluate(n=>{state.plan.dayStart=addDays(iso(today()),1-n);saveLocal();},n);await go(p,'more');await go(p,'overview');return T();};
   const d16=await at(16),d17=await at(17),d34=await at(34),d35=await at(35),d38=await at(38);
   ok(/Day 16 of 121/.test(d16)&&/Building MaterialsBricks/.test(d16.replace(/\s+/g,' ').replace('Materials ','Materials'))&&/Tomorrow: Geotechnical Engineering/.test(d16),'day plan: Day 16 is still Bricks, Soil comes next');
   ok(/Day 17 of 121/.test(d17)&&(await at(17),await p.textContent('#todayplan .unr .nm')).startsWith('Origin of soils')&&/Engineering mechanics/.test(d34)&&/Timed mixed test/.test(d35)&&/Masonry/.test(d38),'day plan: soil from Day 17, mixed test before MPESB, Building Materials from Day 38');
   await p.evaluate(()=>{state.plan.dayStart='';saveLocal();});await go(p,'guide');await p.click('[data-track=tech]');
   const row=n=>p.$$eval('#gseq tbody tr',(r,n)=>{const x=r.find(t=>t.children[1].textContent.startsWith(n));return x.children[5].innerHTML;},n);
   ok(/^31 Dec → 5 Jan<br>15 Feb → 18 Feb$/.test(await row('Geotechnical'))&&/^29 Dec → 30 Dec<br>21 Jan → 30 Jan$/.test(await row('Building Materials'))&&/^15 Dec → 28 Dec<br>17 Jan$/.test(await row('Strength'))&&/^31 Jan → 4 Feb$/.test(await row('Estimating')),'Study plan shows both date blocks of a split subject ('+await row('Geotechnical')+')');
   ok(/Phase 1 · Before MPESB/.test(await p.textContent('#gphases'))&&/one website's count of 4 papers/.test(await p.textContent('#gphases'))&&/Day 37 \(20 Jan 2027\) · MPESB/.test(await p.textContent('#gplan'))&&/Day 62 \(14 Feb 2027\) · MPPSC AE/.test(await p.textContent('#gplan')),'Study plan: phases say what the order rests on; exam days on their dates');
   ok(await p.evaluate(k=>{const [a,b]=JSON.parse(k);state.plan.dayStart=b;saveLocal();return JSON.stringify(state.progress)===JSON.stringify(a);},keep),'day plan: progress untouched');}
 // week 8 (20 Dec): log a test with nothing answered, sane PYQ accuracy, pack import skips told, junk daily goal
 await p.evaluate(()=>{bk.paper=null;savePaper();bk.test=null;Object.assign(bk,{ex:'',y:'',m:'',k:null,st:'all',nu:'',mode:'test'});});
 await go(p,'bank');await p.click('[data-bktest]');await p.click('[data-bksubmit]');await p.click('[data-bklog]');
 ok(await p.inputValue('#jScore')===''&&await p.inputValue('#jTotal')==='','log test with nothing answered leaves correct / tried empty');
 {const n0=await p.evaluate(()=>state.journal.length);await p.fill('#jDate','2026-09-15');
  await p.evaluate(()=>{const f=document.getElementById('jform');f.noValidate=true;f.requestSubmit();});await p.waitForTimeout(100);
  ok(await p.evaluate(()=>state.journal.length)===n0+1,'log test with nothing answered saves ('+await p.textContent('#jtoast')+')');}
 ok(await p.evaluate(()=>!isPyqAcc({type:'PYQ',score:'9',total:'4'})&&!isPyqAcc({type:'PYQ',score:'2.5',total:'4'})&&!isPyqAcc({type:'PYQ',score:'-1',total:'4'})&&isPyqAcc({type:'PYQ',score:'3',total:'20'})),'PYQ accuracy skips correct over tried, fractions and negatives');
 {const d0=dialogs.length;await go(p,'bank');
  await p.setInputFiles('#pkFile',{name:'dpp.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({pack:'exam-journal-qpack',v:1,id:'wk8',name:'Week 8',q:[{id:'a',m:'sm',q:'Good question',o:['1','2','3','4'],a:1},{id:'a',m:'sm',q:'Same id',o:['1','2','3','4'],a:0},{id:'b',m:'nope',q:'Bad subject',o:['1','2','3','4'],a:0},{id:'c',m:'sm',q:'Answer 4',o:['1','2','3','4'],a:4}]}))});
  await p.waitForTimeout(300);ok(dialogs.slice(d0).some(m=>/Imported 1 questions\. 3 were skipped/.test(m)),'pack import says 3 of 4 skipped');
  ok(await p.evaluate(()=>packs.wk8&&packs.wk8.q.length===1&&!('skip' in packs.wk8)),'pack saved with its 1 good question');}
 ok(await p.evaluate(()=>normalize({plan:{goal:'abc'}}).plan.goal===0&&normalize({plan:{goal:'5'}}).plan.goal===5),'junk daily goal falls back to the default');
 // 31 Dec: a daily goal nobody picked was saved as 0 and read back as 1, so 6h a day became 1h on the next open
 {const c2=await b.newContext(),q=await c2.newPage();await q.route(/gstatic|googleapis/,r=>r.abort());const up=()=>q.waitForFunction(()=>document.getElementById('mode').textContent.includes('device'));await q.goto(url);await up();
  const see=()=>q.evaluate(()=>[goalH(),+document.getElementById('goalSel').value,+(document.getElementById('ohero').textContent.match(/of (\d+)h goal/)||[])[1]/7].join());
  for(const [name,goal,want] of [['not picked',undefined,6],['saved as 0',0,6],['stuck at 1',1,6],['picked 2h',2,2],['picked 8h',8,8],['picked 12h',12,12]]){
   await q.evaluate(g=>{const s=JSON.parse(JSON.stringify(state));if(g===undefined)delete s.plan.goal;else s.plan.goal=g;localStorage.setItem(LKEY,JSON.stringify(s));},goal);
   const got=[];for(let i=0;i<2;i++){await q.reload();await up();got.push(await see());await q.evaluate(()=>setPlan({cur:{}}));}
   got.push(await q.evaluate(()=>{const f=JSON.parse(JSON.stringify(state));return [goalH(),normalize(f).plan.goal||6,cleanPlan(f.plan).goal||6].join();}));
   ok(got.every(x=>x===[want,want,want].join()),'daily goal '+name+': '+want+'h after two reopens, a backup and a sync ('+got.join(' / ')+')');}
  await q.selectOption('#goalSel','3');await q.reload();await up();ok(await see()==='3,3,3','daily goal picked on the page stays after a reopen');await c2.close();}
 // week 9 (27 Dec): a typed NAT answer, then one tap on Save & next, both saves the answer and moves on
 await p.evaluate(()=>{PYQ_DATA.q.push({id:'w9n',ex:'gate',y:2025,sh:'W9',n:1,m:'sm',k:0,t:'nat',q:'NAT week 9',o:[],a:[2,3],s:'',key:'official'},{id:'w9m',ex:'gate',y:2025,sh:'W9',n:2,m:'sm',k:0,q:'MCQ week 9',o:['a','b','c','d'],a:0,s:'',key:'official'});allQ=null;bankIdx();
  bk.test=null;bk.paper={qs:['w9n','w9m'],ar:'',pick:{},mark:{},seen:{w9n:1},cur:0,t0:Date.now(),lim:600000,neg:-1,done:null};savePaper();});
 await go(p,'bank');await p.waitForSelector('.natin');await p.fill('.natin','2.5');await p.click('[data-ppnav="1"]');await p.waitForTimeout(150);
 ok(await p.evaluate(()=>bk.paper.cur===1&&bk.paper.pick.w9n===2.5),'NAT: typed answer + one tap on Save & next saves it and moves on');
 await p.click('[data-ppgo="0"]');await p.fill('.natin','7');await p.click('[data-ppgo="1"]');await p.waitForTimeout(150);
 ok(await p.evaluate(()=>bk.paper.cur===1&&bk.paper.pick.w9n===7),'NAT: typed answer + one tap on the palette works');
 await p.evaluate(()=>{bk.paper=null;savePaper();renderBank();});
 // 27 Dec: a joining file that reuses ids (1, 2) adds its different questions instead of overwriting the pack's
 {const send=o=>p.setInputFiles('#pkFile',{name:'p.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(o))}),Q=(id,q,src)=>({id,m:'sm',k:0,q,o:['w','x','y','z'],a:0,src});
  await p.evaluate(()=>{bk.test=null;bk.paper=null;Object.assign(bk,{ex:'',y:'',ar:'',m:'',k:null,st:'all',nu:'',sr:'',rnd:false,mode:'prac'});renderBank();});
  await send({pack:'exam-journal-qpack',v:1,id:'k1',name:'K',q:[Q('1','Pack one first question','DPP 01 · Q1'),Q('2','Shared second question','DPP 01 · Q2')]});await p.waitForTimeout(200);
  await p.evaluate(()=>recordAns(bankById()['p-k1-1'],0));dialogs.length=0;
  const J=q1=>({pack:'exam-journal-qpack',v:1,id:'k2',add:'k1',name:'K2',q:[Q('1',q1,'DPP 02 · Q1'),Q('2','Shared second question','DPP 01 · Q2')]});
  await send(J('File two first question'));await p.waitForTimeout(200);
  const snap=()=>p.evaluate(()=>packs.k1.q.map(q=>q.id+'='+q.q).join(' | '));
  ok(dialogs.some(d=>/Add 1 questions.*1 of them use an id/.test(d))&&(await snap())==='p-k1-1=Pack one first question | p-k1-2=Shared second question | p-k1-1-2=File two first question'&&await p.evaluate(()=>state.pq.a['p-k1-1'].r===1),'join with clashing ids keeps both questions and the answer stays on its own question');
  await send(J('File two first question'));await p.waitForTimeout(200);ok(await p.evaluate(()=>packs.k1.q.length)===3,'joining the same file again adds nothing');
  await send(J('File two first question, typo fixed'));await p.waitForTimeout(200);
  ok(await p.evaluate(()=>packs.k1.q.length===3&&packs.k1.q.find(q=>q.id==='p-k1-1-2').q==='File two first question, typo fixed'),'a fixed question from the same source line updates its copy');
  await p.reload();await p.waitForFunction(()=>document.getElementById('mode').textContent.includes('device'));
  ok(await p.evaluate(()=>packs.k1&&packs.k1.q.map(q=>q.id).join()==='p-k1-1,p-k1-2,p-k1-1-2'),'joined pack with new ids survives a reload');
  await go(p,'bank');await p.click('[data-pkdel="k1"]');}
 ok(errs.length===0,'no page errors'+(errs.length?': '+errs.join(' | '):''));
 // version + changelog in step
 const v=await p.getAttribute('meta[name=app-version]','content');ok(await p.evaluate(v=>UPDATES[UPDATES.length-1].v===v,v),'UPDATES has an entry for '+v);

 // ---- sync mode, with a stand-in for Firebase (in-memory "cloud") ----
 const FAKE_FB=`(()=>{const I=window.__fsInit||{};const F=window.__fs={docs:I.docs||{},online:I.online!==false,user:I.user||null,commits:[],listeners:[],authCb:null};
 const clone=x=>JSON.parse(JSON.stringify(x));const notify=()=>F.listeners.slice().forEach(l=>l());const later=(v,ms)=>new Promise(r=>setTimeout(()=>r(v),ms||0));
 class D{constructor(p){this.path=p;this.id=p.split('/').pop();}set(d){F.docs[this.path]=clone(d);notify();return Promise.resolve();}delete(){delete F.docs[this.path];notify();return Promise.resolve();}}
 class C{constructor(p){this.path=p;}doc(id){return new D(this.path+'/'+(id||'a'+Math.random().toString(36).slice(2,12)));}
  _docs(){if(!F.online&&I.emptyCache)return [];const pre=this.path+'/';return Object.keys(F.docs).filter(k=>k.startsWith(pre)&&!k.slice(pre.length).includes('/')).map(k=>({id:k.slice(pre.length),data:()=>clone(F.docs[k])}));}
  limit(){return this;}
  get(o){if(o&&o.source==='server'&&!F.online)return Promise.reject({code:'unavailable'});const d=this._docs();return later({empty:!d.length,docs:d},I.getDelay);}
  onSnapshot(cb){const l=()=>{const d=this._docs();cb({empty:!d.length,docs:d});};F.listeners.push(l);setTimeout(l,0);return()=>{F.listeners=F.listeners.filter(x=>x!==l);};}}
 const fs={enablePersistence:()=>Promise.resolve(),doc:p=>new D(p),collection:p=>new C(p),
  batch:()=>{const ops=[];return{set:(r,d)=>ops.push(()=>{F.docs[r.path]=clone(d);}),delete:r=>ops.push(()=>{delete F.docs[r.path];}),commit:()=>{F.commits.push(ops.length);if(ops.length>500)return Promise.reject({code:'invalid-argument'});ops.forEach(f=>f());notify();return Promise.resolve();}};}};
 const auth={onAuthStateChanged(cb){F.authCb=cb;setTimeout(()=>cb(F.user),0);},getRedirectResult:()=>Promise.resolve(),
  signInWithPopup(){F.user={uid:'u1',email:'me@test'};setTimeout(()=>F.authCb(F.user),0);return Promise.resolve();},signOut(){F.user=null;setTimeout(()=>F.authCb(null),0);return Promise.resolve();}};
 const af=()=>auth;af.GoogleAuthProvider=function(){};window.firebase={initializeApp(){},firestore:()=>fs,auth:af};})();`;
 async function fbPage(init,local){const c=await b.newContext();await c.addInitScript(([i,l])=>{window.__fsInit=i;if(l)localStorage.setItem('shiva-exam-journal-v1',JSON.stringify(l));},[init,local]);
  const q=await c.newPage();const e=[];q.on('pageerror',x=>e.push(x.message));q.on('dialog',d=>d.accept());
  await q.route(/gstatic|googleapis/,r=>{const u=r.request().url();return /firebase-app-compat/.test(u)?r.fulfill({contentType:'text/javascript',body:FAKE_FB}):/firebasejs/.test(u)?r.fulfill({contentType:'text/javascript',body:''}):r.abort();});
  await q.goto(url);return {c,q,e};}
 const U={uid:'u1',email:'me@test'},jdocs=(q)=>q.evaluate(()=>Object.keys(__fs.docs).filter(k=>k.startsWith('users/u1/journal/')).length);
 // signed in on a device that also has old device-only data: the screen shows synced data at once (not the device copy while slow reads run)
 let s1=await fbPage({user:U,getDelay:1500,docs:{'users/u1/journal/c1':{date:'2026-10-01',hours:2,type:'Study',createdAt:1}}},{journal:[{id:'dev1',date:'2026-09-01',hours:1,type:'Study'}]});
 await s1.q.waitForTimeout(400);ok((await s1.q.evaluate(()=>state.journal.map(j=>j.id).join()))==='c1','sync: synced data shows at once, not the device copy');
 await s1.q.waitForTimeout(1500);ok((await s1.q.evaluate(()=>__fs.commits.length))===0,'sync: account with data is not overwritten by device data');
 // sign out with a tick still waiting in the batch: no crash, the tick is sent, then this device's own data shows
 await s1.q.evaluate(()=>setTopic('sm',MODS.sm.ids[0],1));await s1.q.click('#authBtn');await s1.q.waitForTimeout(1200);
 ok(s1.e.length===0&&(await s1.q.evaluate(()=>!!__fs.docs['users/u1/progress/sm']&&state.journal.map(j=>j.id).join()==='dev1')),'sign out: pending tick sent, device data shown'+(s1.e.length?' ('+s1.e.join(' | ')+')':''));await s1.c.close();
 let s2=await fbPage({user:U,docs:{'users/u1/journal/c1':{date:'2026-10-01',hours:2,type:'Study',createdAt:1}}},null);await s2.q.waitForTimeout(300);await s2.q.click('#authBtn');await s2.q.waitForTimeout(300);
 ok((await s2.q.evaluate(()=>state.journal.length))===0,'sign out: account data leaves the screen');await s2.c.close();
 // opened offline with an empty cache: never upload old device data over the account
 let s3=await fbPage({user:U,online:false,emptyCache:true,docs:{'users/u1/progress/sm':{s:{a:2,b:2},d:{},r:{}}}},{progress:{sm:{a:1}}});await s3.q.waitForTimeout(600);
 ok(await s3.q.evaluate(()=>__fs.commits.length===0&&__fs.docs['users/u1/progress/sm'].s.b===2),'offline start: device data not uploaded over synced ticks');await s3.c.close();
 // first sign-in with 700 device entries, then restoring a 600-entry backup over it: Firestore's 500-writes-per-batch limit
 const big=n=>Array.from({length:n},(_,i)=>({id:'e'+i,date:'2026-0'+(1+i%9)+'-1'+(i%9),hours:1,type:'Study',createdAt:i}));
 let s4=await fbPage({user:null,docs:{}},{journal:big(700)});await s4.q.waitForFunction(()=>document.getElementById('mode').textContent.includes('device'));await s4.q.click('#authBtn');await s4.q.waitForTimeout(800);
 let cm=await s4.q.evaluate(()=>__fs.commits);ok(cm.length>1&&cm.every(n=>n<=500)&&(await jdocs(s4.q))===700&&(await s4.q.evaluate(()=>state.journal.length))===700,'first sign-in uploads 700 entries in parts ('+cm.join(',')+')');
 const bk=path.join(tmp,'big.json');fs.writeFileSync(bk,JSON.stringify({app:'shiva-exam-journal',at:'2026-11-20',journal:big(600).map(j=>({...j,id:'n'+j.id}))}));
 await backup(s4.q);await s4.q.setInputFiles('#bkIn',bk);await s4.q.waitForTimeout(800);cm=await s4.q.evaluate(()=>__fs.commits.slice(-4));
 ok((await s4.q.evaluate(()=>__fs.commits.every(n=>n<=500)))&&(await jdocs(s4.q))===600&&(await s4.q.evaluate(()=>Object.keys(__fs.docs).filter(k=>k.startsWith('users/u1/journal/n')).length))===600,'restore of 600 over 700 synced entries goes through');
 ok(s4.e.length===0,'sync tests: no page errors'+(s4.e.length?': '+s4.e.join(' | '):''));await s4.c.close();
 // service worker: Firebase scripts come back "opaque"; they must be kept for offline opens
 {const vm=require('vm');const store=new Map();let net;const H={};const cache={match:async r=>store.get(r.url),put:async(r,x)=>{store.set(r.url,x);},addAll:async()=>{}};
  const sc={self:{addEventListener:(t,f)=>H[t]=f,skipWaiting(){},clients:{claim(){}}},caches:{open:async()=>cache,keys:async()=>[]},location:{origin:'https://victus2034.github.io'},URL,setTimeout,Request:function(u,o){this.url=u;Object.assign(this,o);},fetch:r=>net(r)};
  vm.createContext(sc);vm.runInContext(fs.readFileSync(path.join(root,'sw.js'),'utf8'),sc);
  const go=(u,n)=>{net=n;let out;H.fetch({request:{url:u,method:'GET'},respondWith:x=>out=x});return out;};
  const opq={ok:false,type:'opaque',status:0,clone(){return this;}},fb='https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js';
  await go(fb,()=>Promise.resolve(opq));const off=await go(fb,()=>Promise.reject(new Error('offline')));
  await go('https://victus2034.github.io/exam-journal/nope.js',()=>Promise.resolve({ok:false,type:'basic',status:404,clone(){return this;}}));
  ok(off===opq&&!store.has('https://victus2034.github.io/exam-journal/nope.js'),'offline: Firebase script served from the app cache, 404s not cached');
  const page='https://victus2034.github.io/exam-journal/',oldR={ok:true,v:'old',clone(){return this;}},newR={ok:true,v:'new',clone(){return this;}};
  const nav=(n)=>{net=n;let out;H.fetch({request:{url:page,method:'GET',mode:'navigate'},respondWith:x=>out=x});return out;};
  store.set(page,oldR);const got=await nav(()=>Promise.resolve(newR));ok(got===newR&&store.get(page)===newR,'online: a new build is shown on this open, not the next');
  const offp=await nav(()=>Promise.reject(new Error('offline')));ok(offp===newR,'offline: page served from the app cache');}
 await b.close();srv.close();console.log(fails?fails+' failed':'all passed');process.exit(fails?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
