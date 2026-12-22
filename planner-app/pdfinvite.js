/* ---------- PDF Invites page: the PDF invite maker (/pdf-invites) inside the planner ----------
 * The invite as a PDF, one card per function, with buttons for directions, calendar and RSVP. It is the same invite as
 * the Wedding Invite page (same names, functions, families, plan and replies), so a reply sent from a PDF lands on the
 * family's guest rows like any other. The maker runs in the dock (see apps.js) with the invite editor's own pass.
 */
(function () {
  const grp = NAV.find(n => n[0] === 'Wedding apps');
  if (grp) grp[1].splice(grp[1].findIndex(x => x[0] === 'invite') + 1, 0, ['pdfinvite', '📄', 'PDF Invites']);
  const f = { k: 'pdfinvite', g: 'Wedding apps', icon: '📄', label: 'PDF invites', desc: 'Your invite as a PDF with a card for every function. Guests tap it for directions, their calendar and to RSVP, and each family gets only the functions they’re invited to.', def: 1, simple: 1 };
  FEATURES.push(f); FEAT[f.k] = f; ROUTE_FEAT[f.k] = f.k;
  MSG_HELP.invite += ' {pdf}';
})();

/** The maker's address: the invite editor's short-lived key opens it too. */
const pdfEmbed = () => (INV.linked && INV.slug && keyOf(INV.embed) ? '/pdf-invites/edit/' + encodeURIComponent(INV.slug) + '#k=' + keyOf(INV.embed) + '&em=1' : '');

/** A family's PDF invite: their own on Premium, else the general one. */
const pdfLink = g => invLink(g).replace('/i/', '/pdf/');
const _pdfGuestVals = guestVals;
guestVals = function (g) { return Object.assign(_pdfGuestVals(g), { pdf: pdfLink(g) }); };

VIEWS.pdfinvite = function () {
  const head = el('<div>' + ph('PDF Invites', 'Your invite as a PDF, with a card for every function. Guests tap it for directions, to add it to their calendar and to RSVP. Each family gets only the functions they’re invited to, and replies come back to the Guest List.') + '</div>').firstChild;
  if (!CLOUD.on) return needCloud('PDF Invites', 'PDF invites');
  invLoad();
  if (!INV.loaded) return [head, el('<div class="card"><p class="note">Loading your invite…</p></div>')];
  if (!secCanEdit('invite')) return [head, el('<div class="card"><h3>📄 PDF invites</h3><p>' + esc(CLOUD.meta.owner || '') + ' hasn’t given you access to edit the invite. They can change this in <b>Sharing</b>.</p></div>')];
  if (!INV.linked) {
    const c = el('<div class="card"><h3>📄 Make your PDF invites</h3><p>Your names, functions, venues and families are filled in from this planner. Designing is free, and so is a watermarked preview link. Sending the final PDFs needs an invite plan, which also includes your invite website.</p><div class="bar"><button class="btn pri" data-make>Make my PDF invites</button><button class="btn" data-connect>I already have an invite</button></div></div>');
    c.querySelector('[data-make]').onclick = async e => {
      const b = e.target; b.disabled = true;
      try { invSet(await api('/planners/' + CLOUD.id + '/invite', { method: 'POST', body: { op: 'create' } })); track('PdfInviteOpen'); }
      catch (x) { toast(x.message); b.disabled = false; }
    };
    c.querySelector('[data-connect]').onclick = invConnectModal;
    return [head, c];
  }
  const out = [head], n = (INV.review || []).length;
  if (n) {
    const r = el('<div class="banner noprint"><span>💌 <b>' + n + ' RSVP' + (n > 1 ? 's' : '') + ' to review</b></span><span class="sp"></span><button class="btn sm keep">Review</button></div>');
    r.querySelector('button').onclick = invReviewModal; out.push(r);
  }
  const bar = el('<div class="bar noprint" style="margin:10px 0 0"><span class="note">' + (INV.live ? 'Press <b>Save for guests</b> after a change, then send from the <b>Send</b> tab.' : 'When the design is ready, choose a plan in the <b>Send</b> tab.') + '</span><span class="sp"></span><button class="btn sm" data-dockfull>⛶ Full screen</button></div>');
  bar.querySelector('[data-dockfull]').onclick = () => dockFull(true);
  out.push(bar);
  return out;
};
