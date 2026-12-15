import {test} from 'node:test';
import assert from 'node:assert/strict';
import {solve} from '../../src/logic.ts';
import puzzles from '../../src/puzzles.json' with {type:'json'};
test('pencils, history, modal reset and completed lantern progression survive persistence',async()=>{
 let html='',saved='',active    ;
 let elements      =[];
 const handlers=new Map                      ();
 class El{
  id       ;dataset                      ;open=false;onclick          ;
  constructor(a       ){
   this.id=/\bid="([^"]+)"/.exec(a)?.[1]??'';
   this.dataset=Object.fromEntries([...a.matchAll(/data-(cell|puzzle|value)="([^"]+)"/g)].map(m=>[m[1],m[2]]));
  }
  focus(){active=this}
  matches(s       ){return s==='[data-cell]'&&'cell' in this.dataset}
  showModal(){this.open=true}
  close(){this.open=false}
 }
 const app={set innerHTML(s       ){html=s;elements=[...s.matchAll(/<(?:button|dialog|a)\b([^>]*)>/g)].map(m=>new El(m[1]))},
  querySelectorAll(s       ){return elements.filter(e=>s.slice(6,-1) in e.dataset)}};
 const byId=(id       )=>elements.find(e=>e.id===id);
 function query(s       ){if(s==='#app')return app;if(s==='dialog[open]')return elements.find(e=>e.open);if(s.startsWith('#'))return byId(s.slice(1));
  const m=/^\[data-(cell|puzzle|value)="([^"]+)"\]$/.exec(s);if(m)return elements.find(e=>e.dataset[m[1]]===m[2]);throw Error(s);}
 Object.assign(globalThis,{document:{querySelector:query,getElementById:byId,addEventListener:(k       ,f    )=>handlers.set(k,f)},localStorage:{getItem:()=>null,setItem(k       ,v       ){saved=v}}});
 await import('../../src/main.ts');
 const click=(s       )=>{const e=query(s);assert.ok(e?.onclick,s);e.onclick()};
 const key=(k       ,extra    ={})=>handlers.get('keydown') ({key:k,target:active??new El(''),preventDefault(){},...extra});
 const state=()=>JSON.parse(saved);
 const now=()=>state().sessions[puzzles[0].id].now;
 assert.match(html,/0 \/ 6 lanterns lit/);
 click('[data-cell="0"]');assert.equal(active.dataset.cell,'0');
 click('#notes');key('1');assert.deepEqual(now().notes[0],[1]);
 key('z',{ctrlKey:true});assert.deepEqual(now().notes[0],[]);
 key('z',{metaKey:true,shiftKey:true});assert.deepEqual(now().notes[0],[1]);
 key('n');click('#possible');assert.equal(active.id,'possible');assert.match(html,/Hide automatic possibilities/);
 click('#guide');assert.equal(query('#tutorial').open,true);key('1');assert.equal(now().values[0],0);click('#close-guide');
 click('#hint');assert.match(html,/supported combination/);
 const solution=solve(puzzles[0]       ,Array(puzzles[0].size**2).fill(0),1)[0];
 assert.ok(solution);
 click('[data-cell="0"]');key('ArrowRight');assert.equal(active.dataset.cell,'1');
 for(let i=0;i<solution.length;i++){click('[data-cell="'+i+'"]');click('[data-value="'+solution[i]+'"]');}
 assert.equal(state().sessions[puzzles[0].id].earned,true);assert.match(html,/Lantern lit/);
 click('#reset');assert.equal(query('#reset-dialog').open,true);click('#cancel-reset');assert.deepEqual(now().values,solution);
 click('#reset');click('#confirm-reset');assert.ok(now().values.every(v=>v===0));assert.equal(state().sessions[puzzles[0].id].earned,true);
 click('#undo');assert.deepEqual(now().values,solution);click('#next');assert.equal(state().active,1);
 click('#brand');assert.equal(state().active,0);assert.deepEqual(now().values,solution);
 const width=puzzles[0].size;
 click('[data-cell="0"]');key('ArrowLeft');assert.equal(active.dataset.cell,'0');
 key('ArrowUp');assert.equal(active.dataset.cell,'0');
 key('ArrowDown');assert.equal(active.dataset.cell,String(width));
 key('ArrowUp');assert.equal(active.dataset.cell,'0');
 key('ArrowRight');key('ArrowLeft');assert.equal(active.dataset.cell,'0');
 key('Backspace');assert.equal(now().values[0],0);
 key('z',{ctrlKey:true});assert.equal(now().values[0],solution[0]);
 click('[data-puzzle="1"]');assert.equal(state().active,1);
 click('#guide');click('#begin');assert.equal(query('#tutorial').open,false);
 click('#check');assert.match(html,/can be extended to a valid solution/);
 click('[data-cell="0"]');key('1');
 click('[data-cell="1"]');key('1');
 click('#check');assert.match(html,/contradict the puzzle rules/);
 click('#undo');click('#redo');assert.equal(state().sessions[puzzles[1].id].now.values[1],1);
 click('#hint');assert.match(html,/cannot lead to a valid board/);
 const beforeIgnored=saved;
 key('1',{altKey:true});key('a',{ctrlKey:true});key('1',{repeat:true});key('ArrowRight',{target:new El('')});
 assert.equal(saved,beforeIgnored,'shortcuts and arrows outside the board leave progress intact');
 for(const [page,puzzle] of puzzles.entries()){
  click('[data-puzzle="'+page+'"]');
  const solved=solve(puzzle)[0];
  for(const [i,value] of solved.entries()){
   click('[data-cell="'+i+'"]');
   key(String(value));
  }
  assert.equal(state().sessions[puzzle.id].earned,true);
 }
 assert.match(html,/The collection is complete\. All six lanterns are lit/);
 assert.equal(byId('next'),undefined,'the last page cannot advance past the collection');
 const savedBeforeDenial=saved;
 localStorage.setItem=()=>{throw Error('Storage denied');};
 key('Delete');
 assert.match(html,/Could not save/);
 assert.equal(saved,savedBeforeDenial);

});
