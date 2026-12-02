import { badgeFonts, categories, rewards } from './advent-catalog.js';

const closingDate = 20261225;
const localDateKey = date => date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();

export function isAdventEnded(date) {
  return localDateKey(date) >= closingDate;
}

export function doorAvailability(day, date) {
  const today = localDateKey(date);
  const doorDate = 20261200 + day;
  if (today >= closingDate) return 'ended';
  if (!Number.isFinite(today) || today < doorDate) return 'future';
  return today === doorDate ? 'today' : 'catch-up';
}

export function makeSchedule(seed = 20261201) {
  function randomIndex(length) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return Math.floor(seed / 2 ** 32 * length);
  }

  const christmas = rewards.find(({ key, value }) => key === 'theme' && value === 'christmas');
  const pools = new Map(categories.map(([key]) => [key, rewards.filter(reward => reward.key === key && reward !== christmas)]));
  const schedule = [{
    rewards: [christmas],
    quest: { type: 'export', target: 5, field: 'template', values: ['holiday1.png', 'holiday2.png'], instruction: 'using the Holiday or Holiday (Rare) template' },
  }];

  while (schedule.length < 23) {
    const active = [...pools.values()].filter(pool => pool.length);
    if (!active.length) throw new Error('The Advent catalog needs at least 23 individual rewards.');
    while (active.length && schedule.length < 23) {
      const [pool] = active.splice(randomIndex(active.length), 1);
      const [reward] = pool.splice(randomIndex(pool.length), 1);
      const target = randomIndex(15) + 1;
      const [font, fontLabel] = badgeFonts[randomIndex(badgeFonts.length)];
      const previousFrames = schedule.flatMap(({ rewards }, index) => rewards
        .filter(prize => prize.key === 'badgeOutline')
        .map(prize => ({ value: prize.value, day: index + 1 })));
      const quests = [
        { field: 'badgeFont', values: [font.toLowerCase()], instruction: `using the ${fontLabel} badge font` },
        { field: 'websiteTheme', values: ['christmas'], instruction: 'with the reward from Door 01 equipped' },
      ];
      if (previousFrames.length) {
        const frame = previousFrames[randomIndex(previousFrames.length)];
        quests.push({ field: 'badgeOutline', values: [frame.value], rewardDay: frame.day, instruction: `with the badge frame from Door ${String(frame.day).padStart(2, '0')} equipped` });
      }
      schedule.push({ rewards: [reward], quest: { type: 'export', target, ...quests[randomIndex(quests.length)] } });
    }
  }

  schedule.push({ rewards: [...pools.values()].flat(), quest: { type: 'gifts', target: schedule.length } });
  return schedule;
}

export function describeQuest({ type, target, instruction }) {
  if (type === 'gifts') return `Open all ${target} earlier gifts.`;
  return `Export ${target} ${target === 1 ? 'badge' : 'badges'} ${instruction}.`;
}
