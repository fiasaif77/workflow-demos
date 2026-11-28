const byId = id => document.getElementById(id);
const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: 0
});
const unitPrice = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

function showResult(section) {
  const heading = section.querySelector('h2');
  heading.setAttribute('tabindex', '-1');
  heading.focus({ preventScroll: true });
  if (heading.getBoundingClientRect().bottom <= window.innerHeight) return;
  section.scrollIntoView({ block: 'start', behavior: 'instant' });
}

const orders = [
  { id: '104', label: 'Retail order', lot: 'M42', units: 1 },
  { id: '105', label: 'Gift order', lot: 'M42', units: 2 },
  { id: '106', label: 'Retail order', lot: 'M24', units: 2 },
  { id: '103', label: 'Retail order', lot: 'M42', units: 1, shipped: true }
];
const affectedStock = 12;
const spareLot = 'M24';
const regularStock = 3;
const replenishment = 3;

export function recoverBatch(processed, confirmed, restocked) {
  const stock = regularStock + (restocked ? replenishment : 0);
  const committed = orders
    .filter(order => order.lot === spareLot && !order.shipped)
    .reduce((total, order) => total + order.units, 0);
  let spare = stock - committed;
  let rerouted = 0;
  let paused = 0;
  const decisions = orders.map(order => {
    if (!processed) return { text: order.shipped ? 'Dispatched' : 'Picking' };
    if (!confirmed) return { text: order.shipped ? 'Check dispatch record' : 'Verify lot first', tone: 'hold' };
    if (order.lot === spareLot) return { text: 'Continues on M24', tone: 'good' };
    if (order.shipped) return { text: 'Follow-up assigned', tone: 'hold' };
    if (spare < order.units) {
      paused++;
      return { text: 'Paused · needs ' + order.units + ' units', tone: 'hold' };
    }
    spare -= order.units;
    rerouted++;
    return { text: 'Rerouted to M24', tone: 'good' };
  });
  return { decisions, held: processed && confirmed ? affectedStock : 0, rerouted, paused, stock, spare };
}

function initBatch() {
  const form = byId('hold-form');
  const notice = byId('notice-type');
  const shelfButton = byId('restock');
  const status = byId('batch-status');
  const note = byId('batch-note');
  let processed = false;
  let restocked = false;

  function shelf(target, count, stateAt) {
    target.replaceChildren(...Array.from({ length: count }, (_, index) => {
      const item = document.createElement('span');
      item.className = 'stock-unit';
      item.dataset.state = stateAt(index);
      return item;
    }));
  }

  function render() {
    const confirmed = notice.value === 'confirmed';
    const state = recoverBatch(processed, confirmed, restocked);
    byId('notice-lot').textContent = confirmed ? 'Batch M42' : 'M42 or M24';
    byId('notice-label').textContent = confirmed ? 'Olive totes' : 'Unclear lot tag';
    byId('notice-copy').textContent = confirmed
      ? '“The print rubs off on the olive totes in M42. Please hold that batch before dispatch.”'
      : '“The print rubs off on the olive totes. I can’t tell if the tag says M42 or M24.”';

    byId('defect-caption').textContent = state.held ? state.held + ' units on hold' : affectedStock + ' in stock';
    shelf(byId('defect-stock'), affectedStock, () => state.held ? 'held' : 'available');
    byId('good-caption').textContent = state.spare + (state.spare === 1 ? ' spare unit' : ' spare units');
    shelf(byId('good-stock'), state.stock, index => index < state.stock - state.spare ? 'used' : 'spare');

    byId('order-list').innerHTML = orders.map((order, index) => {
      const outcome = state.decisions[index];
      return `<li><div><strong class="order-id">#${order.id} · ${order.label}</strong>
        <span class="order-origin">${order.units} ${order.units === 1 ? 'unit' : 'units'} · ${order.lot}${order.shipped ? ' · Already shipped' : ''}</span>
        </div><strong class="order-result" data-tone="${outcome.tone || ''}">${outcome.text}</strong></li>`;
    }).join('');

    status.textContent = !processed ? 'Three orders are being picked. One has already shipped.'
      : confirmed ? `${state.held} units held · ${state.rerouted} rerouted · ${state.paused} paused`
        : 'Quality verification needed before the affected picks can continue.';
    note.hidden = !processed;
    note.textContent = confirmed
      ? 'Order #103 already shipped. A follow-up task was assigned to Quality.'
      : 'Task for Quality · Confirm the lot from the carton label before placing a stock hold or reassigning picks.';
    shelfButton.hidden = !processed || !confirmed || restocked || state.paused === 0;
  }

  notice.addEventListener('change', () => {
    processed = false;
    restocked = false;
    render();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    processed = true;
    render();
    showResult(document.querySelector('.batch-bench'));
  });
  shelfButton.addEventListener('click', () => {
    restocked = true;
    render();
    showResult(document.querySelector('.batch-bench'));
  });
  render();
}

const offers = [
  { id: 'A', name: 'Birch Supply', capacity: 100, cents: 480, freight: 4000, day: 5, arrival: 'Next Tuesday',
    excerpt: 'We can cover all 100 at $4.80 each. First delivery is Tuesday. Freight is $40.' },
  { id: 'B', name: 'Juniper Goods', capacity: 60, cents: 580, freight: 2500, day: 0, arrival: 'Thursday',
    excerpt: 'Up to 60 units can arrive Thursday at $5.80 each, plus $25 shipping.' },
  { id: 'C', name: 'Hearth Wholesale', capacity: 60, cents: 620, freight: 1500, day: 1, arrival: 'Friday',
    excerpt: 'We can deliver a maximum of 60 on Friday. Unit price $6.20, freight $15.' }
];
const demand = 100;

export function findBuyingPlan(deadline) {
  const capacity = offers.map(offer => offer.day <= deadline ? offer.capacity : 0);
  const fill = Math.min(demand, capacity.reduce((sum, quantity) => sum + quantity, 0));
  let best;
  for (let a = 0; a <= Math.min(fill, capacity[0]); a++) {
    for (let b = 0; b <= Math.min(fill - a, capacity[1]); b++) {
      const c = fill - a - b;
      if (c > capacity[2]) continue;
      const quantities = [a, b, c];
      const costs = quantities.map((quantity, index) => quantity
        ? quantity * offers[index].cents + offers[index].freight : 0);
      const total = costs.reduce((sum, cost) => sum + cost, 0);
      if (!best || total < best.total) best = { quantities, costs, total, fill };
    }
  }
  return best;
}

function initBuying() {
  const form = byId('buy-form');
  const date = byId('due-date');
  const bids = byId('bid-grid');
  const panel = byId('buy-plan');
  const approve = byId('approve-buy');
  const documents = byId('buy-documents');
  let planned = false;
  let approved = false;

  function showDocs(drafts) {
    documents.innerHTML = drafts.map(([title, line]) =>
      `<div class="buy-document"><strong>${title}</strong><span>${line}</span></div>`).join('');
  }

  function render() {
    const deadline = Number(date.value);
    const dayLabel = date.selectedOptions[0].textContent;
    const plan = findBuyingPlan(deadline);
    bids.innerHTML = offers.map((offer, index) => {
      const allocated = planned ? plan.quantities[index] : 0;
      const late = planned && offer.day > deadline;
      const status = allocated ? allocated + ' units allocated' : late ? 'Arrives too late' : planned ? 'Available as backup' : 'Offer received';
      return `<li class="bid" data-state="${allocated ? 'chosen' : late ? 'late' : 'open'}">
        <span class="bid-meta">Offer ${offer.id}</span><h3>${offer.name}</h3>
        <dl class="bid-terms"><dt>Arrives</dt><dd>${offer.arrival}</dd><dt>Available</dt><dd>${offer.capacity} units</dd>
        <dt>Per unit</dt><dd>${unitPrice.format(offer.cents / 100)}</dd><dt>Freight</dt><dd>${dollars.format(offer.freight / 100)}</dd></dl>
        <p class="bid-outcome">${status}</p><details><summary>Read the quote</summary><q>${offer.excerpt}</q></details></li>`;
    }).join('');
    panel.hidden = !planned;
    if (!planned) return;

    const short = demand - plan.fill;
    const planTitle = byId('plan-title');
    const allocation = byId('allocation');
    const caption = byId('allocation-caption');
    const segments = offers.flatMap((offer, index) => plan.quantities[index] ? [{
      id: offer.id, label: offer.name, units: plan.quantities[index]
    }] : []);
    if (short) segments.push({ id: 'short', label: 'Unfilled', units: short });
    const breakdown = segments.map(segment => segment.label + ' ' + segment.units).join(' · ');

    planTitle.textContent = short ? `${plan.fill} units by ${dayLabel}. ${short} still needed.`
      : `All 100 arrive by ${dayLabel}.`;
    byId('plan-price').textContent = dollars.format(plan.total / 100) + (short ? ' for available units' : ' including freight');
    allocation.hidden = caption.hidden = false;
    allocation.setAttribute('aria-label', breakdown);
    allocation.replaceChildren(...segments.map(segment => {
      const part = document.createElement('span');
      part.dataset.segment = segment.id;
      part.style.flex = String(segment.units);
      return part;
    }));
    caption.textContent = breakdown;

    approve.hidden = !!short;
    approve.disabled = approved;
    approve.textContent = approved ? 'Purchase orders drafted' : 'Approve and draft purchase orders ↗';
    const drafts = approved ? offers.flatMap((offer, index) => {
      const allocated = plan.quantities[index];
      return allocated ? [[`Draft PO–${offer.id} · ${offer.name}`,
        `${allocated} units · ${dollars.format(plan.costs[index] / 100)} with freight · ${offer.arrival}`]] : [];
    }) : short ? [['Draft follow-up · Hearth Wholesale',
      `Can you deliver ${short} units by ${dayLabel}? Please confirm arrival and freight.`]] : [];
    showDocs(drafts);
  }

  date.addEventListener('change', () => {
    approved = false;
    render();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    planned = true;
    render();
    showResult(panel);
  });
  approve.addEventListener('click', () => {
    approved = true;
    render();
  });
  render();
}

if (typeof document !== 'undefined') {
  if (document.body.dataset.workflow === 'batch') initBatch();
  if (document.body.dataset.workflow === 'buying') initBuying();
}
