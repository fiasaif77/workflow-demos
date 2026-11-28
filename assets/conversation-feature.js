(() => {
  const root = document.getElementById('fareeha-outbox');
  const fields = Object.fromEntries([...root.querySelectorAll('[data-field]')].map(node => [node.dataset.field, node]));
  const caseControls = [...root.querySelectorAll('input[name="outbox-case"]')];
  const languageControls = [...root.querySelectorAll('input[name="outbox-language"]')];
  const run = root.querySelector('[data-run]');
  const evidence = root.querySelector('details');
  const original = root.querySelector('[data-original]');
  const messageEditor = root.querySelector('[data-composer]');
  const clientText = root.querySelector('#fareeha-client-text');
  const intentLabel = root.querySelector('[data-intent]');
  const nextTurn = root.querySelector('[data-next-turn]');
  const earlierTurns = root.querySelector('[data-conversation]');
  const transcript = root.querySelector('[data-turns]');
  const conversation = [];
  const rows = [...root.querySelectorAll('[data-check]')];
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const callOpenings = {
    en: 'Hello, this is the automated assistant following up on your repair invoice. Is now a good time to talk?',
    es: 'Hola, soy el asistente automatizado. Te llamo por la factura de la reparación. ¿Es un buen momento para hablar?'
  };

  const scenarios = {
    missing: {
      reference: 'Demo case 207', inboundLanguage: 'es', permission: true, duplicate: false, review: false,
      reply: '¿Dónde puedo mandar la factura de la reparación?',
      drafts: { en: 'You can send a photo of the invoice here. Thank you.', es: 'Puedes enviar una foto de la factura por aquí. Gracias.' },
      evidenceLabel: 'Document checklist',
      evidence: 'The case is missing the invoice. No reply for this request appears in the message history.'
    },
    duplicate: {
      reference: 'Demo case 204', inboundLanguage: 'es', permission: true, duplicate: true, review: false,
      reply: 'Todavía no tengo la factura. La mando mañana.',
      drafts: {
        en: 'Hi. When you have the repair invoice, you can send it here. Thank you.',
        es: 'Hola. Cuando tengas la factura de la reparación, puedes enviarla por aquí. Gracias.'
      },
      evidenceLabel: 'SMS history · Yesterday, 10:12 AM',
      evidence: 'This case already has a repair-invoice reminder in the SMS log.'
    },
    optout: {
      reference: 'Demo case 212', inboundLanguage: 'en', permission: false, duplicate: false, review: false,
      reply: 'STOP. Please don’t text me about this anymore.',
      drafts: {
        en: 'Hi. Could you send a photo of the repair invoice when you have it?',
        es: 'Hola. ¿Podrías enviar una foto de la factura cuando la tengas?'
      },
      evidenceLabel: 'Contact preferences · SMS history',
      evidence: 'The client’s STOP reply set SMS permission to opted out.'
    },
    voice: {
      reference: 'Demo case 213', inboundLanguage: 'en', permission: false, voice: true,
      reply: 'Please don’t text me. Call me instead.',
      drafts: callOpenings,
      evidenceLabel: 'Contact preferences · Client text',
      evidence: 'The client declined SMS and explicitly asked for a call. This case routes to the Vapi voice agent in the simulation.'
    },
    review: {
      reference: 'Demo case 215', inboundLanguage: 'en', permission: true, duplicate: false, review: true,
      reply: 'The shop changed the invoice. I’m not sure which version they want me to use.',
      drafts: {
        en: 'Hi. Please send the latest invoice when you can.',
        es: 'Hola. Por favor, envía la factura más reciente cuando puedas.'
      },
      evidenceLabel: 'Client text · Case notes',
      evidence: 'The client mentioned two versions of the invoice. Staff need to confirm which one belongs on the file.'
    }
  };

  const outcomes = {
    optout: { name: 'blocked', stamp: 'Opted out', reason: 'The client asked to stop receiving texts.' },
    duplicate: { name: 'blocked', stamp: 'Already sent', reason: 'A reminder for this invoice is already in the SMS log.' },
    review: { name: 'hold', stamp: 'Held for staff', reason: 'A person needs to confirm which version belongs in the file.' },
    voice: { name: 'voice', stamp: 'Vapi handoff', reason: 'SMS is suppressed. The case routes to the Vapi voice agent in the simulation.' },
    clear: { name: 'clear', stamp: 'Cleared to send', reason: 'All three checks passed in the simulation.' }
  };

  const handoffDrafts = {
    en: 'Thanks for the details. A member of the team can review this and confirm the next step.',
    es: 'Gracias por los detalles. Una persona del equipo puede revisar tu mensaje y confirmar el siguiente paso.'
  };

  const unclearMessage = {
    intent: 'Needs context',
    evidence: 'The message does not give enough information to decide what to ask for next.',
    staffReason: 'Staff need to read the message and confirm the next step.',
    drafts: handoffDrafts
  };

  const textOptOut = {
    test: /^(?:stop|unsubscribe)(?:\s*[.!;,]|$)|\b(?:unsubscribe me|opt me out|no (?:more )?(?:texts?|texting|sms|messages)|stop (?:texting|messaging|contacting|sending me (?:texts|messages))|(?:don't|dont|do not|never) (?:text(?: me)?|message(?: me)?|contact me|send me (?:any more |more |any )?(?:texts|messages))|(?:no me (?:escribas?|escriban|contactes?|contacten|envies?|envien)|no me vuelv(?:as|an) a escribir|no (?:quiero|deseo) (?:recibir )?(?:mas )?mensajes|no (?:mas )?(?:mensajes|sms)|dejen de escribirme|darme de baja))\b/,
    intent: 'Stop texting',
    evidence: 'The client’s message blocks outgoing SMS.',
    permission: false,
    drafts: null
  };
  const allContactOptOut = {
    test: /\b(?:stop all (?:contact|outreach)|no further contact|leave me alone|(?:don't|dont|do not|never) (?:text|call)(?: me)? (?:or|and) (?:text|call)(?: me)?|no me contacten por ningun medio|no me (?:llames|llamen) ni (?:me )?(?:escribas|escriban))\b|\b(?:(?:don't|dont|do not|never) contact me|stop contacting me|no me (?:contactes|contacten))\b(?!\s+(?:by|via|over|on|except|por)\b)/,
    intent: 'Stop all contact',
    evidence: 'The message requests a stop to all contact. Neither SMS nor voice is available.',
    permission: false,
    drafts: null
  };

  const callOnly = /\b(?:only (?:call(?: me)?|by phone|phone calls?)|(?:call(?: me)?|phone calls?|by phone) only|solo (?:llama(?:me)?|llamen(?:me)?|por telefono|llamadas)|unicamente por telefono)\b/;
  const callRequested = /(?:^|[.!?,;])\s*(?:call me|phone me|llamame|llamenme)\b|\b(?:call me instead|phone me instead|please call(?: me)?|give me a call|(?:can|could|would) (?:you|someone) call(?: me)?|(?:prefer|want) (?:a call|calls|a phone call)|(?:llamame|llamenme) (?:mejor|por favor)|por favor (?:llamame|llamenme)|prefiero (?:una llamada|que me llamen|llamadas)|pueden llamarme)\b/;
  const callDeclined = /\b(?:(?:don't|dont|do not|never|stop) (?:call(?: me)?|calling)|(?:don't|dont|do not) want (?:any calls|you to call)|no (?:more )?(?:calls|phone calls)|no me (?:llames|llamen)|no (?:quiero|deseo) (?:recibir )?llamadas|solo (?:por )?mensajes)\b|(?:^|[.!?,;])\s*(?:please )?(?:text(?: messages)? only|only text)\b/;

  const intentRules = [
    {
      test: /\b(?:should i (?:sign|sue|settle)|legal advice|compensation|refund|settlement|purchase agreement|proof of purchase|driver(?:'s|s)? licen[cs]e|abogad[oa]|debo firmar|indemnizacion|reembolso|contrato de compra)\b/,
      intent: 'Outside document collection',
      evidence: 'The request falls outside this repair-invoice case simulation.',
      staffReason: 'This request needs a person who can review the full case.',
      drafts: handoffDrafts
    },
    {
      test: /\b(?:you (?:already )?(?:asked|reminded|texted) me|(?:same|duplicate|another) reminder|me (?:lo )?(?:pidieron|pediste|recordaron) (?:otra vez|antes)|ya me (?:lo )?pidieron|recordatorio repetido)\b/,
      intent: 'Repeat reminder reported',
      evidence: 'The client reports a repeat reminder. This custom case has no outbound log to verify it.',
      staffReason: 'Staff should check for a prior reminder before sending another.',
      drafts: handoffDrafts
    },
    {
      test: /\b(?:already (?:sent|uploaded|submitted|attached)|i (?:just )?(?:sent|uploaded|submitted|attached)|here(?:'s| is) (?:the|my) (?:invoice|document)|i(?:'ve| have) (?:just )?(?:sent|uploaded|attached)|did you (?:get|receive) (?:it|(?:the|my) (?:invoice|document))|ya (?:la |lo )?(?:envie|mande|subi|adjunte)|(?:la|lo) (?:envie|mande|subi|adjunte)|adjunto (?:la|el|mi)|recibieron (?:la|mi) factura)\b/,
      follows: ['Verify document receipt'],
      followUp: /\b(?:did it go through|did you get it|can you check|did it arrive|les llego|pueden verificar|pueden revisar)\b/,
      intent: 'Verify document receipt',
      evidence: 'The client says they sent the document or asks whether it arrived. This case has no attachment or delivery record to verify.',
      staffReason: 'Staff need to verify receipt before requesting the document again.',
      drafts: {
        en: 'Thanks for letting us know. The team can check your file before asking you to send anything again.',
        es: 'Gracias por avisar. El equipo puede revisar tu expediente antes de pedirte que lo envíes de nuevo.'
      }
    },
    {
      test: /\b(?:(?:two|wrong|different|revised|updated|changed) invoices?|invoice (?:changed|is wrong)|which (?:invoice|version)|different versions|not sure|(?:dos|otra) facturas?|factura (?:incorrecta|equivocada|cambio|corregida|esta mal)|(?:cual|que) factura|otra version|no (?:se|estoy segur[oa]))\b/,
      intent: 'Invoice needs review',
      evidence: 'The message raises a question about which document belongs in the case.',
      staffReason: 'Staff need to confirm which invoice belongs in the file.',
      drafts: handoffDrafts
    },
    {
      test: /\b(?:(?:can(?:'t|t)|cannot) (?:find|get|send|upload)|(?:don't|dont|do not) have|lost (?:it|the|my)|(?:send|upload) (?:it )?(?:later|tomorrow)|no (?:la |lo )?(?:tengo|encuentro|consigo|puedo)|(?:mando|envio|enviare|subo) (?:la factura )?(?:manana|despues)|perdi (?:la|mi))\b/,
      follows: ['Document unavailable', 'Upload help'],
      followUp: /^(?:how about |what about |que tal |y si es )?(?:tomorrow|later|manana|despues)[?.!]*$/,
      intent: 'Document unavailable',
      evidence: 'The client indicates that they do not have the document available now.',
      drafts: {
        en: 'Thanks for letting us know. When you have the repair invoice, you can send a photo of it here.',
        es: 'Gracias por avisar. Cuando tengas la factura de la reparación, puedes enviar una foto por aquí.'
      }
    },
    {
      test: /\b(?:where|how|can i|donde|como|puedo)\b.{0,75}\b(?:send|submit|upload|attach|share|enviar|mandar|subir|adjuntar|compartir)\b|\b(?:i (?:have|found|got) (?:the|my) invoice|ya tengo (?:la|mi) factura|encontre la factura)\b/,
      follows: ['Document unavailable', 'Upload help'],
      followUp: /\b(?:found it|got it now|i have it now|la encontre|ya la tengo)\b/,
      intent: 'Upload help',
      evidence: 'The message asks how to send the repair invoice or says it is ready.',
      drafts: {
        en: 'You can send a clear photo of the repair invoice in this text thread. Please make sure the whole page is visible.',
        es: 'Puedes enviar una foto clara de la factura de la reparación por este chat. Asegúrate de que se vea toda la página.'
      }
    }
  ];

  function messageLanguage(message) {
    return /[¿¡ñáéíóúü]|\b(?:hola|gracias|factura|reparacion|enviar|mandar|adjuntar|ayer|manana|mensajes|donde|escribas|tengo|envie|recibi|llamame|llamenme|llamadas?|telefono)\b/i.test(message)
      ? 'es'
      : 'en';
  }

  function analyze(message) {
    const normalized = message.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
      .replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
    const previous = conversation.at(-1);
    const voiceOnly = callOnly.test(normalized);
    const smsDeclinedNow = textOptOut.test.test(normalized);
    const smsDeclined = Boolean(smsDeclinedNow || voiceOnly || previous?.smsDeclined);
    const inboundLanguage = messageLanguage(message);
    const declinesCalls = callDeclined.test(normalized);
    const allDeclinedNow = allContactOptOut.test.test(normalized) || (smsDeclined && declinesCalls);
    const allDeclined = Boolean(allDeclinedNow || previous?.allDeclined);
    const askedForACall = voiceOnly || callRequested.test(normalized) ||
      (smsDeclinedNow && /\b(?:call me|phone me|llamame|llamenme)\b/.test(normalized));
    const voice = !allDeclined && !declinesCalls &&
      (askedForACall || previous?.voiceOnly);
    if (voice) {
      const permission = !smsDeclined;
      return {
        intent: permission ? 'Call requested' : 'Call only',
        evidence: !askedForACall
          ? 'An earlier turn set this case to call only. SMS stays off and the case stays with the Vapi voice agent.'
          : permission
          ? 'The client explicitly asked for a call. This case routes to the Vapi voice agent in the simulation.'
          : 'The client chose voice and declined SMS. This case routes to the Vapi voice agent in the simulation.',
        inboundLanguage, permission, smsDeclined, allDeclined, voiceOnly: !permission, voice: true, drafts: callOpenings,
        voiceReason: askedForACall ? null : 'Call-only preference stays in effect. The case remains with the Vapi voice agent.'
      };
    }
    const rule = allDeclined ? allContactOptOut : smsDeclined ? textOptOut
      : intentRules.find(({ test, follows, followUp }) =>
          test.test(normalized) || (follows?.includes(previous?.intent) && followUp.test(normalized))) || unclearMessage;
    const earlierOptOut = allDeclined ? !allDeclinedNow
      : previous?.smsDeclined && !smsDeclinedNow;
    return {
      intent: rule.intent,
      evidence: earlierOptOut ? 'An opt-out from an earlier turn still applies to this case.' : rule.evidence,
      inboundLanguage,
      permission: rule.permission !== false,
      smsDeclined, allDeclined, voiceOnly: false,
      optOutReason: allDeclined ? 'The client asked to stop all contact.'
        : earlierOptOut ? 'SMS remains off from an earlier message.' : null,
      duplicate: false,
      review: Boolean(rule.staffReason),
      staffReason: rule.staffReason,
      history: 'No log provided',
      drafts: rule.drafts
    };
  }

  function decisionFor(scenario) {
    if (scenario.voice) {
      const outcome = scenario.voiceReason ? { ...outcomes.voice, reason: scenario.voiceReason } : outcomes.voice;
      const checks = [
        { pass: scenario.permission ? 'SMS not used' : 'SMS suppressed' },
        { pass: 'Skipped', skipped: true },
        { stop: 'Vapi voice agent', outcome }
      ];
      return { checks, count: checks.length, outcome };
    }
    const checks = [
      { pass: 'Allowed', stop: 'Opted out', outcome: scenario.permission ? null : {
        ...outcomes.optout,
        reason: scenario.optOutReason || outcomes.optout.reason
      } },
      { pass: scenario.history || 'No match', stop: 'Duplicate found', outcome: scenario.duplicate ? outcomes.duplicate : null },
      { pass: 'Not needed', stop: 'Review needed', outcome: scenario.review
        ? { ...outcomes.review, reason: scenario.staffReason || outcomes.review.reason }
        : null }
    ];
    const stoppedAt = checks.findIndex(check => check.outcome);
    if (stoppedAt === -1) return { checks, count: checks.length, outcome: outcomes.clear };
    return { checks, count: stoppedAt + 1, outcome: checks[stoppedAt].outcome };
  }

  let scenarioKey = 'missing';
  let languageOverride = null;
  let customCase = null;
  let completed = false;
  let timer;

  function updateDraft() {
    const scenario = scenarioKey === 'custom' ? customCase : scenarios[scenarioKey];
    const language = languageOverride || scenario?.inboundLanguage || messageLanguage(clientText.value);
    const message = scenario?.drafts?.[language];
    const voice = Boolean(scenario?.voice);
    fields.channel.textContent = voice ? 'Outbox · Voice' : 'Outbox · SMS';
    fields.outboxTitle.textContent = voice ? 'Call opening' : 'The draft';
    fields.languageTitle.textContent = voice ? 'Voice language' : 'Draft language';
    fields.routeLabel.textContent = voice ? 'Voice handoff' : 'Staff review';
    for (const control of languageControls) control.checked = control.value === language;
    fields.draft.lang = message ? language : 'en';
    fields.draft.toggleAttribute('data-empty', !message);
    fields.draft.textContent = message || (scenario ? 'No outgoing reply drafted.' : 'A draft reply will appear here.');
  }

  function setStatus(outcome, stamp, reason) {
    root.dataset.outcome = outcome;
    fields.stamp.textContent = stamp;
    fields.reason.textContent = reason;
  }

  function updateChecks(result, completedSteps = 0, active = -1) {
    rows.forEach((row, index) => {
      const output = row.querySelector('strong');
      if (index === active) {
        row.dataset.checkState = 'active';
        output.textContent = 'Checking…';
      } else if (result && index < completedSteps) {
        const check = result.checks[index];
        row.dataset.checkState = check.skipped ? 'skipped' : check.outcome ? 'decision' : 'pass';
        output.textContent = check.outcome ? check.stop : check.pass;
      } else {
        const skipped = result && completedSteps === result.count;
        row.dataset.checkState = skipped ? 'skipped' : 'waiting';
        output.textContent = skipped ? 'Skipped' : 'Waiting';
      }
    });
  }

  function setCase(key) {
    window.clearTimeout(timer);
    scenarioKey = key;
    completed = false;
    customCase = null;
    const scenario = scenarios[key];
    const isCustom = key === 'custom';
    original.hidden = isCustom;
    messageEditor.hidden = !isCustom;
    intentLabel.hidden = true;
    nextTurn.hidden = true;
    earlierTurns.hidden = !isCustom || !conversation.length;
    evidence.hidden = isCustom;
    if (isCustom) {
      fields.reference.textContent = 'Your scenario';
    } else {
      for (const name of ['reference', 'reply', 'evidenceLabel', 'evidence']) fields[name].textContent = scenario[name];
      fields.reply.lang = scenario.inboundLanguage;
    }
    for (const control of caseControls) control.checked = control.value === key;
    updateDraft();
    evidence.open = false;
    run.disabled = isCustom && !clientText.value.trim();
    fields.runLabel.textContent = isCustom ? 'Draft & check' : 'Run the checks';
    fields.stamp.classList.remove('reveal');
    setStatus('ready', 'Draft', isCustom ? 'Run the check to see how the message is handled.' : 'Awaiting pre-send checks.');
    updateChecks();
  }

  function finish(result) {
    const { name, stamp, reason } = result.outcome;
    updateChecks(result, result.count);
    setStatus(name, stamp, reason);
    completed = true;
    run.disabled = false;
    nextTurn.hidden = scenarioKey !== 'custom';
    if (!motion.matches) fields.stamp.classList.add('reveal');
  }

  for (const control of caseControls) {
    control.addEventListener('change', () => {
      if (!control.checked) return;
      setCase(control.value);
    });
  }

  for (const control of languageControls) {
    control.addEventListener('change', () => {
      if (!control.checked) return;
      languageOverride = control.value;
      updateDraft();
    });
  }

  clientText.addEventListener('input', () => setCase('custom'));

  nextTurn.addEventListener('click', () => {
    if (scenarioKey !== 'custom' || !completed || !customCase) return;
    const { intent, smsDeclined, allDeclined, voiceOnly, inboundLanguage, drafts } = customCase;
    conversation.push({ intent, smsDeclined, allDeclined, voiceOnly });

    const turn = document.createElement('li');
    const incoming = document.createElement('p');
    incoming.lang = inboundLanguage;
    incoming.textContent = clientText.value.trim();
    const decision = document.createElement('p');
    decision.className = 'eyebrow';
    decision.textContent = fields.stamp.textContent;
    turn.append(incoming, decision);
    if (drafts) {
      const reply = document.createElement('p');
      reply.lang = fields.draft.lang;
      reply.textContent = fields.draft.textContent;
      turn.append(reply);
    }
    transcript.append(turn);
    fields.conversationLabel.textContent = 'Earlier turns · ' + conversation.length;
    clientText.value = '';
    setCase('custom');
    clientText.focus();
  });

  fields.stamp.addEventListener('animationend', () => fields.stamp.classList.remove('reveal'));
  run.addEventListener('click', () => {
    if (scenarioKey === 'custom') {
      const message = clientText.value.trim();
      if (!message) return;
      customCase = analyze(message);
      fields.intent.textContent = customCase.intent;
      intentLabel.hidden = false;
      fields.evidenceLabel.textContent = 'Client text · Interpretation';
      fields.evidence.textContent = customCase.evidence;
      evidence.hidden = false;
      updateDraft();
    }
    const result = decisionFor(customCase || scenarios[scenarioKey]);
    fields.stamp.classList.remove('reveal');
    if (motion.matches) {
      finish(result);
      return;
    }
    completed = false;
    run.disabled = true;
    setStatus('running', 'Checking', 'Reading contact preferences and reviewing the next action.');
    let next = 0;
    function advance() {
      if (next === result.count) {
        finish(result);
        return;
      }
      updateChecks(result, next, next);
      next += 1;
      timer = window.setTimeout(advance, 250);
    }
    advance();
  });

  setCase(scenarioKey);
  for (const link of document.querySelectorAll('[data-try-conversation]')) {
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (scenarioKey !== 'custom') setCase('custom');
      if (window.location.hash !== link.hash) window.history.pushState(null, '', link.hash);
      root.scrollIntoView({ block: 'start' });
      clientText.focus({ preventScroll: true });
    });
  }
})();
