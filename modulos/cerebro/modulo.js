/*
  Módulo: cerebro por zonas.
  Copyright (c) 2026 Claudia Isabel Figueroa. Todos los derechos reservados.

  Cerebro humano en 3D hecho desde cero: cada hemisferio es una superficie implícita
  (elipsoides unidos con suavidad) proyectada sobre una esfera subdividida, con
  circunvoluciones de ruido propio, surco central, cisura lateral y lóbulos asignados
  por posición. El cerebelo tiene sus folias, el tronco sus tres partes y las
  estructuras profundas (tálamo, hipocampo, amígdala, ganglios basales, hipotálamo y
  cuerpo calloso) se ven por dentro. Cada zona se puede tocar, separar y ver brillar
  según la actividad del modelo de Jansen y Rit (modelo.js).
  Escala: 1 unidad = 10 cm. x: derecha de la persona, y: arriba, z: adelante.
*/
(function(){
const NS=window.Cerebro,E=window.Engine,{clamp,fmt}=E.util;
const css=getComputedStyle(document.documentElement);
const col=v=>v&&v.startsWith('var(')?css.getPropertyValue(v.slice(4,-1)).trim():v;

/* ---------- ruido de gradiente propio (tipo Perlin) ---------- */
function ruido(seed){
 const R=E.util.rng(seed),p=new Uint8Array(512),g=[];
 const perm=[...Array(256).keys()];for(let i=255;i>0;i--){const j=Math.floor(R()*(i+1));[perm[i],perm[j]]=[perm[j],perm[i]];}
 for(let i=0;i<512;i++)p[i]=perm[i&255];
 for(let i=0;i<256;i++){const z=R()*2-1,a=R()*6.2832,r=Math.sqrt(1-z*z);g.push([r*Math.cos(a),r*Math.sin(a),z]);}
 const fade=t=>t*t*t*(t*(t*6-15)+10),lerp=(a,b,t)=>a+(b-a)*t;
 const dot=(h,x,y,z)=>{const v=g[h];return v[0]*x+v[1]*y+v[2]*z;};
 return(x,y,z)=>{const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z);x-=X;y-=Y;z-=Z;const xi=X&255,yi=Y&255,zi=Z&255;
  const u=fade(x),v=fade(y),w=fade(z);
  const A=p[xi]+yi,AA=p[A]+zi,AB=p[A+1]+zi,B=p[xi+1]+yi,BA=p[B]+zi,BB=p[B+1]+zi;
  return lerp(lerp(lerp(dot(p[AA],x,y,z),dot(p[BA],x-1,y,z),u),lerp(dot(p[AB],x,y-1,z),dot(p[BB],x-1,y-1,z),u),v),
   lerp(lerp(dot(p[AA+1],x,y,z-1),dot(p[BA+1],x-1,y,z-1),u),lerp(dot(p[AB+1],x,y-1,z-1),dot(p[BB+1],x-1,y-1,z-1),u),v),w)*1.6;};
}

/* ---------- esfera subdividida con índices (para deformarla) ---------- */
function icoesfera(n){
 const t=(1+Math.sqrt(5))/2,v=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(a=>{const l=Math.hypot(...a);return a.map(c=>c/l);});
 let f=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
 for(let k=0;k<n;k++){const cache=new Map(),nf=[];
  const mid=(a,b)=>{const key=a<b?a*1e6+b:b*1e6+a;let i=cache.get(key);if(i==null){const p=[(v[a][0]+v[b][0])/2,(v[a][1]+v[b][1])/2,(v[a][2]+v[b][2])/2],l=Math.hypot(...p);i=v.push(p.map(c=>c/l))-1;cache.set(key,i);}return i;};
  f.forEach(([a,b,c])=>{const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);nf.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]);});f=nf;}
 return{v,f};
}

/* ---------- forma de un hemisferio (en coordenadas q: x hacia afuera) ---------- */
const sm=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const smin=(a,b,k)=>{const h=clamp(.5+.5*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h);};
const smax=(a,b,k)=>-smin(-a,-b,k);
function elip(x,y,z,c,r){const px=(x-c[0])/r[0],py=(y-c[1])/r[1],pz=(z-c[2])/r[2],k0=Math.sqrt(px*px+py*py+pz*pz),qx=px/r[0],qy=py/r[1],qz=pz/r[2],k1=Math.sqrt(qx*qx+qy*qy+qz*qz);return k0*(k0-1)/(k1||1e-6);}
const ys=z=>-.03-.27*z;                                  // altura de la cisura lateral
const zc=y=>-.02+.3*(.42-y);                            // surco central (Rolando)
function sdSup(x,y,z){                                  // hemisferio completo, lóbulo temporal incluido
 let d=elip(x,y,z,[.21,.12,-.04],[.46,.46,.78]);
 d=smin(d,elip(x,y,z,[.19,.06,.33],[.44,.35,.43]),.08);  // lóbulo frontal, más ancho y alto
 d=smin(d,elip(x,y,z,[.15,.02,-.5],[.38,.32,.35]),.08);  // polo occipital
 const tz=clamp((z-.02)/.42,-1,1),tp=1-.35*Math.max(0,tz)**2; // lóbulo temporal, afinado hacia el polo
 d=smin(d,elip(x,y,z,[.43,-.22+.06*Math.max(0,-tz),.0],[.25*tp,.17*tp,.43]),.06);
 d=smax(d,.012-x,.012);                                 // cara medial plana (cisura interhemisférica)
 d=smax(d,(-.36-y),.05);                                // base
 return d;
}
function zonaSup(x,y,z,side){                           // zona de un punto de la superficie
 const c=zc(y),zo=-.6+.12*y;
 if(x>.16&&y<ys(z)+.01&&z>-.56&&z<.48&&!(x<.3&&y>-.2)){const top=y>ys(z)-.085&&x>.3;
  if(top&&z>-.22&&z<.12)return 'auditiva';if(side<0&&top&&z<=-.22&&z>-.5)return 'wernicke';return 'temporal';}
 if(z<zo)return (z<-.74||(x<.1&&z<-.62))?'v1':'occip';
 if(z>c){if(z<c+.075&&y>-.06)return 'motor';
  if(side<0&&x>.42&&y>-.15&&y<.08&&z>c+.07&&z<c+.27)return 'broca';
  return z>c+.25?'pref':'frontal';}
 if(z>c-.075&&y>-.06)return 'somato';
 return 'parietal';
}

/* ---------- datos de cada zona ---------- */
// id: [nombre, color por zona, lóbulo para separar, zona del modelo a la izquierda, a la derecha]
const ZD={
 pref:['Corteza prefrontal','#5b8cff','frontal','pref','pref'],frontal:['Lóbulo frontal','#4f6fe0','frontal','frontal','frontal'],
 motor:['Corteza motora primaria','#ff8a3d','frontal','motorI','motorD'],broca:['Área de Broca','#ffd23f','frontal','broca','frontal'],
 somato:['Corteza somatosensorial','#ff5d8f','parietal','somI','somD'],parietal:['Lóbulo parietal','#c86bfa','parietal','parietal','parietal'],
 occip:['Lóbulo occipital','#3fd0a4','occip','occip','occip'],v1:['Corteza visual primaria','#29b37f','occip','occip','occip'],
 temporal:['Lóbulo temporal','#58c7f0','temporal','temporal','temporal'],auditiva:['Corteza auditiva','#2fa0e0','temporal','auditiva','auditiva'],
 wernicke:['Área de Wernicke','#ffe066','temporal','wernicke','temporal'],insula:['Ínsula','#e8a0ff','insula','amig','amig'],
 cerebelo:['Cerebelo','#f29e6d','cerebelo','cerebelo','cerebelo'],tronco:['Tronco encefálico','#d98b74','tronco','tronco','tronco'],
 talamo:['Tálamo','#7fd6ff','prof','talamo','talamo'],hipot:['Hipotálamo e hipófisis','#ffb36b','prof','hipot','hipot'],
 hipo:['Hipocampo','#ffd27a','prof','hipo','hipo'],amig:['Amígdala','#ff6b6b','prof','amig','amig'],
 ganglios:['Ganglios basales','#9be37a','prof','ganglios','ganglios'],calloso:['Cuerpo calloso','#f3ead8','prof',null,null]
};
const FICHA={
 pref:['Planea, decide y controla los impulsos. Es la última parte del cerebro en madurar, cerca de los 25 años.',
  'Mantiene en mente la información mientras trabajas con ella (memoria de trabajo), ordena los pasos de un plan y frena las respuestas impulsivas. También calma a la amígdala cuando una amenaza no es real. Si se daña, la persona puede volverse impulsiva o tener problemas para planear aunque su memoria siga bien, como en el caso clásico de Phineas Gage (1848).'],
 frontal:['Controla el movimiento voluntario, el habla y la conducta. Es el lóbulo más grande.',
  'Incluye la corteza motora, el área de Broca (en el lado izquierdo en la mayoría de personas) y la corteza prefrontal. Participa en la atención, la motivación y la personalidad.'],
 motor:['Envía las órdenes de movimiento a los músculos. El lado izquierdo mueve el lado derecho del cuerpo, y al revés.',
  'Está en la circunvolución precentral, justo delante del surco central. Cada parte del cuerpo tiene su franja: la mano y la cara ocupan mucho espacio porque hacen movimientos finos (el homúnculo de Penfield). Una lesión aquí causa debilidad o parálisis del lado opuesto, como en muchos accidentes cerebrovasculares. Con el cuerpo quieto produce el ritmo mu, de 8 a 13 Hz, que se apaga al mover la mano del otro lado.'],
 broca:['Arma las palabras y frases que vas a decir y coordina los músculos del habla.',
  'Está en el lóbulo frontal izquierdo en más del 90 % de las personas diestras. Si se daña, la persona entiende pero le cuesta mucho hablar: habla lento y con frases cortas (afasia de Broca). En el lado derecho, la zona equivalente ayuda con la entonación.'],
 somato:['Recibe el tacto, la temperatura, el dolor y la posición del cuerpo. También funciona cruzada.',
  'Está en la circunvolución postcentral, justo detrás del surco central, con un mapa del cuerpo como el de la corteza motora. Los labios y las yemas de los dedos tienen las franjas más grandes; por eso son tan sensibles.'],
 parietal:['Une lo que sientes con lo que ves para ubicarte en el espacio. También ayuda con los números y la lectura.',
  'Calcula dónde están las cosas respecto a tu cuerpo, por ejemplo para tomar un vaso sin mirarte la mano. Una lesión en el lado derecho puede causar heminegligencia: la persona ignora todo lo que está a su izquierda.'],
 occip:['Procesa la vista: formas, colores, movimiento y profundidad.',
  'La imagen llega de los ojos al tálamo y de ahí a la corteza visual primaria, en el polo de atrás. Las áreas de alrededor reconocen colores, movimiento y objetos. Una lesión aquí puede causar ceguera parcial aunque los ojos estén sanos.'],
 v1:['Primera parada de la imagen en la corteza. Detecta bordes, orientación y contraste.',
  'Cada punto de lo que ves tiene su lugar en esta zona, y el centro de la mirada ocupa la mayor parte. Relajada y con los ojos cerrados produce el ritmo alfa, de unos 10 Hz, que desaparece al abrir los ojos.'],
 temporal:['Escucha, reconoce caras y objetos, y guarda recuerdos con ayuda del hipocampo.',
  'Su cara inferior reconoce rostros y objetos, y su parte interna (hipocampo y amígdala) forma recuerdos y emociones. Es el origen más común de la epilepsia focal en adultos.'],
 auditiva:['Recibe los sonidos y separa los tonos, como un analizador de frecuencias.',
  'Está en la parte de arriba del lóbulo temporal (circunvolución de Heschl). Sus neuronas se ordenan de graves a agudos, igual que en el oído interno.'],
 wernicke:['Entiende el lenguaje que escuchas o lees.',
  'Está atrás en el lóbulo temporal izquierdo y se conecta con el área de Broca por un haz de fibras (el fascículo arqueado). Si se daña, la persona habla con fluidez pero sus frases no tienen sentido y le cuesta entender (afasia de Wernicke).'],
 insula:['Escondida dentro de la cisura lateral. Siente el estado interno del cuerpo: latidos, hambre, dolor y asco.',
  'Contiene la corteza del gusto y participa en las emociones y en darte cuenta de lo que sientes en el cuerpo. Se ve al separar las zonas.'],
 cerebelo:['Coordina y afina los movimientos y el equilibrio. Tiene más neuronas que todo el resto del cerebro.',
  'Compara el movimiento que querías hacer con el que estás haciendo y lo corrige al momento. También ayuda a aprender habilidades como andar en bicicleta. Una lesión causa movimientos torpes y falta de equilibrio (ataxia).'],
 tronco:['Mantiene las funciones vitales: respiración, latido, presión y el ciclo de sueño y vigilia.',
  'Tiene tres partes: mesencéfalo, puente y bulbo raquídeo. Por él pasan todas las vías entre el cerebro y la médula espinal, y de él salen casi todos los nervios craneales. El puente pone en marcha el sueño REM.'],
 talamo:['Estación de relevo: casi todo lo que llega de los sentidos pasa por aquí antes de llegar a la corteza.',
  'Filtra lo que llega a la corteza y marca el ritmo de muchas ondas del EEG, como los husos de sueño y las ondas lentas. El olfato es el único sentido que llega a la corteza sin pasar antes por el tálamo.'],
 hipot:['Controla la temperatura, el hambre, la sed y las hormonas por medio de la hipófisis.',
  'Es del tamaño de una almendra y mantiene el equilibrio del cuerpo. También lleva el reloj biológico de 24 horas y la respuesta al estrés. La hipófisis, que cuelga debajo, libera las hormonas del crecimiento, de la tiroides y del estrés.'],
 hipo:['Convierte lo que vives en recuerdos duraderos y te ayuda a orientarte.',
  'Tiene neuronas de lugar que se activan en sitios concretos. Durante el sueño repite lo aprendido para guardarlo en la corteza. Es de las primeras zonas que se dañan en el Alzheimer.'],
 amig:['Detecta peligros y dispara el miedo. Hace que los recuerdos con emoción se graben con más fuerza.',
  'Activa al hipotálamo y al tronco encefálico para la respuesta de lucha o huida: sube el pulso, la presión y la respiración. La corteza prefrontal la regula y la calma.'],
 ganglios:['Eligen qué movimiento hacer y frenan los que sobran. También participan en los hábitos y la motivación.',
  'Incluyen el núcleo caudado, el putamen y el globo pálido, conectados con la sustancia negra del mesencéfalo. En la enfermedad de Parkinson se pierden las neuronas de dopamina de la sustancia negra y los movimientos se vuelven lentos y rígidos.'],
 calloso:['Puente de unos 200 millones de fibras que comunica los dos hemisferios.',
  'Permite que los dos lados compartan información. Cuando se corta para tratar epilepsias graves, cada hemisferio trabaja por separado (cerebro dividido).']
};
let SEL=null;                                           // zona tocada

function scene(T,root,{clip}){
 const CL=[clip],R=E.util.rng(11);
 const grupos={},zonas=[];                              // zonas: {id,side,g,front,back,mat,dir,base}
 const BR=new T.Group();BR.rotation.y=1.05;root.add(BR);   // de entrada se ve el lado izquierdo, donde están Broca y Wernicke
 const rot=v=>new T.Vector3(...v).applyEuler(BR.rotation).toArray();
 const G={cor:new T.Group(),cer:new T.Group(),prof:new T.Group()};Object.values(G).forEach(g=>BR.add(g));
 const gris=new T.Color(col('#4a2d2a')),blanca=new T.Color(col('#b8ab98'));
 function matZona(id,extra){
  return new T.MeshStandardMaterial(Object.assign({color:0xffffff,vertexColors:true,roughness:.62,metalness:0,clippingPlanes:CL,emissive:new T.Color(0),emissiveIntensity:1},extra||{}));}
 const backMat=new T.MeshStandardMaterial({color:blanca.clone().multiplyScalar(.3),roughness:.8,side:T.BackSide,clippingPlanes:CL});
 function addZona(id,side,geo,parent,lob){
  const g=new T.Group(),mat=matZona(id),front=new T.Mesh(geo,mat),back=new T.Mesh(geo,backMat);
  front.userData.pick=id;g.add(front,back);parent.add(g);
  const z={id,side,g,front,back,mat,geo,lob:lob||ZD[id][2],reg:NS.IDX[ZD[id][side<0?3:4]]};zonas.push(z);return z;}

 /* --- corteza: dos hemisferios, cada uno con su parte superior y su lóbulo temporal --- */
 const hemis=[];
 function hemisferio(side,nsub){
  const N=ruido(side<0?3:8),W=ruido(side<0?21:34),ico=icoesfera(nsub);
  const c0=[.32,.02,-.02],nv=ico.v.length,q=new Float32Array(nv*3);
  const proj=i=>{for(let k=0;k<1;k++){const x=q[i*3],y=q[i*3+1],z=q[i*3+2],d=sdSup(x,y,z),e=.002;
    const gx=(sdSup(x+e,y,z)-d)/e,gy=(sdSup(x,y+e,z)-d)/e,gz=(sdSup(x,y,z+e)-d)/e,g2=gx*gx+gy*gy+gz*gz||1;
    q[i*3]-=d*gx/g2;q[i*3+1]-=d*gy/g2;q[i*3+2]-=d*gz/g2;if(Math.abs(d)<1e-4)break;}};
  for(let i=0;i<nv;i++){const d=ico.v[i];let a=0,b=.05;           // rayo desde el centro hasta la superficie
   while(b<1.3&&sdSup(c0[0]+d[0]*b,c0[1]+d[1]*b,c0[2]+d[2]*b)<0){a=b;b+=.07;}
   for(let k=0;k<13;k++){const m=(a+b)/2;if(sdSup(c0[0]+d[0]*m,c0[1]+d[1]*m,c0[2]+d[2]*m)<0)a=m;else b=m;}
   const t=(a+b)/2;q[i*3]=c0[0]+d[0]*t;q[i*3+1]=c0[1]+d[1]*t;q[i*3+2]=c0[2]+d[2]*t;}
  // relajar la malla sobre la superficie para que los triángulos queden parejos
  const nb=Array.from({length:nv},()=>new Set());ico.f.forEach(([a,b,c])=>{nb[a].add(b).add(c);nb[b].add(a).add(c);nb[c].add(a).add(b);});
  const nbA=nb.map(s=>[...s]),tmp=new Float32Array(nv*3);
  for(let it=0;it<4;it++){
   for(let i=0;i<nv;i++){const L=nbA[i];let x=0,y=0,z=0;for(const j of L){x+=q[j*3];y+=q[j*3+1];z+=q[j*3+2];}const n=L.length;
    tmp[i*3]=q[i*3]*.4+x/n*.6;tmp[i*3+1]=q[i*3+1]*.4+y/n*.6;tmp[i*3+2]=q[i*3+2]*.4+z/n*.6;}
   q.set(tmp);for(let i=0;i<nv;i++)proj(i);}
  const S=surcos(q,ico.f,N,W);
  const P=S.pos,posW=new Float32Array(nv*3);
  for(let i=0;i<nv;i++){posW[i*3]=P[i*3]*side;posW[i*3+1]=P[i*3+1];posW[i*3+2]=P[i*3+2];}
  const geoAll=new T.BufferGeometry();geoAll.setAttribute('position',new T.BufferAttribute(posW,3));geoAll.setAttribute('color',new T.BufferAttribute(S.col,3));
  const idxAll=[];ico.f.forEach(([a,b,c])=>side>0?idxAll.push(a,b,c):idxAll.push(a,c,b));geoAll.setIndex(idxAll);geoAll.computeVertexNormals();
  const por={};ico.f.forEach(([a,b,c])=>{const x=(q[a*3]+q[b*3]+q[c*3])/3,y=(q[a*3+1]+q[b*3+1]+q[c*3+1])/3,z=(q[a*3+2]+q[b*3+2]+q[c*3+2])/3;
   const id=zonaSup(x,y,z,side);(por[id]||(por[id]=[])).push(...(side>0?[a,b,c]:[a,c,b]));});
  const out=[];
  for(const id in por){const g=new T.BufferGeometry();g.setAttribute('position',geoAll.attributes.position);g.setAttribute('normal',geoAll.attributes.normal);g.setAttribute('color',geoAll.attributes.color);g.setIndex(por[id]);out.push([id,g]);}
  return out;
 }
 // circunvoluciones: ruido con deformación de dominio, surcos finos y oscuros, surco central y cisura marcados
 function surcos(q,F,N,W){
  const n=q.length/3,g0=new T.BufferGeometry();g0.setAttribute('position',new T.BufferAttribute(q.slice(),3));
  const idx=[];F.forEach(f=>idx.push(...f));g0.setIndex(idx);g0.computeVertexNormals();const nr=g0.attributes.normal.array;
  const pos=new Float32Array(n*3),colA=new Float32Array(n*3),amp=.034;
  const giro=a=>Math.sqrt(Math.min(1,a))-.62;           // surco angosto y profundo, circunvolución ancha y redonda
  for(let i=0;i<n;i++){const x=q[i*3],y=q[i*3+1],z=q[i*3+2];
   const tem=x>.16&&y<ys(z)+.01&&z>-.56&&z<.48,sz=tem?.45:1,sy=tem?1.25:1;   // en el temporal corren a lo largo
   const wx=x+.22*W(x*2.6,y*2.6,z*2.6),wy=y+.22*W(x*2.6+17,y*2.6,z*2.6),wz=z+.22*W(x*2.6,y*2.6+29,z*2.6);
   let d=amp*giro(Math.abs(N(wx*8.5,wy*8.5*sy,wz*8.5*sz))*2.7);
   // surco central con las circunvoluciones precentral y postcentral paralelas
   const w=z-zc(y)-.008*Math.sin(y*30),on=sm(-.12,-.02,y)*sm(.03,.08,x),f=on*sm(.12,.085,Math.abs(w));
   if(f>0){const rp=amp*giro(Math.abs(Math.sin(Math.PI*w/.1))*1.7)-.012*Math.exp(-((w/.012)**2));d=d*(1-f)+rp*f;}
   // cisura lateral (de Silvio), muy profunda en la cara externa
   const lat=sm(.24,.34,x)*sm(.46,.36,z)*sm(-.4,-.24,z),ws=Math.abs(y-ys(z));d-=.05*Math.exp(-((ws/.02)**2))*lat;
   d*=1-.45*sm(.06,.025,x);                             // cara medial: surcos más suaves
   pos[i*3]=x+nr[i*3]*d;pos[i*3+1]=y+nr[i*3+1]*d;pos[i*3+2]=z+nr[i*3+2]*d;
   const k=Math.pow(clamp((d/amp+.75)/1.05,.05,1),1.6)*.92+.08,tone=.95+.05*N(x*40,y*40,z*40);
   colA[i*3]=gris.r*k*tone;colA[i*3+1]=gris.g*k*tone;colA[i*3+2]=gris.b*k*tone;}
  return{pos,col:colA};
 }

 /* --- piezas profundas con perfiles suaves --- */
 function tubo(pts,radio,{rx=1,seg=14,ring=36,colr='#c99a92',bump}={}){
  const cu=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),fr=cu.computeFrenetFrames(seg*pts.length,false),N=seg*pts.length;
  const pos=[],nor=[],cl=[],idx=[],c=new T.Color(col(colr)).multiplyScalar(.42);
  for(let i=0;i<=N;i++){const u=i/N,p=cu.getPointAt(u),nn=fr.normals[i],bb=fr.binormals[i],r=radio(u);
   for(let k=0;k<=ring;k++){const a=k/ring*6.2832,ca=Math.cos(a),sa=Math.sin(a),rr=r*(bump?bump(u,a):1);
    const dx=nn.x*ca*rx+bb.x*sa,dy=nn.y*ca*rx+bb.y*sa,dz=nn.z*ca*rx+bb.z*sa;pos.push(p.x+dx*rr,p.y+dy*rr,p.z+dz*rr);nor.push(dx,dy,dz);cl.push(c.r,c.g,c.b);}}
  for(let i=0;i<N;i++)for(let k=0;k<ring;k++){const a=i*(ring+1)+k,b=a+ring+1;idx.push(a,a+1,b,a+1,b+1,b);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('color',new T.Float32BufferAttribute(cl,3));g.setIndex(idx);g.computeVertexNormals();return g;
 }
 function bola(c,r,colr,det,fn){
  const g=new T.SphereGeometry(1,det||32,Math.round((det||32)*.7)),p=g.attributes.position,cl=[],cc=new T.Color(col(colr)).multiplyScalar(.42);
  for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const k=fn?fn(x,y,z):1;p.setXYZ(i,c[0]+x*r[0]*k,c[1]+y*r[1]*k,c[2]+z*r[2]*k);const t=fn?.22+.78*Math.pow(clamp((k-.9)/.1,0,1),1.4):1;cl.push(cc.r*t,cc.g*t,cc.b*t);}
  g.setAttribute('color',new T.Float32BufferAttribute(cl,3));g.computeVertexNormals();return g;
 }
 // cerebelo: dos hemisferios y el vermis, con folias horizontales
 {const fol=(x,y,z)=>{const ph=Math.atan2(y,z);return 1-.075*(1-Math.pow(Math.abs(Math.sin(ph*17+.5*Math.sin(x*4))),.35))-.06*Math.exp(-(((ph-.9)/.06)**2));};
  [-1,1].forEach(s=>{const g=bola([s*.2,-.42,-.53],[.25,.15,.21],'#9a6a5e',72,fol);addZona('cerebelo',s,g,G.cer);});
  addZona('cerebelo',0,bola([0,-.4,-.58],[.07,.14,.17],'#8f6054',48,fol),G.cer);}
 // tronco: mesencéfalo, puente (abultado al frente) y bulbo, que sigue como médula espinal
 addZona('tronco',0,tubo([[0,-.08,-.14],[0,-.18,-.13],[0,-.3,-.1],[0,-.44,-.13],[0,-.58,-.16],[0,-.74,-.18]],
  u=>u<.15?.075:u<.42?.075+.04*Math.sin(Math.PI*(u-.15)/.27):u<.7?.075-.025*(u-.42)/.28:.045,{colr:'#6e463d',bump:(u,a)=>1+(u>.15&&u<.42?.25*Math.max(0,Math.cos(a))*Math.sin(Math.PI*(u-.15)/.27):0)}),G.cer);
 // estructuras profundas
 [-1,1].forEach(s=>{
  addZona('talamo',s,bola([s*.075,-.03,-.12],[.06,.05,.09],'#86697a',36),G.prof);
  addZona('hipo',s,tubo([[s*.24,-.25,.1],[s*.255,-.22,-.03],[s*.22,-.16,-.18],[s*.14,-.07,-.3],[s*.08,-.03,-.33]],u=>.036*(1-.6*u)+.006,{colr:'#a07e55',rx:.75}),G.prof);
  addZona('amig',s,bola([s*.23,-.25,.17],[.042,.036,.046],'#93524f',28),G.prof);
  const gb=new T.Group();
  const caud=tubo([[s*.12,.03,.24],[s*.13,.1,.08],[s*.14,.1,-.08],[s*.18,.05,-.22],[s*.24,-.06,-.2],[s*.26,-.13,-.1]],u=>.046*(1-u)+.01,{colr:'#75705f'});
  const put=bola([s*.2,-.03,.04],[.04,.075,.11],'#6f6a5a',32),pal=bola([s*.155,-.045,.03],[.025,.05,.07],'#8a8471',24);
  const z1=addZona('ganglios',s,caud,G.prof);[put,pal].forEach(gg=>{const m=new T.Mesh(gg,z1.mat);m.userData.pick='ganglios';z1.g.add(m);});
  addZona('insula',s,bola([s*.42,-.07,.02],[.035,.1,.16],'#8e6a70',40,(x,y,z)=>1-.06*Math.pow(Math.abs(Math.sin(z*9+y*3)),.4)),G.cor,'insula');
 });
 {const z=addZona('hipot',0,bola([0,-.14,.0],[.05,.04,.055],'#8f6558',28),G.prof);
  const tallo=new T.Mesh(tubo([[0,-.17,.02],[0,-.21,.04],[0,-.235,.055]],()=>.012,{colr:'#8f6558'}),z.mat),hip=new T.Mesh(bola([0,-.255,.06],[.028,.022,.026],'#a07466',20),z.mat);
  tallo.userData.pick=hip.userData.pick='hipot';z.g.add(tallo,hip);}
 addZona('calloso',0,tubo([[0,-.02,.26],[0,.08,.24],[0,.14,.12],[0,.16,-.04],[0,.13,-.2],[0,.06,-.3],[0,-.01,-.27]],u=>.022+.02*Math.exp(-(((u-.08)/.08)**2))+.024*Math.exp(-(((u-.85)/.09)**2)),{colr:'#b8ab98',rx:6}),G.prof);

 /* --- corteza según el nivel de detalle --- */
 let nivel=null;
 const zcort=[];
 function construirCorteza(nsub){
  zcort.forEach(z=>{z.front.geometry.dispose?.();});
  const nuevas=[];[-1,1].forEach(s=>hemisferio(s,nsub).forEach(([id,g])=>nuevas.push({id,s,g})));
  if(!zcort.length){nuevas.forEach(n=>{zcort.push(addZona(n.id,n.s,n.g,G.cor));});}
  else{nuevas.forEach(n=>{let z=zcort.find(z=>z.id===n.id&&z.side===n.s);if(!z){z=addZona(n.id,n.s,n.g,G.cor);zcort.push(z);}z.front.geometry=n.g;z.back.geometry=n.g;z.geo=n.g;});}
  zonas.forEach(calcCentro);
 }
 // centro de cada zona y dirección para separar
 const centro=new T.Vector3(0,-.05,-.05);
 function calcCentro(z){const g=z.geo,p=g.attributes.position,ix=g.index;const c=new T.Vector3();let n=0;
  if(ix){for(let i=0;i<ix.count;i+=7){c.x+=p.getX(ix.getX(i));c.y+=p.getY(ix.getX(i));c.z+=p.getZ(ix.getX(i));n++;}}else{for(let i=0;i<p.count;i+=7){c.x+=p.getX(i);c.y+=p.getY(i);c.z+=p.getZ(i);n++;}}
  z.base=c.divideScalar(Math.max(1,n));}
 // al separar, cada lóbulo se mueve entero; las estructuras profundas se abren un poco desde el centro
 const LOB={frontal:[.12,.05,.36],parietal:[.12,.32,-.1],occip:[.1,0,-.36],temporal:[.4,-.2,.04],insula:[.22,0,0],cerebelo:[.08,-.2,-.3],tronco:[0,-.32,.06]};
 function dirZona(z){const s=z.side||0;
  if(z.lob==='prof'){const d=z.base.clone().sub(centro).multiplyScalar(.6);d.x+=.05*s;return d;}
  const L=LOB[z.lob]||[0,0,0];return new T.Vector3(L[0]*s,L[1],L[2]).multiplyScalar(.85);}

 /* --- capas y estado visual --- */
 let sep=0,sepT=0,verAct=true,porZona=false,transp=false;
 function setLayer(id,on){
  if(id==='cor')G.cor.visible=on;else if(id==='cer')G.cer.visible=on;else if(id==='prof')G.prof.visible=on;
  else if(id==='sep')sepT=on?1:0;else if(id==='act')verAct=on;else if(id==='zon')porZona=on;else if(id==='tra'){transp=on;}
 }
 function setDetail(l){const n=l==='alto'?7:l==='medio'?6:5;if(n!==nivel){nivel=n;construirCorteza(n);}}

 /* --- etiquetas (ocultas hasta tocar Nombres) --- */
 const labels=[
  ['Lóbulo frontal',[-.36,.42,.45],'o',[0,.15,.4],.75,'frontal'],['Lóbulo parietal',[-.3,.52,-.3],'o',[0,.3,-.25],.75,'parietal'],
  ['Lóbulo occipital',[-.25,.15,-.85],'o',[0,.05,-.6],.75,'occip'],['Lóbulo temporal',[-.68,-.32,.05],'o',[-.4,-.25,0],.75,'temporal'],
  ['Cerebelo',[-.25,-.5,-.7],'o',[0,-.4,-.55],.7,'cerebelo'],['Tronco encefálico',[.12,-.62,-.12],'o',[0,-.4,-.12],.7,'tronco'],
  ['Corteza motora',[-.25,.52,.03],'d',[0,.35,.05],.7,'motor'],['Área de Broca',[-.62,.02,.3],'d',[-.5,0,.25],.6,'broca']
 ];

 /* --- ficha y selección --- */
 function select(id){SEL=id;if(!id)return null;const z=ZD[id],f=FICHA[id];if(!z)return null;
  const zs=zonas.filter(q=>q.id===id);const c=new T.Vector3();zs.forEach(q=>c.add(q.base));c.divideScalar(Math.max(1,zs.length));
  E.refresh();return{t:z[0],d:f[0],more:true,focus:rot([c.x,c.y,c.z]),zoom:id==='cerebelo'||id==='tronco'||ZD[id][2]==='prof'||id==='insula'?.55:.7};}

 /* --- cada cuadro --- */
 const selC=new T.Color(.15,.55,1),selT=new T.Color(.55,.8,1.2),tmpC=new T.Color(),heat=a=>tmpC.setRGB(1,.28+.32*a,.05+.08*a),blanco=new T.Color(1,1,1);
 let tt=0;
 function update(M,P,dt){
  tt+=dt;sep+=(sepT-sep)*Math.min(1,dt*3.2);
  const vis=transp?.22:1,eS=sep*sep*(3-2*sep);
  zonas.forEach(z=>{
   z.g.position.copy(dirZona(z)).multiplyScalar(eS);
   const m=z.mat;const a=M&&z.reg!=null&&!isNaN(z.reg)?M.act[z.reg]:0;
   m.color.set(0xffffff);if(porZona)m.color.set(col(ZD[z.id][1])).multiplyScalar(z.lob==='prof'||z.lob==='cerebelo'||z.lob==='tronco'?2.2:2.8);
   const sel=SEL===z.id;
   const gl=clamp((a-.62)/.38,0,1);if(verAct&&gl>0){heat(gl);m.emissive.copy(tmpC);m.emissiveIntensity=.22*gl;m.color.multiply(tmpC.setRGB(1,1-.45*gl,1-.7*gl));}else{m.emissive.setRGB(0,0,0);m.emissiveIntensity=0;}
   if(sel){const k=.2+.12*Math.sin(tt*5);m.emissive.lerp(selC,.7);m.color.lerp(selT,.4);m.emissiveIntensity=Math.max(m.emissiveIntensity,k);}
   const tr=transp&&G.cor.children.includes(z.g)&&!sel;
   if(m.transparent!==tr){m.transparent=tr;m.depthWrite=!tr;m.needsUpdate=true;z.back.visible=!tr;}
   m.opacity=tr?vis:1;
  });
 }
 return{view:{w:.85,h:.72,cy:-.1},zoom:[.3,1.8],
  layers:[{id:'cor',name:'Corteza'},{id:'cer',name:'Cerebelo y tronco'},{id:'prof',name:'Estructuras profundas'},{id:'act',name:'Actividad'},{id:'zon',name:'Colores por zona',on:false},
   {id:'sep',name:'Separar zonas',short:'Separar',on:false,stage:true},{id:'tra',name:'Ver por dentro',short:'Por dentro',on:false,stage:true}],
  setLayer,cut:{label:'Corte para ver por dentro',center:[0,-.05,0],depth:.9},
  labels:labels.map(l=>[l[0],rot(l[1]),l[2],rot(l[3]),l[4],l[5]]),select,setDetail,update};
}

/* ---------- sensores Bluetooth ---------- */
const EEG_SVC='f41a2ff1-cbf7-43d0-9e95-17f10b40db46',EEG_CHR='6560568b-11e7-40e8-b0f1-1023903a6e46';
function pack(vals){const n=vals.reduce((a,v)=>a+v[1],0),b=new DataView(new ArrayBuffer(n));let o=0;vals.forEach(([v,s])=>{if(s===1)b.setUint8(o,v);else if(s===2)b.setUint16(o,v,true);else b.setUint32(o,v,true);o+=s;});return b;}
// filtro pasa banda de segundo orden (biquad) a 250 Hz
function bp(f0,Q){const w=2*Math.PI*f0/250,al=Math.sin(w)/(2*Q),a0=1+al,b0=al/a0,b2=-al/a0,a1=-2*Math.cos(w)/a0,a2=(1-al)/a0;let x1=0,x2=0,y1=0,y2=0;
 return x=>{const y=b0*x+b2*x2-a1*y1-a2*y2;x2=x1;x1=x;y2=y1;y1=y;return y;};}
function eegProc(){let base=2048;const fa=bp(10,1.6),fb=bp(20,1.2);let pa=1,pb=1;
 return raw=>{if(raw.some(v=>v===0xFFFF))return{off:true};const out=[];
  for(const v of raw){base+=(v-base)*.01;const x=(v-base)*.8;out.push(x);const a=fa(x),b=fb(x);pa+=(a*a-pa)*.004;pb+=(b*b-pb)*.004;}
  return{off:false,muestras:out,ratio:pa/(pa+pb)};};}
const SENSORES=[
 {id:'eeg',name:'EEG de un canal (ESP32 + amplificador)',desc:'Un electrodo en la nuca (sobre el lóbulo occipital) lee tus ondas cerebrales. Si cierras los ojos y aparece el ritmo alfa, el modelo pasa a "relajado"; si los abres, pasa a "mirando". El circuito y el código están en docs/sensores.md.',
  service:EEG_SVC,char:EEG_CHR,wait:'Conectado. Siéntate quieta, cierra los ojos 10 segundos y luego ábrelos.',
  parse:null,
  apply(v,P,live){if(v.off)return [];live.push('eeg',v.muestras);const e=v.ratio>.62?0:v.ratio<.45?1:P.estado;if(e!==P.estado){P.estado=e;E.refresh();}return [];},
  show(v,P){return v.off?'Electrodo suelto: revisa los cables.':`Alfa ${Math.round(v.ratio*100)} % de la señal · ${P.estado==0?'ojos cerrados, relajada':'ojos abiertos'}`;},
  demo:{ms:40,gen:null}},
 {id:'hr',name:'Pulso cardíaco (banda o reloj Bluetooth)',desc:'Bandas de pecho y relojes con el perfil estándar de frecuencia cardíaca. Tu pulso sube el nivel de alerta: amígdala, hipotálamo, tálamo y tronco trabajan más.',
  service:'heart_rate',char:'heart_rate_measurement',wait:'Conectado. Respira normal.',
  parse(dv){const f=dv.getUint8(0),hr=f&1?dv.getUint16(1,true):dv.getUint8(1);return hr>25&&hr<230?{hr}:null;},
  apply(v,P){P.alerta=Math.round(clamp(100+(v.hr-70)*1.1,60,160));return ['alerta'];},
  show(v,P){return `Pulso ${v.hr} lpm · alerta al ${P.alerta} %`;},
  demo:{ms:1000,gen(t){const hr=Math.round(72+8*Math.sin(t/7)+(t%40>28?34:0));return pack([[0,1],[hr,1]]);}}}
];
{const proc=eegProc();SENSORES[0].parse=dv=>{const n=dv.byteLength>>1,raw=[];for(let i=0;i<n;i++)raw.push(dv.getUint16(i*2,true));return proc(raw);};
 let ph=0;SENSORES[0].demo.gen=t=>{const ojos=(t%20)<10;const b=new DataView(new ArrayBuffer(20));
  for(let i=0;i<10;i++){ph+=1/250;const al=ojos?55*Math.sin(2*Math.PI*10*ph)*(0.7+0.3*Math.sin(2*Math.PI*.4*ph)):8*Math.sin(2*Math.PI*10*ph);
   const be=12*Math.sin(2*Math.PI*21*ph+1)+9*Math.sin(2*Math.PI*17*ph);const v=2048+al+be+(Math.random()-.5)*30;b.setUint16(i*2,Math.round(clamp(v,0,4094)),true);}return b;};}

/* ---------- textos ---------- */
const nombreZona=i=>NS.ZONAS[i]?NS.ZONAS[i][1]:'–';
function tagBanda(f){const b=NS.banda(f);return b?{text:b.n,color:b.c}:null;}
function info(P,o){
 if(SEL&&ZD[SEL]){const z=ZD[SEL],f=FICHA[SEL],ri=NS.IDX[z[3]];
  return `<h2>${z[0]}</h2><p class="sub">${f[0]}</p><p>${f[1]}</p>`+(ri!=null?`<p class="note">En el modelo esta zona sigue el ritmo de la columna «${NS.ZONAS[ri][1]}». La curva «Zona tocada» muestra cuánto trabaja ahora.</p>`:'');}
 return `<h2>Cómo funciona el modelo</h2>
 <p class="sub">Toca una zona del cerebro para ver qué hace. Aquí aparecerá la explicación completa.</p>
 <p>Cada zona es una columna de corteza con tres grupos de neuronas: piramidales, interneuronas que excitan e interneuronas que frenan (modelo de Jansen y Rit, 1995). Las piramidales suman lo que reciben y su voltaje medio es lo que mide un electrodo de EEG.</p>
 <div class="eq"><div><code>ÿ = A·a·S(v) − 2a·ẏ − a²·y</code></div><div><code>S(v) = 2e₀ / (1 + e^(r(v₀−v)))</code></div><div>EEG ≈ <b>y₁ − y₂</b> (piramidales)</div></div>
 <p class="note">Bandas del EEG: delta menos de 4 Hz (sueño profundo), theta de 4 a 8 Hz (memoria, sueño REM), alfa de 8 a 13 Hz (relajación con ojos cerrados), beta de 13 a 30 Hz (atención). Cada tarea cambia la entrada y la escala de tiempo de las zonas que participan, según estudios de neuroimagen; las amplitudes son aproximadas.</p>`;}

const pv=o=>Object.assign({estado:0,A:3.25,B:22,ruido:25,acople:15,estimulo:100,alerta:100},o);
Engine.register({
 id:'cerebro',name:'Cerebro por zonas',short:'Cerebro',subtitle:'Lóbulos, estructuras profundas y ondas cerebrales',cfgLabel:'Configurar cerebro',
 lead:'Elige qué está haciendo la persona y mira qué zonas trabajan, cómo cambian sus ondas y qué hace cada parte.',
 disclaimer:'Modelo simplificado para aprender. Las zonas y ritmos siguen lo que se conoce por EEG y neuroimagen, pero un cerebro real es mucho más variado; no sirve para diagnosticar.',
 params:{
  estimulo:{label:'Fuerza de la tarea',unit:'%',min:0,max:200,step:5,dp:0,hint:'Cuánto se activan las zonas de la tarea',help:'100 es lo normal'},
  alerta:{label:'Nivel de alerta',unit:'%',min:60,max:160,step:5,dp:0,hint:'Amígdala, hipotálamo, tálamo y tronco',help:'Sube con el pulso'},
  A:{label:'Excitación sináptica (A)',unit:'mV',min:2,max:5,step:.05,dp:2,hint:'Potencial de las sinapsis que excitan',help:'Normal: 3,25'},
  B:{label:'Inhibición sináptica (B)',unit:'mV',min:10,max:35,step:.5,dp:1,hint:'Potencial de las sinapsis que frenan',help:'Normal: 22'},
  ruido:{label:'Variabilidad de la entrada',unit:'Hz',min:0,max:80,step:1,dp:0,hint:'Impulsos al azar que llegan a cada zona',help:'Normal: 25'},
  acople:{label:'Conexión entre zonas',unit:'%',min:0,max:100,step:1,dp:0,hint:'Cuánto se sincronizan',help:'Normal: 15'}
 },
 selects:{estado:{label:'Qué está haciendo',help:'Cada estado activa zonas distintas',options:NS.ESTADOS.map(e=>[e.id,e.n])}},
 groups:[{name:'Actividad',keys:['estado','estimulo','alerta']},{name:'Sinapsis de la corteza',keys:['A','B','ruido','acople']}],
 presets:[
  {id:'relax',n:'Relajado, ojos cerrados',d:'Ritmo alfa de unos 10 Hz en la nuca: la corteza visual descansa.',v:pv({estado:0})},
  {id:'mirar',n:'Ojos abiertos',d:'El alfa desaparece y aparece beta rápido y pequeño.',v:pv({estado:1})},
  {id:'calc',n:'Concentrado',d:'Corteza prefrontal y parietal trabajando en un cálculo.',v:pv({estado:2})},
  {id:'hablar',n:'Hablando',d:'Broca, corteza motora, cerebelo y ganglios basales.',v:pv({estado:3})},
  {id:'oir',n:'Escuchando',d:'Corteza auditiva y área de Wernicke.',v:pv({estado:4})},
  {id:'mano',n:'Mano derecha',d:'La corteza motora izquierda mueve la mano derecha.',v:pv({estado:5})},
  {id:'rec',n:'Recordando',d:'Theta del hipocampo y la corteza prefrontal.',v:pv({estado:6})},
  {id:'miedo',n:'Miedo',d:'Amígdala, hipotálamo y tronco encendidos.',v:pv({estado:7,alerta:130})},
  {id:'sueno',n:'Sueño profundo',d:'Ondas delta lentas y grandes en toda la corteza.',v:pv({estado:8,alerta:80})},
  {id:'rem',n:'Sueño REM',d:'Theta, ojos y emociones activos, músculos apagados.',v:pv({estado:9})},
  {id:'crisis',n:'Crisis de ausencia',d:'Punta y onda a unos 3 Hz en todo el cerebro.',v:pv({estado:10})}
 ],
 createModel:P=>{const M=NS.crear(P);return M;},
 sensors:SENSORES,
 lessons:[
  {t:'Abre los ojos',from:'relax',set:{estado:1},q:'Mira la curva de la nuca. ¿Qué le pasa al ritmo alfa cuando la persona abre los ojos?',a:'Desaparece. Con los ojos abiertos la corteza visual recibe mucha información y sus neuronas dejan de oscilar juntas: el EEG se vuelve rápido y pequeño (beta). Hans Berger lo describió en 1929 y se llama bloqueo del alfa.'},
  {t:'Mueve la mano derecha',from:'mano',set:{},q:'¿Qué lado de la corteza motora se enciende al mover la mano derecha?',a:'El izquierdo. Las vías motoras se cruzan en el bulbo raquídeo, así que cada hemisferio mueve el lado opuesto del cuerpo. El lado derecho sigue con el ritmo mu de reposo.'},
  {t:'Habla',from:'hablar',set:{},q:'Al hablar, ¿se activa el área de Broca de los dos lados o solo de uno?',a:'Sobre todo del lado izquierdo. En más del 90 % de las personas diestras el lenguaje está en el hemisferio izquierdo; la zona equivalente del lado derecho ayuda con la entonación.'},
  {t:'Duérmete',from:'sueno',set:{},q:'En sueño profundo, ¿las ondas son más rápidas o más lentas, más grandes o más pequeñas?',a:'Más lentas y más grandes: delta, de 0,5 a 4 Hz. Millones de neuronas se encienden y se apagan juntas, guiadas por el tálamo, y sus voltajes se suman.'},
  {t:'Quita inhibición',from:'relax',set:{B:16},q:'Baja la inhibición de 22 a 16 mV. ¿Qué forma toman las ondas?',a:'Aparecen puntas grandes y lentas, como en una crisis epiléptica. Sin suficiente freno de las interneuronas, la excitación se dispara y las neuronas se sincronizan de más.'},
  {t:'Crisis de ausencia',from:'crisis',set:{},q:'¿Qué ritmo tiene la crisis de ausencia y por qué se nota en todo el cerebro?',a:'Punta y onda a unos 3 Hz en todos los electrodos a la vez. El circuito entre el tálamo y la corteza entra en un ritmo común; la persona se queda con la mirada fija unos segundos y no recuerda nada.'},
  {t:'Miedo',from:'relax',set:{estado:7,alerta:140},q:'¿Qué zona se enciende primero ante un peligro?',a:'La amígdala. Recibe la información del tálamo por una vía rápida, antes de que la corteza sepa qué es, y activa al hipotálamo y al tronco: sube el pulso y la respiración.'},
  {t:'Recuerda',from:'rec',set:{},q:'¿Qué ritmo aparece en el hipocampo cuando guardas o buscas un recuerdo?',a:'Theta, de 4 a 8 Hz. Ese ritmo ordena el disparo de las neuronas de lugar y coordina al hipocampo con la corteza prefrontal.'}
 ],
 record:{o:m=>{const L=E.live;return L.has('eeg')?L.next('eeg'):m.eeg.o;},fz:m=>m.eeg.fz,t:m=>m.eeg.t,z:m=>{const r=SEL&&ZD[SEL]?NS.IDX[ZD[SEL][3]]:null;return r!=null?m.act[r]*100:NaN;}},
 charts:[
  {title:'EEG de la nuca (occipital)',sub:'µV aproximados · aquí aparece el alfa con los ojos cerrados',range:[-80,80],step:40,series:[{k:'o',name:'O',color:'var(--mint)',w:1.8}]},
  {title:'EEG de la frente (frontal)',sub:'µV aproximados · atención, memoria y sueño',range:[-80,80],step:40,series:[{k:'fz',name:'Fz',color:'var(--pink)',w:1.8}]},
  {title:'EEG de la sien (temporal)',sub:'µV aproximados · audición y lenguaje',range:[-80,80],step:40,series:[{k:'t',name:'T',color:'var(--blue)',w:1.8}]},
  {title:'Zona tocada',sub:'% de actividad · toca una zona del cerebro',range:[0,100],step:25,series:[{k:'z',name:'Actividad',color:'var(--warn)',w:2.2}]}
 ],
 figures:o=>[
  {label:'Estado',value:o.estado,big:true},
  {label:'Ritmo en la nuca',value:o.o>0?fmt(o.o,1):'–',tag:tagBanda(o.o)||{text:'Hz',color:'var(--mute)'}},
  {label:'Ritmo en la frente',value:o.fz>0?fmt(o.fz,1):'–',tag:tagBanda(o.fz)||{text:'Hz',color:'var(--mute)'}},
  {label:'Zona más activa',value:nombreZona(o.top).replace('Corteza ','C. '),unit:Math.round(o.actTop*100)+' %'},
  {label:'Amplitud en la nuca',value:fmt(o.ampO,0),unit:'µV aprox.'}
 ],
 estimate:o=>{const e=NS.ESTADOS[o.estado|0],f=10.8*e.k;return 'Estimado antes de simular: ritmo de la corteza cerca de <b>'+fmt(f,1)+' Hz</b> ('+(NS.banda(f)||{n:'–'}).n.toLowerCase()+')'+(o.B<18?' · con tan poca inhibición pueden aparecer puntas':'');},
 info,
 scene
});
})();
