import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {readBoard} from './check.mjs';

// Use an empty browser sandbox. Rank must never fetch anything or persist a profile.
const src = readFileSync(new URL('../dist/match-engine.js', import.meta.url), 'utf8');
const {rank} = runInNewContext(src + '\nGigMatch', {});
const now = Date.parse('2026-12-16T16:00Z');
const {jobs, countries} = readBoard();
const defaultProfile = {country:'Brazil', field:'all', english:'fluent', experience:'senior', hours:20};
const result = (changes = {}, rows = jobs) => rank(rows, {...defaultProfile,...changes}, countries, now);
const role = (overrides = {}) => ({
  id:'atj1', partner:true, title:'Python Developer', tags:['Python'], type:'code',
  countries:['United States','Brazil'], basis:'hour', work:'', needs:[], hours:'',
  ...overrides
});
const types = rows => Array.from(rows, item => item.job.type);

test('only return roles in the selected field and eligible region', () => {
  const br = role({countries:['Brazil']});
  const us = role({countries:['United States']});
  const sample = [br, us, role({countries:undefined}), role({countries:null}), role({countries:[]}), ...jobs];
  const brazil = result({field:'code'}, sample);
  assert.ok(brazil.some(item => item.job === br));
  assert.equal(brazil.filter(item => item.job.partner).length, 1);
  assert.deepEqual(types(brazil).sort(), ['code', 'code', 'gpu', 'media']);
  assert.deepEqual(types(result({country:'Germany'}, sample)).sort(), ['art', 'code', 'game', 'gpu', 'media']);
  assert.deepEqual(types(result({country:'United States',field:'game'}, sample)), ['game']);
  assert.equal(result({country:'Atlantis'}, sample).length, 0);
  assert.equal(result({field:'finance', skills:'GPU'}, sample).length, 0);
});

test('exclude expired, stale or unavailable roles, including offline fallback records', () => {
  const hidden = [
    {dated:true}, {status:'CLOSED'}, {expired:true}, {remote:false},
    {posted:'2026-12-17'}, {validThrough:new Date(now).toISOString()},
    {validThrough:'n/a'}, {checked:'2026-12-09'}
  ].map(role);
  const visible = role({checked:'2026-12-16', validThrough:'2026-12-17'});
  const rows = result({}, [...hidden, visible]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].job, visible);
});

test('apply known English and seniority requirements to the reviewed set', () => {
  assert.equal(result({english:'learning'}).length, 0);
  assert.deepEqual(types(result({english:'working'})).sort(), ['code','game','media']);
  assert.deepEqual(types(result({experience:'professional'})).sort(), ['art','code','game','media']);
  assert.equal(result({field:'game',experience:'entry'}).length, 0);
  const [artist] = result({field:'art'});
  assert.match(artist.checks.join(' '), /NVIDIA RTX/);
  assert.match(artist.reasons.join(' '), /Fluent English/);
});

test('known constraints are hard filters, unspecified ones are explicit checks', () => {
  const senior = role({title:'Senior Python Developer'});
  const mid = role({title:'Mid-Senior Python Developer'});
  assert.equal(result({experience:'professional'},[senior,mid])[0].job, mid);
  assert.equal(result({experience:'entry'},[mid,role({needs:['3+ years of experience.']})]).length, 0);
  assert.equal(result({english:'working'},[role({needs:['Professional fluency in English.']})]).length, 0);
  const [unknown] = result({experience:'entry',english:'learning'},[role()]);
  const verify = unknown.checks.join(' ');
  assert.match(verify,/experience/);
  assert.match(verify,/English/);
  assert.match(verify,/weekly hours/);
  assert.doesNotMatch(unknown.reasons.join(' '),/English|senior|schedule|guarantee|qualified|%/i);
});

test('preserve the advertised time constraint and distinguish task estimates from hourly pay', () => {
  assert.ok(!types(result({hours:14})).includes('media'));
  const media = result({hours:15}).find(x => x.job.type === 'media');
  assert.match(media.reasons.join(' '), /15 hrs/);
  assert.match(media.checks.join(' '), /accepted task.*estimate/);
  const hourly = result().find(x => x.job.type === 'code');
  assert.match(hourly.checks.join(' '), /ad hoc/);
  assert.doesNotMatch(hourly.checks.join(' '), /per accepted task/);
  for (const hours of ['10–15 hours/week','10+ hrs per week','At least 10 hours available each week','10 h/wk']) {
    assert.equal(result({hours:9}, [role({hours})]).length, 0);
    assert.equal(result({hours:10}, [role({hours})]).length, 1);
  }
  const [capped] = result({hours:5}, [role({hours:'Up to 20 hours per week'})]);
  assert.match(capped.checks.join(' '), /weekly hours/);
});

test('surface profession-specific checks without inferring licenses or native languages', () => {
  const fields = [
    ['education','Math Teacher',/teaching/], ['writing','Portuguese Writer',/dialect/],
    ['finance','Accountant',/certification/], ['legal','Attorney',/jurisdiction/],
    ['health','Cardiologist',/licensing/]
  ];
  const others = fields.map(([type,title]) => role({type,title,tags:[]}));
  for (const [field,,expected] of fields) {
    const rows = result({field}, [...jobs,...others]);
    assert.deepEqual(types(rows), [field]);
    assert.match(rows[0].checks.join(' '),expected);
  }
  const native = role({type:'writing',title:'Native English Editor'});
  assert.match(result({},[native])[0].checks.join(' '), /native English/);
});

test('rank matching skills first using exact visible tokens and show evidence', () => {
  const inputs = [
    ['JavaScript','Java','java'], ['C++','C#','c sharp'], ['C#','C++','C++'],
    ['C++','C','C'], ['Node.js','Unreal Engine','UE5'], ['Scala','Node.js','nodejs'],
    ['English','Português','portugues']
  ];
  for (const [wrong,right,skills] of inputs) {
    const rows = [wrong,right].map(t => role({title:t,tags:[],keywords:right}));
    const [first,last] = result({skills},rows);
    assert.equal(first.job, rows[1]);
    assert.match(first.reasons.join(' '),/Mentions/);
    assert.doesNotMatch(last.reasons.join(' '),/Mentions/);
    assert.match(last.checks.join(' '),/skill fit/);
  }
  const [first] = result({skills:'C#, UE5, Blueprints'});
  assert.equal(first.job.type, 'game');
});

test('return a deterministic, non-mutating order without pay or referral boosts', () => {
  const a = role({partner:false,min:5,max:8}), b = role({partner:true,min:50,max:800});
  const sample = [a,b];
  const before = JSON.stringify(sample);
  for (const ordered of [sample, [b,a]]) {
    const [first] = result({skills:'<img onerror=alert(1)> secret@example.com'},ordered);
    assert.equal(first.job, ordered[0]);
    assert.deepEqual(Object.keys(first).sort(), ['checks','job','reasons']);
    assert.doesNotMatch(JSON.stringify([first.reasons, first.checks]),/secret|onerror|example\.com/);
  }
  assert.equal(JSON.stringify(sample),before);
});

test('reject missing and invalid inputs instead of broadening the search', () => {
  assert.equal(rank(null, defaultProfile, countries).length,0);
  assert.equal(rank(jobs, null, countries).length,0);
  for (const bad of [{country:''}, {field:'toString'}, {english:'maybe'}, {experience:''},
      {hours:0}, {hours:NaN}, {hours:-1}, {hours:169}]) {
    assert.equal(result(bad).length, 0);
  }
});
