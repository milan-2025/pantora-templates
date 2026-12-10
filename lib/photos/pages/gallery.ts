import "server-only";
import { trackingScript } from "@/lib/tracking";
import { esc, jsonScript, page } from "@/lib/photos/pages/shared";
import { FACE_JS } from "@/lib/photos/pages/faceJs";

/** What the public API returns for a gallery; the /photos/demo page passes one in so it needs no database. */
export type DemoGallery = { names: string; message: string; cover: string; albums: { id: string; name: string }[]; items: { i: string; k: "photo"; a: string; t: string; d: string; w: number; h: number }[] };

/** /p/<link>: what guests see. The page is a shell; photos load from /api/photos/public/<link> (or come from `demo`). */
export function galleryHtml(o: { slug: string; names: string; cover: string | null; site: string; dateText: string; demo?: DemoGallery }) {
  const title = o.demo ? "Sample wedding gallery · Pandora Templates" : `${o.names} · Wedding photos`;
  const body = `${o.demo ? `
<div class="demo-bar"><span>This is a sample gallery. Yours looks just like it, with your photos.</span><a class="btn btn-p btn-s" href="/photos#start" id="demoCta">Make yours free</a></div>` : ""}
<div id="pinScreen" class="screen" hidden><div class="card mini"><h1>${esc(o.names)}</h1><p class="hint">This gallery is private. Type the PIN the couple shared.</p>
 <div class="field"><input id="pinIn" inputmode="numeric" maxlength="8" placeholder="PIN" autocomplete="off"></div><p class="err" id="pinErr"></p><button class="btn btn-p" id="pinGo" type="button">Open gallery</button></div></div>
<div id="expired" class="screen" hidden><div class="card mini"><h1>${esc(o.names)}</h1><p>This gallery is resting for now. Please ask the couple to renew it.</p></div></div>
<div id="app" hidden>
 <header class="hero" id="hero"><div class="hero-in"><p class="kicker">Wedding photos</p><h1 id="hNames">${esc(o.names)}</h1><p id="hDate">${esc(o.dateText)}</p><p id="hMsg" class="msg"></p>
  <div class="row hero-btns"><button class="btn btn-l btn-s" id="shareBtn" type="button">Share</button><button class="btn btn-l btn-s" id="playBtn" type="button">▶ Slideshow</button><button class="btn btn-l btn-s" id="addBtn" type="button" hidden>Add your photos</button><button class="btn btn-l btn-s" id="meBtn" type="button" hidden>🔍 Find my photos</button></div></div></header>
 <nav class="tabs" id="tabs" role="tablist" aria-label="Albums"></nav>
 <main class="wrap"><div class="albar" id="albar" hidden><b id="alName"></b><span class="sp"></span><button class="btn btn-x btn-s" id="meBack" type="button" hidden>✕ Back</button><button class="btn btn-g btn-s" id="zipBtn" type="button">⤓ Download album</button></div><div id="grid" class="grid"></div><div id="more" class="more"></div><p id="empty" class="empty" hidden>Photos are on their way. Check back soon!</p></main>
 <footer class="foot" id="foot"></footer>
</div>
<div id="lb" class="lb" hidden role="dialog" aria-modal="true" aria-label="Photo viewer">
 <div class="lb-top"><span id="lbCount"></span><span class="sp"></span><button class="lbb" id="lbPlay" type="button" aria-label="Play slideshow">▶</button><button class="lbb" id="lbDl" type="button" aria-label="Download">⤓</button><button class="lbb" id="lbShare" type="button" aria-label="Share">↗</button><button class="lbb" id="lbClose" type="button" aria-label="Close">✕</button></div>
 <div class="lb-stage" id="lbStage"></div>
 <button class="lbn prev" id="lbPrev" type="button" aria-label="Previous">‹</button><button class="lbn next" id="lbNext" type="button" aria-label="Next">›</button>
</div>
<dialog id="up"><div class="dlg"><h3>Add your photos</h3>
 <div id="upForm"><p class="hint">Share the photos you clicked. The couple sees them first, then adds them to the gallery.</p>
  <div class="field"><label for="upName">Your name</label><input id="upName" maxlength="60" autocomplete="name" placeholder="Riya (bride's cousin)"></div>
  <div class="field"><label class="pick" for="upFiles">Choose photos</label><input id="upFiles" type="file" accept="image/*" multiple></div>
  <p class="hint" id="upFaceNote" hidden>Your phone also notes the faces in these photos, so guests can find the photos they're in.</p>
  <p class="err" id="upErr"></p><div class="row"><button class="btn btn-p" id="upGo" type="button">Send</button><button class="btn btn-x" type="button" data-close>Cancel</button></div></div>
 <div id="upProg" hidden><p id="upText">Preparing…</p><div class="bar"><i id="upBar"></i></div></div>
 <div id="upDone" hidden><p id="upDoneText">Thank you! The couple will add your photos soon.</p><button class="btn btn-p" type="button" data-close>Done</button></div>
</div></dialog>
<dialog id="fm"><div class="dlg"><h3>Find my photos</h3>
 <div id="fmForm"><p class="hint">Take a selfie and we'll show you the photos you're in. Your phone looks at your face itself: your selfie isn't sent anywhere, and nothing is saved.</p>
  <p class="hint">Face the camera in good light, without sunglasses.</p>
  <p class="err" id="fmErr"></p><div class="row"><label class="btn btn-p" for="fmIn">Take a selfie</label><input id="fmIn" type="file" accept="image/*" capture="user" hidden><button class="btn btn-x" type="button" data-close>Cancel</button></div></div>
 <div id="fmWait" hidden><p id="fmText">Looking for you…</p><div class="bar"><i id="fmBar" style="width:30%"></i></div></div>
</div></dialog>`;

  const css = `
.screen{min-height:100vh;display:grid;place-items:center;padding:20px}.mini{max-width:420px;width:100%;text-align:center}.mini h1{font-size:40px;margin-bottom:8px}
.hero{position:relative;min-height:62vh;display:flex;align-items:flex-end;background:#2b1a1c center/cover no-repeat;color:#fff}
.hero::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,#0000 30%,#000b)}
.hero-in{position:relative;z-index:1;padding:28px 22px 30px;max-width:1120px;margin:0 auto;width:100%}
.hero h1{font-size:clamp(44px,8vw,88px);text-shadow:0 2px 20px #0006}
.kicker{text-transform:uppercase;letter-spacing:.12em;font-size:13px;font-weight:700;opacity:.9;margin-bottom:4px}
.msg{max-width:40em;opacity:.95}.hero-btns{margin-top:12px}
.btn-l{background:#ffffffe6;color:var(--ink)}.btn-l:hover{background:#fff}
.tabs{position:sticky;top:0;z-index:5;display:flex;gap:8px;overflow-x:auto;padding:12px 16px;background:#f7ece8f2;backdrop-filter:blur(8px);border-bottom:1px solid var(--line);scrollbar-width:none}
.tabs::-webkit-scrollbar{display:none}
.tab{flex:none;display:inline-flex;align-items:center;gap:8px;border:1.5px solid var(--line);background:#fff;border-radius:999px;padding:4px 16px 4px 4px;font:500 15px Mukta,sans-serif;cursor:pointer;color:var(--ink)}
.tab:not(:has(img)){padding-left:16px}.tab img{width:34px;height:34px;border-radius:50%;object-fit:cover;display:block;background:#e9dcd6}.tab:hover{border-color:var(--sindoor)}
.albar{display:flex;align-items:center;gap:10px;padding:6px 2px 12px}.albar b{font-family:"Cormorant Garamond",Georgia,serif;font-size:26px;font-weight:600}
.tab[aria-selected=true]{background:var(--sindoor);border-color:var(--sindoor);color:#fff}.tab small{opacity:.75;margin-left:-4px}
.wrap{max-width:1500px;margin:0 auto;padding:12px}
.grid{columns:2;column-gap:8px}@media (min-width:700px){.grid{columns:3}}@media (min-width:1100px){.grid{columns:4;column-gap:10px}}@media (min-width:1500px){.grid{columns:5}}
.cell{display:block;width:100%;margin:0 0 8px;break-inside:avoid;border:0;padding:0;background:#e9dcd6;border-radius:10px;overflow:hidden;cursor:zoom-in;position:relative}
.cell img{display:block;width:100%;height:auto;opacity:0;transition:opacity .3s}.cell img.ld{opacity:1}
.cell .play{position:absolute;inset:0;display:grid;place-items:center;color:#fff;font-size:42px;text-shadow:0 2px 12px #0008;pointer-events:none}
.cell .dur{position:absolute;right:8px;bottom:8px;background:#000a;color:#fff;border-radius:6px;padding:0 6px;font-size:13px}
.more{text-align:center;padding:20px}.empty{text-align:center;color:var(--mut);padding:40px}
.foot{text-align:center;color:var(--mut);padding:30px 16px 40px;font-size:15px}
.lb{position:fixed;inset:0;z-index:50;background:#0d0708;color:#fff;display:flex;flex-direction:column;touch-action:pan-y}
.lb-top{display:flex;align-items:center;gap:6px;padding:10px 12px;padding-top:max(10px,env(safe-area-inset-top))}
.lbb{background:#ffffff1a;color:#fff;border:0;border-radius:999px;width:42px;height:42px;font-size:20px;cursor:pointer}
.lb-stage{flex:1;position:relative;min-height:0}
.lb-stage img,.lb-stage video{position:absolute;inset:0;margin:auto;max-width:calc(100% - 16px);max-height:calc(100% - 16px);object-fit:contain;border-radius:4px}
.lb-stage iframe{position:absolute;inset:0;margin:auto;width:min(100%,1200px);aspect-ratio:16/9;border:0;max-height:100%}
.lbn{position:absolute;top:50%;transform:translateY(-50%);background:#ffffff1f;color:#fff;border:0;width:48px;height:64px;font-size:36px;cursor:pointer;border-radius:12px}
.lbn.prev{left:8px}.lbn.next{right:8px}@media (max-width:700px){.lbn{display:none}}
.lbb:hover,.lbn:hover{background:#ffffff33}.lbn[disabled]{opacity:0;pointer-events:none}
.demo-bar{position:relative;z-index:6;display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap;background:var(--ink);color:#fff;padding:10px 16px;font-size:15px;text-align:center}
.lb-stage img{animation:fade .35s ease}@keyframes fade{from{opacity:.4}to{opacity:1}}
.pick{border:2px dashed var(--line);border-radius:14px;padding:18px;text-align:center;cursor:pointer;color:var(--sindoor)}
.bar{height:10px;background:var(--line);border-radius:99px;overflow:hidden}.bar i{display:block;height:100%;width:0;background:var(--sindoor);transition:width .2s}
`;

  const js = `
var DEMO=${jsonScript(o.demo ?? null)};
var SLUG=${jsonScript(o.slug)},PASSK="pt-photos-pass:"+SLUG,pass=lsGet(PASSK)||"",D=null,items=[],album=null,page=1,loading=false,cur=-1;
function hdr(){return pass?{"x-gallery-pass":pass}:{}}
/* The sample gallery answers like the API would: one album at a time. */
function fetchPage(){if(!DEMO)return api("public/"+encodeURIComponent(SLUG)+"?page="+page+(album?"&album="+encodeURIComponent(album):""),{headers:hdr()});
 var albums=DEMO.albums.map(function(a){var its=DEMO.items.filter(function(it){return it.a===a.id});return{id:a.id,name:a.name,n:its.length,c:its[0]?its[0].t:""}}).filter(function(a){return a.n});
 var al=(albums.find(function(a){return a.id===album})||albums[0]).id;
 return Promise.resolve({names:DEMO.names,message:DEMO.message,cover:DEMO.cover,albums:albums,album:al,page:1,more:false,download:true,guestUploads:true,branding:true,items:DEMO.items.filter(function(it){return it.a===al})})}
function load(reset){if(loading)return;loading=true;
 fetchPage().then(function(r){loading=false;
  if(r.expired){$("expired").hidden=false;return}
  if(r.needPin){lsDel(PASSK);pass="";$("pinScreen").hidden=false;$("pinIn").focus();return}
  D=r;$("pinScreen").hidden=true;$("app").hidden=false;if(!album)album=r.album;
  if(reset){items=[];$("grid").innerHTML=""}
  if(page===1)head();
  r.items.forEach(add);items=items.concat(r.items);
  $("empty").hidden=items.length>0;
  $("more").innerHTML=r.more?'<button class="btn btn-g" id="moreBtn" type="button">Load more</button>':"";
  if(r.more){$("moreBtn").onclick=next;obs.observe($("moreBtn"))}
 }).catch(function(e){loading=false;toast(e.message)})}
function next(){if(D&&D.more&&!loading){page++;load(false)}}
var obs=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting)next()})},{rootMargin:"800px"});
function head(){if(D.cover)$("hero").style.backgroundImage="url("+JSON.stringify(D.cover)+")";$("hMsg").textContent=D.message||"";
 $("addBtn").hidden=!D.guestUploads;$("meBtn").hidden=!(D.faces&&D.faces.findMe);$("meBack").hidden=true;
 $("tabs").innerHTML=D.albums.map(function(a){return '<button class="tab" role="tab" type="button" data-a="'+esc(a.id)+'" aria-selected="'+(a.id===album)+'">'+(a.c?'<img src="'+esc(a.c)+'" alt="" loading="lazy">':"")+esc(a.name)+'<small>'+a.n+'</small></button>'}).join("");
 var al=D.albums.find(function(a){return a.id===album});$("albar").hidden=!D.download||!al;if(al)$("alName").textContent=al.name;
 $("tabs").hidden=D.albums.length<2;
 $("tabs").querySelectorAll(".tab").forEach(function(t){t.onclick=function(){album=t.dataset.a;page=1;load(true);var top=$("tabs").getBoundingClientRect().top+scrollY;if(scrollY>top)scrollTo({top:top})}});
 $("foot").innerHTML=D.branding?'Made with love on <a href="/photos">Pandora Templates</a>. Share your wedding photos too.':'<a href="/photos">Pandora Templates</a>'}
function add(it){var b=document.createElement("button");b.type="button";b.className="cell";b.setAttribute("aria-label",it.k==="video"?"Play video":"Open photo");
 var ratio=it.w&&it.h?(it.h/it.w):0.75;var img=document.createElement("img");img.loading="lazy";img.decoding="async";img.alt="";img.width=400;img.height=Math.round(400*ratio);img.src=it.t;img.onload=function(){img.classList.add("ld")};
 b.appendChild(img);if(it.k==="video"){b.insertAdjacentHTML("beforeend",'<span class="play">▶</span>'+(it.dur?'<span class="dur">'+Math.floor(it.dur/60)+":"+String(Math.round(it.dur%60)).padStart(2,"0")+"</span>":""))}
 var idx=$("grid").children.length;b.onclick=function(){open(idx)};$("grid").appendChild(b)}
function open(i){cur=i;$("lb").hidden=false;document.body.style.overflow="hidden";show();history.pushState({lb:1},"")}
function close(){if($("lb").hidden)return;play(false);$("lb").hidden=true;$("lbStage").innerHTML="";document.body.style.overflow=""}
/* Slideshow: a new photo every 4 seconds (videos are skipped), and it stops at the end. */
var timer=null;function play(on){clearInterval(timer);timer=null;$("lbPlay").textContent=on?"❚❚":"▶";$("lbPlay").setAttribute("aria-label",on?"Pause slideshow":"Play slideshow");
 if(on)timer=setInterval(function(){var n=cur+1;while(items[n]&&items[n].k==="video")n++;if(n>=items.length){if(D.more)return next();return play(false)}cur=n;show()},4000)}
$("lbPlay").onclick=function(){play(!timer)};
$("playBtn").onclick=function(){if(!items.length)return;var i=0;while(items[i]&&items[i].k==="video")i++;open(i<items.length?i:0);play(true)};
function show(){var it=items[cur];if(!it)return;$("lbCount").textContent=(cur+1)+" / "+(D.more?items.length+"+":items.length);
 var st=$("lbStage");st.innerHTML="";
 if(it.k==="video"){if(it.e){st.innerHTML='<iframe src="'+esc(it.e)+'" allow="autoplay;fullscreen;picture-in-picture" allowfullscreen></iframe>'}else{var v=document.createElement("video");v.controls=true;v.playsInline=true;v.preload="metadata";v.poster=it.t;v.src=it.v;st.appendChild(v)}}
 else{var im=document.createElement("img");im.alt="";im.src=it.t;st.appendChild(im);var full=new Image();full.onload=function(){if(items[cur]===it)im.src=it.d};full.src=it.d;
  var n=items[cur+1];if(n&&n.d){(new Image()).src=n.d}}
 $("lbDl").hidden=!D.download;$("lbPrev").disabled=cur<=0;$("lbNext").disabled=cur>=items.length-1&&!D.more;if(cur>=items.length-3)next()}
function step(d){var n=cur+d;if(n<0||n>=items.length)return;cur=n;show()}
$("lbPrev").onclick=function(){play(false);step(-1)};$("lbNext").onclick=function(){play(false);step(1)};$("lbClose").onclick=function(){history.back()};
addEventListener("popstate",close);
addEventListener("keydown",function(e){if($("lb").hidden)return;if(e.key==="ArrowRight"){play(false);step(1)}if(e.key==="ArrowLeft"){play(false);step(-1)}if(e.key===" "){e.preventDefault();play(!timer)}if(e.key==="Escape")history.back()});
(function(){var x0=null,y0=0;$("lbStage").addEventListener("touchstart",function(e){x0=e.touches[0].clientX;y0=e.touches[0].clientY},{passive:true});
 $("lbStage").addEventListener("touchend",function(e){if(x0===null)return;var dx=e.changedTouches[0].clientX-x0,dy=e.changedTouches[0].clientY-y0;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)){play(false);step(dx<0?1:-1)}else if(dy>90)history.back();x0=null},{passive:true})})();
$("lbDl").onclick=function(){var it=items[cur];if(!it)return;var u=it.k==="video"?it.v:(it.o||it.d);var m=u.split("?")[0].match(/\\.([a-z0-9]{2,4})$/i),ext=m?m[1].toLowerCase():(it.k==="video"?"mp4":"jpg");download(u,(D.names||"wedding").replace(/[^a-z0-9]+/gi,"-")+"-"+(cur+1)+"."+ext)};
function share(url){var data={title:D?D.names+" · Wedding photos":document.title,url:url};if(navigator.share)navigator.share(data).catch(function(){});else copyText(url,"Link copied")}
function home(){return location.origin+(DEMO?"/photos/demo":"/p/"+SLUG)}
$("shareBtn").onclick=function(){share(home())};$("lbShare").onclick=function(){share(home())};
$("pinGo").onclick=function(){$("pinErr").textContent="";var pin=$("pinIn").value;api("public/"+encodeURIComponent(SLUG)+"/pin",{body:{pin:pin}}).then(function(r){pass=r.pass;lsSet(PASSK,pass);page=1;load(true)}).catch(function(e){$("pinErr").textContent=e.message})};
$("pinIn").onkeydown=function(e){if(e.key==="Enter")$("pinGo").click()};
document.querySelectorAll("[data-close]").forEach(function(b){b.onclick=function(){b.closest("dialog").close()}});
$("addBtn").onclick=function(){if(DEMO){toast("In your gallery, guests send their photos here. You approve them first.");return}
 $("upFiles").value="";document.querySelector(".pick").textContent="Choose photos";$("upFaceNote").hidden=!(D&&D.faces&&D.faces.scan);$("upForm").hidden=false;$("upProg").hidden=true;$("upDone").hidden=true;$("upErr").textContent="";$("upName").value=lsGet("pt-guest-name")||"";$("up").showModal()};
$("upFiles").onchange=function(){var n=$("upFiles").files.length;document.querySelector(".pick").textContent=n?n+" photo"+(n>1?"s":"")+" chosen":"Choose photos"};
$("upGo").onclick=function(){var files=[].slice.call($("upFiles").files),name=$("upName").value.trim();$("upErr").textContent="";
 if(name.length<2){$("upErr").textContent="Please add your name";return}if(!files.length){$("upErr").textContent="Choose some photos";return}
 if(files.length>100){$("upErr").textContent="Up to 100 photos at a time, please";return}
 lsSet("pt-guest-name",name);$("upForm").hidden=true;$("upProg").hidden=false;var sent=0,fail=0;
 function batch(i){if(i>=files.length){$("upProg").hidden=true;if(sent){$("upDone").hidden=false;$("upDoneText").textContent="Thank you! "+sent+" photo"+(sent>1?"s are":" is")+" with the couple. They'll add "+(sent>1?"them":"it")+" to the gallery soon."+(fail?" "+fail+" couldn't be sent (only photos work here).":"")}else{$("upForm").hidden=false;$("upErr").textContent="Those photos couldn't be sent. Please try again."}return}
  var chunk=files.slice(i,i+10);$("upText").textContent="Sending "+(i+1)+"–"+(i+chunk.length)+" of "+files.length+"…";
  Promise.all(chunk.map(function(f){return prepPhoto(f,false).then(function(p){p.f=f;if(D.faces&&D.faces.scan)p.fp=faceFromBlob(p.d,true).catch(function(){return null});return p}).catch(function(){fail++;return null})})).then(function(ps){ps=ps.filter(Boolean);if(!ps.length)return batch(i+10);
   return api("public/"+encodeURIComponent(SLUG)+"/upload",{headers:hdr(),body:{name:name,files:ps.map(function(p){return{kind:"photo",name:p.f.name,d:p.d.size,t:p.t.size,w:p.w,h:p.h,takenAt:p.f.lastModified}})}}).then(function(r){
    return Promise.all(r.items.map(function(it,k){var p=ps[k];return Promise.all(it.puts.map(function(u){return putFile(u.url,p[u.part],u.type)})).then(function(){return it.id}).catch(function(){fail++;return null})})).then(function(ids){ids=ids.filter(Boolean);
     return ids.length?api("public/"+encodeURIComponent(SLUG)+"/done",{headers:hdr(),body:{ids:r.items.map(function(x){return x.id}),ticket:r.ticket}}).then(function(d){sent+=d.done.length;return guestFaces(d.done,r,ps)}):null})})
  }).then(function(){$("upBar").style.width=Math.round(Math.min(1,(i+10)/files.length)*100)+"%";batch(i+10)}).catch(function(e){$("upProg").hidden=true;$("upForm").hidden=false;$("upErr").textContent=e.message})}
 batch(0)};
/* Download the whole album as a ZIP: every page of it, built in the browser (photos come straight from storage). */
$("zipBtn").onclick=function(){if(!D||!D.download)return;var al=album==="__me"?{name:"My photos"}:D.albums.find(function(a){return a.id===album});if(!al)return;
 var all=items.slice(),btn=$("zipBtn");btn.disabled=true;
 function more(p){if(!D.more||DEMO||album==="__me")return Promise.resolve();return api("public/"+encodeURIComponent(SLUG)+"?page="+p+"&album="+encodeURIComponent(album),{headers:hdr()}).then(function(r){
  if(p>page)all=all.concat(r.items);return r.more?more(p+1):null})}
 more(page+1).then(function(){btn.disabled=false;
  var photos=all.filter(function(it){return it.k!=="video"}),vids=all.length-photos.length,prefix=al.name.replace(/[^a-z0-9]+/gi,"-").replace(/^-|-$/g,"")||"photos";
  var files=photos.map(function(it,i){var u=it.o||it.d;return{url:u,name:zipName(prefix,i+1,u,photos.length)}});
  if(window.ptTrack)ptTrack("DownloadAlbum",{num_items:files.length});
  zipDownload(files,((D.names||"wedding")+"-"+al.name).replace(/[^a-z0-9]+/gi,"-").replace(/^-|-$/g,""),vids?vids+" video"+(vids>1?"s":"")+" not included (save them from the viewer)":"")
 }).catch(function(e){btn.disabled=false;toast(e.message)})};
/* The sample gallery: remembered, so a sign-up can tell us it saw the sample first. */
if(DEMO){lsSet("pt-photos-saw-demo",String(Date.now()));var from="direct";try{from=sessionStorage.getItem("pt-demo-from")||(document.referrer.indexOf(location.origin+"/photos")===0?"landing":"direct")}catch(e){}
 (window.ptq=window.ptq||[]).push(["SampleGalleryView",{placement:from}]);
 $("demoCta").addEventListener("click",function(){if(window.ptTrack)ptTrack("SampleGalleryCta",{})})}
/* ---------- faces: guests' phones note the faces in photos they send; "Find my photos" with a selfie ---------- */
function guestFaces(done,r,ps){var want={},waits=[];r.items.forEach(function(it,k){var p=ps[k];if(p&&p.fp&&done.indexOf(it.id)>=0)waits.push(p.fp.then(function(fs){if(fs)want[it.id]=fs}))});
 if(!waits.length)return null;$("upText").textContent="Noting faces…";
 return Promise.all(waits).then(function(){if(Object.keys(want).length)return api("public/"+encodeURIComponent(SLUG)+"/faces",{headers:hdr(),body:{ids:r.items.map(function(x){return x.id}),ticket:r.ticket,items:want}})}).catch(function(){return null})}
var meFrom=null;
$("meBtn").onclick=function(){$("fmForm").hidden=false;$("fmWait").hidden=true;$("fmErr").textContent="";$("fmIn").value="";$("fm").showModal();faceLoad(true).catch(function(){})};
$("fmIn").onchange=function(){var f=$("fmIn").files[0];if(!f)return;$("fmForm").hidden=true;$("fmWait").hidden=false;$("fmText").textContent="Looking at your selfie…";$("fmBar").style.width="35%";
 function fail(msg){$("fmWait").hidden=true;$("fmForm").hidden=false;$("fmErr").textContent=msg;$("fmIn").value=""}
 faceFromBlob(f,true).then(function(fs){var me=faceMain(fs);if(!me)return fail("We couldn't see a face. Please try again, facing the camera in good light.");
  $("fmText").textContent="Finding your photos…";$("fmBar").style.width="75%";
  return api("public/"+encodeURIComponent(SLUG)+"/findme",{headers:hdr(),body:{v:me.v}}).then(function(r){
   if(!r.items.length)return fail("We couldn't find you in the photos yet. Try another selfie, or check back once more photos are added.");
   $("fm").close();showMine(r.items)})}).catch(function(e){fail(e.message)})};
function showMine(list){if(album!=="__me")meFrom=album;album="__me";page=1;D.more=false;items=[];$("grid").innerHTML="";list.forEach(add);items=list;
 $("more").innerHTML="";$("empty").hidden=true;$("tabs").querySelectorAll(".tab").forEach(function(t){t.setAttribute("aria-selected","false")});
 $("albar").hidden=false;$("alName").textContent="You ("+list.length+")";$("zipBtn").hidden=!D.download;$("zipBtn").textContent="⤓ Download";$("meBack").hidden=false;
 if(window.ptTrack)ptTrack("FindMyPhotos",{num_items:list.length});var top=$("tabs").getBoundingClientRect().top+scrollY;scrollTo({top:top})}
$("meBack").onclick=function(){album=meFrom||(D.albums[0]&&D.albums[0].id)||null;page=1;$("zipBtn").hidden=false;$("zipBtn").textContent="⤓ Download album";load(true)};
load(true);
`;

  return page({
    title,
    description: o.demo ? "See what your guests see: a sample wedding photo gallery with albums, a slideshow and downloads." : `Wedding photos of ${o.names}`,
    body,
    css,
    js: FACE_JS + js,
    noindex: !o.demo,
    head: o.demo ? trackingScript("photos", { view: false }) : undefined,
    ogImage: o.cover,
    canonical: o.demo ? `${o.site}/photos/demo` : `${o.site}/p/${o.slug}`,
  });
}
