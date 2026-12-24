import "server-only";
import { trackingScript } from "@/lib/tracking";
import { esc, jsonScript, page } from "@/lib/photos/pages/shared";
import { FACE_JS } from "@/lib/photos/pages/faceJs";
import { BOOK_BODY, BOOK_CSS, BOOK_DIALOGS, BOOK_JS } from "@/lib/photos/pages/bookTab";

/** /p/<link>/manage: the couple's dashboard. The private key arrives after "#k=" (never sent to the server in the URL). */
export function manageHtml(o: { slug: string; names: string }) {
  const body = `
<div id="gate" class="gate" hidden><div class="card mini"><h1>${esc(o.names)}</h1><p class="hint">Sign in with the email you used for this gallery. We'll send a 6-digit code.</p>
 <div id="g1"><div class="field"><input id="gEmail" type="email" autocomplete="email" placeholder="you@example.com" aria-label="Email"></div><p class="err" id="gErr"></p><button class="btn btn-p" id="gSend" type="button">Send code</button></div>
 <div id="g2" hidden><p class="hint">Check your email for the code.</p><div class="field"><input id="gCode" inputmode="numeric" maxlength="6" placeholder="123456" autocomplete="one-time-code" aria-label="6-digit code"></div><p class="err" id="gErr2"></p><button class="btn btn-p" id="gVerify" type="button">Open dashboard</button></div>
</div></div>

<div id="app" hidden>
<header class="bar"><div class="w bar-in"><a class="logo" href="/photos"><img src="/icon.svg" alt="" width="26" height="26"></a>
 <div class="sp"><h1 id="tNames"></h1><p class="hint" id="tPlan"></p></div>
 <a class="btn btn-g btn-s" id="viewBtn" target="_blank" rel="noopener">View gallery</a></div>
 <nav class="w nav" role="tablist"><button type="button" data-tab="photos" aria-selected="true">Photos</button><button type="button" data-tab="people">People</button><button type="button" data-tab="book">Photo book</button><button type="button" data-tab="share">Share</button><button type="button" data-tab="settings">Settings</button><button type="button" data-tab="plan">Plan</button></nav>
</header>
<div class="w"><div id="notice" class="notice" hidden></div></div>

<main class="w">
<section id="tab-photos">
 <div class="card upl" id="drop">
  <div class="row"><div class="sp"><h2>Add photos & videos</h2><p class="hint" id="useText"></p></div></div>
  <div class="meter"><i id="useBar"></i></div><p class="hint" id="vidText"></p>
  <div class="row upl-row">
   <div class="field sp"><label for="upAlbum">Into album</label><select id="upAlbum"></select></div>
   <label class="chk" id="origWrap" hidden><input type="checkbox" id="upOrig"> Keep full-size originals</label>
  </div>
  <div class="row"><label class="btn btn-p" for="fileIn">Choose photos/videos</label><input id="fileIn" type="file" accept="image/*,video/mp4,video/quicktime,video/webm" multiple hidden><span class="hint hide-s">or drop them anywhere here</span></div>
  <div id="q" class="q" hidden><div class="row"><b id="qText" class="sp"></b><button class="btn btn-x" id="qStop" type="button">Stop</button></div><div class="meter"><i id="qBar"></i></div><p class="err" id="qErr"></p></div>
 </div>
 <div class="tools"><div class="chips" id="chips"></div><button class="btn btn-x" id="arrBtn" type="button" hidden>⇅ Arrange</button><button class="btn btn-x" id="fArr" type="button" hidden>👥 Arrange by person</button><button class="btn btn-x" id="fZip" type="button" hidden>⤓ Download their photos</button><button class="btn btn-x" id="selAll" type="button">Select all</button></div>
 <div class="selbar arrbar" id="arrbar" hidden><b class="sp">Drag photos into the order guests see<span class="hide-s"> (or use ‹ ›)</span></b>
  <button class="btn btn-s btn-g" id="arrDate" type="button">By date taken</button><button class="btn btn-x" id="arrCancel" type="button">Cancel</button><button class="btn btn-s btn-w" id="arrSave" type="button">Save order</button></div>
 <div class="selbar" id="selbar" hidden><b id="selN"></b><span class="sp"></span>
  <select id="moveTo" aria-label="Move to album"><option value="">Move to album…</option></select>
  <button class="btn btn-s btn-g" id="sApprove" type="button">Approve</button>
  <button class="btn btn-s btn-g" id="sHide" type="button">Hide</button>
  <button class="btn btn-s btn-g" id="sShow" type="button">Show</button>
  <button class="btn btn-s btn-g" id="sCover" type="button">Set as cover</button>
  <button class="btn btn-s btn-g" id="sAlbCover" type="button">Album cover</button>
  <button class="btn btn-s btn-g" id="sZip" type="button">⤓ Download</button>
  <button class="btn btn-s btn-g" id="sNot" type="button" hidden>Not this person</button>
  <button class="btn btn-s btn-g danger" id="sDel" type="button">Delete</button>
  <button class="btn btn-x" id="sClear" type="button">Clear</button></div>
 <div id="grid" class="grid"></div><p id="empty" class="hint empty" hidden>Nothing here yet.</p>
 <p class="hint tip">Tip: tap photos to select them, or ⤢ to see one big. Open an album and choose ⇅ Arrange to change the order. Esc clears the selection.</p>
</section>

<section id="tab-people" hidden>
 <div class="card" id="fOff">
  <h2>Sort your photos by face</h2>
  <p class="hint">Find everyone in your photos, see all the photos of one person, group an album by person, and download someone's photos in one go. Guests can also find their own photos with a selfie, if you allow it.</p>
  <p class="hint">Faces are found on the device doing the scan (yours, or your guests' phones). No photo or selfie is sent anywhere for this: only "face codes" (numbers) are saved with your gallery, and they're deleted with it, or any time you choose.</p>
  <div id="fUp" hidden><p><b>Face sorting comes with the Premium and Royal plans.</b></p><button class="btn btn-p" type="button" data-go="plan">See plans</button></div>
  <div id="fConsent" hidden><label class="chk"><input type="checkbox" id="fAgree"> The people in our photos are OK with us sorting them by face. We can delete this any time.</label>
   <button class="btn btn-p" id="fTurnOn" type="button">Turn on face sorting</button></div>
 </div>
 <div id="fOn" hidden>
  <div class="card">
   <div class="row"><div class="sp"><h2>People</h2><p class="hint" id="fStat"></p></div><button class="btn btn-p" id="fScan" type="button">Scan new photos</button></div>
   <p class="hint">Scanning happens in this browser, so a computer is faster than a phone. You can stop and carry on later; photos already scanned are kept.</p>
   <div id="fq" class="q" hidden><div class="row"><b id="fqText" class="sp"></b><button class="btn btn-x" id="fqStop" type="button">Stop</button></div><div class="meter"><i id="fqBar"></i></div><p class="err" id="fqErr"></p></div>
  </div>
  <div class="tools"><label class="chk sp" id="fAllW"><input type="checkbox" id="fAll"> Show everyone (also hidden people, and people in just one photo)</label><button class="btn btn-p btn-s" id="fMerge" type="button" hidden>Same person: put together</button></div>
  <div id="people" class="people"></div><p class="hint empty" id="fNone" hidden>No one here yet. Choose “Scan new photos” above.</p>
  <p class="hint tip">Tap someone to see their photos. Same person shown twice? Tick both and choose “Same person: put together”.</p>
  <div class="card">
   <h3>Face sorting settings</h3>
   <label class="chk"><input type="checkbox" id="fs-scanUploads"> Scan photos as I upload them (on my device)</label>
   <label class="chk"><input type="checkbox" id="fs-guestScan"> Guests' phones scan the photos they send</label><p class="hint" id="fsGuestNote" hidden>Turn on “Guests may add photos” in Settings for this to work.</p>
   <label class="chk"><input type="checkbox" id="fs-findMe"> Guests can find their photos with a selfie (“Find my photos” in your gallery)</label>
   <label class="chk"><input type="checkbox" id="fs-arrange"> Show “Arrange by person” in albums</label>
   <label class="chk"><input type="checkbox" id="fs-download"> Show “Download their photos” for each person</label>
   <div class="row fdanger"><button class="btn btn-g" id="fOffBtn" type="button">Turn off face sorting</button><button class="btn btn-g danger" id="fReset" type="button">Delete all face data</button></div>
  </div>
 </div>
</section>

${BOOK_BODY}
<section id="tab-share" hidden>
 <div class="two">
  <div class="card"><h2>Your gallery link</h2><p class="lnk" id="link"></p>
   <div class="row"><button class="btn btn-p btn-s" id="copyBtn" type="button">Copy link</button><a class="btn btn-w btn-s" id="waBtn" target="_blank" rel="noopener">Send on WhatsApp</a></div>
   <p class="hint" style="margin-top:14px">Your photographer can upload too: share this dashboard's address (it includes your private key) only with people you trust.</p>
   <button class="btn btn-g btn-s" id="copyManage" type="button">Copy dashboard link for photographer</button></div>
  <div class="card qr-card"><h2>QR code for the venue</h2><div id="qr" class="qr"></div><p class="hint">Print it on table cards or a standee. Guests scan and see the photos.</p>
   <button class="btn btn-g btn-s" id="qrDl" type="button">Download QR card</button></div>
 </div>
 <div class="card"><h2>Private PIN</h2><p class="hint" id="pinState"></p>
  <div class="row"><input id="pinIn" inputmode="numeric" maxlength="8" placeholder="4–8 digits" style="max-width:200px"><button class="btn btn-p btn-s" id="pinSave" type="button">Save PIN</button><button class="btn btn-x" id="pinOff" type="button">Remove PIN</button></div></div>
</section>

<section id="tab-settings" hidden>
 <div class="card"><h2>Details</h2>
  <div class="field"><label for="sNames">Names</label><input id="sNames" maxlength="80"></div>
  <div class="field"><label for="sDate">Wedding date</label><input id="sDate" type="date"></div>
  <div class="field"><label for="sMsg">Message to guests (optional)</label><textarea id="sMsg" rows="3" maxlength="600" placeholder="Thank you for being part of our day!"></textarea></div>
  <label class="chk"><input type="checkbox" id="sDl"> Guests can download photos</label>
  <label class="chk" id="sGuWrap"><input type="checkbox" id="sGu"> Guests can add their photos (you approve them)</label>
  <p class="err" id="sErr"></p><button class="btn btn-p" id="sSave" type="button">Save</button></div>
 <div class="card"><h2>Albums</h2><p class="hint">Rename, reorder or add albums. An album can be removed once it's empty.</p><div id="albList"></div>
  <div class="row"><input id="albNew" maxlength="40" placeholder="New album, e.g. Engagement" style="max-width:280px"><button class="btn btn-g btn-s" id="albAdd" type="button">Add</button></div>
  <p class="err" id="albErr"></p><button class="btn btn-p" id="albSave" type="button">Save albums</button></div>
</section>

<section id="tab-plan" hidden>
 <div class="card" id="planNow"></div>
 <div class="plans" id="plans"></div>
 <div class="card"><div class="row"><div class="field sp"><label for="coupon">Have a code?</label><input id="coupon" maxlength="30" placeholder="CODE" style="text-transform:uppercase"></div></div><p class="hint">It's applied when you choose a plan.</p></div>
</section>
</main>${BOOK_DIALOGS}
<dialog id="pv" class="pv" aria-label="Preview"><div class="pv-top"><div class="sp"><b id="pvName"></b><p class="hint" id="pvInfo"></p></div><button class="btn btn-x" type="button" id="pvClose" aria-label="Close">✕</button></div>
 <div class="pv-stage" id="pvStage"></div>
 <div class="pv-bot"><button class="btn btn-x" type="button" id="pvPrev" aria-label="Previous">‹ Prev</button><span class="sp"></span>
  <button class="btn btn-s btn-p" type="button" id="pvApprove">Approve</button><button class="btn btn-s btn-g" type="button" id="pvHide">Hide</button><button class="btn btn-s btn-g" type="button" id="pvShow">Show</button>
  <button class="btn btn-s btn-g" type="button" id="pvCover">Set as cover</button><button class="btn btn-s btn-g" type="button" id="pvAlbCover">Album cover</button><button class="btn btn-s btn-g danger" type="button" id="pvDel">Delete</button>
  <span class="sp"></span><button class="btn btn-x" type="button" id="pvNext" aria-label="Next">Next ›</button></div>
</dialog>
</div>`;

  const css = `
.gate{min-height:100vh;display:grid;place-items:center;padding:20px}.mini{max-width:420px;width:100%}.mini h1{font-size:36px;margin-bottom:8px}
.bar{background:var(--card);border-bottom:1px solid var(--line);position:sticky;top:0;z-index:10}
.bar-in{display:flex;align-items:center;gap:14px;padding-top:12px;padding-bottom:8px}.bar h1{font-size:28px}.bar .hint{margin:0}
.nav{display:flex;gap:4px;overflow-x:auto}.nav button{white-space:nowrap;border:0;background:none;font:600 16px Mukta,sans-serif;padding:10px 14px;border-bottom:3px solid transparent;cursor:pointer;color:var(--mut)}
.nav button:hover{color:var(--ink)}.nav button[aria-selected=true]{color:var(--sindoor);border-color:var(--sindoor)}
main{padding-top:20px;padding-bottom:80px}main .card{margin-bottom:16px}h2{font-size:28px;margin-bottom:6px}
.notice{background:#fff4dc;border:1px solid #f0d58a;border-radius:14px;padding:12px 16px;margin-top:14px}
.notice.bad{background:#fdecea;border-color:#e57373;color:#7a1424;font-weight:600}
html.emb .logo{display:none}html.emb .bar{top:0}
.meter{height:8px;background:var(--line);border-radius:99px;overflow:hidden;margin:6px 0 8px}.meter i{display:block;height:100%;width:0;background:var(--mehndi);transition:width .3s}
.meter i.warn{background:var(--marigold)}.meter i.full{background:var(--bad)}
.upl.drag{outline:3px dashed var(--sindoor);outline-offset:4px}.upl-row{align-items:flex-end;margin-top:6px}
.chk{display:flex;gap:8px;align-items:center;font-weight:400;margin:8px 0}.chk input{width:auto}
.q{margin-top:14px;border-top:1px solid var(--line);padding-top:12px}
.arrbar .btn-w{background:#fff;color:var(--ink)}
.grid.arr .tile{cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}.grid.arr .tile .pk{pointer-events:none}.grid.arr .tile img{-webkit-user-drag:none}
.grid.arr .tile .tick{display:none}.grid.arr .tile.drag{opacity:.55;outline:3px dashed var(--sindoor);outline-offset:-3px;cursor:grabbing}.grid.arr .tile:hover img{transform:none}
.tile .mv{position:absolute;bottom:6px;width:30px;height:30px;border-radius:50%;border:0;background:#fffe;color:var(--ink);font-size:18px;line-height:1;cursor:pointer;box-shadow:0 2px 6px #0004}
.tile .mv.l{left:6px}.tile .mv.r{right:6px}.tile .mv:disabled{opacity:.35}
.tile .lab .ac{background:var(--mehndi)}
.tools{display:flex;gap:8px;align-items:flex-start;margin:6px 0 12px}.tools .chips{flex:1;margin:0}.tools .btn-x{white-space:nowrap}
.chips{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 12px}.chip:hover{border-color:var(--sindoor)}.chip{border:1.5px solid var(--line);background:#fff;border-radius:999px;padding:4px 14px;font:500 15px Mukta,sans-serif;cursor:pointer;color:var(--ink)}
.chip[aria-pressed=true]{background:var(--sindoor);border-color:var(--sindoor);color:#fff}.chip.warn{border-color:var(--marigold)}
.selbar{position:sticky;top:calc(var(--bar-h,96px) + 8px);box-shadow:0 10px 30px -12px #0008;z-index:9;display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:var(--ink);color:#fff;padding:10px 14px;border-radius:16px;margin-bottom:12px}
.selbar select{width:auto;min-height:38px;padding:4px 34px 4px 14px;border-radius:999px;border-color:#fff;background:#fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' fill='none' stroke='%232b1a1c' stroke-width='2'/%3E%3C/svg%3E") no-repeat right 14px center;color:var(--ink);font-weight:500;font-size:15px;-webkit-appearance:none;appearance:none}
.selbar select:focus{border-color:var(--marigold)}
.selbar .btn-g{border-color:#ffffffb3;color:#fff}.selbar .btn-g:hover:not(:disabled){background:#ffffff1f;border-color:#fff}.selbar .btn-x{color:#fff}.selbar .danger{border-color:#ff8a80;color:#ffb4ab}.selbar .danger:hover:not(:disabled){background:#ff8a8026}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}
.tile{position:relative;aspect-ratio:1;border-radius:10px;overflow:hidden;background:#e9dcd6}
.tile .pk{display:block;width:100%;height:100%;border:0;padding:0;background:none;cursor:pointer}
.tile img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .2s}.tile:hover img{transform:scale(1.03)}
.tile .zoom{position:absolute;top:6px;right:6px;width:30px;height:30px;border-radius:50%;border:0;background:#000a;color:#fff;font-size:16px;cursor:pointer;opacity:0;transition:opacity .15s}
.tile:hover .zoom,.tile .zoom:focus-visible{opacity:1}@media (hover:none){.tile .zoom{opacity:1}}
.tile .tick{pointer-events:none}.tile .lab{pointer-events:none}.tile .tick{position:absolute;top:6px;left:6px;width:24px;height:24px;border-radius:50%;border:2px solid #fff;background:#0004}
.tile.on{outline:3px solid var(--sindoor);outline-offset:-3px}.tile.on .tick{background:var(--sindoor)}.tile.on .tick::after{content:"✓";color:#fff;font-size:14px;display:grid;place-items:center;height:100%}
.tile .lab{position:absolute;left:6px;bottom:6px;right:6px;display:flex;gap:4px;flex-wrap:wrap}.tile .lab span{background:#000b;color:#fff;font-size:12px;border-radius:6px;padding:0 6px}.tile .lab .rv{background:var(--marigold);color:var(--ink);font-weight:700}
.people{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}
.person{position:relative;background:#fff;border:1.5px solid var(--line);border-radius:16px;padding:12px 8px 8px;text-align:center}.person.on{border-color:var(--sindoor);box-shadow:0 0 0 2px var(--sindoor)}.person.hid{opacity:.55}
.person .pf{display:flex;flex-direction:column;align-items:center;gap:2px;width:100%;border:0;background:none;padding:0;cursor:pointer;font:inherit;color:inherit}
.person .av{width:96px;height:96px;border-radius:50%;background:#e9dcd6 no-repeat;display:block;margin-bottom:6px}
.person b{font-size:15px;line-height:1.2;word-break:break-word}.person small{color:var(--mut);font-size:13px}
.person .pck{position:absolute;top:6px;left:6px;margin:0}.person .pck input{width:20px;height:20px}
.person .pact{display:flex;gap:4px;justify-content:center;margin-top:6px}.person .pact .btn{padding:2px 8px;font-size:13px}
.fdanger{margin-top:12px;gap:8px;flex-wrap:wrap}
.tile.hid img{opacity:.35}.empty{text-align:center;padding:30px}.tip{margin-top:14px;text-align:center}
.pv{--pvh:68vh;max-width:min(1100px,96vw);background:#160c0e;color:#fff}.pv .hint{color:#d9c6c2;margin:0}.pv .btn-x{color:#fff}
.pv .btn-g{border-color:#ffffffb3;color:#fff}.pv .btn-g:hover:not(:disabled){background:#ffffff1f}.pv .danger{border-color:#ff8a80;color:#ffb4ab}
.pv-top,.pv-bot{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:12px 16px}
.pv-stage{display:grid;place-items:center;background:#000;min-height:40vh}.pv-stage img,.pv-stage video{max-width:100%;max-height:var(--pvh);display:block}
.pv-stage iframe{width:100%;aspect-ratio:16/9;border:0}
.two{display:grid;grid-template-columns:1.2fr .8fr;gap:16px}@media (max-width:820px){.two{grid-template-columns:1fr}}
.lnk{font-weight:600;word-break:break-all;background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 12px}
.qr{background:#fff;border-radius:14px;padding:14px;display:grid;place-items:center;margin:8px 0}.qr svg{width:200px;height:200px}
.alb{display:flex;gap:6px;align-items:center;margin-bottom:8px}.alb input{flex:1}.alb .n{font-size:14px;color:var(--mut);min-width:70px}
.plans{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-bottom:16px}@media (max-width:900px){.plans{grid-template-columns:1fr}}
.plan{background:#fff;border:1.5px solid var(--line);border-radius:20px;padding:20px;display:flex;flex-direction:column}.plan.cur{border-color:var(--mehndi)}
.plan h3{font-size:28px}.plan .price{font-size:28px;font-weight:700;margin:4px 0}.plan ul{padding-left:18px;font-size:15px;flex:1}
@media (max-width:640px){.hide-s{display:none}.arrbar .sp{flex-basis:100%}.arrbar .btn{flex:1 1 auto;padding-left:10px;padding-right:10px}.bar h1{font-size:22px}.tools{flex-direction:column}.pv{--pvh:min(60vh,calc(100vh - 300px))}.pv-bot{row-gap:6px}.pv-bot .btn-x{padding:0 6px}.pv-bot .sp{display:none}.pv-bot .sp:first-of-type{display:block;order:1;flex-basis:100%;height:0}.pv-bot .btn-s{order:2;flex:1 1 auto}#pvNext{margin-left:auto}}
`;

  const js = `
var SLUG=${jsonScript(o.slug)},TK="pt-photos:"+SLUG,token="",M=null,filter="all",sel=new Set(),albEdit=[],stop=false,EMB=false;
/* Inside the wedding planner's Photos page (#em=1) the key is a short-lived pass: it isn't kept, and when it runs out the planner sends a new one. */
(function(){var f=location.hash.match(/[#&]f=(review|hidden)\\b/);if(f)filter=f[1];var h=location.hash.match(/k=([a-f0-9]{16,64})/);EMB=/(^|[#&])em=1/.test(location.hash)&&window.parent!==window;if(EMB)document.documentElement.classList.add("emb");
 if(h){token=h[1];if(!EMB)lsSet(TK,token);history.replaceState(null,"",location.pathname+location.search)}else token=lsGet(TK)||""})();
window.PTReviewProof=function(){return token?{"x-review-slug":SLUG,"x-edit-token":token}:null};
function tell(t,d){if(EMB)try{window.parent.postMessage({type:"pt-photos-"+t,slug:SLUG,data:d||null},location.origin)}catch(e){}}
window.addEventListener("message",function(e){if(!EMB||e.origin!==location.origin||!e.data)return;
 if(e.data.type==="pt-photos-key"&&e.data.key){token=e.data.key;boot()}
 else if(e.data.type==="pt-photos-tab"&&M&&/^(photos|people|book|share|settings|plan)$/.test(e.data.tab))tab(e.data.tab)});
function A(p,body){return api("manage/"+encodeURIComponent(SLUG)+(p?"/"+p:""),{headers:{"x-edit-token":token},body:body})}
function boot(){if(!token){if(EMB)tell("pass");else gate();return}A("").then(function(r){M=r;$("gate").hidden=true;$("app").hidden=false;render();tell("changed",{plan:r.gallery.plan,paid:r.gallery.paid,photos:r.usage.photos,expiresAt:r.gallery.expiresAt,online:r.gallery.online})}).catch(function(e){if(e.status===403){if(EMB){token="";tell("pass");return}lsDel(TK);token="";gate()}else toast(e.message)})}
function gate(){$("gate").hidden=false;$("app").hidden=true;$("gEmail").focus()}
function barH(){var b=document.querySelector(".bar");if(b)document.documentElement.style.setProperty("--bar-h",b.offsetHeight+"px")}addEventListener("resize",barH);
$("gSend").onclick=function(){$("gErr").textContent="";api("auth/start",{body:{email:$("gEmail").value}}).then(function(r){$("g1").hidden=true;$("g2").hidden=false;if(r.devCode)$("gCode").value=r.devCode;$("gCode").focus()}).catch(function(e){$("gErr").textContent=e.message})};
$("gEmail").onkeydown=function(e){if(e.key==="Enter")$("gSend").click()};
$("gCode").onkeydown=function(e){if(e.key==="Enter")$("gVerify").click()};$("gCode").oninput=function(){if(/^\\d{6}$/.test($("gCode").value.trim()))$("gVerify").click()};
$("gVerify").onclick=function(){$("gErr2").textContent="";api("auth/verify",{body:{email:$("gEmail").value,code:$("gCode").value}}).then(function(r){r.galleries.forEach(function(g){lsSet("pt-photos:"+g.slug,g.token)});
 var mine=r.galleries.find(function(g){return g.slug===SLUG});if(mine){token=mine.token;boot()}else if(r.galleries[0]){location.href="/p/"+r.galleries[0].slug+"/manage"}else $("gErr2").textContent="This email has no gallery."}).catch(function(e){$("gErr2").textContent=e.message})};

document.querySelectorAll(".nav button").forEach(function(b){b.onclick=function(){document.querySelectorAll(".nav button").forEach(function(x){x.setAttribute("aria-selected",x===b)});
 ["photos","people","book","share","settings","plan"].forEach(function(t){$("tab-"+t).hidden=t!==b.dataset.tab});if(b.dataset.tab==="share")drawQr();if(b.dataset.tab==="people")peopleTab();if(b.dataset.tab==="book")bookTab()}});
function tab(t){document.querySelector('.nav button[data-tab="'+t+'"]').click()}

function fmtDay(d){return new Date(d).toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric"})}
function render(){var g=M.gallery,p=M.plan,u=M.usage;/* null = no limit */if(p.maxPhotos===null)p.maxPhotos=Infinity;if(p.videoGb===null)p.videoGb=Infinity;$("tNames").textContent=g.names;document.title=g.names+" · Gallery dashboard";
 var until=g.expiresAt?new Date(g.expiresAt).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}):"";
 $("tPlan").textContent=p.name+" plan"+(until?(g.online?" · online until ":" · expired on ")+until:"");$("viewBtn").href="/p/"+g.slug;
 var days=g.expiresAt?Math.ceil((new Date(g.expiresAt)-Date.now())/864e5):999;
 var free=M.plans.find(function(x){return x.id==="free"})||p,notStarted=!g.paid&&!g.expiresAt;
 $("notice").hidden=!( !g.online || days<=14 || !g.paid);$("notice").classList.toggle("bad",!g.online);
 $("notice").innerHTML=!g.online?(g.deleteAt?'Your gallery is offline for guests, and <u>your photos will be deleted forever on '+fmtDay(g.deleteAt)+'</u>. <a href="#" data-go="plan">'+(g.paid?"Renew now":"Upgrade now")+"</a> to keep every photo.":'Your gallery is offline for guests. <a href="#" data-go="plan">'+(g.paid?"Renew it":"Choose a plan")+"</a> to bring it back.")
  :notStarted?'You are on the Free plan: up to '+p.maxPhotos.toLocaleString("en-IN")+' photos. Your '+free.freeDays+' free days start when you add your first photo. <a href="#" data-go="plan">See plans</a> (upgrade any time)'
  :days<=14?"Your gallery goes offline in "+days+' day'+(days===1?"":"s")+'. <a href="#" data-go="plan">'+(g.paid?"Renew":"Choose a plan")+"</a>"
  :'You are on the Free plan ('+p.maxPhotos+' photos, '+days+' days left). <a href="#" data-go="plan">Upgrade any time</a>';
 $("notice").querySelectorAll("[data-go]").forEach(function(a){a.onclick=function(e){e.preventDefault();tab(a.dataset.go)}});
 $("useText").textContent=u.photos.toLocaleString("en-IN")+" of "+p.maxPhotos.toLocaleString("en-IN")+" photos used";var pct=u.photos/p.maxPhotos*100;$("useBar").style.width=Math.min(100,pct)+"%";$("useBar").className=pct>=100?"full":pct>=85?"warn":"";
 $("vidText").textContent=p.videoGb>0?"Video: "+fmtBytes(u.videoBytes)+" of "+(p.videoGb===Infinity?"∞":p.videoGb)+" GB":"Videos: available on Premium and Royal";
 $("origWrap").hidden=!p.originals;
 var opts=g.albums.map(function(a){return '<option value="'+esc(a.id)+'">'+esc(a.name)+"</option>"}).join("");$("upAlbum").innerHTML=opts;$("moveTo").innerHTML='<option value="">Move to album…</option>'+opts;
 chips();grid();share();settings();plans();fRender();if(!$("tab-book").hidden)bookTab();barH()}

function chips(){var g=M.gallery,c={all:0,review:0,hidden:0};M.items.forEach(function(it){c.all++;c[it.a]=(c[it.a]||0)+1;if(it.s==="review")c.review++;if(it.s==="hidden")c.hidden++});
 var list=[["all","All",c.all]].concat(g.albums.map(function(a){return["a:"+a.id,a.name,c[a.id]||0]}));if(c.review)list.push(["review","To approve",c.review]);if(c.hidden)list.push(["hidden","Hidden",c.hidden]);
 if(/^p:/.test(filter)){var pp=personById(filter.slice(2));if(pp)list.splice(1,0,[filter,"👤 "+personName(pp),pp.items.length])}
 if(!list.some(function(x){return x[0]===filter}))filter="all";
 $("chips").innerHTML=list.map(function(x){return '<button type="button" class="chip'+(x[0]==="review"?" warn":"")+'" aria-pressed="'+(filter===x[0])+'" data-f="'+esc(x[0])+'">'+esc(x[1])+" ("+x[2]+")</button>"}).join("");
 $("chips").querySelectorAll(".chip").forEach(function(b){b.onclick=function(){filter=b.dataset.f;arr=null;sel.clear();chips();grid()}})}
function shown(){return M.items.filter(function(it){return filter==="all"||(filter==="review"?it.s==="review":filter==="hidden"?it.s==="hidden":/^p:/.test(filter)?inPerson(filter.slice(2),it.i):"a:"+it.a===filter)})}
function albumOf(id){return M.gallery.albums.find(function(a){return a.id===id})||{}}
function grid(){var list=shown(),albName={};M.gallery.albums.forEach(function(a){albName[a.id]=a.name});
 if(arr){var byId={};list.forEach(function(it){byId[it.i]=it});list=arr.map(function(i){return byId[i]}).filter(Boolean)}
 $("grid").classList.toggle("arr",!!arr);$("arrbar").hidden=!arr;$("arrBtn").hidden=!!arr||!/^a:/.test(filter)||list.length<2;
 $("fArr").hidden=$("arrBtn").hidden||!fOn()||!M.faces.arrange||!list.some(function(it){return it.f>0});$("fZip").hidden=!!arr||!/^p:/.test(filter)||!fOn()||!M.faces.download||!list.length;
 $("grid").innerHTML=list.map(function(it,k){var lab=[];if(it.k==="video")lab.push(it.e?"▶ video (HD)":"▶ video");if(it.s==="review")lab.push("!from "+(it.g||"a guest"));if(it.s==="hidden")lab.push("hidden");if(M.gallery.cover===it.i)lab.push("cover");if(albumOf(it.a).cover===it.i)lab.push("^album cover");
  var nm=(it.n||(it.k==="video"?"Video":"Photo"))+(filter==="all"&&albName[it.a]?" · "+albName[it.a]:"");
  return '<div class="tile'+(sel.has(it.i)?" on":"")+(it.s==="hidden"?" hid":"")+'" data-i="'+esc(it.i)+'"><button type="button" class="pk" aria-pressed="'+sel.has(it.i)+'" title="'+esc(nm)+'" aria-label="Select '+esc(nm)+'"><img loading="lazy" alt="" src="'+esc(it.t)+'"></button><span class="tick"></span>'
   +(arr?'<button type="button" class="mv l" aria-label="Move earlier"'+(k===0?" disabled":"")+'>‹</button><button type="button" class="mv r" aria-label="Move later"'+(k===list.length-1?" disabled":"")+'>›</button>'
     :'<button type="button" class="zoom" aria-label="Preview '+esc(nm)+'">⤢</button><span class="lab">'+lab.map(function(l){return l[0]==="!"?'<span class="rv">'+esc(l.slice(1))+"</span>":l[0]==="^"?'<span class="ac">'+esc(l.slice(1))+"</span>":"<span>"+esc(l)+"</span>"}).join("")+"</span>")+"</div>"}).join("");
 if(arr){$("grid").querySelectorAll(".mv").forEach(function(b){b.onclick=function(){var i=b.closest(".tile").dataset.i,k=arr.indexOf(i),to=k+(b.classList.contains("l")?-1:1);if(to<0||to>=arr.length)return;arr.splice(k,1);arr.splice(to,0,i);grid();var f=$("grid").querySelector('.tile[data-i="'+i+'"] .mv.'+(b.classList.contains("l")?"l":"r"));if(f&&!f.disabled)f.focus()}});$("empty").hidden=list.length>0;$("selAll").hidden=true;$("selbar").hidden=true;return}
 $("empty").hidden=list.length>0;
 $("grid").querySelectorAll(".tile").forEach(function(t){var i=t.dataset.i,b=t.querySelector(".pk");
  b.onclick=function(){if(sel.has(i))sel.delete(i);else sel.add(i);var on=sel.has(i);t.classList.toggle("on",on);b.setAttribute("aria-pressed",on);selbar()};
  t.querySelector(".zoom").onclick=function(){preview(i)}});selbar()}
function selbar(){var vis=shown();$("selAll").textContent=vis.length&&vis.every(function(it){return sel.has(it.i)})?"Select none":"Select all";$("selAll").hidden=!vis.length;
 $("selbar").hidden=!sel.size;$("selN").textContent=sel.size+" selected";var its=M.items.filter(function(it){return sel.has(it.i)});
 $("sApprove").hidden=!its.some(function(it){return it.s==="review"});$("sHide").hidden=!its.some(function(it){return it.s==="ready"});$("sShow").hidden=!its.some(function(it){return it.s==="hidden"});
 $("sCover").hidden=!(its.length===1&&its[0].k==="photo");$("sAlbCover").hidden=!(its.length===1&&its[0].k==="photo"&&albumOf(its[0].a).cover!==its[0].i);
 $("sZip").hidden=!its.some(function(it){return it.k==="photo"});$("sNot").hidden=!/^p:/.test(filter)}
var DONE={order:"Order saved",approve:"Approved",hide:"Hidden from guests",show:"Shown to guests",delete:"Deleted",move:"Moved"};
function act(action,extra,only){var ids=only||Array.from(sel);var body={action:action,ids:ids};for(var k in extra||{})body[k]=extra[k];
 return A("items",body).then(function(){ids.forEach(function(i){sel.delete(i)});return A("")}).then(function(r){M=r;render();toast((DONE[action]||"Done")+(ids.length>1?" · "+ids.length+" items":""))}).catch(function(e){toast(e.message)})}
$("selAll").onclick=function(){var vis=shown(),all=vis.every(function(it){return sel.has(it.i)});vis.forEach(function(it){if(all)sel.delete(it.i);else sel.add(it.i)});grid()};
addEventListener("keydown",function(e){if(e.key==="Escape"&&arr&&!document.querySelector("dialog[open]")){arr=null;grid();return}if(e.key==="Escape"&&sel.size&&!$("pv").open&&!document.querySelector("dialog[open]")){sel.clear();grid()}});
$("sApprove").onclick=function(){act("approve")};$("sHide").onclick=function(){act("hide")};$("sShow").onclick=function(){act("show")};
$("sDel").onclick=function(){if(confirm("Delete "+sel.size+" item"+(sel.size>1?"s":"")+" for good?"))act("delete")};
$("sClear").onclick=function(){sel.clear();grid()};
$("moveTo").onchange=function(){var a=$("moveTo").value;$("moveTo").value="";if(a)act("move",{album:a})};
function setCover(id){return A("settings",{cover:id}).then(function(){M.gallery.cover=id;sel.clear();grid();toast("Cover photo set")}).catch(function(e){toast(e.message)})}
$("sCover").onclick=function(){setCover(Array.from(sel)[0])};
/* The photo guests see on an album's tab. */
function setAlbumCover(id){var it=M.items.find(function(x){return x.i===id});if(!it)return Promise.resolve();
 return A("settings",{albumCover:{album:it.a,item:id}}).then(function(){albumOf(it.a).cover=id;sel.clear();grid();toast("Cover set for "+(albumOf(it.a).name||"the album"))}).catch(function(e){toast(e.message)})}
$("sAlbCover").onclick=function(){setAlbumCover(Array.from(sel)[0])};
/* Download the selected photos (full-size originals when kept) as a ZIP, with their own file names. */
$("sZip").onclick=function(){zipItems(M.items.filter(function(it){return sel.has(it.i)}),M.gallery.names+"-photos")};
function zipItems(its,title){var photos=its.filter(function(it){return it.k==="photo"}),used={};
 var files=photos.map(function(it,k){var u=it.o||it.d,m=String(u).split("?")[0].match(/\\.([a-z0-9]{2,4})$/i),ext=m?m[1].toLowerCase():"jpg";
  var base=String(it.n||"photo-"+(k+1)).replace(/\\.[a-z0-9]{2,4}$/i,"").replace(/[\\/:*?"<>|]+/g,"-").slice(0,80)||"photo",nm=base+"."+ext,n=2;while(used[nm])nm=base+"-"+(n++)+"."+ext;used[nm]=1;return{url:u,name:nm}});
 var vids=its.length-photos.length;zipDownload(files,String(title).replace(/[^a-z0-9]+/gi,"-"),vids?vids+" video"+(vids>1?"s":"")+" not included":"")}

/* ---------- arrange: drag photos (mouse or finger) into the order guests see ---------- */
var arr=null;
$("arrBtn").onclick=function(){var list=shown();if(list.length>2000){toast("This album is too big to arrange by hand. Split it into smaller albums first.");return}sel.clear();arr=list.map(function(it){return it.i});grid()};
$("arrCancel").onclick=function(){arr=null;grid()};
$("arrSave").onclick=function(){var ids=arr;$("arrSave").disabled=true;act("order",null,ids).then(function(){arr=null;$("arrSave").disabled=false;grid()})};
$("arrDate").onclick=function(){if(!confirm("Put this album back in the order the photos were taken?"))return;var ids=arr;A("items",{action:"order",ids:ids,reset:true}).then(function(){return A("")}).then(function(r){M=r;arr=null;render();toast("Sorted by date taken")}).catch(function(e){toast(e.message)})};
(function(){var g=$("grid"),drag=null,sx=0,sy=0,moved=false,py=0,tick=null;
 function scroll(){if(!drag||!moved)return;var h=innerHeight;if(py<90)scrollBy(0,-14);else if(py>h-90)scrollBy(0,14)}
 g.addEventListener("pointerdown",function(e){if(!arr||e.button>0||e.target.closest(".mv"))return;var t=e.target.closest(".tile");if(!t)return;drag=t;sx=e.clientX;sy=e.clientY;moved=false;try{t.setPointerCapture(e.pointerId)}catch(er){}e.preventDefault()});
 g.addEventListener("pointermove",function(e){if(!drag)return;py=e.clientY;if(!moved){if(Math.abs(e.clientX-sx)+Math.abs(e.clientY-sy)<8)return;moved=true;drag.classList.add("drag");tick=setInterval(scroll,16)}
  drag.style.visibility="hidden";var over=document.elementFromPoint(e.clientX,e.clientY);drag.style.visibility="";
  var t=over&&over.closest?over.closest(".tile"):null;if(!t||t===drag||t.parentNode!==g)return;var r=t.getBoundingClientRect();g.insertBefore(drag,e.clientX>r.left+r.width/2?t.nextSibling:t)});
 function up(){if(!drag)return;clearInterval(tick);drag.classList.remove("drag");var was=moved;drag=null;if(was){arr=[].map.call(g.querySelectorAll(".tile"),function(t){return t.dataset.i});grid()}}
 g.addEventListener("pointerup",up);g.addEventListener("pointercancel",up)})();

/* ---------- preview: one photo or video, big, with quick actions ---------- */
var pvId=null;
function preview(id){pvId=id;var list=shown(),k=list.findIndex(function(x){return x.i===id}),it=list[k];if(!it){$("pv").close();return}
 var albName={};M.gallery.albums.forEach(function(a){albName[a.id]=a.name});
 $("pvName").textContent=it.n||(it.k==="video"?"Video":"Photo");
 $("pvInfo").textContent=[albName[it.a]||"",it.s==="review"?"from "+(it.g||"a guest")+", waiting for you":it.s==="hidden"?"hidden from guests":"",it.b?fmtBytes(it.b):"",M.gallery.cover===it.i?"cover photo":""].filter(Boolean).join(" · ");
 var st=$("pvStage");st.innerHTML="";
 if(it.k==="video"){if(it.e)st.innerHTML='<iframe src="'+esc(it.e)+'" allow="autoplay;fullscreen" allowfullscreen></iframe>';else{var v=document.createElement("video");v.controls=true;v.playsInline=true;v.poster=it.t;v.src=it.v||"";st.appendChild(v)}}
 else{var im=document.createElement("img");im.alt="";im.src=it.t||it.d;
  if(it.w&&it.h){im.style.aspectRatio=it.w+"/"+it.h;im.style.width="min(100%,calc(var(--pvh) * "+(it.w/it.h).toFixed(4)+"),"+it.w+"px)"}
  if(it.d&&it.d!==it.t){var full=new Image();full.onload=function(){if(pvId===id)im.src=it.d};full.src=it.d}st.appendChild(im)}
 [list[k-1],list[k+1]].forEach(function(n){if(n&&n.k==="photo"&&n.d)(new Image()).src=n.d});
 $("pvApprove").hidden=it.s!=="review";$("pvHide").hidden=it.s!=="ready";$("pvShow").hidden=it.s!=="hidden";$("pvCover").hidden=it.k!=="photo"||M.gallery.cover===it.i;$("pvAlbCover").hidden=it.k!=="photo"||albumOf(it.a).cover===it.i;
 $("pvPrev").disabled=k<=0;$("pvNext").disabled=k>=list.length-1;if(!$("pv").open)$("pv").showModal()}
function pvStep(d){var list=shown(),k=list.findIndex(function(x){return x.i===pvId});if(list[k+d])preview(list[k+d].i)}
/* After an action the item may leave this filter (e.g. approved from "To approve"): show the next one, or close. */
function pvAfter(action){var list=shown(),k=list.findIndex(function(x){return x.i===pvId}),nextId=(list[k+1]||list[k-1]||{}).i;
 return act(action,null,[pvId]).then(function(){var still=shown().some(function(x){return x.i===pvId});if(still)preview(pvId);else if(nextId&&shown().some(function(x){return x.i===nextId}))preview(nextId);else $("pv").close()})}
$("pvPrev").onclick=function(){pvStep(-1)};$("pvNext").onclick=function(){pvStep(1)};$("pvClose").onclick=function(){$("pv").close()};
$("pv").addEventListener("close",function(){$("pvStage").innerHTML="";pvId=null});
$("pv").addEventListener("keydown",function(e){if(e.key==="ArrowRight")pvStep(1);if(e.key==="ArrowLeft")pvStep(-1)});
$("pvApprove").onclick=function(){pvAfter("approve")};$("pvHide").onclick=function(){pvAfter("hide")};$("pvShow").onclick=function(){pvAfter("show")};
$("pvDel").onclick=function(){if(confirm("Delete this for good?"))pvAfter("delete")};
$("pvCover").onclick=function(){var id=pvId;setCover(id).then(function(){preview(id)})};
$("pvAlbCover").onclick=function(){var id=pvId;setAlbumCover(id).then(function(){preview(id)})};

/* ---------- uploading ---------- */
var queue=[],busy=false,doneN=0,totalN=0,failN=0;
$("fileIn").onchange=function(){enqueue([].slice.call($("fileIn").files));$("fileIn").value=""};
(function(){var d=$("drop");["dragenter","dragover"].forEach(function(t){document.addEventListener(t,function(e){e.preventDefault();d.classList.add("drag")})});
 ["dragleave","drop"].forEach(function(t){document.addEventListener(t,function(e){e.preventDefault();if(t==="drop"||e.target===document.documentElement)d.classList.remove("drag")})});
 document.addEventListener("drop",function(e){if(e.dataTransfer&&e.dataTransfer.files.length)enqueue([].slice.call(e.dataTransfer.files))})})();
function enqueue(files){if(!M.gallery.online){toast("Your gallery has expired. Renew it to add photos.");tab("plan");return}
 var album=$("upAlbum").value,orig=$("upOrig").checked&&M.plan.originals,skipped=0;
 files.forEach(function(f){var vid=/^video\\//.test(f.type),img=/^image\\//.test(f.type)||/\\.(heic|heif)$/i.test(f.name);
  if(vid&&M.plan.videoGb<=0){skipped++;return}if(!vid&&!img){skipped++;return}queue.push({f:f,vid:vid,album:album,orig:orig})});
 if(skipped)toast(skipped+" file"+(skipped>1?"s":"")+" skipped"+(M.plan.videoGb<=0?" (videos need Premium or Royal)":""));
 if(faceAuto())faceLoad(false).catch(function(){});
 totalN+=files.length-skipped;stop=false;$("q").hidden=false;$("qErr").textContent="";if(!busy)pump()}
function prog(extra){$("qText").textContent=busy?"Uploading "+Math.min(doneN+1,totalN)+" of "+totalN+(extra?" · "+extra:""):"Uploaded "+doneN+" of "+totalN+(failN?" · "+failN+" failed":"");$("qBar").style.width=(totalN?doneN/totalN*100:0)+"%"}
$("qStop").onclick=function(){stop=true;queue=[];toast("Stopped after the current files")};
function pump(){if(stop||!queue.length){busy=false;prog();if(doneN)A("").then(function(r){M=r;render()});return}busy=true;
 var vids=queue.filter(function(x){return x.vid});var batch=vids.length&&queue[0].vid?[queue.shift()]:queue.splice(0,Math.min(8,queue.length)).filter(function(x){if(x.vid){queue.unshift(x);return false}return true});
 prog("preparing");
 Promise.all(batch.map(function(x){return(x.vid?prepVideo(x.f).then(function(p){p.v=x.f;return p}):prepPhoto(x.f,x.orig)).then(function(p){p.x=x;if(!x.vid&&faceAuto())p.fp=faceFromBlob(p.d,false).catch(function(){return null});return p}).catch(function(e){failN++;$("qErr").textContent=e.message;return null})}))
 .then(function(ps){ps=ps.filter(Boolean);if(!ps.length)return;
  return A("upload",{files:ps.map(function(p){var x=p.x;return x.vid?{kind:"video",name:x.f.name,album:x.album,type:x.f.type||"video/mp4",v:x.f.size,t:p.t.size,w:p.w,h:p.h,dur:p.dur,takenAt:x.f.lastModified}
    :{kind:"photo",name:x.f.name,album:x.album,d:p.d.size,t:p.t.size,o:p.o?p.o.size:undefined,w:p.w,h:p.h,takenAt:x.f.lastModified}})})
  .then(function(r){var ids=[];return Promise.all(r.items.map(function(it,k){var p=ps[k];return Promise.all(it.puts.map(function(u){var blob=u.part==="v"?p.v:p[u.part];
    return putFile(u.url,blob,u.type,u.part==="v"?function(n){prog(Math.round(n/blob.size*100)+"% of "+fmtBytes(blob.size))}:null)})).then(function(){ids.push(it.id)}).catch(function(e){failN++;$("qErr").textContent=e.message})}))
   .then(function(){return ids.length?A("done",{ids:ids}):{done:[],failed:[]}}).then(function(d){doneN+=d.done.length;failN+=d.failed.length;return upFaces(d.done,r.items,ps)})})})
 .catch(function(e){$("qErr").textContent=e.message;if(e.status===402){stop=true;queue=[];tab("plan")}})
 .then(function(){prog();pump()})}

/* ---------- share ---------- */
function share(){var g=M.gallery;$("link").textContent=g.link;
 $("waBtn").href="https://wa.me/?text="+encodeURIComponent("Our wedding photos are here 💛 "+g.link+(g.hasPin?" (PIN: ask us)":""));
 $("pinState").textContent=g.hasPin?"A PIN is on. Guests type it once on each phone.":"No PIN: anyone with the link can see the photos.";$("pinOff").hidden=!g.hasPin}
$("copyBtn").onclick=function(){copyText(M.gallery.link,"Link copied")};
$("copyManage").onclick=function(){copyText(location.origin+"/p/"+SLUG+"/manage#k="+token,"Dashboard link copied. Share it only with your photographer.")};
var qrLoaded=false;function drawQr(){if(!M)return;if(!window.qrcode){if(!qrLoaded){qrLoaded=true;var s=document.createElement("script");s.src="/vendor/qrcode-generator-1.4.4.min.js";s.onload=drawQr;document.head.appendChild(s)}return}
 var q=qrcode(0,"M");q.addData(M.gallery.link);q.make();$("qr").innerHTML=q.createSvgTag(6,0)}
$("qrDl").onclick=function(){if(!window.qrcode)return;var q=qrcode(0,"H");q.addData(M.gallery.link);q.make();var n=q.getModuleCount(),c=document.createElement("canvas"),W=1200,H=1650;c.width=W;c.height=H;var x=c.getContext("2d");
 x.fillStyle="#fffaf8";x.fillRect(0,0,W,H);x.strokeStyle="#7a1424";x.lineWidth=10;x.strokeRect(40,40,W-80,H-80);x.fillStyle="#7a1424";x.textAlign="center";
 x.font="600 92px 'Cormorant Garamond', Georgia, serif";x.fillText(M.gallery.names,W/2,230);x.font="48px Mukta, sans-serif";x.fillStyle="#2b1a1c";x.fillText("Scan to see our wedding photos",W/2,320);
 var size=760,cell=size/n,ox=(W-size)/2,oy=420;x.fillStyle="#000";for(var r=0;r<n;r++)for(var k=0;k<n;k++)if(q.isDark(r,k))x.fillRect(ox+k*cell,oy+r*cell,Math.ceil(cell),Math.ceil(cell));
 x.font="40px Mukta, sans-serif";x.fillStyle="#6f5a58";x.fillText(M.gallery.link.replace(/^https?:\\/\\//,""),W/2,1300);if(M.gallery.hasPin){x.fillText("Ask the couple for the PIN",W/2,1370)}
 c.toBlob(function(b){var a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="wedding-photos-qr.png";a.click()},"image/png")};
$("pinSave").onclick=function(){A("settings",{pin:$("pinIn").value}).then(function(){$("pinIn").value="";M.gallery.hasPin=true;share();toast("PIN saved")}).catch(function(e){toast(e.message)})};
$("pinIn").onkeydown=function(e){if(e.key==="Enter")$("pinSave").click()};
$("pinOff").onclick=function(){A("settings",{pin:""}).then(function(){M.gallery.hasPin=false;share();toast("PIN removed")}).catch(function(e){toast(e.message)})};

/* ---------- settings ---------- */
function settings(){var g=M.gallery;$("sNames").value=g.names;$("sDate").value=g.weddingDate?g.weddingDate.slice(0,10):"";$("sMsg").value=g.message;$("sDl").checked=g.allowDownload;
 $("sGu").checked=g.guestUploads;$("sGu").disabled=!M.plan.guestUploads;$("sGuWrap").title=M.plan.guestUploads?"":"Premium and Royal";
 $("sGuWrap").lastChild.textContent=M.plan.guestUploads?" Guests can add their photos (you approve them)":" Guests can add their photos (Premium and Royal)";
 albEdit=g.albums.map(function(a){return{id:a.id,name:a.name}});albs()}
function albs(){var c={};M.items.forEach(function(it){c[it.a]=(c[it.a]||0)+1});
 $("albList").innerHTML=albEdit.map(function(a,i){return '<div class="alb"><input value="'+esc(a.name)+'" data-i="'+i+'" maxlength="40" aria-label="Album name"><span class="n">'+(c[a.id]||0)+' items</span><button class="btn btn-x" data-up="'+i+'" type="button" aria-label="Move up">↑</button><button class="btn btn-x" data-del="'+i+'" type="button" aria-label="Remove"'+(c[a.id]?" disabled":"")+'>✕</button></div>'}).join("");
 $("albList").querySelectorAll("input").forEach(function(inp){inp.oninput=function(){albEdit[+inp.dataset.i].name=inp.value}});
 $("albList").querySelectorAll("[data-up]").forEach(function(b){b.onclick=function(){var i=+b.dataset.up;if(i>0){var t=albEdit[i-1];albEdit[i-1]=albEdit[i];albEdit[i]=t;albs()}}});
 $("albList").querySelectorAll("[data-del]").forEach(function(b){b.onclick=function(){albEdit.splice(+b.dataset.del,1);albs()}})}
$("albNew").onkeydown=function(e){if(e.key==="Enter")$("albAdd").click()};
$("albAdd").onclick=function(){var n=$("albNew").value.trim();if(!n)return;albEdit.push({id:"",name:n});$("albNew").value="";albs()};
$("albSave").onclick=function(){$("albErr").textContent="";A("settings",{albums:albEdit}).then(function(){return A("")}).then(function(r){M=r;render();toast("Albums saved")}).catch(function(e){$("albErr").textContent=e.message})};
$("sSave").onclick=function(){$("sErr").textContent="";var body={names:$("sNames").value,weddingDate:$("sDate").value||null,message:$("sMsg").value,allowDownload:$("sDl").checked};if(M.plan.guestUploads)body.guestUploads=$("sGu").checked;
 A("settings",body).then(function(){return A("")}).then(function(r){M=r;render();toast("Saved")}).catch(function(e){$("sErr").textContent=e.message})};

/* ---------- plan ---------- */
function plans(){var g=M.gallery,p=M.plan,rank=["free","basic","premium","royal"];
 var until=g.expiresAt?new Date(g.expiresAt).toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric"}):"";
 $("planNow").innerHTML="<h2>"+esc(p.name)+" plan</h2><p>"+(g.online?"Online until ":"Went offline on ")+esc(until)+".</p>"+(g.paid?'<button class="btn btn-p btn-s" id="renewBtn" type="button">Add 1 more year · '+inr(M.renewalPrice)+"</button>":"");
 if(g.paid)$("renewBtn").onclick=function(){buy("renew")};
 $("plans").innerHTML=M.plans.filter(function(x){return x.id!=="free"}).map(function(x){var cur=x.id===p.id,lower=rank.indexOf(x.id)<rank.indexOf(p.id);
  var price=g.paid&&!cur&&!lower?Math.max(1,x.price-p.price):x.price;
  return '<div class="plan'+(cur?" cur":"")+'"><h3>'+esc(x.name)+'</h3><p class="price">'+inr(price)+(g.paid&&!cur&&!lower?' <small class="hint">to upgrade</small>':"")+'</p><p class="hint">'+esc(x.tagline)+"</p><ul>"+x.features.map(function(f){return"<li>"+esc(f)+"</li>"}).join("")+"</ul>"
   +(cur?'<p><b>Your plan</b></p>':lower?"":'<button class="btn btn-p" type="button" data-buy="'+esc(x.id)+'">'+(g.paid?"Upgrade":"Choose "+esc(x.name))+"</button>")+"</div>"}).join("");
 $("plans").querySelectorAll("[data-buy]").forEach(function(b){b.onclick=function(){buy(b.dataset.buy)}})}
function loadRzp(){return window.Razorpay?Promise.resolve():new Promise(function(res,rej){var s=document.createElement("script");s.src="https://checkout.razorpay.com/v1/checkout.js";s.onload=res;s.onerror=function(){rej(new Error("Couldn't load the payment window"))};document.body.appendChild(s)})}
function buy(plan){var coupon=$("coupon").value.trim();
 A("checkout",{plan:plan,coupon:coupon,email:M.gallery.email,phone:M.gallery.phone}).then(function(o){
  if(o.provider==="mock"){return A("verify",{}).then(paid)}
  return loadRzp().then(function(){return new Promise(function(res,rej){var r=new Razorpay(Object.assign({},o.clientData,{order_id:o.orderId,name:"Pandora Templates",theme:{color:"#7a1424"},handler:res,modal:{ondismiss:function(){rej(new Error("Payment cancelled"))}}}));r.open()})})
   .then(function(pay){return A("verify",pay)}).then(paid)}).catch(function(e){toast(e.message)})}
function paid(){toast("Payment received. Thank you!");return A("").then(function(r){M=r;render();tell("changed",{plan:r.gallery.plan,paid:true})})}

/* ---------- People: photos sorted by face. Faces are found in this browser (lib/photos/pages/faceJs.ts); only face codes are saved. ---------- */
var PEOPLE=null,fSel=new Set(),fScanning=false,fStopNow=false;
function fOn(){return!!(M&&M.faces&&M.faces.allowed&&M.faces.on)}
function faceAuto(){return fOn()&&M.faces.scanUploads}
function personById(id){return PEOPLE?PEOPLE.people.find(function(p){return p.id===id}):null}
function personName(p){if(!p)return"Someone";return p.name||"Person "+(PEOPLE.people.indexOf(p)+1)}
function inPerson(id,i){var p=personById(id);if(!p)return false;if(!p._s)p._s=new Set(p.items);return p._s.has(i)}
function itemById(i){return M.items.find(function(it){return it.i===i})}
function loadPeople(){return A("faces").then(function(r){PEOPLE=r;return r})}
function peopleTab(){fRender();if(!fOn())return;if(PEOPLE)peopleGrid();else{$("people").innerHTML='<p class="hint">Loading…</p>';loadPeople().then(peopleGrid).catch(function(e){toast(e.message)})}}
function fRender(){var f=M.faces||{},on=fOn();$("fOff").hidden=on;$("fOn").hidden=!on;$("fUp").hidden=!!f.allowed;$("fConsent").hidden=!f.allowed||on;
 ["scanUploads","guestScan","findMe","arrange","download"].forEach(function(k){$("fs-"+k).checked=!!f[k]});$("fsGuestNote").hidden=!f.guestScan||!!M.gallery.guestUploads;
 var photos=M.items.filter(function(it){return it.k==="photo"}),todo=photos.filter(function(it){return typeof it.f!=="number"}).length;
 $("fStat").textContent=photos.length?(photos.length-todo).toLocaleString("en-IN")+" of "+photos.length.toLocaleString("en-IN")+" photos scanned"+(PEOPLE?" · "+PEOPLE.people.length.toLocaleString("en-IN")+" people":""):"Add some photos first";
 if(!fScanning){$("fScan").textContent=todo?"Scan "+todo.toLocaleString("en-IN")+" new photo"+(todo>1?"s":""):"All photos scanned";$("fScan").disabled=!todo}}
function peopleGrid(){if(!PEOPLE)return;var all=$("fAll").checked,list=PEOPLE.people.filter(function(p){return all||(!p.hidden&&p.items.length>1)}),more=PEOPLE.people.length-list.length;
 $("fAllW").hidden=!all&&!more;$("fNone").hidden=list.length>0;
 if(!list.length&&PEOPLE.people.length)$("fNone").textContent="Only people in one photo so far. Tick “Show everyone” to see them, or scan more photos.";
 $("people").innerHTML=list.slice(0,600).map(function(p){var it=p.cover&&itemById(p.cover.i),st=it?faceCrop(it.t,p.cover.b,it.w,it.h,96):"",nm=personName(p);
  return '<div class="person'+(fSel.has(p.id)?" on":"")+(p.hidden?" hid":"")+'" data-p="'+esc(p.id)+'"><button type="button" class="pf" aria-label="Show the photos of '+esc(nm)+'"><span class="av" style="'+esc(st)+'"></span><b>'+esc(nm)+"</b><small>"+p.items.length.toLocaleString("en-IN")+" photo"+(p.items.length>1?"s":"")+"</small></button>"
   +'<label class="pck" title="Tick to put together with someone else"><input type="checkbox"'+(fSel.has(p.id)?" checked":"")+' aria-label="Tick '+esc(nm)+'"></label>'
   +'<div class="pact"><button type="button" class="btn btn-x" data-a="name">✎ Name</button><button type="button" class="btn btn-x" data-a="'+(p.hidden?"show":"hide")+'">'+(p.hidden?"Show":"Hide")+"</button></div></div>"}).join("")
  +(list.length>600?'<p class="hint">Showing the first 600.</p>':"");
 $("people").querySelectorAll(".person").forEach(function(c){var id=c.dataset.p,p=personById(id);
  c.querySelector(".pf").onclick=function(){openPerson(id)};
  c.querySelector("input").onchange=function(e){if(e.target.checked)fSel.add(id);else fSel.delete(id);c.classList.toggle("on",e.target.checked);fMergeBtn()};
  c.querySelector('[data-a="name"]').onclick=function(){var n=prompt("Name for this person (guests never see it)",p.name||"");if(n===null)return;peopleAct({action:"rename",id:id,name:n},"Name saved")};
  c.querySelector('[data-a="hide"],[data-a="show"]').onclick=function(e){var a=e.target.dataset.a;peopleAct({action:a,ids:[id]},a==="hide"?"Hidden from your People list":"Shown again")}});
 fMergeBtn();fRender()}
function fMergeBtn(){$("fMerge").hidden=fSel.size<2;$("fMerge").textContent="Same person: put "+fSel.size+" together"}
$("fAll").onchange=peopleGrid;
$("fMerge").onclick=function(){if(fSel.size<2)return;peopleAct({action:"merge",ids:Array.from(fSel)},"Put together")};
function peopleAct(body,msg){return A("people",body).then(loadPeople).then(function(){fSel.clear();peopleGrid();chips();grid();toast(msg)}).catch(function(e){toast(e.message)})}
function openPerson(id){filter="p:"+id;arr=null;sel.clear();tab("photos");chips();grid();scrollTo({top:0})}
$("sNot").onclick=function(){var id=filter.slice(2),p=personById(id);if(!p||!sel.size)return;
 if(!confirm("Take "+sel.size+" photo"+(sel.size>1?"s":"")+" out of "+personName(p)+"?"))return;peopleAct({action:"remove",id:id,items:Array.from(sel)},"Taken out of "+personName(p))};
$("fZip").onclick=function(){var p=personById(filter.slice(2));if(!p)return;zipItems(shown(),M.gallery.names+"-"+personName(p))};
/* Groups an album by person: each photo goes with its main person (the biggest face), people with the most photos first, photos without faces last. */
function byPerson(list){var rank={},main=PEOPLE.main||{},groups={},none=[];PEOPLE.people.forEach(function(p,k){rank[p.id]=p.hidden?1e6+k:k});
 list.forEach(function(it){var p=main[it.i];if(p!=null&&rank[p]!=null)(groups[p]=groups[p]||[]).push(it.i);else none.push(it.i)});
 return Object.keys(groups).sort(function(a,b){return rank[a]-rank[b]}).reduce(function(o,k){return o.concat(groups[k])},[]).concat(none)}
$("fArr").onclick=function(){var list=shown();if(list.length>2000){toast("This album is too big to arrange. Split it into smaller albums first.");return}
 (PEOPLE?Promise.resolve():loadPeople()).then(function(){sel.clear();arr=byPerson(list);grid();toast("Grouped by person. Check the order, then Save order.")}).catch(function(e){toast(e.message)})};
/* Faces of photos just uploaded (found while they uploaded). */
function upFaces(done,items,ps){var want={},waits=[];items.forEach(function(it,k){var p=ps[k];if(p&&p.fp&&done.indexOf(it.id)>=0)waits.push(p.fp.then(function(fs){if(fs)want[it.id]=fs}))});
 if(!waits.length)return null;prog("finding faces");return Promise.all(waits).then(function(){if(Object.keys(want).length)return A("faces",{items:want}).then(function(){if(PEOPLE)return loadPeople()})}).catch(function(){return null})}
/* Scan: every photo not scanned yet, one by one, straight from storage. Saved every 10 photos. */
function fProg(t,done,total){$("fq").hidden=false;$("fqText").textContent=t;$("fqBar").style.width=(total?done/total*100:0)+"%"}
$("fScan").onclick=function(){if(fScanning)return;var list=M.items.filter(function(it){return it.k==="photo"&&typeof it.f!=="number"&&(it.d||it.t)});if(!list.length){toast("Every photo is scanned");return}
 fScanning=true;fStopNow=false;$("fqErr").textContent="";$("fScan").disabled=true;$("fScan").textContent="Scanning…";var k=0,found=0,bad=0,buf={},n=0,total=list.length;
 fProg("Getting the face finder ready (about 14 MB, the first time only)…",0,total);
 function flush(){if(!n)return Promise.resolve();var b=buf;buf={};n=0;return A("faces",{items:b})}
 function step(){if(fStopNow||k>=list.length)return flush();var it=list[k++];
  fProg("Scanning "+k.toLocaleString("en-IN")+" of "+total.toLocaleString("en-IN")+" · "+found.toLocaleString("en-IN")+" faces found · keep this tab open",k-1,total);
  return faceFromUrl(it.d||it.t,false).then(function(fs){buf[it.i]=fs;n++;found+=fs.length},function(){bad++;if(bad===k&&bad>=5)throw new Error("Couldn't read your photos from storage. If this keeps happening, tell us: the storage's CORS settings need GET (see docs/photos/README.md).")})
   .then(function(){return n>=10?flush():null}).then(step)}
 faceLoad(false).then(step).then(function(){toast(fStopNow?"Stopped. Choose Scan to carry on later.":"Scan finished · "+found.toLocaleString("en-IN")+" faces found")},function(e){$("fqErr").textContent=e.message})
  .then(function(){fScanning=false;$("fq").hidden=!$("fqErr").textContent;return Promise.all([A("").then(function(r){M=r}),loadPeople()])}).then(function(){render();peopleGrid()}).catch(function(e){fScanning=false;toast(e.message)})};
$("fqStop").onclick=function(){fStopNow=true;$("fqText").textContent="Stopping after this photo…"};
addEventListener("beforeunload",function(e){if(fScanning){e.preventDefault();e.returnValue=""}});
function fSave(b,msg){return A("faces/settings",b).then(function(r){for(var k in r.settings)M.faces[k]=r.settings[k];fRender();grid();if(fOn())peopleTab();toast(msg)}).catch(function(e){fRender();toast(e.message)})}
$("fTurnOn").onclick=function(){if(!$("fAgree").checked){toast("Please tick the box first");return}fSave({on:true,consent:true},"Face sorting is on. Scan your photos to find everyone.")};
["scanUploads","guestScan","findMe","arrange","download"].forEach(function(k){$("fs-"+k).onchange=function(){var b={};b[k]=$("fs-"+k).checked;fSave(b,"Saved")}});
$("fOffBtn").onclick=function(){if(confirm("Turn off face sorting? Guests can't use “Find my photos” any more. The people found so far are kept, so you can turn it on again."))fSave({on:false},"Face sorting is off")};
$("fReset").onclick=function(){if(!confirm("Delete every face found in this gallery, and all names? Your photos stay. You can scan again later."))return;
 A("people",{action:"reset"}).then(function(){PEOPLE=null;fSel.clear();if(/^p:/.test(filter))filter="all";return A("")}).then(function(r){M=r;render();peopleTab();toast("All face data deleted")}).catch(function(e){toast(e.message)})};
$("tab-people").querySelectorAll("[data-go]").forEach(function(b){b.onclick=function(){tab(b.dataset.go)}});
boot();
`;

  return page({ title: `${o.names} · Gallery dashboard`, body, css: css + BOOK_CSS, js: FACE_JS + js + BOOK_JS, noindex: true, head: trackingScript("photos", { view: false }) + `<script src="/pt-review.js" data-product="photos" data-app="your photo gallery" data-auto defer></script>` });
}
