import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

// Small DOM stand-ins exercise the real handlers and generated HTML without opening a browser.
const source = file => readFileSync(new URL('../dist/'+file,import.meta.url),'utf8');
function page(search=''){
  const html=source('index.html');
  const fields=new Map();
  const noop=()=>{};
  const element=()=>({value:'',innerHTML:'',textContent:'',hidden:false,parentElement:{style:{setProperty:noop}},
    setAttribute(key,val){this[key]=val},focus:noop,scrollIntoView:noop,querySelector:()=>null});
  for(const [,id] of html.matchAll(/\bid="(\w+)"/g)) fields.set(id,element());
  const get=id=>{if(id.startsWith('title-'))return element();assert.ok(fields.has(id),id+' is present');return fields.get(id)};
  const close=element();
  const dialog=get('details');
  dialog.querySelector=()=>close;
  dialog.showModal=()=>{dialog.open=true};
  dialog.close=()=>{dialog.open=false;dialog.onclose?.()};
  get('basis').value='all';
  get('sort').value='picks';
  let loc={hash:'',pathname:'/',search},cache=new Map();
  const globals={URLSearchParams,document:{getElementById:get,querySelector:noop,querySelectorAll:()=>[],addEventListener:noop},
    window:{addEventListener:noop},location:loc,history:{pushState(a,b,h){loc.hash=h},back(){loc.hash=''},replaceState(){loc.hash=''}},
    localStorage:{getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)}};
  const f=runInNewContext(source('roles.js')+'\n'+source('study.js')+'\n'+source('board.js')+
    '\n;({filtered,render,save,openJob,closePanel,board,reset,switchView,countryList,route,updateBoard})',globals);
  return {...f,get,loc,cache};
}
test('featured interview is searchable, kept out of job totals, and respects geography, pay and saved mode',()=>{
 const p=page(),show=()=>!p.get('featuredStudy').hidden;
 assert.ok(show());assert.equal(p.filtered().length,5);
 p.get('query').value='Terac porting';p.get('query').oninput();assert.ok(show());
 assert.equal(p.get('count').textContent,'1 matching study');assert.equal(p.get('jobs').innerHTML,'');
 p.reset();p.switchView(true);assert.ok(!show());p.switchView(false);
 const country=c=>p.get('countries').onclick({target:{closest:()=>({dataset:{country:c}})}});
 country('Algeria');assert.ok(!show());country('Brazil');assert.ok(show());country('United States');assert.ok(show());
 p.get('basis').value='hour';p.get('basis').onchange();assert.ok(!show());
 p.get('basis').value='task';p.get('basis').onchange();assert.ok(!show());
 p.reset();p.get('query').value='Blender';p.get('query').oninput();assert.ok(!show());
 p.reset();assert.ok(show());
});
test('campaign links set only supported filters and leave the rest of the board usable',()=>{
 const p=page('?country=BR&skill=Blender&utm_source=linkedin&utm_campaign=launch');
 assert.equal(p.get('placeText').textContent,'Brazil');
 assert.equal(p.get('query').value,'Blender');assert.ok(p.filtered().some(j=>j.type==='art'));
 p.reset();assert.equal(p.filtered().length,5);
 const q=page('?country=constructor&skill=%3Cbr%3E');assert.equal(q.filtered().length,5);
 assert.equal(q.get('placeText').textContent,'All countries');
});
test('all five application handoffs and deep links use the corresponding job',()=>{
 const p=page();
 assert.equal(p.filtered().length,5);
 for (const j of p.board.jobs){
   p.openJob(j.id,{});
   assert.equal(p.loc.hash,'#job-'+j.id);
   assert.ok(p.get('actions').innerHTML.includes('href="'+j.apply+'"'));
   const body=p.get('detailBody').innerHTML;
   assert.ok(body.includes(j.listing)&&body.includes('United States')&&body.includes('Brazil'));
   assert.equal(body.includes('Paid per accepted task'),j.basis==='task');
   p.closePanel();
   assert.equal(p.loc.hash,'');
   assert.equal(p.get('details').open,false);
 }
});
test('skill combinations, no results, removal of filters and literal user input',()=>{
 const p=page(),q=p.get('query');
 q.value='unity';q.oninput();assert.equal(p.filtered().length,1);assert.equal(p.filtered()[0].type,'art');
 q.value='BLUEPRINTS C++';q.oninput();assert.equal(p.filtered()[0].type,'game');
 q.value='<b>nothing</b>';q.oninput();
 assert.match(p.get('jobs').innerHTML,/No matching jobs/);
 assert.doesNotMatch(p.get('active').innerHTML,/<b>/);
 p.reset();assert.equal(p.filtered().length,5);
});
test('hourly and task pay, earnings order and posting dates',()=>{
 const p=page(),pay=p.get('basis'),sort=p.get('sort');
 pay.value='hour';pay.onchange();assert.equal(p.filtered().length,3);
 pay.value='task';pay.onchange();assert.equal(p.filtered().length,2);
 assert.equal(p.get('jobs').innerHTML.match(/Per accepted task/g).length,2);
 p.reset();sort.value='highest';sort.onchange();
 assert.equal(p.filtered()[0].type,'code');
 assert.equal(p.filtered().slice(3).every(j=>j.basis==='task'),true);
 sort.value='latest';sort.onchange();assert.equal(p.filtered()[0].type,'gpu');
});
test('country aliases, unknown location, bookmarks and saved-only view',()=>{
 const p=page(),q=p.get('countrySearch');
 q.value='Brasil';q.oninput();assert.match(p.get('countries').innerHTML,/Brazil/);
 q.value='USA';q.oninput();assert.match(p.get('countries').innerHTML,/United States/);
 q.value='Atlantis';q.oninput();assert.match(p.get('countries').innerHTML,/No eligible countries/);
 p.get('countries').onclick({target:{closest:()=>({dataset:{country:'Brazil'}})}});
 assert.equal(p.get('placeText').textContent,'Brazil');
 const id=p.board.jobs[1].id;
 p.save(id);assert.equal(p.cache.get('gigmeadow.saved.v1'),JSON.stringify([id]));
 p.switchView(true);assert.equal(p.filtered().length,1);assert.equal(p.filtered()[0].id,id);
 p.save(id);assert.match(p.get('jobs').innerHTML,/No saved jobs yet/);
 p.get('all').onclick();assert.equal(p.filtered().length,5);
});
const referred={id:'atjd2333d2ed464',partner:true,referral:true,company:'AfterQuery',title:'Swift/IOS Developer Expert',type:'code',
  apply:'https://aitraining.jobs/jobs/swift-ios-developer-expert-d2333d2ed464?src=gigmeadow&ref=test_only',
  payText:'$60–$90/hr',min:60,max:90,basis:'hour',countries:['Brazil'],posted:'2026-02-01',checked:'2026-12-15',
  tags:['Swift'],work:'',needs:[],keywords:'AITraining.jobs referral remote'};
test('shared partner links show the fee near the CTA and leave direct applications intact',()=>{
 const p=page(),direct=p.board.jobs[0];
 p.loc.hash='#job-'+referred.id;
 p.updateBoard([direct,referred],'Live');
 assert.equal(p.get('feeNote').hidden,false);
 assert.match(p.get('actions').innerHTML,/src=gigmeadow&amp;ref=test_only"/);
 assert.match(p.get('actions').innerHTML,/rel="sponsored noopener noreferrer"/);
 assert.match(p.get('detailBody').innerHTML,/\$60–\$90\/hr/);
 assert.match(p.get('detailBody').innerHTML,/in Brazil\./);
 p.updateBoard([direct,{...referred,countries:['United States','Brazil']}],'Live');
 assert.match(p.get('detailBody').innerHTML,/in the United States and Brazil\./);
 p.closePanel();p.openJob(direct.id,{});
 assert.equal(p.get('feeNote').hidden,true);
 assert.doesNotMatch(p.get('actions').innerHTML,/[?&]ref=|&amp;ref=|sponsored/);
 p.closePanel();
 assert.match(source('index.html'),/id="directoryLink"[^>]+href="https:\/\/aitraining.jobs\/"/);
});
test('an untracked partner role renders a direct link and no fee notice',()=>{
 const p=page(),job={...referred,referral:false,apply:referred.apply.split('&ref=')[0]};
 p.updateBoard([job],'Live');
 assert.doesNotMatch(p.get('jobs').innerHTML,/ref-tag|Referral/);
 p.openJob(job.id,{});
 assert.equal(p.get('feeNote').hidden,true);
 assert.doesNotMatch(p.get('actions').innerHTML,/feeNote|sponsored|[?&]ref=|&amp;ref=/);
 assert.ok(p.get('actions').innerHTML.includes(job.apply));
});
test('country and pay filters, paging and saved jobs work with both sources',()=>{
 const p=page(),jobs=Array.from({length:14},(_,n)=>({...referred,id:referred.id+n}));
 p.updateBoard(p.board.jobs.concat(jobs),'Live');
 const list=()=>p.get('jobs').innerHTML.match(/class="job"/g)?.length||0;
 assert.equal(list(),12);assert.equal(p.get('loadMore').hidden,false);
 p.get('loadMore').onclick();assert.equal(list(),19);assert.equal(p.get('loadMore').hidden,true);
 const q=p.get('query');q.value='AITraining';q.oninput();assert.equal(list(),12);
 const location=country=>p.get('countries').onclick({target:{closest:()=>({dataset:{country}})}});
 location('United States');assert.equal(p.filtered().length,0);
 location('Brazil');assert.equal(p.filtered().length,14);
 p.get('basis').value='task';p.get('basis').onchange();assert.equal(p.filtered().length,0);
 p.reset();p.save(jobs[0].id);p.switchView(true);
 assert.equal(p.get('directory').hidden,true);assert.equal(list(),1);
 p.updateBoard([p.board.jobs[0]],'Checked');assert.equal(list(),0);
});
test('field filter groups software specialties and hides unrelated studies and country results',()=>{
  const p=page('?field=code')
  assert.deepEqual(Array.from(p.filtered(),j=>j.type).sort(),['code','gpu','media'])
  assert.equal(p.get('featuredStudy').hidden,true)
  p.reset('discipline')
  assert.equal(p.filtered().length,5)
  assert.equal(p.get('featuredStudy').hidden,false)
  const br=page('?field=education&country=BR')
  const j={...br.board.jobs[0],title:'Music Teacher',type:'education',countries:['Brazil']}
  br.updateBoard([j,{...j,id:'testus',countries:['United States']}],'Ready')
  assert.equal(br.filtered().length,1)
  assert.match(br.get('jobs').innerHTML,/Music Teacher/)
  assert.doesNotMatch(br.get('jobs').innerHTML,/undefined/)
  assert.equal(br.get('featuredStudy').hidden,true)
  br.reset()
  assert.equal(br.filtered().length,2)
})
