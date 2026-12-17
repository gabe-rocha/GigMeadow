'use strict';
// This pilot only accepts remote contracts sharing the reviewed set of locations.
const regionsGM='AE AR AT BD BE BH BR CA CH CL CO DE DK DZ EG ES FR GB GH GR ID IN IT JO JP KE KG KW KZ LB LK MA MX MY NG NL OM PE PH PK PS PT QA SA SG TH TN TW US UZ VN ZA';
const apiGM='https://www.opentrain.ai/app/api/public/v1/jobs';
const dayGM=86400000;
const usableId=id=>typeof id==='string'&&/^[a-z0-9]{1,64}$/.test(id);
const titleKey=t=>t.toLowerCase().replace(/[^a-z0-9+#]/g,'');
const taskUnit=/\b(?:per[- ](?:accepted )?task|each (?:accepted )?task|paid by (?:the )?task|task[- ]based pay|hourly equivalent|hour equivalent)\b/i;
const hourlyText=/\$(\d+(?:\.\d+)?)\s*(?:(?:to|[-–—])\s*\$?(\d+(?:\.\d+)?)\s*)?(?:per\s*hour|\/(?:hr|hour))\b/i;
function listingOK(r,now){
  if(!r||!usableId(r.id)||typeof r.url!=='string'||!/^https:\/\/www\.opentrain\.ai\/jobs\/[a-z0-9-]+--[a-z0-9]+\/$/.test(r.url)
    ||!r.url.endsWith('--'+r.id+'/')||typeof r.title!=='string'||!r.title.trim()||r.title.length>140||/[<>\x00-\x1f]/.test(r.title))return false;
  if(String(r.status).toUpperCase()!=='OPEN'||r.workplace!=='remote'
    ||!Array.isArray(r.countries)||[...r.countries].sort().join(' ')!==regionsGM
    ||!Array.isArray(r.languages)||!r.languages.includes('en')
    ||!Array.isArray(r.employmentTypes)||!['CONTRACTOR','PART_TIME'].every(k=>r.employmentTypes.includes(k)))return false;
  if(typeof r.datePosted!=='string'||!(Date.parse(r.datePosted)<=now)
    ||!(r.validThrough===null||Date.parse(r.validThrough)>now))return false;
  const p=r.pay;
  return p?.paymentType==='PAY_PER_HOUR'&&p.currency==='USD'&&p.hourlyIsUpTo===false
    && Number.isFinite(p.hourlyMin)&&p.hourlyMin>0&&Number.isFinite(p.hourlyMax)&&p.hourlyMax>=p.hourlyMin;
}
function detailsOK(r,now){
  return listingOK(r,now)&&['external','opentrain'].includes(r.applyMode)
    &&typeof r.descriptionText==='string'&&r.descriptionText.trim().length>0
    &&typeof r.summary==='string'&&r.summary.length>0;
}
function reviewedMatch(job,r,now){
  if(!detailsOK(r,now)||job.id!==r.id||job.title!==r.title||job.listing!==r.url
    ||job.min!==r.pay.hourlyMin||job.max!==r.pay.hourlyMax||job.posted!==r.datePosted.slice(0,10))return false;
  const wording=r.summary+' '+r.descriptionText;
  return job.basis==='task'?/\b(?:per (?:accepted )?task|each accepted task)\b/i.test(wording):!taskUnit.test(wording);
}
function candidate(r,now){
  if(!listingOK(r,now)||typeof r.summary!=='string'||r.summary.length>500
    ||!/\b(?:software|back[- ]?end|front[- ]?end|full[- ]?stack|game developer|game engine|python|typescript|javascript|3d artist|unreal engine|unity developer)\b/i.test(r.title)
    ||!/\b(?:AI|LLMs?|model training|machine learning)\b/i.test(r.title+' '+r.summary)
    ||taskUnit.test(r.summary))return false;
  const match=r.summary.match(hourlyText);
  return !!match&&Number(match[1])===r.pay.hourlyMin&&Number(match[2]||match[1])===r.pay.hourlyMax;
}
function importRole(r,now){
  if(!detailsOK(r,now)||!candidate(r,now)||taskUnit.test(r.descriptionText)
    ||/\b(?:per (?:project|label|submission|item|deliverable)|fixed[- ]price|piece rate)\b/i.test(r.descriptionText+' '+r.summary))return null;
  const tags=Array.isArray(r.skills)?r.skills.filter(s=>typeof s==='string'&&s.trim()&&s.length<=24&&!/[<>]/.test(s)).slice(0,3)
    .map(s=>s.trim().replace(/\bdevelopement\b/gi,'Development').replace(/\btypescript\b/gi,'TypeScript')):[];
  return {id:r.id,title:r.title,apply:r.url,listing:r.url,auto:true,
    type:/3d artist/i.test(r.title)?'art':/game|unity|unreal/i.test(r.title)?'game':'code',
    basis:'hour',min:r.pay.hourlyMin,max:r.pay.hourlyMax,work:r.summary,
    hours:'Part-time contract',needs:[],tags:tags.length?tags:['Contract','English'],
    keywords:tags.join(' '),posted:r.datePosted.slice(0,10),checked:new Date(now).toISOString().slice(0,10),
    tip:'Review the experience requirements, location rules and available hours on the original listing before applying.'};
}
// undefined indicates a transport failure. null means the listing is no longer available.
async function readPublic(path,request=fetch){
  const control=new AbortController();
  const timer=setTimeout(()=>control.abort(),5500);
  try{
    const res=await request(apiGM+path,{mode:'cors',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:control.signal});
    if(res.status===404||res.status===410)return null;
    if(!res.ok)return undefined;
    return await res.json();
  }catch{return undefined}
  finally{clearTimeout(timer)}
}
async function refreshPicks(picks,blocked,read,now){
  let offline=false;
  const rows=await Promise.all(picks.map(async j=>{
    const r=await read('/'+j.id+'?view=agent');
    if(r===undefined){
      offline=true;
      const age=now-Date.parse(j.checked+'T00:00:00Z');
      return !blocked.has(j.id)&&age>=0&&age<7*dayGM?{...j,dated:true}:null;
    }
    if(!reviewedMatch(j,r,now)){
      blocked.add(j.id);
      return null;
    }
    blocked.delete(j.id);
    return {...j,checked:new Date(now).toISOString().slice(0,10)};
  }));
  return {jobs:rows.filter(Boolean),offline};
}
async function discover(picks,read,now,sharedId=''){
  // Every included job must list both the US and Brazil, so one US query covers the pilot.
  const ids=new Set(picks.map(j=>j.id)),titles=new Set(picks.map(j=>titleKey(j.title)));
  // A shared link can outlive the newest 25 results. Check it under the same rules.
  const [feed,linked]=await Promise.all([
    read('?category=coding-software&country=US&order=newest&view=compact&limit=25'),
    usableId(sharedId)&&!ids.has(sharedId)?read('/'+sharedId+'?view=agent'):null
  ]);
  const target=linked&&linked.id===sharedId?importRole(linked,now):null;
  const pinned=[];
  if(target&&!titles.has(titleKey(target.title))){
    ids.add(target.id);titles.add(titleKey(target.title));pinned.push(target);
  }
  if(!Array.isArray(feed?.jobs))return pinned;
  const next=[];
  for(const r of feed.jobs.slice(0,25)){
    if(!candidate(r,now)||ids.has(r.id)||titles.has(titleKey(r.title)))continue;
    ids.add(r.id);titles.add(titleKey(r.title));next.push(r);
    if(next.length===5)break;
  }
  const verified=await Promise.all(next.map(async initial=>{
    const full=await read('/'+initial.id+'?view=agent');
    if(!full||initial.id!==full.id||initial.url!==full.url||initial.title!==full.title)return null;
    return importRole(full,now);
  }));
  return pinned.concat(verified.filter(Boolean));
}
function startListings(){
  const picks=board.jobs.slice();
  const blocked=new Set(),storeKey='gigmeadow.unavailable.v1';
  try{
    const ids=JSON.parse(localStorage.getItem(storeKey)||'[]');
    if(Array.isArray(ids))for(const job of picks)if(ids.includes(job.id))blocked.add(job.id);
  }catch{}
  board.jobs=[]; byID.clear();
  $('last').textContent='Checking listings';
  $('jobs').innerHTML='<div class="empty">Checking current openings…</div>';
  let started=0,busy=false;
  async function refresh(){
    const now=Date.now();
    if(busy||now-started<30*60000)return;
    busy=true;started=now;
    try{
      const sharedId=location.hash.match(/^#job-([a-z0-9]{1,64})$/)?.[1];
      const withPartners=typeof partnerListings==='function';
      const [result,more,partner]=await Promise.all([
        refreshPicks(picks,blocked,readPublic,now),
        discover(picks,readPublic,now,sharedId?.startsWith('atj')?'':sharedId),
        withPartners?(typeof expandedPartnerListings==='function'?expandedPartnerListings:partnerListings)(now).catch(()=>({jobs:[],failed:1,total:1})):null
      ]);
      try{localStorage.setItem(storeKey,JSON.stringify([...blocked]))}catch{}
      const direct=result.jobs.concat(more);
      const rows=partner?interleaveListings(direct,partner.jobs):direct;
      const label='Checked '+new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
      const dated=rows.find(j=>j.dated);
      const notes=[];
      if(dated)notes.push('Some OpenTrain listings were last verified on '+fmtDate(dated.checked)+'. Confirm availability before applying.');
      else if(result.offline)notes.push('Some OpenTrain listings could not be checked.');
      if(partner?.failed)notes.push(partner.failed===partner.total?'AITraining.jobs is temporarily unavailable.':'Some AITraining.jobs results could not be loaded.');
      updateBoard(rows,!rows.length&&notes.length?'Check unavailable':dated?'Partial update':label,notes.join(' '));
    }catch{
      updateBoard([],'Check unavailable','We couldn’t verify the listings. Reload the page to try again.');
    }finally{busy=false}
  }
  refresh();
  const whenVisible=()=>{if(!document.hidden)refresh()};
  document.addEventListener('visibilitychange',whenVisible);
  window.addEventListener('pageshow',whenVisible);
  setInterval(whenVisible,60000);
}
