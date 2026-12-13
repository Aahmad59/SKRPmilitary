const HASH="633a5c5c399370d02e2ed053aea8558007b7379655357fcc88eaea079bc354bd";
const $=i=>document.getElementById(i),cfg=window.SK||{},live=!!(cfg.url&&cfg.key);
const E=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const RANKS=[["القيادات","A",5,0,"#fff",4],["الضباط","C",3,0,"#b9c6ff",3],["ضباط الصف","U",50,0,"#7f98ff",2],["الأفراد","U",70,51,"#4a63ff",1]];
const units=r=>Array.from({length:r[2]-r[3]+1},(_,i)=>r[1]+"-"+(r[2]-i));
const TITLES="جندي,جندي أول,عريف,وكيل رقيب,رقيب,رقيب أول,رئيس رقباء,ملازم,ملازم أول,نقيب,رائد,مقدم,عقيد,عميد,لواء".split(",");
let code="",roster=[];
// shared database when config.js is filled, otherwise this device only
const load=()=>{try{return JSON.parse(localStorage.getItem("skm"))||{}}catch(e){return{}}},save=d=>{try{localStorage.setItem("skm",JSON.stringify(d))}catch(e){}};
async function rpc(f,a){const r=await fetch(cfg.url+"/rest/v1/rpc/"+f,{method:"POST",headers:{apikey:cfg.key,Authorization:"Bearer "+cfg.key,"Content-Type":"application/json"},body:JSON.stringify(a||{})});if(!r.ok)throw new Error((await r.json()).message);const t=await r.text();return t?JSON.parse(t):null}
function local(action,p){const d=load();d.apps=d.apps||[];d.log=d.log||[];d.roster=d.roster||[];const now=new Date().toISOString();
if(action==="visit")d.log.unshift({name:p.name,at:now,what:"دخل الموقع"});
if(action==="apply"){d.apps.unshift({...p,id:Date.now(),status:"جديد",at:now});d.log.unshift({name:p.name,at:now,what:"قدّم على العسكرية"})}
if(action==="accept"||action==="add"){if(d.roster.some(x=>x.unit===p.unit))throw new Error("اليونت مشغول");d.roster.push({unit:p.unit,name:p.name,rank:p.rank});d.apps.forEach(a=>{if(a.id===p.id)a.status="مقبول "+p.unit})}
if(action==="reject")d.apps.forEach(a=>{if(a.id===p.id)a.status="مرفوض"});
if(action==="remove")d.roster=d.roster.filter(x=>x.unit!==p.unit);
save(d);return d}
const visit=n=>live?rpc("sk_visit",{p_name:n}):local("visit",{name:n});
const apply=p=>live?rpc("sk_apply",{p_name:p.name,p_psn:p.psn,p_note:p.note}):local("apply",p);
const admin=async(action,data={})=>live?rpc("sk_admin",{p_code:code,p_action:action,p_data:data}):local(action,data);
function drawRoster(){const box=$("roster");box.textContent="";for(const r of RANKS){const all=units(r),h=E("div");h.style.setProperty("--c",r[4]);const top=E("div","rank"),g=E("div","units");top.append(E("span","chev","︽".repeat(r[5]>2?2:1)),E("h2","",r[0]),E("small","",roster.filter(x=>all.includes(x.unit)).length+" / "+all.length));
for(const u of all){const m=roster.find(x=>x.unit===u),d=E("div","u"+(m?" on":"")),b=E("b","",u);b.dir="ltr";d.append(b,E("span","",m?m.name+" · "+m.rank:"شاغر"));g.append(d)}h.append(top,g);box.append(h)}}
async function refresh(){try{roster=(live?await rpc("sk_roster"):load().roster)||[]}catch(e){}drawRoster()}
const go=k=>{document.querySelectorAll("[data-tab]").forEach(x=>{const on=x.dataset.tab===k;x.setAttribute("aria-pressed",on);$(x.dataset.tab).hidden=!on});scrollTo(0,0)};
document.querySelectorAll("[data-tab],[data-go]").forEach(t=>t.onclick=()=>go(t.dataset.tab||t.dataset.go));
const music=$("music"),snd=$("snd");music.volume=1;music.onplay=()=>snd.textContent="إيقاف الموسيقى";music.onpause=()=>snd.textContent="تشغيل الموسيقى";snd.onclick=()=>music.paused?music.play():music.pause();
// welcome
const hello=n=>{$("who").textContent="حياك الله يا "+n;$("welcome").hidden=true};
let me="";try{me=localStorage.getItem("skm-name")||""}catch(e){}
if(me){hello(me);Promise.resolve(visit(me)).catch(()=>{})}else $("welcome").hidden=false;
$("enter").onclick=()=>{const n=$("myname").value.trim();if(!n)return $("myname").focus();try{localStorage.setItem("skm-name",n)}catch(e){}hello(n);music.play().catch(()=>{});Promise.resolve(visit(n)).catch(()=>{})};
$("send").onclick=async()=>{const p={name:$("aname").value.trim(),psn:$("apsn").value.trim(),note:$("anote").value.trim()};if(!p.name||!p.psn)return $("amsg").textContent="اكتب اسم الشخصية وPSN ID";$("send").disabled=true;try{await apply(p);$("amsg").textContent=live?"وصل طلبك، انتظر رد الإدارة":"تجربة: الطلب انحفظ على هذا الجهاز فقط"}catch(e){$("amsg").textContent="ما انرسل الطلب، حاول مرة ثانية"}$("send").disabled=false};
// hidden admin
async function ok(c){if(live){code=c;try{await admin("list");return true}catch(e){return false}}const h=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(c));return [...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,"0")).join("")===HASH}
$("dot").onclick=()=>{$("gate").hidden=false;$("code").focus()};
$("unlock").onclick=async()=>{const c=$("code").value.trim().replace(/^\./,"");$("code").value="";if(!await ok(c))return $("gmsg").textContent="الكود غير صحيح";code=c;$("gate").hidden=true;$("panel").hidden=false;panel()};
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>b.closest(".over").hidden=true);
const sel=list=>{const s=E("select");list.forEach(v=>s.add(new Option(v,v)));return s};
const btn=(t,f)=>{const b=E("button","",t);b.onclick=f;return b};
const act=async(a,p)=>{try{await admin(a,p);$("pmsg").textContent="تم"}catch(e){$("pmsg").textContent=e.message}await refresh();panel()};
const free=()=>RANKS.flatMap(units).filter(u=>!roster.some(x=>x.unit===u)).reverse();
async function panel(){let d;try{d=await admin("list")}catch(e){return $("pmsg").textContent=e.message}
const A=$("apps"),L=$("log"),M=$("members");A.textContent=L.textContent=M.textContent="";
for(const a of d.apps){const r=E("div","item");r.append(E("b","",a.name),E("span","","PSN: "+a.psn+" · "+a.status),E("p","",a.note));if(a.status==="جديد"){const u=sel(free()),t=sel(TITLES);r.append(u,t,btn("قبول",()=>act("accept",{id:a.id,name:a.name,unit:u.value,rank:t.value})),btn("رفض",()=>act("reject",{id:a.id})))}A.append(r)}
if(!d.apps.length)A.append(E("p","","ما فيه طلبات"));
const n=E("input");n.placeholder="اسم العسكري";const u=sel(free()),t=sel(TITLES),add=E("div","item");add.append(n,u,t,btn("إضافة",()=>n.value.trim()&&act("add",{name:n.value.trim(),unit:u.value,rank:t.value})));M.append(add);
for(const m of d.roster){const r=E("div","item");r.append(E("b","",m.unit),E("span","",m.name+" · "+m.rank),btn("إزالة",()=>act("remove",{unit:m.unit})));M.append(r)}
for(const l of d.log.slice(0,100))L.append(E("div","item",new Date(l.at).toLocaleString("ar")+" · "+l.name+" · "+l.what))}
refresh();
