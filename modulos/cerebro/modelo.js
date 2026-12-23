/*
  Cerebro por zonas: modelo de actividad.
  Copyright (c) 2026 Claudia Isabel Figueroa. Todos los derechos reservados.

  Cada zona del cerebro se representa con una columna cortical de Jansen y Rit (1995):
  una población de neuronas piramidales y dos de interneuronas (una excitatoria y una
  inhibitoria). Cada población convierte los impulsos que recibe en un potencial
  postsináptico (respuesta de segundo orden con constantes a y b) y su voltaje medio en
  frecuencia de disparo con una sigmoide. El EEG que mide un electrodo en el cuero
  cabelludo sale de la diferencia y1 − y2, el voltaje medio de las piramidales.

  Con los valores clásicos (A = 3,25 mV, B = 22 mV, a = 100/s, b = 50/s) la columna oscila
  a unos 10 Hz, el ritmo alfa. Cambiar la escala de tiempo (a y b a la vez) da delta,
  theta o beta (David y Friston, 2003). Mucha entrada apaga el alfa (bloqueo del alfa al
  abrir los ojos) y poca entrada o poca inhibición da puntas lentas parecidas a una crisis.
  El modelo es una aproximación: aplicar una columna cortical a zonas profundas como el
  tálamo o el hipocampo es una simplificación para mostrar qué zonas trabajan en cada tarea.
*/
(function(G){
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const ZONAS=[
 ['pref','Corteza prefrontal'],['frontal','Lóbulo frontal'],['motorI','Corteza motora izquierda'],['motorD','Corteza motora derecha'],
 ['somI','Corteza somatosensorial izquierda'],['somD','Corteza somatosensorial derecha'],['parietal','Lóbulo parietal'],['occip','Lóbulo occipital'],
 ['temporal','Lóbulo temporal'],['auditiva','Corteza auditiva'],['broca','Área de Broca'],['wernicke','Área de Wernicke'],
 ['hipo','Hipocampo'],['amig','Amígdala'],['talamo','Tálamo'],['ganglios','Ganglios basales'],['cerebelo','Cerebelo'],['hipot','Hipotálamo'],['tronco','Tronco encefálico']];
const IDX={};ZONAS.forEach((z,i)=>IDX[z[0]]=i);
const NZ=ZONAS.length;

/* Estados: escala de tiempo k (frecuencia ≈ 10,8·k Hz con entrada media) y entrada p (impulsos/s)
   de la corteza, con los cambios de cada zona. Una zona con mucha entrada trabaja más (brilla más). */
const ESTADOS=[
 {id:0,n:'Relajado, ojos cerrados',k:1,p:205,z:{occip:[1,185],parietal:[1,195],talamo:[1,200]}},
 {id:1,n:'Ojos abiertos, mirando',k:1.9,p:280,z:{occip:[1.9,380],parietal:[1.9,330],talamo:[1.9,330]}},
 {id:2,n:'Concentrado, resolviendo un cálculo',k:2.1,p:290,z:{pref:[2.3,400],parietal:[2.1,370],frontal:[2.1,340],occip:[1.9,360],ganglios:[2,330],hipo:[1.8,300]}},
 {id:3,n:'Hablando',k:1.9,p:270,z:{broca:[2.2,400],motorI:[2.1,370],motorD:[2.1,340],auditiva:[2,350],wernicke:[2,330],cerebelo:[2,350],ganglios:[2,340],talamo:[1.9,320]}},
 {id:4,n:'Escuchando a alguien',k:1.8,p:270,z:{auditiva:[2,400],wernicke:[2,390],temporal:[1.9,350],pref:[1.9,320]}},
 {id:5,n:'Moviendo la mano derecha',k:1.9,p:270,z:{motorI:[2.4,410],somI:[2.2,380],cerebelo:[2.1,380],ganglios:[2,360],frontal:[2,330],talamo:[2,330],motorD:[1,200],somD:[1,205]}},
 {id:6,n:'Recordando algo',k:1.6,p:260,z:{hipo:[.65,390],temporal:[.7,330],pref:[.65,350],parietal:[1.9,310]}},
 {id:7,n:'Sintiendo miedo',k:2,p:290,z:{amig:[2.4,420],hipot:[2.2,400],tronco:[2.2,380],talamo:[2,350],occip:[2,350],pref:[1.6,240]}},
 {id:8,n:'Sueño profundo',k:.35,p:128,z:{talamo:[.35,126],tronco:[.5,200],hipot:[.5,220]}},
 {id:9,n:'Sueño REM (soñando)',k:.6,p:250,z:{tronco:[.8,380],occip:[.6,330],amig:[.7,360],hipo:[.6,340],motorI:[.6,140],motorD:[.6,140],pref:[.6,160]}},
 {id:10,n:'Crisis de ausencia',k:2.1,p:112,z:{tronco:[1,220],hipot:[1,220]}}
];
const AROUSAL=['amig','hipot','talamo','tronco'];

const e0=2.5,r=.56,v0=6;
const Sg=v=>2*e0/(1+Math.exp(r*(v0-v)));

function crear(P){
 const st=new Float64Array(NZ*6),pz=new Float64Array(NZ),kz=new Float64Array(NZ),ou=new Float64Array(NZ);
 const sAvg=new Float64Array(NZ),sSlow=new Float64Array(NZ),act=new Float64Array(NZ);
 let seed=7;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const gauss=()=>{let u=0,v=0;while(u===0)u=rnd();v=rnd();return Math.sqrt(-2*Math.log(u))*Math.cos(6.283185*v);};
 const CH=[['fz',['pref','frontal'],[.55,.45]],['cz',['motorI','motorD','somI','somD'],[.25,.25,.25,.25]],['o',['occip'],[1]],['t',['temporal','auditiva','wernicke'],[.5,.3,.2]]];
 const chan=CH.map(([id,zs,w])=>({id,zs:zs.map(z=>IDX[z]),w,hp:0,lp:0,v:0,cross:[],last:0,arm:false,rms:1,f:0}));
 const M={sAvg,t:0,cycles:0,phase:'Preparando',out:{fz:0,cz:0,o:0,t:0,ampFz:0,ampO:0,top:0,actTop:0,estado:ESTADOS[0].n},zonas:ZONAS,act,eeg:{},estado:ESTADOS[0],
  reset(){st.fill(0);for(let i=0;i<NZ;i++){st[i*6]=.13;st[i*6+1]=24;st[i*6+2]=12;ou[i]=0;sAvg[i]=2.5;sSlow[i]=2.5;act[i]=0;}
   chan.forEach(c=>{c.hp=0;c.lp=0;c.v=0;c.cross=[];c.arm=false;c.rms=1;c.f=0;});M.t=0;M.cycles=0;nextOut=.5;},
  step(dt){paso(dt);}};
 let nextOut=.5;
 function config(){
  const E=ESTADOS[P.estado|0]||ESTADOS[0];M.estado=E;const g=P.estimulo/100;
  for(let i=0;i<NZ;i++){const o=E.z[ZONAS[i][0]];
   const pb=E.p,kb=E.k;let p=o?o[1]:pb,k=o?o[0]:kb;
   p=pb+(p-pb)*g;                         // el estímulo escala solo lo que cambia la tarea
   const al=P.alerta/100,ar=AROUSAL.includes(ZONAS[i][0]);
   pz[i]=p*(ar?al:1+(al-1)*.3);kz[i]=k;}
 }
 const d=new Float64Array(6);
 function deriv(i,y,o,pin,A,B,a,b){
  const C=135,C1=C,C2=.8*C,C3=.25*C,C4=.25*C;
  o[0]=y[3];o[1]=y[4];o[2]=y[5];
  o[3]=A*a*Sg(y[1]-y[2])-2*a*y[3]-a*a*y[0];
  o[4]=A*a*(pin+C2*Sg(C1*y[0]))-2*a*y[4]-a*a*y[1];
  o[5]=B*b*C4*Sg(C3*y[0])-2*b*y[5]-b*b*y[2];
 }
 const y0=new Float64Array(6),y1=new Float64Array(6),k1=new Float64Array(6),k2=new Float64Array(6);
 function paso(dt){
  config();
  const A=P.A,Bb=P.B,sig=P.ruido,tau=.005,an=Math.exp(-dt/tau),bn=Math.sqrt(1-an*an);
  // acople: cada zona recibe la desviación media de las demás (excitación de largo alcance)
  let mS=0;for(let i=0;i<NZ;i++)mS+=sAvg[i]-sSlow[i];mS/=NZ;
  for(let i=0;i<NZ;i++){
   ou[i]=ou[i]*an+sig*bn*gauss();
   const a=100*kz[i],b=50*kz[i],pin=pz[i]+ou[i]+P.acople/100*120*mS;
   for(let j=0;j<6;j++)y0[j]=st[i*6+j];
   const Ak=A*kz[i],Bk=Bb*kz[i];        // A·k y B·k: la escala de tiempo cambia sin cambiar la ganancia A/a
   deriv(i,y0,k1,pin,Ak,Bk,a,b);
   for(let j=0;j<6;j++)y1[j]=y0[j]+dt*k1[j];
   deriv(i,y1,k2,pin,Ak,Bk,a,b);
   for(let j=0;j<6;j++){let v=y0[j]+dt*.5*(k1[j]+k2[j]);if(!isFinite(v))v=0;st[i*6+j]=v;}
   const s=Sg(st[i*6+1]-st[i*6+2]);sAvg[i]+=(s-sAvg[i])*Math.min(1,dt/.05);sSlow[i]+=(s-sSlow[i])*Math.min(1,dt/2);
   act[i]=clamp((sAvg[i]-3.2)/.8,0,1);
  }
  // electrodos: EEG = y1 − y2 sin la parte lenta, en µV aproximados
  chan.forEach(c=>{let v=0;c.zs.forEach((z,j)=>v+=c.w[j]*(st[z*6+1]-st[z*6+2]));
   c.hp+=(v-c.hp)*Math.min(1,dt/1.2);const x=(v-c.hp)*9;c.lp+=(x-c.lp)*Math.min(1,dt/.008);c.v=c.lp;
   c.rms+=(c.v*c.v-c.rms)*Math.min(1,dt/1.5);const th=.35*Math.sqrt(c.rms)+.3;
   if(c.v<-th)c.arm=true;
   if(c.arm&&c.v>th){c.arm=false;c.cross.push(M.t);}
   while(c.cross.length&&c.cross[0]<M.t-3)c.cross.shift();
   M.eeg[c.id]=c.v;});
  M.t+=dt;
  if(M.t>=nextOut){nextOut=M.t+.5;M.cycles++;
   const fr=c=>{const n=c.cross.length;if(n<2)return 0;return (n-1)/(c.cross[n-1]-c.cross[0]);};
   const f=chan.map(fr),amp=chan.map(c=>Math.sqrt(c.rms)*2.8);
   let best=0;for(let i=1;i<NZ;i++)if(act[i]>act[best])best=i;
   M.out={fz:f[0],cz:f[1],o:f[2],t:f[3],ampFz:amp[0],ampO:amp[2],top:best,actTop:act[best],estado:M.estado.n};
   const fo=Math.max(f[0],f[2]),b=banda(fo);M.phase=b?b.n+' · '+M.estado.n:M.estado.n;}
 }
 M.reset();
 return M;
}
function banda(f){if(!(f>0))return null;return f<4?{n:'Delta',c:'var(--blue)'}:f<8?{n:'Theta',c:'var(--mint)'}:f<13?{n:'Alfa',c:'var(--warn)'}:f<30?{n:'Beta',c:'var(--pink)'}:{n:'Gamma',c:'var(--red)'};}

G.Cerebro={ZONAS,IDX,ESTADOS,crear,banda,Sg};
})(typeof window!=='undefined'?window:globalThis);
