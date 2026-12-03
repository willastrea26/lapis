/* Lapis: sign in (demo: emailed-code flow, any 6 digits; or pick a team member) */
(function (L) {
  'use strict';
  const U = L.U, UI = L.UI;

  L.screens.signin = function () {
    const S = L.store;
    document.body.dataset.screen = 'signin';
    const people = S.team();
    L.view.innerHTML =
      '<div class="signin">' +
        '<div class="signin-hero">' +
          // the big Λ with "lapis" under it (and "by Astrea"), then the line. Desktop: the logo very large on the left,
          // a mint rule, the line, and the camera scene big on the right standing on the bottom edge, over faint survey contours
          '<div class="signin-lockup">' + UI.brand({ stack: true, cls: 'signin-logo' }) + '<span class="signin-rule" aria-hidden="true"></span>' +
          '<p class="signin-tag">Dilapidation with a new intelligence.</p></div>' +
          UI.scene('rail', 'signin-scene') + '</div>' +
        '<div class="signin-card"><div class="signin-inner">' +
          '<h1 class="h-medium" style="margin-bottom:16px">Sign in</h1>' +
          '<form id="emailForm"><label class="field"><span>Work email</span><input type="email" name="email" placeholder="name@astrea.com.au" autocomplete="email" required></label>' +
            '<div class="err" hidden></div><button class="btn btn-primary btn-block">Send me a code</button></form>' +
          '<form id="codeForm" hidden><p style="margin:0 0 12px">We sent a 6-digit code to <b class="sent-to"></b>.</p>' +
            '<label class="field"><span>Code</span><input class="code-input" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required></label>' +
            '<button class="btn btn-primary btn-block">Sign in</button><button type="button" class="btn-link" id="otherEmail" style="margin-top:6px">Use a different email</button></form>' +
          '<div style="margin-top:26px"><div class="label-caps">Demo: sign in as</div>' +
            people.map((m) => '<button class="person" data-user="' + m.user_id + '">' + UI.avatar(m.profile, 40) +
              '<span class="grow"><b>' + U.esc(m.profile.full_name) + '</b><small>' + U.esc(m.role) + ' · ' + U.esc(m.profile.position || '') + '</small></span></button>').join('') +
          '</div>' +
          '<p class="fine">Demo mode: everything stays on this device. Any 6-digit code works.</p>' +
        '</div></div></div>';

    const ef = U.$('#emailForm'), cf = U.$('#codeForm'), err = ef.querySelector('.err');
    let who = null;
    ef.onsubmit = (e) => {
      e.preventDefault();
      const p = S.findByEmail(ef.email.value);
      if (!p || !S.role(p.id)) { err.textContent = "That email isn't on the Astrea team. In the demo, pick a person below."; err.hidden = false; return; }
      who = p; err.hidden = true;
      cf.querySelector('.sent-to').textContent = p.email;
      ef.hidden = true; cf.hidden = false;
      setTimeout(() => cf.code.focus(), 50);
    };
    U.$('#otherEmail').onclick = () => { cf.hidden = true; ef.hidden = false; };
    cf.onsubmit = async (e) => {
      e.preventDefault();
      if (!/^\d{6}$/.test(cf.code.value)) { UI.toast('Enter the 6-digit code'); return; }
      await S.signIn(who.id); location.hash = '#/jobs';
    };
    L.view.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-user]');
      if (!b) return;
      await S.signIn(b.getAttribute('data-user'));
      UI.toast('Signed in as ' + S.me().full_name);
      location.hash = '#/jobs';
    });
  };
})(window.Lapis);
