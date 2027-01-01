/* Shared UI Shell: Light/Dark Theme Toggle, Bilingual ES/EN Toggle, HiDPI Canvas */

export function isDarkTheme() {
  const explicit = document.documentElement.getAttribute('data-theme');
  if (explicit === 'dark') return true;
  if (explicit === 'light') return false;
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function getCanvasPalette() {
  const dark = isDarkTheme();
  return {
    dark,
    bg: dark ? '#0f172a' : '#ffffff',
    grid: dark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.10)',
    axis: dark ? 'rgba(203,213,225,0.48)' : 'rgba(15,23,42,0.42)',
    text: dark ? '#f1f5f9' : '#0f172a',
    muted: dark ? '#94a3b8' : '#475569',
    blue: dark ? '#60a5fa' : '#2563eb',
    blueFill: dark ? 'rgba(96,165,250,0.16)' : 'rgba(37,99,235,0.13)',
    green: dark ? '#34d399' : '#059669',
    greenFill: dark ? 'rgba(52,211,153,0.18)' : 'rgba(5,150,105,0.14)',
    amber: dark ? '#fbbf24' : '#d97706',
    amberFill: dark ? 'rgba(251,191,36,0.22)' : 'rgba(217,119,6,0.18)',
    red: dark ? '#f87171' : '#dc2626',
    redFill: dark ? 'rgba(248,113,113,0.24)' : 'rgba(220,38,38,0.20)',
    purple: dark ? '#a78bfa' : '#7c3aed'
  };
}

export function setupHiDPICanvas(canvas, fallbackHeight = 300) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(260, Math.floor(rect.width));
  const h = parseInt(canvas.getAttribute('height'), 10) || fallbackHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

export function initShell({ onThemeChange, onLangChange } = {}) {
  // Language state (default ES if browser Spanish, else EN; toggleable)
  let lang = localStorage.getItem('obs_lang');
  if (lang !== 'es' && lang !== 'en') {
    lang = (navigator.language || 'en').toLowerCase().startsWith('es') ? 'es' : 'en';
  }
  // Theme state
  const savedTheme = localStorage.getItem('obs_theme');
  if (savedTheme === 'light' || savedTheme === 'dark') {
    document.documentElement.setAttribute('data-theme', savedTheme);
  }

  function applyLang() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-es][data-en]').forEach(el => {
      el.innerHTML = el.getAttribute(lang === 'es' ? 'data-es' : 'data-en');
    });
    const langBtn = document.getElementById('btn-lang');
    if (langBtn) langBtn.textContent = lang === 'es' ? 'EN / ES (ES)' : 'EN / ES (EN)';
    if (onLangChange) onLangChange(lang);
  }

  function updateThemeBtn() {
    const themeBtn = document.getElementById('btn-theme');
    if (themeBtn) themeBtn.textContent = isDarkTheme() ? '☀ Light' : '☾ Dark';
  }

  const langBtn = document.getElementById('btn-lang');
  if (langBtn) {
    langBtn.addEventListener('click', () => {
      lang = lang === 'es' ? 'en' : 'es';
      localStorage.setItem('obs_lang', lang);
      applyLang();
    });
  }

  const themeBtn = document.getElementById('btn-theme');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const next = isDarkTheme() ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem('obs_theme', next);
      updateThemeBtn();
      if (onThemeChange) onThemeChange(next);
    });
  }

  applyLang();
  updateThemeBtn();
  return { getLang: () => lang };
}
