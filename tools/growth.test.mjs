import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {DatabaseSync} from 'node:sqlite';
import counter from '../counter/worker.mjs';
const src=name=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');
const origin='https://gigmeadow.com';
const endpoint='/api/counts';
function screen(href,referrer='',navigator={}){
  const events=[],listeners={};
  const links=[{href:origin+'/?country=BR&skill=Blender'},{href:'https://www.opentrain.ai/jobs/abc/'},{href:'https://aitraining.jobs/'}];
  const document={referrer,querySelectorAll:()=>links,addEventListener:(k,v)=>listeners[k]=v};
  runInNewContext(src('measure.js'),{URL,URLSearchParams,location:new URL(href),navigator,document,
    fetch:async(url,opts)=>{events.push({url,...opts});return {ok:true}}});
  function click(href,id='',button=0,isTrusted=true){
    const type=button?'auxclick':'click';
    listeners[type]?.({button,isTrusted,type,target:{closest:()=>({href,id})}});
  }
  return {click,links,events};
}
test('counter uses only known labels, skips third-party hosts, and honors privacy preferences',()=>{
  const url=origin+'/?utm_source=linkedin&utm_campaign=launch&utm_content=welcome&email=private';
  const {events,links}=screen(url);
  assert.equal(events[0].body,'view|linkedin|welcome|board');
  assert.equal(events[0].url,endpoint);
  assert.equal(events[0].credentials,'omit');
  assert.equal(events[0].referrerPolicy,'no-referrer');
  assert.equal(events[0].keepalive,true);
  assert.ok(links[0].href.includes('country=BR&skill=Blender&utm_source=linkedin'));
  assert.ok(!links[0].href.includes('private'));assert.equal(links[2].href,'https://aitraining.jobs/');
  for(const privacy of [{doNotTrack:'1'},{globalPrivacyControl:true}])assert.equal(screen(url,'',privacy).events.length,0);
  assert.equal(screen('https://unexpected.com/').events.length,0);
  assert.equal(screen(origin+'/brasil?utm_source=personal&utm_content=private','https://www.google.com.br/search?q=private').events[0].body,'view|search|none|brazil');
});
test('normal clicks count once, including middle clicks, without tracking footer credits or generated clicks',()=>{
  const {events,click}=screen(origin+'/unreal-engine-developer','https://linkedin.com/feed/');
  click('https://www.opentrain.ai/app/api/out/abc?ch=www_seo');
  click('https://aitraining.jobs/jobs/sample?src=gigmeadow','',1);
  click('https://aitraining.jobs/','directoryLink');
  click('https://aitraining.jobs/apps');
  click('https://www.opentrain.ai/jobs/');
  click('https://aitraining.jobs/','directoryLink',0,false);
  assert.deepEqual(events.map(e=>e.body),['view','opentrain','aitraining','directory'].map(e=>e+'|linkedin|none|unreal'));
});
test('each localized LinkedIn link keeps its post identity across the language switch and counts only the direct study link',()=>{
  for(const [slug,other,post] of [['game-porting','portabilidade','porting'],['portabilidade','game-porting','portingbr']]){
    const html=src(slug+'.html');
    const outbound='https://terac.com/opportunities/IoWCkyr6WfGbRHhg';
    const external=Array.from(html.matchAll(/<a [^>]*href="(https:[^"]+)"[^>]*>/g));
    assert.deepEqual(external.map(m=>m[1]),[outbound]);
    assert.match(external[0][0],/rel="noopener noreferrer"/);
    assert.match(external[0][0],/aria-describedby="commission"/);
    assert.ok(html.includes('href="/'+other+'"'));
    assert.ok(html.indexOf('id="commission"')>0 && html.indexOf('id="commission"') < html.indexOf(outbound));
    assert.match(html,/\$ ?300/);assert.doesNotMatch(html,/\$ ?60/);
    assert.ok(html.includes('data-study-ended hidden'));
    const {click,events,links}=screen(origin+'/'+slug+'?utm_source=linkedin&utm_medium=organic&utm_campaign=launch&utm_content='+post);
    assert.ok(links[0].href.includes('utm_content='+post));
    click('https://terac.com/refer/different');click(outbound);
    assert.deepEqual(events.map(e=>e.body),['view','terac'].map(e=>[e,'linkedin',post,post].join('|')));
  }
});
test('pausing the study disables both offers and reveals the alternative',()=>{
  let removed=false;
  const live=[{tagName:'A',removeAttribute(name){removed=name==='href'}},{tagName:'P'}],fallback={hidden:true};
  runInNewContext(src('study.js').replace('active:true','active:false'),{document:{querySelectorAll:s=>s==='[data-study-live]'?live:[fallback]}});
  assert.ok(removed&&live.every(el=>el.hidden));assert.equal(fallback.hidden,false);
});
test('daily totals use atomic increments in SQLite with no public read endpoint',async()=>{
  const db=new DatabaseSync(':memory:');
  const env={DB:{prepare(sql){return {bind:(...args)=>({run:()=>db.prepare(sql).run(...args)}),run:()=>db.prepare(sql).run()}}}};
  const send=async(body,from=origin,path=endpoint)=>counter.fetch(new Request(new URL(path,origin),{method:'POST',headers:{Origin:from,'Content-Type':'text/plain','Content-Length':String(body.length)},body}),env);
  const first=await send('view|linkedin|welcome|board');
  assert.equal(first.status,204);assert.equal(first.headers.get('Access-Control-Allow-Origin'),origin);
  assert.equal((await send('view|linkedin|welcome|board','https://www.gigmeadow.com')).status,204);
  assert.equal((await send('aitraining|linkedin|welcome|board')).status,204);
  assert.equal((await send('view|linkedin|welcome|board','https://elsewhere.example')).status,404);
  assert.equal((await send('view|linkedin|welcome|board|another')).status,404);
  assert.equal((await send('view|private|welcome|board')).status,404);
  assert.equal((await send('a'.repeat(81))).status,404);
  assert.equal((await counter.fetch(new Request(new URL(endpoint,origin)),env)).status,404);
  assert.deepEqual(db.prepare('SELECT event,n FROM hits ORDER BY event').all().map(r=>[r.event,r.n]),[['aitraining',1],['view',2]]);
  const report=readFileSync(new URL('../counter/report.sql',import.meta.url),'utf8');
  db.exec(report);
  db.exec(report);
  db.exec(`INSERT INTO hits VALUES
    (date('now','-6 days'),'directory','linkedin','welcome','board',2),
    (date('now','-7 days'),'view','linkedin','welcome','board',50),
    (date('now'),'opentrain','linkedin','welcome','unreal',3),
    (date('now'),'view','qa','welcome','board',40)`);
  const weekly=db.prepare('SELECT * FROM last_seven_days').all().map(row=>({...row}));
  assert.deepEqual(weekly,[{channel:'linkedin',post:'welcome',views:2,referral_jobs:1,direct_jobs:3,directory:2}]);
  assert.equal((await send('terac|linkedin|porting|board')).status,404);
  assert.equal((await send('terac|linkedin|porting|porting')).status,204);
  assert.equal((await send('terac|linkedin|portingbr|portingbr')).status,204);
  assert.equal((await send('view|qa|porting|porting')).status,204);
  const query=readFileSync(new URL('../counter/study.sql',import.meta.url),'utf8');
  const summary=db.prepare(query).all();
  assert.deepEqual(summary.map(r=>[r.post,r.views,r.terac_clicks]),[['porting',0,1],['portingbr',0,1]]);
  db.close();
});
test('canonical URLs resolve to deployed files and every public page has crawlable links',()=>{
  const listed=Array.from(src('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g),m=>m[1]);
  assert.equal(new Set(listed).size,11);
  const exists=url=>existsSync(new URL('../dist/'+(url==='/'?'index.html':url.slice(1)+(url.includes('.')?'':'.html')),import.meta.url));
  for(const item of listed){
    const url=new URL(item);assert.equal(url.origin,origin);assert.ok(exists(url.pathname),item);
    const html=src(url.pathname==='/'?'index.html':url.pathname.slice(1)+'.html');
    assert.ok(html.includes('rel="canonical" href="'+item+'"'));
    assert.ok(!html.includes('\ufffd'));
    if(['/privacy','/match','/alerts'].includes(url.pathname))assert.ok(!html.includes('measure.js'),item);
    else assert.ok(html.includes('/measure.js?v='+(['/','/brasil','/game-porting','/portabilidade'].includes(url.pathname)?2:1)),item);
    for(const [,link] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
      const u=new URL(link.replaceAll('&amp;','&'),item);
      if(u.origin===origin)assert.ok(exists(u.pathname),u.href);
    }
    if(url.pathname!=='/')assert.ok(src('index.html').includes('href="'+url.pathname+'"'));
  }
  assert.ok(src('robots.txt').includes('Sitemap: '+origin+'/sitemap.xml'));
  assert.doesNotMatch(src('index.html'),/google-site-verification/);
});
