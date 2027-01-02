// Interactive pictures: Structural Analysis. Format and helpers are explained in pics.js.
(()=>{const {n,L,P,R,C,T,A,pts,curve,wall,pin,roll,sg,sl,cl,q,addPics}=window.PICKIT;
const udl=(x0,x1,y,h=22,m=9)=>L(x0,y-h,x1,y-h,"ld st")+Array.from({length:m},(_,i)=>A(x0+(x1-x0)*i/(m-1),y-h,x0+(x1-x0)*i/(m-1),y)).join("");
const sa={
0:{t:"Count the extra supports",tip:"Pick the fixed beam, then add a hinge in it. One hinge removes one extra unknown.",
 c:[sg("z","Structure",2,[[0,"Simple beam"],[1,"Propped cantilever"],[2,"Fixed beam"],[3,"Frame, hinged feet"],[4,"Frame, fixed feet"]]),sg("h","Hinge inside the beam",0,[[0,"No hinge"],[1,"Add one hinge"]])],
 f:v=>{const r=[3,4,6,4,6][v.z],ds=r-3-v.h,dk=[2,1,0,5,3][v.z],fr=v.z>2,y=fr?40:90,foot=(x,f)=>f?R(x-18,165,36,7,"gr"):pin(x,165);
  const s=fr?P("M90 165V40H310V165","ln st wide")+foot(90,v.z===4)+foot(310,v.z===4):L(70,y,330,y,"ln st wide")+(v.z?wall(70,y-32,64):pin(70,y+3))+(v.z===2?wall(330,y-32,64,1):roll(330,y+3));
  return {h:190,s:s+(v.h?C(200,y,7,"hole"):"")+T(200,y-16,v.h?"hinge":"","b")+T(fr?90:70,fr?188:140,["2","3","3","2","3"][v.z])+T(fr?310:330,fr?188:140,["1","1","3","2","3"][v.z])+T(200,fr?188:140,"reactions at each support"),
   o:[["Reactions r",""+r],["Equations we have",v.h?"3 + 1 (hinge)":"3"],["Static indeterminacy Ds",ds<0?"−1":""+ds,ds<0?"cm":ds?"tn":"ok"],["Free joint movements Dk",v.h?"–":""+dk+" (no stretch)"]],
   say:ds<0?"Too few supports: it folds like a chain. This is a mechanism, not a structure.":ds===0?"Just enough supports. Plain equilibrium solves it: statically determinate.":`${ds} unknown${ds>1?"s":""} more than the equations, so you need ${ds} extra condition${ds>1?"s":""} from deflection.`};}},
1:{t:"Push and pull in a truss",tip:"Make the truss flatter and watch every force grow.",
 c:[sl("p","Load P",10,100,10,60," kN"),sl("h","Height",1,4,.25,2.5," m")],
 f:v=>{const a=Math.atan(v.h/3),c=v.p/(2*Math.sin(a)),t=v.p/(2*Math.tan(a)),y=168,top=y-v.h*32,w=x=>`style="stroke-width:${q(2+x*.045)}"`;
  return {h:212,s:`<path class="cm st" ${w(c)} d="M80 ${y}L200 ${top}L320 ${y}"/><path class="tn st" ${w(t)} d="M80 ${y}H320"/>`+L(200,top,200,y,"mu")+pin(80,y)+roll(320,y)+[[80,y],[320,y],[200,top],[200,y]].map(p=>C(p[0],p[1],4,"hole")).join("")+A(200,top-34,200,top-5)+T(210,top-20,"P","b","start")+T(122,(y+top)/2-8,n(c)+" C","b","end")+T(150,y+18,n(t)+" T","b")+T(206,(y+top)/2+12,"0","b","start"),
   o:[["Slope of the top members",n(a*180/Math.PI,0)+"°"],["Top members P/2sinθ",n(c)+" kN push","cm"],["Bottom member P/2tanθ",n(t)+" kN pull","tn"],["Middle member","0 kN"]],
   say:"Top members are squeezed (red) and the bottom is pulled (blue). The middle one carries nothing until a load hangs from its lower end."};}},
2:{t:"Move a load, read the influence line",tip:"Choose shear at the section and roll the load across it. The value jumps.",
 c:[sg("z","Look at",2,[[0,"Left reaction"],[1,"Shear at C"],[2,"Moment at C"]]),sl("x","Load position",0,10,.25,4," m"),sl("a","Section C",1,9,.5,4," m")],
 f:v=>{const l=10,W=20,X=x=>50+x*30,a=v.a,il=x=>v.z===0?1-x/l:v.z===1?(x<a?-x/l:1-x/l):x<a?x*(l-a)/l:a*(l-x)/l,o=il(v.x),k=v.z===2?22:45,y=145,u=v.z===2?"kN·m":"kN";
  const line=v.z===0?pts([[50,y],[50,y-k],[350,y]]):v.z===1?pts([[50,y],[X(a),y+a/l*k],[X(a),y-(1-a/l)*k],[350,y]]):pts([[50,y],[X(a),y-a*(l-a)/l*k],[350,y]]);
  return {h:200,s:L(50,52,350,52,"ln st wide")+pin(50,55)+roll(350,55)+(v.z?L(X(a),42,X(a),62,"cm st")+T(X(a),78,"C","b"):"")+A(X(v.x),8,X(v.x),48)+T(X(v.x)+(v.x>9?-10:10),22,"20 kN","b",v.x>9?"end":"start")+P(line+"z","tnf")+L(40,y,360,y)+L(X(v.x),60,X(v.x),y-o*k,"mu")+C(X(v.x),y-o*k,5.5,"ld fl"),
   o:[["Height of the line here",n(o,3)+(v.z===2?" m":"")],["Value now = load × height",n(W*o,2)+" "+u,"tn"],["Biggest possible",n(W*(v.z===0?1:v.z===1?Math.max(a,l-a)/l:a*(l-a)/l),2)+" "+u]],
   say:["The left support takes all the load when the load stands on it, and nothing when it is at the other end.","Shear at C changes sign as the load crosses C. Biggest just beside the section.","Moment at C is biggest when the load stands exactly on C."][v.z]};}},
3:{t:"Why an arch beats a beam",tip:"Use a spread load on the three-hinged arch: the bending moment is zero everywhere.",
 c:[sg("z","Arch",3,[[3,"Three hinges"],[2,"Two hinges"]]),sg("y","Load",0,[[0,"Spread load"],[1,"Load at the top"]]),sl("h","Rise h",2,8,.5,5," m")],
 f:v=>{const l=20,w=10,W=200,bm=v.y?W*l/4:w*l*l/8,H=v.y?(v.z===3?W*l/(4*v.h):25*W*l/(128*v.h)):bm/v.h,X=x=>60+x*14,ya=150,Y=y=>ya-y*11,ax=x=>4*v.h*x*(l-x)/(l*l),M=x=>v.y?W/2*Math.min(x,l-x)-H*ax(x):0;
  let mm=0;for(let x=0;x<=l;x+=.1)mm=Math.max(mm,Math.abs(M(x)));const ht=cl(H*.12,10,46);
  return {h:200,s:P(curve(x=>[X(x),Y(ax(x))],0,l,50),"tn st wide")+(v.y?P(curve(x=>[X(x),Y(ax(x))+M(x)*.09],0,l,60)+curve(x=>[X(x),Y(ax(x))],l,0,40).replace("M","L")+"z","cmf"):"")+pin(60,ya)+pin(340,ya)+(v.z===3?C(200,Y(v.h),6,"hole"):"")+(v.y?A(200,Y(v.h)-38,200,Y(v.h)-7)+T(210,Y(v.h)-22,"200 kN","b","start"):udl(60,340,44,20)+T(200,18,"10 kN/m","b"))+A(52-ht,ya-6,52,ya-6,"ok")+A(348+ht,ya-6,348,ya-6,"ok")+T(40,ya+32,"H","b")+T(360,ya+32,"H","b"),
   o:[["Push on supports H",n(H)+" kN","ok"],["Moment in a straight beam",n(bm,0)+" kN·m"],["Biggest moment in the arch",n(mm,0)+" kN·m","cm"]],
   say:v.y?"A single load does bend the arch (red), but far less than a beam.":"A parabolic arch under a full spread load is only squeezed, with no bending."};}},
4:{t:"Tighten a cable",tip:"Make the dip small. The cable gets almost straight and the pull becomes huge.",
 c:[sl("d","Dip in the middle",4,20,1,10," m"),sl("w","Load w",5,30,5,10," kN/m")],
 f:v=>{const l=100,H=v.w*l*l/(8*v.d),V=v.w*l/2,t=Math.hypot(H,V),len=l+8*v.d*v.d/(3*l),y0=45,k=5,Y=x=>y0+4*v.d*k*x*(1-x);
  return {h:205,s:L(60,y0,60,185,"ln st wide")+L(340,y0,340,185,"ln st wide")+L(20,185,60,y0,"mu")+L(380,185,340,y0,"mu")+`<path class="tn st" style="stroke-width:${q(2+t*.0009)}" d="${curve(x=>[60+280*x,Y(x)],0,1)}"/>`+Array.from({length:9},(_,i)=>L(88+i*28,Y(.1+i*.1),88+i*28,168,"mu")).join("")+R(60,168,280,8,"bd")+L(60,y0,340,y0,"mu")+A(200,y0,200,Y(.5),"ld")+T(208,y0+22,"dip","b","start"),
   o:[["Sideways pull H = wL²/8d",n(H,0)+" kN","tn"],["Upward at each tower wL/2",n(V,0)+" kN"],["Biggest pull (at the tower)",n(t,0)+" kN","cm"],["Cable length",n(len,2)+" m"]],
   say:v.d<8?"Shallow cable: short towers, but a very big pull in the cable and anchors.":v.d>14?"Deep cable: small pull, but tall towers and a longer cable.":"Half the dip means double the sideways pull."};}},
5:{t:"Find a drop with a unit load",tip:"Move the 1 kN unit load to the point where you want the drop. Only the shared length counts.",
 c:[sl("p","Real load P at the tip",2,20,2,10," kN"),sl("a","Where you want the drop",.5,4,.5,4," m")],
 f:v=>{const l=4,EI=20000,d=v.p*v.a**2*(3*l-v.a)/(6*EI)*1e3,U=v.p**2*l**3/(6*EI)*1e3,X=x=>70+x*68,k=40/80*v.p*l*.9+4;
  return {h:225,s:wall(70,18,44)+L(70,40,342,40,"ln st wide")+A(342,6,342,36)+T(334,18,"P","b","end")+A(X(v.a),68,X(v.a),45,"ok")+T(X(v.a)-8,66,"1","b","end")
    +P(pts([[70,105],[70,105+k],[342,105]])+"z","cmf")+L(60,105,350,105)+T(350,98,"M from P","","end")+P(pts([[70,172],[70,172+v.a*10],[X(v.a),172]])+"z","okf")+L(60,172,350,172)+T(350,165,"m from unit load","","end")+T(62,125,n(v.p*l),"b","end")+T(62,190,n(v.a),"b","end"),
   o:[["Drop = ∫ M·m dx / EI",n(d,2)+" mm","tn"],["Biggest M",n(v.p*l)+" kN·m","cm"],["Biggest m",n(v.a)+" m","ok"],["Energy stored P²L³/6EI",n(U,1)+" J"]],
   say:v.a===l?"At the tip this gives PL³/3EI. Castigliano gives the same: differentiate the energy by P.":"Where m is zero nothing is added, so a point near the wall drops much less."};}},
6:{t:"Push the prop until the drop is gone",tip:"Raise R until the tip drop is exactly zero. That R is the real reaction.",
 c:[sl("w","Load w",4,20,4,12," kN/m"),sl("r","Your guess for R",0,40,.5,6," kN")],
 f:v=>{const l=4,EI=10000,d1=v.w*l**4/(8*EI)*1e3,d2=v.r*l**3/(3*EI)*1e3,d=d1-d2,ok=Math.abs(d)<.01,X=x=>60+x*70,y=70,f=x=>(v.w*x*x*(6*l*l-4*l*x+x*x)/(24*EI)-v.r*x*x*(3*l-x)/(6*EI))*1e3;
  return {h:180,s:udl(60,340,50,22)+wall(60,42,56)+L(60,y,340,y,"mu")+P(curve(x=>[X(x),y+f(x)*.95],0,l),ok?"ok st wide":"tn st wide")+(v.r?A(340,y+f(l)*.95+12+v.r*1,340,y+f(l)*.95+5,"cm"):"")+T(350,y+f(l)*.95+28,"R","b","start")+T(200,172,ok?"tip is back in place":"tip is "+n(Math.abs(d))+" mm too "+(d>0?"low":"high"),"b"),
   o:[["Drop without the prop wL⁴/8EI",n(d1,2)+" mm"],["Lift from your R: RL³/3EI",n(d2,2)+" mm","cm"],["What is left",n(d,2)+" mm",ok?"ok":""],["True R = 3wL/8",ok?n(v.r)+" kN ✓":"keep trying","ok"]],
   say:ok?"Zero drop: this is the real reaction. This is the whole idea of the force method.":d>0?"The prop is pushing too little, so the tip still hangs down.":"The prop is pushing too much, so the tip is lifted."};}},
7:{t:"Turn the ends, get end moments",tip:"Set everything to zero, then turn only end A. End B feels exactly half of A's moment.",
 c:[sl("a","Turn end A (θA)",-4,4,.5,2," ×10⁻³ rad"),sl("b","Turn end B (θB)",-4,4,.5,0," ×10⁻³ rad"),sl("d","End B sinks",0,12,1,0," mm"),sl("w","Load w",0,30,5,0," kN/m")],
 f:v=>{const l=4,EI=10000,F=v.w*l*l/12,k=2*EI/l,a=v.a/1e3,b=v.b/1e3,r=3*v.d/1e3/l,ab=k*(2*a+b-r)-F,ba=k*(2*b+a-r)+F,y=72,X=x=>70+260*x,S=12000,g=x=>y+(a*l*(x-2*x*x+x**3)+b*l*(x**3-x*x)+v.d/1e3*(3*x*x-2*x**3))*S*.35+v.w*.9*16*x*x*(1-x)**2;
  const arc=(x,y,m,s)=>{if(Math.abs(m)<.05)return "";const u=m>0?1:-1;return P(`M${x-14*u} ${q(y+8)}A16 16 0 0 ${m>0?1:0} ${x+14*u} ${q(y+8)}`,s+" st")+P(`M${x+14*u} ${q(y+14)}l-5 -9h10z`,s+" fl");};
  return {h:175,s:(v.w?udl(70,330,42,18):"")+L(60,y,340,y,"mu")+P(curve(x=>[X(x),g(x)],0,1),"tn st wide")+C(70,y,5,"gr")+C(330,g(1),5,"gr")+arc(70,y-28,ab,"cm")+arc(330,g(1)-28,ba,"ok")+T(70,150,"A: "+n(ab)+" kN·m","b")+T(330,150,"B: "+n(ba)+" kN·m","b"),
   o:[["M at A",n(ab)+" kN·m","cm"],["M at B",n(ba)+" kN·m","ok"],["Fixed-end moment wL²/12",n(F)+" kN·m"],["EI and L used","10000 kN·m², 4 m"]],
   say:v.d&&!v.a&&!v.b?"Only a support sinking, and still both ends get a moment. That is why uneven settlement is dangerous.":"Clockwise is positive. Each end moment comes from its own turn (×2), the far turn (×1), sinking and load."};}},
8:{t:"Share a moment at a joint",tip:"Make the right span shorter. It gets stiffer and takes a bigger share.",
 c:[sl("a","Left span L₁",3,8,.5,6," m"),sl("b","Right span L₂",3,8,.5,4," m"),sg("h","Far end C",0,[[0,"Fixed"],[1,"Hinged"]])],
 f:v=>{const w=12,F=w*v.a**2/12,k1=4/v.a,k2=(v.h?3:4)/v.b,d1=k1/(k1+k2),d2=1-d1,MB=F*d2,MA=F+F*d1/2,MC=v.h?0:MB/2,u=300/(v.a+v.b),xb=50+v.a*u,y=70,bar=130;
  return {h:190,s:wall(50,y-26,52)+(v.h?roll(350,y+3):wall(350,y-26,52,1))+L(50,y,xb,y,"tn st wide")+L(xb,y,350,y,"ok st wide")+roll(xb,y+3)+udl(50,xb,y-6,20,7)+T(50,y+44,"A","b")+T(xb,y+36,"B","b")+T(350,y+44,"C","b")+R(50,bar,300*d1,26,"tnf")+R(50+300*d1,bar,300*d2,26,"okf")+T(50+150*d1,bar+18,n(d1*100,0)+"%","b")+T(50+300*d1+150*d2,bar+18,n(d2*100,0)+"%","b")+T(200,178,"share of the unbalanced moment at B"),
   o:[["Unbalanced moment wL₁²/12",n(F)+" kN·m"],["Share of left / right",n(d1,2)+" / "+n(d2,2),"tn"],["Final moment at B",n(MB)+" kN·m","cm"],["At A / at C",n(MA)+" / "+n(MC)+" kN·m"]],
   say:v.h?"A hinged far end makes the right span softer: use 3EI/L, and nothing is carried to C.":"Stiffness is 4EI/L. Each share then sends half of itself to the far fixed end."};}},
9:{t:"What stiffness really means",tip:"Halve the length. Turning gets 2 times harder, pushing sideways gets 8 times harder.",
 c:[sg("z","Give the end a unit",0,[[0,"Rotation"],[1,"Sideways move"]]),sl("l","Length L",2,8,.5,4," m"),sl("e","EI",5,40,5,20," ×10³ kN·m²")],
 f:v=>{const EI=v.e*1e3,l=v.l,x1=60+l*34,y=80,a=v.z?12*EI/l**3:4*EI/l,b=v.z?6*EI/l**2:2*EI/l,sh=x=>v.z?y-28*(1-3*x*x+2*x**3):y+.5*(x1-60)*.5*(x-2*x*x+x**3)*2;
  return {h:170,s:L(60,y,x1,y,"mu")+P(curve(x=>[60+(x1-60)*x,sh(x)],0,1),"tn st wide")+wall(x1,y-28,56,1)+(v.z?A(60,y+2,60,y-26)+T(50,y-10,"1","b","end")+R(50,y-36,20,6,"gr"):pin(60,y+3)+P(`M44 ${y-16}A20 20 0 0 1 76 ${y-16}`,"ld st")+P(`M78 ${y-9}l-7 -8l9 -3z`,"ld fl")+T(60,y-36,"1","b"))+T((60+x1)/2,y+56,"L = "+n(l)+" m"),
   o:v.z?[["Force needed 12EI/L³",n(a,0)+" kN per m","cm"],["Moment that comes 6EI/L²",n(b,0)+" kN·m per m"],["Flexibility (1 ÷ stiffness)",(1/a).toExponential(2).replace("e-","×10⁻").replace(/⁻(\d+)/,(m,d)=>"⁻"+[...d].map(c=>"⁰¹²³⁴⁵⁶⁷⁸⁹"[c]).join(""))+" m/kN"]]:[["Moment needed 4EI/L",n(a,0)+" kN·m per rad","cm"],["Moment at far end 2EI/L",n(b,0)+" kN·m per rad"],["Carry-over","½"]],
   say:v.z?"Stiffness is the force needed for one unit of movement. Flexibility is the movement from one unit of force.":"These numbers (4EI/L, 2EI/L) are the entries you write in the stiffness matrix."};}}
};
const why={
0:["High Ds: loads have more paths, so it is stiffer and safer if one part fails. But heat and sinking supports cause stress.","Ds = 0: easy to solve and no stress from sinking, but one failed part means collapse.","Enough supports to be stable, plus a few extra for safety.","A table. Three legs never rock. Four legs share the load better, but one short leg makes it rock."],
1:["Flat truss: big forces in every member, so they need more steel.","Tall truss: small forces, but long top members can buckle.","Height of about 1/5 to 1/8 of the span is common for roof trusses. Put long members in tension if you can.","A railway bridge. Many thin members in triangles carry a whole train."],
2:["Tall point on the line: a load standing there gives the biggest effect.","Near zero on the line: a load there hardly matters for that section.","Place moving loads at the highest points when you design a bridge.","A bus crossing a small bridge. The middle bends most when the bus is in the middle."],
3:["High rise: smaller sideways push on the supports.","Low rise: big push, so the supports can slide apart.","Strong supports or a tie rod to hold the push, and a rise of about 1/4 to 1/6 of the span.","Old stone bridges. Stone is weak in tension, and the arch keeps it squeezed."],
4:["Big dip: small pull, but taller towers and a cable that swings more.","Small dip: very big pull, and the cable or anchor may fail.","A dip of about 1/8 to 1/12 of the span suits most suspension bridges.","A clothes line. The tighter you pull it straight, the easier it snaps under wet clothes."],
5:["Large shared area of M and m: a big drop at that point.","Small shared area: the point hardly moves.","Use it when you want the drop or slope at just one point of any beam, truss or frame.","A tree branch with fruit at the tip. The tip drops a lot, near the trunk it hardly moves."],
6:["R too high: the prop lifts the beam. Real supports do this when they are jacked up.","R too low: the beam still sags, so the support is not really helping.","The R that gives zero movement at the support is the true one.","Lifting a sagging shelf with your hand until it is straight. The force in your hand is R."],
7:["Big turning or sinking: big end moments, and cracks near the supports.","Small turning: moments stay close to the fixed-end values.","Stiff joints and equal foundation settlement.","A house with one corner sinking. Cracks appear near the beam ends, even with no extra load."],
8:["Stiffer member (short or deep): takes more of the moment and needs more steel.","Softer member (long or hinged): takes less.","Keep nearby spans close in length, so the joint stays nearly balanced.","Two people holding one tray. The one with the stiffer arms takes more of the load."],
9:["High stiffness: moves little but attracts more force.","Low stiffness: moves easily and takes less force.","Spread the stiffness evenly, so no single column takes everything.","Short columns in a school with half-height walls. They are stiffer, so they often crack first in an earthquake."]
};
addPics("sa",sa,why);})();
