'use strict';
const $=id=>document.getElementById(id);
const abc='ABCD', pad=n=>String(n).padStart(2,'0');
let cases,c,phase,marks,run,tries,solved=[],keymap=[];
try{solved=JSON.parse(localStorage.getItem('alibi:solved:v1'))||[]}catch{}
if(!Array.isArray(solved))solved=[];
const names=['West phone, you','West laptop','East phone','East laptop'];
const star='<svg class="token" viewBox="0 0 80 80" aria-hidden="true"><path d="M39 3 51 27 78 31 58 50 62 77 39 64 15 76 20 49 2 30 28 27Z" fill="#ffdb41" stroke="#112962" stroke-width="3" stroke-linejoin="round"/></svg>';
const pen=(x,y,s,transform='')=>`<text text-anchor="middle" x="${x}" y="${y}" transform="${transform}">${s}</text>`;
const lines=d=>'<path d="'+d+'"/>';
const drawing=body=>'<svg class="drawing" viewBox="0 0 460 446" aria-hidden="true"><g class="sketch">'+body+'</g></svg>';
function phone(x,y,face,angle){
 return `<g transform="translate(${x} ${y}) rotate(${angle})">
 <path d="M-26 -43Q-26 -49 -19 -49L20 -49Q27 -49 27 -42L27 41Q27 49 20 49L-18 49Q-26 49 -26 42Z" fill="#fffefa"/>
 <path d="M-23 47Q-21 52 -17 52H21Q31 52 31 44L30 -40Q30 -46 24 -48M-21 -37L21 -37 21 34 -21 34ZM-6 -43h11M-29 -32v10M-29 -15v9M30 -21v15"/>
 <circle cx="0" cy="41.5" r="3.2" stroke-width="1.9"/>
 ${face}</g>`;
}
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
const faceC=lines('M-14 -6q4 -8 8 0m11 0 9 -3M-5 7q5 5 10 -1');
const faceD=eyes+'<circle cx="-10" cy="-5" r="10"/><circle cx="11" cy="-5" r="10"/>'+lines('M-22 -7h-8m52 0h8M-5 13q5 -6 11 0');
function starBoard(){
 let svg=drawing(
  '<path d="M95 83Q234 85 410 81M94 236Q254 232 407 235M248 76Q244 208 247 392M96 390Q292 386 408 389M96 81 94 391M408 80Q405 249 408 388" stroke-width="2.25"/>'+
  pen(168,64,'Phone','rotate(-3 168 64)')+pen(326,64,'Laptop','rotate(2 326 64)')+
  pen(52,161,'West','rotate(-5 52 161)')+pen(52,315,'East','rotate(-4 52 315)')+
  phone(172,153,faceA,-6)+laptop(329,158,faceB,3)+phone(170,311,faceC,4)+laptop(327,311,faceD,-3)+
  '<path d="M97 113q10 16 35 16m-10 -8 10 8 -9 7M145 208l-16 6m62 -6 11 3m-55 1 -7 6" stroke-width="2.5"/>'+
  pen(76,111,'you','rotate(-10 76 111)')+
  '<path class="fine" d="M145 418q72 4 139 -2" />'+pen(222,415,'2 stars saved','rotate(-2 222 415)'));
 const interactive=phase===0;
 const squares=names.map((label,i)=>`<button class="device" aria-label="${label}" aria-pressed="false" ${interactive?'':'disabled'}>${star}</button>`).join('');
 $('desk').innerHTML='<div class="paper">'+svg+squares+'</div><div id="under" class="scribble" aria-live="polite"></div>';
 const buttons=[...document.querySelectorAll('.device')];
 function update(){
  buttons.forEach((el,i)=>el.setAttribute('aria-pressed',String(marks.includes(abc[i]))));
  if(!interactive)return;
  const match=c.rows.some(r=>r.committed===marks.slice().sort().join(''));
  $('under').textContent=marks.length===0?'Tap two devices to try a theory.':marks.length===1?'Place one more star.':match?'That fits the evidence.':'Check the rows and columns.';
 }
 buttons.forEach((el,i)=>el.onclick=()=>{
  const letter=abc[i];
  if(marks.includes(letter))marks=marks.filter(x=>x!==letter);
  else{if(marks.length===2)marks.shift();marks.push(letter)}
  update();
 });
 if(!interactive)marks=c.rows[run].committed.split('');
 update();
 if(!interactive){
  $('under').className='steer';
  $('under').innerHTML='<span>Run '+(run+1)+' / 2 · '+(c.rows[run].stop?'yours saved':'yours lost')+'</span><button>Flip runs ⇄</button>';
  $('under').querySelector('button').onclick=()=>{run=1-run;starBoard();$('under').querySelector('button').focus({preventScroll:true})};
 }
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
 if(c.id==='star')return starBoard();
 $('desk').innerHTML='<div class="paper">'+drawing(art(c.art))+'<div class="sheetCopy">'+c.facts.map(([k,v])=>'<div class="'+(v.length>18?'long':'')+'"><span>'+k+'</span><b>'+v+'</b></div>').join('')+'</div></div><div class="scribble">From the case file</div>';
}
function start(){
 c=cases.find(k=>k.id===location.hash.slice(1))||cases[0];
 document.title=c.title+' · Alibi by Dev Shah';
 $('serial').textContent='Case '+pad(cases.indexOf(c)+1)+' / '+pad(cases.length);
 $('title').textContent=c.title;
 $('story').innerHTML='<p>'+c.story+'</p><p>'+c.clue+'</p>';
 phase=0;tries=0;run=0;marks=[];
 render(false);window.scrollTo(0,0);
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
 if(c.id==='star')run=index===0?1:0;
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
 solved=Array.from(new Set([...solved,c.id]));
 try{localStorage.setItem('alibi:solved:v1',JSON.stringify(solved))}catch{}
 render(true);
}
function render(focus){
 $('answers').replaceChildren();$('feedback').textContent='';$('controls').replaceChildren();keymap=[];
 $('progress').textContent=solved.length?solved.length+'/'+cases.length:'';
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
  const remaining=cases.slice(cases.indexOf(c)+1).concat(cases).find(k=>!solved.includes(k.id));
  if(remaining)next('Next case · '+remaining.title,()=>location.hash=remaining.id);
  else next("All seven solved · Play the daily grid",()=>location.href="daily.html");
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
$('rules').onclick=()=>modal('How to play','<p>There’s no secret answer to guess. A verdict has to hold in every history that fits the evidence.</p><ol><li><b>Make a call.</b> If two different answers fit, say so. In case 1 you can tap the devices to test a theory.</li><li><b>Test it.</b> Pick a measurement that resolves the uncertainty, or prove the tightest bound.</li><li><b>Fix it.</b> Your action must work in every original history. If it fails, you’ll see a counterexample.</li></ol><p>Use A, B or C to choose. Solved cases stay in this browser. The first case uses recorded executions. The other six are small, finite models.</p><p><a href="research.html">Behind the game</a> · <a href="dev.html">More from Dev</a></p>');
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
 $('book').onclick=openBook;$('again').onclick=start;
 addEventListener('hashchange',start);start();
}).catch(()=>{$('feedback').innerHTML='Could not load the runs. <a href="./">Reload</a> or <a href="research.html">read the evidence</a>.'});
