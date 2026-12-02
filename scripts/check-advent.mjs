import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { rewards } from '../assets/advent-catalog.js';
import { createAdventProgress, progressKey } from '../assets/advent-progress.js';
import { describeQuest, doorAvailability, isAdventEnded, makeSchedule } from '../assets/advent-quests.js';

const id = ({ key, value }) => `${key}:${value}`;
const eligible = new Set(rewards.map(id));
const december = day => new Date(2026, 11, day);
const festive = {
  theme: ['christmas'],
  shape: ['✦', '🎄', '🎁', '🔔'],
  trail: ['sparkles', 'holly'],
  websiteFont: ['ChristmasLightsIndoor'],
  badgeOutline: ['garland', 'candy', 'holly', 'gold'],
  websiteOutline: ['garland', 'candy', 'holly', 'gold'],
};
assert.equal(eligible.size, rewards.length);
assert(!rewards.some(reward => reward.value === 'custom'));

for (const { key, value } of rewards) {
  if (key === 'badgeOutline' || key === 'websiteOutline') {
    await access(new URL(`../assets/frames/${value}.svg`, import.meta.url));
  }
}

for (let seed = 1; seed <= 300; seed++) {
  const schedule = makeSchedule(seed);
  assert.equal(schedule.length, 24);
  assert.equal(id(schedule[0].rewards[0]), 'theme:christmas');
  assert.match(describeQuest(schedule[0].quest), /Holiday/);
  assert.equal(schedule[0].quest.field, 'template');
  assert.equal(schedule[0].quest.target, 5);

  const assigned = new Set();
  const previousFrames = new Set();
  for (const { quest, rewards } of schedule.slice(0, 23)) {
    assert.equal(rewards.length, 1);
    const [reward] = rewards;
    assert(!assigned.has(id(reward)));
    assigned.add(id(reward));
    assert(quest.target >= 1 && quest.target <= 15);
    if (quest.field === 'badgeOutline') assert(previousFrames.has(quest.values[0]));
    if (reward.key === 'badgeOutline') previousFrames.add(reward.value);
    for (const { label } of rewards) assert(!describeQuest(quest).includes(label) || quest.field === 'badgeFont');
  }

  assert.equal(describeQuest(schedule[23].quest), 'Open all 23 earlier gifts.');
  assert.deepEqual(new Set(schedule[23].rewards.map(id)), new Set([...eligible].filter(reward => !assigned.has(reward))));

  const firstQuests = new Map();
  schedule.slice(0, 23).forEach(({ rewards: [reward] }, index) => {
    if (!firstQuests.has(reward.key) || !festive[reward.key].includes(reward.value)) firstQuests.set(reward.key, index);
  });
  const ready = new Set(firstQuests.values());
  const counts = schedule.map(({ quest }, index) => ready.has(index) ? quest.target : 0);
  let saved = { counts };
  const load = () => saved;
  const save = (key, data) => { saved = structuredClone(data); return true; };
  const catchUp = createAdventProgress(schedule, load, save);
  const { unlocked } = catchUp.refresh(december(23));
  assert.equal(unlocked.length, Object.keys(festive).length);
  const reloaded = createAdventProgress(schedule, load, save);
  for (const day of unlocked) {
    const [reward] = reloaded.giftFor(day);
    assert(festive[reward.key].includes(reward.value));
    assert(reloaded.owns(reward.key, reward.value));
  }
  const reassigned = schedule.flatMap((_, index) => reloaded.giftFor(index + 1).map(id));
  assert.equal(reassigned.length, eligible.size);
  assert.deepEqual(new Set(reassigned), eligible);
}

assert.deepEqual(makeSchedule(), makeSchedule());
assert.notDeepEqual(makeSchedule(1), makeSchedule(2));

for (let day = 1; day <= 24; day++) {
  assert.equal(doorAvailability(day, new Date(2026, 11, day - 1, 23, 59, 59)), 'future');
  assert.equal(doorAvailability(day, new Date(2026, 11, day)), 'today');
  assert.equal(doorAvailability(day, new Date(2026, 11, day, 23, 59, 59)), 'today');
  assert.equal(doorAvailability(day, new Date(2026, 11, day + 1)), day === 24 ? 'ended' : 'catch-up');
  assert.equal(doorAvailability(day, december(25)), 'ended');
  assert.equal(doorAvailability(day, new Date(2027, 0, 1)), 'ended');
}
assert.equal(doorAvailability(1, new Date(NaN)), 'future');
assert.equal(isAdventEnded(new Date(2026, 11, 24, 23, 59, 59, 999)), false);
assert.equal(isAdventEnded(december(25)), true);

const local = new Map();
const load = key => JSON.parse(local.get(key) ?? '{}');
const save = (key, data) => !!local.set(key, JSON.stringify(data));
const schedule = makeSchedule();
let advent = createAdventProgress(schedule, load, save);
const otherTab = createAdventProgress(schedule, load, save);
const holiday = { template: 'Holiday1.png', websiteTheme: 'original' };
assert.deepEqual(advent.recordExport(holiday, december(0)).advanced, []);
assert.deepEqual(advent.recordExport({ template: 'General1.png', websiteTheme: 'christmas' }, december(1)).advanced, []);
assert.equal(local.has(progressKey), false);

for (let count = 1; count < 5; count++) {
  assert.deepEqual(advent.recordExport(holiday, december(2)).unlocked, []);
  assert.equal(advent.count(1), count);
}
advent = createAdventProgress(schedule, load, save);
assert.equal(advent.count(1), 4);
assert.equal(advent.owns('theme', 'christmas'), false);
const savedBeforeCutoff = local.get(progressKey);
assert.deepEqual(advent.recordExport(holiday, december(25)), { advanced: [], unlocked: [] });
assert.equal(advent.count(1), 4);
assert.equal(local.get(progressKey), savedBeforeCutoff);
assert.deepEqual(otherTab.recordExport({ template: 'Holiday2.png' }, december(3)).unlocked, [1]);
advent.sync();
assert(advent.owns('theme', 'christmas'));
advent = createAdventProgress(schedule, load, save);
assert.equal(advent.count(1), 5);
assert.equal(advent.owns('theme', 'christmas'), true);
assert.equal(advent.owns('badgeOutline', 'snow'), false);
assert.deepEqual(advent.recordExport(holiday, december(3)).unlocked, []);

for (const [index, { quest }] of schedule.slice(1, 23).entries()) {
  const value = quest.rewardDay ? advent.giftFor(quest.rewardDay)[0].value : quest.values[0];
  for (let count = 0; count < quest.target; count++) {
    advent.recordExport({ [quest.field]: value }, december(23));
  }
  assert(advent.isOpen(index + 2));
}
assert.equal(advent.count(24), 23);
assert.equal(advent.isOpen(24), false);
assert.deepEqual(advent.refresh(december(23)).unlocked, []);
const savedBeforeFinale = local.get(progressKey);
assert.deepEqual(advent.refresh(december(25)), { advanced: [], unlocked: [] });
assert.equal(advent.isOpen(24), false);
assert.equal(local.get(progressKey), savedBeforeFinale);
assert.equal(advent.owns('theme', 'christmas'), true);
assert.deepEqual(advent.refresh(december(24)).unlocked, [24]);
advent = createAdventProgress(schedule, load, save);
assert.equal(advent.openedCount, 24);
assert(rewards.every(({ key, value }) => advent.owns(key, value)));

save(progressKey, { counts: [], opened: [], owned: [] });
advent = createAdventProgress(schedule, load, save);
const watchingTab = createAdventProgress(schedule, load, save);
for (let count = 0; count < schedule[4].quest.target; count++) {
  advent.recordExport({ badgeFont: 'fredoka' }, december(5));
}
assert(advent.isOpen(5));
assert.equal(advent.giftFor(5)[0].value, 'gold');
assert.equal(advent.owns('badgeOutline', 'snow'), false);
watchingTab.sync();
assert.equal(watchingTab.giftFor(5)[0].value, 'gold');
assert.equal(watchingTab.giftFor(7)[0].value, 'snow');
advent = createAdventProgress(schedule, load, save);
assert.deepEqual(advent.recordExport({ badgeOutline: 'snow' }, december(8)).advanced, []);
assert.deepEqual(advent.recordExport({ badgeOutline: 'gold' }, december(8)).unlocked, [8]);

const legacyCounts = schedule.map(() => 0);
legacyCounts[0] = 5;
legacyCounts[1] = 12;
legacyCounts[4] = 14;
legacyCounts[13] = schedule[13].quest.target - 1;
save(progressKey, { counts: legacyCounts, opened: [1, 2, 5], owned: ['theme:christmas', 'websiteFont:Fredoka', 'badgeOutline:snow'] });
advent = createAdventProgress(schedule, load, save);
assert(advent.owns('websiteFont', 'Fredoka'));
assert.equal(advent.giftFor(5)[0].value, 'snow');
assert.deepEqual(advent.recordExport({ badgeOutline: 'snow' }, december(8)).unlocked, [8]);
assert.deepEqual(advent.recordExport({ websiteTheme: 'christmas' }, december(14)).unlocked, [14]);
assert(advent.owns('websiteFont', 'Yellowtail'));
assert.equal(advent.owns('websiteFont', 'ChristmasLightsIndoor'), false);

console.log('Advent passed: festive first unlocks across 300 schedules, all date boundaries, Day 1 persistence, badge-frame quests, legacy saves, and all 24 gifts.');
