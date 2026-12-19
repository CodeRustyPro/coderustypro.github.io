'use strict';
// The first two uint64s of SHA-256("backend:<id>"), reduced as in controller.table().
const permutations=[null,[30,169],[206,58],[113,226]];
function maglev(members){
 const table=Array(251).fill(0),next=[0,0,0,0];
 if(!members.length)throw Error('Empty pool');
 for(let filled=0;filled<251;filled++){
  const id=members[filled%members.length],[start,step]=permutations[id];
  let k;
  do{k=(start+next[id]++*step)%251}while(table[k]);
  table[k]=id;
 }
 return table;
}
function slot(port){
 let h=0x0a4d0064^0x0a4d00c8^(port<<16)^8080;
 h=Math.imul(h^(h>>>16),0x7feb352d);
 h=Math.imul(h^(h>>>15),0x846ca68b);
 return ((h^(h>>>16))>>>0)%251;
}
// Discrete event queue model. All times are in milliseconds.
function simulate(delay){
 const reports=[],finish=[0,0,0],latencies=[];
 for(let tick=0;tick<400;tick++){
  const now=tick*50;
  reports.push(finish.map(end=>Math.max(0,end-now)));
  const reported=reports[Math.max(0,tick-delay/50)];
  const choices=[0,1,2].filter(id=>reported[id]===Math.min(...reported));
  for(let j=0;j<6;j++){
   const at=now+j*50/6,id=choices[j%choices.length];
   finish[id]=Math.max(at,finish[id])+(id===1&&at>=5000?100:20);
   if(at>=5000)latencies.push(finish[id]-at);
  }
 }
 latencies.sort((a,b)=>a-b);
 return {reports,p99:Math.round(latencies[Math.ceil(.99*latencies.length)-1])};
}

if(typeof module!=='undefined' && module.exports)module.exports={maglev,slot,simulate};
else boot();

function boot(){
  const $=id=>document.getElementById(id);
  const colors=['var(--accent)','var(--gold)','#8884df'];
  const legend=(list,format)=>list.map(id=>'<span style="--c:'+colors[id-1]+'">'+format(id)+'</span>').join('');
  const traces={};
  const ids={connection:'flowLab',herd:'herdLab',packet:'packetLab',window:'windowLab'};
  let current;
  function navigate(){
   const name=location.hash.slice(1);
   current=Object.hasOwn(ids,name)?name:'connection';
   for(const [key,id] of Object.entries(ids))$(id).hidden=key!==current;
   document.querySelectorAll('.tabs a').forEach(a=>{
    if(a.hash==='#'+current)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
   });
   document.title=$(ids[current]).querySelector('h1').textContent+' · Dev Shah';
   window.scrollTo(0,0);
  }
  window.addEventListener('hashchange',navigate);
  $('save').onclick=()=>{
   const body=JSON.stringify({model:current,simulated:true,...traces[current]},null,2);
   const url=URL.createObjectURL(new Blob([body],{type:'application/json'}));
   const link=document.createElement('a');link.href=url;link.download=current+'-model.json';
   link.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
  };

  let pool,table,port=49152,pinned,previous;
  function drawFlow(){
   const k=slot(port);
   let changed=0;
   $('slots').innerHTML=table.map((id,i)=>{
    const moved=previous[i]!==id;
    changed+=Number(moved);
    return '<i class="'+(moved?'changed ':'')+(i===k?'active':'')+'" style="--c:'+colors[id-1]+'"></i>';
   }).join('');
   $('members').innerHTML=legend(pool,id=>'B'+id+' · '+table.filter(x=>x===id).length);
   $('slotInfo').textContent='Slot '+k+' / '+changed+' of 251 slots moved ('+(changed/251*100).toFixed(1)+'%)';
   const drained=!pool.includes(pinned);
   $('drain').hidden=!drained&&pool.length===1;
   $('flowResult').textContent=drained?'Your open flow stays on B'+pinned+'. A new flow hashing to this slot goes to B'+table[k]+'.':'Your flow is pinned to B'+pinned+'. It keeps this backend until the connection closes.';
   $('drain').textContent=drained?'Restore B'+pinned:'Drain B'+pinned;
   $('tuple').textContent='10.77.0.100:'+port+' → 10.77.0.200:8080 · TCP';
   traces.connection={port,pool,pinned,slot:k,changed,previous,table};
  }
  function resetPool(){
   pool=[1,2,3];previous=table=maglev(pool);port=49152;pinned=table[slot(port)];drawFlow();
  }
  $('drain').onclick=()=>{
   previous=table;
   pool=pool.includes(pinned)?pool.filter(id=>id!==pinned):[...pool,pinned].sort();
   table=maglev(pool);drawFlow();
  };
  $('newFlow').onclick=()=>{
   port=port===65535?49152:port+1;pinned=table[slot(port)];drawFlow();
  };
  $('resetFlow').onclick=resetPool;
  resetPool();

  const baseline=simulate(0).p99;
  function herd(){
   const delay=+$('delay').value,{reports,p99}=simulate(delay);
   const peak=Math.max(1,...reports.flat());
   $('delayOut').textContent=delay+' ms';
   $('queues').innerHTML=legend([1,2,3],id=>'B'+id)+'<span>peak '+Math.round(peak)+' ms</span>';
   $('chart').innerHTML='<path d="M0 180H600M150 0V180" stroke="var(--muted)" stroke-dasharray="4 6"/>'+
    colors.map((color,id)=>'<polyline fill="none" stroke="'+color+'" stroke-width="2" points="'+reports.map((r,i)=>(i*600/399).toFixed(1)+','+(180-175*r[id]/peak).toFixed(2)).join(' ')+'"/>').join('');
   $('p99').textContent='Simulated p99: '+p99.toLocaleString()+' ms. Fresh reports: '+baseline+' ms.';
   traces.herd={delayMs:delay,sampleMs:50,p99Ms:p99,unfinishedWorkMs:reports};
  }
  $('delay').oninput=herd;
  $('fresh').onclick=()=>{$('delay').value=0;herd()};
  $('stale').onclick=()=>{$('delay').value=1000;herd()};
  herd();

  function loss(recovered=false){
   const lost=+$('drop').value,dups=8-lost;
   const method=dups>=3?'three duplicate ACKs':'a retransmission timeout';
   $('dropOut').textContent=lost+' / 8';
   $('segments').innerHTML=Array.from({length:8},(_,i)=>{
    const n=i+1;
    const state=n===lost?(recovered?'retry':'lost'):n>lost&&!recovered?'held':'';
    return '<span class="'+state+'">'+(state==='lost'?'×':n)+'</span>';
   }).join('');
   const ack=recovered?8001:1+(lost-1)*1000;
   $('ack').textContent='ACK '+ack+' · '+dups+' duplicate ACKs observed';
   $('lossResult').textContent=recovered?'Segment '+lost+' arrived after '+method+'. All 8,000 bytes can now be delivered in order.':
    (lost-1)*1000+' bytes ready, '+dups*1000+' buffered behind the gap. Recovery needs '+method+'.';
   $('recover').textContent=recovered?'Drop it again':'Retransmit';
   $('recover').onclick=()=>loss(!recovered);
   traces.packet={lost,recovered,duplicateAcks:dups,ack,method,segmentBytes:1000};
  }
  $('drop').oninput=()=>loss();
  $('lastLoss').onclick=()=>{$('drop').value=8;loss()};
  loss();

  function flights(){
   const mss=+$('mss').value,bytes=+$('size').value,groups=[];
   let left=bytes,limit=10;
   while(left>0){
    const group=[];
    for(let i=0;i<limit&&left>0;i++){const n=Math.min(left,mss);group.push(n);left-=n}
    groups.push(group);limit*=2;
   }
   $('sizeOut').textContent=bytes.toLocaleString()+' B';
   const scale=Math.max(10,...groups.map(g=>g.length));
   $('flights').innerHTML=groups.map(g=>'<div>'+g.map(n=>'<i style="flex:'+n/mss+' 1 0"></i>').join('')+'<span style="flex:'+Math.max(0,scale-g.reduce((s,n)=>s+n/mss,0))+' 1 0"></span></div>').join('');
   $('sizeResult').textContent='First window: '+(10*mss).toLocaleString()+' B. '+(groups.length===1?'The response fits in one flight.':'This model needs '+groups.length+' flights. '+(bytes-10*mss).toLocaleString()+' bytes must wait for ACKs.');
   traces.window={mss,bytes,flights:groups};
  }
  $('size').oninput=$('mss').onchange=flights;
  $('fit').onclick=()=>{$('size').value=10*$('mss').value;flights()};
  $('over').onclick=()=>{$('size').value=Math.min(36000,+$('size').value+100);flights()};
  flights();
  navigate();
  $('save').hidden=false;
}
