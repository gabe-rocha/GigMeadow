import test from 'node:test';
import assert from 'node:assert/strict';
import {readBoard} from './check.mjs';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
const data=readBoard(),pick=data.jobs[0],now=Date.parse('2026-12-15T21:30Z');
const code=readFileSync(new URL('../dist/feed.js',import.meta.url),'utf8');
const {regionsGM,reviewedMatch,importRole,discover,refreshPicks,readPublic}=runInNewContext(code+
  '\n;({regionsGM,reviewedMatch,importRole,discover,refreshPicks,readPublic})',{AbortController,setTimeout,clearTimeout});
const en=new Intl.DisplayNames(['en'],{type:'region'});
const detail=(j=pick)=>({
 id:j.id,title:j.title,url:j.listing,workplace:'remote',languages:['en'],employmentTypes:['PART_TIME','CONTRACTOR'],
 countries:regionsGM.split(' ').reverse(),status:'OPEN',datePosted:j.posted+'T00:00:00Z',validThrough:'2027-01-14T06:14:52.355Z',
 pay:{currency:'USD',paymentType:'PAY_PER_HOUR',hourlyMin:j.min,hourlyMax:j.max,hourlyIsUpTo:false},applyMode:'external',
 descriptionText:'Evaluate software for AI research.',summary:'This AI role pays $'+j.min+' to $'+j.max+' per hour'+(j.basis==='task'?' equivalent, paid per task that meets the project specifications.':'.')
});
const extra={...detail(),id:'abc123',url:'https://www.opentrain.ai/jobs/backend-engineer--abc123/',title:'Backend Engineer for AI Research Evaluation',skills:['TypeScript']};
test('region names and task exceptions match all five reviewed roles',()=>{
 assert.deepEqual(regionsGM.split(' ').map(c=>c==='PS'?'Palestine':en.of(c)).sort(),data.countries.slice().sort());
 for(const j of data.jobs)assert.ok(reviewedMatch(j,detail(j),now));
 assert.equal(reviewedMatch(pick,{...detail(),descriptionText:'Paid per task.'},now),false);
});
test('reject closures, changes to eligibility, title, dates, pay or destination',async()=>{
 for(const mod of [{status:'CLOSED'},{countries:['US']},{title:'Other'},{url:'https://example.com/'},{validThrough:'2026-12-01T00:00Z'},{pay:{...detail().pay,hourlyMin:1}}]){
   const r=await refreshPicks([pick],new Set(),async()=>({...detail(),...mod}),now);
   assert.equal(r.jobs.length,0);
 }
});
test('a temporary outage never reopens a suppressed role and the dated fallback expires',async()=>{
 const blocked=new Set();
 const load=(r,time=now)=>refreshPicks([pick],blocked,async()=>r,time);
 assert.ok((await load(undefined)).jobs[0].dated);
 assert.equal((await load(undefined,now+7*86400000)).jobs.length,0);
 assert.equal((await load(null)).jobs.length,0);
 assert.equal((await load(undefined)).jobs.length,0);
 assert.equal((await load(detail())).jobs.length,1);
 assert.equal(blocked.size,0);
});
test('new roles need an explicit pay range, unambiguous units and an original URL',()=>{
 const j=importRole(extra,now);assert.equal(j.apply,extra.url);assert.ok(j.auto);
 for(const mod of [{url:'https://www.opentrain.ai.example.com/jobs/backend-engineer--abc123/'},{summary:'Earn $60 to $100 per hour'},{descriptionText:'You are paid per accepted task'},{id:'<br>'},{title:'<b>Backend Engineer</b>'},{pay:{...extra.pay,hourlyIsUpTo:true}}]){
  assert.equal(importRole({...extra,...mod},now),null);
 }
});
test('deduplicate before detail requests and drop jobs that close after discovery',async()=>{
 const simulate=async (status)=>{
   const calls=[];
   const results=await discover(data.jobs,async path=>{
     calls.push(path);
     return path.startsWith('?')?{jobs:[detail(),extra,extra,{...extra,id:'bbb',url:'https://www.opentrain.ai/jobs/dup--bbb/'}]}:{...extra,status};
   },now);
   assert.equal(calls.length,2);
   assert.equal(calls[1],'/abc123?view=agent');
   return results.length;
 };
 assert.equal(await simulate('CLOSED'),0);assert.equal(await simulate('OPEN'),1);
});
test('a public job link survives pagination only while its source still qualifies',async()=>{
 const load=(r,id=extra.id)=>discover(data.jobs,async path=>path.startsWith('?')?{jobs:[]}:r,now,id);
 const result=await load({...extra,skills:['Backend Developement','Typescript']});
 assert.equal(result[0].id,extra.id);
 assert.equal(result[0].tags.join(', '),'Backend Development, TypeScript');
 for(const row of [null,undefined,{...extra,status:'CLOSED'},{...extra,countries:['US']},{...extra,id:'another'}]){
  assert.equal((await load(row)).length,0);
 }
 assert.equal((await load(extra,'../no')).length,0);
});
test('anonymous requests reject redirects, handle rate limits, outages and gone records',async()=>{
 const fake=async(status)=>{
   return await readPublic('/abc123?view=agent',async(url,opt)=>{
    assert.equal(url,'https://www.opentrain.ai/app/api/public/v1/jobs/abc123?view=agent');
    assert.equal(opt.credentials,'omit');assert.equal(opt.referrerPolicy,'no-referrer');assert.equal(opt.redirect,'error');
    return Response.json(extra,{status});
   });
 };
 assert.equal((await fake(200)).id,'abc123');
 for(const s of [404,410])assert.equal(await fake(s),null);
 for(const s of [429,500])assert.equal(await fake(s),undefined);
});
test('checks run on load, after 30 minutes in view and on return to a stale tab',async()=>{
 let tick,show,time=now,stopped=false;
 const updates=[];
 const dom={hidden:false,addEventListener:(name,fn)=>{if(name==='visibilitychange')show=fn}};
 const f=runInNewContext(code+'\n;startListings',{
   Date:class extends Date {static now(){return time}},
   $:()=>({}),board:readBoard(),byID:new Map(),document:dom,window:{addEventListener(){}},location:{hash:''},
   setInterval(fn,period){assert.equal(period,60000);tick=fn},
   updateBoard:rows=>updates.push(rows.map(j=>j.id)),
   AbortController,setTimeout,clearTimeout,
   fetch:async url=>{
    if(url.includes('?category='))return Response.json({jobs:[extra]});
    if(url.includes(extra.id))return Response.json(extra);
    const j=data.jobs.find(j=>url.includes(j.id));
    return Response.json({...detail(j),status:stopped?'CLOSED':'OPEN'});
   }
 });
 const step=()=>new Promise(resolve=>setImmediate(resolve));
 f();await step();assert.equal(updates.length,1);assert.equal(updates[0].length,6);
 time+=29*60000;tick();await step();assert.equal(updates.length,1);
 stopped=true;time+=60000;tick();await step();assert.equal(updates.length,2);assert.equal(updates[1].length,1);
 dom.hidden=true;time+=31*60000;tick();await step();assert.equal(updates.length,2);
 dom.hidden=false;show();await step();assert.equal(updates.length,3);
});
