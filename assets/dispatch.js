import { planDispatch, draftDispatchUpdates, technicians, visitSlots } from './dispatch-planner.js';

const byId = id => document.getElementById(id);
const timeline = byId('day-map');
const schedule = byId('schedule');
const changes = byId('change');
const approve = byId('approve');
const status = byId('dispatch-status');
const drafts = byId('dispatch-drafts');
const controls = [...byId('disruptions').querySelectorAll('input')];
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
let proposedUpdates = [];

function summary(plan) {
  const counts = Object.fromEntries(['moved', 'held', 'new'].map(change =>
    [change, plan.filter(job => job.change === change).length]));
  return [counts['new'] ? `${counts['new']} urgent visit added` : '',
    counts.moved ? `${counts.moved} moved` : '',
    counts.held ? `${counts.held} on hold` : ''].filter(Boolean).join(' · ') || 'All original appointments fit.';
}

function renderPlan() {
  const options = Object.fromEntries(controls.map(control => [control.value, control.checked]));
  const proposed = planDispatch(options);
  const previous = new Map([...timeline.querySelectorAll('[data-job]')].map(cell =>
    [cell.dataset.job, cell.getBoundingClientRect()]));

  changes.textContent = summary(proposed);
  timeline.innerHTML = `<div class="day-axis"><span>Tech</span>${visitSlots.map(time => `<span>${time}</span>`).join('')}</div>` +
    technicians.map(({ name }) => {
      const cells = visitSlots.map((_, slot) => {
        const job = proposed.find(item => item.placement?.tech === name && item.placement.slot === slot);
        if (job) return `<div class="day-slot occupied" data-job="${job.id}" data-change="${job.change}" title="${job.title}">${job.id}</div>`;
        return `<div class="day-slot">${name === 'Musa' && options.absence ? 'Off' : '—'}</div>`;
      });
      return `<div class="day-track"><strong>${name}</strong>${cells.join('')}</div>`;
    }).join('');

  schedule.innerHTML = proposed.map(job => {
    const destination = job.placement ? job.placement.tech + ' · ' + visitSlots[job.placement.slot] : 'On hold';
    return `<li><div><strong>${job.id} · ${job.title}</strong><p>${job.reason}</p></div>
      <span class="dispatch-destination" data-change="${job.change}">${destination}</span></li>`;
  }).join('');

  proposedUpdates = draftDispatchUpdates(proposed);
  approve.disabled = proposedUpdates.length === 0;
  drafts.hidden = true;
  drafts.replaceChildren();
  status.textContent = proposedUpdates.length ? 'Review the changes before drafting customer updates.' :
    'The original schedule needs no customer updates.';

  if (motion.matches) return;
  for (const cell of timeline.querySelectorAll('[data-job]')) {
    const before = previous.get(cell.dataset.job);
    if (!before) continue;
    const after = cell.getBoundingClientRect();
    const x = before.left - after.left;
    const y = before.top - after.top;
    if (x || y) cell.animate([
      { transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }
    ], { duration: 460, easing: 'cubic-bezier(.2,.75,.25,1)' });
  }
}

for (const control of controls) control.addEventListener('change', renderPlan);

byId('try-disruptions').addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  for (const control of controls) control.checked = control.value !== 'urgent';
  renderPlan();
});

approve.addEventListener('click', () => {
  if (!proposedUpdates.length || approve.disabled) return;
  drafts.innerHTML = '<h3>Draft customer updates</h3><ul class="lab-list">' + proposedUpdates.map(update =>
    `<li><strong>${update.id} · ${update.title}</strong><p>${update.text}</p></li>`).join('') + '</ul>';
  drafts.hidden = false;
  status.textContent = proposedUpdates.length + (proposedUpdates.length === 1 ? ' draft ready for review.' : ' drafts ready for review.');
  approve.disabled = true;
});

renderPlan();
