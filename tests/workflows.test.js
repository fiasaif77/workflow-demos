import assert from 'node:assert/strict';
import { test } from 'node:test';

import { evaluate, control, measure } from '../assets/demo-engine.js';
import { planDispatch, draftDispatchUpdates } from '../assets/dispatch-planner.js';
import { canApprove, inspect, invoiceFor } from '../assets/invoices.js';
import { findBuyingPlan, recoverBatch } from '../assets/operations-demo.js';

for (const demo of ['intake', 'clauses', 'copilot', 'health', 'control']) {
  test(`${demo} passes its built-in evaluation`, () => {
    const result = evaluate(demo);
    assert.ok(result.total > 0);
    assert.equal(result.passed, result.total, result.results.filter(item => !item.pass).map(item => item.name).join(', '));
  });
}

test('the fictional policy sample permits only one additional send', () => {
  const result = control({ settings: { sentToday: 499, requireApproval: false } });
  assert.equal(result.rows.filter(row => row.outcome === 'sent').length, 1);
  assert.ok(result.rows.some(row => row.outcome === 'deferred'));
});

test('dispatch schedules every urgent visit without double-booking', () => {
  for (const absence of [false, true]) {
    for (const parts of [false, true]) {
      const plan = planDispatch({ absence, urgent: true, parts });
      assert.ok(plan.some(job => job.change === 'new' && job.placement));
      const slots = plan.flatMap(job => job.placement ? [`${job.placement.tech}:${job.placement.slot}`] : []);
      assert.equal(new Set(slots).size, slots.length);
      if (absence) assert.ok(slots.every(slot => !slot.startsWith('Musa:')));
      assert.ok(draftDispatchUpdates(plan).length > 0);
    }
  }
});

test('the Friday supplier plan fills the order for $636', () => {
  const plan = findBuyingPlan(1);
  assert.equal(plan.fill, 100);
  assert.equal(plan.total, 63600);
});

test('an already-posted invoice cannot be approved even when the amount matches', () => {
  const duplicate = invoiceFor('duplicate');
  assert.equal(inspect(duplicate).total, 49500);
  assert.equal(canApprove(duplicate, true, false), false);
  assert.equal(canApprove(invoiceFor('tax', true), true, false), true);
});

test('the warehouse waits to verify an uncertain lot and reroutes from clean stock', () => {
  assert.equal(recoverBatch(true, false, false).held, 0);
  const confirmed = recoverBatch(true, true, false);
  assert.equal(confirmed.held, 12);
  assert.equal(confirmed.rerouted, 1);
  assert.equal(confirmed.paused, 1);
  assert.equal(recoverBatch(true, true, true).paused, 0);
});

test('the pilot counts correction time and links to the local calculator', () => {
  const result = measure({ before: '10,10,10,10,10', after: '4,4,4,4,4', fix: '2,2,2,2,2' });
  assert.equal(result.median.total, 6);
  assert.equal(result.saving.minutes, 4);
  assert.match(result.roiLink, /^\.\.\/control\/\?/);
});
