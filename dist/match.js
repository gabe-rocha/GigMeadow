'use strict';
(() => {
  const el = id => document.getElementById(id);
  const form = el('profile'), list = el('list');
  const markets = new Map([['United States','US'],['Brazil','BR']]);
  for (const country of new Set([...markets.keys(), ...board.countries])) {
    el('market').add(new Option(country, country));
  }
  const make = (tag, text, className) => {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
  };
  let cache, results, shown;
  async function openings() {
    const now = Date.now();
    if (cache && now - cache.at < 10*60000) return cache;
    // Only fixed public feed queries are sent. Keep all answers out of network requests.
    let incomplete = false;
    async function read(path) {
      const response = await readPublic(path);
      if (response === undefined) incomplete = true;
      return response;
    }
    const [picks, more, partner] = await Promise.all([
      refreshPicks(board.jobs, new Set(), read, now).catch(()=>({jobs:[],offline:true})),
      discover(board.jobs, read, now).catch(()=>{incomplete=true;return []}),
      expandedPartnerListings(now).catch(()=>({jobs:[],failed:1,total:1}))
    ]);
    const direct = picks.jobs.concat(more).filter(j => !j.dated);
    const jobs = interleaveListings(direct, partner.jobs);
    const data = {jobs, at:now, partial:incomplete || picks.offline || !!partner.failed};
    if (!data.partial) cache = data;
    return data;
  }

  function opportunity({job, reasons, checks}) {
    const item = make('article', '', 'op');
    const head = make('div', '', 'op-head');
    const provider = make('div');
    provider.append(make('p', job.partner ? job.company+' · AITraining.jobs'+(job.referral?' · Referral':'') : 'OpenTrain', 'source'),make('h3',job.title));
    const range = '$'+job.min+(job.min===job.max?'':'–$'+job.max);
    const rate = job.partner ? job.payText : job.basis==='task' ? 'Per task · Est. '+range+'/hr' : range+'/hr';
    head.append(provider, make('p',rate,'rate'));
    item.append(head,make('p',reasons.join(' · '),'why'));
    if (job.work) item.append(make('p',job.work));
    const details = make('ul');
    for(const line of new Set([...(job.needs || []), ...checks])) details.append(make('li',line));
    if (details.childElementCount) item.append(details);
    const bottom = make('div','','op-bottom');
    const note = job.partner
      ? (job.referral?'GigMeadow may earn a referral fee if you start eligible paid work through this link. ':'')+'A free AITraining.jobs account may be required.'
      : job.tip || 'Check the full requirements on OpenTrain.';
    const link = make('a', job.partner?'View on AITraining.jobs ↗':'View on OpenTrain ↗');
    link.href=job.partner?job.apply:(job.listing||job.apply);
    link.rel=(job.referral?'sponsored ':'')+'noopener noreferrer';
    link.target='_blank';
    bottom.append(make('p',note),link);
    item.append(bottom);
    return item;
  }
  function appendBatch(){
    const first=shown;
    for (const row of results.slice(first,first+5)) {
      list.append(opportunity(row));
      shown++;
    }
    el('more').hidden=shown>=results.length;
    if (first && list.children[first]) {
      list.children[first].tabIndex=-1;
      list.children[first].focus();
    }
  }
  const tips = {
    code:'Take a small bug in a public project. Show the failing test, explain the cause and include a test that passes after the fix.',
    game:'Record a short clip of a bug in your own game. Include the steps to reproduce it, what you expected and what happened instead.',
    art:'Pick an asset you made. Show the reference, a work-in-progress view and the finished piece. Explain one trade-off you made.',
    writing:'Rewrite a short paragraph for two audiences. Highlight a sentence where you changed the tone without changing the meaning.',
    education:'Solve a sample problem two ways. Show where a student could go wrong and write one hint that lets them fix it themselves.',
    finance:'Build a tiny spreadsheet with fictional figures. Introduce a formula error, show how you spotted it and reconcile the corrected total.',
    health:'Use a published, public example to compare two explanations of a medical term. Flag any unsupported claim and cite your source. Keep patient data out.',
    legal:'Choose a public court opinion. Summarize the holding in plain English and point to the passage that supports it. Leave client information out.'
  };
  function display(profile, feed) {
    results = GigMatch.rank(feed.jobs,profile,board.countries);
    shown=0;
    const count=results.length, unavailable=feed.partial && !feed.jobs.length;
    el('heading').textContent=unavailable?'Listings unavailable':count?count+(count===1?' possible match':' possible matches'):'No matches this time';
    el('summary').textContent=unavailable?'We couldn’t verify any listings. Please try again in a few minutes.':
      count?profile.country+' · '+profile.hours+' hrs/week. Skills and listed requirements determine the order. Rates are advertised in USD.':
      'No verified openings fit these answers for '+profile.country+' right now. Try a broader field or check back later.';
    el('source-note').textContent=[
      feed.partial&&!unavailable?'Some listings couldn’t be checked. Only verified results are shown.':'',
      !markets.has(profile.country)?'Outside the US and Brazil, we currently check only OpenTrain.':''
    ].filter(Boolean).join(' ');
    el('prep').hidden=!Object.hasOwn(tips,profile.field);
    el('tip').textContent=tips[profile.field]||'';
    list.replaceChildren();
    appendBatch();
    el('updates').hidden=!markets.has(profile.country);
    el('alert-link').href='/alerts#'+new URLSearchParams({field:profile.field,country:markets.get(profile.country)||'any'});
    form.hidden=true;
    el('matches').hidden=false;
    el('heading').focus({preventScroll:true});
    el('matches').scrollIntoView({block:'start'});
  }
  el('more').onclick = appendBatch;
  el('edit').onclick = () => {
    form.hidden=false;
    el('matches').hidden=true;
    form.querySelector('input:checked').focus({preventScroll:true});
    form.scrollIntoView({block:'center'});
  };
  el('copy').onclick = async () => {
    const link='https://gigmeadow.com/match';
    try {
      await navigator.clipboard.writeText(link);
      el('copy').textContent='Link copied';
      setTimeout(()=>{el('copy').textContent='Copy matcher link'},2200);
    } catch { el('copy').textContent=link }
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if(el('find').disabled)return;
    el('find').disabled=true;
    el('progress').textContent='Checking current openings on both job boards…';
    el('find').textContent='Checking openings…';
    try {
      const feed = await openings();
      if(!form.reportValidity()) {el('progress').textContent='';return}
      const profile = {field:form.querySelector('input:checked').value,country:el('market').value,
        experience:el('experience').value,english:el('english').value,
        hours:Number(el('hours').value),skills:el('skills').value.trim()};
      display(profile,feed);
      el('progress').textContent='';
    } catch {
      el('progress').textContent='We couldn’t load your matches. Please try again.';
    } finally {
      el('find').disabled=false;
      el('find').textContent='Find my matches →';
    }
  };
  el('find').disabled=false;
})();
