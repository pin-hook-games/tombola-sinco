// Collega i telefoni dello stesso tavolo senza account: messaggi cifrati con il codice del tavolo
// su due server MQTT pubblici. L'ultimo stato resta sul server, quindi chi entra dopo lo riceve subito.
(()=>{
const BROKERS=window.TS_BROKERS||['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'];
const ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789',get=k=>{try{return localStorage.getItem(k)}catch(e){return null}},put=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};
const rand=n=>[...crypto.getRandomValues(new Uint32Array(n))].map(x=>ABC[x%ABC.length]).join('');
const norm=c=>String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8);
let uid=get('ts-id');if(!uid){uid=rand(12);put('ts-id',uid)}
const q=norm(new URLSearchParams(location.search).get('t'));
const T=window.Tavolo={uid,code:q||get('ts-tavolo')||'',nuovo:()=>rand(6),norm,link:()=>location.origin+location.pathname+'?t='+T.code,
 entra(code,mio){put('ts-tavolo',code);if(mio)put('ts-mio-'+code,'1');location.replace(location.pathname+'?t='+code+'#'+(mio?'quote':'cartelle'));if(q===code)location.reload()},
 esci(){put('ts-tavolo',null);location.replace(location.pathname)},get,put};
if(T.code){put('ts-tavolo',T.code);if(!q)history.replaceState(null,'','?t='+T.code+location.hash)}
if(!T.code)return;
const enc=new TextEncoder,hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const store={},subs=[],clients=[];let key,base,booted=false,online=false;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function seal(o){const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify(o)))),b=new Uint8Array(12+c.length);b.set(iv);b.set(c,12);return b}
async function unseal(b){return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},key,b.slice(12))))}
const newer=(a,b)=>!b||a.q>b.q||(a.q===b.q&&a.u>b.u);
const tell=p=>{for(const s of subs)if(s.match(p))s.fire()};
const ready=(async()=>{const m=await crypto.subtle.importKey('raw',enc.encode(T.code),'PBKDF2',false,['deriveBits']);
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode('tombola-e-sinco'),iterations:100000,hash:'SHA-256'},m,512);
 key=await crypto.subtle.importKey('raw',bits.slice(0,32),'AES-GCM',false,['encrypt','decrypt']);base='tombola-sinco/'+hex(bits.slice(32,48));
 for(const url of BROKERS){const c=mqtt.connect(url,{clientId:'ts'+rand(14),clean:true,keepalive:10,reconnectPeriod:1000,connectTimeout:8000,queueQoSZero:false});clients.push(c);
  c.on('connect',()=>c.subscribe(base+'/#',{qos:1},e=>{if(e)return;const on=online;online=true;setTimeout(stato,500);
   // dopo un distacco ripropone le proprie ultime versioni, se il server ne ha di più vecchie
   setTimeout(async()=>{booted=true;tell('live/state');tell('players/');for(const p in store)if(store[p].mine)c.publish(base+'/'+p,await seal(pick(store[p])),{qos:1,retain:true})},on?3500:1800)}));
  c.on('message',async(t,b)=>{const p=t.slice(base.length+1);if(!/^(live\/state|players\/[A-Z0-9]{1,20})$/.test(p)||b.length>300000)return;let e;try{e=await unseal(new Uint8Array(b))}catch(x){return}
   if(!e||!Number.isFinite(e.q)||e.p!==p||!newer(e,store[p]))return;store[p]={q:e.q,u:String(e.u),p,d:e.d&&typeof e.d==='object'?e.d:null,mine:false};if(booted||p==='live/state')tell(p)});c.on('error',()=>{});c.on('close',()=>setTimeout(stato,2500))}
})();
let ultimo=null;const stato=()=>{const x=clients.some(c=>c.connected);if(x!==ultimo){ultimo=x;dispatchEvent(new CustomEvent('ts-rete',{detail:x}))}};
const pick=s=>({q:s.q,u:s.u,p:s.p,d:s.d});
async function write(p,d){await ready;const s={q:Math.max((store[p]?.q||0)+1,Math.floor(Date.now()/1000)),u:uid,p,d:d?JSON.parse(JSON.stringify(d)):null,mine:true};store[p]=s;tell(p);const b=await seal(pick(s));
 const live=clients.filter(c=>c.connected);if(!live.length)throw{code:'unavailable'};
 await Promise.any(live.map(c=>new Promise((ok,no)=>{const t=setTimeout(no,8000);c.publish(base+'/'+p,b,{qos:1,retain:true},e=>{clearTimeout(t);e?no(e):ok()})}))).catch(()=>{throw{code:'unavailable'}})}
const snap=(id,s)=>({id,exists:!!(s&&s.d),data:()=>s&&s.d?JSON.parse(JSON.stringify(s.d)):undefined,metadata:{fromCache:false}});
const db={doc:p=>({set:d=>write(p,d),delete:()=>write(p,null),onSnapshot(f){let last;const s={match:x=>x===p,fire(){if(!booted&&!store[p])return;const k=store[p]?store[p].q+store[p].u:'-';if(k===last)return;last=k;f(snap(p.split('/')[1],store[p]))}};subs.push(s);ready.then(()=>s.fire())}}),
 collection:n=>({limit(){return this},onSnapshot(f){const s={match:x=>x.startsWith(n+'/'),fire(){if(booted)f({docs:Object.keys(store).filter(p=>p.startsWith(n+'/')&&store[p].d).sort((a,b)=>(store[a].d.since||0)-(store[b].d.since||0)||(a<b?-1:1)).map(p=>snap(p.slice(n.length+1),store[p]))})}};subs.push(s);ready.then(()=>s.fire())}})};
T.connesso=()=>clients.some(c=>c.connected);
// Con lo schermo bloccato il telefono chiude la rete senza dirlo: al ritorno si ricollega sempre da zero.
const rifai=c=>{try{c.connected||c.reconnecting?c.end(true,()=>c.reconnect()):c.reconnect()}catch(e){}};
let via=0;document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible'){via=Date.now();return}if(!via||Date.now()-via>1500||!T.connesso())clients.forEach(rifai);via=0});
addEventListener('pageshow',e=>{if(e.persisted)clients.forEach(rifai)});addEventListener('online',()=>clients.forEach(rifai));
window.claude={use:async n=>n==='db'?(await ready,db):{isOwner:async()=>get('ts-mio-'+T.code)==='1',canEdit:async()=>true,can:async()=>true,id:async()=>uid}};
})();
