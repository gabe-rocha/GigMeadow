import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../dist/partner.js',import.meta.url),'utf8');
const {partnerRole,expandedPartnerListings,interleaveListings}=runInNewContext(
  source+'\n;({partnerRole,expandedPartnerListings,interleaveListings})',
  {URL,AbortController,setTimeout,clearTimeout}
);
const now=Date.parse('2026-12-16T18:00:00Z');
function example(n,title,edits={}){
  const short=n.toString(16).padStart(12,'0');
  return {
    id:short.slice(0,8)+'-'+short.slice(8)+'-4321-9876-aaaaaaaaaaaa',
    title,platform:'Test board',platform_slug:'test-board',kind_slug:'domain-expert',
    pay:'$30–$45/hr',location:'Remote',remote:true,listed:'2026-12-14',
    url:'https://aitraining.jobs/jobs/sample-'+short+'?src=gigmeadow',...edits
  };
}
const sample=(title,edits={},country='US')=>partnerRole(example(1,title,edits),country,now);
const reply=roles=>({ok:true,json:async()=>({roles})});

test('specific titles distinguish real disciplines while generic domain roles stay out',()=>{
  for(const [title,expected] of [
    ['Education Practitioner - Learning & Assessment Specialist','education'],
    ['K-12 Math Teacher','education'],['Science Tutors','education'],
    ['Legal Specialist (Attorney or Paralegal)','legal'],['Corporate Lawyer','legal'],
    ['Accounting Expert, AI Expert','finance'],['Senior Financial Analyst','finance'],
    ['Nurse Practitioner / Physician Assistant','health'],['Medical Doctor','health'],
    ['Pharmacist','health'],['Medical Coder','health'],
    ['Technical Writer','writing'],['Portuguese Translator','writing'],
    ['Gameplay Programmer','game'],['Blender Artist','art']
  ]){
    const role=sample(title);
    assert.equal(role?.type,expected,title);
    assert.equal(role.title,title);
    assert.equal(role.payText,'$30–$45/hr');
    assert.deepEqual([role.min,role.max],[30,45]);
    assert.equal(role.apply,example(1,title).url);
    assert.deepEqual([...role.countries],['United States']);
    assert.ok(role.tags.length>0&&role.tags.length<=3);
  }
  for(const title of ['Business expert','AI expert','Game theory analyst','Marketing generalist','Data analyst']){
    assert.equal(sample(title),null,title);
  }
  assert.equal(sample('Portuguese (Brazil) Reviewer',{kind_slug:'multilingual'}).type,'writing');
  assert.equal(sample('Creative Editor',{kind_slug:'writing'}).type,'writing');
  assert.equal(sample('Python Engineer',{kind_slug:'coding'}).type,'code');
});

test('new titles still reject unreliable pay, unsafe fields, unsupported providers and expired listings',()=>{
  for(const edits of [
    {pay:'$15 per task'},{pay:'Typical $30–$45/hr'},{pay:'$0/hr'},{pay:'$80–$30/hr'},
    {platform:'Handshake AI'},{platform_slug:'micro-1'},{platform:'OpenTrain AI'},
    {title:'Lawyer <script>'},{platform:'Unsafe\u202E'},{title:'Teachers Talent Pool'},
    {remote:false},{location:'Hybrid'},{location:'On-site'},{location:{}},
    {status:'CLOSED'},{active:false},{closed:true},{status:{toString:null}},
    {validThrough:'2026-12-16T18:00Z'},{expires_at:'2026-12-10'},{valid_through:'bad'},
    {listed:'2026-12-24'},{listed:null,first_seen_at:{slice:true}},
    {url:'https://example.org/jobs/sample-000000000001?src=gigmeadow'}
  ])assert.equal(sample('Accounting Expert',edits),null,JSON.stringify(edits));
  assert.equal(sample('Legal Reviewer (Non-US)'),null);
  assert.equal(sample('Finance Expert',{location:'U.S. only'},'BR'),null);
  assert.equal(sample('Finance Expert (US-only)',{},'BR'),null);
  assert.equal(sample('Teacher',{location:'Brazil only'},'US'),null);
  assert.equal(sample('Teacher',{location:'Remote (United States)'},'BR'),null);
  assert.equal(sample('Teacher',{location:'BR - Remote'},'US'),null);
  assert.equal(sample('Portuguese (Brazil) Writer',{location:'US, BR'},'US').type,'writing');
  assert.equal(sample('Legal Reviewer (Non-US)',{},'BR').type,'legal');
});

test('expanded retrieval keeps the original technical queries, plus bounded anonymous field lookups per country',async()=>{
  const visits=[];
  const data=await expandedPartnerListings(now,async (link,options)=>{
    const u=new URL(link),p=u.searchParams;
    visits.push(link);
    assert.equal(u.origin+u.pathname,'https://aitraining.jobs/api/v1/jobs');
    assert.ok(['BR','US'].includes(p.get('country')));
    assert.equal(p.get('limit'),'50');
    assert.equal(p.get('src'),'gigmeadow');
    assert.equal(p.has('ref'),false);
    assert.equal(options.credentials,'omit');
    assert.equal(options.referrerPolicy,'no-referrer');
    assert.equal(options.redirect,'error');
    if(p.get('kind')==='domain-expert')return reply([example(2,'Economics Teacher'),example(3,'Clinical Expert')]);
    if(p.get('kind')==='writing,multilingual')return reply([example(4,'Translator',{kind_slug:'multilingual'})]);
    if(p.get('q')==='teacher')return reply([example(2,'Economics Teacher'),example(6,'Music Teacher')]);
    return reply([example(5,'Unity Developer',{kind_slug:'coding'})]);
  });
  assert.equal(visits.length,14);
  assert.equal(new Set(visits).size,14);
  assert.equal(data.total,visits.length);
  assert.equal(data.failed,0);
  assert.equal(data.jobs.length,5);
  for(const j of data.jobs)assert.deepEqual([...j.countries],['United States','Brazil']);
});

test('same-company duplicates keep separate eligibility and never borrow another role URL',()=>{
  const usa=sample('AI Teacher (Math)');
  const br=partnerRole(example(2,'AI teacher - Math'),'BR',now);
  const both={...partnerRole(example(3,'AI Teacher Math'),'US',now),countries:['United States','Brazil']};
  const duplicate={...usa,id:'second'};
  const distinct={...usa,id:'other',company:'Another platform'};
  assert.deepEqual([...interleaveListings([],[usa,br,duplicate])],[usa,br]);
  assert.deepEqual([...interleaveListings([],[usa,both,br])],[both]);
  assert.equal(interleaveListings([],[usa,both,br,duplicate,distinct]).length,2);
  assert.deepEqual(usa.countries.join(','),'United States');
  assert.deepEqual(br.countries.join(','),'Brazil');
});

test('regional errors only remove the unavailable results, with no qualification inferred',async()=>{
  const data=await expandedPartnerListings(now,async link=>{
    const p=new URL(link).searchParams;
    if(p.get('kind')!=='domain-expert')return reply([]);
    if(p.get('country')==='BR')throw Error('offline');
    return reply([example(7,'Senior Accountant'),example(8,'Attorney',{status:'closed'})]);
  });
  assert.equal(data.failed,1);
  assert.equal(data.jobs.length,1);
  assert.deepEqual([...data.jobs[0].countries],['United States']);
});

test('top picks make room for every profession even with a large technical supply',()=>{
  const direct=['game','art','code','code','code','code','code'].map((type,i)=>({type,title:'OpenTrain '+i}));
  const roles=[...Array.from({length:20},(_,i)=>sample('Developer '+i,{kind_slug:'coding'})),
    ...['Teacher','Lawyer','Nurse','Writer','Accountant'].map(s=>sample(s))];
  const ordered=interleaveListings(direct,roles);
  assert.equal(ordered.length,roles.length+direct.length);
  assert.equal(ordered[0],direct[0]);
  const first=new Set(ordered.slice(0,12).map(r=>r.type));
  for(const field of ['game','art','code','education','legal','finance','writing','health'])assert.ok(first.has(field),field);
});
