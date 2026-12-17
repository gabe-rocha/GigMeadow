'use strict';
// The guide remains useful even if the original project closes.
// Source data must match the reviewed listing before we display an apply link.
(()=>{
  const el=id=>document.getElementById(id);
  const candidateId=document.querySelector('.opening').dataset.job;
  const job=typeof board==='object'&&board.jobs.find(j=>j.id===candidateId);
  const offer=el('offer'),apply=el('apply'),status=el('availability');
  let busy=false,checked=0,until=0;
  function hide(copy){
    offer.hidden=true;
    apply.removeAttribute('href');
    status.textContent=copy;
  }
  const unavailable='We couldn’t verify this opening. Browse the job board for other projects.';
  async function refresh(){
    const now=Date.now();
    if(busy || document.hidden || (checked && now<until && now-checked<1800000))return;
    busy=true;
    checked=now;
    until=Infinity;
    hide('Checking availability…');
    try{
      if(!job || !usableId(job.id) || job.apply!=='https://www.opentrain.ai/app/api/out/'+job.id+'?ch=www_seo'){
        hide(unavailable);return;
      }
      const info=await readPublic('/'+job.id+'?view=agent');
      if(!reviewedMatch(job,info,Date.now())){
        hide(info===null || String(info?.status).toUpperCase()==='CLOSED'?'This listing is no longer available.':unavailable);
        return;
      }
      if(info.validThrough)until=Date.parse(info.validThrough);
      const rate='$'+job.min+'–$'+job.max;
      el('name').textContent=job.title;
      el('pay').textContent=job.basis==='task'?'Paid per accepted task':rate+' USD per hour';
      el('terms').textContent=job.basis==='task'?
        'OpenTrain estimates '+rate+' USD per hour. Earnings depend on how many tasks are accepted.':
        job.type==='code'?'Hours depend on project demand.':'Part-time contract';
      el('schedule').textContent='Remote · '+job.hours+' · English';
      el('country-label').textContent='Eligible countries ('+board.countries.length+')';
      el('countries-list').textContent=board.countries.join(', ')+'.';
      el('work').textContent=job.work;
      el('needs').replaceChildren(...job.needs.map(t=>{
        const li=document.createElement('li');
        li.textContent=t;return li;
      }));
      apply.setAttribute('href',job.apply);
      status.textContent='Open · Checked '+new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
      offer.hidden=false;
    }catch{hide(unavailable)}
    finally{busy=false}
  }
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pageshow',refresh);
  setInterval(refresh,60000);
  refresh();
})();
