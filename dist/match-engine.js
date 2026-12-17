'use strict';
// Work only with normalized board records. No remote calls, storage, or generated job facts.
(() => {
  const fields = {
    game: 'Game development', art: 'Art and design', code: 'Software and data',
    education: 'Education', writing: 'Writing and languages', finance: 'Finance',
    legal: 'Legal', health: 'Healthcare'
  };
  const experienceLevels = ['entry', 'professional', 'senior'];
  const englishLevels = ['learning', 'working', 'fluent'];
  const extras = {
    health: 'Check clinical credentials and local licensing rules.',
    legal: 'Check the jurisdiction and any bar admission requirements.',
    finance: 'Check which qualifications or certifications the provider accepts.',
    writing: 'Check the language, dialect and sample requirements.',
    education: 'Check the subject, grade level and teaching credentials.'
  };
  const list = arr => Array.isArray(arr) ? arr : [];
  const fold = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  const words = items => items.join(' ').replace(/\bC\s*sharp\b/gi, 'C#')
    .replace(/\bUE[45]?\b/gi, 'Unreal').replace(/\bNode[ .]?JS\b/gi, 'Node.js')
    .match(/\.?[\p{L}\d]+(?:\.[\p{L}\d]+)*(?:\+\+|#)?/gu) || [];
  const filler = new Set('i am a an and the in with for of to or using from years experience ai remote work jobs'.split(' '));

  // Use complete tokens so C#, C++ and C remain distinct, as do Java and JavaScript.
  // Display words from the listing only. The visitor's free text never becomes result copy.
  function overlap(job, skills) {
    if (!skills.size) return [];
    const found = new Map();
    // Skip hidden search keywords (which can also contain platform names).
    const source = [job.title, ...list(job.tags), ...list(job.needs), job.work];
    for (const word of words(source)) {
      const key = fold(word);
      if (skills.has(key) && !found.has(key)) found.set(key, word);
      if (found.size === 3) break;
    }
    return [...found.values()];
  }

  function minimumHours(text) {
    // A ceiling or an estimate is not a minimum commitment.
    const matches = text.matchAll(/\b(\d{1,3})\s*(?:\+|(?:to|[-–—])\s*\d{1,3})?\s*(?:hours?|hrs?|h)\s*(?:available\s*)?(?:per\s*|each\s*|a\s*|\/\s*)?(?:week(?:ly)?|wk)\b/gi);
    let required = 0;
    for (const m of matches) {
      if (/(?:up to|at most|max(?:imum)?(?: of)?|about|approx\.?|estimated)\s*$/i.test(text.slice(0, m.index))) continue;
      required = Math.max(required, Number(m[1]));
    }
    return required;
  }

  function seniority(title, needs) {
    if (/\bmid(?:[- ]level)?\s*(?:to|[-–—/])\s*(?:senior|sr)\b/i.test(title)) return 1;
    if (/\b(?:senior|sr|principal|staff (?:engineer|developer)|lead (?:developer|engineer|designer|artist))\b/i.test(title)) return 2;
    if (/\b(?:mid[- ]level|expert|experienced)\b/i.test(title) ||
        /\b(?:professional|industry) experience\b|\b[1-9]\d*\+?\s*(?:years?|yrs?)\s+of\s+(?:\w+ )?experience\b/i.test(needs)) return 1;
    if (/\b(?:junior|jr|entry[- ]level|intern)\b/i.test(title)) return 0;
    return null;
  }

  function language(text) {
    if (/\b(?:native|fluent|fluency in|advanced|C[12]) English\b|\bEnglish (?:fluency|native|C[12])\b/i.test(text)) return 2;
    if (/\b(?:professional|working|strong(?: written)?|intermediate|conversational|B[12]) English\b|\bEnglish (?:required|proficiency|B[12])\b/i.test(text)) return 1;
    return null;
  }

  function current(job, now) {
    if (!job || !job.title || job.dated || job.expired || job.remote === false) return false;
    if (job.status && String(job.status).toLowerCase() !== 'open') return false;
    if (job.validThrough != null && !(Date.parse(job.validThrough) > now)) return false;
    if (job.checked && !(Date.parse(job.checked) > now - 7 * 86400000)) return false;
    return !job.posted || Date.parse(job.posted) <= now;
  }

  function rank(jobs, profile, defaultCountries, now = Date.now()) {
    const {country, field, experience, english, hours, skills} = profile || {};
    const level = experienceLevels.indexOf(experience);
    const fluency = englishLevels.indexOf(english);
    const available = Number(hours);
    if (!country || (field !== 'all' && !Object.hasOwn(fields, field)) ||
        level < 0 || fluency < 0 || !(available > 0 && available <= 168)) return [];
    const wanted = new Set(words([String(skills || '').slice(0, 250)]).map(fold).filter(w => !filler.has(w)));
    const matches = [];
    for (const job of list(jobs)) {
      if (!current(job, now)) continue;
      const area = ['gpu', 'media'].includes(job.type) ? 'code' : job.type;
      if (!Object.hasOwn(fields, area) || (field !== 'all' && field !== area)) continue;
      // The OpenTrain default must never broaden a partner listing's allowed countries.
      const countries = job.countries === undefined && !job.partner ? defaultCountries : job.countries;
      const place = list(countries).find(c => fold(c) === fold(country));
      if (!place) continue;

      const needs = list(job.needs).join(' ');
      const description = [job.title, job.hours, needs, job.work].join(' ');
      const minimum = minimumHours(description);
      const expertise = seniority(job.title, needs);
      const requiredEnglish = language(description);
      if (available < minimum || (expertise !== null && level < expertise) ||
          (requiredEnglish !== null && fluency < requiredEnglish)) continue;

      const hits = overlap(job, wanted);
      const reasons = [fields[area] + ' · ' + place];
      const checks = [];
      const unknown = [];
      if (hits.length) reasons.push('Mentions ' + hits.join(', '));
      else if (wanted.size) unknown.push('skill fit');
      if (expertise == null) unknown.push('experience requirements');
      else reasons.push(['Entry-level role','Professional background','Senior role'][expertise]);
      if (requiredEnglish == null) unknown.push('English level');
      else if (/\b(?:native English|English native)\b/i.test(description)) checks.push('Check the native English requirement.');
      else reasons.push(requiredEnglish === 2 ? 'Fluent English' : 'Working English');
      if (minimum) reasons.push('Your schedule covers ' + minimum + ' hrs/week');
      else if (/ad hoc/i.test(job.hours)) checks.push('Work is ad hoc. Hours can vary.');
      else unknown.push('weekly hours');

      if (extras[area]) checks.push(extras[area]);
      if (/RTX\b/.test(needs)) checks.push('Requires NVIDIA RTX on Windows or Linux.');
      if (/paid Microsoft 365/.test(needs)) checks.push('Check the computing degree and paid Microsoft 365 requirements.');
      if (/public portfolio/i.test(needs)) checks.push('Have a public project or portfolio link ready.');
      if (job.basis === 'task') checks.push('Pay is per accepted task. The hourly figure is an estimate.');
      if (unknown.length) checks.push('Confirm ' + unknown.join(', ').replace(/, ([^,]+)$/, ' and $1') + '.');

      // Rank explicit skill matches first, then documented criteria. Stable ties retain
      // board order. Neither compensation nor referral status enters the score.
      const score = 10 * hits.length + Number(expertise !== null) + Number(expertise === level)
        + Number(requiredEnglish !== null) + Number(minimum > 0);
      matches.push({score, job, reasons, checks});
    }
    return matches.sort((a,b) => b.score - a.score).map(({job,reasons,checks}) => ({job,reasons,checks}));
  }
  globalThis.GigMatch = {rank};
})();
