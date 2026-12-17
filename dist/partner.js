'use strict';
// AITraining.jobs' read-only API supplies role URLs, not application endpoints.
// Do not fetch, preload or test-click a referral URL. Only a visitor follows it.
// The public build links directly. Only configure a code for an approved deployment.
const partnerCode='';
const partnerMarkets={US:'United States',BR:'Brazil'};
const partnerQueries=['kind=coding','q=Blender','q=3D','q=game'];
// Fixed, country-scoped feeds. Never put a visitor's answers or search into the URL.
// https://aitraining.jobs/openapi.json documents comma-separated kinds and 50 rows/page.
const expandedPartnerQueries=[...partnerQueries,
  'kind=domain-expert&min_hourly_usd=1',
  'kind=writing,multilingual&min_hourly_usd=1',
  'q=teacher'
];
// "Domain expert" alone doesn't establish a profession. Use specific title evidence.
const partnerFields=[
  ['education','Education',/\b(?:teachers?|teaching|tutors?|tutoring|educators?|education(?:al)?|pedagogy|professors?|instructors?|curriculum|instructional design(?:ers?)?|k[- ]?12)\b/i],
  ['legal','Legal',/\b(?:legal|attorneys?|lawyers?|law|paralegals?|solicitors?|barristers?|counsel|juris doctor)\b/i],
  ['health','Healthcare',/\b(?:healthcare|health care|public health|mental health|medical|medicine|clinical|clinicians?|physicians?|doctors?|nurses?|nursing|rn|pharmacy|pharmacists?|pharmd|therapists?|psychologists?|psychiatrists?|dentists?|dental|radiolog(?:y|ists?)|cardiolog(?:y|ists?)|surgeons?|veterinarians?)\b/i],
  ['finance','Finance',/\b(?:accountants?|accounting|bookkeep(?:ing|ers?)|cpa|cfa|finance|financial|auditors?|auditing|tax(?:ation)?|investment banking|actuar(?:ial|y|ies)|equity research)\b/i],
  ['writing','Writing & languages',/\b(?:writers?|writing|copywriters?|copywriting|authors?|translat(?:ion|ors?)|interpreters?|proofread(?:ers?|ing)|journalis(?:m|ts?)|linguists?|linguistics|localization|language (?:experts?|specialists?|evaluators?|reviewers?)|copy editors?|text editors?)\b/i]
];
function partnerDiscipline(r){
  if(/\b(?:games?|gameplay|unreal|unity)\b/i.test(r.title)&&!/\bgame theory\b/i.test(r.title))return 'game';
  if(/\b(?:3d|blender|animation|vfx|graphics|technical artist)\b/i.test(r.title))return 'art';
  if(r.kind_slug==='coding'&&!/\bmedical cod(?:ing|ers?)\b/i.test(r.title))return 'code';
  const field=partnerFields.find(([,,pattern])=>pattern.test(r.title));
  if(field)return field[0];
  return ['writing','multilingual'].includes(r.kind_slug)?'writing':null;
}
function partnerAvailable(r,country,now){
  // The API serves open roles. Fail closed if a record explicitly contradicts this.
  if(r.closed===true||r.active===false)return false;
  if(r.status!=null&&(typeof r.status!=='string'||!/^(?:open|active)$/i.test(r.status)))return false;
  for(const expires of [r.expires_at,r.validThrough,r.valid_through]){
    if(expires!=null&&!(typeof expires==='string'&&Date.parse(expires)>now))return false;
  }
  const normalize=t=>t.replace(/\bU\.S\.(?:A\.)?/gi,'US').replace(/[–—]/g,'-');
  const location=normalize(r.location||'');
  const region=normalize(r.title)+' '+location;
  if(/\b(?:on[- ]?site|hybrid|in[- ]person)\b/i.test(region))return false;
  // "Portuguese (Brazil)" in a title can be a language. A location containing
  // only the other country and a remote label is a conflicting geography.
  const place=location.replace(/\bremote\b/gi,'').replace(/[^a-z]/gi,'').toLowerCase();
  if(country==='BR'&&['us','usa','unitedstates','unitedstatesofamerica'].includes(place))return false;
  if(country==='US'&&['br','brazil','brasil'].includes(place))return false;
  if(country==='US'&&/\b(?:non[- ]?USA?|outside (?:the )?(?:USA?|United States)|(?:BR|Bra[sz]il)[- ]+only)\b/i.test(region))return false;
  if(country==='BR'&&/\b(?:(?:USA?|United States)[- ]+only|outside Bra[sz]il|non[- ]Bra[sz]il)\b/i.test(region))return false;
  return true;
}
function partnerLink(url,code=partnerCode){
  if(typeof code!=='string'||!/^[A-Za-z0-9_-]{0,64}$/.test(code))return '';
  if(typeof url!=='string'||url.length>600||!/^https:\/\/aitraining\.jobs\/jobs\/[a-z0-9-]+-[0-9a-f]{12}(?:\?[a-zA-Z0-9_=&-]+)?$/.test(url))return '';
  let u;
  try{u=new URL(url)}catch{return ''}
  const q=u.searchParams;
  for(const [key,val] of q){
    if(q.getAll(key).length!==1||!val||!['src','ref','utm_source','utm_medium','utm_campaign'].includes(key))return '';
    if((key==='src'||key==='utm_source')&&val!=='gigmeadow')return '';
  }
  if(q.has('ref'))return q.get('ref')===code?url:'';
  if(!code)return url;
  return url+(u.search?'&':'?')+'ref='+code;
}
function partnerRole(r,country,now,code=partnerCode){
  const plain=(s,limit)=>typeof s==='string'&&!!s.trim()&&s.length<=limit&&!/[<>\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(s);
  if(!r||!['US','BR'].includes(country)||r.remote!==true||!plain(r.title,135)||!plain(r.platform,64)
    ||!plain(r.platform_slug,64)||!plain(r.pay,50)||!plain(r.id,36)
    ||(r.location!=null&&r.location!==''&&!plain(r.location,300))||!partnerAvailable(r,country,now)
    ||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(r.id))return null;
  const short=r.id.replaceAll('-','').slice(0,12),apply=partnerLink(r.url,code);
  if(!apply||!new URL(apply).pathname.endsWith('-'+short))return null;
  // Pending permission or supplied separately through the direct OpenTrain feed.
  const platform=(r.platform+' '+r.platform_slug).toLowerCase().replace(/[^a-z0-9]/g,'');
  if(/handshake|micro1|mercor|terac|opentrain/.test(platform)
    ||/\b(?:talent pool|waitlist|talent network|expression of interest|future opportunities|pipeline|closed|expired|no longer accepting|media programmer|sr\.? gpu programmer)\b/i.test(r.title)
    ||r.talentpool==='yes'||r.talentpool===true)return null;
  const type=partnerDiscipline(r);
  if(!type)return null;
  // Avoid platform-wide estimates, fixed fees and confusing task equivalents.
  const range=r.pay.match(/^(?:up to\s+)?\$(\d+(?:\.\d{1,2})?)(?:\s*(?:to|[-–—])\s*\$?(\d+(?:\.\d{1,2})?))?\s*(?:\/\s*(?:hr|hour)|per hour)$/i);
  if(!range)return null;
  const min=Number(range[1]),max=Number(range[2]||range[1]);
  if(min<=0||max<min||max>1000)return null;
  const posted=r.listed||(typeof r.first_seen_at==='string'?r.first_seen_at.slice(0,10):'');
  if(typeof posted!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(posted)||!(Date.parse(posted)<=now)
    ||new Date(posted).toISOString().slice(0,10)!==posted)return null;
  const field=partnerFields.find(([id])=>id===type);
  const titles=field?['Curriculum','Teaching','Accounting','Tax','CPA','CFA','Nursing','Physician','Clinical','Attorney','Paralegal','Translation','Portuguese','Spanish','English']:['Blender','Unreal Engine','Unity','3D','Animation','Python','JavaScript','TypeScript','Java','Rust','React','Go','Swift','Ruby','Node.js','Kotlin','PHP','SQL','C++','C#','CUDA','Linux','Data Science','Frontend','Backend','Full Stack'];
  const words=' '+r.title.toLowerCase().replace(/[^a-z0-9+#.]+/g,' ')+' ';
  const skills=titles.filter(t=>words.includes(' '+t.toLowerCase()+' ')).slice(0,3);
  if(field)skills.unshift(field[1]);
  if(!skills.length)skills.push(type==='game'?'Games':type==='art'?'Art & design':'Coding');
  const regions=[partnerMarkets[country]];
  return {id:'atj'+short,partner:true,referral:Boolean(code),company:r.platform,title:r.title,type,apply,payText:r.pay,basis:'hour',
    min,max,posted,checked:new Date(now).toISOString().slice(0,10),countries:regions,tags:skills.slice(0,3),
    keywords:r.platform+' AITraining.jobs remote '+(code?'referral ':'')+(field?field[1]:type==='code'?'coding programming development':type==='game'?'games':'technical art'),
    location:plain(r.location,100)?r.location:'Remote',needs:[],work:'',hours:''};
}
async function partnerPage(query,country,now,request){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),6500);
  try{
    const sort=query.startsWith('kind=domain-expert')?'balanced':'recent';
    const url='https://aitraining.jobs/api/v1/jobs?'+query+'&country='+country+'&sort='+sort+'&limit=50&src=gigmeadow';
    const res=await request(url,{signal:controller.signal,redirect:'error',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer'});
    if(!res.ok)return null;
    const data=await res.json();
    if(!Array.isArray(data?.roles))return null;
    return data.roles.slice(0,50).map(row=>partnerRole(row,country,now)).filter(Boolean);
  }catch{return null}
  finally{clearTimeout(timer)}
}
function expandedPartnerListings(now,request=fetch){
  return partnerListings(now,request,expandedPartnerQueries);
}
async function partnerListings(now,request=fetch,queries=partnerQueries){
  const pages=await Promise.all(Object.keys(partnerMarkets).flatMap(country=>
    queries.map(query=>partnerPage(query,country,now,request))));
  const seen=new Map(),conflicts=new Set();
  for(const r of pages.flatMap(p=>p||[])){
    const old=seen.get(r.id);
    if(!old){seen.set(r.id,r);continue}
    if(old.title!==r.title||old.company!==r.company||old.payText!==r.payText||old.apply!==r.apply||old.type!==r.type){
      conflicts.add(r.id);continue;
    }
    old.countries=[...new Set(old.countries.concat(r.countries))];
  }
  const jobs=[...seen.values()].filter(j=>!conflicts.has(j.id))
    .sort((a,b)=>b.posted.localeCompare(a.posted)||a.title.localeCompare(b.title));
  return {jobs,failed:pages.filter(p=>p===null).length,total:pages.length};
}
function interleaveListings(original,partners){
  const key=t=>t.toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu,'');
  const originals=new Set(original.map(j=>key(j.title)));
  // Different IDs can represent the same opening. Prefer the newest among
  // equally broad matches, but never transfer eligibility between IDs.
  const seen=new Set(),picks=original.slice(),result=[];
  const keep=new Set();
  for(const j of partners.slice().sort((a,b)=>b.countries.length-a.countries.length)){
    const title=key(j.title),identity=key(j.company)+'|'+title+'|';
    if(originals.has(title)||j.countries.every(c=>seen.has(identity+c)))continue;
    for(const c of j.countries)seen.add(identity+c);
    keep.add(j);
  }
  const other=partners.filter(j=>keep.delete(j));
  // Mix providers as before, giving the least represented disciplines first look.
  // Within a discipline prefer a different employer, then retain newest-first order.
  const counts=new Map();
  const count=j=>counts.get(j.type)||0;
  function add(j){counts.set(j.type,count(j)+1);result.push(j)}
  if(picks.length)add(picks.shift());
  while(other.length){
    const recent=new Set(result.slice(-3).map(j=>j.company));
    const lowest=Math.min(...other.map(count));
    let index=other.findIndex(j=>count(j)===lowest&&!recent.has(j.company));
    if(index===-1)index=other.findIndex(j=>count(j)===lowest);
    add(other.splice(index,1)[0]);
    if(picks.length)add(picks.shift());
  }
  return result.concat(picks);
}
