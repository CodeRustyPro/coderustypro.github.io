'use strict';
const $=id=>document.getElementById(id);
const abc='ABCD', pad=n=>String(n).padStart(2,'0');
let cases,c,phase,tries,solved=[],keymap=[];
try{solved=JSON.parse(localStorage.getItem('alibi:solved:v1'))||[]}catch{}
if(!Array.isArray(solved))solved=[];
const pen=(x,y,s,transform='')=>`<text text-anchor="middle" x="${x}" y="${y}" transform="${transform}">${s}</text>`;
const lines=d=>'<path d="'+d+'"/>';
const drawing=body=>'<svg class="drawing" viewBox="0 0 460 446" aria-hidden="true"><g class="sketch">'+body+'</g></svg>';
function laptop(x,y,face,angle){
 return `<g transform="translate(${x} ${y}) rotate(${angle})">
 <path d="M-48 20 -47 -37Q-47 -42 -41 -42L40 -41Q47 -41 47 -36L48 20L62 36Q61 42 54 42L-55 41Q-62 41 -62 35Z" fill="#fffefa"/>
 <path d="M-41 -34 41 -34 41 14 -41 14ZM-48 20H48M-61 36 61 37M-13 36 -10 31H10L13 36"/>
 <path class="fine" d="M-41 24H40M-44 28H43M-36 23l-2 6m11 -6 -2 6m11 -6 -2 6m11 -6 -1 6m10 -6v6m9 -6 1 6m10 -6 1 6m9 -6 1 6m8 -6 2 6"/>
 <g transform="translate(0 -7)">${face}</g></g>`;
}
const eyes='<g class="dark"><ellipse cx="-8" cy="-6" rx="2.7" ry="5.3"/><ellipse cx="9" cy="-6" rx="2.7" ry="5.3"/></g>';
const faceA=eyes+lines('M-8 5Q0 16 9 5');
const faceB=lines('M-20 -5q6 9 13 0m13 0q6 9 13 0M-5 9h10M-19 -14l10 2m18 0 10 -2');
// Let the player try the same action against both recorded outcomes.
function startCoffee(){
 progress();
 $('game').className='coffee intro';
 $('decision').textContent='';
 $('stage').textContent='The coffee shop';
 $('desk').innerHTML='<img class="mascot" src="alibi/latte.svg" alt="">';
 setQuestion('');
 answerOptions([],null);
 $('feedback').textContent='';
 next('Order a latte',placeOrder);
 $('controls').insertAdjacentHTML('beforeend','<small>Just a game. No real purchase.</small>');
}
function placeOrder(){
 $('game').className='coffee lost';
 $('decision').textContent='Connection lost. The café may or may not have saved order 42. The barista makes one latte per order number.';
 $('stage').textContent='Order #42';
 $('title').textContent='Connection lost.';
 $('story').innerHTML='<p>Your phone went offline just after you tapped. The café might have saved your order, but you never got a reply.</p><p>You’re back online. The barista makes <b>one latte per order number</b>.</p>';
 $('desk').innerHTML='<div class="slip"><div class="ticketHead">ALIBI CAFÉ</div><div class="ticketLine"><span>Order #42</span><span>To go</span></div><div class="ticketLine"><b>1 × Latte</b><span>Regular</span></div><div class="stamp">No confirmation</div></div>';
 $('controls').replaceChildren();
 setQuestion('How do you get exactly one latte?');
 answerOptions(c.policies.map(p=>p[0]),tryOrder);
 focusWork();
}
function tryOrder(index){
 const counts=cups(c,index);
 const ok=counts.every(n=>n===1);
 const captions=['If #42 was missing','If #42 was saved'];
 const outcomes=counts.map((n,i)=>{
  const image='<img src="alibi/latte.svg" alt="">';
  return '<div class="outcome"><div><span>'+captions[i]+'</span><strong class="'+(n===1?'good':'bad')+'">'+(n===0?'No coffee':n===1?'1 latte':'2 lattes')+'</strong></div><div class="cups">'+(n?image.repeat(n):'<span aria-hidden="true">∅</span>')+'</div></div>';
 });
 $('game').className='coffee result';
 const label=c.policies[index][0];
 $('desk').innerHTML='<div class="slip"><div class="ticketHead">ALIBI CAFÉ</div><div class="ticketLine"><b>'+label+'</b></div>'+outcomes.join('')+'</div>';
 $('decision').textContent=label+'. '+captions.map((caption,i)=>caption+', '+counts[i]+' '+(counts[i]===1?'latte':'lattes')).join('. ');
 $('stage').textContent=ok?'Case closed':'Try again';
 $('title').textContent=ok?'One either way.':index===0?'You might get none.':'You might get two.';
 $('story').innerHTML='<p>'+[
  'The connection could have dropped <b>before the café got #42</b>. If you wait, nobody makes your coffee.',
  'The café could have saved <b>#42</b> before the connection dropped. A new order gets number <b>#43</b>. Now the barista makes both.',
  'If #42 was missing, the café adds it. If #42 was already there, the café ignores the repeat. You get <b>one latte</b> in both cases.'
 ][index]+'</p>';
 if(ok){
  saveSolved();
  answerOptions([],null);
  setQuestion('Why did that work?');
  $('feedback').innerHTML='<p>A missing reply leaves you guessing. Reusing the order number makes it safe to try again. Engineers call this <b>idempotency</b>.</p><p><a href="'+c.source+'">'+c.note+' →</a></p>';
  offerNext();
 }else{
  setQuestion('What else could you try?');
  keymap[index].disabled=true;
  keymap[index].classList.add('wrong');
 }
 focusWork();
}

function clock(x,time){
 const hand=time===1?'M0 0 6 -51':'M0 0 36 -40';
 return `<g transform="translate(${x} 122)"><circle r="62"/><circle r="66" stroke-width="1.5"/>${Array.from({length:12},(_,i)=>'<path d="M0 -61v6" transform="rotate('+i*30+')"/>').join('')}<path d="M0 -33V0M0 0V-46" stroke-width="5"/><path d="${hand}" stroke-width="1.8"/><circle class="dark" r="4"/></g>`;
}
function art(id){
 const box=(x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#fffefa"/>`;
 switch(id){
 case'clock':return clock(135,1)+clock(324,7);
 case'pulse':return laptop(103,130,faceB,-4)+lines('M173 125h16l8 -16 9 30 10 -64 12 80 9 -30h14m13 0h3m11 0h4m12 0h3m13 0h4m13 0h3m13 0h4')+pen(375,130,'?');
 case'ticket':return '<g transform="rotate(-7 230 123)"><path d="M104 64h252v39a18 18 0 0 0 0 36v39H104v-39a18 18 0 0 0 0-36Z" fill="#fffefa"/><path d="M281 64v112" stroke-dasharray="6 6"/>'+pen(193,115,'ADMIT ONE')+pen(193,151,'seat 12')+lines('M299 91v52m6 -52v52m10 -52v52m4 -52v52m6 -52v52m7 -52v52')+'</g>';
 case'packet':return laptop(92,120,faceA,-2)+box(206,89,57,58)+box(339,76,69,82)+lines('M158 116h45m-10 -8 10 8 -10 8M269 116h24m26 0h16m-11 -8 11 8 -11 8M224 106l19 22m0 -22 -19 22m115 -29h29m-29 17h29m-29 17h29')+pen(306,120,'?');
 case'average':return lines('M103 60v114h264M118 65h5m-5 35h5m-5 35h5')+'<path d="M104 117H361" stroke-dasharray="7 7"/>'+pen(68,124,'4 ms')+pen(162,104,'?')+pen(231,104,'?')+pen(300,104,'?')+pen(164,202,'A')+pen(230,202,'B')+pen(300,202,'C');
 case'queue':return box(182,48,91,74)+box(142,89,173,78)+box(175,129,107,58)+lines('M165 106h13m10 0h11m-9 39h70m-70 13h51m-51 13h54M322 67l13 -14m-8 28 20 -5m-16 17 15 6')+pen(230,79,'?');
 }
}
function board(){
 $('desk').innerHTML='<div class="paper">'+drawing(art(c.art))+'<div class="sheetCopy">'+c.facts.map(([k,v])=>'<div class="'+(v.length>18?'long':'')+'"><span>'+k+'</span><b>'+v+'</b></div>').join('')+'</div></div><div class="scribble">From the case file</div>';
}
function start(){
 if(['#last-byte','#journey'].includes(location.hash)){
  location.replace('dev.html'+location.search+location.hash);
  return;
 }
 const id=location.hash==='#star'?'coffee':location.hash.slice(1);
 c=cases.find(k=>k.id===id)||cases[0];
 $('game').className=c.id==='coffee'?'coffee':'';
 $('desk').setAttribute('aria-label',c.id==='coffee'?'Café order':'Case evidence');
 document.title=c.title+' · Alibi by Dev Shah';
 $('serial').textContent='Case '+pad(cases.indexOf(c)+1)+' / '+pad(cases.length);
 $('title').textContent=c.title;
 $('story').innerHTML='<p>'+c.story+'</p>'+(c.clue?'<p>'+c.clue+'</p>':'');
 phase=0;tries=0;
 if(c.id==='coffee')startCoffee();
 else render(false);
 window.scrollTo(0,0);
}
function setQuestion(text){$('question').textContent=text}
function answerOptions(list,fn){
 $('answers').replaceChildren();keymap=[];
 list.forEach((name,i)=>{
  const el=document.createElement('button');
  el.className='option';el.innerHTML='<span class="key" aria-hidden="true">'+abc[i]+'</span><span>'+name+'</span><span class="arrow" aria-hidden="true">→</span>';
  el.onclick=()=>fn(i,el);
  $('answers').append(el);keymap.push(el);
 });
}
function next(name,fn){
 const button=document.createElement('button');
 button.className='action';button.innerHTML=name+' <span aria-hidden="true">→</span>';
 button.onclick=fn;$('controls').replaceChildren(button);
}
function advance(){phase++;render(true)}
function focusWork(){
 $('question').focus({preventScroll:true});
 requestAnimationFrame(()=>{
  const rect=$('work').getBoundingClientRect();
  if(rect.bottom>innerHeight-12||rect.top<0)$('work').scrollIntoView({block:'end'});
 });
}
function wrong(el,msg){
 tries++;el.classList.add('wrong');el.disabled=true;
 $('feedback').innerHTML='<div class="error">'+msg+'</div>';
 if($('feedback').getBoundingClientRect().bottom>innerHeight)$('feedback').scrollIntoView({block:'nearest'});
}
function summary(title,msg,cta){
 setQuestion(title);answerOptions([],null);
 $('feedback').innerHTML=msg;
 next(cta,advance);focusWork();
}
function respond(index){
 const right=verdict(c.rows,c.truth);
 if(right!==index)tries++;
 phase=1;
 board();
 $('stage').textContent='The proof';
 let records=c.rows.length<=2 ? c.rows : right===2?[c.rows.find(c.truth),c.rows.find(r=>!c.truth(r))]:[];
 const rows=records.map((r,i)=>'<div class="data"><b>Run '+(i+1)+'</b> · '+c.describe(r)+'</div>').join('');
 const title=right===2?'Both histories fit.':right===0?'The edit came first.':'Leo missed the seat.';
 summary((right===index?'Correct. ':'')+title,'<p>'+c.explain+'</p><div style="margin-top:12px">'+rows+'</div>',c.numeric?'Check the timing':'Choose a measurement');
}
function probe(i,el){
 const result=testProbe(c,i);
 if(!result.ok){
  const msg=c.numeric?'Check the extreme offsets. '+c.describe(result.example):
   'Same reading ('+result.key+'), different answers. '+result.pair.map(c.describe).join(' ');
  return wrong(el,msg);
 }
 phase=3;
 summary(c.numeric?'Two seconds apart.':'That settles it.',c.lesson,'Find a safe fix');
}
function applyPolicy(i,el){
 const bad=failure(c,i);
 if(bad){
  if(c.numericPolicy){
   const gap=c.numericPolicy[i][1],actual=gap+(bad.lock-7)-(bad.edit-1);
   return wrong(el,'With a displayed gap of '+gap+' seconds, the edit can happen '+(bad.edit-1)+' seconds later than shown and the lock '+(7-bad.lock)+' seconds earlier. '+(actual===0?'They tie.':'The order reverses.'));
  }
  return wrong(el,c.describe(bad)+' '+c.policies[i][2]);
 }
 phase=5;
 saveSolved();
 render(true);
}
function saveSolved(){
 solved=Array.from(new Set([...solved,c.id]));
 try{localStorage.setItem('alibi:solved:v1',JSON.stringify(solved))}catch{}
 progress();
}
function progress(){
 $('progress').textContent=solved.length?solved.length+'/'+cases.length:'';
}
function offerNext(){
 const remaining=cases.slice(cases.indexOf(c)+1).concat(cases).find(k=>!solved.includes(k.id));
 if(remaining)next('Next case · '+remaining.title,()=>location.hash=remaining.id);
 else next('All seven solved · Play the daily grid',()=>location.href='daily.html');
}
function render(focus){
 $('answers').replaceChildren();$('feedback').textContent='';$('controls').replaceChildren();keymap=[];
 progress();
 board();
 if(phase===0){
  $('stage').textContent='The verdict';setQuestion(c.question);
  answerOptions(c.choices,respond);
 }else if(phase===2){
  $('stage').textContent='The evidence';setQuestion(c.probe);
  answerOptions((c.probes||c.numeric).map(o=>o[0]),probe);
 }else if(phase===4){
  $('stage').textContent='The fix';setQuestion(c.task);
  answerOptions((c.policies||c.numericPolicy).map(o=>o[0]),applyPolicy);
 }else if(phase===5){
  $('stage').textContent='Case closed';
  setQuestion(tries?'Case closed.':'Solved on the first try.');
  $('feedback').innerHTML='<p>'+c.takeaway+'</p><p class="runTitle">'+(c.source?'<a href="'+c.source+'">'+c.note+' →</a>':c.rows.length+' modeled histories checked')+'</p>';
  offerNext();
 }
 if(focus)focusWork();
}
function modal(title,body){
 $('dialogTitle').textContent=title;$('contents').innerHTML=body;
 $('popup').showModal();
}
function openBook(){
 modal('Casebook',cases.map((item,i)=>'<a class="caseLink" href="#'+item.id+'"><small>'+pad(i+1)+'</small><span>'+item.title+(solved.includes(item.id)?' ✓':'')+'</span><em>'+item.topic+'</em></a>').join('')+'<p><a href="daily.html">Daily grid · 4 × 4 →</a></p><p><a href="research.html">Read the research notes →</a></p>');
 document.querySelectorAll('.caseLink').forEach(a=>a.onclick=()=>{$('popup').close();if(location.hash===a.hash)start()});
}
$('rules').onclick=()=>modal('How to play','<p>Start by ordering a pretend latte. When the connection drops, pick what to do next. The game tries your choice twice, once if the café got your order and once if it didn’t. Can you get one latte either way?</p><p>In the other six stories you’ll work out what happened, choose a clue, then find a fix. If two explanations fit, you can say so.</p><p>Tap a choice or use A, B or C. This browser remembers solved cases. The daily grid is a separate puzzle.</p><p><a href="research.html">Behind the game</a> · <a href="dev.html">More from Dev</a></p>');
$('close').onclick=()=>$('popup').close();
$('popup').onclick=e=>{if(e.target===$('popup')){
 const r=e.target.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close();
}};
$('share').onclick=async()=>{
 const url=location.origin+location.pathname+'#'+c.id;
 try{await navigator.clipboard.writeText(url);$('share').textContent='Link copied';setTimeout(()=>$('share').textContent='Copy case link',1800)}
 catch{modal('Share this case','<p>Copy this link</p><input id="copy" readonly style="width:100%">');$('copy').value=url;$('copy').select()}
};
document.addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey||e.ctrlKey||e.repeat||$('popup').open)return;
 keymap[abc.indexOf(e.key.toUpperCase())]?.click();
});
fetch('alibi/data/runs.json').then(r=>r.json()).then(data=>{
 cases=buildCases(data);
 solved=cases.filter(item=>solved.includes(item.id)).map(item=>item.id);
 $('book').onclick=openBook;$('again').onclick=start;
 addEventListener('hashchange',start);start();
}).catch(()=>{$('feedback').innerHTML='Could not load the runs. <a href="./">Reload</a> or <a href="research.html">read the evidence</a>.'});
