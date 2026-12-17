'use strict';
// Only predefined categories are sent. Never attach IDs, raw URLs, search text or free-form parameters.
(()=>{
  if(!['https://gigmeadow.com','https://www.gigmeadow.com'].includes(location.origin) ||
     navigator.globalPrivacyControl===true || navigator.doNotTrack==='1' || typeof fetch!=='function')return;
  const pages=new Map([['/','board'],['/unreal-engine-developer','unreal'],['/technical-3d-artist','blender'],
    ['/gpu-programmer','gpu'],['/media-programmer','media'],['/ai-output-evaluator','code'],['/brasil','brazil'],
    ['/game-porting','porting'],['/portabilidade','portingbr']]);
  const page=pages.get(location.pathname.replace(/\.html$/,''));
  if(!page)return;
  const known=['linkedin','facebook','reddit','discord','telegram','qa'];
  const posts=['welcome','founder','unreal','blender','gpu','media','code','roundup','brazil','porting','portingbr'];
  const q=new URLSearchParams(location.search);
  const param=k=>(q.get(k)||'').toLowerCase();
  const explicit=known.includes(param('utm_source'));
  function referrer(){
    if(!document.referrer)return 'direct';
    try{
      const host=new URL(document.referrer).hostname;
      const from=domain=>host===domain||host.endsWith('.'+domain);
      if(from('gigmeadow.com'))return 'internal';
      if(['google.com','google.com.br','bing.com','duckduckgo.com','search.yahoo.com'].some(from))return 'search';
      if(from('lnkd.in'))return 'linkedin';
      if(from('t.me'))return 'telegram';
      for(const s of ['linkedin','facebook','reddit','discord'])if(from(s+'.com'))return s;
    }catch{}
    return 'other';
  }
  const channel=explicit?param('utm_source'):referrer();
  const post=explicit&&param('utm_campaign')==='launch'&&posts.includes(param('utm_content'))?param('utm_content'):'none';
  function count(event){
    try{
      fetch('/api/counts',{
        method:'POST',mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
        headers:{'Content-Type':'text/plain'},body:[event,channel,post,page].join('|'),keepalive:true
      }).catch(()=>{});
    }catch{}
  }
  function visit(){
    count('view');
    function outbound(e){
      if(!e.isTrusted || e.defaultPrevented || (e.type==='auxclick'?e.button!==1:e.button!==0))return;
      const link=e.target.closest('a[href]');
      if(!link)return;
      const url=new URL(link.href,location.href);
      if(url.origin==='https://www.opentrain.ai'&&(/^\/jobs\/.+/.test(url.pathname)||url.pathname.startsWith('/app/api/out/')))count('opentrain');
      if(url.origin==='https://aitraining.jobs'&&url.pathname.startsWith('/jobs/'))count('aitraining');
      if(link.id==='directoryLink'&&link.href==='https://aitraining.jobs/')count('directory');
      if((page==='porting'||page==='portingbr')&&link.href==='https://terac.com/opportunities/IoWCkyr6WfGbRHhg')count('terac');
    }
    document.addEventListener('click',outbound);
    document.addEventListener('auxclick',outbound);
    // Preserve only recognized labels between our own pages. No storage and no changes to provider links.
    if(explicit){
      for(const link of document.querySelectorAll('a[href^="/"]')){
        const u=new URL(link.href,location.href);
        if(u.origin!==location.origin||!pages.has(u.pathname))continue;
        u.searchParams.set('utm_source',channel);
        if(post!=='none'){u.searchParams.set('utm_content',post);u.searchParams.set('utm_campaign','launch');u.searchParams.set('utm_medium','organic')}
        link.href=u.href;
      }
    }
  }
  if(document.prerendering)document.addEventListener('prerenderingchange',visit,{once:true});
  else visit();
})();
