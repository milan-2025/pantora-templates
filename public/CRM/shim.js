function makeDb(){
  const api=(m,r,x,b)=>fetch("api.php?r="+r+(x||""),{method:m,headers:{"Content-Type":"application/json"},body:b?JSON.stringify(b):undefined,credentials:"same-origin"}).then(async res=>{if(res.status===401){location.href="login.html";throw new Error("Session expired")}if(!res.ok){const j=await res.json().catch(()=>({}));if(m==="POST"&&j.error)alert(j.error);throw new Error(j.error||"Server error "+res.status)}return res.json()});
  const watch=(r,x,cb,err,mk)=>{let last="";const tick=async()=>{try{const j=await api("GET",r,x);const s=JSON.stringify(j);if(s!==last){last=s;cb(mk(j))}}catch(e){err&&err({message:e.message})}};tick();const iv=setInterval(tick,5000);window.addEventListener("poke",tick);return()=>clearInterval(iv)};
  const poke=()=>setTimeout(()=>window.dispatchEvent(new Event("poke")),200);
  const key=p=>"&k="+p.split("/")[1];
  // The lead list: the whole list once, then every 5 seconds only the leads that changed (and the ids of leads to drop).
  // The whole list is fetched again every 5 minutes, and whenever the answer is a plain list (offline: the copy saved on this device).
  const leadsWatch=(cb,err)=>{const m=new Map();let at=0,full=0,last="",busy=0,again=0;
    const get=async q=>{const res=await fetch("api.php?r=leads"+q,{credentials:"same-origin"});if(res.status===401){location.href="login.html";throw new Error("Session expired")}if(!res.ok){const j=await res.json().catch(()=>({}));throw new Error(j.error||"Server error "+res.status)}return{j:await res.json(),at:+res.headers.get("x-at")||0}};
    const tick=async()=>{if(busy){again=1;return}busy=1;try{
      const whole=!at||Date.now()-full>300000,r=await get(whole?"":"&since="+at),j=r.j;
      if(Array.isArray(j)){m.clear();for(const l of j)m.set(l.id,l);at=r.at;if(whole)full=Date.now()}
      else{for(const k of [...m.keys()])if(String(k).startsWith("tmp_"))m.delete(k);for(const l of j.rows||[])m.set(l.id,l);for(const i of j.gone||[])m.delete(i);at=+j.at||0}
      const list=[...m.values()].sort((a,b)=>(b.created||0)-(a.created||0)),s=JSON.stringify(list);
      if(s!==last){last=s;cb({docs:list.map(l=>({id:l.id,data:()=>{const{id,...d}=l;return d}}))})}
    }catch(e){err&&err({message:e.message})}finally{busy=0;if(again){again=0;tick()}}};
    tick();const iv=setInterval(tick,5000);window.addEventListener("poke",tick);return()=>clearInterval(iv)};
  return{
    collection:()=>({
      onSnapshot:(cb,err)=>leadsWatch(cb,err),
      add:async d=>{const r=await api("POST","leads_add","",d);poke();return r},
      doc:i=>({update:async d=>{await api("POST","leads_update","&id="+i,d);poke()},delete:async()=>{await api("POST","leads_delete","&id="+i);poke()}})
    }),
    doc:p=>({onSnapshot:(cb,err)=>watch("settings",key(p),cb,err,j=>({exists:!!j,data:()=>j||{}})),set:async d=>{await api("POST","settings_set",key(p),d);poke()}})
  };
}
