/*
  Módulo neuronal, parte 1: morfología y modelo eléctrico.
  Copyright (c) 2026 Claudia Isabel Figueroa. Todos los derechos reservados.

  Neurona piramidal de capa 5 en compartimentos (ecuación del cable), con canales
  tipo Hodgkin-Huxley con la cinética de Traub y Miles ajustada a neuronas corticales
  (Pospischil et al., 2008), corriente M, calcio tipo L, axón mielinizado con nodos
  de Ranvier, sinapsis AMPA, NMDA (con bloqueo por magnesio) y GABA-A, y una red de
  48 neuronas presinápticas. Todo programado desde cero para este proyecto.

  Unidades: µm, ms, mV, µF, mS, µA, nA, nS, µM.
*/
(function(G){
const NS=G.Neuro=G.Neuro||{};

function rng(seed){let a=seed>>>0||1;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const add3=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const len3=a=>Math.hypot(a[0],a[1],a[2]);
const nrm=a=>{const l=len3(a)||1;return[a[0]/l,a[1]/l,a[2]/l];};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function rot(v,ax,an){ax=nrm(ax);const c=Math.cos(an),s=Math.sin(an),d=v[0]*ax[0]+v[1]*ax[1]+v[2]*ax[2],x=cross(ax,v);
 return[v[0]*c+x[0]*s+ax[0]*d*(1-c),v[1]*c+x[1]*s+ax[1]*d*(1-c),v[2]*c+x[2]*s+ax[2]*d*(1-c)];}
function perp(d,R){const t=Math.abs(d[1])<.9?[0,1,0]:[1,0,0];return rot(nrm(cross(d,t)),d,R()*6.283);}

/* ---------- morfología ---------- */
// Cada sección es un cable con su recorrido en 3D (µm), su diámetro al inicio y al final,
// su sección madre y cuántos compartimentos usa en el modelo.
function morfologia(){
 const R=rng(2026),S=[];
 const sec=o=>{o.id=S.length;S.push(o);return o;};
 function camino(p0,dir,L,curv,bias,step){
  step=step||4;const n=Math.max(2,Math.round(L/step)),pts=[p0.slice()];let d=nrm(dir),p=p0.slice();
  for(let k=0;k<n;k++){d=nrm(add3(add3(d,[(R()-.5)*curv,(R()-.5)*curv,(R()-.5)*curv]),bias||[0,0,0],.05));p=add3(p,d,L/n);pts.push(p);}
  return{pts,dir:d};
 }
 const nseg=(L,k)=>Math.max(1,Math.round(L/(k||45)));
 // soma: cilindro equivalente de 20 µm (la forma piramidal se dibuja en la escena)
 const soma=sec({tipo:'soma',pts:[[0,-9,0],[0,11,0]],d0:20,d1:20,nseg:1,par:-1});
 // árbol dendrítico con bifurcaciones que cumplen la regla 3/2 de Rall
 function arbol(par,p0,dir,d0,lv,lens,tipo,ang,bias){
  const L=lens[0]*(.8+.4*R()),c=camino(p0,dir,L,.32,bias),d1=Math.max(.5,d0*.82);
  const s=sec({tipo,pts:c.pts,d0,d1,nseg:nseg(L),par:par.id});
  if(lv>1){const a=.38+.24*R(),dd=[d1*Math.pow(a,2/3),d1*Math.pow(1-a,2/3)],ax=perp(c.dir,R);
   [1,-1].forEach((sg,k)=>arbol(s,c.pts[c.pts.length-1],rot(c.dir,ax,sg*ang*(.75+.5*R())),Math.max(.5,dd[k]),lv-1,lens.slice(1),tipo,ang,bias));}
  return s;
 }
 // dendritas basales: 6 troncos que salen de la base del soma
 for(let k=0;k<6;k++){const a=k/6*6.283+R()*.5,el=-.55+R()*.6,dir=[Math.cos(a)*Math.cos(el),Math.sin(el),Math.sin(a)*Math.cos(el)];
  arbol(soma,[dir[0]*9,-3+dir[1]*6,dir[2]*9],dir,1.9-.3*R(),3,[45,80,75],'basal',.55,[dir[0],-.4,dir[2]]);}
 // dendrita apical: tronco en 5 tramos con ramas oblicuas y un penacho arriba
 let p=[0,11,0],dir=[.05,1,.02],d=4.6,trunk=soma;
 for(let k=0;k<5;k++){
  const c=camino(p,dir,84,.08,[0,1,0],6),d1=d*.86;
  trunk=sec({tipo:'tronco',pts:c.pts,d0:d,d1,nseg:2,par:trunk.id});p=c.pts[c.pts.length-1];dir=c.dir;d=d1;
  if(k<4){const a=k*2.2+R(),od=[Math.cos(a),.55+.3*R(),Math.sin(a)];arbol(trunk,p,od,1.5,2,[95,85],'oblicua',.6,[od[0],.3,od[2]]);}
 }
 const ax0=perp(dir,R);
 [1,-1].forEach(sg=>arbol(trunk,p,rot(dir,ax0,sg*.55),d*Math.pow(.5,2/3),3,[70,70,85],'penacho',.65,[0,1,0]));
 // axón: cono axónico, segmento inicial (AIS), 8 internodos con mielina y nodos de Ranvier
 let q=[0,-9,0],ad=[.05,-1,.04];
 const go=(tipo,L,d0,d1,ns,par,curv)=>{const c=camino(q,ad,L,curv==null?.06:curv,[0,-1,0],L>20?6:L/2);q=c.pts[c.pts.length-1];ad=c.dir;return sec({tipo,pts:c.pts,d0,d1,nseg:ns,par:par.id});};
 let s=go('cono',12,2.8,1.3,1,soma,0);
 s=go('ais',40,1.25,1.2,3,s,.04);
 const nodos=[];
 for(let k=0;k<8;k++){
  s=go('mielina',92,1.2,1.2,2,s);
  s=go('nodo',1.5,1.0,1.0,1,s,0);nodos.push(s);
  if(k===1||k===3){const a=k*2.1+.7,cd=[Math.cos(a),.75,Math.sin(a)];arbol(s,q,cd,.6,2,[110,90],'colateral',.7,[cd[0],.5,cd[2]]);}
 }
 s=go('mielina',92,1.2,1.2,2,s);   // el axón sigue más allá del último nodo de la simulación
 // pasar a compartimentos
 S.forEach(s=>{let L=0;s.cum=[0];for(let i=1;i<s.pts.length;i++){L+=len3(add3(s.pts[i],s.pts[i-1],-1));s.cum.push(L);}s.len=s.tipo==='soma'?20:L;});
 const C=[];
 S.forEach(s=>{s.comps=[];for(let j=0;j<s.nseg;j++){const t0=j/s.nseg,t1=(j+1)/s.nseg,tm=(t0+t1)/2;
  C.push({sec:s.id,tipo:s.tipo,t0,t1,L:s.len/s.nseg,d:s.d0+(s.d1-s.d0)*tm,pos:puntoEn(s,tm)});s.comps.push(C.length-1);}});
 C.forEach((c,i)=>{const s=S[c.sec],j=s.comps.indexOf(i);c.par=j>0?s.comps[j-1]:(s.par<0?-1:S[s.par].comps[S[s.par].comps.length-1]);});
 // distancia al soma por el recorrido
 C.forEach((c,i)=>{c.dist=c.par<0?0:C[c.par].dist+(C[c.par].L+c.L)/2;});
 const terminales=S.filter(s=>s.tipo==='colateral'&&!S.some(o=>o.par===s.id)).map(s=>s.id);
 return{S,C,nodos:nodos.map(n=>n.comps[0]),terminales};
}
function puntoEn(s,t){const L=t*s.cum[s.cum.length-1];let i=1;while(i<s.cum.length-1&&s.cum[i]<L)i++;
 const a=s.cum[i-1],b=s.cum[i],u=b>a?(L-a)/(b-a):0;return add3(s.pts[i-1],add3(s.pts[i],s.pts[i-1],-1),u);}

/* ---------- cinética de los canales ---------- */
// Na y K: Traub y Miles con el umbral VT (Pospischil et al., 2008). M: Yamada. Ca tipo L: Reuveni.
const UMIN=-160,UMAX=110,DU=.05,NT=Math.round((UMAX-UMIN)/DU)+1;
function vtrap(x,y){return Math.abs(x/y)<1e-6?y*(1-x/y/2):x/(Math.exp(x/y)-1);}
function tablas(T){
 const phi=Math.pow(3,(T-36)/10);
 const t={phi,mi:new Float32Array(NT),mr:new Float32Array(NT),hi:new Float32Array(NT),hr:new Float32Array(NT),ni:new Float32Array(NT),nr:new Float32Array(NT),
  pi:new Float32Array(NT),pr:new Float32Array(NT),qi:new Float32Array(NT),qr:new Float32Array(NT),ri:new Float32Array(NT),rr:new Float32Array(NT)};
 for(let k=0;k<NT;k++){const u=UMIN+k*DU,v=u;
  // u = V − VT para Na y K
  const am=.32*vtrap(13-u,4),bm=.28*vtrap(u-40,5),ah=.128*Math.exp((17-u)/18),bh=4/(1+Math.exp((40-u)/5));
  const an=.032*vtrap(15-u,5),bn=.5*Math.exp((10-u)/40);
  t.mi[k]=am/(am+bm);t.mr[k]=(am+bm)*phi;t.hi[k]=ah/(ah+bh);t.hr[k]=(ah+bh)*phi;t.ni[k]=an/(an+bn);t.nr[k]=(an+bn)*phi;
  // corriente M (adaptación), V absoluto
  t.pi[k]=1/(1+Math.exp(-(v+35)/10));t.pr[k]=phi*(3.3*Math.exp((v+35)/20)+Math.exp(-(v+35)/20))/1000;
  // calcio tipo L
  const aq=.055*vtrap(-27-v,3.8),bq=.94*Math.exp((-75-v)/17),ar=.000457*Math.exp((-13-v)/50),br=.0065/(Math.exp((-15-v)/28)+1);
  t.qi[k]=aq/(aq+bq);t.qr[k]=(aq+bq)*phi;t.ri[k]=ar/(ar+br);t.rr[k]=(ar+br)*phi;}
 return t;
}
const idx=u=>{let k=((u-UMIN)/DU+.5)|0;return k<0?0:k>=NT?NT-1:k;};

/* ---------- propiedades por tipo de membrana (mS/cm²) ---------- */
const TIPOS={
 soma:{na:80,k:40,vt:-57,m:1,ca:1,sp:1,sk:4},
 cono:{na:150,k:40,vt:-60,m:.5,ca:0,sp:1},
 ais:{na:400,k:150,vt:-63,m:2,ca:0,sp:1},
 mielina:{na:0,k:0,vt:-60,m:0,ca:0,sp:1},
 nodo:{na:1600,k:60,vt:-57,m:0,ca:0,sp:1,gl:.6,teaR:1,lk:.92},
 colateral:{na:160,k:50,vt:-58,m:0,ca:0,sp:1},
 tronco:{na:14,k:10,vt:-55,m:.5,ca:1,sp:1.3},
 oblicua:{na:6,k:6,vt:-55,m:.3,ca:.6,sp:2},
 basal:{na:6,k:6,vt:-55,m:.3,ca:.6,sp:2},
 penacho:{na:4,k:5,vt:-55,m:.3,ca:1.6,sp:2}
};

/* ---------- red presináptica ---------- */
function red(morf){
 const R=rng(48),NE=36,NI=12,N=NE+NI,C=morf.C,neu=[],syn=[];
 const dend=C.map((c,i)=>i).filter(i=>/basal|oblicua|penacho|tronco/.test(C[i].tipo));
 const pick=(lista)=>{let tot=0;lista.forEach(i=>tot+=C[i].L);let r=R()*tot;for(const i of lista){r-=C[i].L;if(r<=0)return i;}return lista[lista.length-1];};
 for(let n=0;n<N;n++){const exc=n<NE;
  // posición del soma presináptico (µm) en una capa alrededor de la neurona
  const a=R()*6.283,y=-150+R()*560,rr=260+R()*170;
  neu.push({exc,clase:exc?'pir':(n<NE+4?'cesta':n<NE+6?'candelabro':'martinotti'),pos:[Math.cos(a)*rr,y,Math.sin(a)*rr],syn:[],
   v:-68+R()*4,m:0,h:1,n:0,p:0,ge:0,gi:0,ts:-1e9,last:-1e9,rate:0,spk:[]});}
 neu.forEach((nn,n)=>{
  for(let k=0;k<4;k++){let comp,lugar;
   if(nn.exc){comp=pick(dend);lugar='espina';}
   else if(nn.clase==='cesta'){comp=R()<.6?0:pick(dend.filter(i=>C[i].dist<60));lugar='tallo';}
   else if(nn.clase==='candelabro'){comp=morf.C.findIndex(c=>c.tipo==='ais')+(k%3);lugar='ais';}
   else {comp=pick(dend.filter(i=>C[i].tipo==='penacho'||C[i].tipo==='oblicua'));lugar='tallo';}
   const s={pre:n,comp,exc:nn.exc,lugar,t:.15+.7*R(),side:R()*6.283,delay:.8+2.2*R(),res:1,last:-1e9,rel:-1e9,amp:0};
   syn.push(s);nn.syn.push(syn.length-1);}
 });
 // conexiones dentro de la red: E→I y I→E (sin E→E, para que no se desborde)
 const con=[];
 for(let a=0;a<N;a++)for(let b=0;b<N;b++){if(a===b)continue;const ea=a<NE,eb=b<NE;if(ea&&eb)continue;if(R()<(ea?.35:.3))con.push([a,b]);}
 neu.forEach(n=>n.out=[]);con.forEach(([a,b])=>neu[a].out.push(b));
 return{neu,syn,NE,NI,N};
}

/* ---------- modelo ---------- */
// Constantes físicas
const F=96485,RG=8.314;
function nernst(T,o,i,z){return 1000*RG*(T+273.15)/(z*F)*Math.log(o/i);}

function createModel(P){
 const morf=NS.morf||(NS.morf=morfologia()),C=morf.C,N=C.length,S=morf.S;
 const net=red(morf),syn=net.syn,neu=net.neu,R=rng(99);
 const par=new Int32Array(N),area=new Float64Array(N),cap=new Float64Array(N),ga=new Float64Array(N),sumAx=new Float64Array(N);
 const elr=new Float64Array(N),gsk=new Float64Array(N),gna=new Float64Array(N),gk=new Float64Array(N),gm=new Float64Array(N),gca=new Float64Array(N),gl=new Float64Array(N),vt=new Float64Array(N),act=new Uint8Array(N);
 const V=new Float64Array(N),m=new Float64Array(N),h=new Float64Array(N),n=new Float64Array(N),pM=new Float64Array(N),q=new Float64Array(N),r=new Float64Array(N),ca=new Float64Array(N);
 const sAa=new Float64Array(N),sAb=new Float64Array(N),sNa=new Float64Array(N),sNb=new Float64Array(N),sGa=new Float64Array(N),sGb=new Float64Array(N);
 const d=new Float64Array(N),b=new Float64Array(N),gNaNow=new Float64Array(N),gKNow=new Float64Array(N);
 const RA=150;  // resistividad axial, Ω·cm
 C.forEach((c,i)=>{par[i]=c.par;});
 const soma=0,ais=C.findIndex(c=>c.tipo==='ais'),nodo1=morf.nodos[0],nodoN=morf.nodos[morf.nodos.length-1];
 const penacho=(()=>{let best=0;C.forEach((c,i)=>{if(c.tipo==='penacho'&&c.dist>C[best].dist&&S[c.sec].par>=0&&S[S[c.sec].par].tipo==='penacho')best=i;});return best;})();
 const oblicua=C.findIndex(c=>c.tipo==='oblicua');
 const distNodos=C[nodoN].dist-C[nodo1].dist;
 let tab=null,tabT=null,cache={};
 const doble=(t1,t2)=>{const tp=t1*t2/(t2-t1)*Math.log(t2/t1);return 1/(Math.exp(-tp/t2)-Math.exp(-tp/t1));};
 const nA=doble(.2,2),nN=doble(2,80),nG=doble(.5,8);
 const M={t:0,cycles:0,phase:'Reposo',out:null,N,morf,net,V,ca,gNaNow,gKNow,somaV:-70,
  iNaS:0,iKS:0,gAMPA:0,gNMDA:0,gGABA:0,iinj:0,spikesSoma:[],cond:{t1:0,v:0,ok:true},rates:{e:0,i:0},
  soma,ais,nodo1,nodoN,penacho,oblicua,events:[],m,h,n};

 // aplica parámetros que pueden cambiar en vivo
 function propiedades(){
  const key=[P.temp,P.ttx,P.tea,P.adap,P.gca,P.mielina,P.ko].join('|');if(cache.key===key)return;cache.key=key;
  if(tabT!==P.temp){tab=tablas(P.temp);tabT=P.temp;M.phi=tab.phi;}
  const T=P.temp,f=P.mielina/100;
  M.EK=nernst(T,P.ko,140,1);M.ENa=nernst(T,145,15,1);M.ECa=Math.min(140,nernst(T,2000,.05,2));
  // la fuga es K⁺ y Na⁺ en proporción fija: si cambia el K⁺ de afuera, cambia el reposo
  const ek0=nernst(36,4,140,1),ena0=nernst(36,145,15,1),fr=(-70-ek0)/(ena0+70);M.fkl=1/(1+fr);M.fnal=fr/(1+fr);
  M.EL=M.fkl*M.EK+M.fnal*M.ENa;
  for(let i=0;i<N;i++){const c=C[i],tp=TIPOS[c.tipo];
   const A=Math.PI*c.d*c.L*1e-8*tp.sp;area[i]=A;
   let cm=1,gL=tp.gl||.1;
   if(c.tipo==='mielina'){cm=1*(1-f)+.025*f;gL=.1*(1-f)+.0004*f;}
   cap[i]=cm*A;gl[i]=gL*A;elr[i]=tp.lk?tp.lk*M.EK+(1-tp.lk)*M.ENa:M.EL;
   let dn=tp.na;if(c.tipo==='tronco')dn=tp.na*Math.max(.35,1-c.dist/600);
   gna[i]=dn*A*(1-P.ttx/100);gk[i]=tp.k*A*(tp.teaR?1:1-P.tea/100);gm[i]=tp.m*.07*P.adap*A;gsk[i]=(tp.sk||0)*P.adap*A*(1-P.tea/200);gca[i]=tp.ca*P.gca*A;vt[i]=tp.vt;act[i]=(gna[i]+gk[i]+gm[i]+gca[i]+gsk[i])>0?1:0;}
  // conductancia axial entre cada compartimento y su madre
  sumAx.fill(0);
  for(let i=1;i<N;i++){const c=C[i],p=C[par[i]];
   const rc=RA*(c.L/2*1e-4)/(Math.PI*(c.d/2*1e-4)**2),rp=p.tipo==='soma'?0:RA*(p.L/2*1e-4)/(Math.PI*(p.d/2*1e-4)**2);
   ga[i]=1000/(rc+rp);sumAx[i]+=ga[i];sumAx[par[i]]+=ga[i];}
 }
 function estacionario(v0){propiedades();for(let i=0;i<N;i++){V[i]=v0;const u=idx(v0-vt[i]),w=idx(v0);m[i]=tab.mi[u];h[i]=tab.hi[u];n[i]=tab.ni[u];pM[i]=tab.pi[w];q[i]=tab.qi[w];r[i]=tab.ri[w];ca[i]=.05;}}

 M.reset=()=>{
  M.t=0;M.out=null;M.spikesSoma=[];M.events=[];M.cond={t1:-1e9,v:0,ok:true,fail:false,pend:false};
  sAa.fill(0);sAb.fill(0);sNa.fill(0);sNb.fill(0);sGa.fill(0);sGb.fill(0);
  estacionario(-68);for(let i=0;i<N;i++)if(C[i].tipo==='nodo')V[i]=-80;
  neu.forEach(x=>{x.v=-68+R()*3;const u=idx(x.v+56.2),w=idx(x.v);x.m=tab.mi[u];x.h=tab.hi[u];x.n=tab.ni[u];x.p=tab.pi[w];x.ge=x.gi=0;x.ts=-1e9;x.spk=[];});
  syn.forEach(s=>{s.res=1;s.last=-1e9;s.rel=-1e9;s.amp=0;});
  M.st={thr:NaN,peak:-1e9,ahp:1e9,w:NaN,amp:NaN,inSp:false,tCross:0,tHalf:0,bap:NaN,tuftMax:-1e9,lastSpike:-1e9,vavg:-68,dv:0,vPrev:-68};
  // asentar el modelo: 160 ms de tiempo neuronal con paso grueso
  for(let k=0;k<6400;k++)paso(.025,true);
  const t0=M.t;M.t=0;M.spikesSoma=[];M.events.forEach(e=>{e.t-=t0;});neu.forEach(x=>{x.spk=[];x.ts-=t0;});syn.forEach(s=>{s.rel=-1e9;s.last-=t0;});M.cond={t1:-1e9,v:0,ok:true,fail:false,pend:false};M.st.lastSpike=-1e9;M.cycles=0;M.tWin=0;
 };

 // una neurona de la red: un compartimento con las mismas corrientes
 function pasoRed(dt,t){
  const T=tab,ext=P.red/100*(NS.EXT||.8),EKr=M.EK,ENa=M.ENa,EG=-75,gs=P.inh/100;
  for(let k=0;k<net.N;k++){const x=neu[k],exc=x.exc;
   // entrada externa de Poisson (otras áreas del cerebro)
   const lam=ext*(exc?1:1.25)*dt;if(R()<lam)x.ge+=exc?(NS.WE||.08):(NS.WI||.1);
   x.ge*=Math.exp(-dt/2.5);x.gi*=Math.exp(-dt/8);
   const u=idx(x.v-(exc?-56.2:-57.9)),w=idx(x.v);
   x.m+=(T.mi[u]-x.m)*(1-Math.exp(-dt*T.mr[u]));x.h+=(T.hi[u]-x.h)*(1-Math.exp(-dt*T.hr[u]));x.n+=(T.ni[u]-x.n)*(1-Math.exp(-dt*T.nr[u]));x.p+=(T.pi[w]-x.p)*(1-Math.exp(-dt*T.pr[w]));
   const gNa=50*x.m*x.m*x.m*x.h*(1-P.ttx/100),gK=(exc?5:10)*x.n**4*(1-P.tea/100),gM=exc?.07*P.adap*x.p:0,gL=exc?.1:.15;
   const gsI=exc?gs:1,gt=gNa+gK+gM+gL+x.ge+x.gi*gsI,ge=gNa*ENa+(gK+gM)*EKr+gL*(M.fkl*EKr+M.fnal*ENa)+x.gi*gsI*EG,vinf=ge/gt;
   const vo=x.v;x.v=vinf+(x.v-vinf)*Math.exp(-dt*gt);
   if(vo<0&&x.v>=0){x.ts=t;x.spk.push(t);if(x.spk.length>40)x.spk.shift();
    for(const j of x.out){if(exc)neu[j].ge+=.09;else neu[j].gi+=.35;}
    for(const si of x.syn){const s=syn[si];M.events.push({t:t+s.delay,s:si});}}
  }
 }
 // liberación en la sinapsis: falla al azar y se deprime con el uso (Tsodyks y Markram)
 function liberar(s,t){
  s.res=1-(1-s.res)*Math.exp(-Math.max(0,t-s.last)/450);s.last=t;
  if(R()>(s.exc?.75:.85))return;
  const amp=s.res;s.res*=s.exc?.55:.7;s.rel=t;s.amp=amp;
  const w=P.sinap/100,c=s.comp;
  if(s.exc){const ga_=(NS.GA||7e-6)*w*amp*nA,gn=(NS.GN||3.5e-6)*w*amp*nN;sAa[c]+=ga_;sAb[c]+=ga_;sNa[c]+=gn;sNb[c]+=gn;}
  else{const gg=(NS.GG||6e-6)*w*amp*nG*P.inh/100;sGa[c]+=gg;sGb[c]+=gg;}
 }
 function inyeccion(t){
  const I=P.iinj;if(P.modo==0)return I;
  if(P.modo==1){const per=1000/P.fpul;return(t%per)<Math.min(3,per/2)?I:0;}
  if(P.modo==2){return(t%400)<200?I:0;}
  return 0;
 }

 function paso(dt,quiet){
  propiedades();
  const T=tab,t=M.t,EK=M.EK,ENa=M.ENa,ECa=M.ECa,ELk=M.fkl*EK,ELn=M.fnal*ENa,mg=P.mg;
  // red presináptica y eventos sinápticos
  pasoRed(dt,t);
  if(M.events.length){let k=0;for(let i=0;i<M.events.length;i++){const e=M.events[i];if(e.t<=t)liberar(syn[e.s],t);else M.events[k++]=e;}M.events.length=k;}
  const kA1=Math.exp(-dt/.2),kA2=Math.exp(-dt/2),kN1=Math.exp(-dt/2),kN2=Math.exp(-dt/80),kG1=Math.exp(-dt/.5),kG2=Math.exp(-dt/8),kCa=Math.exp(-dt/80);
  const iin=inyeccion(t)*1e-3;M.iinj=iin*1e3;
  let gAm=0,gNm=0,gGa=0;
  for(let i=0;i<N;i++){
   const v=V[i];let gt=gl[i],ge=gl[i]*elr[i],ica=0;
   if(act[i]){
    const u=idx(v-vt[i]),w=idx(v);
    m[i]+=(T.mi[u]-m[i])*(1-Math.exp(-dt*T.mr[u]));h[i]+=(T.hi[u]-h[i])*(1-Math.exp(-dt*T.hr[u]));n[i]+=(T.ni[u]-n[i])*(1-Math.exp(-dt*T.nr[u]));
    const gN=gna[i]*m[i]*m[i]*m[i]*h[i],n2=n[i]*n[i],gK=gk[i]*n2*n2;let gM=0,gC=0;
    if(gm[i]>0){pM[i]+=(T.pi[w]-pM[i])*(1-Math.exp(-dt*T.pr[w]));gM=gm[i]*pM[i];}
    if(gca[i]>0){q[i]+=(T.qi[w]-q[i])*(1-Math.exp(-dt*T.qr[w]));r[i]+=(T.ri[w]-r[i])*(1-Math.exp(-dt*T.rr[w]));gC=gca[i]*q[i]*q[i]*r[i];ica=gC*(v-ECa);}
    if(gsk[i]>0){const c2=ca[i]*ca[i];gM+=gsk[i]*c2/(c2+.16);}   // canal SK: K⁺ activado por calcio
    gt+=gN+gK+gM+gC;ge+=gN*ENa+(gK+gM)*EK+gC*ECa;gNaNow[i]=gN/area[i];gKNow[i]=(gK+gM)/area[i];
   }
   // sinapsis (conductancia doble exponencial); NMDA con bloqueo por Mg²⁺ (Jahr y Stevens)
   if(sAb[i]!==0||sNb[i]!==0||sGb[i]!==0){
    sAa[i]*=kA1;sAb[i]*=kA2;sNa[i]*=kN1;sNb[i]*=kN2;sGa[i]*=kG1;sGb[i]*=kG2;
    const gA=sAb[i]-sAa[i],gNr=sNb[i]-sNa[i],gG=sGb[i]-sGa[i],B=1/(1+mg/3.57*Math.exp(-.062*v)),gNm_=gNr*B;
    gt+=gA+gNm_+gG;ge+=gG*-75;gAm+=gA;gNm+=gNm_;gGa+=gG;
    ica+=.1*gNm_*(v-0);
   }
   // calcio debajo de la membrana: entra por los canales y se va con τ = 80 ms
   if(ica<0)ca[i]+=-ica/area[i]*.026*dt;
   ca[i]=.05+(ca[i]-.05)*kCa;
   const cdt=cap[i]/dt;d[i]=cdt+gt+sumAx[i];b[i]=cdt*v+ge;
  }
  b[0]+=iin;
  // método de Hines: eliminación desde las puntas hacia el soma y sustitución de vuelta
  for(let i=N-1;i>0;i--){const p=par[i],f=ga[i]/d[i];d[p]-=f*ga[i];b[p]+=f*b[i];}
  V[0]=b[0]/d[0];for(let i=1;i<N;i++)V[i]=(b[i]+ga[i]*V[par[i]])/d[i];
  M.t+=dt;
  M.gAMPA=gAm*1e6;M.gNMDA=gNm*1e6;M.gGABA=gGa*1e6;
  if(!quiet)medir(dt);else{M.st&&(M.st.vPrev=V[0]);}
 }

 // mediciones del potencial de acción
 function medir(dt){
  const st=M.st,v=V[0],t=M.t,dv=(v-st.vPrev)/dt;st.vPrev=v;M.somaV=v;M.dv=dv;
  st.vavg+=(v-st.vavg)*Math.min(1,dt/150);
  if(!st.inSp&&t-st.lastSpike>2){if(dv>15&&st.cand===undefined){st.cand=v;st.tuftPre=V[penacho];}else if(dv<3)st.cand=undefined;}
  if(!st.inSp&&v>-20){st.inSp=true;st.lastSpike=t;st.peak=v;st.thr=st.cand??v;st.tCross=t;st.tuftMax=-1e9;st.ahp=1e9;st.wT=NaN;M.spikesSoma.push(t);if(M.spikesSoma.length>80)M.spikesSoma.shift();st.cand=undefined;}
  const va=V[ais+2];if(!st.aisUp&&va>-20){st.aisUp=true;if(!M.cond.pend)M.cond={v:M.cond.v,ok:M.cond.ok,pend:true,ts:t};}else if(st.aisUp&&va<-40)st.aisUp=false;
  if(st.inSp){if(v>st.peak)st.peak=v;
   if(V[penacho]>st.tuftMax)st.tuftMax=V[penacho];
   if(v<-20&&isNaN(st.wT))st.wT=t-st.tCross;
   if(v<-20&&t-st.tCross>.3){if(v<st.ahp)st.ahp=v;}
   if(t-st.tCross>12){st.inSp=false;st.amp=st.peak-st.thr;st.w=st.wT;st.bap=st.tuftMax-(st.tuftPre??V[penacho]);}}
  // conducción: cuándo llega el impulso al primer y al último nodo de Ranvier
  const cd=M.cond,v1=V[nodo1],vN=V[nodoN],p1=st.p1??v1,pN=st.pN??vN;st.p1=v1;st.pN=vN;
  if(v1>-20&&p1<=-20)st.c1=t-dt*(v1+20)/Math.max(1e-6,v1-p1);
  if(vN>-20&&pN<=-20){const tN=t-dt*(vN+20)/Math.max(1e-6,vN-pN);
   if(st.c1!==undefined&&tN-st.c1>0&&tN-st.c1<4){cd.v=distNodos/(tN-st.c1)/1000;cd.ok=true;cd.pend=false;}}
  if(cd.pend&&t-cd.ts>4){cd.ok=false;cd.pend=false;}
  // resumen cada 250 ms de pantalla aprox.
  M.tWin+=dt;
  const winT=Math.max(.5,(P.ts>0?P.ts:20)*.25);
  if(M.tWin>=winT){M.tWin=0;M.cycles++;
   const W=Math.min(1000,M.t),cnt=M.spikesSoma.filter(x=>x>M.t-W).length,rate=W>50?cnt/W*1000:NaN;
   const isis=[];for(let k=1;k<M.spikesSoma.length;k++)if(M.spikesSoma[k]>M.t-W)isis.push(M.spikesSoma[k]-M.spikesSoma[k-1]);
   const rr=x=>{const w=Math.min(1000,M.t);let c=0;for(const nn of neu)if(nn.exc===x)c+=nn.spk.filter(s=>s>M.t-w).length;return w>50?c/w*1000/(x?net.NE:net.NI):NaN;};
   M.rates={e:rr(true),i:rr(false)};
   const vm=st.vavg;
   M.out={rate,vm,thr:st.thr,amp:st.amp,peak:st.peak,ahp:st.ahp<1e8?st.ahp:NaN,cv:M.cond.v,condOk:M.cond.ok,bap:st.bap,
    burst:isis.length>3&&isis.filter(x=>x<12).length/isis.length>.3,isis,EK:M.EK,ENa:M.ENa,EL:M.EL,re:M.rates.e,ri:M.rates.i,
    ultimo:M.t-st.lastSpike,w:st.w,ca:ca[0],caT:ca[penacho]};
  }
  // fase para la etiqueta
  const ts=t-st.lastSpike;
  M.phase=ts<.4&&dv>0?'Despolarización: entra Na⁺':ts<1.6&&dv<=0?'Repolarización: sale K⁺':ts<6?'Hiperpolarización posterior':ts<12?'Período refractario relativo':(dv>1.5?'Potencial postsináptico excitatorio':dv<-1.5?'Potencial postsináptico inhibitorio':'Membrana en reposo');
  M.iNaS=gNaNow[0];M.iKS=gKNow[0];
 }
 // escala de tiempo: ms neuronales por segundo de pantalla. En automático corre a 20 y se
 // frena a 1,5 mientras nace y viaja cada potencial de acción, para que se vea recorrer el axón.
 M.tsNow=20;M.lento=false;
 M.step=dtS=>{let ts=P.ts;
  if(!(ts>0)){const st=M.st,lento=M.t-st.lastSpike<1.6||(V[ais]>-52&&M.dv>4)||V[nodo1]>-40;M.lento=lento;M.tsNow+=((lento?2:20)-M.tsNow)*(lento?.5:.02);ts=M.tsNow;}
  else{M.lento=false;M.tsNow=ts;}
  paso(dtS*ts,false);if(M.lento)M.phase+=' · cámara lenta';};
 M.reset();
 return M;
}

NS.morfologia=morfologia;NS.red=red;NS.createModel=createModel;NS.TIPOS=TIPOS;NS.nernst=nernst;NS.rng=rng;
})(typeof window!=='undefined'?window:globalThis);
