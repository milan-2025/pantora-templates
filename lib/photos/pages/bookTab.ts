/**
 * The dashboard's Photo book tab: markup, styles and the editor. Page layouts, drawing and the PDF itself are in
 * public/photos/book.js, loaded when the tab first opens. The couple arranges the book for free; downloading the
 * print file needs a plan that includes it, or a one-time payment (lib/photos/book.ts).
 */
export const BOOK_BODY = `
<section id="tab-book" hidden>
 <div class="card" id="bkNew">
  <h2>Turn your photos into a printed book</h2>
  <p>We pick photos from every album and lay out the pages. Swap photos, change layouts and add words, then download one PDF that a print shop or album lab can print as it is.</p>
  <div class="bk-opts">
   <div class="field"><label for="bkSize">Size</label><select id="bkSize"><option value="sq12">12 × 12 in square</option><option value="sq8">8 × 8 in square</option><option value="a4">A4, sideways</option></select></div>
   <div class="field"><label for="bkPages">Length</label><select id="bkPages"><option value="20">About 20 pages</option><option value="30" selected>About 30 pages</option><option value="40">About 40 pages</option><option value="60">About 60 pages</option></select></div>
   <div class="field"><label for="bkStyle">Paper colour</label><select id="bkStyle"><option value="ivory">Ivory</option><option value="white">White</option><option value="wine">Wine</option></select></div>
  </div>
  <p class="err" id="bkErr"></p><button class="btn btn-p" id="bkMake" type="button">Make my book</button>
  <p class="hint" id="bkPrice" style="margin-top:12px"></p>
 </div>
 <div id="bkEd" hidden>
  <div class="card bk-bar">
   <div class="row"><div class="sp"><h2 id="bkHead"></h2><p class="hint" id="bkInfo"></p></div>
    <button class="btn btn-p" id="bkGet" type="button"></button></div>
   <div class="row bk-set"><label for="bkSize2">Size <select id="bkSize2"></select></label><label for="bkStyle2">Paper <select id="bkStyle2"></select></label><span class="sp"></span><button class="btn btn-x" id="bkAgain" type="button">Start again</button></div>
   <p class="hint" id="bkSoft" hidden></p>
  </div>
  <div class="bk-spreads" id="bkGrid"></div>
  <p class="hint tip">Tap a page to change it. Page 1 is the front of the book and the last page is the back; many printers bind a hard cover around them.</p>
 </div>
</section>`;

export const BOOK_DIALOGS = `
<dialog id="bkPg" class="bk-dlg" aria-label="Edit page">
 <div class="bk-top"><b class="sp" id="bkPgN"></b><button class="btn btn-x" type="button" id="bkPrev" aria-label="Previous page">‹</button><button class="btn btn-x" type="button" id="bkNext" aria-label="Next page">›</button><button class="btn btn-s btn-p" type="button" id="bkDone">Done</button></div>
 <div class="bk-main"><div class="bk-stage" id="bkStage"><canvas id="bkBig"></canvas><div id="bkHits"></div></div>
 <div class="bk-side">
  <div id="bkSel" class="bk-selrow" hidden><p class="hint">Drag the photo to choose what shows.</p><div class="row"><button class="btn btn-s btn-g" type="button" id="bkSwap">Change photo</button><button class="btn btn-s btn-g" type="button" id="bkDrop">Remove</button></div></div>
  <div id="bkLay"><b>Layout</b><div class="chips" id="bkLays"></div></div>
  <div class="field" id="bkW1"><label for="bkC" id="bkCl">Words on this page</label><input id="bkC" maxlength="160"></div>
  <div class="field" id="bkW2"><label for="bkS">Smaller line</label><input id="bkS" maxlength="160"></div>
  <div class="row bk-acts"><button class="btn btn-s btn-g" type="button" id="bkAdd">Add a photo</button><button class="btn btn-x" type="button" id="bkUp">Move earlier</button><button class="btn btn-x" type="button" id="bkDn">Move later</button><button class="btn btn-x" type="button" id="bkIns">Add a page after</button><button class="btn btn-x danger" type="button" id="bkDel">Delete page</button></div>
 </div></div>
</dialog>
<dialog id="bkPick" class="bk-dlg" aria-label="Choose a photo"><div class="bk-top"><b class="sp">Choose a photo</b><button class="btn btn-x" type="button" id="bkPickX" aria-label="Close">✕</button></div><div class="chips bk-pc" id="bkPickA"></div><div class="grid bk-pg" id="bkPickG"></div></dialog>
<dialog id="bkDl" class="dlgw" aria-label="Download the book"><div class="dlg"><h3>Download your book</h3>
 <p><label class="chk"><input type="radio" name="bkB" value="1" checked> For a print shop or album lab <span class="hint">(3 mm extra on every side, to be trimmed)</span></label><label class="chk"><input type="radio" name="bkB" value="0"> Exact page size <span class="hint">(to print yourself)</span></label></p>
 <div id="bkProg" hidden><div class="meter"><i id="bkPb"></i></div><p class="hint" id="bkPt"></p></div>
 <p class="hint">The file is made on this device and can take a few minutes. A computer is quicker than a phone. Look through every page of it before you print.</p>
 <div class="row"><button class="btn btn-p" type="button" id="bkGo">Make the PDF</button><button class="btn btn-x" type="button" id="bkNo">Close</button></div></div></dialog>`;

export const BOOK_CSS = `
.bk-opts{display:grid;grid-template-columns:repeat(3,minmax(0,220px));gap:12px}@media (max-width:640px){.bk-opts{grid-template-columns:1fr}}
.bk-bar h2{margin:0}.bk-set{margin-top:10px;font-size:15px}.bk-set label{display:flex;align-items:center;gap:8px;margin:0;color:var(--mut)}.bk-set select{width:auto;padding:6px 10px;font-size:15px}
.bk-spreads{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(330px,100%),1fr));gap:22px 18px}
.bk-sp{display:flex;filter:drop-shadow(0 5px 12px #2b1a1c33)}.bk-sp.one{justify-content:center}.bk-sp.one button{max-width:50%}
.bk-sp button{flex:1;min-width:0;border:0;padding:0;background:none;cursor:pointer;position:relative}.bk-sp button:first-child:not(:last-child){box-shadow:inset -8px 0 10px -8px #0003}.bk-sp canvas{display:block;width:100%;height:auto}
.bk-sp button:hover::after,.bk-sp button:focus-visible::after{content:"Edit";position:absolute;inset:auto auto 8px 8px;background:var(--ink);color:#fff;font:600 13px Mukta,sans-serif;border-radius:999px;padding:3px 12px}
.bk-nums{display:flex;justify-content:space-around;color:var(--mut);font-size:13px;margin-top:6px}
.bk-dlg{max-width:min(1120px,96vw);width:100%;max-height:94vh;overflow:auto}
.bk-top{position:sticky;top:0;background:var(--card);z-index:3;display:flex;gap:6px;align-items:center;padding:12px 16px;border-bottom:1px solid var(--line)}
.bk-main{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(250px,1fr);gap:20px;padding:16px}@media (max-width:820px){.bk-main{grid-template-columns:1fr;gap:14px}}
.bk-stage{position:relative;align-self:start;box-shadow:0 6px 24px #2b1a1c2e}.bk-stage canvas{display:block;width:100%;height:auto}
.bk-hit{position:absolute;border:0;background:none;padding:0;cursor:pointer}.bk-hit:hover{box-shadow:inset 0 0 0 2px #fff,inset 0 0 0 4px #7a142466}.bk-hit.on{box-shadow:inset 0 0 0 3px var(--marigold);cursor:grab;touch-action:none}.bk-hit.on:active{cursor:grabbing}
.bk-selrow{background:#fff4dc;border-radius:14px;padding:12px 14px;margin-bottom:14px}.bk-acts{gap:6px}.bk-acts .danger{color:var(--bad)}
.bk-pc{padding:12px 16px 0;margin:0}.bk-pg{padding:12px 16px 18px;grid-template-columns:repeat(auto-fill,minmax(100px,1fr))}.bk-pg .in::after{content:"In the book";position:absolute;left:6px;bottom:6px;background:#000b;color:#fff;font-size:12px;border-radius:6px;padding:0 6px}`;

export const BOOK_JS = String.raw`
/* ---------- photo book ---------- */
var BK=null,bkBy={},bkAt=0,bkSel=-1,bkT=null,bkImgs={},bkIo=null,bkLib=null,bkWant=false;
function bkLoad(){if(window.PhotoBook)return Promise.resolve();if(!bkLib)bkLib=new Promise(function(res,rej){var s=document.createElement("script");s.src="/photos/book.js?v=1";s.onload=res;s.onerror=function(){bkLib=null;rej(new Error("Couldn't open the photo book. Check your connection."))};document.head.appendChild(s)})
  .then(function(){return document.fonts&&document.fonts.load?Promise.all(["600 40px 'Cormorant Garamond'","500 40px 'Cormorant Garamond'","italic 500 40px 'Cormorant Garamond'"].map(function(f){return document.fonts.load(f)})).catch(function(){}):0});return bkLib}
function bkPhotos(){return M.items.filter(function(it){return it.k==="photo"&&it.s==="ready"})}
function bookTab(){$("bkPrice").textContent=M.book.unlocked?"Included with your gallery.":"Free to make and change. The print-ready PDF is "+inr(M.book.price)+", once"+(M.book.included.length?", or included with the "+M.book.included.join(" and ")+" plan":"")+".";
 bkLoad().then(function(){bkBy=PhotoBook.index(bkPhotos());
  if(!BK&&M.book.saved){BK=JSON.parse(JSON.stringify(M.book.saved));
   /* Photos deleted or hidden since then leave their page. */
   BK.pages=BK.pages.filter(function(p){var had=p.p.length;p.p=p.p.filter(function(q){return bkBy[q[0]]});if(p.t==="photos"&&p.p.length!==had&&p.p.length)bkRelay(p);return p.t!=="photos"||p.p.length})}
  bkShow()}).catch(function(e){toast(e.message)})}
function bkShow(){$("bkNew").hidden=!!BK;$("bkEd").hidden=!BK;if(BK)bkDrawAll()}
$("bkMake").onclick=function(){var ph=bkPhotos();$("bkErr").textContent="";if(ph.length<6){$("bkErr").textContent="Add at least 6 photos to your gallery first.";return}
 bkLoad().then(function(){bkBy=PhotoBook.index(ph);var g=M.gallery;BK=PhotoBook.auto({size:$("bkSize").value,style:$("bkStyle").value,pages:+$("bkPages").value,albums:g.albums,items:ph,cover:g.cover,names:g.names,date:g.weddingDate?fmtDay(g.weddingDate):""});bkSave();bkShow();$("bkEd").scrollIntoView({behavior:"smooth",block:"start"})}).catch(function(e){$("bkErr").textContent=e.message})};
$("bkAgain").onclick=function(){if(!confirm("Start again? The pages you arranged will be replaced."))return;$("bkSize").value=BK.size;$("bkStyle").value=BK.style;BK=null;M.book.saved=null;bkShow()};
["bkSize2","bkStyle2"].forEach(function(id,i){$(id).onchange=function(){if(i)BK.style=this.value;else{BK.size=this.value;BK.pages.forEach(function(p){if(p.t==="photos")bkRelay(p)})}bkSave();bkDrawAll()}});
function bkRelay(p){var its=p.p.map(function(q){return bkBy[q[0]]}),keep={};p.p.forEach(function(q){keep[q[0]]=q});var b=PhotoBook.best(its,PhotoBook.SIZES[BK.size],!!p.c);if(b){p.l=b.l;p.p=b.items.map(function(it){return keep[it.i]})}}
function bkSave(){clearTimeout(bkT);bkWant=true;M.book.saved=BK;$("bkInfo").dataset.s="Saving…";bkInfo();bkT=setTimeout(bkSend,900)}
function bkSend(){clearTimeout(bkT);if(!bkWant)return Promise.resolve();bkWant=false;return A("book",{book:BK}).then(function(){$("bkInfo").dataset.s="Saved";bkInfo()}).catch(function(e){bkWant=true;$("bkInfo").dataset.s="Not saved yet";bkInfo();toast(e.message)})}
addEventListener("pagehide",function(){if(bkWant&&BK)try{fetch("/api/photos/manage/"+encodeURIComponent(SLUG)+"/book",{method:"POST",keepalive:true,headers:{"content-type":"application/json","x-edit-token":token},body:JSON.stringify({book:BK})})}catch(e){}});
function bkInfo(){if(!BK)return;var n=BK.pages.length,ph=BK.pages.reduce(function(a,p){return a+p.p.length},0);$("bkHead").textContent="Your photo book";
 $("bkInfo").textContent=[n+" pages",ph+" photos",$("bkInfo").dataset.s||""].filter(Boolean).join(" · ")+(n%2?" · Printers need an even number of pages: add or delete one.":"");
 $("bkGet").textContent=M.book.unlocked?"Download PDF":"Unlock the PDF · "+inr(M.book.price);
 [["bkSize2",PhotoBook.SIZES,BK.size],["bkStyle2",PhotoBook.STYLES,BK.style]].forEach(function(x){$(x[0]).innerHTML=Object.keys(x[1]).map(function(k){return'<option value="'+k+'"'+(k===x[2]?" selected":"")+">"+esc(x[1][k].n)+"</option>"}).join("")});
 var s=PhotoBook.softOnes(BK,bkBy);$("bkSoft").hidden=!s;$("bkSoft").textContent=s?s+" photo"+(s>1?"s":"")+" may look a little soft at this size. Put them on a page with more photos, or pick a smaller book.":""}
/* A photo for the screen: the small copy for the overview, the bigger one for the page being edited. */
function bkImg(it,big,cb){var u=big?it.d||it.t:it.t,e=bkImgs[u];if(e&&e.complete&&e.naturalWidth)return e;if(!e){e=bkImgs[u]=new Image();e.src=u}if(cb)e.addEventListener("load",cb,{once:true});return big?bkImg(it,false,cb):null}
function bkPaint(c,p,wide,big,cb){var S=PhotoBook.SIZES[BK.size],k=wide/S.w;c.width=Math.round(S.w*k);c.height=Math.round(S.h*k);var x=c.getContext("2d");x.imageSmoothingQuality="high";
 PhotoBook.paint(x,p,BK,bkBy,{k:k,b:0},function(q,r){var im=bkImg(bkBy[q[0]],big,cb);if(!im){x.fillStyle="#8882";x.fillRect(r[0],r[1],r[2],r[3]);return}var z=PhotoBook.crop(im.naturalWidth,im.naturalHeight,r[2],r[3],q[1],q[2]);x.drawImage(im,z[0],z[1],z[2],z[3],r[0],r[1],r[2],r[3])})}
function bkDrawAll(){bkInfo();var n=BK.pages.length,h="",S=PhotoBook.SIZES[BK.size],btn=function(i){return'<button type="button" data-p="'+i+'" aria-label="Edit page '+(i+1)+'"><canvas width="'+S.w+'" height="'+S.h+'"></canvas></button>'};
 h+='<div><div class="bk-sp one">'+btn(0)+'</div><div class="bk-nums"><span>Front</span></div></div>';
 for(var i=1;i<n;i+=2)h+=i===n-1?'<div><div class="bk-sp one">'+btn(i)+'</div><div class="bk-nums"><span>Back</span></div></div>':'<div><div class="bk-sp">'+btn(i)+btn(i+1)+'</div><div class="bk-nums"><span>'+(i+1)+"</span><span>"+(i+2)+"</span></div></div>";
 $("bkGrid").innerHTML=h;if(bkIo)bkIo.disconnect();bkIo=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){bkIo.unobserve(e.target);bkThumb(+e.target.dataset.p)}})},{rootMargin:"400px"});
 $("bkGrid").querySelectorAll("button").forEach(function(b){bkIo.observe(b);b.onclick=function(){bkOpen(+b.dataset.p)}})}
function bkThumb(i){var b=$("bkGrid").querySelector('[data-p="'+i+'"]'),p=BK&&BK.pages[i];if(!b||!p)return;var again=0;bkPaint(b.firstChild,p,Math.min(700,Math.round((b.clientWidth||170)*Math.min(2,devicePixelRatio||1))),false,function(){clearTimeout(again);again=setTimeout(function(){bkThumb(i)},30)})}

/* one page */
function bkOpen(i){bkAt=i;bkSel=-1;bkPage();if(!$("bkPg").open)$("bkPg").showModal();bkPage()}
var LABS={cover:["The names on the front","Date, or a smaller line"],end:["The closing words","Smaller line"],chapter:["Chapter name","Smaller line"],photos:["Words under the photos (optional)",""]};
function bkPage(){var p=BK.pages[bkAt],n=p.p.length,l=LABS[p.t],last=BK.pages.length-1;
 $("bkPgN").textContent=bkAt===0?"Front":"Page "+(bkAt+1)+" of "+BK.pages.length;$("bkPrev").disabled=bkAt===0;$("bkNext").disabled=bkAt===last;
 $("bkCl").textContent=l[0];$("bkW2").hidden=!l[1];if(document.activeElement!==$("bkC"))$("bkC").value=p.c||"";if(document.activeElement!==$("bkS"))$("bkS").value=p.s||"";
 var lays=p.t==="photos"?PhotoBook.FOR[n]||[]:p.t==="cover"?["cover","coverfull"]:[];$("bkLay").hidden=lays.length<2;
 $("bkLays").innerHTML=lays.map(function(k){return'<button type="button" class="chip" aria-pressed="'+(k===p.l)+'" data-l="'+k+'">'+esc(PhotoBook.NAMES[k])+"</button>"}).join("");
 $("bkLays").querySelectorAll("button").forEach(function(b){b.onclick=function(){p.l=b.dataset.l;bkSel=-1;bkTouch()}});
 $("bkSel").hidden=bkSel<0||!p.p[bkSel];$("bkAdd").hidden=n>=(p.t==="photos"?6:1);$("bkUp").hidden=$("bkDn").hidden=$("bkDel").hidden=p.t==="cover";$("bkUp").disabled=bkAt<=1;$("bkDn").disabled=bkAt===last;
 bkBigDraw();
 var S=PhotoBook.SIZES[BK.size],sl=PhotoBook.slots(p.l,S,n,!!p.c&&p.t==="photos");
 $("bkHits").innerHTML=p.p.slice(0,sl.length).map(function(q,i){var r=PhotoBook.place(p,sl[i],bkBy[q[0]]),x0=Math.max(0,r[0]),y0=Math.max(0,r[1]),x1=Math.min(S.w,r[0]+r[2]),y1=Math.min(S.h,r[1]+r[3]),c=function(v,t){return(v/t*100).toFixed(3)+"%"};
  return'<button type="button" class="bk-hit'+(i===bkSel?" on":"")+'" data-i="'+i+'" aria-label="Photo '+(i+1)+'" aria-pressed="'+(i===bkSel)+'" style="left:'+c(x0,S.w)+";top:"+c(y0,S.h)+";width:"+c(x1-x0,S.w)+";height:"+c(y1-y0,S.h)+'"></button>'}).join("");
 $("bkHits").querySelectorAll("button").forEach(bkDrag)}
function bkBigDraw(){var c=$("bkBig"),w=$("bkStage").clientWidth||600,t=0,at=bkAt;bkPaint(c,BK.pages[bkAt],Math.round(w*Math.min(2,devicePixelRatio||1)),true,function(){clearTimeout(t);t=setTimeout(function(){if(at===bkAt&&$("bkPg").open)bkBigDraw()},30)})}
function bkTouch(){bkSave();bkPage();bkThumb(bkAt)}
/* Tap to pick a photo; drag the picked one to move what shows of it. Arrow keys do the same. */
function bkDrag(b){var i=+b.dataset.i,q=BK.pages[bkAt].p[i],st=null;
 function move(dx,dy){var it=bkBy[q[0]],r=b.getBoundingClientRect(),z=PhotoBook.crop(it.w||3,it.h||2,r.width,r.height,.5,.5),sx=(it.w||3)-z[2],sy=(it.h||2)-z[3],k=z[2]/r.width;
  if(sx>1e-6)q[1]=Math.min(1,Math.max(0,q[1]-dx*k/sx));if(sy>1e-6)q[2]=Math.min(1,Math.max(0,q[2]-dy*k/sy))}
 b.onclick=function(){if(bkSel!==i){bkSel=i;bkPage();var f=$("bkHits").querySelector('[data-i="'+i+'"]');if(f)f.focus()}};
 b.onpointerdown=function(e){if(bkSel!==i)return;st=[e.clientX,e.clientY];try{b.setPointerCapture(e.pointerId)}catch(x){}};
 b.onpointermove=function(e){if(!st)return;move(e.clientX-st[0],e.clientY-st[1]);st=[e.clientX,e.clientY];bkBigDraw()};
 b.onpointerup=b.onpointercancel=function(){if(st){st=null;bkSave();bkThumb(bkAt)}};
 b.onkeydown=function(e){var d={ArrowLeft:[12,0],ArrowRight:[-12,0],ArrowUp:[0,12],ArrowDown:[0,-12]}[e.key];if(!d||bkSel!==i)return;e.preventDefault();e.stopPropagation();move(d[0],d[1]);bkBigDraw();bkSave();bkThumb(bkAt)}}
$("bkC").oninput=function(){var p=BK.pages[bkAt];if(this.value.trim())p.c=this.value;else delete p.c;bkTouch()};
$("bkS").oninput=function(){var p=BK.pages[bkAt];if(this.value.trim())p.s=this.value;else delete p.s;bkTouch()};
$("bkPrev").onclick=function(){if(bkAt>0)bkOpen(bkAt-1)};$("bkNext").onclick=function(){if(bkAt<BK.pages.length-1)bkOpen(bkAt+1)};$("bkDone").onclick=function(){$("bkPg").close()};
function bkMove(d){var a=BK.pages,j=bkAt+d;if(j<1||j>=a.length)return;a.splice(j,0,a.splice(bkAt,1)[0]);bkAt=j;bkSave();bkDrawAll();bkPage()}
$("bkUp").onclick=function(){bkMove(-1)};$("bkDn").onclick=function(){bkMove(1)};
$("bkDel").onclick=function(){if(BK.pages.length<3){toast("A book needs at least two pages");return}if(!confirm("Delete this page? The photos stay in your gallery."))return;BK.pages.splice(bkAt,1);bkAt=Math.min(bkAt,BK.pages.length-1);bkSel=-1;bkSave();bkDrawAll();bkPage()};
$("bkIns").onclick=function(){if(BK.pages.length>=120){toast("A book can have up to 120 pages");return}bkPicker(function(it){BK.pages.splice(bkAt+1,0,{t:"photos",l:"frame",p:[PhotoBook.put(it)]});bkAt++;bkRelay(BK.pages[bkAt]);bkSel=-1;bkSave();bkDrawAll();bkPage()})};
$("bkAdd").onclick=function(){var p=BK.pages[bkAt];bkPicker(function(it){p.p.push(PhotoBook.put(it));if(p.t==="photos")bkRelay(p);bkSel=-1;bkTouch()})};
$("bkSwap").onclick=function(){var p=BK.pages[bkAt],i=bkSel;bkPicker(function(it){p.p[i]=PhotoBook.put(it);bkTouch()})};
$("bkDrop").onclick=function(){var p=BK.pages[bkAt];if(p.t==="photos"&&p.p.length===1){toast("This is the page's only photo. Change it, or delete the page.");return}p.p.splice(bkSel,1);bkSel=-1;if(p.t==="photos")bkRelay(p);if(p.t==="cover"&&!p.p.length)p.l="cover";bkTouch()};
var bkPf="";function bkPicker(cb){var used={};BK.pages.forEach(function(p){p.p.forEach(function(q){used[q[0]]=1})});
 var ph=bkPhotos(),al=M.gallery.albums.filter(function(a){return ph.some(function(it){return it.a===a.id})});if(!al.some(function(a){return a.id===bkPf}))bkPf=(al[0]||{}).id||"";
 function draw(){$("bkPickA").innerHTML=al.map(function(a){return'<button type="button" class="chip" aria-pressed="'+(a.id===bkPf)+'" data-a="'+esc(a.id)+'">'+esc(a.name)+"</button>"}).join("");
  $("bkPickA").querySelectorAll("button").forEach(function(b){b.onclick=function(){bkPf=b.dataset.a;draw()}});
  $("bkPickG").innerHTML=ph.filter(function(it){return it.a===bkPf}).map(function(it){return'<div class="tile'+(used[it.i]?" in":"")+'"><button type="button" class="pk" data-i="'+esc(it.i)+'" aria-label="Use '+esc(it.n||"photo")+'"><img loading="lazy" alt="" src="'+esc(it.t)+'"></button></div>'}).join("");
  $("bkPickG").querySelectorAll(".pk").forEach(function(b){b.onclick=function(){$("bkPick").close();cb(bkBy[b.dataset.i])}})}
 draw();$("bkPick").showModal()}
$("bkPickX").onclick=function(){$("bkPick").close()};
/* the PDF */
var bkStop=false,bkBusy=false;
$("bkGet").onclick=function(){if(!M.book.unlocked){bkSend().then(function(){buy("book")});return}$("bkProg").hidden=true;$("bkGo").disabled=false;$("bkGo").textContent="Make the PDF";$("bkDl").showModal()};
$("bkNo").onclick=function(){$("bkDl").close()};$("bkDl").addEventListener("close",function(){bkStop=true});
$("bkGo").onclick=function(){if(bkBusy)return;bkBusy=true;bkStop=false;$("bkGo").disabled=true;$("bkProg").hidden=false;$("bkPb").style.width="0";$("bkPt").textContent="Starting…";
 var bleed=document.querySelector("input[name=bkB]:checked").value==="1";
 PhotoBook.make(BK,bkBy,{bleed:bleed,title:M.gallery.names,stopped:function(){return bkStop},onPage:function(i,n){$("bkPt").textContent="Page "+(i+1)+" of "+n;$("bkPb").style.width=Math.round(i/n*100)+"%"},
  /* One photo at a time, already shrunk to the size it is printed at. */
  get:function(it,r){return fetch(corsUrl(it.o||it.d)).then(function(x){if(!x.ok)throw new Error("HTTP "+x.status);return x.blob()}).then(function(b){var a=(it.w||3)/(it.h||2),h=Math.ceil(Math.max(r[3],r[2]/a)),w=Math.ceil(h*a);
   if(!it.o||!window.createImageBitmap)return loadBitmap(b);return createImageBitmap(b,{imageOrientation:"from-image",resizeWidth:w,resizeHeight:h,resizeQuality:"high"}).catch(function(){return loadBitmap(b)})})}})
 .then(function(r){$("bkPb").style.width="100%";$("bkPt").textContent="Done · "+fmtBytes(r.blob.size)+(r.failed?" · "+r.failed+" photo"+(r.failed>1?"s":"")+" couldn't be fetched, so check those pages and try again":"");saveBlob(r.blob,String(M.gallery.names).replace(/[^a-z0-9]+/gi,"-").replace(/^-+|-+$/g,"")+"-photo-book.pdf");$("bkGo").textContent="Make it again"})
 .catch(function(e){if(!bkStop)$("bkPt").textContent=e.message}).then(function(){bkBusy=false;$("bkGo").disabled=false})};
`;
