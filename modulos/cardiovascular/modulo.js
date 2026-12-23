/* Módulo 1: sistema cardiovascular con modelo Windkessel (circuito RC). */
(function(){
const {clamp,fmt,sm}=Engine.util;

function cls(s,d){
 if(s<90||d<60)return{text:'Presión baja',color:'var(--blue)'};
 if(s>=140||d>=90)return{text:'Hipertensión etapa 2',color:'var(--red)'};
 if(s>=130||d>=80)return{text:'Hipertensión etapa 1',color:'var(--warn)'};
 if(s>=120)return{text:'Elevada',color:'var(--warn)'};
 return{text:'Normal',color:'var(--mint)'};
}

/* ---------- modelo ---------- */
function createModel(P){
 const M={ecg:0,cycles:0,q:0,pc:90,pao:90,plv:8,vol:120,af:0,pao0:90,paoE:100,edp:8,hr:72,sv:70,esv:50,T:.83,Ts:.3,tb:0,phase:'',out:null,
  beat:{mx:-1e9,mn:1e9,sum:0,n:0,g:0,qmx:0}};
 function newBeat(){M.hr=P.hr;M.sv=P.sv;M.esv=P.esv;M.T=60/M.hr;M.Ts=Math.min(.33*Math.sqrt(M.T),.5*M.T);M.pao0=M.pao;M.edp=clamp(6+.1*(M.esv-50),4,26);}
 M.reset=()=>{M.pc=P.hr*P.sv/60*P.r;M.pao=M.pc;M.tb=0;M.out=null;M.beat={mx:-1e9,mn:1e9,sum:0,n:0,g:0,qmx:0};newBeat();};
 M.step=dt=>{
  M.tb+=dt;
  if(M.tb>=M.T){const b=M.beat;if(b.n)M.out={sys:b.mx,dia:b.mn,map:b.sum/b.n,g:b.g,qmx:b.qmx,hr:M.hr,sv:M.sv,esv:M.esv};
   M.beat={mx:-1e9,mn:1e9,sum:0,n:0,g:0,qmx:0};M.tb-=M.T;newBeat();M.cycles++;}
  const tI=.045,tR=.07,Ts=M.Ts,x=M.tb-tI,edv=M.esv+M.sv,edp=M.edp;
  const q=x>0&&x<Ts?M.sv*Math.PI/(2*Ts)*Math.sin(Math.PI*x/Ts):0;   // fuente de corriente: medio seno
  const zc=P.model==2?0:P.zc;
  M.pc+=dt*(q-M.pc/P.r)/P.c;                                        // C·dPc/dt = Q − Pc/R
  M.q=q;M.pao=M.pc+zc*q;                                            // caída en Zc
  const g=P.st/100*6e-4*q*q;                                        // gradiente de la válvula (Bernoulli)
  if(x<=0){M.plv=edp+(M.pao0-edp)*sm(M.tb/tI);M.vol=edv;M.af=.05;M.phase='Contracción isovolumétrica';}
  else if(x<Ts){M.plv=M.pao+g;M.paoE=M.plv;M.vol=edv-M.sv*(1-Math.cos(Math.PI*x/Ts))/2;M.af=.05+.65*x/Ts;M.phase='Sístole: eyección';}
  else if(x<Ts+tR){const u=(x-Ts)/tR;M.plv=M.paoE*(1-sm(u))+edp*.35*sm(u);M.vol=M.esv;M.af=.7+.3*u;M.phase='Relajación isovolumétrica';}
  else{const u=Math.min(1,(x-Ts-tR)/Math.max(.001,M.T-tI-Ts-tR)),a=Math.min(u/.7,1),k=sm((u-.8)/.2);
   M.plv=edp*(.35+.45*a+.2*k);M.vol=M.esv+M.sv*(.75*(1-(1-a)**2)+.25*k);M.af=u<.8?1-.4*Math.min(u/.4,1):.6*(1-k);M.phase=u<.8?'Diástole: llenado':'Contracción auricular';}
  const G=(c,w,a)=>a*Math.exp(-(((M.tb-c)/w)**2));
  M.ecg=G(M.T-.12,.025,.15)+G(.025,.008,-.12)+G(.04,.009,1.25)+G(.055,.009,-.3)+G(tI+.85*Ts,.05,.32);
  const b=M.beat;if(M.pao>b.mx)b.mx=M.pao;if(M.pao<b.mn)b.mn=M.pao;b.sum+=M.pao*dt;b.n+=dt;if(g>b.g)b.g=g;if(q>b.qmx)b.qmx=q;
 };
 M.reset();
 return M;
}

/* ---------- circuito RC ---------- */
function circuit(P){
 const two=P.model==2,r=fmt(P.r,2),c=fmt(P.c,2),z=fmt(P.zc,3);
 const zig=(x,y,len)=>{let p='M'+x+' '+y;const s=len/6;for(let i=0;i<6;i++)p+=' l'+(s/2)+' '+(i%2?8:-8)+' l'+(s/2)+' '+(i%2?-8:8);return p;};
 const zigV=(x,y,len)=>{let p='M'+x+' '+y;const s=len/6;for(let i=0;i<6;i++)p+=' l'+(i%2?8:-8)+' '+(s/2)+' l'+(i%2?-8:8)+' '+(s/2);return p;};
 return `<svg viewBox="0 0 440 230" role="img" aria-label="Circuito Windkessel">
 <g fill="none" stroke="var(--ink)" stroke-width="2">
  <path d="M60 60 V95 M60 155 V190 H380 M60 60 H120 ${two?'H200':''}"/>
  ${two?'':`<path d="${zig(120,60,80)}" stroke="var(--pink)"/>`}
  <path d="M200 60 H380 M260 60 V108 M260 122 V190 M330 60 V80 M330 160 V190"/>
  <path d="M244 108 H276 M244 122 H276" stroke="var(--blue)" stroke-width="3"/>
  <path d="${zigV(330,80,80)}" stroke="var(--red)"/>
  <circle cx="60" cy="125" r="30" stroke="var(--mint)"/>
  <path d="M60 140 V108 M52 116 L60 106 L68 116" stroke="var(--mint)"/>
 </g>
 <circle cx="200" cy="60" r="4" fill="var(--ink)"/>
 <text x="16" y="30">Ventrículo</text><text class="m" x="16" y="214">Q(t): flujo = corriente</text>
 ${two?'':`<text x="160" y="38" text-anchor="middle">Zc</text><text class="m" x="160" y="90" text-anchor="middle">${z}</text>`}
 <text x="206" y="44">P(t): presión = voltaje</text>
 <text x="238" y="150" text-anchor="end">C</text><text class="m" x="238" y="168" text-anchor="end">${c}</text>
 <text x="346" y="116">R</text><text class="m" x="346" y="134">${r}</text>
 <text class="m" x="390" y="214" text-anchor="end">tejidos</text></svg>`;
}

/* ---------- escena 3D ---------- */
function scene(T,root,U){
 const {murrayTree,segMesh,rng}=Engine.util;
 const CL=U&&U.clip?[U.clip]:[];
 const col=h=>new T.Color(h).convertSRGBToLinear();   // los colores sRGB se pasan a lineal para que no salgan rosados
 // textura de fibra muscular: mapa de normales generado (sin imágenes externas)
 function fiberMap(N,f1,f2,amp){const d=new Uint8Array(N*N*4),h=new Float32Array(N*N),TAU=Math.PI*2;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N,v=y/N,w=.9*Math.sin(TAU*(3*u+2*v))+.6*Math.sin(TAU*(5*u-7*v))+.35*Math.sin(TAU*(11*u+13*v));
   h[y*N+x]=.6*Math.sin(TAU*(f1*u+f2*v)+1.3*w)+.25*Math.sin(TAU*(2*f1*u+2*f2*v+.3*w))+.15*Math.sin(TAU*(17*u+29*v))*Math.sin(TAU*(23*u-19*v));}
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const g=(a,b)=>h[((b+N)%N)*N+((a+N)%N)],dx=(g(x+1,y)-g(x-1,y))*amp,dy=(g(x,y+1)-g(x,y-1))*amp,l=Math.hypot(dx,dy,1),i=(y*N+x)*4;
   d[i]=(-dx/l*.5+.5)*255;d[i+1]=(-dy/l*.5+.5)*255;d[i+2]=(1/l*.5+.5)*255;d[i+3]=255;}
  const t=new T.DataTexture(d,N,N,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;}
 const fibra=fiberMap(256,7,-11,1.6),fibraFina=fiberMap(128,4,12,1.4);fibra.repeat.set(3,2);
 // interior oscuro en los cortes de los vasos
 const backDark=(m,k)=>{m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n if(!gl_FrontFacing) diffuseColor.rgb*='+k.toFixed(2)+';');};m.customProgramCacheKey=()=>'back'+k;return m;};
 const R=rng(7);
 // superficie del corazón: esfera deformada con surcos y relieve fino
 function deform(x,y,z,out){
  const t=(y+1)/2,k=.5+.5*Math.pow(t,.7);
  let X=x*k*(x>0?1.1:.97),Z=z*k*.86,Y=y*1.18;
  const gx=x-(.08+.22*y),dent=.075*Math.exp(-gx*gx/.012)*Math.max(0,z);
  const gb=y-(.55+.12*x),ring=.04*Math.exp(-gb*gb/.01);
  X*=1-dent-ring;Z*=1-dent-ring;
  if(Y>.9)Y=.9+(Y-.9)*.35;
  const n=1+.012*Math.sin(7*x+3*y)*Math.cos(5*z-2*y)+.006*Math.sin(17*x+11*z)*Math.sin(13*y)+.0035*Math.sin(31*x-23*y+19*z);
  return out.set(X*n,Y*n,Z*n);
 }
 const hg=new T.SphereGeometry(1,128,96),pa=hg.attributes.position,v=new T.Vector3();
 for(let i=0;i<pa.count;i++){deform(pa.getX(i),pa.getY(i),pa.getZ(i),v);pa.setXYZ(i,v.x,v.y,v.z);}
 hg.computeVertexNormals();
 // color por vértice: rojo profundo, más oscuro en el ápex, grasa blanquecina en los surcos y la base
 {const cA=col(0x4c0812),cB=col(0x8a1521),cF=col(0xe9d2a8),cT=new T.Color(),cs=new Float32Array(pa.count*3),sp=new T.Vector3();
  const raw=new T.SphereGeometry(1,128,96).attributes.position;
  for(let i=0;i<pa.count;i++){sp.set(raw.getX(i),raw.getY(i),raw.getZ(i));const x=sp.x,y=sp.y,z=sp.z,h=(y+1)/2;
   const n=.5+.5*Math.sin(9*x+4*y)*Math.cos(7*z-3*y),n2=.5+.5*Math.sin(23*x-17*y+11*z);
   cT.copy(cA).lerp(cB,Math.min(1,Math.pow(h,1.3)*1.15)).multiplyScalar(.82+.22*n+.08*n2);
   const gb=y-(.76+.08*x),gx=x-(.08+.22*y),gp=x+(.15-.2*y);
   let fat=.9*Math.exp(-gb*gb/.0035)+.55*Math.exp(-gx*gx/.0018)*Math.max(0,z)*Math.max(0,h-.35)*1.6+.45*Math.exp(-gp*gp/.002)*Math.max(0,-z)*Math.max(0,h-.4)*1.6;
   fat+=Math.max(0,h-.93)*6;fat*=.45+.8*n2*n;cT.lerp(cF,Math.min(.85,fat));
   cs[i*3]=cT.r;cs[i*3+1]=cT.g;cs[i*3+2]=cT.b;}
  hg.setAttribute('color',new T.BufferAttribute(cs,3));}
 const hm=new T.MeshPhysicalMaterial({color:0xffffff,vertexColors:true,roughness:.42,metalness:0,clearcoat:1,clearcoatRoughness:.08,normalMap:fibra,normalScale:new T.Vector2(.3,.3),emissive:col(0x1c0204),emissiveIntensity:.2,envMapIntensity:1,side:T.DoubleSide,clippingPlanes:CL});
 // onda de activación eléctrica: cada vértice tiene su tiempo de despolarización (del ápex y el tabique hacia la base)
 const act=new Float32Array(pa.count);
 for(let i=0;i<pa.count;i++){const sp=v.set(pa.getX(i),pa.getY(i),pa.getZ(i)).normalize(),h=(sp.y+1)/2,gx=sp.x-(.08+.22*sp.y);act[i]=.014+.05*Math.pow(h,.85)+.012*(1-Math.exp(-gx*gx/.06));}
 hg.setAttribute('act',new T.BufferAttribute(act,1));
 const EU={uE:{value:-1},uOn:{value:1}};
 hm.onBeforeCompile=sh=>{Object.assign(sh.uniforms,EU);
  sh.vertexShader='attribute float act;\nvarying float vAct;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vAct=act;');
  sh.fragmentShader='uniform float uE;\nuniform float uOn;\nvarying float vAct;\n'+sh.fragmentShader
   .replace('#include <color_fragment>','#include <color_fragment>\n if(!gl_FrontFacing) diffuseColor.rgb=vec3(.15,.012,.02);')
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n float dd=(uE-vAct)/.016;\n float wv=exp(-dd*dd)*uOn;\n float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);\n totalEmissiveRadiance+=vec3(1.,.74,.36)*wv*1.4+vec3(1.,.3,.38)*fr*.28*float(gl_FrontFacing);');};
 hm.customProgramCacheKey=()=>'corazon-act';
 const heart=new T.Mesh(hg,hm);
 const hpiv=new T.Group();hpiv.rotation.set(-.15,.25,.42);hpiv.position.set(0,-.05,.1);root.add(hpiv);hpiv.add(heart);
 // cavidades: se ven con el corte frontal y cambian de tamaño con el volumen
 const cavM=c=>new T.MeshPhysicalMaterial({color:c,roughness:.25,clearcoat:.4,side:T.DoubleSide,clippingPlanes:CL,emissive:c,emissiveIntensity:.15});
 const cg=new T.SphereGeometry(1,48,36);
 const lv=new T.Mesh(cg,cavM(col(0x8e0f1f)));lv.position.set(.27,-.12,-.04);lv.rotation.z=.18;heart.add(lv);
 const rv=new T.Mesh(cg,cavM(col(0x2c2a72)));rv.position.set(-.4,0,.04);rv.rotation.z=-.2;heart.add(rv);

 // coronarias: árbol fractal que crece sobre la superficie
 const corSegs=[];
 function surfTree(p,t,ang,r,d,maxD,seg){
  for(let k=0;k<3;k++){
   const p2=p.clone().addScaledVector(t,ang/3).normalize();
   t=t.clone().sub(p2.clone().multiplyScalar(t.dot(p2))).normalize();
   const turn=(R()-.5)*.35;t=t.multiplyScalar(Math.cos(turn)).add(new T.Vector3().crossVectors(p2,t).multiplyScalar(Math.sin(turn))).normalize();
   seg.push({a:deform(p.x,p.y,p.z,new T.Vector3()).multiplyScalar(1.006),b:deform(p2.x,p2.y,p2.z,new T.Vector3()).multiplyScalar(1.006),r,d});p=p2;}
  if(d>=maxD)return;
  const al=.35+R()*.15,rr=[r*Math.cbrt(1-al),r*Math.cbrt(al)],an=[.32+R()*.15,-(.55+R()*.25)];
  rr.forEach((ri,i)=>{const tt=t.clone().multiplyScalar(Math.cos(an[i])).add(new T.Vector3().crossVectors(p,t).multiplyScalar(Math.sin(an[i]))).normalize();surfTree(p,tt,ang*(i?.62:.85),ri,d+1,maxD,seg);});
 }
 const P0=new T.Vector3(.26,.82,.51).normalize(),P1=new T.Vector3(.21,.6,.77).normalize();
 surfTree(P0,P1.clone().sub(P0).normalize(),.6,.03,0,5,corSegs);
 const cx0=new T.Vector3(.58,.68,.3).normalize();surfTree(cx0,new T.Vector3().crossVectors(new T.Vector3(0,1,0),cx0).normalize().negate(),.6,.028,0,4,corSegs);
 const rc0=new T.Vector3(-.42,.7,.58).normalize();surfTree(rc0,new T.Vector3().crossVectors(new T.Vector3(0,1,0),rc0).normalize(),.6,.03,0,4,corSegs);
 const corMesh=segMesh(T,corSegs,new T.MeshPhysicalMaterial({color:0xffffff,roughness:.28,clearcoat:1,clearcoatRoughness:.1,clippingPlanes:CL}),6);heart.add(corMesh);
 const corBase=col(0x9a1a26);
 corSegs.forEach((sg,i)=>corMesh.setColorAt(i,corBase));

 // aurículas y orejuela
 const sg=new T.SphereGeometry(1,48,32);
 const lumpy=(k,s)=>{const g=new T.SphereGeometry(1,64,48),q=g.attributes.position,w=new T.Vector3();
  for(let i=0;i<q.count;i++){w.set(q.getX(i),q.getY(i),q.getZ(i));const f=1+k*(Math.sin(s+5*w.x+3*w.y)*Math.cos(4*w.z-2*s)+.5*Math.sin(13*w.x-9*w.z+s)*Math.sin(11*w.y));q.setXYZ(i,w.x*f,w.y*f,w.z*f);}
  g.computeVertexNormals();return g;};
 // orejuela: lóbulo alargado con borde festoneado
 const earG=(()=>{const g=new T.SphereGeometry(1,64,40),q=g.attributes.position,w=new T.Vector3();
  for(let i=0;i<q.count;i++){w.set(q.getX(i),q.getY(i),q.getZ(i));const a=Math.atan2(w.z,w.x),f=1+.16*Math.sin(7*a)*(1-Math.abs(w.y))+.05*Math.sin(19*a+3*w.y);q.setXYZ(i,w.x*f,w.y*(1-.25*Math.max(0,w.x)),w.z*f);}
  g.computeVertexNormals();return g;})();
 const atM=(c)=>backDark(new T.MeshPhysicalMaterial({color:col(c),roughness:.45,clearcoat:1,clearcoatRoughness:.12,normalMap:fibraFina,normalScale:new T.Vector2(.4,.4),clippingPlanes:CL,side:T.DoubleSide,emissive:col(0xffb35c),emissiveIntensity:0}),.4);
 const ra=new T.Mesh(lumpy(.05,1),atM(0x6a1020));ra.position.set(-.68,.82,.05);root.add(ra);
 const rau=new T.Mesh(earG,ra.material);rau.position.set(.55,.5,.55);rau.scale.set(.55,.42,.42);rau.rotation.set(.3,.2,.5);ra.add(rau);
 const la=new T.Mesh(lumpy(.04,2),atM(0x761224));la.position.set(.42,.95,-.48);root.add(la);
 const ap=new T.Mesh(earG,atM(0x7c1426));ap.scale.set(.26,.13,.2);ap.position.set(.66,.74,.32);ap.rotation.set(.2,-.5,-.55);root.add(ap);

 // grandes vasos
 const V=a=>new T.CatmullRomCurve3(a.map(p=>new T.Vector3(...p)),false,'catmullrom',.5);
 const AO=[[-.02,.45,.2],[-.1,1.05,.28],[-.08,1.6,.18],[.12,1.92,-.02],[.45,1.95,-.3],[.68,1.62,-.55],[.74,1.0,-.66]];
 const PT=[[.36,.5,.34],[.42,1.0,.33],[.36,1.33,.15],[.22,1.45,-.05]];
 const curves={
  art:V([...AO,[.73,-.2,-.66],[.68,-1.2,-.55],[.6,-1.9,-.35],[.55,-2.35,-.1]]),
  ven:V([[-.55,-2.35,-.1],[-.66,-1.9,-.22],[-.82,-1,-.32],[-.8,-.3,-.25],[-.72,.3,-.1],[-.66,.62,.02]]),
  paR:V([...PT,[-.2,1.5,-.18],[-.8,1.55,-.28],[-1.45,1.5,-.3]]),
  pvR:V([[-1.5,.78,-.38],[-1.0,.82,-.62],[-.35,.86,-.7],[.2,.9,-.6]]),
  paL:V([...PT,[.6,1.5,-.12],[1.0,1.5,-.2],[1.45,1.48,-.2]]),
  pvL:V([[1.5,.78,-.38],[1.1,.84,-.58],[.62,.9,-.55]])
 };
 const tubeM=(c,o)=>new T.MeshPhysicalMaterial({color:col(c),roughness:.2,clearcoat:1,transparent:true,opacity:o,depthWrite:false,envMapIntensity:1.2});
 const oxM=tubeM(0xe0394b,.36),deM=tubeM(0x3d62d6,.38);
 const tubes=[['art',.13,oxM],['ven',.13,deM],['paR',.1,deM],['pvR',.085,oxM],['paL',.1,deM],['pvL',.085,oxM]].map(([k,r,mt])=>{const m=new T.Mesh(new T.TubeGeometry(curves[k],140,r,14,false),mt);root.add(m);return m;});
 // aorta con su arco y 3 ramas, tronco pulmonar, cavas y venas pulmonares: tejido opaco
 const vesM={};const vm=c=>vesM[c]||(vesM[c]=backDark(new T.MeshPhysicalMaterial({color:col(c),roughness:.4,clearcoat:1,clearcoatRoughness:.1,normalMap:fibraFina,normalScale:new T.Vector2(.18,.18),clippingPlanes:CL,side:T.DoubleSide}),.22));
 const ves=(pts,r,c,seg)=>{const m=new T.Mesh(new T.TubeGeometry(V(pts),seg||48,r,24,false),vm(c));root.add(m);return m;};
 const roots=[
  ves(AO,.165,0x8c1826,90),
  ves([[-.04,1.8,.1],[-.12,2.2,.12],[-.2,2.55,.1]],.075,0x8c1826),
  ves([[.16,1.93,-.04],[.2,2.35,-.03],[.22,2.62,-.03]],.056,0x8c1826),
  ves([[.38,1.93,-.2],[.48,2.3,-.23],[.58,2.52,-.26]],.058,0x8c1826),
  ves(PT,.155,0x7a1a36,40),
  ves([PT[3],[-.2,1.5,-.18],[-.68,1.54,-.26]],.1,0x7a1a36),
  ves([PT[3],[.6,1.5,-.12],[.92,1.5,-.18]],.1,0x7a1a36),
  ves([[-.62,.7,0],[-.66,1.4,-.02],[-.64,2.2,-.05]],.13,0x4a2550),
  ves([[-.7,.35,-.12],[-.75,-.05,-.2],[-.8,-.5,-.26]],.13,0x4a2550),
  ves([[.2,1.02,-.62],[-.12,1.06,-.7],[-.38,1.08,-.74]],.07,0x8a1a2a),
  ves([[.2,.84,-.62],[-.12,.8,-.7],[-.38,.78,-.74]],.07,0x8a1a2a),
  ves([[.68,1.04,-.55],[.9,1.08,-.58],[1.12,1.1,-.6]],.07,0x8a1a2a),
  ves([[.68,.86,-.55],[.9,.84,-.58],[1.12,.82,-.6]],.07,0x8a1a2a)
 ];
 const orgM=(c,o)=>new T.MeshPhysicalMaterial({color:col(c),roughness:.6,transparent:true,opacity:o,depthWrite:false});
 const lungM=orgM(0xf28ba0,.1);
 const lungs=[[-2.12,1,-.3],[2.12,1,-.3]].map(p=>{const l=new T.Mesh(sg,lungM);l.scale.set(.72,1.2,.62);l.position.set(...p);root.add(l);return l;});
 const body=new T.Mesh(sg,orgM(0xd49aa6,.07));body.scale.set(1.35,.6,.72);body.position.set(0,-2.95,.1);root.add(body);

 // árboles vasculares fractales (ley de Murray)
 const MAXD=8,V3=(x,y,z)=>new T.Vector3(x,y,z),tan=(c,u)=>c.getTangentAt(u).normalize();
 const bodyB={c:V3(0,-2.95,.1),s:V3(1.3,.58,.7)},lungRB={c:V3(-2.12,1,-.3),s:V3(.68,1.15,.58)},lungLB={c:V3(2.12,1,-.3),s:V3(.68,1.15,.58)};
 const trees={
  bA:murrayTree(T,{root:curves.art.getPointAt(1),dir:tan(curves.art,1),r:.1,len:.3,depth:MAXD,seed:11,bounds:bodyB,asym:[.38,.5]}),
  bV:murrayTree(T,{root:curves.ven.getPointAt(0),dir:tan(curves.ven,0).negate(),r:.11,len:.3,depth:MAXD,seed:23,bounds:bodyB,asym:[.38,.5]}),
  rA:murrayTree(T,{root:curves.paR.getPointAt(1),dir:tan(curves.paR,1),r:.08,len:.26,depth:MAXD,seed:31,bounds:lungRB,asym:[.4,.5]}),
  rV:murrayTree(T,{root:curves.pvR.getPointAt(0),dir:tan(curves.pvR,0).negate(),r:.07,len:.26,depth:MAXD,seed:37,bounds:lungRB,asym:[.4,.5]}),
  lA:murrayTree(T,{root:curves.paL.getPointAt(1),dir:tan(curves.paL,1),r:.08,len:.26,depth:MAXD,seed:41,bounds:lungLB,asym:[.4,.5]}),
  lV:murrayTree(T,{root:curves.pvL.getPointAt(0),dir:tan(curves.pvL,0).negate(),r:.07,len:.26,depth:MAXD,seed:43,bounds:lungLB,asym:[.4,.5]})
 };
 const OX=col(0xd2283c),DE=col(0x3d5ad8);
 const treeM=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.32,clearcoat:.6,transparent:true,opacity:.9,envMapIntensity:1});
 const TM={};
 const kinds={bA:[OX,1],bV:[DE,0],rA:[DE,1],rV:[OX,0],lA:[DE,1],lV:[OX,0]};
 for(const k in trees){const t=trees[k],mesh=segMesh(T,t.nodes,treeM,6);t.nodes.forEach((n,i)=>mesh.setColorAt(i,kinds[k][0]));root.add(mesh);TM[k]={mesh,t,base:kinds[k][0],art:kinds[k][1]};}

 // partículas de sangre que recorren vasos grandes y ramas fractales
 const loops=[{A:'art',V:'ven',ta:trees.bA,tv:trees.bV,c:[OX,DE],w:.5},{A:'paR',V:'pvR',ta:trees.rA,tv:trees.rV,c:[DE,OX],w:.25},{A:'paL',V:'pvL',ta:trees.lA,tv:trees.lV,c:[DE,OX],w:.25}];
 loops.forEach(L=>{L.la=curves[L.A].getLength();L.lv=curves[L.V].getLength();});
 const NPMAX=640;
 const cells=new T.InstancedMesh(new T.SphereGeometry(.04,10,8),new T.MeshStandardMaterial({roughness:.3,emissive:0x220000,emissiveIntensity:.3,envMapIntensity:.8}),NPMAX);
 root.add(cells);

 // brillo aditivo de cada glóbulo (sin texturas: disco suave en el shader)
 const gp=new Float32Array(NPMAX*3),gc=new Float32Array(NPMAX*3),gGeo=new T.BufferGeometry();
 gGeo.setAttribute('position',new T.BufferAttribute(gp,3));gGeo.setAttribute('color',new T.BufferAttribute(gc,3));
 const gMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexColors:true,uniforms:{uS:{value:30*Math.min(window.devicePixelRatio||1,2)}},
  vertexShader:'uniform float uS;varying vec3 vC;void main(){vC=color;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(uS/-mv.z,1.,40.);gl_Position=projectionMatrix*mv;}',
  fragmentShader:'varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);float a=1.-smoothstep(0.,.5,d);gl_FragColor=vec4(vC*a*a*.4,1.);}'});
 const glow=new T.Points(gGeo,gMat);glow.frustumCulled=false;root.add(glow);
 let maxD=6,np=420;
 const parts=[];
 function route(p){const L=p.L,leaf=L.ta.leaf(maxD,R),vl=L.tv.near(leaf.b,maxD),legs=[];
  for(const n of L.ta.chain(leaf))legs.push({a:n.a,b:n.b,r:n.r,f:Math.pow(.8,n.d),side:0});
  legs.push({a:leaf.b,b:vl.b,r:.012,f:.08,side:2});
  const vc=L.tv.chain(vl).reverse();for(const n of vc)legs.push({a:n.b,b:n.a,r:n.r,f:.55*Math.pow(.82,n.d)+.25,side:1});
  p.legs=legs;}
 for(let i=0;i<NPMAX;i++){const L=i%4===0?loops[1]:i%4===1?loops[2]:loops[0];
  const p={L,i,stage:(R()*3)|0,s:0,li:0,off:V3(R()-.5,R()-.5,R()-.5).normalize().multiplyScalar(.02+R()*.05),col:-1};route(p);
  if(p.stage===0)p.s=R()*L.la;else if(p.stage===2)p.s=R()*L.lv;else{p.li=(R()*p.legs.length)|0;}parts.push(p);}
 const mtx=new T.Matrix4(),tmp=new T.Vector3(),q0=new T.Quaternion(),scv=new T.Vector3(),cc=new T.Color(),hist=new Float32Array(256);let hi=0,acc=0;

 function setDetail(l){maxD=l==='alto'?8:l==='medio'?6:4;np=l==='alto'?640:l==='medio'?420:220;
  for(const k in TM)TM[k].mesh.count=TM[k].t.upTo[maxD];cells.count=np;corMesh.count=corSegs.filter(s=>s.d<=(l==='bajo'?1:l==='medio'?2:3)).length;}
 corSegs.sort((a,b)=>a.d-b.d);
 // reordenar las instancias de coronarias por profundidad
 corSegs.forEach((s,i)=>{const d=new T.Vector3().subVectors(s.b,s.a),l=d.length();q0.setFromUnitVectors(V3(0,1,0),d.divideScalar(l||1));scv.set(s.r,l*1.04,s.r);mtx.compose(s.a,q0,scv);corMesh.setMatrixAt(i,mtx);});
 corMesh.instanceMatrix.needsUpdate=true;

 let elec=true;
 const trMeshes=Object.values(TM).map(x=>x.mesh);
 const groups={
  corazon:on=>{hm.visible=on;[ra,la,ap,...roots].forEach(m=>m.visible=on);},
  coronarias:on=>{corMesh.visible=on;},
  vasos:on=>{tubes.forEach(m=>m.visible=on);},
  ramas:on=>{trMeshes.forEach(m=>m.visible=on);},
  organos:on=>{lungs.forEach(m=>m.visible=on);body.visible=on;},
  sangre:on=>{cells.visible=glow.visible=lv.visible=rv.visible=on;},
  senal:on=>{elec=on;EU.uOn.value=on?1:0;}
 };
 return{
  view:{w:3.15,h:3.35,cy:-.42},
  layers:[{id:'corazon',name:'Corazón'},{id:'coronarias',name:'Coronarias'},{id:'vasos',name:'Vasos principales'},{id:'ramas',name:'Ramas fractales'},{id:'organos',name:'Órganos'},{id:'sangre',name:'Sangre'},{id:'senal',name:'Señal eléctrica'}],
  setLayer(id,on){if(groups[id])groups[id](on);},
  cut:{label:'Corte frontal del corazón',center:[0,-.05,.1],depth:1.3},
  labels:[['Aorta',[1.0,1.95,-.4],'o',[.35,1.6,-.1],.42],['Tronco pulmonar',[.9,1.1,.55],'d',[.3,1.1,.35],.4],['Vena cava sup.',[-1.15,2.15,-.05],'d',[-.6,1.5,0],.42],['Ventrículo izq.',[1.2,-.55,.5],'o',[.3,-.25,.15],.42],['Aurícula der.',[-1.4,.95,.15],'d',[-.65,.8,.05],.42],['Pulmón der.',[-2.12,2.35,-.3],'',[-2.12,1,-.3],.55],['Pulmón izq.',[2.12,2.35,-.3],'',[2.12,1,-.3],.55],['Lecho capilar',[0,-3.7,.1],'',[0,-2.95,.1],.5]],
  start:{t:[.05,.5,0],z:.52},
  setDetail,
  update(M,P,dt,simDt){
   const edv=M.esv+M.sv,ef=M.sv/edv,f=clamp((M.vol-M.esv)/Math.max(1,M.sv),0,1.05);
   const s=1-.2*ef*(1-f);heart.scale.set(s,1-.12*ef*(1-f),s);hpiv.rotation.y=.25+.06*(1-f)*ef;
   hm.emissiveIntensity=.12+.4*M.q/Math.max(200,M.sv*5.5);
   EU.uE.value=M.tb;
   const pw=elec?Math.exp(-(((M.tb-(M.T-.12))/.035)**2)):0;ra.material.emissiveIntensity=la.material.emissiveIntensity=ap.material.emissiveIntensity=.9*pw;
   const lvs=Math.cbrt(M.vol/150),rvs=Math.cbrt((M.vol*.95)/150);lv.scale.set(.4*lvs,.6*lvs,.38*lvs);rv.scale.set(.3*rvs,.55*rvs,.34*rvs);
   const a=.9+.16*M.af;ra.scale.set(.46*a,.42*a,.42*a);la.scale.set(.42*a,.36*a,.38*a);ap.scale.set(.26*a,.13*a,.2*a);
   // historia de presión para la onda de pulso que baja por las ramas
   acc+=simDt;while(acc>=.004){acc-=.004;hist[hi]=M.pao;hi=(hi+1)&255;}
   const o=M.out||{sys:120,dia:80,map:95},rng_=Math.max(5,o.sys-o.dia);
   const pAt=d=>{const lag=Math.min(250,Math.round(d*3)+1);return hist[(hi-lag+256)&255];};
   for(const k in TM){const X=TM[k];if(!X.art)continue;const nd=X.t.upTo[maxD];
    for(let i=0;i<nd;i++){const n=X.t.nodes[i],dmp=Math.pow(.82,n.d),lp=o.map+(pAt(n.d)-o.map)*dmp,b=.62+.6*clamp((lp-o.dia)/rng_,0,1)*dmp+.12*(1-dmp);
     cc.copy(X.base).multiplyScalar(b);X.mesh.setColorAt(i,cc);}
    X.mesh.instanceColor.needsUpdate=true;}
   const cb=.7+.5*clamp((pAt(1)-o.dia)/rng_,0,1);cc.copy(corBase).multiplyScalar(cb);for(let i=0;i<corMesh.count;i++)corMesh.setColorAt(i,cc);corMesh.instanceColor.needsUpdate=true;
   // velocidades: en las ramas la sangre se frena porque el área total crece
   const co=M.hr*M.sv/60,pulse=M.q/Math.max(150,co*4.2),k=clamp(co/85,.4,2.2);
   const vA=.22+1.7*pulse*k,vV=.25+.35*k;
   for(let j=0;j<np;j++){const p=parts[j],L=p.L;let col,sz=1;
    if(p.stage===0){p.s+=vA*(L.A==='art'?1:.85)*simDt;if(p.s>=L.la){p.stage=1;p.li=0;p.s=0;}else{curves[L.A].getPointAt(p.s/L.la,tmp);col=L.c[0];}}
    if(p.stage===1){let lg=p.legs[p.li];p.s+=(lg.side===0?vA*.8+.15:lg.side===2?.06+.05*k:vV)*lg.f*simDt*1.6;
     while(p.s>=Math.max(.001,lg.a.distanceTo(lg.b))){p.s-=Math.max(.001,lg.a.distanceTo(lg.b));p.li++;if(p.li>=p.legs.length){p.stage=2;p.s=0;break;}lg=p.legs[p.li];}
     if(p.stage===1){const ln=Math.max(.001,lg.a.distanceTo(lg.b));tmp.lerpVectors(lg.a,lg.b,p.s/ln);sz=clamp(lg.r/.045,.32,1);
      if(lg.side===2){cc.copy(L.c[0]).lerp(L.c[1],p.s/ln);col=cc;}else col=L.c[lg.side];}}
    if(p.stage===2){p.s+=vV*simDt;if(p.s>=L.lv){p.stage=0;p.s=0;route(p);curves[L.A].getPointAt(0,tmp);col=L.c[0];}else{curves[L.V].getPointAt(p.s/L.lv,tmp);col=L.c[1];}}
    tmp.addScaledVector(p.off,sz);scv.set(sz,sz,sz);mtx.makeScale(sz,sz,sz).setPosition(tmp);cells.setMatrixAt(j,mtx);
    cells.setColorAt(j,col);gp[j*3]=tmp.x;gp[j*3+1]=tmp.y;gp[j*3+2]=tmp.z;gc[j*3]=col.r;gc[j*3+1]=col.g;gc[j*3+2]=col.b;}
   gGeo.attributes.position.needsUpdate=true;gGeo.attributes.color.needsUpdate=true;gGeo.setDrawRange(0,np);
   cells.instanceMatrix.needsUpdate=true;if(cells.instanceColor)cells.instanceColor.needsUpdate=true;
  }
 };
}

/* ---------- sensores en vivo (Bluetooth) ---------- */
// SFLOAT de 16 bits de los perfiles médicos de Bluetooth (IEEE 11073)
function sfloat(dv,o){const r=dv.getUint16(o,true);if(r===0x07FF||(r>=0x0800&&r<=0x0802)||r===0x07FE)return NaN;
 let m=r&0x0FFF,e=r>>12;if(m>=0x0800)m-=0x1000;if(e>=8)e-=16;return m*Math.pow(10,e);}
function sfEnc(v){return Math.round(v)&0x0FFF;}
function pack(bytes){const dv=new DataView(new ArrayBuffer(bytes.length*2));let n=0;for(const [v,sz] of bytes){if(sz===1)dv.setUint8(n++,v);else{dv.setUint16(n,v,true);n+=2;}}return new DataView(dv.buffer,0,n);}
const ECG_SVC='4613d1e2-437f-469e-8fc6-d6f43dedceb5',ECG_CHR='4613d1e3-437f-469e-8fc6-d6f43dedceb5';
// ECG propio (ESP32 + AD8232): quita la línea base, normaliza a ~1,2 mV en la R y detecta latidos
function ecgProc(){const S={b:2048,pk:200,n:0,lastR:-1,rr:[],hr:0,hi:false,off:false,init:0};
 return (raw,live)=>{const out=[];
  for(const x of raw){S.n++;
   if(x===0xFFFF){S.off=true;out.push(0);continue;}S.off=false;
   if(S.init<50){S.b=S.init?S.b+(x-S.b)*.2:x;S.init++;}
   S.b+=(x-S.b)*.012;const y=x-S.b;S.pk=Math.max(S.pk*.9985,Math.abs(y),40);const v=y/S.pk*1.2;out.push(clamp(v,-.6,1.6));
   if(v>.7&&!S.hi&&(S.lastR<0||S.n-S.lastR>62)){if(S.lastR>0){const rr=(S.n-S.lastR)/250;if(rr>.27&&rr<2){S.rr.push(rr);if(S.rr.length>4)S.rr.shift();S.hr=Math.round(60/(S.rr.reduce((a,b)=>a+b)/S.rr.length));}}S.lastR=S.n;S.hi=true;}
   if(v<.35)S.hi=false;}
  live.push('ecg',out);return {hr:S.hr,off:S.off};};}
function demoEcg(){let k=0;const fs=250,T=60/68;
 return ()=>{const dv=new DataView(new ArrayBuffer(20));
  for(let i=0;i<10;i++,k++){const t=k/fs,tb=t%T,g=(c,w,a)=>a*Math.exp(-(((tb-c)/w)**2));
   const e=g(.1,.025,.15)+g(.235,.009,-.12)+g(.25,.011,1.25)+g(.265,.009,-.3)+g(.5,.045,.32);
   dv.setUint16(i*2,Math.round(clamp(2048+520*e+40*Math.sin(t*1.6)+(Math.random()-.5)*16,0,4095)),true);}
  return dv;};}
const SENSORES=[
 {id:'hr',name:'Banda de pecho de pulso',desc:'Cualquier banda con el servicio estándar de frecuencia cardíaca de Bluetooth. Maneja la frecuencia del modelo latido a latido.',
  service:'heart_rate',char:'heart_rate_measurement',wait:'Conectado. Ponte la banda húmeda sobre el pecho.',
  parse(dv){const f=dv.getUint8(0);let o=1;const hr=f&1?dv.getUint16(o,true):dv.getUint8(o);o+=f&1?2:1;if(f&8)o+=2;
   const rr=[];if(f&16)for(;o+1<dv.byteLength;o+=2)rr.push(dv.getUint16(o,true)/1024);return {hr,rr,nocontact:((f>>1)&3)===2};},
  apply(v,P){if(v.hr>0){P.hr=v.hr;return ['hr'];}return [];},
  show(v){return v.nocontact?'Sin contacto con la piel: humedece los electrodos.':`${v.hr} lpm`+(v.rr.length?` · intervalo RR ${Math.round(v.rr[v.rr.length-1]*1000)} ms`:'');},
  demo:{ms:1000,gen(t){const hr=Math.round(72+5*Math.sin(t/7)+(Math.random()-.5)*3);return pack([[0x16,1],[hr,1],[Math.round(60/hr*1024),2]]);}}},
 {id:'bp',name:'Tensiómetro de brazo',desc:'Tensiómetros con el perfil estándar de presión arterial. Ajusta R y C para que el modelo dé tu presión.',
  service:'blood_pressure',char:'blood_pressure_measurement',wait:'Conectado. Toma la medición; el resultado llega al terminar.',
  parse(dv){const f=dv.getUint8(0),k=f&1?7.50062:1;let o=7;if(f&2)o+=7;const pr=f&4?sfloat(dv,o):NaN;
   const sys=sfloat(dv,1)*k,dia=sfloat(dv,3)*k;let map=sfloat(dv,5)*k;if(!isFinite(map))map=dia+(sys-dia)/3;
   return isFinite(sys)&&isFinite(dia)&&sys>dia?{sys,dia,map,pr}:null;},
  apply(v,P){const ch=[];if(isFinite(v.pr)&&v.pr>0){P.hr=v.pr;ch.push('hr');}
   P.r=v.map/(P.hr*P.sv/60);P.c=.84*P.sv/Math.max(10,v.sys-v.dia);ch.push('r','c');return ch;},
  show(v){return `Medida ${Math.round(v.sys)}/${Math.round(v.dia)} mmHg`+(isFinite(v.pr)?` · pulso ${Math.round(v.pr)} lpm`:'')+'. El modelo ajustó R y C a tu presión.';},
  demo:{ms:4000,gen(){const s=124+Math.round((Math.random()-.5)*8),d=80+Math.round((Math.random()-.5)*6);return pack([[0x04,1],[sfEnc(s),2],[sfEnc(d),2],[sfEnc(d+(s-d)/3),2],[sfEnc(74),2]]);}}},
 {id:'spo2',name:'Oxímetro de pulso',desc:'Oxímetros con el perfil estándar de pulsioximetría. Muchos baratos usan uno propio y no van a aparecer.',
  service:0x1822,char:0x2A5F,wait:'Conectado. Pon el dedo en el oxímetro.',
  parse(dv){const spo2=sfloat(dv,1),pr=sfloat(dv,3);return isFinite(spo2)||isFinite(pr)?{spo2,pr}:null;},
  apply(v,P){if(isFinite(v.pr)&&v.pr>0){P.hr=v.pr;return ['hr'];}return [];},
  show(v){return (isFinite(v.spo2)?`SpO₂ ${Math.round(v.spo2)} %`:'SpO₂ sin dato')+(isFinite(v.pr)?` · pulso ${Math.round(v.pr)} lpm`:'');},
  demo:{ms:1000,gen(){return pack([[0,1],[sfEnc(97+Math.round(Math.random()*2)),2],[sfEnc(70+Math.round(Math.random()*4)),2]]);}}},
 {id:'ecg',name:'ECG propio (ESP32 + AD8232)',desc:'Tu propio circuito: dibuja tu ECG real junto al del modelo y calcula tu pulso con los picos R. El código del ESP32 está en docs/sensores.md.',
  service:ECG_SVC,char:ECG_CHR,wait:'Conectado. Coloca los tres electrodos.',
  parse:null,apply(v,P){if(v.hr>=30&&v.hr<=220){P.hr=v.hr;return ['hr'];}return [];},
  show(v){return v.off?'Electrodos sueltos: revisa los tres cables.':v.hr?`Recibiendo tu ECG · ${v.hr} lpm por los picos R`:'Recibiendo tu ECG · buscando picos R…';},
  demo:{ms:40,gen:null}}
];
{const e=SENSORES[3];let proc=ecgProc();e.parse=(dv,live)=>{const raw=[];for(let o=0;o+1<dv.byteLength;o+=2)raw.push(dv.getUint16(o,true));return proc(raw,live);};
 const g=demoEcg();e.demo.gen=()=>g();}

Engine.register({
 id:'cardiovascular',name:'Simulador cardiovascular',short:'Cardiovascular',subtitle:'Modelo Windkessel en tiempo real',cfgLabel:'Configurar paciente',
 lead:'Elige un perfil clínico o ajusta cada parámetro. El modelo arranca con estos valores.',
 disclaimer:'Valores aproximados de libro de texto, solo para fines educativos. La clasificación de presión sigue las categorías de la AHA de 2017 y es orientativa.',
 params:{
  hr:{label:'Frecuencia cardíaca',unit:'lpm',min:35,max:190,step:1,dp:0,hint:'Cambia al siguiente latido',help:'Normal en reposo: 60 a 100'},
  sv:{label:'Volumen sistólico',unit:'mL',min:15,max:150,step:1,dp:0,hint:'Volumen expulsado por latido',help:'Normal: 60 a 100'},
  esv:{label:'Volumen telesistólico',unit:'mL',min:20,max:200,step:1,dp:0,hint:'Más alto: ventrículo dilatado',help:'Lo que queda en el ventrículo al final de la sístole'},
  r:{label:'Resistencia periférica R',unit:'mmHg·s/mL',min:.3,max:2.5,step:.01,dp:2,hint:'Más alta: sube la presión media',help:'Normal: cerca de 1'},
  c:{label:'Distensibilidad C',unit:'mL/mmHg',min:.3,max:3,step:.05,dp:2,hint:'Más baja: presión de pulso más amplia',help:'Baja con la edad o la rigidez'},
  zc:{label:'Impedancia Zc',unit:'mmHg·s/mL',min:0,max:.25,step:.005,dp:3,hint:'Afecta el pico sistólico',help:'Raíz aórtica, cerca de 0,05'},
  st:{label:'Estenosis aórtica',unit:'%',min:0,max:100,step:1,dp:0,hint:'Crea un gradiente ventrículo-aorta',help:'0 es una válvula sana'}
 },
 selects:{model:{label:'Modelo',help:'El de 2 elementos ignora Zc',options:[[3,'Windkessel de 3 elementos'],[2,'Windkessel de 2 elementos']]}},
 groups:[{name:'Corazón',keys:['hr','sv','esv','st']},{name:'Árbol arterial',keys:['r','c','zc','model']}],
 presets:[
  {id:'sano',n:'Adulto sano',d:'Reposo, valores de referencia de un adulto joven.',v:{hr:72,sv:70,esv:50,r:1.05,c:1.3,zc:.05,st:0}},
  {id:'atleta',n:'Atleta en reposo',d:'Frecuencia baja con un volumen sistólico alto.',v:{hr:52,sv:100,esv:55,r:1.0,c:1.7,zc:.04,st:0}},
  {id:'ejercicio',n:'Ejercicio intenso',d:'Vasodilatación muscular y gasto cardíaco muy alto.',v:{hr:150,sv:110,esv:35,r:.36,c:1.15,zc:.04,st:0}},
  {id:'hta',n:'Hipertensión',d:'Resistencia periférica elevada y arterias más rígidas.',v:{hr:78,sv:70,esv:50,r:1.3,c:.95,zc:.07,st:0}},
  {id:'rigidez',n:'Rigidez arterial',d:'Poca distensibilidad: presión de pulso amplia, típica de la edad.',v:{hr:70,sv:70,esv:50,r:1.1,c:.7,zc:.11,st:0}},
  {id:'ic',n:'Insuficiencia cardíaca',d:'Ventrículo dilatado con fracción de eyección reducida.',v:{hr:95,sv:42,esv:130,r:1.15,c:1.2,zc:.06,st:0}},
  {id:'ea',n:'Estenosis aórtica',d:'Válvula estrecha: el ventrículo necesita más presión que la aorta.',v:{hr:76,sv:65,esv:60,r:1.05,c:1.4,zc:.06,st:70}},
  {id:'shock',n:'Shock hipovolémico',d:'Poco volumen circulante con taquicardia compensadora.',v:{hr:125,sv:26,esv:40,r:1.1,c:1.1,zc:.06,st:0}}
 ],
 disabled:P=>P.model==2?['zc']:[],
 createModel,
 sensors:SENSORES,
 lessons:[
  {t:'Duplica la resistencia',from:'sano',set:{r:2.1},q:'Si R sube al doble, ¿qué le pasa a la presión media y a la caída de presión en la diástole?',a:'La presión media casi se duplica, porque PAM ≈ Q·R, igual que V = I·R. La constante τ = R·C también se duplica, así que la presión baja más lento entre latidos.'},
  {t:'Arterias rígidas',from:'sano',set:{c:.6,zc:.1},q:'Baja la distensibilidad C a 0,6. ¿Cambia la presión media, o la diferencia entre sistólica y diastólica?',a:'La media casi no cambia, porque depende de R. Con un capacitor más pequeño la presión de pulso se abre: la sistólica sube y la diastólica baja. Es lo que pasa con la edad.'},
  {t:'Taquicardia',from:'sano',set:{hr:160,sv:40},q:'Sube la frecuencia a 160 y baja el volumen sistólico a 40. ¿El corazón bombea más sangre por minuto?',a:'El gasto es FC × VS = 6,4 L/min, algo más que en reposo, pero cada latido tiene menos tiempo de llenado. En el ECG los complejos se juntan y la onda T casi toca la P siguiente.'},
  {t:'Estenosis aórtica grave',from:'sano',set:{st:85},q:'Estrecha la válvula al 85 %. ¿Dónde aparece la diferencia en las curvas?',a:'El ventrículo tiene que generar más presión que la aorta para empujar la sangre por un orificio estrecho. La curva punteada se separa por encima de la aórtica: ese es el gradiente, que crece con el cuadrado del flujo (Bernoulli).'},
  {t:'Dos o tres elementos',from:'sano',set:{model:2},q:'Cambia al Windkessel de 2 elementos. ¿Qué pasa con el ascenso de presión al inicio de la sístole?',a:'Sin Zc el ascenso es más redondo, porque solo el capacitor responde al flujo. Zc agrega una caída proporcional al flujo y da el ascenso rápido que se mide en pacientes reales.'}
 ],
 record:{ecg:m=>m.ecg,ecgr:()=>Engine.live.next('ecg'),pao:m=>m.pao,plv:m=>m.plv,q:m=>m.q},
 charts:[
  {title:'Electrocardiograma',sub:'mV · derivación II sintética, acoplada a la contracción',range:[-.6,1.6],step:.5,dp:1,series:[{k:'ecg',name:'Modelo',color:'var(--warn)',w:2},{k:'ecgr',name:'Tu ECG',color:'var(--mint)',w:1.8,noval:true,when:()=>Engine.live.has('ecg')}]},
  {title:'Presión',sub:'mmHg · aorta y ventrículo izquierdo',min:120,series:[{k:'plv',name:'Ventrículo',color:'var(--pink)',w:1.6,dash:[5,4]},{k:'pao',name:'Aorta',color:'var(--red)',w:2.4}]},
  {title:'Flujo aórtico',sub:'mL/s · sale del ventrículo en cada sístole',min:200,series:[{k:'q',name:'Flujo',color:'var(--mint)',w:2.2}]}
 ],
 figures:(o)=>[
  {label:'Presión arterial (aorta)',value:Math.round(o.sys)+'/'+Math.round(o.dia),big:true,tag:cls(o.sys,o.dia)},
  {label:'Presión media',value:Math.round(o.map),unit:'mmHg'},
  {label:'Gasto cardíaco',value:fmt(o.hr*o.sv/1000,1),unit:'L/min'},
  {label:'Fracción de eyección',value:Math.round(100*o.sv/(o.sv+o.esv)),unit:'%'},
  {label:'Frecuencia',value:Math.round(o.hr),unit:'lpm'}
 ],
 estimate:o=>{const co=o.hr*o.sv/60,map=co*o.r+(o.model==2?0:o.zc*co),ef=o.sv/(o.sv+o.esv);
  return 'Estimado antes de simular: presión media <b>≈ '+Math.round(map)+' mmHg</b> · gasto <b>'+fmt(co*.06,1)+' L/min</b> · fracción de eyección <b>'+Math.round(ef*100)+' %</b> · τ <b>'+fmt(o.r*o.c,2)+' s</b>';},
 info:(P,o)=>`<h2>El circuito equivalente</h2>
  <p class="sub">El árbol arterial se comporta como un circuito RC: el flujo es la corriente y la presión es el voltaje.</p>
  <div class="circ">${circuit(P)}
   <div class="eq">
    <div><code>C · dP/dt = Q(t) − P/R</code></div>
    <div>Constante de tiempo <b>τ = R·C = ${fmt(P.r*P.c,2)} s</b></div>
    <div>Corriente pico (flujo) <b>${o?Math.round(o.qmx):'–'}</b> mL/s</div>
    <div>Gradiente valvular máx. <b>${o?Math.round(o.g):0}</b> mmHg</div>
   </div></div>
  <p class="note">El ventrículo es una fuente de corriente: en cada sístole inyecta el volumen sistólico como medio seno. C carga la aorta, R descarga hacia los tejidos y Zc representa la impedancia de la raíz aórtica.</p>
  <p class="note">Las ramas de la vista 3D son fractales: cada vaso se divide en dos cumpliendo la ley de Murray, r³ = r₁³ + r₂³, con los ángulos de bifurcación que minimizan el trabajo. La onda de pulso baja por ellas con retraso y se amortigua, y la sangre se frena al llegar al lecho capilar porque el área total crece.</p>`,
 scene
});
})();
