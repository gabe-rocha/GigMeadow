import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../dist/brasil.html',import.meta.url),'utf8');
test('Brazil guide keeps the country on all skill searches and discloses referral fees',()=>{
  assert.match(html,/<html lang="pt-BR">/);
  assert.match(html,/rel="canonical" href="https:\/\/gigmeadow\.com\/brasil"/);
  assert.match(html,/href="\/privacy"/);
  assert.match(html,/pode receber uma comissão/);
  assert.match(html,/src="\/measure\.js\?v=2"/);
  assert.match(html,/US\$ 300/);
  assert.match(html,/href="\/portabilidade"/);
  assert.doesNotMatch(html,/\uFFFD|<script [^>]*(?:feed|partner|roles)\.js|\$\d|JobPosting/);
  const searches=Array.from(html.matchAll(/<a [^>]*href="(\/\?[^"]+)"/g),m=>new URL(m[1].replaceAll('&amp;','&'),'https://gigmeadow.com').searchParams);
  assert.ok(searches.every(q=>q.get('country')==='BR'));
  assert.deepEqual([...new Set(searches.map(q=>q.get('skill')))],[null,'Unreal','Unity','Blender','Python']);
});
