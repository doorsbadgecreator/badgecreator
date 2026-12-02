import { rewards } from './advent-catalog.js';
import { doorAvailability, isAdventEnded } from './advent-quests.js';

export const progressKey = 'badgeCreatorAdvent2026';
const rewardId = (key, value) => `${key}:${value}`;
const idOf = ({ key, value }) => rewardId(key, value);
const knownRewards = new Map(rewards.map(reward => [idOf(reward), reward]));

export function loadLocal(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? {};
  } catch {
    return {};
  }
}

export function saveLocal(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function createAdventProgress(schedule, load = loadLocal, save = saveLocal) {
  const counts = schedule.map(() => 0);
  const opened = new Set();
  const owned = new Set();
  const gifts = schedule.map(({ rewards }) => rewards);
  const giftOverrides = {};
  let canSave = true;

  function sync() {
    const saved = load(progressKey) ?? {};
    schedule.forEach(({ quest }, index) => {
      const count = saved.counts?.[index];
      if (quest.type === 'export' && Number.isSafeInteger(count)) counts[index] = Math.max(counts[index], Math.min(count, quest.target));
    });
    if (Array.isArray(saved.opened)) {
      for (const day of saved.opened) {
        if (Number.isInteger(day) && day >= 1 && day <= schedule.length) opened.add(day);
      }
    }
    if (Array.isArray(saved.owned)) {
      for (const id of saved.owned) if (knownRewards.has(id)) owned.add(id);
    }
    for (const [index, ids] of Object.entries(saved.giftOverrides ?? {})) {
      const original = schedule[index]?.rewards;
      if (!original || index === '0' || !Array.isArray(ids) || ids.length !== original.length) continue;
      if (!canSave && Object.hasOwn(giftOverrides, index)) continue;
      const gift = ids.map(id => knownRewards.get(id));
      if (gift.every((reward, slot) => reward?.key === original[slot].key)) {
        gifts[index] = gift;
        giftOverrides[index] = ids;
      }
    }
  }

  function prepareGift(index) {
    const [planned] = gifts[index];
    const { key } = planned;
    const first = !rewards.some(reward => reward.key === key && owned.has(idOf(reward)));
    const eligible = reward => reward.key === key && !owned.has(idOf(reward)) && (!first || reward.christmas);
    if (eligible(planned)) return;

    const otherIndex = gifts.findIndex((gift, candidate) =>
      candidate !== index && !opened.has(candidate + 1) && gift.some(eligible));
    if (otherIndex === -1) return;

    const otherGift = gifts[otherIndex].slice();
    const slot = otherGift.findIndex(eligible);
    gifts[index] = [otherGift[slot]];
    otherGift[slot] = planned;
    gifts[otherIndex] = otherGift;
    giftOverrides[index] = gifts[index].map(idOf);
    giftOverrides[otherIndex] = otherGift.map(idOf);
  }

  function count(day) {
    const { quest } = schedule[day - 1];
    if (quest.type === 'export') return counts[day - 1];
    return schedule.slice(0, day - 1).filter((_, index) => opened.has(index + 1)).length;
  }

  function update(appearance, date) {
    sync();
    const advanced = [];
    const unlocked = [];
    if (isAdventEnded(date)) return { advanced, unlocked };
    schedule.forEach(({ quest }, index) => {
      const day = index + 1;
      if (opened.has(day) || doorAvailability(day, date) === 'future') return;

      if (appearance && quest.type === 'export' && counts[index] < quest.target) {
        const value = appearance[quest.field];
        const values = quest.rewardDay ? gifts[quest.rewardDay - 1].map(reward => reward.value) : quest.values;
        if (typeof value === 'string' && values.includes(value.trim().toLowerCase())) {
          counts[index]++;
          advanced.push(day);
        }
      }

      if (count(day) >= quest.target) {
        if (index > 0 && quest.type === 'export') prepareGift(index);
        opened.add(day);
        gifts[index].forEach(reward => owned.add(idOf(reward)));
        unlocked.push(day);
      }
    });
    if (advanced.length || unlocked.length) {
      canSave = save(progressKey, { counts, opened: [...opened], owned: [...owned], giftOverrides });
    }
    return { advanced, unlocked };
  }

  sync();
  return {
    count,
    sync,
    giftFor: day => gifts[day - 1],
    isOpen: day => opened.has(day),
    get openedCount() { return opened.size; },
    get canSave() { return canSave; },
    owns: (key, value) => owned.has(rewardId(key, value)),
    refresh: (date = new Date()) => update(null, date),
    recordExport: (appearance, date = new Date()) => update(appearance, date),
  };
}
