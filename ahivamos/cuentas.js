/* Ahí Vamos: cuentas de usuario (Firebase). Cada persona entra con su correo y sus datos se guardan en la nube, separados.
   Si AV_CONFIG.firebase no está configurado, este archivo no hace nada y la suite sigue guardando en el aparato. */
(function(){
  const C=window.AV_CONFIG||{},F=window.AV_FIREBASE;
  if(!C.firebase||!F)return;
  const DIAS=Number(C.diasPrueba)||14,P=C.pago||{};
  let listoOk;window.AV_LISTO=new Promise(r=>{listoOk=r});

  const app=F.initializeApp(C.firebase);
  const auth=F.getAuth(app);auth.languageCode='es';
  let fs;
  try{fs=F.initializeFirestore(app,{localCache:F.persistentLocalCache({tabManager:F.persistentMultipleTabManager()})})}
  catch(e){fs=F.initializeFirestore(app,{})}
  const st=C.archivosEnNube?F.getStorage(app):null;
  if(C.emulador){F.connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});F.connectFirestoreEmulator(fs,'127.0.0.1',8080);if(st)F.connectStorageEmulator(st,'127.0.0.1',9199)}

  /* ---------- utilidades ---------- */
  const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const ms=t=>t&&t.toMillis?t.toMillis():(t instanceof Date?t.getTime():(typeof t==='number'?t:null));
  const fecha=m=>new Date(m).toLocaleDateString('es-PA',{day:'numeric',month:'short',year:'numeric'});
  /* compra: acceso que escribe el Pace Hub en accesos/{correo}; solo vale con el correo confirmado */
  function vence(c,compra){if(!c)return 0;const cr=ms(c.creada)||Date.now();return Math.max(ms(c.activaHasta)||0,cr+DIAS*864e5,compra?ms(compra.hasta)||0:0)}
  const activa=(c,compra)=>!!c&&!c.bloqueada&&vence(c,compra)>Date.now();
  const correoDe=u=>String(u&&u.email||'').trim().toLowerCase();
  async function leerCompra(u){if(!correoDe(u))return null;try{const s=await F.getDoc(F.doc(fs,'accesos/'+correoDe(u)));return s.exists()?s.data():null}catch(e){return null}}
  const vigente=x=>!!x&&(ms(x.hasta)||0)>Date.now();
  const ERR={'auth/invalid-credential':'Correo o contraseña incorrectos.','auth/wrong-password':'Correo o contraseña incorrectos.','auth/user-not-found':'No hay una cuenta con ese correo.',
    'auth/email-already-in-use':'Ya hay una cuenta con ese correo. Entra con tu contraseña.','auth/weak-password':'La contraseña debe tener al menos 6 caracteres.',
    'auth/invalid-email':'Revisa el correo, parece que tiene un error.','auth/missing-password':'Escribe tu contraseña.','auth/too-many-requests':'Demasiados intentos. Espera unos minutos y prueba otra vez.',
    'auth/network-request-failed':'No hay conexión. Revisa tu internet.','auth/unauthorized-domain':'Este sitio todavía no está autorizado en Firebase (Authentication → Configuración → Dominios autorizados).'};
  const msgErr=e=>ERR[e&&e.code]||('Algo salió mal'+(e&&e.code?' ('+e.code+')':'')+'. Prueba otra vez.');

  /* ---------- pantalla de acceso ---------- */
  const css=document.createElement('style');
  css.textContent=`#acceso{position:fixed;inset:0;z-index:9999;background:var(--negro,#0a0a0a);color:#fff;display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto}
#acceso[hidden]{display:none}
#acceso .ac-caja{width:min(420px,100%);background:#151515;border:1px solid #2b2b2b;border-radius:18px;padding:26px 22px}
#acceso h1{font-family:Anton,Impact,sans-serif;font-weight:400;font-size:40px;margin:0 0 2px;letter-spacing:.3px}
#acceso .ac-mbp{display:block;font-size:11px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:#CEFA29;margin-bottom:6px}
#acceso .ac-pie{margin:18px 0 0;font-size:12px;color:#8a8a8a;text-align:center}
#acceso .ac-raya{display:block;width:34px;height:5px;background:var(--rojo,#d9212e);border-radius:3px;margin-bottom:12px}
#acceso p{color:#bdbdbd;margin:6px 0 16px}
#acceso label{display:block;font-size:13px;color:#bdbdbd;margin:12px 0 4px}
#acceso input{width:100%;padding:12px;border-radius:10px;border:1px solid #333;background:#0e0e0e;color:#fff;font-size:16px}
#acceso .ac-btn{width:100%;margin-top:16px;padding:13px;border:0;border-radius:12px;background:var(--rojo,#d9212e);color:#fff;font-weight:700;font-size:16px}
#acceso .ac-btn.sec{background:#262626}
#acceso .ac-link{background:none;border:0;color:#bdbdbd;text-decoration:underline;padding:8px 0;font-size:14px}
#acceso .ac-tabs{display:flex;gap:6px;margin:14px 0 4px}
#acceso .ac-tabs button{flex:1;padding:10px;border-radius:10px;border:1px solid #333;background:#0e0e0e;color:#bdbdbd;font-weight:600}
#acceso .ac-tabs button.on{background:#fff;color:#0a0a0a;border-color:#fff}
#acceso .ac-msg{min-height:20px;margin-top:12px;font-size:14px;color:#ffb4ba}
#acceso .ac-msg.ok{color:#9be3b0}
#acceso .ac-dato{background:#0e0e0e;border:1px solid #2b2b2b;border-radius:12px;padding:12px;margin:8px 0;white-space:pre-wrap}
#acceso .ac-dato b{display:block;font-size:12px;color:#9c9c9c;font-weight:600;margin-bottom:2px}
#av-admin{position:fixed;inset:0;z-index:9998;background:rgba(0,0,0,.6);display:flex;align-items:flex-start;justify-content:center;padding:4vh 14px;overflow:auto}
#av-admin[hidden]{display:none}
#av-admin .ad-caja{width:min(860px,100%);background:var(--card,#fff);color:var(--ink,#111);border-radius:18px;padding:20px}
#av-admin h2{font-family:Anton,Impact,sans-serif;font-weight:400;font-size:30px;margin:0}
#av-admin .ad-fila{border:1px solid var(--line,#ddd);border-radius:14px;padding:12px;margin-top:10px;display:grid;gap:8px}
#av-admin .ad-top{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center}
#av-admin .ad-est{font-size:13px;padding:3px 10px;border-radius:999px;background:var(--soft,#eee)}
#av-admin .ad-est.ok{background:#16a34a;color:#fff}#av-admin .ad-est.no{background:var(--rojo,#d9212e);color:#fff}
#av-admin .ad-acc{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
#av-admin .ad-acc select,#av-admin .ad-acc input{padding:8px;border-radius:10px;border:1px solid var(--line,#ddd);background:var(--bg,#fff);min-height:38px}
#av-admin button{padding:8px 12px;border-radius:10px;border:1px solid var(--line,#ddd);background:var(--card,#fff);min-height:38px}
#av-admin button.rojo{background:var(--rojo,#d9212e);color:#fff;border-color:var(--rojo,#d9212e)}
#av-admin small{color:var(--muted,#666)}
#v-estudio{padding:22px max(3vw,14px) 40px;max-width:1180px;margin:0 auto}
.es-intro{display:grid;grid-template-columns:1.3fr 1fr;gap:16px;align-items:stretch}
.es-hero{background:var(--negro,#0a0a0a);color:#fff;border-radius:18px;padding:22px}
.es-hero h2{font-family:Inter,Arial,sans-serif;font-weight:900;font-style:italic;letter-spacing:-.6px;font-size:32px;margin:0 0 8px;line-height:1.05}
.es-hero p{color:#cfcfcf;margin:0 0 14px;max-width:46ch}
.es-lima{background:#CEFA29;color:#0a0a0a;border:0;border-radius:12px;padding:12px 16px;font-weight:800}
.es-plan{border:1px solid var(--line);background:var(--card);border-radius:18px;padding:18px}
.es-plan b.k{display:block;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;color:var(--muted)}
.es-plan .v{font-family:Inter,Arial,sans-serif;font-weight:900;font-style:italic;font-size:24px;margin:2px 0 6px}
.es-plan ul{margin:8px 0 0;padding-left:18px;color:var(--muted)}
.es-h{font-family:Inter,Arial,sans-serif;font-weight:900;font-style:italic;letter-spacing:-.4px;font-size:22px;margin:26px 0 2px}
.es-raya{display:block;width:120px;height:10px;margin-bottom:10px}
.es-serv{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.es-s{border:1px solid var(--line);background:var(--card);border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:6px}
.es-s .tag{align-self:flex-start;background:#C5AAF7;color:#0a0a0a;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700}
.es-s h3{margin:2px 0 0;font-family:Inter,Arial,sans-serif;font-weight:900;font-style:italic;font-size:20px}
.es-s p{margin:0;color:var(--muted);flex:1}
.es-s button{margin-top:8px;border:1px solid var(--ink);background:var(--card);border-radius:12px;padding:10px;font-weight:700}
.es-ent{border:1px solid var(--line);background:var(--card);border-radius:16px;padding:14px 16px;display:grid;grid-template-columns:56px 1fr auto;gap:14px;align-items:center;margin-top:10px}
.es-mini{width:56px;height:70px;border-radius:10px;background:linear-gradient(160deg,#C5AAF7,#CEFA29);display:flex;align-items:flex-end;padding:6px;font-size:11px;font-weight:800;color:#0a0a0a}
.es-ent small,.es-vacio{color:var(--muted)}
.es-ent a{color:inherit;font-weight:700}
.es-est{font-size:12px;font-weight:700;border-radius:999px;padding:3px 10px;background:#CEFA29;color:#0a0a0a;justify-self:end}
.es-est.ok{background:var(--soft);color:var(--ink)}.es-est.cam{background:#C5AAF7}
.es-acc{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}.es-acc button{border:1px solid var(--line);background:var(--card);border-radius:10px;padding:8px 12px;font-weight:600}
.es-acc button.p{background:#0a0a0a;color:#fff;border-color:#0a0a0a}
.es-cambio{grid-column:1/-1;display:grid;gap:8px}.es-cambio textarea{width:100%;min-height:70px;border:1px solid var(--line);border-radius:10px;padding:10px;background:var(--bg)}
#av-admin .ad-ent{display:grid;gap:6px;border-top:1px dashed var(--line,#ddd);padding-top:8px}
#av-admin .ad-ent input,#av-admin .ad-ent select,#av-admin .ad-ent textarea{padding:8px;border-radius:10px;border:1px solid var(--line,#ddd);background:var(--bg,#fff);width:100%}
@media(max-width:820px){.es-intro,.es-serv{grid-template-columns:1fr}.es-ent{grid-template-columns:48px 1fr}.es-ent>div:last-child{grid-column:1/-1}}
.av-usuario{color:#bdbdbd}.av-usuario button{background:none;border:0;color:#bdbdbd;text-decoration:underline;padding:0;font-size:12px}`;
  document.head.appendChild(css);
  let caja=null;
  function pantalla(html){
    if(!caja){caja=document.createElement('div');caja.id='acceso';(document.body||document.documentElement).appendChild(caja)}
    caja.hidden=false;caja.innerHTML='<div class="ac-caja"><span class="ac-mbp">Made by Pace</span><h1>AHÍ VAMOS</h1><span class="ac-raya"></span>'+html+'<p class="ac-pie">Ahí Vamos · Made by Pace</p></div>';
    return id=>caja.querySelector('#'+id);
  }
  function ocultar(){if(caja)caja.hidden=true}
  const $=id=>document.getElementById(id);

  let nombrePend='',duenaUid=null,duenas=[];
  function login(tab){
    tab=tab||'entrar';
    const q=pantalla('<p>Tu suite de contenido y nuestro estudio, en un solo lugar: calendario, guiones, edición y un equipo que lo hace contigo.</p>'+
      '<div class="ac-tabs"><button id="t-e" class="'+(tab==='entrar'?'on':'')+'">Entrar</button><button id="t-c" class="'+(tab==='crear'?'on':'')+'">Crear cuenta</button></div>'+
      '<form id="ac-f" novalidate>'+(tab==='crear'?'<label for="ac-n">Tu nombre</label><input id="ac-n" autocomplete="name" maxlength="80">':'')+
      '<label for="ac-e">Correo</label><input id="ac-e" type="email" autocomplete="email" inputmode="email">'+
      '<label for="ac-p">Contraseña</label><input id="ac-p" type="password" autocomplete="'+(tab==='crear'?'new-password':'current-password')+'" minlength="6">'+
      '<button class="ac-btn" id="ac-ok" type="submit">'+(tab==='crear'?'Crear mi cuenta':'Entrar')+'</button></form>'+
      (tab==='entrar'?'<button class="ac-link" id="ac-olv">Olvidé mi contraseña</button>':'<p style="font-size:13px;margin-top:10px">Tienes '+DIAS+' días de prueba gratis. Si ya compraste en la web de Made by Pace, usa el mismo correo de tu compra.</p>')+
      '<div class="ac-msg" id="ac-m" role="status"></div>');
    q('t-e').onclick=()=>login('entrar');q('t-c').onclick=()=>login('crear');
    const m=q('ac-m');
    q('ac-f').onsubmit=async ev=>{ev.preventDefault();m.className='ac-msg';
      const e=q('ac-e').value.trim(),p=q('ac-p').value;
      if(tab==='crear'&&!q('ac-n').value.trim()){m.textContent='Escribe tu nombre.';return}
      q('ac-ok').disabled=true;m.textContent=tab==='crear'?'Creando tu cuenta…':'Entrando…';
      try{
        if(tab==='crear'){nombrePend=q('ac-n').value.trim().slice(0,80);const r=await F.createUserWithEmailAndPassword(auth,e,p);try{await F.updateProfile(r.user,{displayName:nombrePend})}catch(x){}try{await F.sendEmailVerification(r.user)}catch(x){}}
        else await F.signInWithEmailAndPassword(auth,e,p);
      }catch(x){m.textContent=msgErr(x);q('ac-ok').disabled=false}};
    if(q('ac-olv'))q('ac-olv').onclick=async()=>{const e=q('ac-e').value.trim();if(!e){m.className='ac-msg';m.textContent='Escribe tu correo arriba y toca otra vez.';return}
      try{await F.sendPasswordResetEmail(auth,e);m.className='ac-msg ok';m.textContent='Listo. Te mandé un correo para cambiar la contraseña (revisa también spam).'}catch(x){m.className='ac-msg';m.textContent=msgErr(x)}};
    setTimeout(()=>{const f=q(tab==='crear'?'ac-n':'ac-e');if(f)f.focus()},30);
  }

  /* confirmar el correo para activar una compra */
  function confirmar(u,c,compra){
    const sigue=activa(c);
    const q=pantalla('<p>Tu compra de Ahí Vamos está lista hasta el '+fecha(ms(compra.hasta))+'. Para activarla, confirma tu correo: te mandamos un enlace a <b>'+esc(u.email)+'</b> (revisa también spam).</p>'+
      '<button class="ac-btn" id="ac-ya">Ya lo confirmé</button><button class="ac-btn sec" id="ac-env">Mandarme el enlace otra vez</button>'+
      (sigue?'<button class="ac-link" id="ac-luego">Lo hago después, seguir con mi prueba</button>':'<button class="ac-link" id="ac-out">Salir</button>')+'<div class="ac-msg" id="ac-m" role="status"></div>');
    const m=q('ac-m');
    q('ac-ya').onclick=async()=>{m.className='ac-msg';m.textContent='Revisando…';
      try{await F.reload(u);if(u.emailVerified){await u.getIdToken(true);location.reload()}else m.textContent='Todavía no aparece confirmado. Abre el enlace del correo y toca otra vez.'}catch(e){m.textContent=msgErr(e)}};
    q('ac-env').onclick=async()=>{try{await F.sendEmailVerification(u);m.className='ac-msg ok';m.textContent='Listo, te lo mandamos otra vez.'}catch(e){m.className='ac-msg';m.textContent=msgErr(e)}};
    return new Promise(fin=>{if(q('ac-luego'))q('ac-luego').onclick=()=>fin();if(q('ac-out'))q('ac-out').onclick=salir});
  }
  function vencida(c){
    const d=(t,v)=>v?'<div class="ac-dato"><b>'+t+'</b>'+esc(v)+'</div>':'';
    const link=P.contacto&&/^https?:\/\//.test(P.contacto)?'<a class="ac-btn" style="display:block;text-align:center;text-decoration:none" href="'+esc(P.contacto)+'" target="_blank" rel="noopener">Mandar comprobante</a>':d('Manda tu comprobante a',P.contacto);
    const q=pantalla('<p>'+(c&&c.bloqueada?'Tu acceso está en pausa.':'Tu '+(ms(c&&c.activaHasta)?'plan':'prueba gratis')+' terminó el '+fecha(vence(c))+'.')+' Todo lo que guardaste sigue aquí: en cuanto se confirme tu pago, vuelves a entrar como siempre.</p>'+
      '<p style="font-size:14px">¿Compraste en la web de Made by Pace? Entra con el mismo correo de tu compra.</p>'+
      d('Precio',P.precio)+d('Yappy',P.yappy)+d('Transferencia',P.transferencia)+link+
      '<button class="ac-btn sec" id="ac-re">Ya pagué, revisar otra vez</button><button class="ac-link" id="ac-out">Salir</button>');
    q('ac-re').onclick=()=>location.reload();q('ac-out').onclick=salir;
  }
  async function salir(){try{await F.signOut(auth)}catch(e){}location.reload()}

  /* ---------- datos en la nube (misma forma que la base de Claude) ---------- */
  let uid=null;
  const mapa=p=>p==='bandeja'||p.startsWith('bandeja/')?'data/users/'+uid+'/lists/'+p:p;
  const dec=d=>d&&typeof d.j==='string'?(()=>{try{return JSON.parse(d.j)}catch(e){return {}}})():d;
  const enc=o=>({j:JSON.stringify(o),t:F.serverTimestamp()});
  function docA(path){const d=F.doc(fs,mapa(path));return{id:d.id,
    set:o=>F.setDoc(d,enc(o)),delete:()=>F.deleteDoc(d),
    get:async()=>{const s=await F.getDoc(d);const v=s.exists()?dec(s.data()):undefined;return{id:s.id,exists:s.exists(),data:()=>v}}}}
  const snapDe=qs=>({docs:qs.docs.map(d=>{const v=dec(d.data());return{id:d.id,exists:true,data:()=>v}}),metadata:{fromCache:qs.metadata.fromCache}});
  function colA(path){const c=F.collection(fs,mapa(path));return{
    doc:id=>docA(mapa(path)+'/'+id),
    get:async()=>snapDe(await F.getDocs(c)),
    onSnapshot:(cb,err)=>{let ult=null;return F.onSnapshot(c,{includeMetadataChanges:true},qs=>{
      // Aviso también cuando la respuesta del servidor llega igual a la copia guardada (si no, la suite se queda en "Cargando…").
      const soloMeta=ult!==null&&!qs.docChanges().length;const antes=ult;ult=qs.metadata.fromCache;
      if(soloMeta&&!(antes===true&&ult===false))return;cb(snapDe(qs))},err)}}}
  const dbA={collection:colA,doc:docA};

  let assetsP=null;
  function assetsNube(){
    if(assetsP)return assetsP;
    assetsP=(async()=>{window.AV_URLS=window.AV_URLS||{};
      const raiz='u/'+uid+'/';
      try{const l=await F.listAll(F.ref(st,raiz));await Promise.all(l.items.map(async it=>{try{window.AV_URLS[it.name]=await F.getDownloadURL(it)}catch(e){}}))}catch(e){}
      return Object.freeze({
        upload:async b=>{const id='n'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),r=F.ref(st,raiz+id);
          try{await F.uploadBytes(r,b,{contentType:b.type||'application/octet-stream'})}catch(e){throw new Error('No se pudo subir el archivo. Revisa tu conexión.')}
          const url=await F.getDownloadURL(r);window.AV_URLS[id]=url;return{id,url,sizeBytes:b.size,contentType:b.type}},
        delete:async id=>{try{await F.deleteObject(F.ref(st,raiz+id))}catch(e){}delete window.AV_URLS[id]},
        list:async()=>({assets:Object.keys(window.AV_URLS).map(id=>({id})),usage:{}})});
    })();
    return assetsP;
  }
  /* ---------- sugerencias (servicio propio en Firebase) ---------- */
  let sampleObj=null;
  async function imgB64(b){
    try{const bm=await createImageBitmap(b);const k=Math.min(1,1568/Math.max(bm.width,bm.height));
      const c=document.createElement('canvas');c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);c.getContext('2d').drawImage(bm,0,0,c.width,c.height);
      const u=c.toDataURL('image/jpeg',0.85);return{tipo:'image/jpeg',data:u.slice(u.indexOf(',')+1)}}catch(e){return null}
  }
  function sacarJSON(t){t=String(t||'').replace(/```(?:json)?/gi,'').trim();
    try{return JSON.parse(t)}catch(e){}
    const i=t.search(/[\[{]/),j=Math.max(t.lastIndexOf('}'),t.lastIndexOf(']'));
    if(i>=0&&j>i){try{return JSON.parse(t.slice(i,j+1))}catch(e){}}
    throw new Error('respuesta');
  }
  function sugerencias(){
    if(!C.sugerencias)return null;
    if(sampleObj)return sampleObj;
    const pedir=async(prompt,o)=>{o=o||{};const u=auth.currentUser;if(!u)throw new Error('sin_sesion');
      const images=[];for(const b of (o.images||[]).slice(0,8)){const x=await imgB64(b);if(x)images.push(x)}
      const r=await fetch(C.sugerencias,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+await u.getIdToken()},body:JSON.stringify({prompt:String(prompt),images})});
      let j={};try{j=await r.json()}catch(e){}
      if(!r.ok){const e=new Error(j.error||'servicio');e.code=j.error;throw e}
      return j.text||''};
    sampleObj=Object.freeze({
      limits:async()=>({images:true}),
      text:pedir,
      json:async(prompt,o)=>sacarJSON(await pedir(prompt,o))
    });
    return sampleObj;
  }
  const base=window.claude&&window.claude.use;
  window.claude={use:async n=>{await window.AV_LISTO;
    if(n==='db')return dbA;
    if(n==='user')return{id:async()=>uid};
    if(n==='assets'&&st)return assetsNube();
    if(n==='sample'){const x=sugerencias();if(x)return x}
    return base?base(n):null}};

  /* ---------- subir lo que había en este aparato ---------- */
  const LS='nanditax-suite-v1',LSC='nanditax-suite-clientes-v1';
  async function migrar(){
    const marca='av-migrado-'+uid;
    if(localStorage.getItem(marca))return;
    let p=[],c=[];try{p=JSON.parse(localStorage.getItem(LS))||[]}catch(e){}try{c=JSON.parse(localStorage.getItem(LSC))||[]}catch(e){}
    if(!p.length&&!c.length){localStorage.setItem(marca,'1');return}
    let ya=0;try{ya=(await F.getDocs(F.collection(fs,'data/users/'+uid))).size}catch(e){}
    if(ya){localStorage.setItem(marca,'1');return}
    await new Promise(fin=>{
      const q=pantalla('<p>En este aparato tienes '+p.length+(p.length===1?' post':' posts')+' y '+c.length+(c.length===1?' cuenta':' cuentas')+' guardados de antes. ¿Los subo a tu cuenta para verlos en cualquier aparato?</p>'+
        '<button class="ac-btn" id="ac-si">Sí, subirlos</button><button class="ac-btn sec" id="ac-no">No, empezar de cero</button><div class="ac-msg" id="ac-m"></div>');
      q('ac-no').onclick=()=>{localStorage.setItem(marca,'1');fin()};
      q('ac-si').onclick=async()=>{q('ac-si').disabled=true;q('ac-m').className='ac-msg ok';q('ac-m').textContent='Subiendo…';
        try{const todos=p.map(o=>['data/users/'+uid,o]).concat(c.map(o=>['data/users/'+uid+'/lists/clientes',o])).filter(x=>x[1]&&x[1].id);
          for(let i=0;i<todos.length;i+=400){const b=F.writeBatch(fs);todos.slice(i,i+400).forEach(([col,o])=>b.set(F.doc(fs,col+'/'+String(o.id)),enc(o)));await b.commit()}
          localStorage.setItem(marca,'1');fin()}
        catch(e){q('ac-si').disabled=false;q('ac-m').className='ac-msg';q('ac-m').textContent='No se pudo subir: '+msgErr(e)}};
    });
  }

  /* ---------- personalizar la suite para quien entró ---------- */
  function personalizar(u,c,admin,compra){
    const nombre=(c&&c.nombre)||u.displayName||(u.email||'').split('@')[0]||'Mi marca';
    window.AV_HANDLE=admin?'@nanditax':nombre;
    window.AV_INICIAL=(nombre[0]||'M').toUpperCase();
    if(!admin){
      window.AV_DEF_MI=[{id:'p1',nombre:'Educar',desc:'Tips, pasos y respuestas a lo que más te preguntan',frec:2},
        {id:'p2',nombre:'Inspirar',desc:'Tu historia, tu proceso y lo que te mueve',frec:2},
        {id:'p3',nombre:'Detrás de cámaras',desc:'Tu día a día y cómo trabajas',frec:1},
        {id:'p4',nombre:'Vender',desc:'Tus productos o servicios, ofertas y testimonios',frec:1}];
      window.AV_PERFIL_TXT='Creador(a) de contenido. Toma su perfil, público y tono de la ficha "Mi marca".';
    }
    const poner=()=>{
      const s=document.querySelector('.marca span');if(s)s.textContent='Suite de contenido · '+nombre;
      const e=document.querySelector('.estado-sync');if(!e||e.querySelector('.av-usuario'))return;
      if(!admin)[...e.querySelectorAll('a')].forEach(a=>{if(/claude\.ai/.test(a.href)){const prev=a.previousSibling;if(prev&&prev.nodeType===3)prev.remove();a.remove()}});
      const w=document.createElement('span');w.className='av-usuario';
      w.innerHTML=' · '+esc(u.email||nombre)+(admin?' · <button id="av-adm">Clientas</button>':'')+' · <button id="av-salir">Salir</button>';
      e.appendChild(w);$('av-salir').onclick=salir;if(admin)$('av-adm').onclick=panel;
      if(!admin&&!compra){const d=Math.ceil((vence(c)-Date.now())/864e5);if(!ms(c.activaHasta)&&d<=DIAS){const t=document.createElement('span');t.className='av-usuario';t.textContent=' · Prueba: '+d+(d===1?' día':' días');e.appendChild(t)}}
    };
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',poner);else poner();
  }

  /* ---------- pestaña Estudio: el estudio de Made by Pace dentro de Ahí Vamos ---------- */
  const BRIEF=C.brief||'';  // enlace del brief del Pace Hub (config.js → brief)
  const SERV=[['Sprint','Editamos tus videos','Mandas tus clips y te devolvemos el reel listo, con subtítulos y ritmo.','Pedir edición','edicion'],
    ['Intervalos','Diseñamos tus piezas','Carruseles, portadas y stories con la identidad de tu marca.','Pedir diseño','diseno'],
    ['Recovery','Armamos tu estrategia','Pilares, calendario del mes y guiones listos para grabar.','Pedir estrategia','estrategia']];
  const RAYA='<svg class="es-raya" viewBox="0 0 120 10" aria-hidden="true"><path d="M2 6 L12 2 L22 8 L32 2 L42 8 L52 2 L62 8 L72 2 L82 8 L92 2 L102 8 L112 2 L118 6" fill="none" stroke="#C5AAF7" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const FMT={Reel:'Reel',Carrusel:'Carrusel',Story:'Reel'};  // solo estas piezas van al Calendario (el plan del mes no)
  const urlOk=u=>/^https:\/\//.test(String(u||''));
  let yo={c:null,compra:null,admin:false};
  /* Dos formas de usar Ahí Vamos: 'app' (la persona hace su contenido) o 'estudio' (Pace se lo hace con la misma app).
     Manda lo que puso la dueña en Clientas; si no, lo que mandó el Hub con la compra; si nada, 'app'. */
  const MODOS={app:'Solo la app',estudio:'Con el estudio'};
  // Del Hub, 'estudio' solo vale mientras estudioHasta no haya pasado (si falta, no vale). Lo que elige la dueña en Clientas manda siempre.
  const estudioHub=x=>!!x&&x.modalidad==='estudio'&&(ms(x.estudioHasta)||0)>Date.now();
  const modoDe=(c,compra)=>(c&&MODOS[c.modalidad]&&c.modalidad)||(estudioHub(compra)?'estudio':'app');
  function abrirBrief(serv){
    if(BRIEF){// Enlace del Hub: …/exec?p=brief&servicio=…&correo=… (respeta los parámetros que ya traiga)
      let u=BRIEF;try{const x=new URL(BRIEF);if(!x.searchParams.has('p'))x.searchParams.set('p','brief');if(serv)x.searchParams.set('servicio',serv);
        const em=auth.currentUser&&auth.currentUser.email;if(em)x.searchParams.set('correo',em);u=x.toString()}catch(e){}
      window.open(u,'_blank','noopener');return}
    const m=$('es-msg');if(m)m.textContent=P.contacto?'Escríbenos: '+P.contacto:'Muy pronto podrás pedirlo desde aquí.';
  }
  const colEnt=u=>F.collection(fs,'entregas/'+u+'/items');
  const entregasDe=async u=>(await F.getDocs(colEnt(u))).docs.map(d=>Object.assign({id:d.id},d.data())).sort((a,b)=>(ms(b.entregado)||0)-(ms(a.entregado)||0));
  // Las entregas con fecha aparecen solas en el Calendario de la clienta (una sola vez).
  async function alCalendario(es){
    for(const e of es){if(e.enCalendario||!FMT[e.tipo]||!/^\d{4}-\d{2}-\d{2}$/.test(e.fecha||''))continue;
      const id='est-'+e.id,post={id,titulo:String(e.titulo||'Entrega del estudio').slice(0,120),cliente:'',red:'Instagram',formato:FMT[e.tipo],pilar:'',objetivo:'',
        estado:'Grabado',fecha:e.fecha,notas:('Entrega del estudio de Made by Pace.'+(e.nota?' '+e.nota:'')+(e.link?' '+e.link:'')).slice(0,3000),orden:Date.now(),guion:{},estudio:true};
      try{await F.setDoc(F.doc(fs,'data/users/'+uid+'/'+id),enc(post));await F.updateDoc(F.doc(fs,'entregas/'+uid+'/items/'+e.id),{enCalendario:true})}catch(x){}}
  }
  function planTxt(){
    const {c,compra,admin}=yo;
    if(admin)return ['Dueña','Acceso siempre. Las entregas a tus clientas se hacen desde Clientas → Entregar.'];
    if(compra)return ['Ahí Vamos','Activo hasta el '+fecha(ms(compra.hasta))];
    if(ms(c&&c.activaHasta)>Date.now())return ['Ahí Vamos','Activo hasta el '+fecha(ms(c.activaHasta))];
    return ['Prueba gratis','Hasta el '+fecha(vence(c))];
  }
  async function pintarEstudio(){
    const sec=$('v-estudio');if(!sec)return;const [pv,pd]=planTxt();
    sec.innerHTML='<div class="es-intro"><div class="es-hero"><h2>TU SUITE Y TU EQUIPO,<br>EN UN SOLO LUGAR</h2><p>Planifica, escribe y edita aquí. Cuando quieras que lo hagamos contigo, pídenoslo desde esta pestaña y te lo entregamos aquí.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="es-lima" id="es-pedir">Pedirle algo al estudio</button>'+
      (urlOk(yo.c&&yo.c.carpeta)?'<a class="es-lima" style="background:#fff;text-decoration:none;display:inline-block" href="'+esc(yo.c.carpeta)+'" target="_blank" rel="noopener">Mandar mi material</a>':'')+'</div><p id="es-msg" style="margin:10px 0 0;font-size:14px"></p></div>'+
      '<div class="es-plan"><b class="k">Tu plan</b><div class="v">'+esc(pv)+'</div><small style="color:var(--muted)">'+esc(pd)+'</small>'+(urlOk(yo.c&&yo.c.carpeta)?'<small style="display:block;color:var(--muted);margin-top:6px">Tus fotos y videos para el estudio van en tu carpeta de Google Drive.</small>':'')+'<ul><li>Suite completa: calendario, guiones, tendencias, métricas, editor de reels y de fotos</li><li>El estudio de Made by Pace, cuando lo necesites</li></ul></div></div>'+
      '<h3 class="es-h">LO QUE HACEMOS CONTIGO</h3>'+RAYA+'<div class="es-serv">'+SERV.map((x,i)=>'<div class="es-s"><span class="tag">'+x[0]+'</span><h3>'+x[1]+'</h3><p>'+x[2]+'</p><button data-s="'+i+'">'+x[3]+'</button></div>').join('')+'</div>'+
      '<h3 class="es-h">TUS ENTREGAS</h3>'+RAYA+'<div id="es-ent"><p class="es-vacio">Cargando…</p></div>';
    $('es-pedir').onclick=()=>abrirBrief('');sec.querySelectorAll('.es-s button').forEach(b=>b.onclick=()=>abrirBrief(SERV[b.dataset.s][4]));
    let es=[];try{es=await entregasDe(uid)}catch(e){$('es-ent').innerHTML='<p class="es-vacio">No se pudieron leer tus entregas. '+esc(msgErr(e))+'</p>';return}
    alCalendario(es);
    const box=$('es-ent');if(!box)return;
    if(!es.length){box.innerHTML='<p class="es-vacio">Todavía no tienes entregas. Cuando el estudio te entregue algo, aparece aquí para que lo revises y apruebes.</p>';return}
    box.innerHTML='';
    es.forEach(e=>{const f=document.createElement('div');f.className='es-ent';
      const est=e.estado==='aprobado'?'<span class="es-est ok">Aprobado</span>':e.estado==='cambio'?'<span class="es-est cam">Pediste un cambio</span>':'<span class="es-est">Para revisar</span>';
      f.innerHTML='<div class="es-mini">'+esc(e.tipo||'')+'</div><div><b>'+esc(e.titulo||'Entrega')+'</b><br><small>Entregado el '+(ms(e.entregado)?fecha(ms(e.entregado)):'hoy')+(e.fecha&&/^\d{4}-\d{2}-\d{2}$/.test(e.fecha)?' · en tu Calendario el '+fecha(new Date(e.fecha+'T12:00:00').getTime()):'')+'</small>'+
        (e.nota?'<br><small>'+esc(e.nota)+'</small>':'')+(e.link&&/^https?:\/\//.test(e.link)?'<br><a href="'+esc(e.link)+'" target="_blank" rel="noopener">Ver la entrega</a>':'')+
        (e.estado==='cambio'&&e.comentario?'<br><small>Tu pedido: '+esc(e.comentario)+'</small>':'')+'</div>'+
        '<div style="display:grid;gap:8px;justify-items:end">'+est+(e.estado==='aprobado'?'':'<div class="es-acc"><button data-a="c">Pedir un cambio</button><button class="p" data-a="ok">Aprobar</button></div>')+'</div>';
      const guardar=async(d,m)=>{try{await F.updateDoc(F.doc(fs,'entregas/'+uid+'/items/'+e.id),Object.assign(d,{respondida:F.serverTimestamp()}));pintarEstudio()}catch(x){if(m)m.textContent='No se guardó: '+msgErr(x)}};
      const ok=f.querySelector('[data-a=ok]');if(ok)ok.onclick=()=>guardar({estado:'aprobado'});
      const cb=f.querySelector('[data-a=c]');if(cb)cb.onclick=()=>{if(f.querySelector('.es-cambio'))return;const w=document.createElement('div');w.className='es-cambio';
        w.innerHTML='<textarea maxlength="1000" placeholder="¿Qué te gustaría cambiar?" aria-label="Qué cambiar">'+esc(e.comentario||'')+'</textarea><div class="es-acc"><button class="p">Enviar al estudio</button></div><small></small>';
        f.appendChild(w);const t=w.querySelector('textarea');t.focus();
        w.querySelector('button').onclick=()=>{const v=t.value.trim();if(!v){w.querySelector('small').textContent='Escribe qué te gustaría cambiar.';return}guardar({estado:'cambio',comentario:v.slice(0,1000)},w.querySelector('small'))}};
      box.appendChild(f)});
  }
  function activarEstudio(c,compra,admin){
    yo={c,compra,admin};
    if(!admin&&modoDe(c,compra)!=='estudio')return;  // quien compró solo la app no ve la pestaña Estudio
    window.AV_ESTUDIO={pintar:pintarEstudio};
    const mostrar=()=>{const t=$('tab-estudio');if(t)t.hidden=false};
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mostrar);else mostrar();
    if(!admin)entregasDe(uid).then(alCalendario).catch(()=>{});
  }

  /* ---------- panel de clientas (solo la dueña) ---------- */
  async function panel(){
    let w=$('av-admin');if(!w){w=document.createElement('div');w.id='av-admin';document.body.appendChild(w);w.onclick=e=>{if(e.target===w)w.hidden=true}}
    w.hidden=false;w.innerHTML='<div class="ad-caja"><div class="ad-top"><h2>CLIENTAS</h2><button id="ad-x">Cerrar</button></div><p id="ad-r"><small>Cargando…</small></p><div id="ad-l"></div></div>';
    $('ad-x').onclick=()=>{w.hidden=true};
    let lista=[];
    try{lista=(await F.getDocs(F.collection(fs,'cuentas'))).docs.map(d=>Object.assign({uid:d.id},d.data()))}catch(e){$('ad-r').innerHTML='<small>No se pudo leer: '+esc(msgErr(e))+'</small>';return}
    lista.sort((a,b)=>(ms(b.creada)||0)-(ms(a.creada)||0));
    // Compras aprobadas en el Pace Hub (por correo). Las que aún no tienen cuenta salen al final.
    let compras={};try{(await F.getDocs(F.collection(fs,'accesos'))).docs.forEach(d=>{compras[d.id]=d.data()})}catch(e){}
    const compraDe=c=>{const x=compras[String(c.email||'').trim().toLowerCase()];return vigente(x)?x:null};
    const sinCuenta=Object.keys(compras).filter(k=>!lista.some(c=>String(c.email||'').trim().toLowerCase()===k));
    const act=lista.filter(c=>activa(c,compraDe(c))).length,pag=lista.filter(c=>activa(c,compraDe(c))&&(ms(c.activaHasta)>Date.now()||compraDe(c))).length;
    $('ad-r').innerHTML='<small>'+lista.length+' cuentas · '+act+' con acceso · '+pag+' con plan pagado'+(sinCuenta.length?' · '+sinCuenta.length+' compra'+(sinCuenta.length===1?'':'s')+' sin cuenta todavía':'')+'. Las compras aprobadas en el Pace Hub se activan solas con el correo de la clienta. Al registrar un pago aquí, el plan se extiende desde hoy o desde su vencimiento si aún no vence.</small>';
    const l=$('ad-l');l.innerHTML='';
    lista.forEach(c=>{
      const compra=compraDe(c),on=activa(c,compra),pagado=ms(c.activaHasta)>Date.now()||!!compra,f=document.createElement('div');f.className='ad-fila';
      const pagos=(c.pagos||[]).slice(-3).reverse().map(x=>fecha(x.fecha)+': '+esc(x.medio)+(x.monto?' '+esc(x.monto):'')+(x.ref?' · ref '+esc(x.ref):'')+' (+'+x.meses+(x.meses===1?' mes)':' meses)')).join('<br>');
      f.innerHTML='<div class="ad-top"><div><b>'+esc(c.nombre||'(sin nombre)')+'</b><br><small>'+esc(c.email)+' · desde '+(ms(c.creada)?fecha(ms(c.creada)):'hoy')+'</small></div>'+
        '<span class="ad-est '+(on?'ok':'no')+'">'+(duenas.includes(c.uid)?'Dueña · acceso siempre':c.bloqueada?'En pausa':on?(pagado?'Plan hasta ':'Prueba hasta ')+fecha(vence(c,compra)):'Vencida el '+fecha(vence(c,compra)))+'</span></div>'+
        '<div class="ad-acc"><select data-k="medio" aria-label="Medio de pago"><option>Yappy</option><option>Transferencia</option><option>Efectivo</option><option>Otro</option></select>'+
        '<input data-k="monto" placeholder="Monto" size="7" aria-label="Monto"><input data-k="ref" placeholder="Referencia" size="12" aria-label="Referencia">'+
        '<select data-k="meses" aria-label="Meses"><option value="1">1 mes</option><option value="3">3 meses</option><option value="6">6 meses</option><option value="12">12 meses</option></select>'+
        '<button data-a="entregar">Entregar</button><button class="rojo" data-a="pago">Registrar pago</button><button data-a="pausa">'+(c.bloqueada?'Quitar pausa':'Pausar')+'</button>'+(c.uid!==duenaUid?'<button data-a="duena">'+(duenas.includes(c.uid)?'Quitar como dueña':'Hacer dueña')+'</button>':'')+'</div>'+
        (compra?'<small>Compra en Made by Pace'+(compra.compra?' n.º '+esc(compra.compra):'')+': acceso hasta el '+fecha(ms(compra.hasta))+(ms(compra.estudioHasta)?' · estudio hasta el '+fecha(ms(compra.estudioHasta)):'')+' (se activa cuando confirma su correo).</small>':'')+
        '<div class="ad-acc"><label><small>Forma de uso</small> <select data-k="modo" aria-label="Forma de uso"><option value="">Según la compra ('+MODOS[modoDe(null,compras[String(c.email||'').trim().toLowerCase()])]+')</option><option value="app"'+(c.modalidad==='app'?' selected':'')+'>Solo la app</option><option value="estudio"'+(c.modalidad==='estudio'?' selected':'')+'>Con el estudio</option></select></label><small data-k="modo-ef">Ahora: '+MODOS[modoDe(c,compras[String(c.email||'').trim().toLowerCase()])]+'</small></div>'+
        '<div class="ad-acc"><input data-k="carpeta" type="url" placeholder="Carpeta de Google Drive de la clienta (https://…)" value="'+esc(c.carpeta||'')+'" style="flex:1;min-width:220px" aria-label="Carpeta de Drive"><button data-a="carpeta">Guardar carpeta</button></div>'+
        (pagos?'<small>'+pagos+'</small>':'')+'<small data-k="msg"></small>';
      const v=k=>f.querySelector('[data-k='+k+']');
      f.querySelector('[data-a=pago]').onclick=async()=>{
        const meses=Number(v('meses').value),desde=Math.max(Date.now(),ms(c.activaHasta)||0),hasta=new Date(desde);hasta.setMonth(hasta.getMonth()+meses);
        const pago={fecha:Date.now(),medio:v('medio').value,monto:v('monto').value.trim().slice(0,20),ref:v('ref').value.trim().slice(0,40),meses};
        try{await F.updateDoc(F.doc(fs,'cuentas/'+c.uid),{activaHasta:F.Timestamp.fromDate(hasta),plan:'pagado',bloqueada:false,pagos:(c.pagos||[]).concat([pago]).slice(-50)});panel()}
        catch(e){v('msg').textContent='No se guardó: '+msgErr(e)}};
      f.querySelector('[data-a=pausa]').onclick=async()=>{try{await F.updateDoc(F.doc(fs,'cuentas/'+c.uid),{bloqueada:!c.bloqueada});panel()}catch(e){v('msg').textContent='No se guardó: '+msgErr(e)}};
      v('modo').onchange=async()=>{const m=v('modo').value;try{await F.updateDoc(F.doc(fs,'cuentas/'+c.uid),{modalidad:m});c.modalidad=m;
          v('modo-ef').textContent='Ahora: '+MODOS[modoDe(c,compras[String(c.email||'').trim().toLowerCase()])]+'. Se aplica la próxima vez que abra la página.'}catch(e){v('msg').textContent='No se guardó: '+msgErr(e)}};
      f.querySelector('[data-a=carpeta]').onclick=async()=>{const u=v('carpeta').value.trim();if(u&&!urlOk(u)){v('msg').textContent='El enlace debe empezar con https://';return}
        try{await F.updateDoc(F.doc(fs,'cuentas/'+c.uid),{carpeta:u.slice(0,500)});c.carpeta=u;v('msg').textContent=u?'Carpeta guardada. La clienta ve el botón "Mandar mi material" en su pestaña Estudio.':'Carpeta quitada.'}
        catch(e){v('msg').textContent='No se guardó: '+msgErr(e)}};
      f.querySelector('[data-a=entregar]').onclick=()=>{let w=f.querySelector('.ad-ent');if(w){w.remove();return}
        w=document.createElement('div');w.className='ad-ent';
        w.innerHTML='<b>Entregar a '+esc(c.nombre||c.email)+'</b><input data-e="titulo" maxlength="120" placeholder="Título (ej. Reel: 3 errores al pedir café)">'+
          '<div class="ad-acc"><select data-e="tipo" aria-label="Tipo"><option>Reel</option><option>Carrusel</option><option>Story</option><option>Plan del mes</option><option>Estrategia</option><option>Otro</option></select>'+
          '<label><small>Fecha en su Calendario</small> <input type="date" data-e="fecha" style="width:auto"></label></div>'+
          '<input data-e="link" type="url" placeholder="Enlace a la entrega (Drive, Canva…)"><textarea data-e="nota" maxlength="1000" rows="2" placeholder="Nota para la clienta (opcional)"></textarea>'+
          '<div class="ad-acc"><button class="rojo" data-e="ok">Entregar</button><small data-e="m"></small></div><div data-e="l"><small>Cargando sus entregas…</small></div>';
        f.appendChild(w);const g=k=>w.querySelector('[data-e='+k+']');
        const verLista=async()=>{try{const es=await entregasDe(c.uid);g('l').innerHTML=es.length?es.slice(0,8).map(e=>'<small>'+esc(e.titulo)+' · '+(e.estado==='aprobado'?'Aprobado':e.estado==='cambio'?'Pidió un cambio: '+esc(e.comentario||''):'Para revisar')+'</small>').join('<br>'):'<small>Sin entregas todavía.</small>'}catch(x){g('l').innerHTML='<small>'+esc(msgErr(x))+'</small>'}};
        verLista();
        g('ok').onclick=async()=>{const t=g('titulo').value.trim();if(!t){g('m').textContent='Ponle un título.';return}
          const id='e'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
          try{await F.setDoc(F.doc(fs,'entregas/'+c.uid+'/items/'+id),{titulo:t.slice(0,120),tipo:g('tipo').value,fecha:g('fecha').value||'',link:g('link').value.trim().slice(0,500),nota:g('nota').value.trim().slice(0,1000),estado:'revisar',entregado:F.serverTimestamp()});
            g('m').textContent='Entregado. Lo ve en su pestaña Estudio.';['titulo','link','nota','fecha'].forEach(k=>g(k).value='');verLista()}
          catch(x){g('m').textContent='No se guardó: '+msgErr(x)}};
      };
      const bd=f.querySelector('[data-a=duena]');if(bd)bd.onclick=async()=>{if(bd.dataset.s!=='1'){bd.dataset.s='1';bd.textContent='¿Segura? Toca otra vez';return}
        const otras=duenas.filter(x=>x!==duenaUid&&x!==c.uid).concat(duenas.includes(c.uid)?[]:[c.uid]);
        try{await F.updateDoc(F.doc(fs,'config/admin'),{uids:otras});duenas=[duenaUid].concat(otras);panel()}catch(e){v('msg').textContent='No se guardó: '+msgErr(e)}};
      l.appendChild(f);
    });
    sinCuenta.forEach(k=>{const x=compras[k],f=document.createElement('div');f.className='ad-fila';
      f.innerHTML='<div class="ad-top"><div><b>'+esc(x.nombre||k)+'</b><br><small>'+esc(k)+' · compró en Made by Pace'+(x.compra?' (n.º '+esc(x.compra)+')':'')+' · '+MODOS[modoDe(null,x)]+'</small></div>'+
        '<span class="ad-est '+(vigente(x)?'ok':'no')+'">'+(vigente(x)?'Pagó · aún no crea su cuenta':'Compra vencida el '+fecha(ms(x.hasta)||0))+'</span></div>'+
        '<small>Cuando cree su cuenta con este correo y lo confirme, entra sola hasta el '+fecha(ms(x.hasta)||0)+'.</small>';
      l.appendChild(f)});
  }

  /* ---------- quién es la dueña ---------- */
  async function esDuena(u){
    const r=F.doc(fs,'config/admin');
    try{const s=await F.getDoc(r);if(s.exists()){const d=s.data();duenaUid=d.uid;duenas=[d.uid].concat(Array.isArray(d.uids)?d.uids:[]);return duenas.includes(u.uid)}}catch(e){return false}
    return await new Promise(fin=>{
      const q=pantalla('<p>Esta suite todavía no tiene dueña. Si eres tú, toca el botón: tu cuenta queda como administradora para ver y activar a tus clientas. Solo se puede hacer una vez.</p>'+
        '<button class="ac-btn" id="ac-si">Sí, soy la dueña</button><button class="ac-btn sec" id="ac-no">No, solo quiero usarla</button><div class="ac-msg" id="ac-m"></div>');
      q('ac-no').onclick=()=>fin(false);
      q('ac-si').onclick=async()=>{try{await F.setDoc(r,{uid:u.uid});duenaUid=u.uid;duenas=[u.uid];fin(true)}catch(e){q('ac-m').textContent=msgErr(e)}};
    });
  }

  /* ---------- arranque ---------- */
  let arrancado=false;
  pantalla('<p>Cargando…</p>');
  F.onAuthStateChanged(auth,async u=>{
    if(arrancado){if(!u||u.uid!==uid)location.reload();return}
    if(!u){login();return}
    pantalla('<p>Abriendo tu cuenta…</p>');
    try{
      const ref=F.doc(fs,'cuentas/'+u.uid);let s=await F.getDoc(ref);
      if(!s.exists()){await F.setDoc(ref,{email:u.email||'',nombre:(nombrePend||u.displayName||'').slice(0,80),creada:F.serverTimestamp(),plan:'prueba'});s=await F.getDoc(ref)}
      const c=s.data(),admin=await esDuena(u);
      let compra=admin?null:await leerCompra(u);const compraTodo=compra;if(!vigente(compra))compra=null;
      if(compra&&!c.bloqueada&&!u.emailVerified){await confirmar(u,c,compra);compra=null}
      if(!admin&&!activa(c,compra)){vencida(c);return}
      uid=u.uid;arrancado=true;
      await migrar();
      personalizar(u,c,admin,compra);activarEstudio(c,compra||compraTodo,admin);ocultar();listoOk();
    }catch(e){
      const q=pantalla('<p>No pude abrir tu cuenta.</p><div class="ac-msg">'+esc(msgErr(e))+'</div><button class="ac-btn" id="ac-re">Probar otra vez</button><button class="ac-link" id="ac-out">Salir</button>');
      q('ac-re').onclick=()=>location.reload();q('ac-out').onclick=salir;
    }
  });
})();
