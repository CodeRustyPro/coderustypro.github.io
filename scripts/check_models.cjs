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
