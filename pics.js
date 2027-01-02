// Interactive pictures for the short notes: PICS[subject][topic index]. Drawn here, no note text inside, so they are safe on the public site.
// Each picture: w (from WHY) high / low / good / real life · t title · tip what to try · c controls · f(values) => {s: svg body, h: height (width is 400), o: [[label, value, tone?]], say: one plain sentence}.
// Control: {k,l,r:[min,max,step],d,u} is a slider, {k,l,o:[[value,label]],d} a row of buttons; show:v=>bool hides one that does not apply.
// Colours: tn = tension (blue), cm = compression (red), ld = load (amber), ok = green, bd = the body, ln = outline, mu = thin guide line.
(()=>{
const n=(x,d=1)=>{let v=(+x).toFixed(d);if(v.includes("."))v=v.replace(/\.?0+$/,"");return (v==="-0"?"0":v).replace("-","−");},PI=Math.PI,cl=(x,a,b)=>Math.min(b,Math.max(a,x)),q=x=>Math.round(x*10)/10;
const L=(a,b,c,d,k="ln")=>`<path class="${k}" d="M${q(a)} ${q(b)}L${q(c)} ${q(d)}"/>`;
const P=(d,k="ln")=>`<path class="${k}" d="${d}"/>`;
const R=(x,y,w,h,k="bd",r=0)=>`<rect class="${k}" x="${q(x)}" y="${q(y)}" width="${q(Math.max(0,w))}" height="${q(Math.max(0,h))}" rx="${r}"/>`;
const C=(x,y,r,k="bd")=>`<circle class="${k}" cx="${q(x)}" cy="${q(y)}" r="${q(r)}"/>`;
const T=(x,y,t,k="",a="middle")=>`<text x="${q(x)}" y="${q(y)}" class="${k}" text-anchor="${a}">${t}</text>`;
const pts=a=>a.map((p,i)=>(i?"L":"M")+q(p[0])+" "+q(p[1])).join("");
const curve=(f,a,b,m=40)=>pts(Array.from({length:m+1},(_,i)=>f(a+(b-a)*i/m)));
// arrow from a to b with its head at b
const A=(x1,y1,x2,y2,k="ld")=>{const d=Math.hypot(x2-x1,y2-y1);if(d<1)return "";const ux=(x2-x1)/d,uy=(y2-y1)/d,h=Math.min(9,d),bx=x2-ux*h,by=y2-uy*h;
 return `<path class="${k} st" d="M${q(x1)} ${q(y1)}L${q(bx)} ${q(by)}"/><path class="${k} fl" d="M${q(x2)} ${q(y2)}L${q(bx-uy*5)} ${q(by+ux*5)}L${q(bx+uy*5)} ${q(by-ux*5)}z"/>`;};
const wall=(x,y,h,side=-1)=>L(x,y,x,y+h)+Array.from({length:Math.floor(h/12)},(_,i)=>L(x,y+6+i*12,x+side*8,y+14+i*12,"mu")).join("");
const pin=(x,y)=>P(`M${x} ${y}l-9 15h18z`,"gr"),roll=(x,y)=>C(x,y+8,7,"gr");
const sg=(k,l,d,o,show)=>({k,l,d,o,show}),sl=(k,l,min,max,step,d,u="",show)=>({k,l,r:[min,max,step],d,u,show});
const word=s=>s>0.005?"tension (pull)":s<-0.005?"compression (push)":"no stress";

// What it means in real work: [when high, when low, what is good, one real-life example]
const WHY={
0:["High stress: the bar stretches more. Past the yield point it stays stretched, and then it breaks.","Low stress: the bar springs back fully, but very low means you paid for steel you did not need.","Stress below yield stress ÷ factor of safety. Mild steel: 250 ÷ 1.67, about 150 MPa.","A lift rope. It is made much stronger than the load so it never stretches for good."],
1:["Higher drop: stress rises many times, even for a small weight, and the part can crack.","Height zero but sudden: still 2 times the slow stress.","Lower the load slowly, or use a longer, more stretchy part that soaks up the energy.","A falling climber. A stretchy rope stops them softly, a steel wire would not."],
2:["Big difference between the ends: stress is high at the thin end, so it fails there.","Small difference: stress is nearly even along the bar.","Make a bar thick where the force is big and thin where it is small.","A tall chimney or electric pole. It is wide at the bottom, where it carries the most."],
3:["Big temperature change with held ends: high stress. Heat bends the bar sideways, cold can crack it.","Small change or free ends: little or no stress.","Leave a gap so the bar can move.","Bridge joints. The small gap you feel in the road lets the bridge grow in summer."],
4:["Load near the middle: the biggest bending moment. The beam can crack at the bottom there.","Load near a support: small moment, but that support takes a big shear force.","Keep heavy loads near supports, and put the most steel where the moment peaks.","A plank over a drain. It sags most when you stand in the middle."],
5:["Centroid high: the bottom edge is far away, so it gets the bigger bending stress.","Centroid near the middle: top and bottom edges share the stress evenly.","For concrete beams, a wide top is good because concrete is strong in compression.","A roof slab and its beam. They work together as one T shape."],
6:["More moment means more stress. Past the limit, the bottom of the beam cracks or the steel yields.","More depth means low stress. Too much depth is heavy and takes headroom.","Put the longer side upright. Twice the depth gives 4 times the strength, twice the width only 2 times.","A wooden ruler. It bends easily when flat, but hardly at all when stood on its edge."],
7:["High shear: slanting cracks open near the supports, or a thin web buckles.","Low shear (near the top and bottom): that material is free to resist bending.","Enough web for shear, and wide flanges for bending. That is why an I-section works so well.","A thick book. Bend it and the pages slide over each other. Shear stress resists that sliding."],
8:["Big circle: big shear stress, so a ductile metal can yield along slanting planes.","Small circle: little shear. A dot means equal stress on every side.","Find σ₁ and the largest shear first, then check those against the limit.","Twist a piece of chalk. It breaks on a slant at 45°, along a principal plane."],
9:["High strain reading: that spot is stretching a lot and may be close to yield.","Low strain reading: that spot is lightly loaded.","Use three gauges when you do not know the direction of the main stress.","Bridge testing. Engineers glue strain gauges to the steel and drive loaded trucks over it."],
10:["Point outside the shape: the part yields.","Point deep inside: safe, but maybe heavier than it needs to be.","Ductile steel: use Von Mises or Tresca. Brittle cast iron: use Rankine.","A car drive shaft is ductile steel, so it is checked with Tresca or Von Mises."],
11:["High torque or a thin shaft: big stress at the skin and too much twist.","Low stress: safe and stiff, but a thick solid shaft is heavy.","A hollow shaft with the material far from the centre gives more strength for each kg.","A truck propeller shaft is a hollow tube, so it is light and still strong in twist."],
12:["Big e: one side is overloaded and the other side lifts or cracks.","Small e: the whole base stays pressed down.","Keep the load inside the middle third (e up to b/6), so no side is pulled.","A plastic chair. Sit in the middle and all legs press down. Lean to one side and the other legs lift."],
13:["Long column or free end: it bends sideways suddenly at a small load.","Short column: no buckling, it crushes instead.","Keep the effective length small: hold the ends firmly and add side support.","Press down on a long plastic ruler. It bows out at once, but a short piece does not."],
14:["Big drop: floors shake, plaster cracks, and doors get stuck, even if the beam is strong enough.","Small drop: stiff and comfortable.","Keep it small. A common limit is span ÷ 250 for concrete and span ÷ 300 for many steel beams. More depth helps most.","A bookshelf. A long thin shelf sags under books, a thicker one stays straight."],
15:["Big area: more slope and more drop.","Small area: a stiffer beam (bigger EI) or a smaller load.","Use this method when you need slope or drop at just one point, such as a cantilever tip.","A diving board. It is fixed at one end and drops most at the tip."],
16:["High k (stiff): moves little, but passes more shock.","Low k (soft): a smooth ride, but it moves a lot and can hit the stop.","Pick k so the load moves enough to soak up the bump, but not too far. Add springs side by side for more load.","A truck has helper springs that share the work when it is full."],
17:["High pressure, big diameter or thin wall: high hoop stress, and it splits along its length.","Low stress: safe, but a very thick wall costs more.","Keep hoop stress below the safe stress. To lower it, use a thicker wall or a smaller diameter.","A sausage in a hot pan. The skin splits along its length, because hoop stress is double."],
18:["High μ: good grip, so it holds on a steeper slope.","Low μ: it slips on a small slope.","High friction for tyres, shoes and brakes. Low friction for machine bearings.","A wet road. μ falls, so the same car on the same slope can now slide."],
19:["Load far from the shear centre: the beam twists, and twist adds extra stress.","Load on the shear centre: it only bends.","Load through the shear centre, or use a closed or symmetric shape, or tie the channel to stop twist.","A C-shaped roof purlin. It tends to twist, so rods are fixed between purlins to hold it."]
};
const sm={
0:{t:"Pull or push a bar",tip:"Move the force below zero to push the bar. Then make the bar thicker and watch the stress drop.",
 c:[sl("p","Force P",-60,60,5,40," kN"),sl("d","Diameter d",20,50,2,24," mm"),sg("e","Material",200,[[200,"Steel"],[100,"Brass"],[70,"Aluminium"]])],
 f:v=>{const a=PI*v.d*v.d/4,s=v.p*1e3/a,e=s/(v.e*1e3),dl=e*1000,x=230+dl*16,h=v.d*1.3*(1-e*40),k=s<0?"cm":"tn",y=80;
  return {h:160,s:wall(50,y-45,90)+R(50,y-v.d*.65,180,v.d*1.3,"gh")+R(50,y-h/2,x-50,h,v.p?k+"f":"bd",2)+(v.p>0?A(x+4,y,x+14+v.p*.8,y):v.p<0?A(x+14-v.p*.8,y,x+4,y):"")+(v.p?T(x+40,y-14,"P","b"):"")+L(230,y+40,230,y+56,"mu")+L(x,y+40,x,y+56,"mu")+T(Math.max(230,x)+8,y+56,"δ","b","start")+T(140,y+62,"L = 1 m"),
   o:[["Stress σ = P/A",n(s)+" MPa",k],["Strain ε = σ/E",n(e*1e6,0)+" × 10⁻⁶"],["Change in length δ = PL/AE",n(dl,2)+" mm"]],
   say:v.p?`The bar is in ${word(s)}. It gets ${v.p>0?"longer and a little thinner":"shorter and a little fatter"}. The change is drawn much bigger than real.`:"No force, so no stress and no change in length."};}},
1:{t:"Place a weight slowly or drop it",tip:"Choose Drop it and set the height to 0. That is a sudden load: exactly twice the stress of a slow one.",
 c:[sg("m","How",1,[[0,"Place slowly"],[1,"Drop it"]]),sl("h","Drop height h",0,20,1,5," mm",v=>v.m),sl("w","Weight W",1,5,.5,2," kN")],
 f:v=>{const a=500,l=2000,E=2e5,s0=v.w*1e3/a,d0=s0*l/E,k=v.m?1+Math.sqrt(1+2*v.h/d0):1,s=s0*k,d=d0*k,c=150,y0=150,hh=v.m?v.h*3.2:0,w=26+v.w*3;
  const bar=(x,v2,c2,t,t2)=>R(x,170-v2*.58,34,v2*.58,c2,3)+T(x+17,163-v2*.58,t2,"b")+T(x+17,188,t);
  return {h:200,s:L(c-50,18,c+50,18)+R(c-5,18,10,y0-8+d*6,"tnf")+R(c-34,y0+10+d*6,68,7,"gr",2)+R(c-9-w/2-4,y0+8+d*6-26-hh,w/2+4,26,"ldf",2)+R(c+9,y0+8+d*6-26-hh,w/2+4,26,"ldf",2)+T(c+w/2+22,y0+d*6-6-hh,"W","b","start")+(hh>8?A(c-52,y0+8+d*6-hh,c-52,y0+8+d*6,"mu")+T(c-60,y0+12-hh/2,"h","b","end"):"")
    +bar(275,s0,"gr","slow",n(s0,0))+bar(330,s,"cmf","now",n(s,0))+L(265,170,374,170)+T(320,18,"Stress (MPa)"),
   o:[["Slow stress W/A",n(s0)+" MPa"],["Times bigger 1+√(1+2h/δ)",n(k,2)+" ×"],["Stress now",n(s)+" MPa","cm"],["Energy stored σ²/2E × volume",n(s*s/(2*E)*a*l/1e3,2)+" J"]],
   say:!v.m?"Placed slowly, the load grows from zero, so the stress is just W/A.":v.h?`Dropped from ${v.h} mm, the same weight gives ${n(k,1)} times the stress. Even a small fall matters.`:"Height 0 but let go at once: a sudden load gives exactly 2 times the slow stress."};}},
2:{t:"A bar that gets thinner",tip:"Make both ends the same. Then change only one end and compare with the bar of average diameter.",
 c:[sl("a","Big end d₁",16,50,2,40," mm"),sl("b","Small end d₂",16,50,2,20," mm"),sl("p","Pull P",5,30,5,30," kN")],
 f:v=>{const E=2e5,l=1000,p=v.p*1e3,d=4*p*l/(PI*E*v.a*v.b),m=(v.a+v.b)/2,u=4*p*l/(PI*E*m*m),sa=4*p/(PI*v.a**2),sb=4*p/(PI*v.b**2),y=80,A1=v.a*.9,B1=v.b*.9;
  return {h:150,s:wall(50,25,110)+P(`M50 ${y-A1}L310 ${y-B1}V${y+B1}L50 ${y+A1}z`,"tnf")+[0,1,2,3,4].map(i=>{const x=75+i*52,r=A1+(B1-A1)*(x-50)/260;return L(x,y-r+3,x,y+r-3,"mu");}).join("")+A(314,y,350,y)+T(362,y+5,"P","b")+T(62,y+5,"d₁","b","start")+T(300,y+5,"d₂","b","end"),
   o:[["Stretch 4PL/πEd₁d₂",n(d,3)+" mm","tn"],["If you used average d (wrong)",n(u,3)+" mm"],["Stress at d₁",n(sa)+" MPa"],["Stress at d₂",n(sb)+" MPa",sb>sa?"cm":""]],
   say:v.a===v.b?"Both ends are equal, so this is a normal bar and both answers match.":`The ${v.a>v.b?"d₂":"d₁"} end is thinner, so stress is highest there. Using the average diameter gives ${n((1-u/d)*100)}% too little stretch.`};}},
3:{t:"Heat or cool a bar",tip:"Heat the free bar: it grows but has no stress. Now hold both ends and heat it again.",
 c:[sl("t","Temperature change",-40,60,5,40," °C"),sg("e","Ends",1,[[0,"Free"],[1,"Both held"],[2,"0.5 mm gap"]])],
 f:v=>{const E=2e5,al=12e-6,l=2000,fr=al*l*v.t,g=v.e===2?.5:0,bl=v.e===0?0:v.e===1?fr:Math.max(0,fr-g),s=-E*bl/l,mv=fr-bl,x0=50,x1=300,xe=x1+mv*26,y=70,k=s<0?"cm":s>0?"tn":"bd";
  const xw=x1+(v.e===2?13:0);
  return {h:140,s:wall(x0,25,90)+(v.e?wall(xw,25,90,1):"")+R(x0,y-16,x1-x0,32,"gh")+R(x0,y-16,xe-x0,32,k==="bd"?"bd":k+"f")+(s?(s<0?A(x0+70,y,x0+14,y,"ln2")+A(xe-70,y,xe-14,y,"ln2"):A(x0+14,y,x0+70,y,"ln2")+A(xe-14,y,xe-70,y,"ln2")):"")+T((x0+x1)/2,y+5,v.t>0?"hotter":v.t<0?"colder":"no change","b")+T(175,132,"L = 2 m, steel"),
   o:[["Wants to change αLΔT",n(fr,2)+" mm"],["Really moves",n(mv,2)+" mm"],["Stress",n(s)+" MPa",k]],
   say:!v.t?"No temperature change, so nothing happens.":s?`The ends stop the bar from ${v.t>0?"growing, so it is squeezed: compression":"shrinking, so it is pulled: tension"}.`:`The bar is free to ${v.t>0?"grow":"shrink"}, so there is no stress at all.`};}},
4:{t:"Shear force and bending moment",tip:"Move the load along the beam. Bending moment is biggest where shear force crosses zero.",
 c:[sg("y","Load",0,[[0,"Point load"],[1,"Spread load"]]),sl("w","Load W",5,40,5,20," kN",v=>!v.y),sl("a","Distance from left",.5,5.5,.5,2," m",v=>!v.y),sl("q","Load w",2,20,2,10," kN/m",v=>v.y)],
 f:v=>{const l=6,X=x=>50+x*50,S=v.y?x=>v.q*(l/2-x):x=>x<v.a?v.w*(l-v.a)/l:-v.w*v.a/l,M=v.y?x=>v.q*x*(l-x)/2:x=>x<v.a?v.w*(l-v.a)*x/l:v.w*v.a*(l-x)/l,ra=S(0),rb=-S(l),mm=v.y?v.q*l*l/8:v.w*v.a*(l-v.a)/l,ks=.75,km=.72,ys=150,ym=215;
  const sf=v.y?`M50 ${ys}L50 ${q(ys-ra*ks)}L350 ${q(ys+rb*ks)}V${ys}z`:`M50 ${ys}V${q(ys-ra*ks)}H${X(v.a)}V${q(ys+rb*ks)}H350V${ys}z`,z=v.y?3:v.a;
  return {h:300,s:(v.y?Array.from({length:11},(_,i)=>A(50+i*30,28,50+i*30,54)).join("")+L(50,28,350,28,"ld st")+T(200,20,"w","b"):A(X(v.a),14,X(v.a),54)+T(X(v.a)+10,24,"W","b","start"))+R(50,55,300,10,"bd",2)+pin(50,65)+roll(350,65)+T(50,98,"R = "+n(ra)+" kN")+T(350,98,"R = "+n(rb)+" kN")
   +P(sf,"tnf")+L(40,ys,360,ys)+T(35,ys+4,"SF","b","end")+P(curve(x=>[X(x),ym+M(x)*km],0,l,60)+"L350 "+ym+"L50 "+ym+"z","okf")+L(40,ym,360,ym)+T(35,ym+4,"BM","b","end")+L(X(z),112,X(z),ym+mm*km,"mu")+T(X(z),ym+mm*km+15,n(mm)+" kN·m","b"),
   o:[["Left reaction",n(ra)+" kN"],["Right reaction",n(rb)+" kN"],["Max shear",n(Math.max(ra,rb))+" kN","tn"],[v.y?"Max moment wL²/8":"Max moment Wab/L",n(mm)+" kN·m","ok"]],
   say:v.y?"Spread load: shear is a sloping line, moment is a curve, and the peak is in the middle.":`Point load: shear jumps at the load, and the moment peaks there. ${v.a===3?"In the middle, both supports share equally.":"The nearer support takes more."}`};}},
5:{t:"Find the balance point of a T shape",tip:"Make the top plate wider: the balance point (centroid) climbs towards it.",
 c:[sl("b","Top plate width",20,200,10,140," mm"),sl("d","Leg depth",40,180,10,120," mm")],
 f:v=>{const t=20,A1=v.b*t,A2=v.d*t,y=(A1*(v.d+t/2)+A2*v.d/2)/(A1+A2),I=v.b*t**3/12+A1*(v.d+t/2-y)**2+t*v.d**3/12+A2*(v.d/2-y)**2,k=.95,x=170,b=210,Y=z=>b-z*k;
  return {h:225,s:R(x-v.b*k/2,Y(v.d+t),v.b*k,t*k,"tnf")+R(x-t*k/2,Y(v.d),t*k,v.d*k,"bd")+L(x-115,Y(y),x+115,Y(y),"cm st")+C(x,Y(y),5,"cm fl")+T(x+120,Y(y)+4,"centroid","b","start")+A(50,b,50,Y(y),"ln2")+T(44,(b+Y(y))/2+4,"ȳ","b","end")+L(42,b,x+115,b,"mu"),
   o:[["Total area",n(A1+A2,0)+" mm²"],["ȳ from the bottom",n(y)+" mm","cm"],["I about the centroid",n(I/1e4,0)+" × 10⁴ mm⁴","tn"]],
   say:y>(v.d+t)/2+.5?"More area is at the top, so the centroid sits above the middle.":"The top plate is no wider than the leg, so this is a plain rectangle and the centroid is in the middle."};}},
6:{t:"Bend a beam",tip:"Make the beam 2 times deeper, then 2 times wider. Depth helps far more.",
 c:[sl("m","Bending moment M",5,40,5,20," kN·m"),sl("b","Width b",100,200,10,100," mm"),sl("d","Depth d",150,300,10,150," mm"),sl("y","Look at layer",-100,100,10,100," %")],
 f:v=>{const I=v.b*v.d**3/12,s=v.m*1e6*(v.d/2)/I,y=v.y/100*v.d/2,sy=s*v.y/100,h=v.d*.48,cy=98,c=cl(s*.35,3,26),w=v.b*.35,k=cl(s*.8,8,62),xx=330,Yl=cy-y*.48;
  const ed=o=>curve(x=>[x,cy+o+c*(1-((x-105)/85)**2)-c/2],20,190,24),rv=o=>curve(x=>[x,cy+o+c*(1-((x-105)/85)**2)-c/2],190,20,24).replace("M","L");
  return {h:198,s:P(ed(-h/2)+rv(0)+"z","cmf")+P(ed(0)+rv(h/2)+"z","tnf")+P(ed(0),"mu")+T(105,cy-h/2-c/2-1,"squeezed")+T(105,cy+h/2+18+c/2,"stretched")
   +R(245-w/2,cy-h/2,w,h,"bd")+L(245-w/2-8,cy,xx+64,cy,"mu")+T(398,cy-5,"NA","b","end")+P(`M${xx} ${cy}V${q(cy-h/2)}H${q(xx-k)}z`,"cmf")+P(`M${xx} ${cy}V${q(cy+h/2)}H${q(xx+k)}z`,"tnf")+L(xx,cy-h/2-6,xx,cy+h/2+6)+L(245-w/2,Yl,xx-k*v.y/100,Yl,"ld st")+C(xx-k*v.y/100,Yl,4.5,"ld fl")+T(245,188,"section")+T(xx,188,"stress"),
   o:[["I = bd³/12",n(I/1e6)+" × 10⁶ mm⁴"],["Z = bd²/6",n(I/(v.d/2)/1e3,0)+" × 10³ mm³"],["Biggest stress M/Z",n(s)+" MPa","cm"],["Stress at your layer My/I",n(Math.abs(sy))+" MPa",sy>0?"cm":sy<0?"tn":""]],
   say:v.y===0?"You are on the neutral axis: no stress here at all.":`${Math.abs(v.y)}% of the way to the ${v.y>0?"top: this layer is squeezed":"bottom: this layer is stretched"}. Stress grows in a straight line from the neutral axis.`};}},
7:{t:"Where shear stress is biggest",tip:"Switch between the shapes. Shear is zero at the top and bottom, the opposite of bending stress.",
 c:[sg("z","Shape",0,[[0,"Rectangle"],[1,"Circle"],[2,"I-section"]]),sl("v","Shear force V",20,200,20,100," kN"),sl("y","Look at layer",-100,100,5,0," %")],
 f:v=>{const V=v.v*1e3,D=v.z===1?200:300,B=150,tf=20,tw=10,ar=v.z===0?B*D:v.z===1?PI*1e4:2*B*tf+(D-2*tf)*tw,av=V/ar,hi=D/2-tf,I=(B*D**3-(B-tw)*(D-2*tf)**3)/12;
  const tau=y=>{const a=Math.abs(y);if(v.z===0)return 1.5*av*(1-(2*y/D)**2);if(v.z===1)return 4/3*av*(1-(y/100)**2);if(a>hi)return V*(D*D/4-a*a)/(2*I);return V*(B*tf*(D/2-tf/2)+tw*(hi*hi-a*a)/2)/(I*tw);};
  const mx=tau(0),y=v.y/100*D/2,t=tau(y),cy=100,s=150/D,k=110/mx,x0=240,x=110,w=B*s/2;
  const sh=v.z===0?R(x-w,cy-75,2*w,150):v.z===1?C(x,cy,75):P(`M${x-w} 25h${2*w}v${tf*s}h${-(w-tw*s/2)}v${q((D-2*tf)*s)}h${w-tw*s/2}v${tf*s}h${-2*w}v${-tf*s}h${w-tw*s/2}v${-q((D-2*tf)*s)}h${-(w-tw*s/2)}z`,"bd");
  return {h:205,s:sh+P(`M${x0} 25`+curve(z=>[x0+tau(-z)*k,cy+z*s],-D/2+.01,D/2-.01,300).replace("M","L")+`L${x0} 175z`,"tnf")+L(x0,18,x0,182)+L(x0+av*k,25,x0+av*k,175,"mu")+T(x0+av*k,196,"average")+L(x-w-12,cy-y*s,x0+t*k,cy-y*s,"ld st")+C(x0+t*k,cy-y*s,4.5,"ld fl"),
   o:[["Average V/A",n(av,2)+" MPa"],["Biggest (at middle)",n(mx,2)+" MPa","tn"],["Biggest ÷ average",n(mx/av,2)+" ×"],["At your layer",n(t,2)+" MPa"]],
   say:["Rectangle: the curve is a parabola and the middle gets 1.5 times the average.","Circle: the middle gets 4/3 (1.33) times the average.","I-section: the thin web carries almost all the shear. See the jump where flange meets web."][v.z]};}},
8:{t:"Turn the cut, walk round Mohr's circle",tip:"Turn the cut until shear becomes zero. You have found a principal plane.",
 c:[sl("x","σx",-100,100,10,80," MPa"),sl("y","σy",-100,100,10,20," MPa"),sl("t","Shear τ",-60,60,10,40," MPa"),sl("a","Turn the cut θ",0,180,1,0,"°")],
 f:v=>{const c=(v.x+v.y)/2,d=(v.x-v.y)/2,r=Math.hypot(d,v.t),th=v.a*PI/180,sn=c+d*Math.cos(2*th)+v.t*Math.sin(2*th),tn=-d*Math.sin(2*th)+v.t*Math.cos(2*th),s2=2*c-sn,cx=290,cy=100,k=Math.min(.75,85/Math.max(r,1),88/Math.max(Math.abs(c)+r,1)),ex=95,ey=100,tp=((Math.atan2(v.t,d)*90/PI)+180)%180;
  const ar=(s,g)=>{const len=Math.abs(s)*.26+4,o=34;if(Math.abs(s)<1)return "";return [0,180].map(z=>`<g transform="rotate(${g+z})">${s>0?A(o,0,o+len,0,"tn"):A(o+len,0,o,0,"cm")}</g>`).join("");};
  const px=cx+sn*k,py=cy+tn*k,sh=Math.abs(tn)<1?"":[0,90,180,270].map(z=>{const g=(z%180?-1:1)*Math.sign(tn);return `<g transform="rotate(${z})">${A(29,g*16,29,-g*16,"ld")}</g>`;}).join("");
  return {h:205,s:`<g transform="translate(${ex} ${ey}) rotate(${-v.a})">${R(-24,-24,48,48)}${ar(sn,0)}${ar(s2,90)}${sh}</g>`+L(195,cy,388,cy,"mu")+L(cx,8,cx,192,"mu")+C(cx+c*k,cy,Math.max(r*k,1),"ring")+L(cx+(2*c-sn)*k,cy-tn*k,px,py)+C(px,py,5.5,"ld fl")+C(cx+(c+r)*k,cy,4,"tn fl")+C(cx+(c-r)*k,cy,4,"cm fl")+T(388,cy-7,"σ","b","end")+T(cx+6,201,"τ (down +)","","start"),
   o:[["On this cut: σ",n(sn)+" MPa",sn<0?"cm":"tn"],["On this cut: τ",n(tn)+" MPa"],["Principal σ₁ / σ₂",n(c+r)+" / "+n(c-r)+" MPa","tn"],["Max shear (radius)",n(r)+" MPa"]],
   say:r<.5?"The circle is just a dot: stress is the same on every cut.":Math.abs(tn)<r*.02?"Shear is zero here, so this cut is a principal plane.":`Turning the cut by θ moves the point by 2θ on the circle. σ₁ is on the cut at ${n(tp,0)}°.`};}},
9:{t:"Three gauges, full strain",tip:"Move one gauge at a time. The middle gauge (45°) only changes the shear strain.",
 c:[sl("a","Gauge at 0°",-400,800,50,500," ×10⁻⁶"),sl("b","Gauge at 45°",-400,800,50,300," ×10⁻⁶"),sl("c","Gauge at 90°",-400,800,50,-100," ×10⁻⁶")],
 f:v=>{const g=2*v.b-v.a-v.c,m=(v.a+v.c)/2,r=Math.hypot((v.a-v.c)/2,g/2),th=Math.atan2(g,v.a-v.c)/2,k=8e-5,ox=70,oy=150,G=(an,e,t)=>{const a=an*PI/180,l=90+e*.03,x=ox+Math.cos(a)*l,y=oy-Math.sin(a)*l;return `<path class="${e<0?"cm":"tn"} st wide" d="M${ox+Math.cos(a)*22} ${oy-Math.sin(a)*22}L${q(x)} ${q(y)}"/>`+T(x+(an===90?0:16),y+(an===90?-8:5),t,"b");};
  const M=(x,y)=>{const ex=v.a*k*4,ey=v.c*k*4,s=g*k*2;return [300+x*(1+ex)+y*s,95-(y*(1+ey)+x*s)];},sq=pts([M(-45,-45),M(45,-45),M(45,45),M(-45,45)])+"z",a1=Math.cos(th)*68,b1=Math.sin(th)*68;
  return {h:190,s:C(ox,oy,4,"gr")+G(0,v.a,"0°")+G(45,v.b,"45°")+G(90,v.c,"90°")+R(255,50,90,90,"gh")+P(sq,"bd")+L(300-a1,95+b1,300+a1,95-b1,"tn st")+T(300,182,"shape change (bigger than real)"),
   o:[["Shear strain 2ε₄₅−ε₀−ε₉₀",n(g,0)+" ×10⁻⁶"],["Biggest strain ε₁",n(m+r,0)+" ×10⁻⁶","tn"],["Smallest strain ε₂",n(m-r,0)+" ×10⁻⁶","cm"],["Direction of ε₁",n(th*180/PI,0)+"° from gauge 0°"]],
   say:g?"Three readings are enough to find the biggest stretch and its direction (blue line).":"The 45° reading is exactly the average of the other two, so there is no shear strain."};}},
10:{t:"Will it fail?",tip:"Make one stress positive and the other negative. Tresca fails first, and Rankine notices last.",
 c:[sl("a","σ₁",-300,300,10,180," MPa"),sl("b","σ₂",-300,300,10,-100," MPa")],
 f:v=>{const y=250,vm=Math.sqrt(v.a**2-v.a*v.b+v.b**2),tr=Math.max(Math.abs(v.a-v.b),Math.abs(v.a),Math.abs(v.b)),rk=Math.max(Math.abs(v.a),Math.abs(v.b)),k=.3,cx=200,cy=108,X=s=>cx+s*k,Y=s=>cy-s*k,ell=curve(t=>{const u=y*Math.SQRT2*Math.cos(t),w=y*Math.sqrt(2/3)*Math.sin(t);return [X((u-w)/Math.SQRT2),Y((u+w)/Math.SQRT2)];},0,2*PI,72)+"z",F=x=>x>y+.01?["Fails","cm"]:["Safe","ok"],row=(l,x)=>[l,F(x)[0]+" · "+n(x,0),F(x)[1]];
  return {h:220,s:P(ell,"tnf")+P(pts([[y,0],[y,y],[0,y],[-y,0],[-y,-y],[0,-y]].map(p=>[X(p[0]),Y(p[1])]))+"z","okl")+R(X(-y),Y(y),2*y*k,2*y*k,"cml")+L(X(-330),cy,X(330),cy,"mu")+L(cx,Y(330),cx,Y(-330),"mu")+T(X(330)+4,cy+4,"σ₁","b","start")+T(cx+8,Y(330)+10,"σ₂","b","start")+L(cx,cy,X(v.a),Y(v.b),"ld st")+C(X(v.a),Y(v.b),6,"ld fl")+T(20,24,"□ Rankine","cmt","start")+T(20,42,"⬡ Tresca","okt","start")+T(20,60,"⬭ Von Mises","tnt","start"),
   o:[row("Rankine (max stress)",rk),row("Tresca (max shear)",tr),row("Von Mises (energy)",vm),["Yield stress fy","250 MPa"]],
   say:rk>y?"Outside every shape: all three theories say it fails.":tr<=y?"Inside every shape: all three theories say it is safe.":vm>y?"Tresca and Von Mises say it fails, but Rankine still says safe. Do not trust Rankine for steel here.":"Only Tresca says it fails. It is the most careful one for steel."};}},
11:{t:"Twist a shaft",tip:"Make the shaft hollow. You lose a lot of weight but only a little strength.",
 c:[sl("t","Torque T",.5,3,.25,1.5," kN·m"),sl("d","Outside diameter",50,100,5,60," mm"),sl("k","Hollow: inside ÷ outside",0,.7,.1,0)],
 f:v=>{const J=PI*v.d**4*(1-v.k**4)/32,s=v.t*1e6*v.d/2/J,an=v.t*1e6*1000/(8e4*J),r=v.d*.62,y=95,cx=315,tw=cl(an*14,0,1.35),line=p=>curve(x=>[40+x*170,y-r*Math.sin(p+tw*x)],0,1,20),R2=r;
  const arr=[0,90,180,270].map(g=>`<g transform="rotate(${g} ${cx} ${y})">`+[1,.7,.4].filter(z=>z>v.k+.02).map(z=>A(cx+R2*z*.96,y+s*z*.11,cx+R2*z*.96,y-s*z*.11-5,"cm")).join("")+"</g>").join("");
  return {h:195,s:wall(40,y-72,144)+P(`M40 ${y-r}H210A14 ${q(r)} 0 0 1 210 ${y+r}H40z`,"bd")+P(line(-.6),"tn st")+P(line(0),"tn st")+P(line(-1.2),"mu")+(r?P(`M232 ${y+34}A12 34 0 0 0 232 ${y-34}`,"ld st")+P(`M232 ${y-34}l1 11l-9 -5z`,"ld fl"):"")+T(238,y-38,"T","b","start")+C(cx,y,R2,"bd")+(v.k?C(cx,y,R2*v.k,"hole"):"")+arr+C(cx,y,2,"gr"),
   o:[["Stress at the skin 16T/πd³",n(s)+" MPa","cm"],["Twist in 1 m",n(an*180/PI,2)+"°"],["Weight left",n((1-v.k**2)*100,0)+"%"],["Strength left",n((1-v.k**4)*100,0)+"%","ok"]],
   say:v.k?`The middle does little work: ${n(v.k**2*100,0)}% less weight, but only ${n(v.k**4*100,0)}% less strength.`:"Shear stress is zero at the centre and biggest at the skin. The blue lines show the twist."};}},
12:{t:"Move the load off centre",tip:"Keep e inside the middle third (50 mm here). No part of the base is pulled.",
 c:[sl("p","Load P",100,600,50,400," kN"),sl("e","Off centre by e",-140,140,5,20," mm")],
 f:v=>{const b=300,A0=b*b,av=v.p*1e3/A0,s=x=>av*(1+12*v.e*x/(b*b)),l=s(-150),r=s(150),k=5,x0=200,X=x=>x0+x*.62,y=128,z=Math.abs(v.e)>50?-(b*b)/(12*v.e):null;
  const H=x=>y+s(x)*k*.8;let d;if(z==null)d=P(`M${X(-150)} ${y}V${q(H(-150))}L${X(150)} ${q(H(150))}V${y}z`,"cmf");else{const c=v.e>0?150:-150;d=P(`M${q(X(z))} ${y}L${X(c)} ${q(H(c))}V${y}z`,"cmf")+P(`M${q(X(z))} ${y}L${X(-c)} ${q(H(-c))}V${y}z`,"tnf");}
  return {h:215,s:R(X(-150),62,186,66)+R(X(-50),62,62,66,"okf")+T(x0,102,"middle third","b")+A(X(v.e),8,X(v.e),60)+T(X(v.e)+9,24,"P","b","start")+d+L(X(-150)-12,y,X(150)+12,y)+T(X(-150)-10,y+24,n(l),"b","end")+T(X(150)+10,y+24,n(r),"b","start"),
   o:[["Direct stress P/A",n(av,2)+" MPa"],["Bending part 6Pe/b³",n(av*6*Math.abs(v.e)/b,2)+" MPa"],["Left edge",n(Math.abs(l),2)+" MPa "+(l>=-.001?"push":"pull"),l<-.001?"tn":"cm"],["Right edge",n(Math.abs(r),2)+" MPa "+(r>=-.001?"push":"pull"),r<-.001?"tn":"cm"]],
   say:!v.e?"Load at the centre: every part is squeezed equally.":Math.abs(v.e)<50?"Load inside the middle third: the whole base stays squeezed.":Math.abs(v.e)===50?"Load exactly at the edge of the middle third (b/6): the far edge has zero stress.":"Load outside the middle third: the far edge is pulled (blue). Bad for concrete and masonry."};}},
13:{t:"Buckle a column",tip:"Same column, different ends. Hold both ends firmly and it carries 4 times the pinned load.",
 c:[sg("e","Ends",1,[[1,"Both pinned"],[.5,"Both fixed"],[.7,"Fixed + pinned"],[2,"Fixed + free"]]),sl("l","Length L",2,6,.5,3," m")],
 f:v=>{const Le=v.e*v.l,I=50**4/12,P1=PI*PI*2e5*I/(Le*1e3)**2/1e3,cr=625,lam=Le*1e3/(50/Math.sqrt(12)),H=70+v.l*14,y1=190,y0=y1-H,x=200,am=24,kk=4.4934,sh={1:z=>Math.sin(PI*z),.5:z=>(1-Math.cos(2*PI*z))/2,.7:z=>(kk*(1-Math.cos(kk*z))+Math.sin(kk*z)-kk*z)/6.3,2:z=>1-Math.cos(PI*z/2)}[v.e],top=x+am*sh(1),fx=y=>L(x-26,y,x+26,y)+R(x-26,y===y1?y:y-7,52,7,"gr");
  const gz=(a,b)=>{const u=x+78;return L(u-6,y1-a*H,u+6,y1-a*H)+L(u-6,y1-b*H,u+6,y1-b*H)+L(u,y1-a*H,u,y1-b*H);},eff={1:[0,1],.5:[.25,.75],.7:[.3,1],2:[0,1]}[v.e];
  return {h:212,s:L(x,y0,x,y1,"mu")+P(curve(z=>[x+am*sh(z),y1-z*H],0,1,40),"tn st wide")+(v.e===1?C(x,y1+5,5,"gr"):fx(y1))+(v.e===.5?fx(y0):v.e===2?"":C(x,y0-5,5,"gr"))+A(top,y0-40,top,y0-(v.e===2?2:12))+T(top+10,y0-26,"P","b","start")+gz(...eff)+T(x+90,y1-(eff[0]+eff[1])/2*H+4,v.e===2?"half of Le":"Le","b","start"),
   o:[["Effective length Le",n(Le,2)+" m"],["Slenderness Le/r",n(lam,0)],["Euler load π²EI/Le²",n(P1,0)+" kN","tn"],["Crushing load fy·A",cr+" kN"]],
   say:P1>cr?"Too short for Euler: this column would crush before it buckles.":v.e===1?"Pinned ends: Le = L. Double the length and the load falls to one quarter.":v.e===.5?"Both ends held: Le = L/2, so 4 times the pinned load.":v.e===2?"One end free, like a flag pole: Le = 2L, so only one quarter of the pinned load.":"One end held: Le = 0.7L, so about 2 times the pinned load."};}},
14:{t:"How much does the beam drop?",tip:"Double the depth from 100 to 200 mm. The drop becomes 8 times smaller.",
 c:[sg("z","Beam",0,[[0,"Two supports"],[1,"Cantilever"]]),sl("p","Load P",1,5,.5,3," kN"),sl("a","Load position",.5,4,.25,2," m"),sl("d","Depth d",100,200,10,120," mm")],
 f:v=>{const l=4000,a=v.z?v.a*1e3:Math.min(v.a*1e3,3500),b=l-a,p=v.p*1e3,EI=2e5*50*v.d**3/12,f=v.z?x=>x<a?p*x*x*(3*a-x)/(6*EI):p*a*a*(3*x-a)/(6*EI):x=>x<a?p*b*x*(l*l-b*b-x*x)/(6*EI*l):p*a*(l-x)*(l*l-a*a-(l-x)**2)/(6*EI*l);
  let mx=0,at=0;for(let i=0;i<=400;i++){const d=f(l*i/400);if(d>mx+1e-9){mx=d;at=i/100;}}const k=v.z?.62:9,y=70,X=x=>50+x*.075,h=v.d*.07,ed=curve(x=>[X(x),y+f(x)*k-h],0,l,40),lo=curve(x=>[X(x),y+f(x)*k+h],l,0,40).replace("M","L"),yl=y+f(a)*k-h;
  return {h:180,s:L(50,y,350,y,"mu")+(v.z?wall(50,y-38,76):pin(50,y+h)+roll(350,y+h))+P(ed+lo+"z","tnf")+A(X(a),yl-40,X(a),yl-1)+T(X(a)+(a>3800?-10:10),yl-28,"P","b",a>3800?"end":"start")+L(X(at*1e3),y,X(at*1e3),y+mx*k,"cm st")+T(cl(X(at*1e3),70,330),y+mx*k+h+18,n(mx,1)+" mm","b"),
   o:[["Biggest drop",n(mx,2)+" mm","cm"],["Where",n(at,2)+" m from left"],["Drop under the load",n(f(a),2)+" mm"],["I = bd³/12 (b = 50)",n(50*v.d**3/12/1e6,2)+" × 10⁶ mm⁴"]],
   say:v.z?"Cantilever: the free end always drops the most. With the same load at the tip, it drops 16 times more than a beam with two supports.":(v.a>3.5?"The load stops at 3.5 m so it stays off the support. ":"")+(a===2000?"Load at the middle: drop is PL³/48EI, and the slope there is zero.":"The biggest drop is close to the middle, even when the load is not.")};}},
15:{t:"Area gives slope, area × arm gives drop",tip:"Switch the beam. The rule stays the same, only the shape of the M/EI diagram changes.",
 c:[sg("z","Beam",0,[[0,"Cantilever, tip load"],[1,"Cantilever, spread load"],[2,"Two supports, middle load"]]),sl("p","Load P (or w per m)",1,10,1,5," kN")],
 f:v=>{const l=3,EI=2000,ss=v.z===2,M=v.z===0?v.p*l:v.z===1?v.p*l*l/2:v.p*l/4,ar=(v.z===0?M*l/2:v.z===1?M*l/3:M*l/4)/EI,arm=v.z===0?2*l/3:v.z===1?3*l/4:l/3,X=x=>60+x*93,y=52,yd=135,k=cl(M/EI*3e3,12,60),x1=X(l);
  const sag=12+v.p*1.4,bm=ss?curve(x=>{const t=x<1.5?x:3-x;return [X(x),y+sag*(3*t/1.5-(t/1.5)**3)/2];},0,3):v.z===1?curve(x=>{const u=x/3;return [X(x),y+sag*(u**4-4*u**3+6*u*u)/3];},0,3):curve(x=>{const u=x/3;return [X(x),y+sag*(3*u*u-u**3)/2];},0,3);
  const dg=v.z===0?P(`M60 ${yd}V${q(yd+k)}L${x1} ${yd}z`,"tnf"):v.z===1?P(`M60 ${yd}`+curve(x=>[X(x),yd+k*(1-x/3)**2],0,3).replace("M","L")+"z","tnf"):P(`M60 ${yd}L${X(1.5)} ${q(yd+k)}V${yd}z`,"tnf")+P(`M${X(1.5)} ${yd}V${q(yd+k)}L${x1} ${yd}z`,"gh"),cx=ss?X(1):X(l-arm),ref=ss?60:x1,cy=yd+k*(v.z===1?.17:.33);
  return {h:230,s:L(60,y,x1,y,"mu")+(ss?pin(60,y)+roll(x1,y):wall(60,y-28,56))+P(bm,"tn st wide")+(v.z===1?[0,1,2,3,4,5,6].map(i=>A(62+i*46,14,62+i*46,40)).join(""):A(ss?X(1.5):x1,10,ss?X(1.5):x1,y+(ss?sag:sag)-3))+dg+L(50,yd,x1+10,yd)+T(x1,yd-8,"M/EI","b","end")+C(cx,cy,5,"ld fl")+L(cx,cy,cx,218,"mu")+L(ref,yd,ref,218,"mu")+A(cx,212,ref,212,"ld")+T((cx+ref)/2,206,"arm","b"),
   o:[["Shaded area = slope",n(ar*1e3,2)+" × 10⁻³ rad","tn"],["Arm to its centroid",n(arm,2)+" m"],["Area × arm = drop",n(ar*arm*1e3,2)+" mm","cm"],["Formula",v.z===0?"PL³/3EI":v.z===1?"wL⁴/8EI":"PL³/48EI"]],
   say:ss?"By symmetry the slope is zero at the middle, so use half the diagram and measure the arm from the support.":"The fixed end has zero slope, so the whole area is the slope at the tip. Measure the arm from the tip."};}},
16:{t:"Join two springs",tip:"Join them end to end: the pair is softer than either one. Side by side: stiffer.",
 c:[sg("z","Join",0,[[0,"End to end (series)"],[1,"Side by side (parallel)"]]),sl("a","Spring 1 k₁",5,30,1,10," N/mm"),sl("b","Spring 2 k₂",5,30,1,20," N/mm"),sl("w","Load W",0,200,20,100," N")],
 f:v=>{const k=v.z?v.a+v.b:v.a*v.b/(v.a+v.b),d=v.w/k,d1=v.z?d:v.w/v.a,d2=v.z?d:v.w/v.b,co=(x,y,h,c,w)=>{let s=`M${x} ${y}v6`;const N=8,z=(h-12)/N;for(let i=0;i<N;i++)s+=`l${i?(i%2?-22:22):11} ${q(i?z:z/2)}`;s+=`L${x} ${q(y+h-6)}v6`;return `<path class="${c} st" style="stroke-width:${1.6+w*.09}" d="${s}"/>`;};
  const x=200,top=18;let s,y;if(v.z){const h=60+d*3;y=top+h;s=co(x-40,top,h,"tn",v.a)+co(x+40,top,h,"cm",v.b)+R(x-54,y,108,7,"gr",2)+T(x-62,top+h/2,"k₁","b","end")+T(x+62,top+h/2,"k₂","b","start");}else{const h1=40+d1*1.1,h2=40+d2*1.1;y=top+h1+h2;s=co(x,top,h1,"tn",v.a)+co(x,top+h1,h2,"cm",v.b)+T(x+26,top+h1/2+4,"k₁","b","start")+T(x+26,top+h1+h2/2+4,"k₂","b","start");}
  return {h:210,s:L(x-70,top,x+70,top)+s+R(x-24,y+(v.z?7:0),48,24,"ldf",3)+T(x,y+(v.z?24:17),"W","b"),
   o:[["Stiffness of the pair",n(k,2)+" N/mm","ok"],["Load moves down",n(d,2)+" mm"],["Force in spring 1",n(v.z?v.a*d:v.w)+" N","tn"],["Force in spring 2",n(v.z?v.b*d:v.w)+" N","cm"]],
   say:v.z?"Side by side: both stretch the same. Add the k values. The stiffer spring carries more.":"End to end: both carry the full load and the stretches add. 1/k = 1/k₁ + 1/k₂."};}},
17:{t:"Pressure inside a cylinder",tip:"Look at the two stresses. Hoop stress is always 2 times the long one, so a pipe splits along its length.",
 c:[sl("p","Pressure p",.5,3,.25,1.5," MPa"),sl("d","Diameter d",400,1500,50,1000," mm"),sl("t","Wall thickness t",8,40,1,12," mm")],
 f:v=>{const h=v.p*v.d/(2*v.t),r=v.d*.045,w=2+v.t*.28,cx=100,y=98,g=[0,45,90,135,180,225,270,315].map(z=>`<g transform="rotate(${z} ${cx} ${y})">${A(cx+r*.35,y,cx+r*.35+6+v.p*4+r*.15,y)}</g>`).join(""),k=.16,ly=r*.9,ex=310;
  return {h:196,s:`<circle class="tn st" style="stroke-width:${q(w)}" cx="${cx}" cy="${y}" r="${q(r+w/2)}"/>`+g+T(cx,188,"end view")
   +P(`M220 ${y-ly}H375A10 ${q(ly)} 0 0 1 375 ${y+ly}H220A10 ${q(ly)} 0 0 1 220 ${y-ly}z`,"bd")+`<ellipse class="ln" cx="220" cy="${y}" rx="10" ry="${q(ly)}"/>`+L(ex-60,y-ly,ex+50,y-ly,"cm st")+A(ex,y,ex,y-8-cl(h*k,4,45),"tn")+A(ex,y,ex,y+8+cl(h*k,4,45),"tn")+A(ex,y,ex+8+cl(h*k/2,2,22),y,"ok")+A(ex,y,ex-8-cl(h*k/2,2,22),y,"ok")+T(ex,188,"stress in the wall"),
   o:[["Hoop stress pd/2t",n(h)+" MPa","tn"],["Long stress pd/4t",n(h/2)+" MPa","ok"],["d ÷ t",n(v.d/v.t,0)]],
   say:v.d/v.t<20?"d/t is under 20, so the wall is too thick for these formulas. Use Lamé's equations.":"d/t is 20 or more, so it counts as a thin cylinder. The hoop (round) direction is the weak one."};}},
18:{t:"When does the block slide?",tip:"Raise the slope slowly. The block starts to slide when tan θ becomes more than μ.",
 c:[sl("a","Slope θ",0,50,1,20,"°"),sl("m","Friction μ",.1,.9,.05,.5),sl("w","Weight W",50,200,10,100," N")],
 f:v=>{const t=v.a*PI/180,N=v.w*Math.cos(t),pl=v.w*Math.sin(t),mx=v.m*N,sl2=pl>mx+1e-9,F=Math.min(pl,mx),x0=50,y0=190,l=270,k=.34,m=l*.55;
  return {h:215,s:P(`M${x0} ${y0}H${q(x0+l*Math.cos(t))}V${q(y0-l*Math.sin(t))}z`,"bd")+L(x0-15,y0,370,y0)+T(x0+48,y0-5,v.a>9?v.a+"°":"","b","start")+`<g transform="translate(${x0} ${y0}) rotate(${-v.a})">${R(m-26,-38,52,38,sl2?"cmf":"okf",3)}${A(m,-19,m,-19-N*k,"ok")}${pl>1?A(m-26,-12,m-26-pl*k,-12,"cm"):""}${F>1?A(m+26,-3,m+26+F*k,-3,"tn"):""}</g>`+A(x0+m*Math.cos(t)-19*Math.sin(t),y0-m*Math.sin(t)-19*Math.cos(t),x0+m*Math.cos(t)-19*Math.sin(t),y0-m*Math.sin(t)-19*Math.cos(t)+v.w*k)+T(20,22,"green N · amber W","","start")+T(20,39,"red: pulls down · blue: friction","","start"),
   o:[["Pulls it down W sin θ",n(pl)+" N","cm"],["Most friction μW cos θ",n(mx)+" N","tn"],["Slides at θ =",n(Math.atan(v.m)*180/PI)+"°"],["Block",sl2?"Slides":"Stays",sl2?"cm":"ok"]],
   say:sl2?"The pull is more than friction can hold, so it slides.":"Friction matches the pull exactly, so the block stays. Weight does not change the sliding angle."};}},
19:{t:"Push a channel without twisting it",tip:"Move the load until the channel stops twisting. That point is the shear centre, outside the shape.",
 c:[sl("x","Load position from web",-60,80,2,40," mm"),sl("b","Flange width b",50,120,10,90," mm"),sl("h","Height h",120,220,10,160," mm")],
 f:v=>{const e=3*v.b*v.b/(6*v.b+v.h),off=v.x+e,ro=cl(off*.16,-16,16),still=Math.abs(off)<=1.01,cx=190,cy=112,k=.72,H=v.h*k/2,B=v.b*k,sx=cx-e*k,w=5;
  return {h:215,s:`<g transform="rotate(${still?0:q(ro)} ${q(sx)} ${cy})">${P(`M${q(cx+B)} ${q(cy-H-w)}H${cx-w}V${q(cy+H+w)}H${q(cx+B)}v${-2*w}H${cx+w}V${q(cy-H+w)}H${q(cx+B)}z`,still?"okf":"cmf")}</g>`+P(`M${q(cx+B)} ${q(cy-H-w)}H${cx-w}V${q(cy+H+w)}H${q(cx+B)}v${-2*w}H${cx+w}V${q(cy-H+w)}H${q(cx+B)}z`,"mu")+L(cx,cy,sx,cy,"mu")+C(sx,cy,5,"tn fl")+T(sx-10,cy+5,"shear centre","tnt","end")+A(cx+v.x*k,2,cx+v.x*k,cy-H-12)+T(cx+v.x*k+9,15,"V","b","start"),
   o:[["Shear centre e = 3b²/(6b+h)",n(e)+" mm left of web","tn"],["Load is",still?"on the shear centre":n(Math.abs(off))+" mm "+(off>0?"right":"left")+" of it"],["Twist",still?"None":off>0?"Clockwise":"Anticlockwise",still?"ok":"cm"]],
   say:still?"The load passes through the shear centre: it bends but does not twist.":"The load misses the shear centre, so the channel bends and also twists."};}}
};
// A small graph: x and y ranges, curves [[f,class]], a marked point [x,y], axis names. Used by the other subject files.
const G=({x,y,f=[],pt,xl="",yl="",b=[58,18,310,135],m=60})=>{const X=v=>b[0]+(cl(v,x[0],x[1])-x[0])/(x[1]-x[0])*b[2],Y=v=>b[1]+b[3]-(cl(v,y[0],y[1])-y[0])/(y[1]-y[0])*b[3];
 return L(b[0],b[1],b[0],b[1]+b[3])+L(b[0],b[1]+b[3],b[0]+b[2],b[1]+b[3])+f.map(c=>P(curve(t=>[X(t),Y(c[0](t))],c[2]?c[2][0]:x[0],c[2]?c[2][1]:x[1],m),c[1]+" st")).join("")+(pt?L(X(pt[0]),b[1]+b[3],X(pt[0]),Y(pt[1]),"mu")+L(b[0],Y(pt[1]),X(pt[0]),Y(pt[1]),"mu")+C(X(pt[0]),Y(pt[1]),5.5,"ld fl"):"")+T(b[0]+b[2],b[1]+b[3]+17,xl,"","end")+T(b[0]-4,b[1]-6,yl,"","start");};
const addPics=(m,set,why)=>{for(const k in set)set[k].w=why[k];window.PICS[m]=set;};
window.PICS={};addPics("sm",sm,WHY);
window.PICKIT={n,L,P,R,C,T,A,G,pts,curve,wall,pin,roll,sg,sl,cl,q,addPics};
// Puts the pictures of one chapter into el: tabs when there are several, the drawing, its controls and the numbers. Only the drawing and numbers are redrawn, so a slider keeps its drag.
window.mountPics=(el,m,ks)=>{const S=window.PICS[m]||{},K=ks.filter(k=>S[k]);el.innerHTML="";el.hidden=!K.length;if(!K.length)return;let cur=K[0];const vals={};
 const draw=()=>{const p=S[cur],v=vals[cur]||(vals[cur]=Object.fromEntries(p.c.map(c=>[c.k,c.d])));
  el.innerHTML=`<div class="pich"><b>👆 Try it: ${p.t}</b><button class="lnk" data-picr type="button">Reset</button></div>${K.length>1?`<div class="picseg pict">${K.map(k=>`<button type="button" data-pick="${k}" aria-pressed="${k===cur}">${S[k].t}</button>`).join("")}</div>`:""}<div class="picb"><div class="picd"><div data-pics></div><p class="picsay" aria-live="polite"></p></div><div class="picc">${p.c.map(c=>c.o?`<div class="picf" data-row="${c.k}"><span>${c.l}</span><div class="picseg" role="group" aria-label="${c.l}">${c.o.map(o=>`<button type="button" data-k="${c.k}" data-v="${o[0]}">${o[1]}</button>`).join("")}</div></div>`:`<label class="picf" data-row="${c.k}"><span>${c.l}<b data-out="${c.k}"></b></span><input type="range" data-k="${c.k}" min="${c.r[0]}" max="${c.r[1]}" step="${c.r[2]}" value="${v[c.k]}"></label>`).join("")}<dl class="pico"></dl></div></div><p class="pictip"><b>Try this:</b> ${p.tip}</p>${p.w?`<dl class="picw">${[["hi","▲ When high"],["lo","▼ When low"],["gd","✓ What is good"],["rl","🏠 Real life"]].map(([c,l],i)=>`<div class="${c}"><dt>${l}</dt><dd>${p.w[i]}</dd></div>`).join("")}</dl>`:""}`;upd();};
 const upd=()=>{const p=S[cur],v=vals[cur],r=p.f(v);el.querySelector("[data-pics]").innerHTML=`<svg class="pic" viewBox="0 0 400 ${r.h}" role="img" aria-label="${p.t}">${r.s}</svg>`;
  el.querySelector(".picsay").textContent=r.say;el.querySelector(".pico").innerHTML=r.o.map(o=>`<div><dt>${o[0]}</dt><dd class="${o[2]?o[2]+"t":""}">${o[1]}</dd></div>`).join("");
  p.c.forEach(c=>{el.querySelector(`[data-row="${c.k}"]`).hidden=!!c.show&&!c.show(v);if(c.r){const t=n(v[c.k],2)+c.u;el.querySelector(`[data-out="${c.k}"]`).textContent=t;el.querySelector(`input[data-k="${c.k}"]`).setAttribute("aria-valuetext",t);}else el.querySelectorAll(`button[data-k="${c.k}"]`).forEach(b=>b.setAttribute("aria-pressed",+b.dataset.v===v[c.k]));});};
 el.oninput=e=>{const k=e.target.dataset.k;if(k){vals[cur][k]=+e.target.value;upd();}};
 el.onclick=e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.pick){cur=+b.dataset.pick;draw();el.querySelector(`[data-pick="${cur}"]`).focus({preventScroll:true});}else if("picr" in b.dataset){delete vals[cur];draw();el.querySelector("[data-picr]").focus({preventScroll:true});}else if(b.dataset.k){vals[cur][b.dataset.k]=+b.dataset.v;upd();}};
 draw();};
})();
