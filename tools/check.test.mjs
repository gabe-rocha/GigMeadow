import test from 'node:test';
import assert from 'node:assert/strict';
import { checkJob, readBoard, validate } from './check.mjs';

test('read the current board, reject malformed or conflicting local records', () => {
  validate(readBoard());
  for (const change of [
    b => b.jobs.push(b.jobs[0]),
    b => b.countries.push(b.countries[0]),
    b => b.countries.push('Nowhere'),
    b => { b.jobs[0].listing = b.jobs[1].listing; },
    b => { b.jobs[0].apply += '&extra=true'; },
    b => { b.jobs[0].apply = b.jobs[0].apply.replace('.ai/', '.ai.example.org/'); },
    b => { b.jobs[0].title = ' '; },
    b => { b.jobs[0].max = 0; },
    b => { b.jobs[0].basis = 'day'; },
    b => { b.jobs[0].checked = '2026-02-31'; }
  ]) {
    const board = readBoard();
    change(board);
    assert.throws(() => validate(board));
  }
});

const job = readBoard().jobs.find(j => j.basis === 'hour');
const countries = ['Brazil', 'United States', 'Palestine'];
const api = {
  id: job.id, title: job.title, url: job.listing, status: 'open', countries: ['US', 'PS', 'BR'],
  workplace: 'remote', applyMode: 'opentrain', datePosted: job.posted + 'T12:00:00Z',
  updatedAt: job.checked + 'T12:00:00Z', validThrough: null, descriptionText: 'Hourly project',
  pay: { currency: 'USD', paymentType: 'PAY_PER_HOUR', hourlyMin: job.min, hourlyMax: job.max, hourlyIsUpTo: false }
};
const simulate = (overrides, status = 200, local = job) =>
  checkJob(local, countries, async () => Response.json({ ...api, ...overrides }, { status }));

test('use exactly one anonymous read of the per-job API, without redirects', async () => {
  const requests = [];
  const result = await checkJob(job, countries, async (url, opts) => {
    requests.push([url, opts.method || 'GET', opts.credentials, opts.redirect]);
    return Response.json(api);
  });
  assert.equal(result, '');
  assert.deepEqual(requests, [['https://www.opentrain.ai/app/api/public/v1/jobs/' + job.id + '?view=agent', 'GET', 'omit', 'error']]);
});

test('recognize OpenTrain agent statuses and both supported application routes', async () => {
  for (const status of ['OPEN', 'open']) {
    for (const applyMode of ['opentrain', 'external']) {
      assert.equal(await simulate({ status, applyMode }), '');
    }
  }
  for (const status of ['CLOSED', 'closed']) {
    for (const code of [200, 404]) assert.match(await simulate({ status }, code), /closed/);
  }
  for (const applyMode of ['other', null]) assert.match(await simulate({ applyMode }), /application flow/);
  for (const status of ['PENDING', false, null]) assert.equal(await simulate({ status }), 'unknown status');
  assert.match(await simulate({ status: 'OPEN', applyMode: 'external', summary: 'Paid per accepted task' }), /pay basis/);
});

test('require review on closure, missing data, conflicting pay, regional changes or failed checks', async () => {
  assert.match(await simulate({}, 410), /closed/);
  for (const code of [404, 429, 503]) assert.ok(await simulate({}, code));
  for (const fields of [
    { status: null }, { id: 'other' }, { title: 'Different' }, { countries: ['US', 'BR'] },
    { pay: null }, { pay: { ...api.pay, hourlyMax: 999 } }, { descriptionText: 'Paid per accepted task' },
    { validThrough: '2000-01-01T00:00:00Z' }, { updatedAt: '2099-01-01T00:00:00Z' }
  ]) assert.ok(await simulate(fields));
  assert.ok(await simulate({}, 200, { ...job, basis: 'task' }));
  assert.ok(await checkJob(job, countries, async () => { throw Error('offline'); }));
  assert.ok(await checkJob(job, countries, async () => new Response('not JSON')));
});
