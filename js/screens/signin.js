/* Lapis: who's using this device.
   There are no accounts or passwords: Lapis works offline and keeps its work in Dropbox, so each device just needs to know
   whose name goes on the photos, the jobs it sets up and the reports it finishes. Pick yourself, or add your name once. */
(function (L) {
  'use strict';
  const U = L.U, UI = L.UI;

  L.screens.signin = function () {
    const S = L.store;
    document.body.dataset.screen = 'signin';
    const people = S.team().filter((m) => m.active !== false && m.role !== 'viewer');
    L.view.innerHTML =
      '<div class="signin">' +
        '<div class="signin-hero">' +
          // the big Λ with "lapis" under it (and "by Astrea"), then the line. Desktop: the logo very large on the left,
          // a mint rule, the line, and the camera scene big on the right standing on the bottom edge, over faint survey contours
          '<div class="signin-lockup">' + UI.brand({ stack: true, cls: 'signin-logo' }) + '<span class="signin-rule" aria-hidden="true"></span>' +
          '<p class="signin-tag">Dilapidation with a new intelligence.</p></div>' +
          UI.scene('rail', 'signin-scene') + '</div>' +
        '<div class="signin-card"><div class="signin-inner">' +
          '<h1 class="h-medium" style="margin-bottom:6px">Who’s using this device?</h1>' +
          '<p class="small muted" style="margin:0 0 6px">Your name goes on the photos you take and the reports you finish.</p>' +
          (people.length ? people.map((m) => '<button class="person" data-user="' + m.user_id + '">' + UI.avatar(m.profile, 40) +
            '<span class="grow"><b>' + U.esc(m.profile.full_name) + '</b><small>' + U.esc(m.profile.position || m.profile.email || '') + '</small></span>' + UI.icon.chevron + '</button>').join('') : '') +
          '<button type="button" class="btn btn-ghost btn-block" id="someoneNew" style="margin-top:14px"' + (people.length ? '' : ' hidden') + '>' + UI.icon.plus + 'Someone new</button>' +
          '<form id="newForm"' + (people.length ? ' hidden' : '') + ' style="margin-top:16px">' +
            '<label class="field"><span>Your name</span><input name="full_name" autocomplete="name" required></label>' +
            '<label class="field"><span>Work email</span><input type="email" name="email" placeholder="name@astrea.com.au" autocomplete="email"></label>' +
            '<label class="field"><span>Position (shown on the report)</span><input name="position" placeholder="e.g. Project Engineer"></label>' +
            '<div class="err" hidden></div><button class="btn btn-primary btn-block">Start using Lapis</button></form>' +
          '<p class="fine">This device remembers you. To change, open Settings and tap Switch person.</p>' +
        '</div></div></div>';

    const nf = U.$('#newForm'), err = nf.querySelector('.err'), more = U.$('#someoneNew');
    more.onclick = () => { more.hidden = true; nf.hidden = false; setTimeout(() => nf.full_name.focus(), 50); };
    nf.onsubmit = async (e) => {
      e.preventDefault();
      const name = nf.full_name.value.trim().replace(/\s+/g, ' ');
      if (!name) { nf.full_name.reportValidity(); return; }
      const email = nf.email.value.trim();
      if (email && !nf.email.checkValidity()) { nf.email.reportValidity(); return; }
      // the same person on another device (or added before): use them rather than a second copy
      let p = (email && S.findByEmail(email)) || S.all('profiles').find((x) => x.full_name.toLowerCase() === name.toLowerCase());
      if (p && p.full_name.toLowerCase() !== name.toLowerCase() && email) { err.textContent = email + ' is already ' + p.full_name + ' on this device. Pick them above.'; err.hidden = false; return; }
      if (!p) p = await S.save('profiles', { full_name: name, email, position: nf.position.value.trim(), registration_no: '' });
      if (!S.all('memberships').some((m) => m.user_id === p.id && m.active)) await S.save('memberships', { org_id: S.org().id, user_id: p.id, role: 'admin', active: true });
      await S.signIn(p.id);
      UI.toast('Hi ' + name.split(' ')[0]);
      location.hash = '#/jobs';
    };
    L.view.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-user]');
      if (!b) return;
      await S.signIn(b.getAttribute('data-user'));
      UI.toast('Using Lapis as ' + S.me().full_name);
      location.hash = '#/jobs';
    });
  };
})(window.Lapis);
