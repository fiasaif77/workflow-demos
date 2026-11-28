import { handle } from './demo-engine.js';
// (c) 2026 Fareeha Saif. All rights reserved.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Local rules run without network requests or persistent storage.
  async function api(route, body) {
    try { return handle(route, body || {}); }
    catch { return { error: 'This local simulation could not process that input. Try a sample or adjust the fields.' }; }
  }

  async function busy(btn, fn) {
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = 'Working...';
    try { await fn(); } finally { btn.disabled = false; btn.textContent = btn.closest('[data-ran]') ? 'Run again' : label; }
  }

  const TONE = { received: 'ok', mentioned: 'warn', missing: 'stop', sent: 'ok', approval: 'hold', scheduled: 'hold', deferred: 'warn', human: 'warn', dropped: '', stopped: 'stop', blocked: 'stop', auto_reply: 'ok', opt_out: 'stop', P1: 'stop', P2: 'warn', P3: '', pays: 'ok', slow: 'warn', loses_money: 'stop', loses_time: 'stop', keep: 'ok', fix: 'warn', stop: 'stop', need_more: 'hold' };
  const tag = (text, key) => `<span class="tag ${TONE[key || text] || ''}">${esc(text)}</span>`;
  const trace = steps => `<pre class="trace">${steps.map((s, i) => `${String(i + 1).padStart(2, '0')}  ${esc(s.step || s.stage).padEnd(16)} ${esc(s.detail || s.result)}`).join('\n')}</pre>`;
  const guards = g => g.length ? `<ul class="list">${g.map(x => `<li><span class="mono">${esc(x.id)}</span><span>${esc(x.action)}</span></li>`).join('')}</ul>` : '<p class="empty">No guardrail triggered on this message.</p>';
  function reveal(out) {
    out.hidden = false;
    const placeholder = out.parentElement && out.parentElement.querySelector(':scope > .empty');
    if (placeholder) placeholder.hidden = true;
  }
  const err = (out, msg) => { reveal(out); out.innerHTML = `<p class="error" role="alert">${esc(msg)}</p>`; };

  // Analytics is intentionally disabled in the public demo package.
  const track = () => {};

  // ---- Demo 1: Legal Intake Agent ----
  function intakeView(d) {
    const v = d.facts.vehicle;
    const veh = [v.year, v.make, v.model].filter(Boolean).join(' ') || 'Not stated';
    return `
      <div class="row">${tag(d.route === 'auto_reply' ? 'Draft prepared' : d.route === 'opt_out' ? 'Opt-out' : 'Human-review route', d.route === 'human' ? 'human' : d.route)} <span class="tag">${d.language === 'es' ? 'Spanish' : 'English'}</span></div>
      <div><h3>Simulated reply</h3><p class="reply" lang="${d.language}">${esc(d.reply)}</p></div>
      ${gateView(d.gate)}
      <div><h3>Extracted facts</h3><dl class="kv">
        <dt>Vehicle</dt><dd>${esc(veh)}</dd>
        <dt>Mileage</dt><dd>${d.facts.mileage == null ? 'Not stated' : d.facts.mileage.toLocaleString('en-US') + ' miles'}</dd>
        <dt>Repair visits</dt><dd>${d.facts.repairVisits == null ? 'Not stated' : esc(d.facts.repairVisits)}</dd>
        <dt>Issues</dt><dd>${d.facts.issues.length ? esc(d.facts.issues.join(', ')) : 'None found'}</dd>
      </dl></div>
      <div><h3>Document checklist</h3><ul class="list">${d.checklist.map(c => `<li><span>${esc(c.label)}</span>${tag(c.status)}</li>`).join('')}</ul></div>
      ${d.flags.length ? `<div><h3>Flags for the case team</h3><div class="counters">${d.flags.map(f => tag(f, 'deferred')).join('')}</div></div>` : ''}
      <div><h3>Guardrails</h3>${guards(d.guardrails)}</div>
      <div><h3>Masked text preview (not saved)</h3><p class="note">${esc(d.storedText)}</p></div>
      <details><summary>Decision trace</summary>${trace(d.trace)}</details>`;
  }

  // Nothing goes out unchecked: the engine's release checks, plus a person's approve-or-hand-off step.
  const GATE_MARK = { pass: 'Passed', 'n/a': 'Not needed', fail: 'Failed' };
  function gateView(g) {
    if (!g) return '';
    return `<section class="gate" data-mode="${esc(g.mode)}" aria-label="Release checks (simulation)">
      <h3>Release checks (simulation)</h3>
      <ul class="gate-checks">${g.checks.map(c => `<li class="${c.state === 'fail' ? 'fail' : c.state === 'n/a' ? 'na' : 'pass'}"><span class="gate-mark" aria-hidden="true">${c.state === 'fail' ? '&#10007;' : c.state === 'n/a' ? '&#8211;' : '&#10003;'}</span><span><strong>${esc(c.name)}</strong><span class="sr-only"> (${GATE_MARK[c.state] || esc(c.state)})</span><br><span class="gate-detail">${esc(c.detail)}</span></span></li>`).join('')}</ul>
      <p class="gate-status" role="status">${tag(g.label, g.mode === 'approval' ? 'approval' : g.mode === 'person' ? 'human' : 'stopped')}</p>
      ${g.mode === 'approval' ? `<div class="gate-actions"><button type="button" class="btn" data-gate="approved">Simulate approval</button><button type="button" class="btn ghost" data-gate="handed">Simulate handoff</button></div>` : ''}
    </section>`;
  }
  function wireGate(out) {
    out.addEventListener('click', e => {
      const b = e.target.closest && e.target.closest('[data-gate]');
      if (!b) return;
      const box = b.closest('.gate'), when = new Date().toISOString().slice(11, 16) + ' UTC';
      const msg = b.dataset.gate === 'approved'
        ? tag('Approval simulated at ' + when + '. Nothing was sent.', 'sent')
        : tag('Handoff simulated at ' + when + '. Nothing was sent or saved.', 'human');
      $('.gate-status', box).innerHTML = msg;
      $('.gate-actions', box).remove();
      track('intake:' + b.dataset.gate);
    });
  }

  // ---- Demo 2: Support Copilot ----
  function copilotView(d) {
    return `
      <div class="row">${tag(d.priority)} ${tag(d.category, '')} ${tag(d.mood, d.mood === 'Upset' ? 'stopped' : d.mood === 'Frustrated' ? 'deferred' : 'sent')} ${d.escalate ? tag('Escalate: ' + d.escalate, 'human') : ''}</div>
      <div><h3>Draft reply</h3>${d.draft ? `<p class="reply">${esc(d.draft)}</p>` : '<p class="empty">No draft. This ticket goes straight to the security team.</p>'}</div>
      <dl class="kv">
        <dt>Send mode</dt><dd>${esc(d.sendMode)}</dd>
        <dt>Confidence</dt><dd>${Math.round(d.confidence * 100)}%</dd>
        <dt>Sentiment</dt><dd>${esc(d.mood)} (${esc(d.sentiment)})</dd>
        <dt>Guide</dt><dd>${d.knowledge ? esc(d.knowledge.id + ' ' + d.knowledge.title) : 'No article matched'}</dd>
        ${d.secondary.length ? `<dt>Also about</dt><dd>${esc(d.secondary.join(', '))}</dd>` : ''}
      </dl>
      <div><h3>Guardrails</h3>${guards(d.guardrails)}</div>
      <details><summary>Decision trace</summary>${trace(d.trace)}</details>`;
  }

  // ---- Demo 2b: Account health ----
  function healthView(d) {
    const tone = { Healthy: 'sent', Watch: 'deferred', 'At risk': 'stopped' }[d.tier];
    return `
      <div class="row">${tag(d.tier, tone)} ${tag(d.overruled ? 'Numbers alone: ' + d.score + ' of 100, overruled by their words' : 'Score ' + d.score + ' of 100', '')} ${d.urgent ? tag('Renewal soon', 'human') : ''}</div>
      <div><h3>Next step</h3><p class="reply">${esc(d.nextStep)}</p></div>
      ${d.evidence ? `<div><h3>What they said</h3><blockquote class="quote">${esc(d.evidence)}</blockquote></div>` : ''}
      <div><h3>Why</h3>${d.drivers.length ? `<ul class="list">${d.drivers.map(x => `<li><span><strong>${esc(x.label)}</strong> ${esc(x.evidence)}</span><span class="mono">${esc(x.points)}</span></li>`).join('')}</ul>` : '<p class="empty">No risk signal in what was given.</p>'}</div>
      <dl class="kv">
        <dt>Owner</dt><dd>${esc(d.owner)}</dd>
        <dt>Confidence</dt><dd>${esc(d.confidence)} (${esc(d.known)} of 7 numbers given)</dd>
        <dt>Send mode</dt><dd>${esc(d.sendMode)}</dd>
        ${d.gaps.length ? `<dt>Not known</dt><dd>${esc(d.gaps.join('; '))}</dd>` : ''}
      </dl>
      <div><h3>Guardrails</h3>${guards(d.guardrails)}</div>
      <details><summary>Decision trace</summary>${trace(d.trace)}</details>`;
  }

  // ---- Demo 1b: Clause finder ----
  const loc = id => id == null ? '' : String(id).startsWith('¶') ? 'Paragraph ' + String(id).slice(1) : 'Section ' + id;
  const RISK = { high: ['High', 'stopped'], review: ['Review', 'deferred'], ok: ['Clear', 'sent'] };
  function clausesView(d) {
    const route = { 'Lawyer first': 'stopped', Reviewer: 'deferred', 'No flags': 'sent' }[d.route];
    const item = x => `<li><span><strong>${esc(x.label)}</strong>${x.section != null ? ` <span class="hint">${esc(loc(x.section))}</span>` : ''}${x.quote ? `<blockquote class="quote">${esc(x.quote)}</blockquote>` : ''}<span class="note">${esc(x.reason)}</span></span>${tag(RISK[x.risk][0], RISK[x.risk][1])}</li>`;
    const a = d.answer;
    const clear = d.found.filter(x => x.risk === 'ok');
    return `
      <div class="row">${tag(d.route, route)} ${['high', 'review', 'ok'].filter(k => d.counts[k]).map(k => tag(RISK[k][0] + ': ' + d.counts[k], RISK[k][1])).join(' ')}</div>
      <p class="note">${esc(d.title)}. ${esc(d.sectionCount)} ${d.numbered ? 'numbered sections' : 'paragraphs, no numbers'}.</p>
      ${a ? `<div><h3>Your question</h3><p class="note">${esc(a.question)}</p>${a.status === 'cited' ? `<p class="reply">${esc(a.text)}</p><blockquote class="quote">${esc(a.quote)}</blockquote>` : `<p class="reply">${esc(a.text)}</p>`}</div>` : ''}
      <div><h3>Review queue</h3>${d.queue.length ? `<ul class="list clause-list">${d.queue.map(item).join('')}</ul>` : '<p class="empty">Nothing to review against this playbook.</p>'}</div>
      ${clear.length ? `<details><summary>Clauses that pass the playbook (${clear.length})</summary><ul class="list clause-list">${clear.map(item).join('')}</ul></details>` : ''}
      <dl class="kv">
        <dt>Not found</dt><dd>${d.missing.length ? esc(d.missing.join(', ')) : 'Every clause type in the playbook is present.'}</dd>
        <dt>Playbook</dt><dd>Notice up to ${esc(d.playbook.noticeDays)} days; cap at least ${esc(d.playbook.capMonths)} months of fees; auto-renewal ${d.playbook.flagRenewal ? 'flagged' : 'allowed'}; arbitration ${d.playbook.flagArbitration ? 'flagged' : 'allowed'}</dd>
        <dt>Send mode</dt><dd>${esc(d.sendMode)}</dd>
      </dl>
      <details><summary>The contract, marked up</summary><div class="doc">${d.doc.map(sec => `<div><p class="doc-head mono">${esc(loc(sec.id))}${sec.title ? ' &middot; ' + esc(sec.title) : ''}</p>${sec.parts.map(pt => `<p class="${['doc-line', pt.risk ? 'r-' + pt.risk : '', pt.cited ? 'cited' : ''].filter(Boolean).join(' ')}">${esc(pt.text)}</p>`).join('')}</div>`).join('')}</div></details>
      <div><h3>Guardrails</h3>${guards(d.guardrails)}</div>
      <details><summary>Decision trace</summary>${trace(d.trace)}</details>`;
  }

  // ---- Demo 3: Automation Control Room ----
  function controlView(d) {
    const order = ['sent', 'approval', 'scheduled', 'deferred', 'human', 'dropped', 'stopped', 'blocked'];
    return `
      <p><strong>${esc(d.summary)}</strong></p>
      <div class="counters">${order.filter(k => d.counts[k]).map(k => tag(k + ': ' + d.counts[k], k)).join('')}</div>
      <div class="table-wrap"><table>
        <thead><tr><th>Event</th><th>Contact</th><th>Local time</th><th>Message</th><th>Outcome</th><th>Why</th><th>Cost</th></tr></thead>
        <tbody>${d.rows.map(r => `<tr><td class="mono">${esc(r.id)}</td><td>${esc(r.contact)}</td><td class="mono">${String(r.localHour).padStart(2, '0')}:00</td><td>${esc(r.text)}</td><td>${tag(r.outcome)}</td><td>${esc(r.reason)}</td><td class="mono num">${usd(r.cost.total)}</td></tr>`).join('')}</tbody>
      </table></div>
      <p class="note">Sends counted today after this run: ${esc(d.sentToday)} of ${esc(d.settings.dailyCap)}.</p>
      ${costView(d)}`;
  }
  const usd = v => '$' + (v >= 1 || v === 0 ? v.toFixed(2) : v.toFixed(3));
  function costView(d) {
    const c = d.cost, st = d.settings;
    const share = k => c.total ? Math.round(c[k] / c.total * 100) : 0;
    return `
      <div><h3>Trace and cost</h3>
        <div class="stats mini">
          <div class="stat"><b>${usd(c.perEvent)}</b><span>cost per event to finish</span></div>
          <div class="stat"><b>${esc(c.peopleShare)}%</b><span>of the cost is people time</span></div>
          <div class="stat"><b>${(c.avgMs / 1000).toFixed(2)} s</b><span>average time to a decision</span></div>
          <div class="stat"><b>${esc(c.aiCalls)} of ${d.rows.length}</b><span>events needed an AI call</span></div>
        </div>
      </div>
      <dl class="kv">
        <dt>Batch total</dt><dd>${usd(c.total)}: model ${usd(c.model)} (${share('model')}%), messages ${usd(c.send)} (${share('send')}%), people ${usd(c.people)} for ${esc(c.personMin)} min (${share('people')}%)</dd>
        <dt>Read it as</dt><dd>${c.skippedModel ? `${esc(c.skippedModel)} event${c.skippedModel === 1 ? ' was' : 's were'} stopped before the model ran, so ${c.skippedModel === 1 ? 'it cost' : 'they cost'} nothing. ` : ''}The model is the cheap part. A person reading a thread costs more than every AI call in the batch, so routing to a person is worth it only when the rule is right.</dd>
        <dt>Assumptions</dt><dd>${usd(st.modelCost)} per AI step, ${usd(st.sendCost)} per message, ${usd(st.hourlyRate)} an hour for staff; 1 min to approve a draft, 6 min to take over a thread. Timings are simulated.</dd>
      </dl>
      <details><summary>Step-by-step trace for each event</summary>${d.rows.map(r => `<p class="doc-head mono">${esc(r.id)} &middot; ${esc(r.outcome)} &middot; ${esc(r.ms)} ms &middot; ${usd(r.cost.total)}</p>${trace(r.steps.map(x => ({ step: x.stage, detail: String(x.ms).padStart(4) + ' ms  ' + x.result })))}`).join('')}</details>`;
  }

  // ---- Control Room: ROI calculator ----
  const VERDICT = { pays: 'Pays for itself', slow: 'Pays back slowly', loses_money: 'Costs more than it returns', loses_time: 'Adds work' };
  const hrs = v => (Math.abs(v) >= 100 ? Math.round(v) : v.toFixed(1)) + ' h';
  const whole = v => (v < 0 ? '-$' : '$') + Math.round(Math.abs(v)).toLocaleString('en-US');
  function roiView(d) {
    const h = d.hours, v = d.value, s = d.settings;
    return `
      <p>${tag(VERDICT[d.verdict], d.verdict)}</p>
      <div class="stats mini">
        <div class="stat"><b>${hrs(h.net)}</b><span>freed a month after checks</span></div>
        <div class="stat"><b>${whole(v.counted)}</b><span>counted, at ${esc(s.reuse)}% reused</span></div>
        <div class="stat"><b>${whole(v.monthlyNet)}</b><span>a month after the tool cost</span></div>
        <div class="stat"><b>${d.paybackMonths === null ? 'No payback' : d.paybackMonths < 1 ? 'Under 1' : esc(d.paybackMonths.toFixed(1))}</b><span>${d.paybackMonths === null ? 'at these assumptions' : 'months to pay back the build'}</span></div>
      </div>
      <dl class="kv">
        <dt>Hours</dt><dd>${hrs(h.gross)} of work by hand, minus ${hrs(h.review)} of checking, leaves ${hrs(h.net)} a month${h.fte ? `, about ${esc(h.fte.toFixed(2))} of a full-time person at 160 hours` : ''}.</dd>
        <dt>Money</dt><dd>${hrs(Math.max(0, h.net))} at ${whole(s.hourlyRate)} an hour is ${whole(Math.max(0, v.freed))} of freed time. ${esc(s.reuse)}% goes to other work, so ${whole(v.counted)} counts. Minus ${whole(v.toolCost)} for the tool leaves ${whole(v.monthlyNet)} a month, ${whole(v.yearlyNet)} a year.</dd>
        <dt>Break-even</dt><dd>${d.breakEvenVolume === null ? 'None at these settings: each task returns nothing once checks and reuse are counted.' : `${esc(d.breakEvenVolume.toLocaleString('en-US'))} tasks a month covers the tool cost. You entered ${esc(s.volume.toLocaleString('en-US'))}.`}</dd>
        <dt>The rule</dt><dd>${esc(d.rule)}</dd>
      </dl>
      ${d.notes.length ? `<ul class="list">${d.notes.map(n => `<li><span>${esc(n)}</span></li>`).join('')}</ul>` : ''}`;
  }

  // ---- Playbook: pilot timer ----
  const PILOT = { keep: 'Keep going', fix: 'Fix before rollout', stop: 'Stop or change the task', need_more: 'Time more runs' };
  const mins = v => v === null ? 'n/a' : (Number.isInteger(v) ? v : v.toFixed(1)) + ' min';
  function measureView(d) {
    const m = d.median, c = d.counts, sv = d.saving;
    return `
      <p>${tag(PILOT[d.verdict], d.verdict)}</p>
      <div class="stats mini">
        <div class="stat"><b>${mins(m.before)}</b><span>median by hand, ${esc(c.before)} runs</span></div>
        <div class="stat"><b>${mins(m.total)}</b><span>median with AI, corrections in, ${esc(c.after)} runs</span></div>
        <div class="stat"><b>${mins(sv.minutes)}</b><span>saved a task${sv.percent === null ? '' : `, ${esc(sv.percent)}% of the time`}</span></div>
        <div class="stat"><b>${esc(d.fixRunShare)}%</b><span>of AI runs needed a fix</span></div>
      </div>
      <dl class="kv">
        <dt>With AI</dt><dd>The AI run takes a median ${mins(m.after)}. Corrections add the rest and take ${esc(d.fixTimeShare)}% of the AI time.</dd>
        <dt>Method</dt><dd>${esc(d.method)}</dd>
      </dl>
      ${d.notes.length ? `<ul class="list">${d.notes.map(n => `<li><span>${esc(n)}</span></li>`).join('')}</ul>` : ''}
      ${d.roiLink ? `<p class="row"><a class="btn small" href="${esc(privateRoiLink(d.roiLink))}">Price it in the ROI calculator</a><span class="note">Opens with these medians filled in, every task checked.</span></p>` : ''}`;
  }

  const VIEWS = { intake: intakeView, clauses: clausesView, copilot: copilotView, health: healthView, control: controlView, roi: roiView, measure: measureView };
  const ROI_KEYS = ['volume', 'manualMin', 'reviewShare', 'reviewMin', 'hourlyRate', 'toolCost', 'setupCost', 'reuse'];

  // Pilot values stay in the fragment, which browsers do not send to the host.
  // This is navigation state only, not persistent storage.
  function privateRoiLink(link) {
    const [pathAndQuery] = link.split('#');
    const separator = pathAndQuery.indexOf('?');
    if (separator < 0) return pathAndQuery + '#roi';
    return pathAndQuery.slice(0, separator) + '#roi?' + pathAndQuery.slice(separator + 1);
  }
  function roiParams(search, hash) {
    const params = new URLSearchParams(search);
    if (hash.startsWith('#roi?')) {
      for (const [key, value] of new URLSearchParams(hash.slice(5))) params.set(key, value);
    }
    return params;
  }


  function wireDemo(root) {
    const name = root.dataset.demo;
    const form = $('form', root), out = $('.out', root), btn = $('button[type=submit]', form);
    let auto = root.hasAttribute('data-autorun'); // the first run on page load is not a visitor action
    if (name === 'intake') wireGate(out);
    if (name === 'roi') {
      // Numbers handed over from the playbook timer fill the form before the first run.
      const q = roiParams(location.search, location.hash);
      let got = false;
      for (const k of ROI_KEYS) { const v = q.get(k); if (v !== null && v.trim() !== '' && Number.isFinite(+v)) { form.elements[k].value = +v; got = true; } }
      if (got) track('roi:prefilled');
      // Parameterized fragments are not native element IDs; preserve #roi navigation.
      if (location.hash.startsWith('#roi?')) requestAnimationFrame(() => root.scrollIntoView({ behavior: 'auto', block: 'start' }));
    }
    $$('.chip-btn[data-sample]', root).forEach(b => b.addEventListener('click', () => {
      const s = JSON.parse(b.dataset.sample);
      track('sample:' + name + ':' + (b.textContent || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24));
      for (const [k, v] of Object.entries(s)) { const f = form.elements[k]; if (!f) continue; if (f.type === "checkbox") f.checked = !!v; else f.value = v; }
      form.requestSubmit();
    }));
    form.addEventListener('submit', e => {
      e.preventDefault();
      busy(btn, async () => {
        const f = form.elements;
        let body;
        if (name === 'intake') body = { text: f.text.value };
        else if (name === 'copilot') body = { customer: f.customer.value, message: f.message.value };
        else if (name === 'clauses') body = { text: f.text.value, question: f.question.value, noticeDays: f.noticeDays.value, capMonths: f.capMonths.value, flagRenewal: f.flagRenewal.checked, flagArbitration: f.flagArbitration.checked };
        else if (name === 'health') {
          body = { account: f.account.value, note: f.note.value, championLeft: f.championLeft.checked, paymentLate: f.paymentLate.checked };
          for (const k of ['seats', 'activeSeats', 'logins30', 'loginsPrev30', 'tickets30', 'nps', 'renewalDays']) body[k] = f[k].value;
        }
        else if (name === 'roi') {
          body = {};
          for (const k of ROI_KEYS) body[k] = f[k].value;
        }
        else if (name === 'measure') body = { before: f.before.value, after: f.after.value, fix: f.fix.value };
        else body = { settings: { dailyCap: f.dailyCap.value, sentToday: f.sentToday.value, quietStart: f.quietStart.value, quietEnd: f.quietEnd.value, requireApproval: f.requireApproval.checked, modelCost: f.modelCost.value, sendCost: f.sendCost.value, hourlyRate: f.hourlyRate.value } };
        const d = await api(name, body);
        const first = auto;
        if (auto) auto = false; else track('run:' + name);
        if (d.error) return err(out, d.error);
        reveal(out);
        out.innerHTML = VIEWS[name](d);
        if (!first && matchMedia('(max-width: 860px)').matches) out.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      });
    });
  }

  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  function matrixTable(m, decision) {
    const head = m.labels.map(l => `<th scope="col">${esc(cap(l))}</th>`).join('');
    const rows = m.labels.map((l, i) => {
      if (!m.cells[i].some(Boolean)) return '';
      return `<tr><th scope="row">${esc(cap(l))}</th>${m.cells[i].map((n, j) => `<td class="${n ? (i === j ? 'hit' : 'miss') : ''}">${n || ''}</td>`).join('')}</tr>`;
    }).join('');
    return `<div class="table-wrap matrix"><table>
      <caption>${esc(decision)}: ${m.agree} of ${m.total} cases decided as expected. Rows are the expected decision, columns what the engine decided.</caption>
      <thead><tr><th scope="col">Expected</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function wireEval(root) {
    const btn = $('button', root), out = $('.eval-out', root);
    btn.addEventListener('click', () => busy(btn, async () => {
      const d = await api('eval', { demo: root.dataset.eval });
      track('eval:' + root.dataset.eval);
      if (d.error) return err(out, d.error);
      const at = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      reveal(out);
      out.innerHTML = `
        <p class="eval-meta mono">Test set v${esc(d.version)}, updated ${esc(d.updated)}. Run at ${esc(at)}, your time.</p>
        <p><strong>${d.passed} of ${d.total} checks passed (${d.passRate}%)</strong>, including ${d.guardrailsPassed} of ${d.guardrailTests} guardrail checks.</p>
        <div class="eval-bar" role="img" aria-label="${d.passRate} percent passed"><i></i></div>
        ${matrixTable(d.matrix, d.decision)}
        <details class="eval-cases"><summary>Every check (${d.total})</summary>
          <ul class="list">${d.results.map(r => `<li><span>${esc(r.name)}${r.guardrail ? ' <span class="hint">guardrail</span>' : ''}</span>${tag(r.pass ? 'pass' : 'fail', r.pass ? 'sent' : 'stopped')}</li>`).join('')}</ul>
        </details>
        <div class="eval-limits"><p class="eyebrow">Known limits</p><ul>${d.limits.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
      root.dataset.ran = '1';
      requestAnimationFrame(() => { $('.eval-bar i', out).style.width = d.passRate + '%'; });
    }));
  }

  function wireCopy() {
    $$('.copy-btn').forEach(b => b.addEventListener('click', async () => {
      const text = b.dataset.copy;
      const label = b.dataset.label || (b.dataset.label = b.textContent);
      track('copy-email');
      try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; }
      catch { const r = document.createRange(); r.selectNodeContents(b.previousElementSibling); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = 'Selected'; }
      setTimeout(() => { b.textContent = label; }, 1800);
    }));
  }

  $$("[data-demo]").forEach(wireDemo);
  $$("[data-autorun] form").forEach(f => f.requestSubmit());
  $$('[data-eval]').forEach(wireEval);
  $$('[data-start-current]').forEach(b => b.addEventListener('click', () => $('form', b.closest('[data-demo]')).requestSubmit()));
  $$('[data-start-sample]').forEach(b => b.addEventListener('click', () => $$('.chip-btn[data-sample]', b.closest('[data-demo]'))[Number(b.dataset.startSample)]?.click()));
  wireCopy();
  $$('[data-year]').forEach(e => { e.textContent = new Date().getFullYear(); });
})();
