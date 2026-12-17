'use strict';
const $ = id => document.getElementById(id);
const icons = {
  health:'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  writing:'<path d="m4 15 12-12 5 5-12 12-6 1zM14 5l5 5M4 15l5 5"/>',
  education:'<path d="m2 9 10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v8"/>',
  finance:'<path d="M3 21h18M5 17v-5h3v5M11 17V9h3v8M17 17V4h3v13M3 9l9-6"/>',
  legal:'<path d="M12 3v17m-5 1h10M4 7l16-2M5 7l-3 8q3 4 6 0zM19 5l-3 8q3 4 6 0z"/>',
  link:'<path d="M9.7 13.9a5 5 0 0 0 7.1.1l3.3-3.3a5 5 0 0 0-7.1-7.1l-1.8 1.8M14.3 10.1a5 5 0 0 0-7.1-.1l-3.3 3.3A5 5 0 0 0 11 20.4l1.8-1.8"/>',
  bookmark:'<path d="M6 4.8A1.8 1.8 0 0 1 7.8 3h8.4A1.8 1.8 0 0 1 18 4.8v16L12 17l-6 3.8z"/>',
  linkedin:'<rect width="22" height="22" x="1" y="1" fill="currentColor" rx="3" stroke="none"/><path stroke="white" stroke-width="2.6" stroke-linecap="square" d="M6.5 10.5V18M11.6 10.5V18m.1-4.5c0-4.8 6.2-5 6.2-.4V18"/><circle fill="#fff" stroke="none" cx="6.5" cy="6.5" r="1.6"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  check:'<path d="M8.7 3 12 1.8 15.3 3l3.4.8 1.5 3.1 1.9 2.9-.4 3.5.1 3.4-2.8 2.1-2.4 2.5-3.4-.2-3.4.8-2.9-2-3.1-1.5-.8-3.3L1.8 12 3 8.7l.8-3.4 3.1-1.5Z" fill="currentColor" opacity=".12" stroke="none"/><circle cx="12" cy="12" r="9.4"/><path d="m8 12 2.5 2.6L16 9"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  pin:'<path d="M20 10c0 5.4-8 12-8 12s-8-6.6-8-12a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.75"/>',
  search:'<circle cx="10.7" cy="10.7" r="7.65"/><path d="m16.4 16.4 4.8 4.8"/>',
  sort:'<path d="M7.2 4v16M3 8.2 7.2 4l4.1 4.2M16.8 20V4m-4.1 11.8 4.1 4.2 4.2-4.2"/>',
  money:'<rect x="2" y="5" width="20" height="14" rx="2.6"/><circle cx="12" cy="12" r="3"/><path d="M5.5 12h.2m12.6 0h.2"/>',
  globe:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.4" ry="9.5"/><path d="M2.7 12h18.6"/>',
  clock:'<circle cx="12" cy="12" r="9.3"/><path d="M12 6.5V12l3.8 2.3"/>',
  game:'<path fill="currentColor" fill-opacity=".12" d="M7 5.8h10c2.3 0 3.2 2 4 5.1l1.4 6.1c.5 2.8-2.3 4-4 2.1l-2.6-3.3H8.2l-2.6 3.3c-1.7 1.9-4.5.7-4-2.1L3 10.9c.8-3.1 1.7-5.1 4-5.1Z"/><path d="M5.1 10.9h4m-2-2v4m8-1.1h.1m2.5-2.3h.1" stroke-width="1.95"/>',
  art:'<path fill="currentColor" fill-opacity=".1" d="m12 1.8 9 5v10.4l-9 5-9-5V6.8Z"/><path d="m3 6.8 9 5 9-5m-9 5v10.4M7.5 4.3l9 5v4"/><path fill="currentColor" opacity=".16" stroke="none" d="m12 11.8 9-5v10.4l-9 5Z"/>',
  gpu:'<rect x="4.5" y="4.5" width="15" height="15" rx="3" fill="currentColor" fill-opacity=".12"/><rect x="8.5" y="8.5" width="7" height="7" rx="1.4"/><path d="M8 2v2m4-2v2m4-2v2M8 20v2m4-2v2m4-2v2M2 8h2m-2 4h2m-2 4h2m16-8h2m-2 4h2m-2 4h2"/>',
  media:'<rect x="2" y="4" width="20" height="16" rx="3" fill="currentColor" fill-opacity=".11"/><path d="M6 4v16M18 4v16M2 9h4m-4 6h4M18 9h4m-4 6h4m-12-6 5 3-5 3Z"/>',
  code:'<path d="m7 6-5 6 5 6m10-12 5 6-5 6M14 3l-4 18" stroke-width="1.9"/>'
};
function icon(name,size=18) {
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>{
  const n=el.dataset.icon;
  el.innerHTML=icon(n,({down:17,search:23,money:21,pin:21,check:17,close:22})[n] || 18);
});
const esc = str => String(str).replace(/[&<>"']/g, a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[a]);
const fmtDate = d => new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'});
const normalize = s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[.,/()&-]/g,' ').trim();
const byID=new Map(board.jobs.map(j=>[j.id,j]));
let updatedLabel='',feedNote='';
let visibleLimit=12,previousFilter='';
const key='gigmeadow.saved.v1';
const saved=new Set();
try{
  const ids=JSON.parse(localStorage.getItem(key)||'[]');
  if(Array.isArray(ids)) ids.filter(id=>typeof id==='string'&&/^[a-z0-9]{1,64}$/.test(id)).forEach(id=>saved.add(id));
}catch{}
let persistent=true, justSaved=false, place='', fromCard=null, selected=null, fromLink=false;
const guidePath={game:'unreal-engine-developer',art:'technical-3d-artist',gpu:'gpu-programmer',media:'media-programmer',code:'ai-output-evaluator'};
const categories={game:'Game development',art:'Art & design',code:'Software & data',education:'Education',writing:'Writing & languages',finance:'Finance',health:'Healthcare',legal:'Legal'};
const discipline=()=>$('discipline').value||'all';
const groupFor=type=>['media','gpu'].includes(type)?'code':type;
if(location.search){
  const initial=new URLSearchParams(location.search);
  if(Object.hasOwn(categories,initial.get('field')))$('discipline').value=initial.get('field');
  const country=initial.get('country');
  if(country==='BR'||country==='US')place=country==='BR'?'Brazil':'United States';
  const skill=initial.get('skill');
  if(skill&&/^[a-z0-9 .+#-]{1,48}$/i.test(skill))$('query').value=skill;
}
const dialog=$('details');
const announce = value=>{$('notice').textContent=value};
const payRange = j=>'$'+j.min+(j.min===j.max?'':'–$'+j.max);
const tile = type=>'<div class="icon-tile '+(type==='legal'?'law':type)+'">'+icon(type,32)+'</div>';
const tags = j=>'<div class="tags">'+j.tags.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div>';
function saveBtn(j) {
  const yes=saved.has(j.id);
  const label=(yes?'Remove from saved jobs':'Save job');
  return '<button type="button" class="bookmark" title="'+label+'" data-save="'+j.id+'" aria-label="'+label+' · '+esc(j.title)+'" aria-pressed="'+yes+'">'+icon('bookmark',22)+'</button>';
}
function money(j) {
  if(j.partner)return '<div class="pay partner-rate"><strong>'+esc(j.payText)+'</strong><span>Hourly</span></div>';
  return j.basis==='task'
    ? '<div class="pay task"><strong>Per accepted task</strong><span>Est. '+payRange(j)+'/hr</span></div>'
    : '<div class="pay"><strong>'+payRange(j)+'<small> /hr</small></strong><span>Hourly</span></div>';
}
function row(j){
  const source=j.partner?esc(j.company)+(j.referral?' <small class="ref-tag">Referral</small>':''):'via OpenTrain';
  const region=j.partner?(j.countries.length===2?'US & Brazil':j.countries[0]):board.countries.length+' countries';
  const info=j.partner?'via AITraining.jobs':icon('clock',16)+(j.type==='media'?'15+ hrs/week':j.type==='code'&&!j.auto?'Ad hoc':'Part-time');
  return '<article class="job" aria-labelledby="title-'+j.id+'">'+tile(j.type)+
    '<div class="about"><button class="role-title" data-open="'+j.id+'" id="title-'+j.id+'">'+esc(j.title)+'</button>'+
    '<div class="meta"><span>'+source+'</span><span>'+icon('globe',16)+esc(place||region)+'</span>'+
    '<span>'+info+'</span></div>'+
    tags(j)+'</div>'+money(j)+saveBtn(j)+'</article>';
}
function filtered(){
  const q=normalize($('query').value).split(/\s+/).filter(Boolean);
  const pay=$('basis').value;
  let jobs=board.jobs.filter(j=>{
    const group=groupFor(j.type);
    if(discipline()!=='all'&&discipline()!==group)return false;
    const corpus=normalize([j.title,categories[group],j.tags.join(' '),j.work,j.needs.join(' '),j.keywords,j.partner?'':'remote contract opentrain english',j.hours].join(' '));
    return (!justSaved||saved.has(j.id)) && (pay==='all'||j.basis===pay) && (!place||(j.countries||board.countries).includes(place)) && q.every(word=>corpus.includes(word));
  });
  if($('sort').value==='latest') jobs.sort((a,b)=>b.posted.localeCompare(a.posted));
  if($('sort').value==='highest') jobs.sort((a,b)=>a.basis!==b.basis?(a.basis==='hour'?-1:1):a.basis==='task'?0:b.max-a.max||b.min-a.min);
  return jobs;
}
function chip(id,label){
  return '<button data-reset="'+id+'" aria-label="Remove '+esc(label)+' filter">'+esc(label)+icon('close',15)+'</button>';
}
function render(){
  const jobs=filtered(),count=jobs.length;
  const studyShown=typeof portingStudy!=='undefined' && portingStudy.active && !justSaved &&
    ['all','game'].includes(discipline()) &&
    $('basis').value==='all' && (!place||portingStudy.countries.has(place)) &&
    normalize($('query').value).split(/\s+/).every(word=>portingStudy.keywords.includes(word));
  $('featuredStudy').hidden=!studyShown;
  const settings=JSON.stringify([place,discipline(),$('basis').value,$('query').value,$('sort').value,justSaved]);
  if(settings!==previousFilter){visibleLimit=12;previousFilter=settings}
  $('loadMore').hidden=count<=visibleLimit;
  $('loadMore').textContent='Show '+Math.min(12,Math.max(0,count-visibleLimit))+' more jobs';
  $('directory').hidden=justSaved;
  const availableSaved=board.jobs.filter(j=>saved.has(j.id)).length;
  $('counter').hidden=!availableSaved;
  $('counter').textContent=availableSaved;
  $('all').setAttribute('aria-pressed',!justSaved);
  $('saved').setAttribute('aria-pressed',justSaved);
  $('count').textContent=count+(justSaved?' saved job':feedNote?' listing':' open job')+(count===1?'':'s');
  if(studyShown&&!count)$('count').textContent='1 matching study';
  $('sort').parentElement.hidden=studyShown&&!count;
  $('last').parentElement.hidden=studyShown&&!count;
  $('last').textContent=updatedLabel||(board.jobs.length?'Checked '+fmtDate(board.jobs.map(j=>j.checked).sort()[0]):'Checking listings');
  $('placeText').textContent=place||'All countries';
  $('where').setAttribute('aria-label','Filter by country, '+$('placeText').textContent);
  const sort=$('sort').value;
  $('sort').parentElement.style.setProperty('--sort-width',({picks:'7.6rem',latest:'9.1rem',highest:'12.3rem'})[sort]);
  let chips='';
  if($('query').value.trim()) chips+=chip('q',$('query').value.trim());
  if(place) chips+=chip('country',place);
  if(discipline()!=='all') chips+=chip('discipline',categories[discipline()]);
  if($('basis').value!=='all') chips+=chip('pay',$('basis').value==='hour'?'Hourly':'Per accepted task');
  $('active').hidden=!chips;
  $('active').innerHTML=chips+(chips?'<button class="clear" data-reset="all">Clear all</button>':'');
  const notes=[];
  if(feedNote)notes.push(feedNote);
  if(sort==='highest'&&jobs.some(j=>j.basis==='task')) notes.push('Only hourly contracts are ranked by maximum pay. Task estimates stay unranked.');
  if(place&&count) notes.push('These listings include '+place+'. Confirm local requirements and payment options with the hiring platform.');
  if(justSaved&&saved.size)notes.push(persistent?'Saved in this browser on this device.':'Storage is unavailable. These saves will last until you reload.');
  $('orderNote').hidden=!notes.length;
  $('orderNote').textContent=notes.join(' ');
  const vacant=justSaved&&!availableSaved;
  const empty='<div class="empty">'+icon(vacant?'bookmark':'search',36)+'<h3>'+(vacant?'No saved jobs yet':'No matching jobs')+'</h3><p>'+
    (vacant?(saved.size?'Your saved jobs are no longer in the current results.':'Use the bookmark on a job to keep it here on this device.'):'Try another skill or remove a filter to see more roles.')+
    '</p><button class="solid" id="restart">'+(vacant?'Browse jobs':'Clear filters')+'</button></div>';
  if(studyShown&&!count){
    $('jobs').innerHTML='';
  }else if(!board.jobs.length){
    $('jobs').innerHTML='<div class="empty">'+icon('search',36)+'<h3>No verified matches right now</h3><p>Try again later or check the source directly.</p><a class="solid" href="https://www.opentrain.ai/jobs/" target="_blank" rel="noopener noreferrer">Browse OpenTrain</a></div>';
  }else $('jobs').innerHTML=jobs.slice(0,visibleLimit).map(row).join('')||empty;
}
$('loadMore').onclick=()=>{
  const first=filtered()[visibleLimit];
  visibleLimit+=12;render();
  if(first)$('title-'+first.id)?.focus({preventScroll:true});
};
function save(id){
  const j=byID.get(id);
  const removing=saved.has(id);
  if(removing) saved.delete(id); else saved.add(id);
  try{localStorage.setItem(key,JSON.stringify([...saved]));persistent=true}catch{persistent=false}
  const action=removing?'Removed from saved jobs':'Saved '+(persistent?'in this browser':'for this session');
  render();
  if(dialog.open){
    $('actions').querySelector('.bookmark').outerHTML=saveBtn(j);
    $('actions').querySelector('.bookmark').focus({preventScroll:true});
  }else{
    const b=$('jobs').querySelector('[data-save="'+id+'"]') || $('jobs').querySelector('button');
    b?.focus({preventScroll:true});
  }
  announce(action+' · '+j.title);
}
function reset(field='all'){
  if(field==='all'||field==='discipline') $('discipline').value='all';
  if(field==='all'||field==='q') $('query').value='';
  if(field==='all'||field==='country') place='';
  if(field==='all'||field==='pay') $('basis').value='all';
  render();
}
function switchView(onlySaved){
  justSaved=onlySaved;
  reset();
}
function search(){
  render();
  $('results').focus({preventScroll:true});
  $('results').scrollIntoView({block:'start',behavior:'instant'});
}
$('all').onclick=()=>switchView(false);
document.querySelector('.brand')?.addEventListener('click',e=>{
  e.preventDefault();
  $('sort').value='picks';
  switchView(false);
  window.scrollTo(0,0);
});
$('saved').onclick=()=>switchView(true);
$('query').oninput=render;
$('sort').onchange=render;
$('basis').onchange=render;
$('discipline').onchange=render;
$('filters').onsubmit=e=>{e.preventDefault();hidePlaces();search()};
$('active').onclick=e=>{const b=e.target.closest('[data-reset]');if(b){reset(b.dataset.reset);$('query').focus({preventScroll:true})}};
$('jobs').onclick=e=>{
  const btn=e.target.closest('button');if(!btn)return;
  if(btn.dataset.save)save(btn.dataset.save);
  if(btn.dataset.open)openJob(btn.dataset.open,btn);
  if(btn.id==='restart'){switchView(justSaved&&board.jobs.some(j=>saved.has(j.id)));$('query').focus({preventScroll:true})}
};
const placeAliases={'United States':'usa us u s america estados unidos','United Kingdom':'uk britain england','United Arab Emirates':'uae','Brazil':'br brasil','Canada':'ca','Portugal':'pt'};
function countryList(){
  const q=normalize($('countrySearch').value);
  const list=board.countries.filter(c=>normalize(c).includes(q)||placeAliases[c]?.split(' ').includes(q));
  if(!q)list.unshift('');
  $('countries').innerHTML=list.map(c=>'<button type="button" data-country="'+esc(c)+'" aria-pressed="'+(place===c)+'">'+esc(c||'All countries')+'</button>').join('')||'<p>No eligible countries match. Only the '+board.countries.length+' locations in this batch appear here.</p>';
  $('countries').scrollTop=0;
}
function hidePlaces(focus=false){
  $('placeMenu').hidden=true;
  $('where').setAttribute('aria-expanded','false');
  if(focus)$('where').focus({preventScroll:true});
}
$('where').onclick=()=>{
  if(!$('placeMenu').hidden)return hidePlaces(true);
  $('countrySearch').value='';countryList();
  $('placeMenu').hidden=false;$('where').setAttribute('aria-expanded','true');
  $('countrySearch').focus({preventScroll:true});
};
$('countrySearch').oninput=countryList;
$('countries').onclick=e=>{
  const b=e.target.closest('[data-country]');if(!b)return;
  place=b.dataset.country;hidePlaces(true);render();
};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.country'))hidePlaces()});
document.addEventListener('focusin',e=>{if(!e.target.closest('.country'))hidePlaces()});
$('placeMenu').onkeydown=e=>{
  const opts=[...$('countries').querySelectorAll('button')],i=opts.indexOf(e.target);
  if(e.key==='Escape'){e.preventDefault();hidePlaces(true)}
  if(e.key==='Enter'&&e.target===$('countrySearch')){e.preventDefault();opts[0]?.click()}
  if(e.key==='ArrowDown'){e.preventDefault();opts[Math.min(i+1,opts.length-1)]?.focus()}
  if(e.key==='ArrowUp'){e.preventDefault();(i<=0?$('countrySearch'):opts[i-1]).focus()}
};

function openPanel(content,actions=''){
  $('feeNote').hidden=true;
  $('copyResult').hidden=true;
  $('detailBody').innerHTML=content;
  $('actions').innerHTML=actions;
  if(!dialog.open)dialog.showModal();
  $('detailBody').scrollTop=0;
}
function openJob(id,btn=null){
  const j=byID.get(id);if(!j)return;
  fromCard=btn;selected=id;fromLink=!btn;
  if(btn){
    try{history.pushState({role:id},'', '#job-'+id)}catch{fromLink=true}
  }
  displayJob(j);
}
function displayJob(j){
  if(j.partner)return displayPartner(j);
  const rate=j.basis==='task'
    ? '<b>Paid per accepted task</b>'+payRange(j)+'/hr is OpenTrain’s estimate in USD. Earnings depend on how many tasks you complete and how many are accepted.'
    : '<b>'+payRange(j)+' USD per hour</b>'+(j.auto?'Confirm the project schedule and pay terms with OpenTrain.':j.type==='code'?'Work is assigned as needed, with no guaranteed hours.':'Part-time contract with flexible hours.');
  openPanel(tile(j.type)+'<h2 id="roleTitle">'+esc(j.title)+'</h2>'+
    '<p class="fine">Remote · '+esc(j.hours)+' · via OpenTrain</p>'+tags(j)+
    '<p class="payline">'+rate+'</p>'+
    '<h3>'+(j.auto?'From the OpenTrain listing':'What you’ll do')+'</h3><p>'+esc(j.work)+'</p>'+
    (j.needs.length?'<h3>What you’ll need</h3><ul>'+j.needs.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>':'')+
    '<details><summary>'+(place?esc(place)+' is eligible':'Eligible countries')+' ('+board.countries.length+')</summary><p>'+esc(board.countries.join(', '))+'.</p></details>'+
    '<h3>Before you apply</h3><p>'+esc(j.tip)+'</p>'+
    (!j.auto&&guidePath[j.type]?'<p class="source"><a href="/'+guidePath[j.type]+'">Read the portfolio guide for this role →</a></p>':'')+
    '<p class="source"><a href="'+esc(j.listing)+'" target="_blank" rel="noopener noreferrer">Original listing on OpenTrain</a><br>Posted '+fmtDate(j.posted)+' · Checked '+fmtDate(j.checked)+'</p>'+
    '<p class="fine">You’ll need a free OpenTrain account to apply. GigMeadow receives no referral fee for this listing.</p>',
    saveBtn(j)+'<button class="copy-link" data-share="'+j.id+'" title="Copy job link" aria-label="Copy job link">'+icon('link',21)+'</button>'+
    '<a class="solid" href="'+esc(j.apply)+'" target="_blank" rel="noopener noreferrer">'+(j.auto?'View on OpenTrain':'Apply on OpenTrain')+'<span class="sr"> (opens in a new tab)</span></a>');
}
function displayPartner(j){
  const areas=j.countries.map(c=>c==='United States'?'the United States':c).join(' and ');
  openPanel(tile(j.type)+'<h2 id="roleTitle">'+esc(j.title)+'</h2>'+
    '<p class="fine">'+esc(j.company)+' · Remote · via AITraining.jobs</p>'+tags(j)+
    '<p class="payline"><b>'+esc(j.payText)+'</b>Advertised pay. Confirm your rate and available hours with '+esc(j.company)+'.</p>'+
    '<h3>Where you can apply</h3><p>AITraining.jobs lists this role for applicants in '+esc(areas)+'. We check US and Brazil listings. Other locations may also qualify.</p>'+
    '<h3>How to apply</h3><p>Open the listing on AITraining.jobs to review the requirements and current availability. Use their Apply button to continue with '+esc(j.company)+'. You may need a free account.</p>'+
    '<p class="source">Listed '+fmtDate(j.posted)+' · Checked '+fmtDate(j.checked)+' via AITraining.jobs</p>',
    saveBtn(j)+'<button class="copy-link" data-share="'+j.id+'" title="Copy job link" aria-label="Copy job link">'+icon('link',21)+'</button>'+
    '<a class="solid" href="'+esc(j.apply)+'" '+(j.referral?'aria-describedby="feeNote" ':'')+'target="_blank" rel="'+(j.referral?'sponsored ':'')+'noopener noreferrer">View on AITraining.jobs<span class="sr"> (opens in a new tab)</span></a>');
  $('feeNote').hidden=!j.referral;
}
function showGuide(){
  selected=null;fromCard=document.activeElement;
  openPanel('<img width="46" height="46" src="sprout.svg" style="border-radius:12px" alt=""><h2 id="roleTitle">How GigMeadow works</h2>'+
    '<p>We look for remote AI projects and paid studies across eight fields.</p>'+
    '<h3>Featured interviews</h3><p>We review Terac studies manually and display them separately from job counts. Confirm availability with Terac. You may need to pass screening, and payment is subject to approval. This edition links directly to the study.</p>'+
    '<h3>Check whether you qualify</h3><p>Choose a field, search by title or skill and select your country. We check 52 countries for OpenTrain and the US and Brazil for AITraining.jobs. Review the original listing for any additional requirements.</p>'+
    '<h3>How we check listings</h3><p>Your browser checks both sources when you visit and every 30 minutes while this tab is visible. We hide closed roles. If a check fails, you may see dated OpenTrain listings for up to seven days. Your searches and bookmarks stay in this browser.</p>'+
    '<h3>Compare pay on the same basis</h3><p>Hourly contracts pay for time worked. On task-based contracts, the client pays for accepted work. The hourly equivalent is only an estimate. All amounts are in US dollars.</p>'+
    '<h3>Save jobs on this device</h3><p>Select the bookmark on a job to save it in this browser. Clearing site data removes your list.</p>'+
    '<h3>How referrals work</h3><p>GigMeadow may earn a fee when you follow a referral link, apply through AITraining.jobs with a free account and start eligible paid work. We label these roles “Referral”. OpenTrain listings earn us no commission. Applications stay with the provider.</p>'+
    '<p class="source"><a href="https://www.linkedin.com/company/gigmeadow/" target="_blank" rel="noopener noreferrer">Follow GigMeadow on LinkedIn</a></p>');
}
function closePanel(){
  if(selected&&location.hash==='#job-'+selected){
    try{
      if(fromLink)history.replaceState(null,'',location.pathname+location.search);
      else history.back();
    }catch{ /* The reader may be displaying a local file with history disabled. */ }
  }
  if(dialog.open)dialog.close();
}
function route(){
  const id=location.hash.match(/^#job-([a-z0-9]+)$/)?.[1];
  if(id&&byID.has(id))openJob(id);
  else if(dialog.open)dialog.close();
}
let copyTimer;
async function shareListing(id){
  if(!byID.has(id))return;
  const url='https://gigmeadow.com/#job-'+id;
  const status=$('copyResult');
  clearTimeout(copyTimer);
  let copied=false;
  try{await navigator.clipboard.writeText(url);copied=true}catch{}
  if(!dialog.open||selected!==id)return;
  status.textContent=copied?'Job link copied':url;
  status.hidden=false;
  if(copied)copyTimer=setTimeout(()=>{status.hidden=true},2200);
}
$('actions').onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.save)save(b.dataset.save);
  if(b.dataset.share)shareListing(b.dataset.share);
};
$('help').onclick=showGuide;
dialog.querySelector('.close').onclick=closePanel;
dialog.oncancel=e=>{e.preventDefault();closePanel()};
dialog.onclick=e=>{if(e.target===dialog)closePanel()};
dialog.onclose=()=>{
  const trigger=fromCard?.isConnected?fromCard:selected?document.querySelector('[data-open="'+selected+'"]')||$('saved'):null;
  trigger?.focus({preventScroll:true});selected=null;
};
window.addEventListener('popstate',route);
function updateBoard(jobs,label,note=''){
  const focused=document.activeElement?.dataset;
  const active=focused?.open||focused?.save;
  byID.clear();
  jobs.forEach(j=>byID.set(j.id,j));
  board.jobs=jobs;
  updatedLabel=label;
  feedNote=note;
  render();
  if(dialog.open&&selected){
    const j=byID.get(selected);
    if(!j) unavailable();
    else {
      const pos=$('detailBody').scrollTop;
      displayJob(j);
      $('detailBody').scrollTop=pos;
    }
  }else if(!dialog.open&&location.hash.startsWith('#job-')){
    route();
    if(!dialog.open&&/^#job-[a-z0-9]+$/.test(location.hash))unavailable();
  }else if(active&&byID.has(active)){
    $('jobs').querySelector('[data-'+(focused.open?'open':'save')+'="'+active+'"]')?.focus({preventScroll:true});
  }
}
function unavailable(){
  selected=location.hash.slice(5);
  fromLink=true;
  openPanel('<h2 id="roleTitle">This role is unavailable</h2><p>We couldn’t confirm this listing. Close this window to browse the current openings.</p>');
}
if(typeof startListings==='function') startListings();
else {render();route()}
