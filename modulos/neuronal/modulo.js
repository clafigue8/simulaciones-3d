/*
  Módulo neuronal, parte 2: escena 3D, controles, curvas, experimentos y sensores.
  Copyright (c) 2026 Claudia Isabel Figueroa. Todos los derechos reservados.

  Escala de la escena: 1 unidad = 100 µm. La neurona mide unos 1,5 mm de punta a punta,
  así que se puede acercar desde la red completa hasta una espina dendrítica de 1 µm.
*/
(function(){
const NS=window.Neuro,{fmt,clamp}=Engine.util;
const K=.01;                                  // µm → unidades de la escena
const P3=a=>[a[0]*K,a[1]*K,a[2]*K];

/* ---------- utilidades de geometría ---------- */
function puntoSec(s,u){u=clamp(u,0,1);const L=u*s.cum[s.cum.length-1];let i=1;while(i<s.cum.length-1&&s.cum[i]<L)i++;
 const a=s.cum[i-1],b=s.cum[i],w=b>a?(L-a)/(b-a):0,p=s.pts[i-1],q=s.pts[i];
 return{p:[p[0]+(q[0]-p[0])*w,p[1]+(q[1]-p[1])*w,p[2]+(q[2]-p[2])*w],t:nrm([q[0]-p[0],q[1]-p[1],q[2]-p[2]])};}
function nrm(a){const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l];}
function cruz(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
function perpA(t,ang){const r=Math.abs(t[1])<.9?[0,1,0]:[1,0,0],a=nrm(cruz(t,r)),b=cruz(t,a),c=Math.cos(ang),s=Math.sin(ang);return[a[0]*c+b[0]*s,a[1]*c+b[1]*s,a[2]*c+b[2]*s];}
// compartimentos que rodean un punto u de la sección, para interpolar el voltaje
function compsEn(S,s,u){const n=s.nseg,x=u*n-.5;
 if(x<0){const pa=s.par>=0?S[s.par].comps[S[s.par].comps.length-1]:s.comps[0];return[pa,s.comps[0],clamp(1+x,0,1)];}
 const j=Math.min(n-1,Math.floor(x)),k=Math.min(n-1,j+1);return[s.comps[j],s.comps[k],clamp(x-j,0,1)];}
function mergeGeo(T,list){const pos=[],nor=[];list.forEach(g=>{const n=g.index?g.toNonIndexed():g;pos.push(...n.attributes.position.array);nor.push(...n.attributes.normal.array);});
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));return g;}
function spriteTex(T){const n=32,d=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const r=Math.hypot(x-n/2+.5,y-n/2+.5)/(n/2),a=Math.max(0,1-r);const i=(y*n+x)*4;d[i]=d[i+1]=d[i+2]=255;d[i+3]=Math.round(255*a*a);}
 const t=new T.DataTexture(d,n,n,T.RGBAFormat);t.needsUpdate=true;t.magFilter=t.minFilter=T.LinearFilter;return t;}

/* ---------- shaders: color por voltaje y grosor mínimo en pantalla ---------- */
const GLSL_VERT=`
uniform sampler2D uVT;uniform float uW,uPx,uMinPx;
varying vec3 vVc;varying float vGl;varying float vCa;
vec4 rdV(float c){return texture2D(uVT,vec2((c+.5)/uW,.5));}
vec3 cmapV(float x){vec3 a=vec3(.12,.1,.5),b=vec3(.16,.42,1.),c=vec3(.95,.2,.42),d=vec3(1.,.56,.1),e=vec3(1.,.96,.62),r;
 if(x<.22)r=mix(a,b,x/.22);else if(x<.42)r=mix(b,c,(x-.22)/.2);else if(x<.6)r=mix(c,d,(x-.42)/.18);else r=mix(d,e,clamp((x-.6)/.2,0.,1.));
 return pow(r,vec3(2.2));}
`;
// tubo: cada vértice sabe el centro de su anillo (ctr) y los dos compartimentos que lo pintan
function tuboMat(T,U,mat,key,minPx){
 mat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{uVT:U.uVT,uW:U.uW,uPx:U.uPx,uMinPx:minPx,uVolt:U.uVolt,uCaOn:U.uCaOn,uMy:U.uMy});
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 ctr;attribute vec2 cab;attribute float ct;varying vec3 vOp;'+GLSL_VERT)
   .replace('#include <begin_vertex>',`vec3 transformed=vec3(position);vOp=position;
    {vec3 dl=position-ctr;float r=length(dl);
     if(r>1e-7){vec4 cv=modelViewMatrix*vec4(ctr,1.);float px=max(1e-7,-cv.z*uPx);float re=max(r,uMinPx*px);transformed=ctr+dl*(re/r);}
     vec4 q=mix(rdV(cab.x),rdV(cab.y),ct);vVc=cmapV(q.r);vGl=smoothstep(.4,.8,q.r);vCa=q.g;}`);
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uVolt,uCaOn,uMy;varying vec3 vVc;varying float vGl;varying float vCa;varying vec3 vOp;\nfloat hs(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}')
   .replace('#include <color_fragment>',`#include <color_fragment>
    ${key==='mielina'?'if(hs(floor(vOp*9.))>uMy)discard;':'diffuseColor.rgb=mix(diffuseColor.rgb,vVc,uVolt*.88);'}
    if(!gl_FrontFacing)diffuseColor.rgb*=.45;`)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    ${key==='mielina'?'totalEmissiveRadiance+=vVc*vGl*uVolt*.35;':'totalEmissiveRadiance+=vVc*uVolt*(.22+1.3*vGl)+vec3(.12,1.,.32)*vCa*uCaOn*1.5;'}`);
 };
 mat.customProgramCacheKey=()=>'neu-'+key;return mat;
}
// mallas instanciadas: espinas (se ocultan cuando miden menos de medio píxel) o botones que crecen hasta verse
function instMat(T,U,mat,key,o){
 mat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{uVT:U.uVT,uW:U.uW,uPx:U.uPx,uMinPx:{value:o.minPx||0},uR:{value:o.r},uVolt:U.uVolt,uCaOn:U.uCaOn});
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\n'+(o.volt?'attribute float icid;':'')+GLSL_VERT)
   .replace('#include <begin_vertex>',`vec3 transformed=vec3(position);
    {vec4 io=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float px=max(1e-7,-io.z*uPx);float rr=uR*length(instanceMatrix[0].xyz);
     ${o.cull?'transformed*=step(.5,rr/px);':'transformed*=max(1.,uMinPx*px/rr);'}
     ${o.volt?'vec4 q=rdV(icid);vVc=cmapV(q.r);vGl=smoothstep(.4,.8,q.r);vCa=q.g;':'vVc=vec3(0.);vGl=0.;vCa=0.;'}}`)
   .replace('uniform float uW,uPx,uMinPx;','uniform float uW,uPx,uMinPx,uR;');
  if(o.volt)sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uVolt,uCaOn;varying vec3 vVc;varying float vGl;varying float vCa;')
   .replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,vVc,uVolt*.75);')
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=vVc*vGl*uVolt+vec3(.12,1.,.32)*vCa*uCaOn*1.5;');
 };
 mat.customProgramCacheKey=()=>'neu-i-'+key;return mat;
}

/* ---------- escena ---------- */
function scene(T,root,Ux){
 const CL=Ux&&Ux.clip?[Ux.clip]:[];
 const col=h=>new T.Color(h).convertSRGBToLinear();
 const morf=NS.morf||(NS.morf=NS.morfologia()),S=morf.S,C=morf.C,NC=C.length;
 const net=NS.red(morf);
 const R=NS.rng(7);
 // textura con el voltaje (R) y el calcio (G) de cada compartimento; se actualiza en cada cuadro
 const vtx=new Uint8Array(NC*4),tex=new T.DataTexture(vtx,NC,1,T.RGBAFormat);tex.magFilter=tex.minFilter=T.NearestFilter;tex.generateMipmaps=false;tex.needsUpdate=true;
 const U={uVT:{value:tex},uW:{value:NC},uPx:{value:.001},uVolt:{value:1},uCaOn:{value:0},uMy:{value:1}};
 const setPx=(ren,sc,cam)=>{U.uPx.value=2*Math.tan(cam.fov*Math.PI/360)/Math.max(1,ren.domElement.height);};
 const G={};['neu','esp','mie','red','sin','can','org'].forEach(k=>{G[k]=new T.Group();root.add(G[k]);});

 /* --- membrana de la neurona: un solo tubo con todas las secciones y el soma --- */
 {const pos=[],nor=[],ctr=[],cab=[],ct=[],idx=[];
  const anillo=(c,t,r,ab,rad,prevN)=>{let n=prevN||perpA(t,0);n=nrm(cruz(cruz(t,n),t));const b=cruz(t,n),v0=pos.length/3;
   for(let k=0;k<rad;k++){const a=k/rad*6.283,dx=n[0]*Math.cos(a)+b[0]*Math.sin(a),dy=n[1]*Math.cos(a)+b[1]*Math.sin(a),dz=n[2]*Math.cos(a)+b[2]*Math.sin(a);
    pos.push(c[0]+dx*r,c[1]+dy*r,c[2]+dz*r);nor.push(dx,dy,dz);ctr.push(...c);cab.push(ab[0],ab[1]);ct.push(ab[2]);}
   return{v0,n};};
  S.forEach(s=>{if(s.tipo==='soma')return;
   const rad=s.d0>2.5?10:s.tipo==='nodo'||s.d0<1?5:7,np=s.pts.length;let prev=null,last=null;
   for(let i=0;i<np;i++){const u=s.cum[i]/s.cum[np-1],p=s.pts[i],q=s.pts[Math.min(np-1,i+1)],o=s.pts[Math.max(0,i-1)];
    const t=nrm([q[0]-o[0],q[1]-o[1],q[2]-o[2]]),r=(s.d0+(s.d1-s.d0)*u)/2*K,ab=compsEn(S,s,u);
    const a=anillo(P3(p),t,r,ab,rad,last);last=a.n;
    if(prev!=null)for(let k=0;k<rad;k++){const k2=(k+1)%rad;idx.push(prev+k,a.v0+k,a.v0+k2,prev+k,a.v0+k2,prev+k2);}
    prev=a.v0;}
  });
  // soma piramidal: perfil girado alrededor del eje vertical (µm)
  const prof=[[0,-10.5],[5,-10],[9.5,-7.5],[11.5,-3],[11,1.5],[8.5,6],[5.2,9.5],[3,12.5],[2.4,14]],seg=28,v0=pos.length/3;
  prof.forEach(([r,y],j)=>{const r0=prof[Math.max(0,j-1)],r1=prof[Math.min(prof.length-1,j+1)],ty=r1[1]-r0[1],tr=r1[0]-r0[0],l=Math.hypot(ty,tr)||1;
   for(let k=0;k<=seg;k++){const a=k/seg*6.283,c=Math.cos(a),s=Math.sin(a),wob=1+.06*Math.sin(3*a+j)*(r/11);
    pos.push(r*c*K*wob,y*K,r*s*K*wob);nor.push(ty/l*c,-tr/l,ty/l*s);ctr.push(r*c*K*wob,y*K,r*s*K*wob);cab.push(0,0);ct.push(0);}});
  for(let j=0;j<prof.length-1;j++)for(let k=0;k<seg;k++){const a=v0+j*(seg+1)+k,b=a+seg+1;idx.push(a,b,a+1,a+1,b,b+1);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
  g.setAttribute('ctr',new T.Float32BufferAttribute(ctr,3));g.setAttribute('cab',new T.Float32BufferAttribute(cab,2));g.setAttribute('ct',new T.Float32BufferAttribute(ct,1));g.setIndex(idx);
  const mat=tuboMat(T,U,new T.MeshStandardMaterial({color:col('#d9c2cf'),roughness:.5,metalness:0,side:T.DoubleSide,clippingPlanes:CL}),'tubo',{value:2.2});
  const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;mesh.onBeforeRender=setPx;G.neu.add(mesh);
  mesh.userData.pick=h=>{const t=C[Math.round(g.attributes.cab.getX(h.face.a))]?.tipo||'soma';return t;};
 }

 /* --- mielina en los internodos y el oligodendrocito que la forma --- */
 const internodos=S.filter(s=>s.tipo==='mielina');
 {const pos=[],nor=[],ctr=[],cab=[],ct=[],idx=[];
  internodos.forEach(s=>{const np=s.pts.length,rad=9,steps=24;let prev=null;
   for(let i=0;i<=steps;i++){const u=i/steps,P=puntoSec(s,u),rm=s.d0/2/.62,ra=s.d0/2,env=Math.min(1,u/.06,(1-u)/.06),r=(ra+(rm-ra)*Math.sqrt(Math.max(0,env)))*K*1.02;
    const ab=compsEn(S,s,u),n=perpA(P.t,0),b=cruz(P.t,n),v0=pos.length/3,c=P3(P.p);
    for(let k=0;k<rad;k++){const a=k/rad*6.283,dx=n[0]*Math.cos(a)+b[0]*Math.sin(a),dy=n[1]*Math.cos(a)+b[1]*Math.sin(a),dz=n[2]*Math.cos(a)+b[2]*Math.sin(a);
     pos.push(c[0]+dx*r,c[1]+dy*r,c[2]+dz*r);nor.push(dx,dy,dz);ctr.push(...c);cab.push(ab[0],ab[1]);ct.push(ab[2]);}
    if(prev!=null)for(let k=0;k<rad;k++){const k2=(k+1)%rad;idx.push(prev+k,v0+k,v0+k2,prev+k,v0+k2,prev+k2);}prev=v0;}});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
  g.setAttribute('ctr',new T.Float32BufferAttribute(ctr,3));g.setAttribute('cab',new T.Float32BufferAttribute(cab,2));g.setAttribute('ct',new T.Float32BufferAttribute(ct,1));g.setIndex(idx);
  const mat=tuboMat(T,U,new T.MeshPhysicalMaterial({color:col('#f1e7d6'),roughness:.32,clearcoat:1,clearcoatRoughness:.25,transparent:true,opacity:.62,depthWrite:false,clippingPlanes:CL}),'mielina',{value:3.6});
  const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;mesh.renderOrder=2;mesh.onBeforeRender=setPx;G.mie.add(mesh);mesh.userData.pick='mielina';
 }
 const olig={};
 {const a=puntoSec(internodos[3],.5).p,o=[a[0]+42,a[1]+30,a[2]+28];olig.pos=P3(o);
  const m=new T.MeshStandardMaterial({color:col('#b9a7e6'),roughness:.55});
  const so=new T.Mesh(new T.IcosahedronGeometry(.055,2),m);so.position.set(...olig.pos);G.mie.add(so);so.userData.pick='olig';
  internodos.slice(1,7).forEach((s,i)=>{const e=P3(puntoSec(s,.5).p),mid=[(olig.pos[0]+e[0])/2+(R()-.5)*.3,(olig.pos[1]+e[1])/2+(R()-.5)*.2,(olig.pos[2]+e[2])/2+(R()-.5)*.3];
   const cu=new T.CatmullRomCurve3([new T.Vector3(...olig.pos),new T.Vector3(...mid),new T.Vector3(...e)]);
   G.mie.add(new T.Mesh(new T.TubeGeometry(cu,24,.006,5,false),m));});
 }
 // nodos de Ranvier: anillos que brillan con el impulso
 const nodosM=[];
 S.filter(s=>s.tipo==='nodo').forEach(s=>{const P=puntoSec(s,.5),m=new T.MeshStandardMaterial({color:col('#8fe8ff'),emissive:col('#58d6ff'),emissiveIntensity:.15,roughness:.4});
  const t=new T.Mesh(new T.TorusGeometry(.0085,.0018,6,16),m);t.position.set(...P3(P.p));t.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(...P.t));G.neu.add(t);nodosM.push({m,c:s.comps[0]});});

 /* --- espinas dendríticas (forma de hongo: cuello delgado y cabeza) --- */
 const esp=[];   // {p,dir,c}
 const dendS=S.filter(s=>/basal|oblicua|penacho|tronco/.test(s.tipo)),totL=dendS.reduce((a,s)=>a+s.len,0);
 const espEn=(s,u,ang)=>{const P=puntoSec(s,u),dir=perpA(P.t,ang),r=(s.d0+(s.d1-s.d0)*u)/2;return{p:[P.p[0]+dir[0]*r,P.p[1]+dir[1]*r,P.p[2]+dir[2]*r],dir,c:compsEn(S,s,u)[0],s,u};};
 // primero las espinas que reciben las sinapsis excitadoras (siempre visibles)
 const botones=[];
 net.syn.forEach(sy=>{const c=C[sy.comp],s=S[c.sec],u=c.t0+(c.t1-c.t0)*sy.t;
  if(sy.exc){const e=espEn(s,u,sy.side);esp.push(e);const h=[e.p[0]+e.dir[0]*1.45,e.p[1]+e.dir[1]*1.45,e.p[2]+e.dir[2]*1.45];botones.push({p:[h[0]+e.dir[0]*.75,h[1]+e.dir[1]*.75,h[2]+e.dir[2]*.75],exc:true,end:h});}
  else{const P=puntoSec(s,u),dir=perpA(P.t,sy.side),r=s.tipo==='soma'?11:(s.d0+(s.d1-s.d0)*u)/2;
   const p=s.tipo==='soma'?[dir[0]*r,(R()-.4)*16,dir[2]*r]:[P.p[0]+dir[0]*r,P.p[1]+dir[1]*r,P.p[2]+dir[2]*r];botones.push({p:[p[0]+dir[0]*.6,p[1]+dir[1]*.6,p[2]+dir[2]*.6],exc:false,end:p});}});
 const NSYN=esp.length,MAXESP=4200;
 while(esp.length<MAXESP){let r=R()*totL,s=dendS[0];for(const x of dendS){r-=x.len;if(r<=0){s=x;break;}}const u=R();
  if(s.tipo==='tronco'&&R()<.4)continue;esp.push(espEn(s,u,R()*6.283));}
 let espMesh;
 {const cue=new T.CylinderGeometry(.06,.09,1.2,5,1,true);cue.translate(0,.6,0);const cab=new T.SphereGeometry(.34,8,6);cab.scale(1,.8,1);cab.translate(0,1.45,0);
  const g=mergeGeo(T,[cue,cab]);g.scale(K,K,K);
  const mat=instMat(T,U,new T.MeshStandardMaterial({color:col('#e3cad6'),roughness:.45,clippingPlanes:CL}),'esp',{r:.34*K,cull:true,volt:true});
  espMesh=new T.InstancedMesh(g,mat,MAXESP);const ic=new Float32Array(MAXESP),mx=new T.Matrix4(),qt=new T.Quaternion(),Y=new T.Vector3(0,1,0),v=new T.Vector3(),sc=new T.Vector3();
  esp.forEach((e,i)=>{const k=i<NSYN?1.1:.7+.6*R();qt.setFromUnitVectors(Y,v.set(...e.dir));sc.set(k,k*(.8+.5*R()),k);mx.compose(new T.Vector3(...P3(e.p)),qt,sc);espMesh.setMatrixAt(i,mx);ic[i]=e.c;});
  g.setAttribute('icid',new T.InstancedBufferAttribute(ic,1));espMesh.frustumCulled=false;espMesh.userData.pick='espina';espMesh.onBeforeRender=setPx;G.esp.add(espMesh);
 }

 /* --- botones sinápticos: se encienden cuando liberan neurotransmisor --- */
 let botMesh;const cE=col('#ffb25c'),cI=col('#7fb6ff'),tc=new T.Color();
 {const mat=instMat(T,U,new T.MeshLambertMaterial({color:0xffffff,toneMapped:false}),'bot',{r:.75*K,minPx:2.4});
  botMesh=new T.InstancedMesh(new T.IcosahedronGeometry(.75*K,1),mat,botones.length);const mx=new T.Matrix4();
  botones.forEach((b,i)=>{mx.makeTranslation(...P3(b.p));botMesh.setMatrixAt(i,mx);botMesh.setColorAt(i,b.exc?cE:cI);});
  botMesh.frustumCulled=false;botMesh.userData.pick='sinapsis';botMesh.onBeforeRender=setPx;G.sin.add(botMesh);}

 /* --- red presináptica: somas, axones y los impulsos que viajan hacia la neurona --- */
 const claseCol={pir:col('#ff9a6b'),cesta:col('#6fa2ff'),candelabro:col('#53e0e6'),martinotti:col('#c08bff')};
 let preMesh;const preBase=[];
 {const mat=instMat(T,U,new T.MeshStandardMaterial({color:0xffffff,roughness:.5,emissive:0x000000}),'pre',{r:.06,minPx:5});
  preMesh=new T.InstancedMesh(new T.IcosahedronGeometry(.06,2),mat,net.N);const mx=new T.Matrix4();
  net.neu.forEach((n,i)=>{mx.makeTranslation(...P3(n.pos));preMesh.setMatrixAt(i,mx);preBase.push(claseCol[n.clase]);preMesh.setColorAt(i,claseCol[n.clase]);});
  preMesh.frustumCulled=false;preMesh.userData.pick=h=>({pir:'excit',cesta:'cesta',candelabro:'candelabro',martinotti:'martinotti'})[net.neu[h.instanceId]?.clase]||'excit';preMesh.onBeforeRender=setPx;G.red.add(preMesh);}
 const rutas=[];   // muestras de cada axón presináptico, para mover el impulso
 {const lp=[],lc=[],NSMP=18;
  net.syn.forEach((sy,i)=>{const n=net.neu[sy.pre],a=P3(n.pos),b=P3(botones[i].p),m1=[a[0]+(b[0]-a[0])*.35+(R()-.5)*.6,a[1]+(b[1]-a[1])*.35+(R()-.5)*.6,a[2]+(b[2]-a[2])*.35+(R()-.5)*.6],
   m2=[a[0]+(b[0]-a[0])*.75+(R()-.5)*.25,a[1]+(b[1]-a[1])*.75+(R()-.5)*.25,a[2]+(b[2]-a[2])*.75+(R()-.5)*.25];
   const cu=new T.CatmullRomCurve3([a,m1,m2,b].map(p=>new T.Vector3(...p))),pts=cu.getPoints(NSMP-1);rutas.push(pts);
   const c=n.exc?[.55,.3,.16]:[.2,.32,.6];
   for(let k=0;k<pts.length-1;k++){lp.push(pts[k].x,pts[k].y,pts[k].z,pts[k+1].x,pts[k+1].y,pts[k+1].z);lc.push(...c,...c);}});
  // dendritas cortas de cada célula presináptica
  net.neu.forEach(n=>{const a=P3(n.pos);for(let k=0;k<6;k++){const d=nrm([R()-.5,R()-.5+(n.exc&&k===0?1.6:0),R()-.5]),L=(n.exc&&k===0?.45:.14+R()*.1);
   lp.push(...a,a[0]+d[0]*L,a[1]+d[1]*L,a[2]+d[2]*L);const c=n.exc?[.5,.32,.26]:[.25,.3,.5];lc.push(...c,...c);}});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(lp,3));g.setAttribute('color',new T.Float32BufferAttribute(lc,3));
  G.red.add(new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.26,depthWrite:false})));}
 const spr=spriteTex(T);
 const viaje={pos:new Float32Array(net.syn.length*3),col:new Float32Array(net.syn.length*3)};
 const viajeG=new T.BufferGeometry();viajeG.setAttribute('position',new T.BufferAttribute(viaje.pos,3));viajeG.setAttribute('color',new T.BufferAttribute(viaje.col,3));
 {const p=new T.Points(viajeG,new T.PointsMaterial({size:9,sizeAttenuation:false,map:spr,vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));p.frustumCulled=false;G.red.add(p);}

 /* --- orgánulos dentro del soma (se ven con el corte) --- */
 let mitoMesh;
 {const o=G.org,mk=(c,r,m)=>new T.MeshStandardMaterial({color:col(c),roughness:r,metalness:0,clippingPlanes:CL,side:T.DoubleSide,...m});
  const nuc=new T.Mesh(new T.SphereGeometry(.062,32,20),mk('#7d5aa6',.45));nuc.position.set(0,-.01,0);o.add(nuc);nuc.userData.pick='nucleo';
  const nl=new T.Mesh(new T.SphereGeometry(.019,16,12),mk('#3b2350',.6));nl.position.set(.02,0,.03);o.add(nl);
  const env=new T.Mesh(new T.SphereGeometry(.066,32,20),mk('#b796d8',.3,{transparent:true,opacity:.28,depthWrite:false}));env.position.copy(nuc.position);o.add(env);
  const er=mk('#d26b92',.5);for(let k=0;k<11;k++){const t=new T.Mesh(new T.TorusGeometry(.074+.018*R(),.0035,5,26,1.4+1.4*R()),er);t.rotation.set(R()*6,R()*6,R()*6);t.position.y=-.01;o.add(t);t.userData.pick='re';}
  const go=mk('#f2b85a',.45);for(let k=0;k<5;k++){const t=new T.Mesh(new T.TorusGeometry(.03+.004*k,.0045,5,20,2.3),go);t.rotation.set(Math.PI/2,0,.4);t.position.set(.01,.045+.008*k,-.01);o.add(t);t.userData.pick='golgi';}
  const mg=new T.SphereGeometry(.0085,10,6);mg.scale(1,2.5,1);mitoMesh=new T.InstancedMesh(mg,mk('#ff7a59',.5),40);const mx=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler();
  for(let i=0;i<40;i++){let p;do{p=[(R()-.5)*.2,(R()-.5)*.2,(R()-.5)*.2];}while(Math.hypot(p[0],p[1]+.01,p[2])<.074||Math.hypot(p[0]/.083,(p[1]+.02)/.072,p[2]/.083)>1);
   e.set(R()*6,R()*6,R()*6);q.setFromEuler(e);mx.compose(new T.Vector3(...p),q,new T.Vector3(1,1,1));mitoMesh.setMatrixAt(i,mx);}
  o.add(mitoMesh);mitoMesh.userData.pick='mito';}

 /* --- lupa: la membrana del segmento inicial vista ×2000 con canales y iones --- */
 const ais=S.find(s=>s.tipo==='ais'),aisP=P3(puntoSec(ais,.5).p),lens={};
 {const L=G.can,g=new T.Group(),LX=1.6,LY=-2.6,LS=1.9;g.position.set(LX,LY,0);g.scale.setScalar(LS);L.add(g);lens.g=g;
  const back=new T.Mesh(new T.PlaneGeometry(1.1,1.0),new T.MeshBasicMaterial({color:col('#140c18'),transparent:true,opacity:.72,depthWrite:false,side:T.DoubleSide}));back.position.z=-.3;back.userData.pick='canales';back.renderOrder=-1;g.add(back);
  const edge=new T.LineLoop(new T.BufferGeometry().setFromPoints([[-.55,-.5],[.55,-.5],[.55,.5],[-.55,.5]].map(p=>new T.Vector3(p[0],p[1],-.3))),new T.LineBasicMaterial({color:col('#ff8fa6'),transparent:true,opacity:.7}));g.add(edge);
  const lg=new T.BufferGeometry().setFromPoints([new T.Vector3(...aisP),new T.Vector3(LX-.55*LS,LY+.5*LS,0)]);
  L.add(new T.Line(lg,new T.LineBasicMaterial({color:col('#ff8fa6'),transparent:true,opacity:.5})));
  // bicapa lipídica: cabezas polares arriba y abajo, colas en medio
  const nx=22,nz=10,cab=new T.InstancedMesh(new T.SphereGeometry(.019,8,6),new T.MeshStandardMaterial({color:col('#f0d9b5'),roughness:.4}),nx*nz*2);
  let k=0;const mx=new T.Matrix4();lens.huecos=[-.3,-.1,.12,.32,-.46];
  for(const y of [.085,-.085])for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const x=-.5+i*(1/(nx-1)),z=-.22+j*(.44/(nz-1));if(lens.huecos.some(h=>Math.abs(x-h)<.06)&&Math.abs(z)<.07)continue;mx.makeTranslation(x,y+(R()-.5)*.008,z);cab.setMatrixAt(k++,mx);}
  cab.count=k;g.add(cab);lens.lip=cab;lens.lipN=k;
  const colas=new T.Mesh(new T.BoxGeometry(1.02,.13,.46),new T.MeshStandardMaterial({color:col('#c9a95e'),roughness:.8,transparent:true,opacity:.5,depthWrite:false}));g.add(colas);
  // canales: cuatro subunidades alrededor de un poro
  lens.can=[];
  const sub=new T.CylinderGeometry(.03,.034,.27,10);
  [['na',-.3],['na',-.1],['k',.12],['k',.32]].forEach(([tp,x])=>{const cg=new T.Group();cg.position.set(x,0,0);g.add(cg);
   const m=new T.MeshStandardMaterial({color:col(tp==='na'?'#ff9a3d':'#a77bff'),roughness:.35,emissive:col(tp==='na'?'#ff7a1a':'#8b5cff'),emissiveIntensity:.1});
   const subs=[];for(let i=0;i<4;i++){const s=new T.Mesh(sub,m);cg.add(s);subs.push(s);}
   const c={tp,g:cg,subs,m,x};
   if(tp==='na'){const bm=new T.MeshStandardMaterial({color:col('#ffcf5a'),roughness:.4});c.ball=new T.Mesh(new T.SphereGeometry(.024,12,8),bm);cg.add(c.ball);
    c.chain=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),new T.LineBasicMaterial({color:col('#ffcf5a')}));cg.add(c.chain);}
   lens.can.push(c);});
  // bomba Na⁺/K⁺
  const pm=new T.Mesh((T.CapsuleGeometry?new T.CapsuleGeometry(.045,.17,4,10):new T.CylinderGeometry(.05,.05,.26,12)),new T.MeshStandardMaterial({color:col('#5fd39a'),roughness:.4}));pm.position.set(-.46,0,0);g.add(pm);lens.pump=pm;
  // iones
  lens.NI=120;lens.ion=[];const ip=new Float32Array(lens.NI*3),icl=new Float32Array(lens.NI*3);
  for(let i=0;i<lens.NI;i++){const na=i<lens.NI/2;lens.ion.push({na,y:na?.2+R()*.25:-.2-R()*.25,x:-.5+R(),z:-.2+R()*.4,via:null});}
  lens.ig=new T.BufferGeometry();lens.ig.setAttribute('position',new T.BufferAttribute(ip,3));lens.ig.setAttribute('color',new T.BufferAttribute(icl,3));
  const pts=new T.Points(lens.ig,new T.PointsMaterial({size:.2,map:spr,vertexColors:true,transparent:true,depthWrite:false,toneMapped:false}));pts.frustumCulled=false;g.add(pts);
 }

 /* --- capas --- */
 const LAY={neu:G.neu,esp:G.esp,mie:G.mie,red:G.red,sin:G.sin,can:G.can,org:G.org};
 function setLayer(id,on){if(id==='volt'){U.uVolt.value=on?1:0;return;}if(id==='ca'){U.uCaOn.value=on?1:0;return;}if(LAY[id])LAY[id].visible=on;}
 function setDetail(l){espMesh.count=l==='alto'?MAXESP:l==='medio'?1800:Math.max(NSYN,700);mitoMesh.count=l==='bajo'?18:40;lens.nAct=l==='bajo'?60:l==='medio'?90:120;lens.lip.count=lens.lipN;}
 lens.nAct=90;

 /* --- etiquetas --- */
 const sp=s=>P3(puntoSec(s,.5).p);
 const tronco=S.filter(s=>s.tipo==='tronco'),pen=S.filter(s=>s.tipo==='penacho'),nodos=S.filter(s=>s.tipo==='nodo'),col1=S.find(s=>s.tipo==='colateral');
 const penTop=pen.reduce((a,s)=>{const p=s.pts[s.pts.length-1];return p[1]>a[1]?p:a;},[0,0,0]);
 const espEj=esp[5],espP=P3(espEj.p);
 const cesta=net.neu.find(n=>n.clase==='cesta'),cand=net.neu.find(n=>n.clase==='candelabro');
 const bas=S.filter(s=>s.tipo==='basal'),basP=P3(bas[2].pts[bas[2].pts.length-1]);
 const labels=[
  ['Soma',[.17,.07,0],'o',[0,.01,0],.03,'soma'],
  ['Núcleo',[-.15,-.05,0],'o',[0,-.01,0],.016,'nucleo'],
  ['Dendrita apical',(()=>{const p=sp(tronco[2]);return[p[0]+.15,p[1],p[2]];})(),'o',sp(tronco[1]),.18,'tronco'],
  ['Penacho apical',P3(penTop),'o',(()=>{const p=P3(penTop);return[p[0]*.5,p[1]-.8,p[2]*.5];})(),.2,'penacho'],
  ['Dendritas basales',basP,'o',[0,-.3,0],.13,'basal'],
  ['Espina dendrítica',espP,'o',espP,.0035,'espina'],
  ['Segmento inicial',[aisP[0]-.15,aisP[1],aisP[2]],'o',aisP,.035,'ais'],
  ['Nodo de Ranvier',sp(nodos[2]),'o',sp(nodos[2]),.012,'nodo'],
  ['Mielina',sp(internodos[4]),'o',sp(internodos[4]),.06,'mielina'],
  ['Oligodendrocito',olig.pos,'o',olig.pos,.1,'olig'],
  ['Colateral del axón',P3(col1.pts[col1.pts.length-1]),'o',P3(col1.pts[col1.pts.length-1]),.12,'colateral'],
  ['Célula en cesta',P3(cesta.pos),'d',P3(cesta.pos),.18,'cesta'],
  ['Célula candelabro',P3(cand.pos),'d',P3(cand.pos),.18,'candelabro'],
  ['Canales iónicos',[1.6,-1.55,0],'d',[1.6,-2.6,0],.14,'canales']
 ];

 /* --- fichas al tocar una pieza --- */
 const FOCO={soma:[[0,.01,0],.03],nucleo:[[0,-.01,0],.016],ais:[aisP,.035],olig:[olig.pos,.1],cesta:[P3(cesta.pos),.18],candelabro:[P3(cand.pos),.18],canales:[[1.6,-2.6,0],.14]};
 function select(id){const f=FICHA[id];if(!f)return null;const fc=FOCO[id];return{t:f[0],d:f[1],focus:fc&&fc[0],zoom:fc&&fc[1]};}

 /* --- actualización de cada cuadro --- */
 const tmpQ=new T.Quaternion();
 function update(M,P,dt,sdt){
  if(!M||!M.V)return;
  const V=M.V,ca=M.ca,t=M.t;
  for(let i=0;i<NC;i++){vtx[i*4]=Math.round(clamp((V[i]+100)/160,0,1)*255);vtx[i*4+1]=Math.round(clamp(Math.log10(Math.max(ca[i],.05)/.05)/1.3,0,1)*255);}
  tex.needsUpdate=true;
  U.uMy.value=clamp(P.mielina/100,0,1);
  nodosM.forEach(n=>{n.m.emissiveIntensity=.15+3*clamp((V[n.c]+40)/80,0,1);});
  // botones sinápticos y células presinápticas
  if(G.sin.visible||G.red.visible){
   M.net.syn.forEach((s,i)=>{const f=s.rel>-1e8?Math.exp(-Math.max(0,t-s.rel)/2.5):0,b=botones[i].exc?cE:cI;tc.copy(b).multiplyScalar(.35+3.2*f);botMesh.setColorAt(i,tc);});
   botMesh.instanceColor.needsUpdate=true;
   M.net.neu.forEach((n,i)=>{const f=Math.exp(-Math.max(0,t-n.ts)/3);tc.copy(preBase[i]).multiplyScalar(.45+2.5*f);preMesh.setColorAt(i,tc);});
   preMesh.instanceColor.needsUpdate=true;
   M.net.syn.forEach((s,i)=>{const n=M.net.neu[s.pre],dtp=t-n.ts,o=i*3;
    if(dtp>=0&&dtp<s.delay){const u=dtp/s.delay*(rutas[i].length-1),k=Math.min(rutas[i].length-2,Math.floor(u)),w=u-k,a=rutas[i][k],b=rutas[i][k+1];
     viaje.pos[o]=a.x+(b.x-a.x)*w;viaje.pos[o+1]=a.y+(b.y-a.y)*w;viaje.pos[o+2]=a.z+(b.z-a.z)*w;const c=n.exc?[1,.62,.25]:[.4,.75,1];viaje.col.set(c,o);}
    else{viaje.col[o]=viaje.col[o+1]=viaje.col[o+2]=0;}});
   viajeG.attributes.position.needsUpdate=true;viajeG.attributes.color.needsUpdate=true;
  }
  // la lupa siempre mira a la cámara
  if(G.can.visible){
   lens.g.quaternion.copy(tmpQ.setFromEuler(root.rotation).invert());
   const a=M.ais,m3h=M.m[a]**3*M.h[a],n4=M.n[a]**4,abNa=clamp(m3h*3,0,1),abK=clamp(n4*3.5,0,1),hh=M.h[a];
   lens.can.forEach(c=>{const ab=c.tp==='na'?abNa:abK,r=.034+.026*ab;
    c.subs.forEach((s,i)=>{const an=i/4*6.283+.4;s.position.set(Math.cos(an)*r,0,Math.sin(an)*r);s.rotation.set(Math.sin(an)*.25*ab,0,-Math.cos(an)*.25*ab);});
    c.m.emissiveIntensity=.1+1.6*ab;
    if(c.ball){c.ball.position.set(.085*hh,-.15-.07*hh,0);const p=c.chain.geometry.attributes.position;p.setXYZ(0,.04,-.12,0);p.setXYZ(1,c.ball.position.x,c.ball.position.y,0);p.needsUpdate=true;}});
   lens.pump.rotation.y+=sdt*2.5;
   const ip=lens.ig.attributes.position.array,ic=lens.ig.attributes.color.array,k=Math.min(1,sdt*60);
   for(let i=0;i<lens.NI;i++){const o=lens.ion[i],j=i*3;
    if(o.via){o.via.u+=sdt*2.2;const u=o.via.u,y0=o.via.y0,y1=o.via.y1;o.x=o.via.x;o.z=0;o.y=y0+(y1-y0)*u;if(u>=1){o.via=null;}}
    else{o.x+=(R()-.5)*.012*k;o.z+=(R()-.5)*.012*k;o.y+=(R()-.5)*.012*k;o.x=clamp(o.x,-.5,.5);o.z=clamp(o.z,-.2,.2);
     const up=o.y>0;o.y=up?clamp(o.y,.14,.46):clamp(o.y,-.46,-.14);
     if(sdt>0){const ch=lens.can.filter(c=>c.tp===(o.na?'na':'k'));const c=ch[(R()*ch.length)|0],ab=o.na?abNa:abK;
      // Na⁺ entra (de afuera hacia adentro); K⁺ sale; la bomba devuelve ambos despacio
      if(o.na&&up&&R()<ab*sdt*9)o.via={x:c.x,y0:.15,y1:-.15,u:0};
      else if(!o.na&&!up&&R()<ab*sdt*9)o.via={x:c.x,y0:-.15,y1:.15,u:0};
      else if(o.na&&!up&&R()<sdt*.25)o.via={x:-.46,y0:-.15,y1:.15,u:0};
      else if(!o.na&&up&&R()<sdt*.18)o.via={x:-.46,y0:.15,y1:-.15,u:0};}}
    const vis=(o.na?i:i-lens.NI/2)<lens.nAct/2;
    ip[j]=o.x;ip[j+1]=o.y;ip[j+2]=o.z;const c=o.na?[1,.7,.1]:[.62,.35,1];ic[j]=vis?c[0]:0;ic[j+1]=vis?c[1]:0;ic[j+2]=vis?c[2]:0;}
   lens.ig.attributes.position.needsUpdate=true;lens.ig.attributes.color.needsUpdate=true;
  }
 }
 return{
  view:{w:4.4,h:7.9,cy:-1.3},zoom:[.0015,1.6],
  layers:[{id:'neu',name:'Neurona'},{id:'volt',name:'Voltaje'},{id:'esp',name:'Espinas'},{id:'mie',name:'Mielina'},{id:'red',name:'Red presináptica'},{id:'sin',name:'Sinapsis'},{id:'can',name:'Canales iónicos'},{id:'org',name:'Orgánulos'},{id:'ca',name:'Calcio',on:false}],
  setLayer,cut:{label:'Corte del soma para ver el núcleo',center:[0,0,0],depth:.13},
  labels,select,start:{t:[.45,.55,0],z:.36},setDetail,update
 };
}

/* ---------- fichas cortas de cada pieza (se abren al tocarla) ---------- */
const FICHA={
 soma:['Soma','Es el cuerpo de la neurona. Suma las señales que llegan por las dendritas y fabrica las proteínas que la célula necesita.'],
 nucleo:['Núcleo','Guarda el ADN y decide qué proteínas fabrica la neurona, como los canales iónicos y los receptores.'],
 basal:['Dendritas basales','Salen de la base del soma y reciben la mayoría de las sinapsis de las neuronas vecinas de la misma capa.'],
 tronco:['Dendrita apical','Es el tallo principal que sube hacia la superficie de la corteza y lleva al soma las señales de las capas de arriba.'],
 oblicua:['Dendritas oblicuas','Ramas que salen del tallo apical. Reciben señales de otras zonas de la corteza.'],
 penacho:['Penacho apical','Ramas en la capa 1, cerca de la superficie del cerebro. Reciben señales de otras áreas y del tálamo, y ayudan a la neurona a disparar en ráfagas.'],
 espina:['Espina dendrítica','Pequeña saliente donde llega una sinapsis excitatoria. Crece o se encoge al aprender: así se guardan los recuerdos.'],
 cono:['Cono axónico','Base del axón, donde la neurona se estrecha antes del segmento inicial.'],
 ais:['Segmento inicial del axón','Aquí nace el impulso nervioso. Tiene muchísimos canales de sodio, por eso llega al umbral antes que el resto de la neurona.'],
 mielina:['Mielina','Capas de membrana que aíslan el axón. Hacen que el impulso salte de nodo en nodo y viaje mucho más rápido.'],
 nodo:['Nodo de Ranvier','Tramo corto sin mielina, lleno de canales de sodio. En cada nodo el impulso se vuelve a generar.'],
 olig:['Oligodendrocito','Célula de apoyo que envuelve con mielina tramos de varios axones a la vez.'],
 colateral:['Colateral del axón','Rama del axón que lleva el impulso a otras neuronas. En sus puntas libera neurotransmisor.'],
 cesta:['Célula en cesta','Neurona inhibitoria. Rodea el soma con sinapsis de GABA y frena a la neurona piramidal.'],
 candelabro:['Célula candelabro','Neurona inhibitoria que hace sus sinapsis justo en el segmento inicial, donde nace el impulso.'],
 martinotti:['Célula de Martinotti','Neurona inhibitoria que sube hasta la capa 1 y frena las dendritas del penacho apical.'],
 excit:['Neurona piramidal vecina','Otra neurona excitatoria de la red. Cuando dispara, libera glutamato en las espinas de esta neurona.'],
 sinapsis:['Sinapsis','Punto de contacto entre dos neuronas. Brilla cuando llega un impulso: naranja si excita, azul si inhibe.'],
 canales:['Canales iónicos','Proteínas que dejan pasar iones. El sodio (amarillo) entra y despolariza; el potasio (morado) sale y regresa la membrana al reposo.'],
 mito:['Mitocondrias','Producen el ATP que gasta la bomba de sodio y potasio. El cerebro usa cerca del 20 % de la energía del cuerpo.'],
 golgi:['Aparato de Golgi','Empaqueta las proteínas recién hechas y las manda a la membrana, como los canales y los receptores.'],
 re:['Retículo endoplásmico','Fabrica proteínas y guarda calcio dentro de la célula.']
};

/* ---------- sensores Bluetooth ---------- */
const EMG_SVC='b4649686-36ab-4b5d-85d3-7394795e25db',EMG_CHR='b4649687-36ab-4b5d-85d3-7394795e25db';
const POT_SVC='15b4da0a-3c23-48d8-b5f0-ffcf5fd88952',POT_CHR='15b4da0b-3c23-48d8-b5f0-ffcf5fd88952';
function pack(vals){const n=vals.reduce((a,v)=>a+v[1],0),b=new DataView(new ArrayBuffer(n));let o=0;vals.forEach(([v,s])=>{if(s===1)b.setUint8(o,v);else if(s===2)b.setUint16(o,v,true);else b.setUint32(o,v,true);o+=s;});return b;}
function emgProc(){let base=2048,env=0,mx=60;
 return raw=>{if(raw.some(v=>v===0xFFFF))return{off:true,lvl:0};
  for(const v of raw){base+=(v-base)*.004;const r=Math.abs(v-base);env+=(r-env)*.04;mx=Math.max(mx*.9997,env,60);}
  return{off:false,lvl:clamp((env-mx*.08)/(mx*.8),0,1)};};}
const SENSORES=[
 {id:'emg',name:'Músculo propio (ESP32 + sensor EMG)',desc:'Tu actividad muscular maneja la entrada de la red: aprieta el puño y llegan más impulsos a la neurona. El circuito y el código del ESP32 están en docs/sensores.md.',
  service:EMG_SVC,char:EMG_CHR,wait:'Conectado. Pon los electrodos sobre el antebrazo y aprieta el puño.',
  parse:null,apply(v,P){if(v.off)return [];P.red=Math.round(5+175*v.lvl);return ['red'];},
  show(v,P){return v.off?'Electrodos sueltos: revisa los cables.':`Actividad muscular ${Math.round(v.lvl*100)} % · red al ${Math.round(P.red)} %`;},
  demo:{ms:20,gen:null}},
 {id:'pot',name:'Perilla de corriente (ESP32 + potenciómetro)',desc:'Un potenciómetro en el ESP32 inyecta corriente en el soma, como el electrodo de un laboratorio de electrofisiología.',
  service:POT_SVC,char:POT_CHR,wait:'Conectado. Gira la perilla.',
  parse(dv){return{raw:dv.getUint16(0,true)};},apply(v,P){P.iinj=Math.round(v.raw/4095*3/.05)*.05;P.modo=0;return ['iinj'];},
  show(v,P){return `Perilla en ${Math.round(v.raw/40.95)} % · ${fmt(P.iinj,2)} nA al soma`;},
  demo:{ms:100,gen(t){const x=(Math.sin(t/4-1.4)+1)/2;return pack([[Math.round(x*x*2600),2]]);}}},
 {id:'temp',name:'Termómetro Bluetooth',desc:'Termómetros con el perfil estándar de temperatura. Tu temperatura cambia la velocidad de los canales iónicos (Q10 = 3).',
  service:'health_thermometer',char:'temperature_measurement',wait:'Conectado. Toma tu temperatura.',
  parse(dv){const f=dv.getUint8(0),u=dv.getUint32(1,true);let mm=u&0xFFFFFF;if(mm&0x800000)mm-=0x1000000;let e=(u>>>24)&0xFF;if(e&0x80)e-=0x100;let c=mm*Math.pow(10,e);if(f&1)c=(c-32)/1.8;return isFinite(c)&&c>25&&c<45?{c}:null;},
  apply(v,P){P.temp=Math.round(clamp(v.c,20,42)*10)/10;return ['temp'];},
  show(v){return `Tu temperatura: ${fmt(v.c,1)} °C`+(v.c>=38?' · con fiebre los canales se cierran antes y el impulso dura menos':'');},
  demo:{ms:2000,gen(t){const c=36.6+1.6*Math.max(0,Math.sin(t/20));const m=Math.round(c*10);return pack([[0,1],[((0xFF)<<24|(m&0xFFFFFF))>>>0,4]]);}}}
];
{const e=SENSORES[0];let proc=emgProc();e.parse=(dv)=>{const raw=[];for(let o=0;o+1<dv.byteLength;o+=2)raw.push(dv.getUint16(o,true));return proc(raw);};
 let ph=0;e.demo.gen=t=>{const a=(Math.sin(t/2.2)>.2?1:.06)*(.6+.4*Math.sin(t*1.3)),b=new DataView(new ArrayBuffer(20));for(let i=0;i<10;i++){ph+=1;b.setUint16(i*2,Math.round(clamp(2048+(Math.random()-.5)*2*(40+900*a)+30*Math.sin(ph/8),0,4094)),true);}return b;};}

/* ---------- panel explicativo ---------- */
function circuito(o){
 const v=x=>isFinite(x)?Math.round(x):'–';
 return `<svg viewBox="0 0 340 190" role="img" aria-label="Circuito equivalente de la membrana: capacitor en paralelo con las ramas de sodio, potasio y fuga">
 <g fill="none" stroke="var(--mute)" stroke-width="2"><path d="M20 30H320M20 160H320"/>
 <path d="M50 30V85M50 105V160"/><path d="M36 85H64M36 105H64" stroke="var(--ink)"/>
 ${[['Na⁺','var(--warn)',125],['K⁺','#a77bff',205],['fuga','var(--mute)',285]].map(([n,c,x])=>`<path d="M${x} 30V48M${x} 92V112M${x} 132V160"/><rect x="${x-9}" y="48" width="18" height="44" stroke="${c}"/><path d="M${x-18} 112H${x+18}M${x-10} 120H${x+10}" stroke="${c}"/><path d="M${x+14} 56l-28 28" stroke="${c}"/>`).join('')}</g>
 <g font-family="Inter,sans-serif" font-size="13" fill="var(--ink)"><text x="10" y="20">Afuera</text><text x="10" y="182">Adentro</text>
 <text x="64" y="99" fill="var(--mute)">Cm</text>
 <text x="140" y="74" fill="var(--warn)">g Na⁺</text><text x="140" y="128" fill="var(--warn)">${v(o&&o.ENa)} mV</text>
 <text x="220" y="74" fill="#a77bff">g K⁺</text><text x="220" y="128" fill="#a77bff">${v(o&&o.EK)} mV</text>
 <text x="300" y="74" fill="var(--mute)">gL</text><text x="296" y="148" fill="var(--mute)">${v(o&&o.EL)}</text></g></svg>`;}

function estado(o){
 if(!o||!isFinite(o.rate))return{text:'Calculando',color:'var(--mute)'};
 if(o.condOk===false)return{text:'Falla la conducción',color:'var(--red)'};
 if(o.rate<.5)return{text:'En reposo',color:'var(--mute)'};
 if(o.rate<6)return{text:'Disparo lento',color:'var(--mint)'};
 if(o.rate<40)return{text:'Disparo regular',color:'var(--mint)'};
 return{text:'Disparo muy rápido',color:'var(--warn)'};}

const B={iinj:0,modo:0,fpul:20,red:50,inh:100,sinap:100,mg:1,ko:4,temp:36,ttx:0,tea:0,adap:1,gca:.03,mielina:100,ts:0};
const pv=o=>Object.assign({},B,o);

Engine.register({
 id:'neuronal',name:'Simulación neuronal',short:'Neuronal',subtitle:'Neurona piramidal de la corteza en 3D',cfgLabel:'Configurar neurona',
 lead:'Elige un experimento o ajusta la neurona, la red y el medio. El modelo resuelve 171 compartimentos y 48 neuronas vecinas en tiempo real.',
 disclaimer:'Modelo de investigación simplificado para aprender. Las cifras son del orden de las medidas en neuronas piramidales de la corteza de roedor a 36 °C; no sirve para decisiones médicas.',
 params:{
  iinj:{label:'Corriente en el soma',unit:'nA',min:0,max:3,step:.05,dp:2,hint:'Más corriente, más disparos',help:'El umbral está cerca de 0,45 nA'},
  fpul:{label:'Frecuencia de los pulsos',unit:'Hz',min:1,max:300,step:1,dp:0,hint:'Solo en el modo de pulsos',help:'Pulsos de 3 ms'},
  red:{label:'Actividad de la red',unit:'%',min:0,max:200,step:1,dp:0,hint:'Entrada de otras áreas del cerebro',help:'0 apaga la red'},
  inh:{label:'Fuerza de la inhibición',unit:'%',min:0,max:300,step:5,dp:0,hint:'Sinapsis GABA de las interneuronas',help:'100 es lo normal'},
  sinap:{label:'Fuerza sináptica',unit:'%',min:0,max:300,step:5,dp:0,hint:'Peso de todas las sinapsis',help:'100 es lo normal'},
  mg:{label:'Magnesio afuera',unit:'mM',min:0,max:3,step:.1,dp:1,hint:'Tapa el canal NMDA',help:'Normal: 1 a 2'},
  ko:{label:'Potasio afuera',unit:'mM',min:2,max:16,step:.5,dp:1,hint:'Mueve el potencial de reposo',help:'Normal: 3,5 a 5'},
  temp:{label:'Temperatura',unit:'°C',min:20,max:42,step:.5,dp:1,hint:'Cambia la velocidad de los canales',help:'Cuerpo: 36 a 37'},
  ttx:{label:'Tetrodotoxina (bloquea Na⁺)',unit:'%',min:0,max:100,step:1,dp:0,hint:'Toxina del pez globo',help:'Porcentaje de canales bloqueados'},
  tea:{label:'Tetraetilamonio (bloquea K⁺)',unit:'%',min:0,max:100,step:1,dp:0,hint:'Alarga el potencial de acción',help:'Porcentaje de canales bloqueados'},
  adap:{label:'Adaptación (corriente M y SK)',unit:'×',min:0,max:3,step:.1,dp:1,hint:'Frena el disparo sostenido',help:'1 es lo normal'},
  gca:{label:'Canales de calcio tipo L',unit:'mS/cm²',min:0,max:.3,step:.01,dp:2,hint:'Más calcio en las dendritas',help:'Normal: 0,03'},
  mielina:{label:'Mielina del axón',unit:'%',min:0,max:100,step:1,dp:0,hint:'Menos mielina, conducción lenta',help:'100 es un axón sano'}
 },
 selects:{
  modo:{label:'Estímulo',help:'Cómo se aplica la corriente',options:[[0,'Corriente continua'],[1,'Pulsos'],[2,'Escalones de 200 ms']]},
  ts:{label:'Velocidad del tiempo',help:'Milisegundos de la neurona por cada segundo en pantalla',options:[[0,'Automática: se frena en cada impulso'],[20,'20 ms por segundo'],[5,'5 ms por segundo'],[1,'1 ms por segundo'],[.2,'0,2 ms por segundo']]}
 },
 groups:[{name:'Estímulo',keys:['iinj','modo','fpul','ts']},{name:'Red y sinapsis',keys:['red','inh','sinap','mg']},{name:'Medio y fármacos',keys:['ko','temp','ttx','tea']},{name:'Membrana y axón',keys:['adap','gca','mielina']}],
 presets:[
  {id:'red',n:'Red cortical activa',d:'48 neuronas vecinas mandan impulsos: excitación y su freno, la inhibición.',v:pv({})},
  {id:'reg',n:'Corriente en el soma',d:'Un electrodo inyecta 0,7 nA y la neurona dispara con adaptación.',v:pv({red:0,iinj:.7})},
  {id:'reposo',n:'En reposo',d:'Sin estímulos: la membrana descansa cerca de −70 mV.',v:pv({red:0})},
  {id:'pul',n:'Pulsos de estímulo',d:'Pulsos breves de 2 nA a 20 Hz; cada uno provoca un impulso.',v:pv({red:0,iinj:2,modo:1,fpul:20})},
  {id:'em',n:'Esclerosis múltiple',d:'El axón perdió 70 % de la mielina: el impulso viaja mucho más lento.',v:pv({red:0,iinj:.7,mielina:30})},
  {id:'ttx',n:'Tetrodotoxina',d:'El veneno del pez globo tapa los canales de sodio.',v:pv({ttx:100})},
  {id:'k',n:'Hiperpotasemia',d:'Potasio alto afuera: la membrana se despolariza.',v:pv({red:0,ko:11})},
  {id:'epi',n:'Sin magnesio',d:'Los canales NMDA quedan abiertos y la red se vuelve epileptiforme.',v:pv({mg:0})}
 ],
 disabled:P=>P.modo==1?[]:['fpul'],
 createModel:NS.createModel,
 sensors:SENSORES,
 lessons:[
  {t:'Bloquea el sodio',from:'reg',set:{ttx:100},q:'Con TTX al 100 %, ¿la neurona puede disparar aunque le sigas dando corriente?',a:'No. Sin canales de Na⁺ no hay corriente que regenere el impulso: el voltaje sube un poco con la corriente y se queda ahí. Por eso el pez globo mal preparado paraliza.'},
  {t:'Quita la mielina',from:'reg',set:{mielina:25},q:'Baja la mielina al 25 %. ¿Cambia el impulso en el soma, o solo la velocidad en el axón?',a:'El impulso del soma casi no cambia, pero la velocidad cae de unos 3 m/s a menos de 0,5 m/s. Sin mielina la capacitancia del internodo crece y hay que cargar mucha más membrana entre nodos.'},
  {t:'Fiebre y mielina dañada',from:'em',set:{mielina:35,temp:40},q:'Con poca mielina, sube la temperatura a 40 °C. ¿Qué le pasa a la conducción?',a:'Los canales de Na⁺ se cierran más rápido con el calor, el impulso es más corto y carga peor el internodo dañado: la velocidad cae a la mitad, de unos 0,43 a 0,22 m/s, y la conducción queda al borde de fallar. Es el fenómeno de Uhthoff: en la esclerosis múltiple los síntomas empeoran con el calor.'},
  {t:'Potasio alto',from:'reposo',set:{ko:12},q:'Sube el potasio de afuera a 12 mM. ¿Qué le pasa al potencial de reposo y al disparo?',a:'E_K se vuelve menos negativo (Nernst), la membrana se despolariza y la neurona dispara sola, rápido y con impulsos más pequeños. Si sigue subiendo, los canales de Na⁺ se inactivan y la neurona se bloquea.'},
  {t:'Quita el magnesio',from:'red',set:{mg:0},q:'Sin magnesio afuera, ¿qué pasa con los canales NMDA y con el disparo?',a:'El Mg²⁺ tapa el poro del NMDA cuando la membrana está en reposo. Sin él, cada sinapsis deja pasar mucha más corriente y calcio: el disparo se acelera a más de 50 Hz, como en los modelos de epilepsia.'},
  {t:'Sin inhibición',from:'red',set:{inh:0},q:'Apaga las sinapsis GABA. ¿Cuánto cambia la frecuencia?',a:'Se triplica o más. Las interneuronas en cesta, candelabro y Martinotti frenan a la piramidal; sin ellas, la excitación queda sin contrapeso.'},
  {t:'Período refractario',from:'pul',set:{fpul:150},q:'Pulsos a 150 Hz. ¿La neurona sigue cada pulso?',a:'No. Después de cada impulso los canales de Na⁺ siguen inactivados y el K⁺ sigue abierto unos milisegundos: varios pulsos caen en el período refractario y la neurona solo responde a algunos.'},
  {t:'Bloquea el potasio',from:'reg',set:{tea:80},q:'Con TEA al 80 %, ¿el impulso dura más o menos?',a:'Dura más: sin los canales de K⁺ la repolarización depende de la fuga y de la inactivación del Na⁺, y el ancho pasa de unos 0,7 ms a más de 1 ms.'},
  {t:'Quita la adaptación',from:'reg',set:{adap:0},q:'Apaga las corrientes M y SK. ¿Qué le pasa a la frecuencia?',a:'Sube mucho. Esas corrientes de K⁺ se acumulan con cada impulso y separan los siguientes; sin ellas la neurona dispara de forma regular y rápida.'},
  {t:'Frío',from:'reg',set:{temp:28},q:'Baja la temperatura a 28 °C. ¿El impulso será más alto o más bajo?',a:'Más alto y más ancho. Los canales se abren y cierran más lento (Q10 = 3), así que el Na⁺ tiene más tiempo para despolarizar antes de que el K⁺ lo frene.'}
 ],
 record:{vs:m=>m.V[0],vn:m=>m.V[m.nodoN],vt:m=>m.V[m.penacho],gna:m=>m.iNaS,gk:m=>m.iKS,ga:m=>m.gAMPA,gn:m=>m.gNMDA,gg:m=>m.gGABA,ca:m=>m.ca[0],cat:m=>m.ca[m.penacho]},
 charts:[
  {title:'Potencial de membrana',sub:'mV · soma, último nodo de Ranvier y penacho apical',range:[-100,60],step:40,series:[{k:'vt',name:'Penacho',color:'var(--blue)',w:1.6},{k:'vn',name:'Nodo',color:'var(--mint)',w:1.6,dash:[5,4]},{k:'vs',name:'Soma',color:'var(--red)',w:2.4}]},
  {title:'Conductancias del soma',sub:'mS/cm² · canales de sodio y de potasio',min:10,series:[{k:'gna',name:'Na⁺',color:'var(--warn)',w:2.2},{k:'gk',name:'K⁺',color:'#a77bff',w:2}]},
  {title:'Sinapsis',sub:'nS · AMPA, NMDA y GABA-A en toda la neurona',min:2,series:[{k:'ga',name:'AMPA',color:'var(--pink)',w:1.8},{k:'gn',name:'NMDA',color:'var(--mint)',w:1.8},{k:'gg',name:'GABA',color:'var(--blue)',w:1.8}]},
  {title:'Calcio',sub:'µM · debajo de la membrana del soma y del penacho',min:.3,dp:2,series:[{k:'ca',name:'Soma',color:'var(--red)',w:2},{k:'cat',name:'Penacho',color:'var(--mint)',w:2}]}
 ],
 figures:(o)=>[
  {label:'Frecuencia de disparo',value:isFinite(o.rate)?fmt(o.rate,o.rate<10?1:0):'–',big:true,tag:estado(o)},
  {label:'Potencial promedio',value:fmt(o.vm,0),unit:'mV'},
  {label:'Umbral',value:isFinite(o.thr)?fmt(o.thr,0):'–',unit:'mV'},
  {label:'Pico',value:isFinite(o.peak)&&o.peak>-200?fmt(o.peak,0):'–',unit:'mV'},
  {label:'Duración',value:isFinite(o.w)?fmt(o.w,2):'–',unit:'ms'},
  {label:'Velocidad en el axón',value:o.condOk===false?'Falla':o.cv>0?fmt(o.cv,1):'–',unit:o.condOk===false?'':'m/s'},
  {label:'Retropropagación',value:isFinite(o.bap)?fmt(o.bap,0):'–',unit:'mV en el penacho'},
  {label:'Red E / I',value:(isFinite(o.re)?Math.round(o.re):'–')+' / '+(isFinite(o.ri)?Math.round(o.ri):'–'),unit:'Hz'}
 ],
 estimate:o=>{const EK=NS.nernst(o.temp,o.ko,140,1),ENa=NS.nernst(o.temp,145,15,1),ek0=NS.nernst(36,4,140,1),ena0=NS.nernst(36,145,15,1),fr=(-70-ek0)/(ena0+70),EL=(EK+fr*ENa)/(1+fr);
  return 'Estimado antes de simular: E<sub>K</sub> <b>'+fmt(EK,0)+' mV</b> · E<sub>Na</sub> <b>'+fmt(ENa,0)+' mV</b> · reposo <b>≈ '+fmt(EL,0)+' mV</b>';},
 info:(P,o)=>{const lam=d=>Math.sqrt((1/.0001)*(d*1e-4)/(4*150))*1e4;
  return `<h2>Cómo funciona el modelo</h2>
  <p class="sub">La membrana es un circuito RC con baterías: cada ion empuja hacia su potencial de Nernst a través de canales que se abren y cierran.</p>
  <div class="circ">${circuito(o)}
   <div class="eq">
    <div><code>Cm·dV/dt = −Σ g(V−E) + (V<sub>vecino</sub>−V)/R<sub>a</sub></code></div>
    <div><code>g<sub>Na</sub> = ḡ·m³h &nbsp; g<sub>K</sub> = ḡ·n⁴</code></div>
    <div>Nernst: <b>E = (RT/zF)·ln([afuera]/[adentro])</b></div>
    <div>Constante de espacio de una dendrita de 2 µm: <b>λ ≈ ${Math.round(lam(2))} µm</b></div>
   </div></div>
  <p class="note">La neurona está dividida en 171 compartimentos: soma, dendritas basales y apical con 6 árboles basales que cumplen la regla 3/2 de Rall, cono axónico, segmento inicial con mucho sodio (ahí nace el impulso), 9 internodos con mielina y 8 nodos de Ranvier. Cada paso resuelve la ecuación del cable con el método implícito de Hines, el mismo que usa el programa NEURON.</p>
  <p class="note">Canales: sodio y potasio de Hodgkin y Huxley con la cinética cortical de Traub y Miles, corriente M y canal SK (adaptación), calcio tipo L en las dendritas. Sinapsis AMPA, NMDA con bloqueo por magnesio y GABA-A, con liberación al azar y depresión por uso. Las 48 neuronas vecinas son 36 piramidales y 12 interneuronas en cesta, candelabro y Martinotti, cada una con 4 sinapsis sobre la neurona.</p>
  <p class="note">En la vista 3D, el color de la membrana es el voltaje: azul en reposo, magenta cerca del umbral, naranja al despolarizarse y amarillo en el pico del impulso. Con la velocidad automática el tiempo se frena en cada impulso para que lo veas nacer en el segmento inicial, saltar de nodo en nodo y regresar por las dendritas.</p>`;},
 scene
});
})();
