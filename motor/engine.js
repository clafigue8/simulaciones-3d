/*
  Motor común de simulación 3D.

  Cada área (cardiovascular, subestaciones, motor de un auto, rutinas de gimnasio…)
  es un módulo que se registra con Engine.register({...}). El motor se encarga de:
  el formulario de configuración, los perfiles, los controles en vivo, el bucle de
  tiempo real, las curvas tipo monitor, las cifras, la escena 3D base (cámara, luces,
  giro con el dedo, etiquetas) y guardar el estado.

  Un módulo define solamente:
    id, name, subtitle, lead, disclaimer
    params   { clave: {label, unit, min, max, step, dp, hint, help} }
    selects  { clave: {label, help, options:[[valor,'texto'],...]} }
    groups   [ {name, keys:[...]} ]              orden del formulario
    presets  [ {id, n, d, v:{...valores}} ]       perfiles listos
    disabled(P) -> [claves]                       controles que no aplican
    createModel(P) -> {step(dt), reset(), cycles, out, phase, ...}
    record   { clave: m => número }               lo que se guarda para las curvas
    charts   [ {title, sub, series:[{k, name, color, w, dash}], min} ]
    figures(out, P) -> [ {label, value, unit, big, tag:{text,color}} ]
    estimate(P) -> texto HTML con la estimación previa
    info(P, out) -> HTML del panel explicativo
    lessons  [ {t, q, a, from, set:{...}} ]       experimentos guiados (pregunta, prueba, explicación)
    sensors  [ {id, name, desc, service, char, parse, apply, show, demo} ]  sensores Bluetooth en vivo (opcional)
    scene(THREE, root, {clip}) -> {
      labels:[[texto,[x,y,z],clase,[foco x,y,z],zoom]],  etiquetas que llevan la cámara al órgano
      layers:[{id,name,on}], setLayer(id,on),             capas que se encienden y apagan
      cut:{label,center:[x,y,z],depth},                   corte frontal con el plano clip
      start:{t:[x,y,z],z},                                vista inicial (opcional)
      view:{w,h,cy}, zoom:[mín,máx] (opcional), setDetail(nivel), update(m, P, dt, simDt),
      select(id) -> {t, d, focus:[x,y,z], zoom, more} (opcional): ficha corta al tocar una pieza.
        Las mallas con userData.pick='id' se pueden tocar; una etiqueta con sexto valor 'id' abre la misma ficha.
        Si la página tiene #names, las etiquetas empiezan ocultas y ese botón las muestra.
        Una capa con stage:true también aparece como botón sobre la escena. }

  Utilidades compartidas (Engine.util): rng con semilla, murrayTree (árbol fractal que
  cumple la ley de Murray r³ = r1³ + r2³ con los ángulos óptimos de bifurcación) y
  segMesh (dibuja miles de segmentos con una sola malla instanciada). Sirven igual para
  vasos sanguíneos, cables de una subestación, raíces, rayos o ramas de un circuito.
*/
(function(){
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const fmt=(v,d)=>Number(v).toFixed(d).replace('.',',');
const MODS={},order=[];
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const css=getComputedStyle(document.documentElement);
const col=v=>v&&v.startsWith('var(')?css.getPropertyValue(v.slice(4,-1)).trim():v;

let mod=null,P={},base={},m=null,speed=1,running=true,started=false,scene3d=null,draftPid='';
const LVL=['bajo','medio','alto'],LVN={bajo:'Bajo',medio:'Medio',alto:'Alto'};
let detail=(innerWidth>=900&&!/iPhone|iPad|Android/.test(navigator.userAgent))?'alto':'medio';
const WIN=4,N=1100,DT=.0005;
let buf={t:new Float32Array(N)},bi=0,lastRec=-1,simT=0,lastCycle=-1;

/* ---------- utilidades fractales ---------- */
function rng(seed){let a=seed>>>0||1;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function murrayTree(T,o){
 const R=rng(o.seed||1),nodes=[],perp=new T.Vector3(),tmp=new T.Vector3();
 const inside=p=>{if(!o.bounds)return true;const c=o.bounds.c,s=o.bounds.s;return((p.x-c.x)/s.x)**2+((p.y-c.y)/s.y)**2+((p.z-c.z)/s.z)**2<=1;};
 const root={a:o.root.clone(),dir:o.dir.clone().normalize(),r:o.r,len:o.len,d:0,roll:R()*6.28,parent:null,kids:[]};
 root.b=root.a.clone().addScaledVector(root.dir,root.len);
 const q=[root];
 while(q.length){const n=q.shift();nodes.push(n);if(n.d>=o.depth)continue;
  const al=(o.asym||[.4,.5])[0]+R()*((o.asym||[.4,.5])[1]-(o.asym||[.4,.5])[0]);
  const r1=n.r*Math.cbrt(al),r2=n.r*Math.cbrt(1-al);            // ley de Murray
  const c1=clamp((n.r**4+r1**4-r2**4)/(2*n.r**2*r1**2),-1,1),c2=clamp((n.r**4+r2**4-r1**4)/(2*n.r**2*r2**2),-1,1);
  const th=[Math.acos(c1),-Math.acos(c2)],rr=[r1,r2];
  perp.set(1,0,0);if(Math.abs(n.dir.x)>.9)perp.set(0,1,0);perp.cross(n.dir).normalize().applyAxisAngle(n.dir,n.roll);
  for(let k=0;k<2;k++){
   const dir=n.dir.clone().multiplyScalar(Math.cos(th[k])).addScaledVector(perp,Math.sin(th[k]));
   dir.x+=(R()-.5)*.25;dir.y+=(R()-.5)*.25;dir.z+=(R()-.5)*.25;dir.normalize();
   const len=n.len*(rr[k]/n.r)*(o.lenRatio||1.05)*(.85+R()*.3);
   tmp.copy(n.b).addScaledVector(dir,len);
   if(!inside(tmp)&&o.bounds){dir.lerp(o.bounds.c.clone().sub(n.b).normalize(),.65).normalize();}
   const c={a:n.b.clone(),dir,r:rr[k],len,d:n.d+1,roll:n.roll+Math.PI/2+(R()-.5)*.6,parent:n,kids:[]};
   c.b=c.a.clone().addScaledVector(dir,len);n.kids.push(c);q.push(c);}
 }
 nodes.forEach((n,i)=>n.i=i);
 const upTo=[];nodes.forEach(n=>{upTo[n.d]=n.i+1;});
 return{nodes,upTo,root,
  leaf(maxD,rnd){let n=root;while(n.d<maxD&&n.kids.length){const k=n.kids;n=rnd()<(k[0].r**3/(k[0].r**3+k[1].r**3))?k[0]:k[1];}return n;},
  near(p,maxD){let best=null,bd=1e9;const lim=upTo[Math.min(maxD,upTo.length-1)];for(let i=0;i<lim;i++){const n=nodes[i];if(n.d!==maxD&&n.kids.length)continue;const dd=n.b.distanceToSquared(p);if(dd<bd){bd=dd;best=n;}}return best;},
  chain(n){const c=[];while(n){c.unshift(n);n=n.parent;}return c;}};
}
function segMesh(T,segs,mat,radial){
 const g=new T.CylinderGeometry(.82,1,1,radial||7,1,true);g.translate(0,.5,0);
 const mesh=new T.InstancedMesh(g,mat,segs.length),Y=new T.Vector3(0,1,0),qt=new T.Quaternion(),sc=new T.Vector3(),mx=new T.Matrix4(),d=new T.Vector3();
 segs.forEach((s,i)=>{d.subVectors(s.b,s.a);const l=d.length();qt.setFromUnitVectors(Y,d.divideScalar(l||1));sc.set(s.r,l*1.04,s.r);mx.compose(s.a,qt,sc);mesh.setMatrixAt(i,mx);mesh.setColorAt(i,new T.Color(1,1,1));});
 mesh.instanceMatrix.needsUpdate=true;return mesh;
}

function register(def){MODS[def.id]=def;order.push(def.id);}
const nameOf=id=>(mod.presets.find(p=>p.id===id)||{n:'Personalizado'}).n;
const keys=()=>Object.keys(mod.params);

/* ---------- simulación ---------- */
function resetSim(){
 m.reset();simT=0;lastRec=-1;bi=0;buf={t:new Float32Array(N)};
 Object.keys(mod.record).forEach(k=>buf[k]=new Float32Array(N));lastCycle=-1;
 warm(6);
}
function tick(h){
 m.step(h);simT+=h;
 if(simT-lastRec>=.004){lastRec=simT;buf.t[bi]=simT;for(const k in mod.record)buf[k][bi]=mod.record[k](m);bi=(bi+1)%N;}
}
function warm(sec){const n=Math.round(sec/DT);for(let i=0;i<n;i++)tick(DT);}

/* ---------- cifras y panel explicativo ---------- */
function renderFigs(force){
 if(!m.out||(!force&&m.cycles===lastCycle))return;lastCycle=m.cycles;
 $('figs').innerHTML=mod.figures(m.out,P).map(f=>`<div class="fig${f.big?' big':''}"><span>${f.label}</span><b>${f.value}</b>${f.tag?`<span class="tg" style="color:${f.tag.color}">${f.tag.text}</span>`:`<span>${f.unit||''}</span>`}</div>`).join('');
 $('info').innerHTML=mod.info(P,m.out);
}

/* ---------- curvas ---------- */
const charts=[];
function buildCharts(){
 $('charts').innerHTML=mod.charts.map((c,i)=>`<div class="chead"><h3>${c.title}</h3><small>${c.sub}</small></div><div class="ch"><canvas id="ch${i}"></canvas></div>`).join('');
 charts.length=0;mod.charts.forEach((c,i)=>charts.push({def:c,cv:$('ch'+i),ymax:c.min||100}));
}
function nice(x){const e=Math.pow(10,Math.floor(Math.log10(x))),f=x/e;return (f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*e;}
function drawChart(ch){
 const cv=ch.cv,r=cv.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);
 const w=Math.max(1,r.width),h=Math.max(1,r.height);
 if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d);}
 const ctx=cv.getContext('2d');ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);
 const t0=simT-WIN;let mx=0;
 let ymin=0,ymax,stp;
 if(ch.def.range){[ymin,ymax]=ch.def.range;stp=ch.def.step||nice((ymax-ymin)/4);}
 else{for(const s of ch.def.series)for(let i=0;i<N;i++)if(buf.t[i]>=t0&&buf[s.k][i]>mx)mx=buf[s.k][i];
  const target=Math.max(ch.def.min||10,mx*1.12);ch.ymax+=(target-ch.ymax)*.06;stp=nice(ch.ymax/4);ymax=Math.ceil(ch.ymax/stp)*stp;}
 const L=36,R=8,T=8,B=8,pw=w-L-R,ph=h-T-B,Y=v=>T+ph*(1-(v-ymin)/(ymax-ymin));
 ctx.font='13px Inter, system-ui, sans-serif';ctx.textBaseline='middle';
 for(let v=Math.ceil(ymin/stp)*stp;v<=ymax+1e-9;v+=stp){const y=Y(v);ctx.strokeStyle=col('var(--line)');ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(L,y);ctx.lineTo(w-R,y);ctx.stroke();ctx.fillStyle=col('var(--mute)');ctx.textAlign='right';ctx.fillText(ch.def.dp?fmt(v,ch.def.dp):Math.round(v),L-6,y);}
 const ends=[];
 for(const s of ch.def.series){
  if(s.when&&!s.when())continue;
  const a=buf[s.k],c=col(s.color);ctx.strokeStyle=c;ctx.lineWidth=s.w||2;ctx.setLineDash(s.dash||[]);ctx.beginPath();let first=true,lx=0,ly=0;
  for(let k=0;k<N;k++){const i=(bi+k)%N,t=buf.t[i];if(t<t0||t===0)continue;const x=L+pw*(t-t0)/WIN,y=Y(clamp(a[i],ymin-(ymax-ymin)*.02,ymax+(ymax-ymin)*.02));if(first){ctx.moveTo(x,y);first=false;}else ctx.lineTo(x,y);lx=x;ly=y;}
  ctx.stroke();ctx.setLineDash([]);
  if(!first){ctx.fillStyle=c;ctx.beginPath();ctx.arc(lx,ly,3.5,0,7);ctx.fill();ends.push({s,c,y:ly,v:a[(bi-1+N)%N]});}
 }
 const used=[];
 for(const e of ends){let y=clamp(e.y-14,T+8,h-B-8);for(const u of used)if(Math.abs(u-y)<18)y=u+(y<u?-18:18);y=clamp(y,T+8,h-B-8);used.push(y);
  const txt=e.s.name+(e.s.noval?'':' '+(ch.def.dp?fmt(e.v,ch.def.dp):Math.round(e.v)));ctx.textAlign='right';const tw=ctx.measureText(txt).width;ctx.fillStyle='rgba(18,10,14,.78)';ctx.fillRect(w-R-tw-16,y-10,tw+10,20);ctx.fillStyle=e.c;ctx.fillText(txt,w-R-11,y);}
}

/* ---------- controles en vivo ---------- */
function buildControls(){
 const chips=pfx=>mod.presets.map(p=>`<button type="button" class="chip" data-p="${p.id}" aria-pressed="false">${p.n}</button>`).join('');
 $('liveChips').innerHTML=chips('l');$('setChips').innerHTML=chips('s');
 $('sliders').innerHTML=keys().map(k=>{const d=mod.params[k];return `<div class="ctl"><label for="s_${k}">${d.label}<output id="o_${k}"></output></label><input type="range" id="s_${k}" min="${d.min}" max="${d.max}" step="${d.step}"><small>${d.hint||''}</small></div>`;}).join('')+
  Object.keys(mod.selects||{}).map(k=>{const d=mod.selects[k];return `<div class="ctl"><label for="l_${k}">${d.label}</label><div class="inp"><select id="l_${k}">${d.options.map(o=>`<option value="${o[0]}">${o[1]}</option>`).join('')}</select></div></div>`;}).join('');
 keys().forEach(k=>$('s_'+k).addEventListener('input',e=>{P[k]=+e.target.value;custom();showVal(k);}));
 Object.keys(mod.selects||{}).forEach(k=>$('l_'+k).addEventListener('change',e=>{P[k]=+e.target.value;custom();syncControls();}));
 $('fgroups').innerHTML=mod.groups.map(g=>`<fieldset><legend>${g.name}</legend><div class="fgrid">${g.keys.map(k=>{
  if(mod.params[k]){const d=mod.params[k];return `<label class="f"><span>${d.label}</span><div class="inp"><input id="f_${k}" type="number" inputmode="decimal" step="${d.step}" min="${d.min}" max="${d.max}"><i>${d.unit}</i></div><em>${d.help||''}</em></label>`;}
  const d=mod.selects[k];return `<label class="f"><span>${d.label}</span><select id="f_${k}">${d.options.map(o=>`<option value="${o[0]}">${o[1]}</option>`).join('')}</select><em>${d.help||''}</em></label>`;}).join('')}</div></fieldset>`).join('');
}
function relock(){for(const id in live.vals){const s=(mod.sensors||[]).find(x=>x.id===id);if(s&&s.apply)s.apply(live.vals[id],P,live);}}
function custom(){P.pid='';markChips();$('mSub').textContent=mod.subtitle+' · Personalizado';save();renderFigs(true);}
function showVal(k){const d=mod.params[k],el=$('s_'+k);el.value=P[k];el.style.setProperty('--p',(100*(P[k]-d.min)/(d.max-d.min))+'%');$('o_'+k).textContent=fmt(P[k],d.dp||0)+' '+d.unit;}
function syncControls(){
 keys().forEach(showVal);Object.keys(mod.selects||{}).forEach(k=>$('l_'+k).value=P[k]);
 const off=mod.disabled?mod.disabled(P):[];keys().forEach(k=>{const el=$('s_'+k);el.disabled=off.includes(k)||!!live.lock[k];el.closest('.ctl').style.opacity=off.includes(k)?.45:1;});
}
function markChips(){document.querySelectorAll('#liveChips .chip').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.p===P.pid)));}
function applyPreset(p){Object.assign(P,p.v,{pid:p.id});relock();$('mSub').textContent=mod.subtitle+' · '+p.n;syncControls();markChips();save();renderFigs(true);}

/* ---------- formulario de configuración ---------- */
function formKeys(){return mod.groups.flatMap(g=>g.keys);}
function fillForm(o){formKeys().forEach(k=>{$('f_'+k).value=o[k];});setChipSel(o.pid);estimate();}
function setChipSel(id){draftPid=id||'';document.querySelectorAll('#setChips .chip').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.p===draftPid)));const p=mod.presets.find(x=>x.id===draftPid);$('pdesc').textContent=p?p.d:'Valores personalizados.';}
function readForm(){const o={pid:draftPid};let ok=true;formKeys().forEach(k=>{const el=$('f_'+k);
 if(!mod.params[k]){o[k]=+el.value;return;}
 const d=mod.params[k],v=parseFloat(String(el.value).replace(',','.')),bad=!(v>=d.min&&v<=d.max);el.parentElement.classList.toggle('bad',bad);if(bad)ok=false;o[k]=bad?clamp(isNaN(v)?P[k]:v,d.min,d.max):v;});return{o,ok};}
function estimate(){const {o,ok}=readForm();$('est').innerHTML=(ok?'':'<span style="color:var(--warn)">Hay valores fuera de rango; se ajustarán al límite. </span>')+mod.estimate(o);}
function openCfg(){fillForm(P);$('dlg').classList.add('on');setTimeout(()=>{const f=$('fgroups').querySelector('input');if(f)f.focus({preventScroll:true});},60);}
function closeCfg(){$('dlg').classList.remove('on');$('cfgBtn').focus({preventScroll:true});}

/* ---------- guardar ---------- */
function save(){try{localStorage.setItem('sim3d:'+mod.id,JSON.stringify(P));}catch(e){}}

/* ---------- escena 3D base ---------- */
function build3D(){
 if(!window.THREE)throw new Error('sin three');
 const T=THREE,cv=$('gl'),stage=cv.parentElement;
 const ren=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true});
 ren.setPixelRatio(Math.min(devicePixelRatio||1,2));ren.outputEncoding=T.sRGBEncoding;ren.toneMapping=T.ACESFilmicToneMapping;ren.toneMappingExposure=1.08;
 ren.localClippingEnabled=true;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.1,100);
 scene.add(new T.HemisphereLight(0xffe6ea,0x24070f,.7));
 const key=new T.DirectionalLight(0xffffff,1.8);key.position.set(3,4,6);scene.add(key);
 const rim=new T.DirectionalLight(0xff5a6c,1.6);rim.position.set(-5,2,-5);scene.add(rim);
 const fill=new T.DirectionalLight(0x8fa8ff,.5);fill.position.set(-4,-3,4);scene.add(fill);
 const root=new T.Group();scene.add(root);
 // luz de estudio para reflejos realistas
 try{const pm=new T.PMREMGenerator(ren),es=new T.Scene();
  const sg=new T.SphereGeometry(20,32,16),cs=[],pos=sg.attributes.position;for(let i=0;i<pos.count;i++){const y=pos.getY(i)/20;const c=new T.Color().setRGB(.08+.3*Math.max(0,y),.05+.26*Math.max(0,y),.06+.26*Math.max(0,y));cs.push(c.r,c.g,c.b);}
  sg.setAttribute('color',new T.Float32BufferAttribute(cs,3));es.add(new T.Mesh(sg,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide})));
  [[6,8,6,4,1.6],[-8,3,-4,3,.8],[0,-6,8,5,.3],[-5,6,7,2.2,2.2],[7,1,3,1.4,1.8]].forEach(([x,y,z,w,k])=>{const pl=new T.Mesh(new T.PlaneGeometry(w,w*1.6),new T.MeshBasicMaterial({color:new T.Color(k*1.6,k*1.5,k*1.5),side:T.DoubleSide}));pl.position.set(x,y,z);pl.lookAt(0,0,0);es.add(pl);});
  scene.environment=pm.fromScene(es,.04).texture;pm.dispose();}catch(e){}
 const clip=new T.Plane(new T.Vector3(0,0,-1),1e3);
 const S=mod.scene(T,root,{clip});
 S.setDetail?.(detail);
 const vw=S.view||{w:3,h:3,cy:0},ZL=S.zoom||[.3,1.6];   // un módulo puede pedir más acercamiento (zoom:[mín,máx])

 // capas y corte
 const lay=S.layers||[];
 $('layers').innerHTML=lay.map(l=>`<button type="button" class="chip" data-l="${l.id}" aria-pressed="${l.on!==false}">${l.name}</button>`).join('');
 const cutBox=$('cutBox');cutBox.hidden=!S.cut;let cutV=0;
 if(S.cut){$('cutLab').textContent=S.cut.label;$('cut').oninput=e=>{cutV=+e.target.value/100;$('cutO').textContent=Math.round(cutV*100)+' %';e.target.style.setProperty('--p',(cutV*100)+'%');};}

 // capas que también van como botón sobre la escena
 const sb=document.querySelector('.stage .sbar');
 lay.filter(l=>l.stage).forEach(l=>{const b=document.createElement('button');b.type='button';b.className='btn';b.dataset.sl=l.id;b.textContent=l.short||l.name;b.setAttribute('aria-pressed',String(l.on!==false));sb?.prepend(b);});
 const syncLay=(id,on)=>document.querySelectorAll(`[data-l="${id}"],[data-sl="${id}"]`).forEach(x=>x.setAttribute('aria-pressed',String(on)));
 $('layers').onclick=e=>{const b=e.target.closest('.chip');if(!b)return;const on=b.getAttribute('aria-pressed')!=='true';syncLay(b.dataset.l,on);S.setLayer(b.dataset.l,on);};
 sb?.addEventListener('click',e=>{const b=e.target.closest('[data-sl]');if(!b)return;const on=b.getAttribute('aria-pressed')!=='true';syncLay(b.dataset.sl,on);S.setLayer(b.dataset.sl,on);});

 // etiquetas que llevan la cámara al órgano (ocultas si la página tiene el botón Nombres)
 S.labels=S.labels||[];
 $('labels').innerHTML=S.labels.map((l,i)=>`<button type="button" class="lab ${l[2]||''}" id="lb${i}" data-i="${i}">${l[0]}</button>`).join('');
 const nb=$('names');
 if(nb){const setN=on=>{$('labels').hidden=!on;nb.setAttribute('aria-pressed',String(on));};setN(false);nb.onclick=()=>setN($('labels').hidden);}
 const labV=S.labels.map(l=>new T.Vector3(...l[1])),tmp=new T.Vector3(),tmp2=new T.Vector3();

 // cámara cinematográfica con amortiguación
 const home=new T.Vector3(0,vw.cy,0);
 const C={ry:-1.1,rx:.25,z:2.1,t:home.clone()},G={ry:.35,rx:.08,z:1,t:home.clone()};
 if(reduce){Object.assign(C,{ry:G.ry,rx:G.rx,z:1});}
 let focused=false;
 function focusOn(i){const f=S.labels[i][3]||S.labels[i][1];G.t.set(...f);G.z=S.labels[i][4]||.5;focused=true;$('home').hidden=false;}
 function goHome(){G.t.copy(home);G.z=1;focused=false;$('home').hidden=true;}
 if(S.start){G.t.set(...S.start.t);G.z=S.start.z;C.t.copy(G.t);$('home').hidden=false;}
 // ficha corta al tocar una pieza o una etiqueta
 const card=$('pcard');
 function showCard(id){
  const r=id&&S.select?S.select(id):null;if(S.select&&!id)S.select(null);
  if(!card)return r;
  if(!r){card.hidden=true;return null;}
  $('pcT').textContent=r.t;$('pcX').textContent=r.d;$('pcMore').hidden=!r.more;card.hidden=false;
  if(r.focus){G.t.set(...r.focus);G.z=r.zoom||G.z;focused=true;$('home').hidden=false;}
  return r;}
 if(card){$('pcClose').onclick=()=>showCard(null);
  $('pcMore').onclick=()=>{renderFigs(true);setSide(true);setTimeout(()=>$('info').scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'}),reduce?0:340);};}
 $('labels').onclick=e=>{const b=e.target.closest('.lab');if(!b)return;const l=S.labels[+b.dataset.i];if(l[5]&&showCard(l[5]))return;focusOn(+b.dataset.i);};
 $('home').onclick=()=>{goHome();if(card&&!card.hidden)showCard(null);};
 const picks=[];root.traverse(o=>{if(o.userData&&o.userData.pick)picks.push(o);});
 const ray=new T.Raycaster(),ndc=new T.Vector2();let tap=null;
 cv.addEventListener('pointerdown',e=>{tap={x:e.clientX,y:e.clientY,t:performance.now()};});
 cv.addEventListener('pointerup',e=>{if(!tap||!S.select)return;const mv=Math.hypot(e.clientX-tap.x,e.clientY-tap.y),dur=performance.now()-tap.t;tap=null;if(mv>8||dur>450)return;
  const r=cv.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ndc,cam);
  const hit=ray.intersectObjects(picks.filter(o=>{let v=o;while(v){if(!v.visible)return false;v=v.parent;}return true;}),false).find(h=>!h.object.material||!h.object.material.clippingPlanes||!h.object.material.clippingPlanes.length||h.object.material.clippingPlanes.every(pl=>pl.distanceToPoint(h.point)>=0));
  const u=hit&&hit.object.userData.pick;showCard(typeof u==='function'?u(hit):u||null);});
 const ptr=new Map();let drag=null,pinch=null;
 cv.addEventListener('pointerdown',e=>{ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(ptr.size===1)drag={x:e.clientX,y:e.clientY,ry:G.ry,rx:G.rx};
  if(ptr.size===2){const [a,b]=[...ptr.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),z:G.z};drag=null;}});
 addEventListener('pointermove',e=>{if(!ptr.has(e.pointerId))return;ptr.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&ptr.size>=2){const [a,b]=[...ptr.values()];G.z=clamp(pinch.z*pinch.d/Math.max(20,Math.hypot(a.x-b.x,a.y-b.y)),ZL[0],ZL[1]);}
  else if(drag){G.ry=drag.ry+(e.clientX-drag.x)*.008;G.rx=clamp(drag.rx+(e.clientY-drag.y)*.004,-.6,.6);}});
 const up=e=>{ptr.delete(e.pointerId);if(ptr.size<2)pinch=null;if(ptr.size===0)drag=null;};
 addEventListener('pointerup',up);addEventListener('pointercancel',up);
 cv.addEventListener('wheel',e=>{if(!(e.ctrlKey||document.body.classList.contains('xp')))return;e.preventDefault();G.z=clamp(G.z*Math.exp(e.deltaY*.0015),ZL[0],ZL[1]);},{passive:false});
 $('zin').onclick=()=>{G.z=clamp(G.z*.75,ZL[0],ZL[1]);};$('zout').onclick=()=>{G.z=clamp(G.z/.75,ZL[0],ZL[1]);};
 $('xp').onclick=()=>{const on=!document.body.classList.contains('xp');document.body.classList.toggle('xp',on);if($('xp').classList.contains('ic')){$('xp').textContent=on?'✕':'⤢';$('xp').setAttribute('aria-label',on?'Salir de pantalla completa':'Pantalla completa');}else $('xp').textContent=on?'Cerrar':'Ampliar';$('xp').setAttribute('aria-pressed',String(on));};

 let baseDist=10;
 function resize(){const r=cv.getBoundingClientRect(),w=Math.max(1,r.width),h=Math.max(1,r.height);ren.setSize(w,h,false);cam.aspect=w/h;
  const t=Math.tan(cam.fov*Math.PI/360);baseDist=Math.max(vw.h/t,vw.w/(t*cam.aspect))+1.2;cam.updateProjectionMatrix();}
 const ro=new ResizeObserver(resize);ro.observe(cv);resize();
 return{setDetail:l=>S.setDetail?.(l),update(dt,sdt){
  if(!drag&&!pinch&&!reduce&&!focused)G.ry+=dt*.08;
  const k=1-Math.exp(-dt*(reduce?30:4.5));
  C.ry+=(G.ry-C.ry)*k;C.rx+=(G.rx-C.rx)*k;C.z+=(G.z-C.z)*k;C.t.lerp(G.t,k);
  root.rotation.set(C.rx,C.ry,0);root.updateMatrix();
  tmp.copy(C.t).applyEuler(root.rotation);root.position.copy(tmp).negate();
  cam.position.set(0,0,baseDist*C.z);cam.lookAt(0,0,0);
  const nr=clamp(baseDist*C.z*.02,.0004,.1);if(Math.abs(nr-cam.near)>nr*.05){cam.near=nr;cam.far=Math.max(100,baseDist*4);cam.updateProjectionMatrix();}
  root.updateMatrixWorld();
  if(S.cut){tmp2.set(...S.cut.center).applyMatrix4(root.matrixWorld);clip.constant=cutV<=0?1e3:tmp2.z+S.cut.depth*(1-2*cutV);}
  S.update(m,P,dt,sdt);ren.render(scene,cam);
  const r=cv.getBoundingClientRect();
  labV.forEach((w,i)=>{tmp.copy(w).applyMatrix4(root.matrixWorld).project(cam);const el=$('lb'+i);const x=(tmp.x+1)/2*r.width,y=(1-tmp.y)/2*r.height;el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;el.style.opacity=(tmp.z<1&&x>-40&&x<r.width+40&&y>-20&&y<r.height+20)?1:0;});
 }};
}

/* ---------- experimentos guiados ---------- */
function buildLessons(){
 const L=mod.lessons||[];$('lessonsBox').hidden=!L.length;
 $('lessons').innerHTML=L.map((l,i)=>`<div class="les"><h3>${l.t}</h3><p>${l.q}</p><div class="row2"><button type="button" class="btn" data-x="${i}">Probar</button></div><details><summary>Qué pasa y por qué</summary><p>${l.a}</p></details></div>`).join('');
 $('lessons').onclick=e=>{const b=e.target.closest('[data-x]');if(!b)return;const l=L[+b.dataset.x];const p=mod.presets.find(x=>x.id===(l.from||mod.presets[0].id));
  const dsel={};for(const k in (mod.selects||{}))dsel[k]=mod.selects[k].options[0][0];Object.assign(P,dsel,p.v,l.set,{pid:''});relock();$('mSub').textContent=mod.subtitle+' · Experimento: '+l.t;syncControls();markChips();save();renderFigs(true);
  b.textContent='Aplicado';setTimeout(()=>{b.textContent='Probar';},1600);};
}

/* ---------- sensores en vivo (Bluetooth) ---------- */
/* Un módulo puede declarar sensors:[{id,name,desc,service,char,parse(dataView,live)->valores,
   apply(valores,P,live)->[claves de P que cambió], show(valores)->texto, demo:{ms, gen(t,live)->DataView}}].
   El motor se conecta por Web Bluetooth (o corre la demostración), pasa cada paquete por parse,
   aplica los valores al modelo y bloquea los controles que maneja el sensor mientras esté conectado.
   live.push(id,muestras) y live.next(id) sirven para señales rápidas, como un ECG real. */
const live={on:{},vals:{},lock:{},q:{},last:{},
 has:id=>!!live.on[id],
 push(id,arr){const q=live.q[id]||(live.q[id]=[]);for(const v of arr)q.push(v);if(q.length>120)q.splice(0,q.length-60);},
 next(id){const q=live.q[id];if(!live.on[id])return NaN;if(q&&q.length)live.last[id]=q.shift();return live.last[id]??NaN;}};
function lockKey(k,owner){const el=$('s_'+k);if(!el)return;if(owner)live.lock[k]=owner;else delete live.lock[k];
 el.disabled=!!owner;el.closest('.ctl').classList.toggle('livectl',!!owner);}
function feed(s,v){
 live.vals[s.id]=v;const ch=(s.apply?s.apply(v,P,live):null)||[];
 ch.forEach(k=>{const d=mod.params[k];if(!d)return;P[k]=clamp(+(Math.round(P[k]/d.step)*d.step).toFixed(4),d.min,d.max);if(live.lock[k]!==s.id)lockKey(k,s.id);showVal(k);});
 if(ch.length){P.pid='';markChips();$('mSub').textContent=mod.subtitle+' · Sensores en vivo';renderFigs(true);}
 const el=$('sv_'+s.id);if(el)el.textContent=s.show(v,P);
}
function sensUI(s,state,msg){
 if(msg!=null){const el=$('sv_'+s.id);if(el)el.textContent=msg;}
 const box=document.querySelector(`.sens[data-s="${s.id}"]`);if(!box)return;
 box.classList.toggle('on',state!=='off');
 const c=box.querySelector('[data-c]'),d=box.querySelector('[data-d]');
 if(c){c.textContent=state==='bt'?'Desconectar':'Conectar';c.disabled=state==='demo'||!navigator.bluetooth;}
 if(d){d.textContent=state==='demo'?'Detener demostración':'Demostración';d.disabled=state==='bt';}
}
function stopSensor(s,msg){
 const st=live.on[s.id];if(st){delete live.on[s.id];try{st.stop();}catch(e){}}
 delete live.vals[s.id];delete live.q[s.id];delete live.last[s.id];
 Object.keys(live.lock).forEach(k=>{if(live.lock[k]===s.id)lockKey(k,null);});
 syncControls();save();sensUI(s,'off',msg||'Sin conectar');
}
async function connectSensor(s){
 if(live.on[s.id]){stopSensor(s);return;}
 sensUI(s,'bt','Elige tu sensor en la ventana del navegador…');
 try{
  const dev=await navigator.bluetooth.requestDevice({filters:[{services:[s.service]}],optionalServices:s.optional||[]});
  $('sv_'+s.id).textContent='Conectando…';
  const gatt=await dev.gatt.connect(),svc=await gatt.getPrimaryService(s.service),ch=await svc.getCharacteristic(s.char);
  const h=e=>{try{const v=s.parse(e.target.value,live);if(v)feed(s,v);}catch(err){console.error(err);}};
  const gone=()=>stopSensor(s,'El sensor se desconectó.');
  ch.addEventListener('characteristicvaluechanged',h);dev.addEventListener('gattserverdisconnected',gone);
  live.on[s.id]={stop(){dev.removeEventListener('gattserverdisconnected',gone);ch.removeEventListener('characteristicvaluechanged',h);if(gatt.connected)gatt.disconnect();}};
  await ch.startNotifications();
  sensUI(s,'bt',s.wait||'Conectado. Esperando datos…');
 }catch(err){
  if(live.on[s.id]){const st=live.on[s.id];delete live.on[s.id];try{st.stop();}catch(e){}}
  sensUI(s,'off',err&&err.name==='NotFoundError'?'No se eligió ningún sensor.':'No se pudo conectar. Revisa que el sensor esté encendido y cerca.');
 }
}
function demoSensor(s){
 if(live.on[s.id]){stopSensor(s);return;}
 const t0=performance.now();
 const iv=setInterval(()=>{try{const v=s.parse(s.demo.gen((performance.now()-t0)/1000,live),live);if(v)feed(s,v);}catch(e){console.error(e);}},s.demo.ms);
 live.on[s.id]={demo:true,stop(){clearInterval(iv);}};
 sensUI(s,'demo','Demostración: datos simulados, sin sensor real.');
}
function buildSensors(){
 const S=mod.sensors||[],box=$('sensBox');if(!box)return;box.hidden=!S.length;const sb=$('sensBtn');if(sb){sb.hidden=!S.length;sb.onclick=()=>{setSide(true);setTimeout(()=>box.scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'}),reduce?0:340);};}if(!S.length)return;
 const bt=!!navigator.bluetooth;
 $('sensNote').textContent=bt?'Los datos de los sensores se quedan en este dispositivo; la página no los envía a ningún lado.'
  :'Este navegador no deja que las páginas usen Bluetooth. En iPhone, Safari y Chrome no lo permiten: abre esta página en un navegador con Web Bluetooth, como Bluefy, o en Chrome en Android o en la computadora. Mientras tanto, prueba las demostraciones.';
 $('sensList').innerHTML=S.map(s=>`<div class="sens" data-s="${s.id}"><h3>${s.name}</h3><p>${s.desc}</p><p class="sv" id="sv_${s.id}" aria-live="polite">Sin conectar</p><div class="row2"><button type="button" class="btn" data-c="${s.id}"${bt?'':' disabled'}>Conectar</button>${s.demo?`<button type="button" class="btn" data-d="${s.id}">Demostración</button>`:''}</div></div>`).join('');
 $('sensList').onclick=e=>{const c=e.target.closest('[data-c]'),d=e.target.closest('[data-d]');
  if(c)connectSensor(S.find(x=>x.id===c.dataset.c));if(d)demoSensor(S.find(x=>x.id===d.dataset.d));};
}

/* ---------- panel lateral / hoja inferior ---------- */
function setSide(on){const sd=$('side');if(!sd)return;sd.classList.toggle('open',on);const g=$('grab');if(g)g.setAttribute('aria-expanded',String(on));}
function buildSide(){const g=$('grab'),sd=$('side');if(!g||!sd)return;
 g.onclick=()=>setSide(!sd.classList.contains('open'));
 let y0=null;g.addEventListener('touchstart',e=>{y0=e.touches[0].clientY;},{passive:true});
 g.addEventListener('touchend',e=>{if(y0==null)return;const dy=e.changedTouches[0].clientY-y0;y0=null;if(Math.abs(dy)>30)setSide(dy<0);},{passive:true});}

/* ---------- bucle ---------- */
let last=0;
function frame(now){
 const dt=Math.min(.05,(now-last)/1000||0);last=now;
 const sdt=running?dt*speed:0;
 if(sdt>0){const n=Math.ceil(sdt/DT),h=sdt/n;for(let i=0;i<n;i++)tick(h);}
 renderFigs(false);charts.forEach(drawChart);
 $('phase').textContent=running?m.phase:'En pausa';
 if(scene3d){try{scene3d.update(dt,sdt);}catch(e){console.error(e);scene3d=null;$('err').style.display='grid';}}
 requestAnimationFrame(frame);
}
function togglePlay(){running=!running;const b=$('play');if(b.classList.contains('ic')){b.textContent=running?'❚❚':'▶';b.setAttribute('aria-label',running?'Pausar':'Reanudar');}else b.textContent=running?'Pausar':'Reanudar';b.setAttribute('aria-pressed',String(!running));}

/* ---------- arranque ---------- */
function start(id,d){
 mod=MODS[id];d=d||{};
 $('mTitle').textContent=mod.name;$('dLead').textContent=mod.lead;$('disc').textContent=mod.disclaimer;$('cfgBtn').textContent=document.body.classList.contains('app')?'Simular':(mod.cfgLabel||'Configurar');
 $('mods').innerHTML='<span>Módulos:</span>'+order.map(k=>`<button type="button" class="mod" data-m="${k}" aria-pressed="${k===id}">${MODS[k].short||MODS[k].name}</button>`).join('');
 P=Object.assign({},mod.presets[0].v,{pid:mod.presets[0].id});
 Object.keys(mod.selects||{}).forEach(k=>{if(P[k]==null)P[k]=+mod.selects[k].options[0][0];});
 let saved=null;try{saved=JSON.parse(localStorage.getItem('sim3d:'+id)||'null');}catch(e){}
 const src=d.P||saved;if(src&&typeof src==='object')Object.keys(P).forEach(k=>{if(typeof src[k]===typeof P[k])P[k]=src[k];});
 try{const dl=localStorage.getItem('sim3d:detalle');if(LVL.includes(dl))detail=dl;}catch(e){}
 if(LVL.includes(d.detail))detail=d.detail;$('det').textContent='Detalle: '+LVN[detail];
 base=Object.assign({},d.base||P);if(d.speed)speed=d.speed;started=!!d.started;
 $('slow').setAttribute('aria-pressed',String(speed!==1));
 $('mSub').textContent=mod.subtitle+' · '+nameOf(P.pid);
 m=mod.createModel(P);buildControls();buildCharts();buildLessons();buildSensors();buildSide();resetSim();syncControls();markChips();renderFigs(true);

 $('liveChips').addEventListener('click',e=>{const b=e.target.closest('.chip');if(b)applyPreset(mod.presets.find(x=>x.id===b.dataset.p));});
 $('setChips').addEventListener('click',e=>{const b=e.target.closest('.chip');if(!b)return;const p=mod.presets.find(x=>x.id===b.dataset.p);formKeys().forEach(k=>{if(p.v[k]!=null)$('f_'+k).value=p.v[k];});setChipSel(p.id);estimate();});
 $('setup').addEventListener('input',e=>{if(e.target.matches('input'))setChipSel('');estimate();});
 $('setup').addEventListener('change',e=>{if(e.target.matches('select'))estimate();});
 $('cfgBtn').addEventListener('click',openCfg);
 $('dCancel').addEventListener('click',()=>{started=true;closeCfg();});
 $('dlg').addEventListener('keydown',e=>{if(e.key==='Escape'){started=true;closeCfg();}});
 $('setup').addEventListener('submit',e=>{e.preventDefault();const {o}=readForm();Object.assign(P,o);base=Object.assign({},P);started=true;
  $('mSub').textContent=mod.subtitle+' · '+nameOf(P.pid);resetSim();syncControls();markChips();renderFigs(true);save();closeCfg();setSide(false);if(!running)togglePlay();});
 $('reset').addEventListener('click',()=>{Object.assign(P,base);relock();$('mSub').textContent=mod.subtitle+' · '+nameOf(P.pid);syncControls();markChips();save();renderFigs(true);});
 $('play').addEventListener('click',togglePlay);
 $('slow').addEventListener('click',()=>{speed=speed===1?.25:1;$('slow').setAttribute('aria-pressed',String(speed!==1));});
 const showDet=()=>{$('det').textContent='Detalle: '+LVN[detail];};
 $('det').addEventListener('click',()=>{detail=LVL[(LVL.indexOf(detail)+1)%3];showDet();scene3d?.setDetail(detail);try{localStorage.setItem('sim3d:detalle',detail);}catch(e){}});
 window.claude?.hot?.snapshot?.(()=>({P,base,started,speed,detail}));

 try{scene3d=build3D();}catch(e){console.error(e);$('err').style.display='grid';}
 if(reduce&&running)togglePlay();
 requestAnimationFrame(t=>{last=t;frame(t);});
 if(!started&&!document.body.classList.contains('app'))openCfg();
}
function boot(id){const h=window.claude?.hot;h?.ready?h.ready(d=>start(id,d)):start(id,h?.data??{});}

window.Engine={register,boot,live,refresh:()=>renderFigs(true),util:{clamp,fmt,rng,murrayTree,segMesh,sm:u=>u<=0?0:u>=1?1:u*u*(3-2*u)}};
})();
