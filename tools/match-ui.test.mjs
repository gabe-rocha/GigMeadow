import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const read = path => readFileSync(new URL('../dist/'+path,import.meta.url),'utf8')
const html=read('match.html')
const role={id:'test',partner:true,referral:true,apply:'https://aitraining.jobs/jobs/test-aabbccddeeff?ref=test_only',
  title:'Music Teacher',countries:['Brazil'],company:'Source',type:'education',work:'',tags:['Music'],
  payText:'$20–$25/hr',basis:'hour'}
class Element {
  children=[]
  value=''
  textContent=''
  hidden=false
  add(e){this.append(e)}
  append(...es){this.children.push(...es)}
  get childElementCount(){return this.children.length}
  get all(){return this.textContent+' '+this.children.map(e=>e.all).join(' ')}
  replaceChildren(){this.children=[]}
  focus(){}
  scrollIntoView(){}
  reportValidity(){return true}
}
function page({jobs=[role],offline=false}={}){
  const els=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Element()]))
  const radio={value:'education',focus(){}}
  els.profile.querySelector=()=>radio
  const requests=[]
  const context={
    URLSearchParams,board:{jobs:[],countries:['Brazil','United States','Canada']},
    document:{getElementById:id=>els[id],createElement:()=>new Element()},
    Option:class extends Element {},refreshPicks:async()=>({jobs:[],offline}),discover:async()=>[],
    expandedPartnerListings:async(...args)=>{requests.push(args);return {jobs,failed:offline?1:0,total:1}},
    interleaveListings:(a,b)=>a.concat(b)
  }
  runInNewContext(read('match-engine.js')+'\n'+read('match.js'),context)
  for (const [k,v] of Object.entries({market:'Brazil',hours:'10',english:'working',experience:'professional',skills:'Music private-skill'}))els[k].value=v
  return {els,radio,requests,run:()=>els.profile.onsubmit({preventDefault(){}})}
}
test('Match a field, explain pay and provide an optional local-only alert prefill',async()=>{
  const {els,run,requests}=page()
  await run()
  assert.equal(els.heading.textContent,'1 possible match')
  assert.match(els.list.all,/Music Teacher/)
  assert.ok(els.list.all.includes(role.payText))
  assert.match(els.list.all,/referral fee/)
  assert.match(els.tip.textContent,/student/)
  const link=els.list.children[0].children.at(-1).children.at(-1)
  assert.equal(link.href,role.apply)
  assert.match(link.rel,/sponsored/)
  assert.equal(els['alert-link'].href,'/alerts#field=education&country=BR')
  assert.equal(requests[0].length,1)
  assert.equal(typeof requests[0][0],'number')
  assert.doesNotMatch(els.list.all,/private-skill/)
  assert.doesNotMatch(html,/measure\.js|name="(?:email|skills|country|experience|hours|english)"/)
})
test('the default partner card links directly without a referral notice',async()=>{
  const direct={...role,referral:false,apply:role.apply.split('?')[0]}
  const {els,run}=page({jobs:[direct]})
  await run()
  const link=els.list.children[0].children.at(-1).children.at(-1)
  assert.equal(link.href,direct.apply)
  assert.doesNotMatch(link.rel,/sponsored/)
  assert.doesNotMatch(els.list.all,/referral/i)
})
test('Editing country reuses public results and removes ineligible roles and US/BR alerts',async()=>{
  const {els,run,requests}=page()
  await run()
  els.edit.onclick()
  els.market.value='Canada'
  await run()
  assert.equal(requests.length,1)
  assert.equal(els.list.childElementCount,0)
  assert.equal(els.updates.hidden,true)
  assert.match(els['source-note'].textContent,/OpenTrain/)
  assert.equal(els.prep.hidden,false)
})
test('A feed outage is distinct from zero matches. Retry loads new data.',async()=>{
  const {els,run,requests}=page({jobs:[],offline:true})
  await run()
  assert.equal(els.heading.textContent,'Listings unavailable')
  assert.equal(els.list.childElementCount,0)
  els.edit.onclick()
  await run()
  assert.equal(requests.length,2)
})
test('Board, matcher and alert preferences have exactly the same fields',()=>{
  const keys=src=>[...src.matchAll(/value="(game|art|education|finance|legal|writing|health|code|all)"/g)].map(m=>m[1]).sort()
  const form=keys(html)
  assert.equal(new Set(form).size,9)
  for(const file of ['index.html','alerts.html'])assert.deepEqual(keys(read(file).match(/<select id="(?:discipline|field)"[^>]*>([^]*?)<\/select>/)[1]),form)
})
