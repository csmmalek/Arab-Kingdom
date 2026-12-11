// الحساب السحابي: Firebase Auth + Firestore + بوابة لوحة المطور
import { el, img, btn, modal, toast, closeAll } from './dom.js';
import { db, save, me } from './store.js';
import { t } from './i18n.js';
import * as B from '../core/backend.js';

const field = (placeholder, type = 'text', value = '') =>
  el('input', { class: 'field', placeholder, type, value, 'aria-label': placeholder, ...(type === 'email' || type === 'password' ? { dir: 'ltr' } : {}) });

export function cloudStatus() {
  if (!B.configured()) return t('cloudNone');
  return B.signedIn() ? `${B.user()?.email || t('cloudUser')}` : t('cloudReady');
}

export async function isCloudAdmin() {
  if (!B.configured() || !B.signedIn()) return false;
  return B.isAdmin();
}

/** يدمج ملف السحابة مع المحلي (السحابة تفوز في التقدم) ثم يعيد الحفظ */
export async function pullProfile() {
  const p = me();
  const remote = await B.loadProfile();
  if (!remote) { await B.saveProfile(p); return { created: true }; }
  p.name = remote.name || p.name;
  p.level = Math.max(p.level, Number(remote.level) || 1);
  p.stars = Math.max(p.stars, Number(remote.stars) || 0);
  p.coins = Math.max(p.coins, Number(remote.coins) || 0);
  p.gems = Math.max(p.gems || 0, Number(remote.gems) || 0);
  if (remote.frame) p.frame = remote.frame;
  if (remote.clanId) {
    const clan = db.clans.find((c) => c.id === remote.clanId || c.name === remote.clanId);
    if (clan && !db.clans.some((c) => c.joined)) { clan.joined = true; if (!clan.members.includes(p.id)) clan.members.push(p.id); }
  }
  save();
  return { created: false, remote };
}

export function syncSoon() { B.queueProfileSync(() => me()); }
export const cloudState = () => ({ configured: B.configured(), signedIn: B.signedIn(), user: B.user() });
export const cloudTopPlayers = (n = 30) => B.topPlayers(n);
export const cloudClans = (n = 30) => B.listClans(n);
export async function cloudJoinClan(id) { const u = B.user(); if (!u) throw new Error(t('cloudNeedSignIn')); await B.joinClanRemote(id, u.uid); return true; }

export function openAccount() {
  const p = me();
  const body = el('div', { class: 'account' });

  const draw = () => {
    if (!B.configured()) return setup();
    if (!B.signedIn()) return auth();
    return profile();
  };

  function setup() {
    const c = B.config();
    const apiKey = field('apiKey', 'text', c.apiKey);
    const projectId = field('projectId', 'text', c.projectId);
    const authDomain = field('authDomain', 'text', c.authDomain);
    const workerUrl = field('workerUrl (https://…)', 'text', c.workerUrl);
    const err = el('p', { class: 'note' });
    body.replaceChildren(
      el('h3', {}, `☁️ ${t('cloudSetup')}`),
      el('p', { class: 'note' }, t('cloudSetupNote')),
      apiKey, projectId, authDomain, workerUrl, err,
      el('div', { class: 'row wrap' },
        btn(t('save'), () => {
          const v = { apiKey: apiKey.value, projectId: projectId.value, authDomain: authDomain.value, workerUrl: workerUrl.value };
          const check = B.validateConfig(v);
          if (!check.ok) { err.textContent = Object.values(check.errors).join(' · '); return; }
          if (!v.apiKey.trim() || !v.projectId.trim()) { err.textContent = t('cloudNeedKeys'); return; }
          B.saveConfig({ ...v, enabled: true });
          toast(t('saved')); draw();
        }, 'gold'),
        btn(t('cloudTest'), async () => {
          try { const r = await B.testConnection(); err.textContent = r.ok ? `✓ ${t('cloudOk')}` : `✗ ${r.error}`; }
          catch (e) { err.textContent = `✗ ${e.message}`; }
        }, 'blue'),
        btn(t('cancel'), () => closeAll(), 'blue')),
      el('p', { class: 'note dim' }, t('cloudDocs')));
  }

  function auth() {
    let mode = 'in';
    const name = field(t('name'), 'text', p.name);
    const email = field(t('email'), 'email');
    const pass = field(t('password'), 'password');
    const err = el('p', { class: 'note err' });
    const form = el('div', { class: 'cloud-form' });
    const tabs = el('div', { class: 'tabs' },
      btn(t('cloudSignIn'), () => { mode = 'in'; paint(); }, 'tab selected'),
      btn(t('cloudSignUp'), () => { mode = 'up'; paint(); }, 'tab'));
    const paint = () => {
      tabs.children[0].classList.toggle('selected', mode === 'in');
      tabs.children[1].classList.toggle('selected', mode === 'up');
      form.replaceChildren(...(mode === 'up' ? [name] : []), email, pass,
        btn(mode === 'in' ? t('cloudSignIn') : t('cloudSignUp'), submit, 'gold'),
        btn(t('cloudForgot'), async () => {
          try { await B.sendReset(email.value.trim()); toast(t('cloudSent')); } catch (e) { err.textContent = e.message; }
        }, 'small'));
    };
    async function submit() {
      err.textContent = '';
      const mail = email.value.trim(), pw = pass.value;
      if (!/^\S+@\S+\.\S+$/.test(mail)) { err.textContent = t('badKey'); return; }
      if (pw.length < 6) { err.textContent = t('cloudWeak'); return; }
      try {
        if (mode === 'up') await B.signUp(mail, pw, name.value.trim());
        else await B.signIn(mail, pw);
        const res = await pullProfile();
        toast(res.created ? t('cloudCreated') : t('cloudPulled'));
        closeAll();
        document.dispatchEvent(new CustomEvent('backend:auth'));
      } catch (e) { err.textContent = e.message; }
    }
    paint();
    body.replaceChildren(
      el('h3', {}, `☁️ ${t('cloudTitle')}`),
      el('p', { class: 'note' }, t('cloudNote')),
      tabs, form, err,
      btn(t('cloudSettings'), () => { B.saveConfig({ apiKey: '' }); draw(); }, 'small'));
  }

  function profile() {
    const u = B.user();
    body.replaceChildren(
      el('h3', {}, `☁️ ${t('cloudTitle')}`),
      el('div', { class: 'cloud-card' }, img('ui_icons/shield', 'cloud-ico'),
        el('span', {}, el('b', {}, u?.name || u?.email || ''), el('small', {}, u?.email || ''), el('small', { dir: 'ltr' }, u?.uid || ''))),
      el('div', { class: 'row wrap' },
        btn(t('cloudSync'), async () => {
          try { await B.saveProfile(me()); toast(t('cloudSynced')); } catch (e) { toast(e.message); }
        }, 'gold'),
        btn(t('cloudPull'), async () => {
          try { const r = await pullProfile(); toast(r.created ? t('cloudCreated') : t('cloudPulled')); }
          catch (e) { toast(e.message); }
        }, 'blue'),
        btn(t('logout'), () => { B.signOut(); toast(t('signedOut')); draw(); }, 'blue')),
      el('p', { class: 'note dim' }, t('cloudNote2')));
  }

  body.append(el('div', { class: 'loading-mini' }, '…'));
  draw();
  const m = modal(t('account'), body, {});
  return m;
}

/** يطبّق حالة الاتصال على الواجهة (نصوص الأزرار/الشريط) */
export function initBackendUi() {
  B.loadBackendConfig().then(() => {
    B.restore().then((u) => {
      if (u) pullProfile().catch(() => {});
      document.dispatchEvent(new CustomEvent('backend:auth'));
    });
  });
  document.addEventListener('backend:auth', () => document.dispatchEvent(new CustomEvent('cloud:changed')));
}
