import { categories, defaults } from './advent-catalog.js';
import { loadLocal, saveLocal } from './advent-progress.js';

const settingsKey = 'badgeCreatorAdventCustomization04';
const defaultSettings = { ...defaults, previewTheme: false, color: '#ffe08a', size: 28 };
const trails = { snow: ['❄', '❅', '❆'], sparkles: ['✦', '✧'], holly: ['❧', '●'], starlight: ['★', '☆'] };

function applyFrame(frame, style) {
  const next = style === 'none' ? undefined : style;
  if (frame.dataset.style === next) return;
  if (!next) {
    delete frame.dataset.style;
    frame.replaceChildren();
    return;
  }
  frame.dataset.style = next;
  const corners = Array.from({ length: 4 }, () => {
    const corner = document.createElement('img');
    corner.alt = '';
    corner.className = 'frame-corner';
    corner.src = `assets/frames/${next}.svg`;
    return corner;
  });
  const clasps = Array.from({ length: 2 }, () => {
    const clasp = document.createElement('span');
    clasp.className = 'frame-clasp';
    return clasp;
  });
  frame.replaceChildren(...corners, ...clasps);
}

export function setupCustomization(owns) {
  const byId = id => document.getElementById(id);
  const trigger = byId('customizationButton');
  const dialog = byId('customizationDialog');
  const visual = byId('customCursorVisual');
  const badge = byId('badge');
  const siteFrame = byId('adventSiteOutlineOverlay');
  const badgeFrame = byId('adventBadgeOutline');
  const previewThemeButton = byId('applyThemeToBadgePreview');
  const previewThemeStatus = byId('badgePreviewThemeStatus');
  const cursorColor = byId('customCursorColor');
  const cursorSize = byId('customCursorSize');
  const cursorSizeValue = byId('customCursorSizeValue');
  const controls = categories.map(([key, , items]) => {
    const wrapper = dialog.querySelector(`[data-advent-category="${key}"]`);
    return { key, items, wrapper, select: wrapper.querySelector('select') };
  });
  const saved = loadLocal(settingsKey);
  let settings = {
    ...defaultSettings,
    previewTheme: saved.previewTheme === true && owns('theme', 'christmas'),
    color: typeof saved.color === 'string' && /^#[0-9a-f]{6}$/i.test(saved.color) ? saved.color : defaultSettings.color,
    size: Number.isInteger(saved.size) && saved.size >= 16 && saved.size <= 52 ? saved.size : defaultSettings.size,
  };
  for (const { key } of controls) {
    if (owns(key, saved[key])) settings[key] = saved[key];
  }

  function apply() {
    const christmas = settings.theme === 'christmas';
    const themedPreview = christmas && settings.previewTheme;
    document.body.classList.toggle('advent-christmas-theme', christmas);
    document.body.style.fontFamily = settings.websiteFont === defaults.websiteFont ? '' : `"${settings.websiteFont}", Arial, sans-serif`;
    applyFrame(siteFrame, settings.websiteOutline);
    applyFrame(badgeFrame, settings.badgeOutline);
    badge.classList.toggle('advent-preview-christmas', themedPreview);
    previewThemeButton.setAttribute('aria-pressed', String(themedPreview));
    previewThemeButton.disabled = !christmas;
    previewThemeStatus.textContent = themedPreview
      ? 'The Christmas background appears in the preview and exported PNG.'
      : 'The badge uses its original background in the preview and PNG.';
    visual.textContent = settings.shape;
    visual.style.color = settings.color;
    visual.style.fontSize = `${settings.size}px`;
    if (settings.shape === defaults.shape) hideCursor();
  }

  function refresh() {
    let hasReward = false;
    for (const { key, items, wrapper, select } of controls) {
      const unlocked = items.filter(([value]) => owns(key, value));
      wrapper.hidden = unlocked.length === 0;
      hasReward ||= unlocked.length > 0;
      if (wrapper.hidden) continue;
      select.replaceChildren(new Option(select.dataset.defaultLabel, defaults[key]), ...unlocked.map(([value, label]) => new Option(label, value)));
      select.value = settings[key];
    }
    trigger.hidden = !hasReward;
    cursorColor.value = settings.color;
    cursorSize.value = settings.size;
    cursorSizeValue.textContent = settings.size;
    apply();
  }

  function save() {
    saveLocal(settingsKey, settings);
    apply();
  }

  for (const { key, select } of controls) {
    select.addEventListener('change', () => {
      if (select.value !== defaults[key] && !owns(key, select.value)) return;
      settings[key] = select.value;
      save();
    });
  }
  trigger.addEventListener('click', () => { if (!trigger.hidden) dialog.showModal(); });
  byId('customizationClose').addEventListener('click', () => dialog.close());
  byId('cursorCustomizationReset').addEventListener('click', () => {
    settings = { ...defaultSettings };
    saveLocal(settingsKey, settings);
    refresh();
  });
  previewThemeButton.addEventListener('click', () => {
    if (settings.theme !== 'christmas') return;
    settings.previewTheme = !settings.previewTheme;
    save();
  });
  cursorColor.addEventListener('input', () => {
    settings.color = cursorColor.value;
    save();
  });
  cursorSize.addEventListener('input', () => {
    settings.size = Number(cursorSize.value);
    cursorSizeValue.textContent = settings.size;
    save();
  });

  function hideCursor() {
    visual.style.display = 'none';
    document.body.classList.remove('advent-custom-cursor');
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let lastParticle = 0;
  document.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') {
      hideCursor();
      return;
    }
    if (settings.shape === defaults.shape && settings.trail === defaults.trail) return;
    const host = [...document.querySelectorAll('dialog[open]')].at(-1) || document.body;
    if (settings.shape !== defaults.shape) {
      if (visual.parentElement !== host) host.append(visual);
      visual.style.left = `${event.clientX}px`;
      visual.style.top = `${event.clientY}px`;
      visual.style.display = 'block';
      document.body.classList.add('advent-custom-cursor');
    }
    const characters = trails[settings.trail];
    if (!characters || reduceMotion.matches || performance.now() - lastParticle < 16) return;
    lastParticle = performance.now();
    const particle = document.createElement('span');
    particle.className = 'cursor-trail-particle';
    particle.setAttribute('aria-hidden', 'true');
    particle.textContent = characters[Math.floor(Math.random() * characters.length)];
    particle.style.left = `${event.clientX + Math.random() * 12 - 6}px`;
    particle.style.top = `${event.clientY + Math.random() * 12 - 6}px`;
    particle.style.color = settings.trail === 'holly' ? '#a7d889' : '#f4d98d';
    particle.style.fontSize = `${7 + Math.random() * 5}px`;
    host.append(particle);
    particle.addEventListener('animationend', () => particle.remove(), { once: true });
  }, { passive: true });
  document.addEventListener('pointerleave', hideCursor);
  refresh();
  return {
    refresh,
    equipReward({ key, value }) {
      const control = controls.find(control => control.key === key);
      if (!control || !owns(key, value)) return false;
      settings[key] = value;
      control.select.value = value;
      save();
      return true;
    },
  };
}
