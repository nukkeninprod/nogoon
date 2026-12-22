import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { readFileSync } from 'node:fs';
import { chapters } from '../funnels/method-content.mjs';

const read = file => readFileSync(new URL('../public/'+file,import.meta.url),'utf8');
const script = read('method.js');

test('device links, chapter text and references are available without client rendering', () => {
  const overview = read('method.html');
  const home = read('index.html');
  for (const id of ['mac','iphone','home-network']) {
    for (const entry of [home, overview]) assert.ok(entry.includes(`href="/method/${id}"`));
  }
  assert.ok(read('method-devices.svg').includes('id="shield"'));
  for (const c of chapters) {
    const path = 'method/'+c.id;
    assert.ok(overview.includes(`href="/${path}"`));
    const page = read(path+'.html').split('<footer')[0];
    const text = read(path+'.md');
    assert.ok(page.includes('data-copy="https://nogoon.io/'+path+'"'));
    assert.match(page, /<details id="ai" data-section="ai">/);
    assert.ok(page.includes(`href="/${path}.md"`));
    assert.ok(page.includes('id="verify"'));
    c.steps.forEach(([heading,body],i) => {
      assert.ok(page.includes(`id="step-${i+1}"`));
      assert.ok(page.replaceAll('&amp;','&').replaceAll('&quot;','"').includes(body), heading);
      assert.ok(text.includes(body), heading);
    });
  }
  assert.match(read('method/iphone.html'),/href="\/ios">View the removable iPhone profile/);
  assert.match(read('method/iphone.md'),/https:\/\/nogoon.io\/ios\)/);
});

function checklist(store,onCover=false) {
  const link = { href:'/method/mac',dataset:{guide:'mac'},classList:{ toggle(_,v){link.done=v;} } };
  const begin = {textContent:'Start the guide',firstChild:{}};
  const boxes = [1,2].map(()=>({parentElement:{hidden:true},addEventListener(_,fn){this.change=fn;},focus(){}}));
  const controls = {progress:{},output:{},button:{}};
  const progress = {closest:()=>({dataset:{page:'mac'}}),querySelector:key=>controls[key]};
  runInNewContext(script,{
    window:{addEventListener(){}},
    sessionStorage:store,
    document:{
      getElementById:id=>({begin:onCover && begin,progress:!onCover && progress})[id],
      querySelectorAll:sel=>({'[data-guide]':[link],'.tick input':boxes})[sel] || []
    }
  });
  return {boxes,controls,begin,link};
}
test('checks resume on the first undone step, then on verification, and can be reset', () => {
  const values = new Map();
  const store = {getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  const {boxes,controls,link} = checklist(store);
  boxes[0].checked = true;
  boxes[0].change();
  assert.equal(controls.output.textContent,'1 of 2');
  assert.equal(checklist(store,true).begin.href,'/method/mac#step-2');
  assert.equal(checklist(store).boxes[0].checked,true);
  boxes[1].checked = true;
  boxes[1].change();
  assert.equal(link.done,true);
  assert.equal(checklist(store,true).begin.href,'/method/mac#verify');
  controls.button.onclick();
  assert.equal(values.size,0);
  assert.equal(checklist(store,true).begin.href,'/method/recovery');
});
test('blocked storage does not prevent using the checklist', () => {
  const {boxes,controls} = checklist(null);
  boxes[0].checked = true;
  boxes[0].change();
  assert.equal(controls.progress.value,1);
});

test('both halves of the booking day remain accessible and changing period clears selection', async () => {
  const node = () => ({
    children:[], attrs:{},
    append(child){this.children.push(child);},
    replaceChildren(...buttons){this.children=buttons;},
    setAttribute(k,v){this.attrs[k]=v;},
    getAttribute(k){return this.attrs[k];},
    querySelector(){return this.children.find(b=>b.attrs['aria-pressed']==='true');}
  });
  const calendar = Object.fromEntries('calendar schedule pay status summary prev next month days periods times zone result'.split(' ').map(k=>[k,node()]));
  const slots = [8,13,16].map(h=>new Date(2027,0,10,h,0).toISOString());
  const requests = [];
  runInNewContext(script,{
    document:{
      documentElement:{dataset:{}},querySelectorAll:()=>[],
      getElementById:id=>calendar[id],createElement:node
    },
    window:{addEventListener(){}},track(){},AbortSignal,
    async fetch(path,opts){
      requests.push(opts.method || 'GET');
      return {ok:true,json:async()=>({slots,durationMinutes:60,amount:9900,currency:'usd'})};
    }
  });
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(calendar.times.children.map(b=>b.textContent),['08:00']);
  calendar.times.children[0].onclick();
  assert.equal(calendar.pay.disabled,false);
  calendar.periods.children[1].onclick();
  assert.equal(calendar.pay.disabled,true);
  assert.deepEqual(calendar.times.children.map(b=>b.textContent),['13:00','16:00']);
  await calendar.pay.onclick();
  assert.deepEqual(requests,['GET']);
});
