const assert = require('node:assert/strict');
const fs = require('node:fs');
const {maglev,slot,simulate} = require('../models.js');
const two = maglev([1,2]), three = maglev([1,2,3]);
assert.equal(three.length,251);
assert.equal(three.filter((v,i)=>v!==two[i]).length,91);
for (const members of [[1],[2],[3],[1,2],[1,3],[2,3],[1,2,3]]) {
  const t = maglev(members);
  assert.ok(t.every(id=>members.includes(id)));
  const counts = members.map(id=>t.filter(x=>x===id).length);
  assert.ok(Math.max(...counts)-Math.min(...counts)<=1);
}
for(let p=49152;p<=65535;p++)assert.ok(slot(p)>=0&&slot(p)<251);
assert.equal(simulate(0).reports.length,400);
assert.ok(simulate(1000).p99 > simulate(0).p99);
const html = fs.readFileSync('index.html','utf8');
assert.ok(!html.includes('\x1b[3J'));
assert.ok(html.endsWith('\x1b[0m-->\n'));
console.log('Routing, queue model and terminal checks passed.');

const {buildCases,verdict,testProbe,failure,cups}=require('../alibi/cases.js');
const recording=require('../alibi/data/runs.json');
const cases=buildCases(recording);
assert.equal(recording.cases.length,16);
assert.equal(new Set(recording.cases.map(r=>r.committed)).size,16);
const [coffee,...deductions]=cases;
assert.equal(coffee.id,'coffee');
assert.deepEqual(coffee.rows.map(r=>r.committed),['','A']);
assert.deepEqual(coffee.rows.map(r=>r.replies[0]),['EOF before response','EOF before response']);
assert.deepEqual(cups(coffee,0),[0,1]);
assert.deepEqual(cups(coffee,1),[1,2]);
assert.deepEqual(cups(coffee,2),[1,1]);
assert.equal(cases.length,7);
const expected=[[0,0,2],[2,2,1],[1,1,1],[2,1,2],[2,0,1],[2,1,2]];
for(const [i,c] of deductions.entries()){
  const [truth,measurement,policy]=expected[i];
  assert.equal(verdict(c.rows,c.truth),truth,c.id);
  for(let j=0;j<3;j++){
    const result=testProbe(c,j);
    assert.equal(result.ok,j===measurement,c.id);
    if(result.pair){
      const [a,b]=result.pair;
      const decide=c.probeTarget||c.truth;
      assert.notEqual(decide(a),decide(b));
      assert.equal(c.probes[j][1](a),c.probes[j][1](b));
    }
    assert.equal(!failure(c,j),j===policy,c.id);
  }
}
const {catalog,puzzle,totals,count}=require('../alibi/grid.js');
const {views,pools}=catalog();
assert.equal(views,16145);
assert.deepEqual(pools.map(p=>p.length),[0,0,39518,3276,72]);
for(const {n,answer,par} of pools.flat()){
  assert.equal((n^answer)&1,1);
  assert.equal(count(n^answer),2*par);
  assert.deepEqual(totals(n),totals(answer));
}
const days=Array.from({length:504},(_,day)=>puzzle(day,pools).n);
assert.equal(new Set(days).size,504);
console.log('Coffee order, six deductions, counterexamples and 42,866 daily grid candidates passed.');
