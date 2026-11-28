export const visitSlots = ['09:00', '11:00', '13:00'];
export const technicians = [
  { name: 'Musa', skills: ['general'] },
  { name: 'Maya', skills: ['electrical', 'general'] }
];

const visits = [
  { id: 'J01', title: 'Electrical fault', skill: 'electrical', original: { tech: 'Maya', slot: 0 } },
  { id: 'J02', title: 'Routine inspection', skill: 'general', original: { tech: 'Musa', slot: 0 } },
  { id: 'J03', title: 'Filter replacement', skill: 'general', earliest: 1, part: 'filter',
    original: { tech: 'Musa', slot: 1 } }
];
const urgentVisit = { id: 'J04', title: 'Urgent electrical fault', skill: 'electrical', latest: 0, urgent: true };

function outranks(left, right) {
  for (const [index, value] of left.entries()) {
    if (value !== right[index]) return value > right[index];
  }
  return false;
}

export function planDispatch({ absence = false, urgent = false, parts = false } = {}) {
  const jobs = urgent ? [urgentVisit, ...visits] : visits;
  const available = technicians.filter(tech => !absence || tech.name !== 'Musa');
  const choices = jobs.map(job => {
    if (job.part && parts) return [];
    return visitSlots.flatMap((_, slot) => {
      if (slot < (job.earliest ?? 0) || slot > (job.latest ?? visitSlots.length - 1)) return [];
      return available.filter(tech => tech.skills.includes(job.skill)).map(tech => ({ tech: tech.name, slot }));
    });
  });

  let best;
  const occupied = new Set();
  const placements = [];

  function search(index, score) {
    if (index === jobs.length) {
      if (!best || outranks(score, best.score)) best = { score, placements: [...placements] };
      return;
    }

    const job = jobs[index];
    for (const placement of choices[index]) {
      const key = placement.tech + '/' + placement.slot;
      if (occupied.has(key)) continue;
      const unchanged = job.original?.tech === placement.tech && job.original.slot === placement.slot;
      const shift = Math.abs(placement.slot - (job.original?.slot ?? 0));
      occupied.add(key);
      placements.push(placement);
      // Cover emergencies first, fill the most visits, then preserve existing appointments.
      search(index + 1, [score[0] + Number(!!job.urgent), score[1] + 1,
        score[2] + Number(unchanged), score[3] - shift, score[4] - placement.slot]);
      placements.pop();
      occupied.delete(key);
    }
    placements.push(null);
    search(index + 1, score);
    placements.pop();
  }

  search(0, [0, 0, 0, 0, 0]);
  return jobs.map((job, index) => {
    const placement = best.placements[index];
    let change;
    let reason;
    if (!placement) {
      change = 'held';
      reason = job.part && parts ? 'Filter delivery pending' : 'No qualified slot fits the visit window';
    } else if (!job.original) {
      change = 'new';
      reason = 'First available electrical slot';
    } else if (job.original.tech !== placement.tech || job.original.slot !== placement.slot) {
      change = 'moved';
      reason = 'Was ' + job.original.tech + ' at ' + visitSlots[job.original.slot];
    } else {
      change = 'unchanged';
      reason = 'Original appointment kept';
    }
    return { ...job, placement, change, reason };
  });
}

export function draftDispatchUpdates(plan) {
  return plan.flatMap(job => {
    if (job.change === 'unchanged') return [];
    if (job.change === 'held') {
      return [{ id: job.id, title: 'Delay notice', text: job.reason + '. The team will confirm a new time.' }];
    }
    const title = job.change === 'new' ? 'New visit confirmation'
      : job.original.slot === job.placement.slot ? 'Technician update' : 'Reschedule notice';
    return [{ id: job.id, title, text: 'Proposed visit with ' + job.placement.tech + ' at ' +
      visitSlots[job.placement.slot] + '.' }];
  });
}
