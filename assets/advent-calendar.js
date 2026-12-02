import { setupCustomization } from './advent-customization.js';
import { createAdventProgress, progressKey } from './advent-progress.js';
import { describeQuest, doorAvailability, isAdventEnded, makeSchedule } from './advent-quests.js';

const trigger = document.getElementById('adventCalendarButton');
const dialog = document.getElementById('adventCalendar');
const giftDialog = document.getElementById('adventGiftDialog');
const unboxDialog = document.getElementById('adventUnboxDialog');
const unboxDoor = document.getElementById('adventUnboxDoor');
const unboxPanel = document.getElementById('adventUnboxPanel');
const unboxDay = document.getElementById('adventUnboxDay');
const unboxReward = document.getElementById('adventUnboxReward');
const giftSound = document.getElementById('adventGiftSound');
const doors = document.getElementById('adventDoors');
const detail = document.getElementById('adventDetails');
const unboxStatus = document.getElementById('adventUnboxStatus');
const openedCount = document.getElementById('adventOpenedCount');
const openedProgress = document.getElementById('adventOpenedProgress');
const storageWarning = document.getElementById('adventStorageWarning');
const exportStatus = document.getElementById('exportStatus');
const schedule = makeSchedule();
const progress = createAdventProgress(schedule);
const customization = setupCustomization(progress.owns);
const doorButtons = [];
const revealed = new Set();
const statusLabels = { future: 'Locked', today: 'Today’s quest', 'catch-up': 'Catch-up quest', ready: 'Ready to unbox', opened: 'Gift opened' };
const doorLabels = { future: 'Locked', today: 'Today', 'catch-up': 'Catch-up', ready: 'Ready', opened: 'Opened' };
const tapLabels = ['Two taps left', 'One more tap', 'Opening your gift…'];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let selectedIndex = 0;
let renderedDate;
let showingReward = false;
let unboxing;
let soundPrepared = false;
let midnightTimer;

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function selectDoor(index, deviceDate) {
  selectedIndex = index;
  renderedDate = deviceDate.toDateString();
  openedCount.textContent = `${progress.openedCount} / ${schedule.length} earned`;
  openedProgress.value = progress.openedCount;
  storageWarning.hidden = progress.canSave;
  doorButtons.forEach((button, buttonIndex) => {
    const day = buttonIndex + 1;
    const status = doorAvailability(day, deviceDate);
    const availability = status !== 'future' && progress.isOpen(day) ? (revealed.has(day) ? 'opened' : 'ready') : status;
    button.dataset.availability = availability;
    button.setAttribute('aria-pressed', String(index === buttonIndex));
    button.setAttribute('aria-label', `December ${day}: ${statusLabels[availability]}`);
    button.setAttribute('aria-controls', availability === 'ready' ? unboxDialog.id : giftDialog.id);
    button.querySelector('.advent-door-mark').textContent = doorLabels[availability];
    if (status === 'today') button.setAttribute('aria-current', 'date');
    else button.removeAttribute('aria-current');
  });
}

function action(label, className, onClick) {
  const button = element('button', `advent-return ${className}`, label);
  button.type = 'button';
  button.addEventListener('click', onClick);
  return button;
}

function renderGift(deviceDate, unboxed = false) {
  const targetPanel = unboxed ? unboxReward : detail;
  const day = selectedIndex + 1;
  const isFinale = day === schedule.length;
  const giftPlan = schedule[selectedIndex];
  const heading = element('div', 'advent-detail-heading');
  const date = element('p', 'advent-kicker', unboxed ? 'Gift unboxed' : `December ${day}, 2026`);
  const title = element('h2', 'advent-detail-title', isFinale ? 'Christmas Eve finale' : `Door ${String(day).padStart(2, '0')}`);
  title.id = unboxed ? 'adventUnboxedTitle' : 'adventGiftTitle';
  if (unboxed) title.tabIndex = -1;
  const titleBlock = element('div', 'advent-detail-date');
  titleBlock.append(date, title);
  heading.append(titleBlock);

  const status = doorAvailability(day, deviceDate);
  const quest = element('div', 'advent-quest');
  const actions = element('div', 'advent-gift-actions');
  const continueButton = action('Continue', '', unboxed ? closeUnboxing : closeGift);
  if (status === 'future') {
    quest.append(element('p', 'advent-kicker', 'Locked'), element('p', 'advent-quest-copy', `Opens December ${day}, 2026`));
    actions.append(continueButton);
    targetPanel.replaceChildren(heading, quest, actions);
    return;
  }

  const earned = progress.isOpen(day);
  const opened = earned && (unboxed || showingReward);
  const gift = element('span', 'advent-gift');
  if (opened) gift.classList.add('advent-gift--opened');
  if (unboxed) gift.classList.add('advent-gift--opening');
  gift.setAttribute('aria-hidden', 'true');
  gift.append(element('span', 'advent-gift-lid'), element('span', 'advent-gift-box'));
  heading.append(gift);
  const availability = element('p', 'advent-kicker advent-availability', opened ? statusLabels.opened : earned ? 'Quest complete' : statusLabels[status]);
  const count = progress.count(day);
  const target = giftPlan.quest.target;
  const progressLabel = `${count} / ${target} ${isFinale ? 'gifts opened' : 'exports'}`;
  const questProgress = element('progress', 'advent-progress');
  questProgress.max = target;
  questProgress.value = count;
  questProgress.setAttribute('aria-label', 'Quest progress');
  quest.append(element('p', 'advent-kicker', isFinale ? 'Finale quest' : 'Quest'),
    element('p', 'advent-quest-copy', describeQuest(giftPlan.quest)),
    element('p', 'advent-quest-copy advent-quest-count', progressLabel), questProgress);
  const reward = element('div', 'advent-reward');
  if (opened) {
    const prizes = progress.giftFor(day).filter(({ key, value }) => progress.owns(key, value));
    reward.append(element('p', 'advent-kicker', prizes.length > 1 ? 'Rewards unlocked' : 'Reward unlocked'));
    const feedback = element('p', 'advent-quest-copy');
    feedback.setAttribute('role', 'status');
    let picker;
    if (prizes.length > 1) {
      const label = element('label', 'advent-quest-copy', 'Select a reward to equip:');
      picker = element('select', 'advent-reward-picker');
      for (const [index, prize] of prizes.entries()) picker.add(new Option(`${prize.label} — ${prize.category}`, index));
      label.append(picker);
      reward.append(label);
    } else if (prizes.length === 1) {
      reward.append(element('p', 'advent-quest-copy advent-prize-name', prizes[0].label));
    }
    if (prizes.length) {
      reward.append(feedback);
      actions.append(action('Choose', 'advent-choose', () => {
        if (!calendarAvailable(new Date())) return;
        const prize = prizes[picker?.selectedIndex ?? 0];
        if (customization.equipReward(prize)) feedback.textContent = `${prize.label} equipped.`;
      }));
    }
  } else if (earned) {
    if (revealed.has(day)) {
      actions.append(action('View reward', 'advent-choose', () => {
        const date = new Date();
        if (!calendarAvailable(date)) return;
        showGift(date, true);
        detail.querySelector('.advent-choose')?.focus();
      }));
    } else {
      reward.append(element('p', 'advent-quest-copy', 'Return to the calendar and select this door to unbox your gift.'));
    }
  } else {
    reward.append(element('p', 'advent-kicker', 'Reward sealed'));
    actions.append(action('Back to Badge Creator', '', () => {
      closeGift();
      dialog.close();
    }));
  }
  actions.append(continueButton);
  if (unboxed) targetPanel.replaceChildren(heading, reward, actions);
  else targetPanel.replaceChildren(heading, availability, quest, reward, actions);
}

function stopGiftSound() {
  giftSound.pause();
  giftSound.currentTime = 0;
}

function closeGift() {
  if (giftDialog.open) giftDialog.close();
}

function showGift(date, reward = false) {
  showingReward = reward;
  renderGift(date);
  if (!giftDialog.open) {
    doorButtons[selectedIndex].focus({ preventScroll: true });
    giftDialog.showModal();
  }
}

function resetUnboxing() {
  if (!unboxing) return;
  unboxing.animation?.cancel();
  if (unboxing.taps) stopGiftSound();
  unboxing = undefined;
}

function closeUnboxing() {
  resetUnboxing();
  if (unboxDialog.open) unboxDialog.close();
}

function calendarAvailable(date) {
  const ended = isAdventEnded(date);
  trigger.hidden = ended;
  if (ended) {
    closeUnboxing();
    closeGift();
    if (dialog.open) dialog.close();
  }
  return !ended;
}

function shakeDoor(attempt) {
  if (reduceMotion.matches || !unboxPanel.animate) return;
  const distance = [4, 10, 17][attempt.taps - 1];
  const tilt = [1.4, 3, 5][attempt.taps - 1];
  attempt.animation = unboxPanel.animate([
    { transform: 'none' },
    { transform: `translateX(${-distance}px) rotate(${-tilt}deg)` },
    { transform: `translateX(${distance}px) rotate(${tilt}deg)` },
    { transform: `translateX(${-distance * .65}px) rotate(${-tilt * .65}deg)` },
    { transform: `translateX(${distance * .3}px) rotate(${tilt * .3}deg)` },
    { transform: 'none' },
  ], { duration: [240, 315, 330][attempt.taps - 1] });
}

async function finishUnboxing(attempt) {
  try {
    await attempt.animation?.finished;
    if (unboxing !== attempt || !unboxDialog.open) return;
    unboxDialog.dataset.phase = 'swing';
    if (!reduceMotion.matches && unboxPanel.animate) {
      attempt.animation = unboxPanel.animate([
        { transform: 'rotateY(0deg)', transformOrigin: '13% center', opacity: 1 },
        { transform: 'rotateY(-6deg)', transformOrigin: '13% center', opacity: 1, offset: .12 },
        { transform: 'rotateY(62deg)', transformOrigin: '13% center', opacity: 1, offset: .66 },
        { transform: 'rotateY(92deg)', transformOrigin: '13% center', opacity: 0 },
      ], { duration: 690, easing: 'cubic-bezier(.32,.15,.3,1)', fill: 'forwards' });
      await attempt.animation.finished;
    } else {
      await new Promise(resolve => window.setTimeout(resolve, 160));
    }
  } catch {
    return;
  }
  if (unboxing !== attempt || !unboxDialog.open) return;
  stopGiftSound();
  const date = new Date();
  if (!calendarAvailable(date)) return;
  if (doorAvailability(attempt.index + 1, date) === 'future') {
    closeUnboxing();
    return;
  }
  revealed.add(attempt.index + 1);
  selectDoor(attempt.index, date);
  renderGift(date, true);
  unboxDialog.dataset.phase = 'revealed';
  unboxStatus.textContent = 'Reward revealed';
  unboxReward.hidden = false;
  unboxReward.querySelector('h2').focus({ preventScroll: true });
}

function advanceUnboxing() {
  const date = new Date();
  if (!calendarAvailable(date) || !unboxDialog.open || !unboxing || unboxing.taps === tapLabels.length) return;
  const attempt = unboxing;
  if (doorAvailability(attempt.index + 1, date) === 'future') {
    closeUnboxing();
    return;
  }

  attempt.taps++;
  attempt.animation?.cancel();
  attempt.animation = undefined;
  unboxDialog.dataset.phase = attempt.taps;
  unboxStatus.textContent = tapLabels[attempt.taps - 1];
  if (attempt.taps === 1) giftSound.play().catch(() => {});
  shakeDoor(attempt);
  if (attempt.taps === tapLabels.length) finishUnboxing(attempt);
}

function openDoor(index, image) {
  const date = new Date();
  if (!calendarAvailable(date) || !dialog.open || giftDialog.open || unboxDialog.open) return;
  selectDoor(index, date);
  const day = index + 1;
  if (doorAvailability(day, date) === 'future' || !progress.isOpen(day) || revealed.has(day)) {
    showGift(date);
    return;
  }

  resetUnboxing();
  unboxing = { index, taps: 0 };
  unboxDialog.dataset.phase = 'ready';
  unboxDay.textContent = `Christmas Advent · Door ${String(day).padStart(2, '0')}`;
  unboxStatus.textContent = 'Tap the door to begin';
  unboxReward.hidden = true;
  unboxReward.replaceChildren();

  const art = element('img', 'advent-unbox-image');
  art.alt = '';
  art.width = 1193;
  art.height = 1318;
  art.decoding = 'async';
  art.fetchPriority = 'high';
  if (image.complete && image.naturalWidth) {
    unboxPanel.style.setProperty('--unbox-preview', `url("${image.currentSrc}")`);
  } else {
    unboxPanel.style.removeProperty('--unbox-preview');
  }
  art.addEventListener('load', () => {
    if (art.parentElement === unboxPanel) unboxPanel.style.removeProperty('--unbox-preview');
  }, { once: true });
  art.addEventListener('error', () => art.removeAttribute('srcset'), { once: true });
  unboxPanel.replaceChildren(art);
  setDoorArtwork(art, day, 'min(78vw, 22rem, max(8rem, calc(78dvh - 7.5rem)))');
  doorButtons[index].focus({ preventScroll: true });
  unboxDialog.showModal();
  if (!soundPrepared) {
    soundPrepared = true;
    giftSound.preload = 'auto';
    giftSound.load();
  }
}

function setDoorArtwork(image, day, sizes) {
  const original = new URL(`./doors/${day}.png`, import.meta.url).href;
  const preview = new URL(`./doors/previews/${day}.png`, import.meta.url).href;
  image.sizes = sizes;
  image.srcset = `${preview} 384w, ${original} 1193w`;
  image.src = original;
}

function loadDoorImage(image) {
  const day = image.dataset.day;
  if (!day) return;
  delete image.dataset.day;
  doorImageObserver?.unobserve(image);
  setDoorArtwork(image, day, '(max-width: 590px) 22vw, (max-width: 875px) 14vw, 118px');
}

const doorImageObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) if (isIntersecting) loadDoorImage(target);
}, { root: dialog }) : null;

schedule.forEach((_, index) => {
  const day = index + 1;
  const isFinale = day === schedule.length;
  const button = element('button', `advent-door${isFinale ? ' advent-door-finale' : ''}`);
  button.type = 'button';
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-controls', 'adventGiftDialog');
  const art = element('span', 'advent-door-art');
  const image = element('img', 'advent-door-image');
  image.alt = '';
  image.width = 1193;
  image.height = 1318;
  image.loading = 'lazy';
  image.decoding = 'async';
  image.dataset.day = day;
  image.addEventListener('error', () => image.removeAttribute('srcset'), { once: true });
  art.append(image);
  const caption = element('span', 'advent-door-caption');
  caption.append(element('span', 'advent-door-number', String(day).padStart(2, '0')), element('span', 'advent-door-mark'));
  button.append(art, caption);
  button.addEventListener('click', () => openDoor(index, image));
  doors.append(button);
  doorButtons.push(button);
  if (doorImageObserver) doorImageObserver.observe(image);
  else loadDoorImage(image);
});

function selectTodaysDoor(date = new Date()) {
  const todayIndex = schedule.findIndex((_, index) => doorAvailability(index + 1, date) === 'today');
  selectDoor(todayIndex === -1 ? selectedIndex : todayIndex, date);
}

trigger.addEventListener('click', () => {
  const date = new Date();
  if (!calendarAvailable(date) || dialog.open) return;
  resetUnboxing();
  if (progress.refresh(date).unlocked.length) customization.refresh();
  selectTodaysDoor(date);
  dialog.showModal();
});

function refreshCalendarDate() {
  const date = new Date();
  const midnight = new Date(date);
  midnight.setHours(24, 0, 0, 0);
  window.clearTimeout(midnightTimer);
  midnightTimer = window.setTimeout(refreshCalendarDate, midnight - date);
  if (!calendarAvailable(date) || !dialog.open || date.toDateString() === renderedDate) return;
  if (unboxing && doorAvailability(unboxing.index + 1, date) === 'future') closeUnboxing();
  if (progress.refresh(date).unlocked.length) customization.refresh();
  selectDoor(selectedIndex, date);
  if (giftDialog.open) renderGift(date);
}

refreshCalendarDate();
window.addEventListener('focus', refreshCalendarDate);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refreshCalendarDate();
});
window.addEventListener('storage', event => {
  if (event.key !== progressKey) return;
  progress.sync();
  customization.refresh();
  const date = new Date();
  if (calendarAvailable(date) && dialog.open) {
    selectDoor(selectedIndex, date);
    if (giftDialog.open) renderGift(date);
  }
});
unboxDoor.addEventListener('click', advanceUnboxing);
unboxDoor.addEventListener('keydown', event => {
  if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
});
document.getElementById('adventUnboxClose').addEventListener('click', closeUnboxing);
unboxDialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeUnboxing();
});
unboxDialog.addEventListener('close', () => {
  if (!unboxDialog.open) resetUnboxing();
});
dialog.addEventListener('close', () => {
  if (dialog.open) return;
  closeUnboxing();
  closeGift();
  const next = trigger.hidden ? document.getElementById('updateLogButton') : trigger;
  next.focus({ preventScroll: true });
});

document.addEventListener('badgecreator:png-ready', event => {
  const date = new Date();
  if (!calendarAvailable(date)) return;
  const { advanced, unlocked } = progress.recordExport(event.detail, date);
  if (advanced.length) {
    const day = advanced.includes(selectedIndex + 1) ? selectedIndex + 1 : advanced[0];
    const target = schedule[day - 1].quest.target;
    exportStatus.textContent += ` Advent Day ${day}: ${progress.count(day)} / ${target} exports.${progress.canSave ? '' : ' Progress could not be saved.'}`;
  }
  if (unlocked.length) {
    customization.refresh();
    exportStatus.textContent += ` ${unlocked.length === 1 ? `Door ${unlocked[0]} is` : `${unlocked.length} gifts are`} ready to unbox in the Advent Calendar.`;
  }
  if (dialog.open && (advanced.length || unlocked.length)) {
    selectDoor(selectedIndex, date);
    if (giftDialog.open) renderGift(date);
  }
});
