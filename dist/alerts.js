'use strict';
(() => {
  const endpoint = '/api/alerts';
  const el = id => document.getElementById(id);
  const form = el('alerts-form');
  const controls = el('controls');
  const submit = el('submit-alerts');
  const consent = el('consent');
  const email = el('email');
  const problem = el('problem');
  const receipt = el('receipt');
  const toggle = el('switch-mode');
  const params = new URLSearchParams(location.hash.startsWith('#field=') ? location.hash.slice(1) : location.search);
  for (const key of ['field', 'country']) {
    const select = el(key);
    const value = params.get(key);
    select.value = Array.from(select.options).some(option => option.value === value)
      ? value : select.options[0].value;
  }

  let leaving, active;
  function renderForm() {
    active?.abort();
    active = null;
    leaving = location.hash === '#unsubscribe';
    for (const id of ['join-copy', 'launch', 'preferences', 'permission', 'referral']) {
      el(id).hidden = leaving;
    }
    el('leave-copy').hidden = !leaving;
    el('form-title').textContent = leaving ? 'Unsubscribe' : 'Request the shortlist';
    toggle.href = leaving ? '/alerts' : '/alerts#unsubscribe';
    toggle.textContent = leaving ? 'Back to weekly alerts' : 'Unsubscribe';
    consent.checked = false;
    consent.disabled = el('country').disabled = el('field').disabled = leaving;
    email.value = '';
    controls.disabled = false;
    submit.textContent = leaving ? 'Unsubscribe' : 'Request weekly alerts';
    problem.textContent = '';
    receipt.hidden = true;
    form.hidden = false;
  }

  function showReceipt() {
    email.value = '';
    consent.checked = false;
    form.hidden = true;
    el('receipt-title').textContent = leaving ? 'Opt-out received' : 'Request received';
    el('receipt-detail').textContent = leaving
      ? 'This address is blocked from future signups. Contact us below if you ever want to rejoin.'
      : 'We’re still preparing the first shortlist. If you’ve unsubscribed before, contact us below to rejoin.';
    receipt.hidden = false;
    receipt.focus();
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (active || form.hidden || !form.reportValidity()) return;
    const payload = {action: leaving ? 'leave' : 'join', email: email.value.trim(), website: el('website').value};
    if (!leaving) {
      if (!consent.checked) return;
      Object.assign(payload, {field: el('field').value, country: el('country').value, consent: true});
    }
    const controller = new AbortController();
    active = controller;
    const timer = setTimeout(() => controller.abort(), 15000);
    const label = submit.textContent;
    controls.disabled = true;
    submit.textContent = 'Submitting…';
    problem.textContent = '';
    const retry = 'We couldn’t confirm your request. Try again or email support@gigmeadow.com for help.';
    try {
      const response = await fetch(endpoint, {
        method: 'POST', mode: 'cors', credentials: 'omit', redirect: 'error',
        referrerPolicy: 'no-referrer', cache: 'no-store', signal: controller.signal,
        headers: {'Content-Type': 'text/plain;charset=UTF-8'}, body: JSON.stringify(payload)
      });
      if (active !== controller) return;
      if (response.status === 204) showReceipt();
      else if (response.status === 429) problem.textContent = 'Too many requests. Please try again in five minutes.';
      else if (response.status === 400) problem.textContent = 'Check your email address and try again.';
      else problem.textContent = retry;
    } catch {
      if (active === controller) problem.textContent = retry;
    } finally {
      clearTimeout(timer);
      if (active === controller) {
        active = null;
        controls.disabled = false;
        submit.textContent = label;
      }
    }
  });

  window.addEventListener('hashchange', () => {
    if (leaving !== (location.hash === '#unsubscribe')) {
      renderForm();
      email.focus();
    }
  });
  renderForm();
})();
