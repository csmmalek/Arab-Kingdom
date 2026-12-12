// الحساب السحابي الحقيقي: Firebase Auth (بريد، Google، ضيف + ربط الضيف، استعادة) + Firestore
import { el, img, btn, modal, toast, closeAll } from './dom.js';
import { db, me, applyServerProfile, clearServerProfile } from './store.js';
import { t } from './i18n.js';
import { initFirebase, getFirebaseState } from '../firebase/client.js';
import {
  signInWithEmail,
  signUpWithEmail,
  signInWithGoogle,
  signInAsGuest,
  linkGuestWithEmail,
  linkGuestWithGoogle,
  sendPasswordReset,
  resendVerificationEmail,
  logoutFirebase,
  authSummary,
  isCapacitorNative,
} from '../firebase/auth.js';
import { syncProfileNow, updateCosmeticProfile, fetchLeaderboard, fetchMyTransactions } from '../firebase/profile.js';
import { listClans, joinClan } from '../firebase/clans.js';
import { friendlyFirebaseError } from '../firebase/errors.js';

const lang = () => (db.settings.lang === 'en' ? 'en' : 'ar');
const field = (placeholder, type = 'text', value = '') =>
  el('input', {
    class: 'field',
    placeholder,
    type,
    value,
    'aria-label': placeholder,
    ...(type === 'email' || type === 'password' ? { dir: 'ltr' } : {}),
  });

export function cloudStatus() {
  const st = authSummary();
  if (!st.configured) return t('cloudNone');
  if (!st.signedIn) return t('cloudReady');
  if (st.isAnonymous) return t('guestBadge');
  return st.user?.email || st.profile?.name || t('cloudUser');
}

export async function isCloudAdmin() {
  await initFirebase();
  const st = getFirebaseState();
  return !!(st.configured && st.user && st.user.emailVerified && st.isAdmin);
}

export async function pullProfile() {
  const st = getFirebaseState();
  if (!st.configured || !st.user) return null;
  const res = await syncProfileNow(me().name, me().avatar);
  if (res?.profile) {
    applyServerProfile(res.profile);
  }
  return res;
}

export function syncSoon() {
  // Server-authoritative progression is updated via recordLevelResult / updateCosmeticProfile
}

export const cloudState = () => {
  const st = authSummary();
  return {
    configured: st.configured,
    ready: st.ready,
    signedIn: st.signedIn,
    isAnonymous: st.isAnonymous,
    emailVerified: st.emailVerified,
    isAdmin: st.isAdmin,
    user: st.user ? { uid: st.user.uid, email: st.user.email || '', name: st.profile?.name || st.user.displayName || '' } : null,
    profile: st.profile,
  };
};

export const cloudTopPlayers = (n = 30) => fetchLeaderboard(n);
export const cloudClans = (n = 30) => listClans(n);
export const cloudJoinClan = (id) => joinClan(id);

export function openAccount() {
  const p = me();
  const body = el('div', { class: 'account' });

  const draw = () => {
    const st = authSummary();
    if (!st.configured) {
      body.replaceChildren(
        el('h3', {}, `☁️ ${t('cloudTitle')}`),
        el('p', { class: 'note err' }, t('cloudNone')),
      );
      return;
    }
    if (!st.signedIn) return drawAuth();
    return drawProfile(st);
  };

  function drawAuth() {
    let mode = 'in';
    const name = field(t('name'), 'text', p.name);
    const email = field(t('email'), 'email');
    const pass = field(t('password'), 'password');
    const err = el('p', { class: 'note err' });
    let googleChooser='standard';
    const form = el('div', { class: 'cloud-form' });
    const tabs = el('div', { class: 'tabs' },
      btn(t('cloudSignIn'), () => { mode = 'in'; paint(); }, 'tab selected'),
      btn(t('cloudSignUp'), () => { mode = 'up'; paint(); }, 'tab'));

    const paint = () => {
      tabs.children[0].classList.toggle('selected', mode === 'in');
      tabs.children[1].classList.toggle('selected', mode === 'up');
      form.replaceChildren(
        ...(mode === 'up' ? [name] : []),
        email,
        pass,
        btn(mode === 'in' ? t('cloudSignIn') : t('cloudSignUp'), submit, 'gold'),
        btn(t('cloudForgot'), async () => {
          err.textContent = '';
          const mail = email.value.trim();
          if (!/^\S+@\S+\.\S+$/.test(mail)) { err.textContent = t('badKey'); return; }
          try {
            await sendPasswordReset(mail);
            toast(t('cloudSent'));
          } catch (e) {
            err.textContent = friendlyFirebaseError(e, lang());
          }
        }, 'small'),
      );
    };

    async function submit() {
      err.textContent = '';
      const mail = email.value.trim();
      const pw = pass.value;
      if (!/^\S+@\S+\.\S+$/.test(mail)) { err.textContent = t('badKey'); return; }
      if (pw.length < 6) { err.textContent = t('cloudWeak'); return; }
      try {
        if (mode === 'up') await signUpWithEmail(mail, pw, name.value.trim());
        else await signInWithEmail(mail, pw);
        toast(t('signedIn'));
        closeAll();
      } catch (e) {
        err.textContent = friendlyFirebaseError(e, lang());
      }
    }

    paint();
    body.replaceChildren(
      el('h3', {}, `☁️ ${t('cloudTitle')}`),
      el('p', { class: 'note' }, t('cloudNote')),
      tabs,
      form,
      el('div', { class: 'row wrap' },
        btn(`🔵 ${t('googleSignIn')}`, async (event) => {
          const button=event.currentTarget;if(button.disabled)return;button.disabled=true;
          err.textContent = '';
          try {
            await signInWithGoogle({chooser:googleChooser});
            toast(t('signedIn'));
            closeAll();
          } catch (e) {
            err.textContent = friendlyFirebaseError(e, lang());
            if(isCapacitorNative()&&['auth/popup-closed-by-user','auth/google-no-accounts'].includes(e?.code)){
              googleChooser=googleChooser==='standard'?'bottom':'standard';
              button.textContent=lang()==='ar'?'Google · جرّب اختيار الحساب مجددًا':'Google · retry account chooser';
            }
          } finally { if(button.isConnected)button.disabled=false; }
        }, 'blue small'),
        btn(`👤 ${t('guestSignIn')}`, async () => {
          err.textContent = '';
          try {
            await signInAsGuest();
            toast(t('signedIn'));
            closeAll();
          } catch (e) {
            err.textContent = friendlyFirebaseError(e, lang());
          }
        }, 'blue small')),
      err,
    );
  }

  function drawProfile(st) {
    const u = st.user;
    const prof = st.profile || {};
    const nameInput = field(t('name'), 'text', prof.name || p.name);
    const err = el('p', { class: 'note err' });
    const txBox = el('div');

    const children = [
      el('h3', {}, `☁️ ${t('cloudTitle')}`),
      el('div', { class: 'cloud-card' },
        img('ui_icons/shield', 'cloud-ico'),
        el('span', {},
          el('b', {}, prof.name || u.displayName || p.name),
          el('small', {}, st.isAnonymous ? t('guestBadge') : (u.email || '')),
          el('small', { dir: 'ltr' }, u.uid))),
    ];

    if (!st.isAnonymous && !st.emailVerified) {
      children.push(
        el('p', { class: 'note' }, t('verifyEmailNote')),
        btn(t('resendVerify'), async () => {
          try { await resendVerificationEmail(); toast(t('verifySent')); }
          catch (e) { err.textContent = friendlyFirebaseError(e, lang()); }
        }, 'blue small'),
      );
    }

    if (st.isAnonymous) {
      const linkEmailInput = field(t('email'), 'email');
      const linkPassInput = field(t('password'), 'password');
      children.push(
        el('h4', {}, t('linkAccount')),
        linkEmailInput,
        linkPassInput,
        el('div', { class: 'row wrap' },
          btn(t('linkEmail'), async () => {
            err.textContent = '';
            const mail = linkEmailInput.value.trim();
            const pw = linkPassInput.value;
            if (!/^\S+@\S+\.\S+$/.test(mail)) { err.textContent = t('badKey'); return; }
            if (pw.length < 6) { err.textContent = t('cloudWeak'); return; }
            try {
              await linkGuestWithEmail(mail, pw, nameInput.value.trim());
              toast(t('accountLinked'));
              draw();
            } catch (e) {
              err.textContent = friendlyFirebaseError(e, lang());
            }
          }, 'gold small'),
          btn(t('linkGoogle'), async (event) => {
            const button=event.currentTarget;if(button.disabled)return;button.disabled=true;
            err.textContent = '';
            try {
              await linkGuestWithGoogle();
              toast(t('accountLinked'));
              draw();
            } catch (e) {
              err.textContent = friendlyFirebaseError(e, lang());
            } finally { if(button.isConnected)button.disabled=false; }
          }, 'blue small')),
      );
    }

    children.push(
      nameInput,
      el('div', { class: 'row wrap' },
        btn(t('save'), async () => {
          err.textContent = '';
          try {
            await updateCosmeticProfile({ name: nameInput.value.trim() });
            toast(t('saved'));
          } catch (e) {
            err.textContent = friendlyFirebaseError(e, lang());
          }
        }, 'gold small'),
        btn(t('txInbox'), async () => {
          txBox.replaceChildren(el('p', { class: 'note' }, t('loading')));
          try {
            const rows = await fetchMyTransactions(15);
            txBox.replaceChildren(
              ...(rows.length
                ? rows.map((r) => el('div', { class: 'row card' },
                  el('span', {}, el('b', {}, r.summary || r.type), el('small', { dir: 'ltr' }, r.refId || '')),
                  el('b', { dir: 'ltr' }, `${r.deltaCoins ? `${r.deltaCoins > 0 ? '+' : ''}${r.deltaCoins}🪙 ` : ''}${r.deltaGems ? `${r.deltaGems > 0 ? '+' : ''}${r.deltaGems}💎` : ''}`)))
                : [el('p', { class: 'note' }, t('empty'))]),
            );
          } catch (e) {
            txBox.replaceChildren(el('p', { class: 'note err' }, friendlyFirebaseError(e, lang())));
          }
        }, 'blue small'),
        btn(t('logout'), async () => {
          await logoutFirebase();
          clearServerProfile();
          toast(t('signedOut'));
          draw();
        }, 'blue small')),
      err,
      txBox,
    );

    body.replaceChildren(...children);
  }

  body.append(el('div', { class: 'loading-mini' }, '…'));
  initFirebase().then(draw).catch(error=>{body.replaceChildren(el('p',{class:'note',role:'alert'},friendlyFirebaseError(error,lang())));});
  return modal(t('account'), body, {});
}

export function initBackendUi() {
  initFirebase().then(() => {
    const st = getFirebaseState();
    if (st.profile) applyServerProfile(st.profile);
    else if (!st.user) clearServerProfile();
    document.dispatchEvent(new CustomEvent('cloud:changed'));
  }).catch(error=>{console.warn('Firebase connection unavailable:',error?.message);document.dispatchEvent(new CustomEvent('cloud:changed'));});
  document.addEventListener('firebase:profile', (e) => {
    if (e.detail?.profile) applyServerProfile(e.detail.profile);
    else if (!e.detail?.user || e.detail?.switchedAccount) clearServerProfile();
    document.dispatchEvent(new CustomEvent('cloud:changed'));
  });
  document.addEventListener('firebase:auth', (e) => {
    if (!e.detail?.user || e.detail?.switchedAccount) clearServerProfile();
    document.dispatchEvent(new CustomEvent('cloud:changed'));
  });
}
