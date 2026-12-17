import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../dist/partner.js', import.meta.url), 'utf8');
const { partnerLink, partnerRole, partnerListings, interleaveListings } = runInNewContext(source + '\n;({partnerLink, partnerRole, partnerListings, interleaveListings})',
  { URL, AbortController, setTimeout, clearTimeout });
const now = Date.parse('2026-12-15T21:30Z');
const url = 'https://aitraining.jobs/jobs/swift-ios-developer-expert-d2333d2ed464?src=gigmeadow';
const fakeCode = 'test_only';
const tracked = url + '&ref=' + fakeCode;
const row = {
  id: 'd2333d2e-d464-485a-b09d-b6bcfaececfb', title: 'Swift/IOS Developer Expert',
  platform: 'AfterQuery', platform_slug: 'afterquery', kind: 'Coding', kind_slug: 'coding',
  pay: '$70/hr', location: 'Remote', remote: true, listed: '2026-03-10',
  first_seen_at: '2026-10-15T06:01:44.934789+00:00', url
};
const role = (changes = {}, country = 'US') => partnerRole({ ...row, ...changes }, country, now);

test('default links retain the source without a referral, and opt-in codes are added once', () => {
  assert.equal(partnerLink(url),url);
  assert.equal(partnerLink(tracked),'');
  assert.equal(partnerLink(url,fakeCode),tracked);
  assert.equal(partnerLink(tracked,fakeCode),tracked);
  assert.equal(partnerLink(url,'bad&ref=duplicate'),'');
  assert.equal(partnerLink(tracked,'other_code'),'');
  const signed=partnerRole(row,'BR',now,fakeCode);
  assert.equal(signed.apply,tracked);
  assert.equal(signed.referral,true);
  for (const bad of [
    url.replace('https:', 'http:'), url.replace('.jobs/', '.jobs.example.org/'),
    url.replace('.jobs/', '.jobs@example.org/'), 'javascript:alert(1)', url + '&ref=wrong1'
  ]) {
    assert.equal(partnerLink(bad), '', bad);
    assert.equal(role({ url: bad }), null, bad);
  }
});

test('preserve hourly pay and keep each result scoped to its source country', () => {
  for (const [country, name, pay, min, max] of [
    ['US', 'United States', '$70/hr', 70, 70],
    ['BR', 'Brazil', '$60–$90/hr', 60, 90]
  ]) {
    const j = role({ pay }, country);
    assert.ok(j);
    assert.equal(j.partner, true);
    assert.equal(j.id, 'atjd2333d2ed464');
    assert.equal(j.title, row.title);
    assert.equal(j.company, row.platform);
    assert.equal(j.apply, url);
    assert.equal(j.referral, false);
    assert.deepEqual([...j.countries], [name]);
    assert.deepEqual([j.payText, j.basis, j.min, j.max], [pay, 'hour', min, max]);
  }
});

test('exclude platforms outside the partner pilot', () => {
  for (const [platform, platform_slug] of [
    ['micro1', 'micro1'], ['Mercor', 'mercor'], ['Terac', 'terac'],
    ['Handshake AI', 'handshake-ai'], ['OpenTrain AI', 'opentrain-ai']
  ]) assert.equal(role({ platform, platform_slug }), null, platform);
});

test('reject mismatched IDs, absent or typical pay, talent pools and ineligible locations', () => {
  for (const changes of [
    { id: 'aaa33d2e-d464-485a-b09d-b6bcfaececfb' }, { pay: null }, { pay: '' },
    { pay: 'Typical pay: $70/hr' }, { title: 'Swift Developer Talent Pool' }, { remote: false }
  ]) assert.equal(role(changes), null, JSON.stringify(changes));
  assert.equal(role({}, 'CA'), null);
});
test('anonymous feed reads merge the same listing and remove conflicting duplicates',async()=>{
 const visited=new Set();
 const request=async (link,options)=>{
   const u=new URL(link);
   assert.equal(u.origin+u.pathname,'https://aitraining.jobs/api/v1/jobs');
   assert.equal(u.searchParams.has('ref'),false);
   assert.equal(options.credentials,'omit');
   visited.add(link);
   return {ok:true,json:async()=>({roles:[row]})};
 };
 const result=await partnerListings(now,request);
 assert.equal(visited.size,8);assert.equal(result.failed,0);assert.equal(result.jobs.length,1);
 assert.deepEqual([...result.jobs[0].countries],['United States','Brazil']);
 const conflict=await partnerListings(now,async link=>({ok:true,json:async()=>({roles:[link.includes('country=BR')?{...row,pay:'$50/hr'}:row]})}));
 assert.equal(conflict.jobs.length,0);
 const one=role(),two={...one,id:'second'};
 assert.equal(interleaveListings([],[one,two]).length,1);
 assert.equal(interleaveListings([{title:one.title}],[one,two]).length,1);
});
test('a country outage does not imply eligibility and never creates a fallback partner link',async()=>{
 const result=await partnerListings(now,async link=>{if(link.includes('country=US'))throw Error('offline');
   return {ok:true,json:async()=>({roles:[row]})}});
 assert.equal(result.failed,4);assert.equal(result.jobs.length,1);
 assert.deepEqual([...result.jobs[0].countries],['Brazil']);
 const none=await partnerListings(now,async()=>({ok:false}));
 assert.equal(none.failed,none.total);assert.equal(none.jobs.length,0);
});
