import { prodfix } from '@prodfix/sdk';

const KEY = process.env.REACT_APP_PRODFIX_KEY;
const STORAGE_KEYS = ['__pf_did', '__pf_session'];

let started = false;
let pendingUser = null;

// ProdFix is a "Performance" item in our Cookie Policy, so it only runs after Termly consent.
const consentGiven = (data) => {
  if (data?.consentState) return data.consentState.performance === true;
  if (Array.isArray(data?.categories)) return data.categories.includes('performance');
  try { return window.Termly?.getConsentState?.()?.performance === true; } catch { return false; }
};

// Errors + performance + UX friction only; privacy-heavy capture (response bodies, form
// contents, heatmaps, copy tracking, security hooks) is switched off.
function start() {
  if (started) return;
  started = true;
  prodfix.init({
    key: KEY,
    environment: process.env.REACT_APP_PRODFIX_ENVIRONMENT,
    security: false,
    apiHealth: false,
    runtimeHooks: false,
    httpTracking: { captureResponseBody: false, captureResponseHeaders: false },
    ux: {
      rageClick: true, deadClick: true, slowInteraction: true, pageViews: true,
      formAbandonment: false, formFields: false, scrollDepth: false, heatmaps: false, copyTracking: false,
    },
    performance: { webVitals: true, longTasks: true },
  });
  if (pendingUser) identifyProdfixUser(pendingUser);
}

function stop() {
  if (started) {
    started = false;
    prodfix.destroy();
  }
  try { STORAGE_KEYS.forEach((k) => localStorage.removeItem(k)); } catch { /* storage unavailable */ }
}

const sync = (data) => (consentGiven(data) ? start() : stop());

// No-op without a key or without Termly (e.g. blocked by an ad blocker) — privacy-safe default.
export function initProdfix() {
  if (!KEY || !window.Termly?.on) return;
  sync();
  window.Termly.on('initialized', () => sync());
  window.Termly.on('consent', sync);
}

// ID + plan only — never email.
export function identifyProdfixUser(user) {
  if (!KEY || !user?.user_id) return;
  pendingUser = user;
  if (started) prodfix.identifyUser(user.user_id, { plan: user.subscription_tier || 'none' });
}

export function resetProdfixUser() {
  pendingUser = null;
  if (started) prodfix.reset();
}

export function captureProdfixError(error, context) {
  if (started) prodfix.captureError(error, context);
}
