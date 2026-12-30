// Data audit (no browser needed). Run: node tests/audit.js
// Checks the built-in exam and syllabus data: dates, sources, topic tags, demand strings, Drive links.
const fs=require('fs'),path=require('path'),vm=require('vm');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const cut=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);if(i<0||j<0)throw new Error('audit: cannot find '+a);return html.slice(i,j);};
const code=cut('const MODS={','const LKEY')+'\n'+cut('const EXS=','function cmRows')+'\n;({MODS,EXAMS,GUIDE,TD,TEX,TNT,DRV,EXS,CIVIL,AREAS,examMods,topicExams,WX,WT,WP1,TWS,TW,EXW,GATECIV,wtOf,wtNum,topicDem,examsOf,TRACKS,PLAN0,DAYPLAN})';
const D=vm.runInNewContext(code,{});
D.EXQ=vm.runInNewContext('('+cut('const EXQ=',';\n').slice(10)+')',{});
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const validDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(new Date(v+'T00:00:00'))&&new Date(v+'T00:00:00').toISOString().slice(0,10)===v;
const today=new Date().toISOString().slice(0,10);
for(const e of D.EXAMS){const d=e.def;
 ok(d.date===''||validDate(d.date),e.id+': date is empty or a real date ('+d.date+')');
 ok(!d.confirmed||!!d.date,e.id+': confirmed only with a date');
 ok(typeof d.label==='string'&&d.label.length>5,e.id+': has a label');
 ok(typeof d.src==='string'&&d.src.length>5,e.id+': names its source');
 ok(!d.date||d.date>=today||/held|done/i.test(d.label),e.id+': date is not in the past ('+d.date+')');
 ok(!!D.EXS[e.id],e.id+': has a short name');
 ok(D.examMods(e).every(m=>D.MODS[m]),e.id+': every stage subject exists');}
for(const m in D.MODS){const M=D.MODS[m];
 ok(M.ids.length===M.t.length&&new Set(M.ids).size===M.ids.length,m+': topic ids unique');
 ok((D.TD[m]||'').length===M.t.length&&/^[HML]+$/.test(D.TD[m]),m+': one demand letter per topic ('+(D.TD[m]||'').length+'/'+M.t.length+')');
 if(M.g==='civil')ok(M.src.every(x=>'=-+'.includes(x)&&x),m+': every civil topic has a material tag');
 for(const k in (D.TEX[m]||{}))ok(+k<M.t.length&&D.topicExams(m,+k).length>0,m+' topic '+k+': exam filter points at a real topic and leaves an exam');
 for(const k in (D.TNT[m]||{}))ok(+k<M.t.length,m+' note '+k+': points at a real topic');
 if(D.DRV[m])ok(D.DRV[m].ch.length<=M.t.length,m+': Drive chapter links fit the topic list');}
{const g=D.EXAMS.find(e=>e.id==='gatece');ok(!!g&&['ga','emath'].every(m=>D.examMods(g).includes(m))&&!D.examMods(g).includes('hm'),'GATE CE exam lists GA and maths, not Hydraulic Machines');
 ok(['ga','emath'].every(m=>D.GUIDE[m]),'GATE-only subjects have a Guide entry');}
// day plan: exam days on their dates, nothing lost, tests after their topics, MPESB's biggest subjects before MPESB
{const P=D.DAYPLAN,day=i=>new Date(Date.parse(D.PLAN0+'T00:00:00Z')+i*864e5).toISOString().slice(0,10),def=id=>D.EXAMS.find(e=>e.id===id).def.date,xs=P.map((d,i)=>d[0]==='X'?i:-1).filter(i=>i>=0);
 ok(P.length===121&&xs.map(i=>i+1).join()==='37,62','day plan: 121 days, exam days on Day 37 and 62');
 ok(day(xs[0])===def('mpesb')&&/^MPESB/.test(P[xs[0]][3])&&day(xs[1])===def('mppscae')&&/^MPPSC AE/.test(P[xs[1]][3]),'day plan: exam days match the MPESB and MPPSC AE dates ('+xs.map(day).join(', ')+')');
 ok(P.every(d=>(D.CIVIL.includes(d[0])&&d[1].every(k=>D.MODS[d[0]].t[k]))||('RX'.includes(d[0])&&d[3])),'day plan: every day points at real topics, or has a note');
 ok(JSON.stringify(P.slice(0,16).map(d=>[d[0],...d[1]]))==='[["sm",0,1],["sm",2],["sm",3],["sm",4],["sm",4],["sm",5,6],["sm",7],["sm",8],["sm",9,10],["sm",11],["sm",12,13],["sm",14,15],["sm",16,17],["sm"],["bm",0],["bm",1]]','day plan: days 1–16 (already studied) stay as they were');
 const n={},at={};P.forEach((d,i)=>{if(d[2]!=='p')d[1].forEach(k=>{const id=d[0]+' '+k;n[id]=(n[id]||0)+1;at[id]=i;});});
 const miss=[],twice=Object.keys(n).filter(k=>n[k]>1);for(const m of D.CIVIL)D.MODS[m].t.forEach((_,k)=>{if(!n[m+' '+k]&&D.topicExams(m,k).some(e=>e!=='gatece'))miss.push(m+' '+k);});
 ok(!miss.length&&!twice.length,'day plan: every topic a JE/AE exam asks has exactly one day'+(miss.length?' — missing '+miss.join(', '):'')+(twice.length?' — twice '+twice.join(', '):''));
 ok(P.every(d=>d[1].length<=4),'day plan: at most 4 topics a day');
 const late=[];P.forEach((d,i)=>{if(d[2]==='t')for(const id in at)if(id.split(' ')[0]===d[0]&&at[id]>i&&d[0]!=='sm')late.push(id);});ok(!late.length,'day plan: each PYQ test comes after all its topics'+(late.length?' — '+late.join(', '):''));
 const five=['soil','hyd','irr','env','trans'],W=D.WT.mpesb,left=five.flatMap(m=>D.MODS[m].t.map((_,k)=>k).filter(k=>D.TD[m][k]==='H'&&at[m+' '+k]>xs[0]).map(k=>m+' '+k));
 ok(!left.length,'day plan: every High topic of the big MPESB subjects comes before MPESB'+(left.length?' — '+left.join(', '):''));
 const note=D.TRACKS.tech.phases[0].note,t=five.reduce((a,m)=>a+W[m],0);ok(Math.abs(t-(+(note.match(/about (\d+) of 100/)||[])[1]))<=1&&/one website's count/.test(note),'day plan: Phase 1 note matches the MPESB weights ('+t+') and says what they rest on');
 const tr=D.TRACKS.tech.phases.flatMap(p=>p.m);ok(tr.length===D.CIVIL.length&&new Set(tr).size===tr.length&&D.CIVIL.every(m=>tr.includes(m)),'phases list every civil subject once');
 const first=[...new Set(P.map(d=>d[0]).filter(m=>D.CIVIL.includes(m)))],ph=i=>D.TRACKS.tech.phases[i].m;ok(ph(0).every(m=>P.findIndex(d=>d[0]===m)<xs[0])&&ph(1).every(m=>P.findIndex((d,i)=>i>15&&d[0]===m)>xs[0]&&P.findIndex((d,i)=>i>15&&d[0]===m)<xs[1])&&first.length===D.CIVIL.length,'phases 1 and 2 match the days before each exam');}
// weightage: every technical exam has a weight for each of its civil subjects, names its source, and adds up to the paper
const sum=o=>Object.values(o).reduce((a,b)=>a+b,0);
for(const e of D.EXAMS.filter(e=>e.t==='tech')){const X=D.WX[e.id],W=D.WT[e.id]||{};
 ok(!!X&&['','web','est'].includes(X.k)&&/count|estimate/i.test(X.s)&&(X.k==='est')===/^Estimate/.test(X.s),e.id+': weightage says what it rests on ('+(X?X.k||'counted':'none')+')');
 const miss=D.examMods(e).filter(m=>D.CIVIL.includes(m)||e.id==='gatece').filter(m=>!Number.isFinite(W[m])||W[m]<0);
 ok(!miss.length,e.id+': every civil subject has a weight'+(miss.length?' — missing '+miss.join(', '):''));
 ok(Math.abs(sum(W)-X.n)<1,e.id+': weights add up to '+X.n+' ('+sum(W).toFixed(1)+')');
 const bad=D.CIVIL.filter(m=>D.EXW[e.id][m]&&e.id!=='mpdept'&&(X.k==='est')!==/^~/.test(D.EXW[e.id][m][0]));ok(!bad.length,e.id+': "~" marks estimates only'+(bad.length?' — '+bad.join(', '):''));}
ok(Math.abs(sum(D.WP1)-100)<1&&D.CIVIL.every(m=>Number.isFinite(D.WP1[m])),'SSC JE Paper 1 weights add up to 100');
for(const e in D.TW){const bad=[];for(const m in D.TW[e]){const L=D.TW[e][m];if(L.length!==D.MODS[m].t.length||L.some(v=>!Number.isFinite(v)||v<0))bad.push(m+': length or value');
  // topic numbers of RRB JE and GATE come from the same papers as the subject weight, so they must add up to it (rounding: 0.05 a topic)
  if(e!=='sscje'&&Math.abs(L.reduce((a,b)=>a+b,0)-D.WT[e][m])>0.05*L.length+0.1)bad.push(m+': topics add to '+L.reduce((a,b)=>a+b,0).toFixed(1)+', subject '+D.WT[e][m]);}
 ok(!bad.length,e+': topic numbers fit the topic lists and subject weights'+(bad.length?' — '+bad.join('; '):''));}
{const bad=[];for(const e of ['sscje','rrbje'])for(const m in D.TW[e])D.TW[e][m].forEach((v,k)=>{if(v>0&&!D.topicExams(m,k).includes(e))bad.push(e+' '+m+' '+k);});ok(!bad.length,'no topic is marked "Not asked" in an exam whose papers had it'+(bad.length?' — '+bad.join(', '):''));}
for(const m of D.CIVIL)ok(!!D.GUIDE[m]&&/^SSC JE P2 [\d.]+, P1 [\d.]+ · RRB JE /.test(D.GUIDE[m].wtx)&&!('wt' in D.GUIDE[m]),m+': Study plan weightage text comes from the counts');
{const all=D.AREAS.flatMap(a=>a[2]),nm=D.AREAS.map(a=>a[1]);
 ok(D.CIVIL.every(m=>all.filter(x=>x===m).length===1)&&all.length===D.CIVIL.length,'areas: every civil subject is in exactly one area');
 ok(all.every(m=>D.MODS[m]&&D.MODS[m].g==='civil'),'areas: only civil subjects');
 ok(new Set(D.AREAS.map(a=>a[0])).size===D.AREAS.length&&!D.AREAS.some(a=>a[0]==='gen')&&nm.every((x,i)=>!i||nm[i-1].localeCompare(x)<0),'areas: unique ids, names A–Z');}
// PYQ bank (pyq.js): every question well formed and tagged to a real subject/topic
{const w={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','pyq.js'),'utf8'),{window:w});const Q=(w.PYQ_DATA||{}).q;
 ok(Array.isArray(Q),'pyq.js defines PYQ_DATA.q');const ids=new Set();let bad=[];
 (Q||[]).forEach(q=>{const M=D.MODS[q.m];const e=[];if(!/^[a-z0-9][a-z0-9._-]{0,60}$/.test(q.id)||ids.has(q.id))e.push('id');ids.add(q.id);
  if(!D.EXQ[q.ex]||q.ex==='dpp')e.push('exam');if(!(q.y>=2015&&q.y<=2030))e.push('year');if(!M)e.push('subject');else if(q.k!=null&&!(q.k>=0&&q.k<M.t.length))e.push('topic');
  if(!q.q||q.q.length<8)e.push('question');const T=q.t||'mcq',idx=v=>Number.isInteger(v)&&v>=0&&v<=3,okA=a=>T==='nat'?Array.isArray(a)&&a.length===2&&a.every(Number.isFinite):T==='msq'?Array.isArray(a)&&a.length>=1&&a.length<=4&&a.every(idx)&&new Set(a).size===a.length:idx(a);
  if(!['mcq','msq','nat'].includes(T))e.push('type');
  if(T==='nat'?!Array.isArray(q.o)||q.o.length:!Array.isArray(q.o)||q.o.length!==4||q.o.some(o=>!o||/Q\.\d+ Ans/.test(o))||new Set(q.o).size!==4)e.push('options');
  if(!okA(q.a)||(q.alt!=null&&!(Array.isArray(q.alt)&&q.alt.every(okA))))e.push('answer');
  if(q.ex==='gate'&&(!(Number.isInteger(q.n)&&q.n>=1&&q.n<=65)||![1,2].includes(q.mk)||q.key!=='official'||!/^GATE 20\d\d · CE[12]$/.test(q.sh||'')))e.push('gate');
  if(q.ex!=='gate'&&(T!=='mcq'||q.mk!=null))e.push('gate-only fields');if(!['official','solved'].includes(q.key))e.push('key');if(e.length)bad.push(q.id+':'+e.join('/'));});
 ok(!bad.length,'PYQ bank: '+(Q||[]).length+' questions well formed'+(bad.length?' — bad: '+bad.slice(0,8).join(', '):''));
 {const empty=Object.keys(D.EXQ).filter(k=>k!=='dpp'&&!(Q||[]).some(q=>q.ex===k));ok(!empty.length,'PYQ bank: every exam in the filter has questions'+(empty.length?' — empty: '+empty.join(', '):''));}
 {const G=(Q||[]).filter(q=>q.ex==='gate'),by={};G.forEach(q=>{(by[q.sh]=by[q.sh]||[]).push(q);});
  const dup=Object.entries(by).filter(([,L])=>new Set(L.map(q=>q.n)).size!==L.length).map(([s])=>s);
  ok(!dup.length,'PYQ bank: GATE question numbers unique per paper'+(dup.length?' — '+dup.join(', '):''));
  {const ys=[...new Set(G.map(q=>q.y))].sort().join(' ');ok(G.length>=400&&ys==='2022 2023 2024 2025 2026'&&G.some(q=>q.t==='msq')&&G.some(q=>q.t==='nat'),'PYQ bank: GATE CE 2022–2026 in the bank ('+G.length+' Qs, '+ys+')');}
  ok(G.every(q=>q.m==='ga'?q.n<=10:q.n>10),'PYQ bank: GATE Q1-10 are General Aptitude, the rest are not');
  ok(G.every(q=>q.n<=5||(q.n>10&&q.n<=35)?q.mk===1:q.mk===2),'PYQ bank: GATE marks follow the paper (Q1-5 and Q11-35 one mark, the rest two)');}
 {const untagged=(Q||[]).filter(q=>/^(rrbje19|nhpcje|csphclje|dsssbae)/.test(q.id)&&q.k==null).length;ok(!untagged,'PYQ bank: Dec 2026 papers are all topic-tagged'+(untagged?' — '+untagged+' untagged':''));}
 // answer keys fixed after the Dec 2026 full checks (18 and 20 Dec; were wrong)
 {const fixed={'sscje23-1010s1-98':'Heating','sscje23-1010s3-29':'Wedging','sscje24-0606s1-84':'Continue to move towards your left','sscje23-1010s3-69':'both the deflection angle and the radius of curvature are small','sscje23-1010s1-43':'lack of fusion','rrbje19-1909s1-34':'Wooden sleeper','rrbje26-0207s1-62':'Raking shoring'};
  const off=Object.keys(fixed).filter(id=>{const q=(Q||[]).find(x=>x.id===id);return !q||q.o[q.a]!==fixed[id];});
  ok(!off.length,'PYQ bank: corrected answer keys stay correct'+(off.length?' — off: '+off.join(', '):''));}}
console.log(fails?fails+' FAILED':'ALL DATA CHECKS PASSED');process.exit(fails?1:0);
