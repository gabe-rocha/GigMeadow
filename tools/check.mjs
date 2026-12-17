// Run with Node 22.18+ from the board directory. Add --live to check public job data.
// https://www.opentrain.ai/app/api/public/v1/jobs/openapi.json
import { readFileSync } from 'node:fs';

const en = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });
const nameOf = code => code === 'PS' ? 'Palestine' : en.of(code);
const regions = new Set(Array.from({ length: 676 }, (_, i) =>
  nameOf(String.fromCharCode(65 + Math.floor(i / 26), 65 + i % 26))).filter(Boolean));
const unique = values => new Set(values).size === values.length;
const date = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s))
  && new Date(s).toISOString().startsWith(s);

export function readBoard() {
  // Read the literal without executing the site's JavaScript.
  const source = readFileSync(new URL('../dist/roles.js', import.meta.url), 'utf8');
  const literal = source.match(/^\s*const\s+board\s*=\s*(\{[\s\S]*\})\s*;?\s*$/);
  if (!literal) throw Error('Expected a const board JSON literal in roles.js');
  return JSON.parse(literal[1]);
}

export function validate({ countries, jobs }) {
  if (!Array.isArray(countries) || !countries.length || !unique(countries)
    || !countries.every(c => regions.has(c))) throw Error('Invalid or duplicate country');
  if (!Array.isArray(jobs) || !jobs.length) throw Error('Missing jobs');
  if (!unique(jobs.map(j => j.id))) throw Error('Duplicate job ID');
  for (const [index, j] of jobs.entries()) {
    const fail = field => { throw Error('Job ' + (index + 1) + ' has invalid ' + field); };
    if (typeof j.id !== 'string' || !/^[a-z0-9]{1,64}$/.test(j.id)) fail('ID');
    if (typeof j.title !== 'string' || !j.title.trim() || /[<>\x00-\x1f]/.test(j.title)) fail('title');
    if (typeof j.listing !== 'string' || !/^https:\/\/www\.opentrain\.ai\/jobs\/[a-z0-9-]+--[a-z0-9]+\/$/.test(j.listing)
      || !j.listing.endsWith('--' + j.id + '/')) fail('listing link');
    if (j.apply !== 'https://www.opentrain.ai/app/api/out/' + j.id + '?ch=www_seo') fail('application link');
    if (!['hour', 'task'].includes(j.basis) || ![j.min, j.max].every(Number.isFinite)
      || j.min <= 0 || j.max < j.min) fail('pay');
    if (!date(j.posted) || !date(j.checked) || j.posted > j.checked) fail('dates');
  }
}

export async function checkJob(job, countries, request = fetch) {
  // Only the validated ID goes to the public API. Never open a listing or apply link.
  if (!/^[a-z0-9]{1,64}$/.test(job.id)) return 'review ID';
  try {
    const res = await request('https://www.opentrain.ai/app/api/public/v1/jobs/' + job.id + '?view=agent', {
      redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(10000)
    });
    if (res.status === 410) return 'closed or no longer public';
    if (![200, 404].includes(res.status)) return 'HTTP ' + res.status + ', status unverified';
    const data = await res.json();
    if (data?.id !== job.id) return 'unknown or mismatched ID';
    const status = typeof data.status === 'string' ? data.status.toUpperCase() : null;
    if (status === 'CLOSED') return 'closed or no longer public';
    if (res.status !== 200 || status !== 'OPEN') return 'unknown status';

    const issues = [];
    if (data.title !== job.title || data.url !== job.listing) issues.push('title or listing link');
    if (data.workplace !== 'remote' || !['opentrain', 'external'].includes(data.applyMode))
      issues.push('workplace or application flow');
    if (!Array.isArray(data.countries) || data.countries.length !== countries.length
      || !unique(data.countries) || !data.countries.every(c => /^[A-Z]{2}$/.test(c)
        && countries.includes(nameOf(c)))) issues.push('eligible countries');
    if (!Number.isFinite(Date.parse(data.updatedAt)) || data.updatedAt.slice(0, 10) > job.checked
      || data.datePosted?.slice(0, 10) !== job.posted) issues.push('dates or newer revision');
    if (data.validThrough !== null && !(Date.parse(data.validThrough) > Date.now())) issues.push('expiry');
    const p = data.pay;
    if (p?.currency !== 'USD' || p.hourlyMin !== job.min || p.hourlyMax !== job.max
      || p.hourlyIsUpTo !== false) issues.push('pay range');
    // The feed can label an hourly estimate PAY_PER_HOUR even for an accepted-task contract.
    const taskText = /\b(?:per[- ](?:accepted )?task|each (?:accepted )?task|paid by (?:the )?task)\b/i;
    if (job.basis === 'task' || p?.paymentType !== 'PAY_PER_HOUR'
      || !data.descriptionText?.trim() || taskText.test(data.descriptionText + ' ' + data.summary))
      issues.push('verify pay basis against the listing');
    return issues.join(', ');
  } catch {
    return 'could not verify API response';
  }
}

if (import.meta.main) {
  try {
    const args = process.argv.slice(2);
    if (args.length && (args.length !== 1 || args[0] !== '--live')) throw Error('Usage: node tools/check.mjs [--live]');
    const board = readBoard();
    validate(board);
    console.log('Local checks passed for ' + board.jobs.length + ' listings.');
    if (!args.length) console.log('Offline only. Use --live to check OpenTrain.');
    else for (const job of board.jobs) {
      const issue = await checkJob(job, board.countries);
      console.log(job.title + ' — ' + (issue ? 'REVIEW ' + issue : 'open, checked fields match'));
      if (issue) process.exitCode = 1;
      if (issue.startsWith('HTTP 429')) {
        console.error('Rate limited. Stopped before checking any remaining listings.');
        break;
      }
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
