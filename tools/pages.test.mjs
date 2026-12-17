import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {readBoard} from './check.mjs';

const src=name=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');
const board=readBoard(),slugs={game:'unreal-engine-developer',art:'technical-3d-artist',gpu:'gpu-programmer',media:'media-programmer',code:'ai-output-evaluator'};
const source=src('feed.js')+'\n'+src('pages.js');
const countries=src('feed.js').match(/const regionsGM='([^']+)'/)[1].split(' ');
const now=Date.parse('2026-12-15T22:30Z');
const detail=j=>({
  id:j.id,url:j.listing,status:'OPEN',title:j.title,datePosted:j.posted+'T00:00:00Z',validThrough:null,
  workplace:'remote',languages:['en'],employmentTypes:['PART_TIME','CONTRACTOR'],countries,
  pay:{currency:'USD',paymentType:'PAY_PER_HOUR',hourlyMin:j.min,hourlyMax:j.max,hourlyIsUpTo:false},
  summary:'New AI project.',descriptionText:j.basis==='task'?'Paid per accepted task.':'Paid by the hour.',applyMode:'external'
});
const wait=()=>new Promise(resolve=>setImmediate(resolve));
async function page(job,data){
  const html=src(slugs[job.type]+'.html'),fields={},calls=[];
  let tick,show,time=now,info=data;
  for(const [,id] of html.matchAll(/\bid="([^"]+)"/g)){
    fields[id]={hidden:id==='offer',textContent:'',
      removeAttribute(k){delete this[k]},setAttribute(k,v){this[k]=v},
      replaceChildren(...children){this.children=children}};
  }
  const document={hidden:false, getElementById:id=>fields[id],
    createElement:()=>({}),querySelector:()=>({dataset:{job:html.match(/data-job="([^"]+)"/)[1]}}),
    addEventListener:(name,fn)=>{if(name==='visibilitychange')show=fn}};
  runInNewContext(source,{
    board,document,window:{addEventListener(){}},setTimeout,clearTimeout,AbortController,
    Date:class extends Date{static now(){return time}},
    fetch:async(url,options)=>{
      calls.push({url,options});
      if(info===undefined)throw Error('offline');
      if(info===null)return {status:404,ok:false};
      return {status:200,ok:true,json:async()=>info};
    },setInterval:fn=>{tick=fn}
  });
  await wait();
  return {fields,calls,document,tick,show,change:r=>{info=r},advance:mins=>{time+=mins*60000}};
}
test('all five guides have unique content, one canonical, working internal navigation and no stale application URLs',()=>{
  const titles=new Set(),ideas=new Set(),descriptions=new Set();
  for(const j of board.jobs){
    const slug=slugs[j.type],html=src(slug+'.html');
    assert.equal(html.match(/<h1>/g)?.length,1);
    assert.equal(html.match(/rel="canonical"/g)?.length,1);
    assert.ok(html.includes('rel="canonical" href="https://gigmeadow.com/'+slug+'"'));
    assert.ok(html.includes('property="og:url" content="https://gigmeadow.com/'+slug+'"'));
    assert.ok(html.includes('href="/"')&&html.includes('href="/privacy"')&&html.includes('src="/measure.js?v=1"'));
    for(const other of Object.values(slugs))if(other!==slug)assert.ok(html.includes('href="/'+other+'"'));
    assert.ok(html.includes('data-job="'+j.id+'"'));
    assert.match(html,/id="offer" hidden/);
    assert.doesNotMatch(html.match(/<aside [\s\S]*?<\/aside>/)[0],/\$\d/);
    assert.doesNotMatch(html,/https:\/\/www\.opentrain\.ai|JobPosting|[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFD]/);
    titles.add(html.match(/<title>(.+)<\/title>/)[1]);
    ideas.add(html.match(/<article>\s*<h2>(.+)<\/h2>/)[1]);
    descriptions.add(html.match(/<meta name="description" content="([^"]+)"/)[1]);
  }
  for(const s of [titles,ideas,descriptions])assert.equal(s.size,5);
});
test('only the anonymous OpenTrain detail check runs, pay basis is clear and the original apply link is preserved',async()=>{
  for(const j of board.jobs){
    const {fields:f,calls}=await page(j,detail(j));
    assert.equal(calls.length,1);
    assert.equal(calls[0].url,'https://www.opentrain.ai/app/api/public/v1/jobs/'+j.id+'?view=agent');
    assert.equal(calls[0].options.credentials,'omit');
    assert.equal(calls[0].options.redirect,'error');
    assert.equal(f.offer.hidden,false);
    assert.equal(f.apply.href,j.apply);
    assert.equal(f.name.textContent,j.title);
    assert.equal(f.needs.children.length,j.needs.length);
    assert.equal(f['countries-list'].textContent,board.countries.join(', ')+'.');
    assert.equal(f.pay.textContent,j.basis==='task'?'Paid per accepted task':'$'+j.min+'–$'+j.max+' USD per hour');
    assert.equal(f.terms.textContent.includes('estimates'),j.basis==='task');
  }
});
test('expired, closed, unverified, changed pay or country and offline listings have no application link',async()=>{
  const j=board.jobs[0],d=detail(j);
  for(const data of [undefined,null,{...d,status:'CLOSED'},{...d,countries:['US']},
    {...d,pay:{...d.pay,hourlyMin:1}},{...d,validThrough:'2026-12-01T00:00Z'},
    {...d,descriptionText:'Paid per accepted task.'},{...d,url:'https://example.org/'}]){
    const {fields:f}=await page(j,data);
    assert.equal(f.offer.hidden,true);
    assert.equal(f.apply.href,undefined);
    assert.doesNotMatch(f.availability.textContent,/Checking/);
  }
});
test('a stale guide rechecks on return and removes the link on closure or expiration',async()=>{
  const j=board.jobs[1],p=await page(j,detail(j));
  p.document.hidden=true;p.advance(31);p.change(null);
  await p.tick();assert.equal(p.calls.length,1);
  p.document.hidden=false;await p.show();
  assert.equal(p.calls.length,2);assert.equal(p.fields.offer.hidden,true);
  assert.equal(p.fields.apply.href,undefined);
  const q=await page(j,{...detail(j),validThrough:new Date(now+58000).toISOString()});
  q.advance(1);await q.tick();
  assert.equal(q.calls.length,2);assert.equal(q.fields.offer.hidden,true);
  assert.equal(q.fields.apply.href,undefined);
});
