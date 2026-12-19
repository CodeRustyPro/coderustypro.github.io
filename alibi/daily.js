'use strict';
const $=id=>document.getElementById(id);
const today=Math.floor(Date.now()/86400000);
const day=/^#\d+$/.test(location.hash)?Math.min(today,Number(location.hash.slice(1))):today;
const {n,answer,par,alternatives}=puzzle(day,catalog().pools);
const targets=totals(n);
let current=n;
$('date').textContent=new Date(day*86400000).toLocaleDateString('en-US',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})+' UTC';
const slots=[];
for(let i=0;i<16;i++){
 const b=document.createElement('button');
 b.setAttribute('aria-label','Row '+(1+(i>>2))+', column '+(1+i%4)+(i===0?', circled':''));
 b.innerHTML='<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M39 3 51 27 78 31 58 50 62 77 39 64 15 76 20 49 2 30 28 27Z" fill="#ffdb41" stroke="#112962" stroke-width="3" stroke-linejoin="round"/></svg>';
 b.onclick=()=>{current^=1<<i;draw()};
 $('squares').append(b);
 slots.push(b);
 if(i%4===3)$('squares').insertAdjacentHTML('beforeend','<span id="v'+(i>>2)+'"></span>');
}
for(let i=4;i<8;i++)$('squares').insertAdjacentHTML('beforeend','<span id="v'+i+'"></span>');
function draw(reveal=false){
 slots.forEach((b,i)=>{
  const active=Boolean(current&(1<<i)),before=Boolean(n&(1<<i));
  b.setAttribute('aria-pressed',String(active));
  b.dataset.added=active&&!before;
  b.dataset.removed=!active&&before;
 });
 let errors=0;
 totals(current).forEach((v,i)=>{
  const el=$('v'+i);
  el.textContent=v+' / '+targets[i];
  el.setAttribute('aria-label',(i<4?'Row ':'Column ')+(i%4+1)+', '+v+' of '+targets[i]);
  el.className=v===targets[i]?'equal':'mismatch';
  if(v!==targets[i])errors++;
 });
 const flipped=(current^n)&1,won=flipped&&!errors;
 const removed=count(n&~current),added=count(current&~n);
 $('score').textContent=removed+' removed · '+added+' added';
 $('advance').hidden=!won||day===0;
 $('result').textContent=won?(reveal?'One shortest solution.':added===par?'Solved in the fewest moves.':'That works. Can you use fewer stars?'):!flipped?((n&1)?'Empty the circled square.':'Fill the circled square.'):errors+' total'+(errors===1?' needs':'s need')+' fixing.';
 $('message').textContent=won?'You moved '+added+' stars. The minimum is '+par+'. '+(alternatives===1?'Only one board reverses the corner.':alternatives+' boards reverse the corner with those totals.'):current===n?'One move takes a star from one square to another.':'Crosses mark removed stars. Match every count and keep the corner flipped.';
}
$('reset').onclick=()=>{current=n;draw()};
$('hint').onclick=()=>{$('message').textContent='You can do it in '+par+' moves. Undo a change in one row with the opposite change in that same row. Then follow the column that’s out of balance.'};
$('show').onclick=()=>{current=answer;draw(true)};
$('advance').onclick=()=>location.hash=String(day-1);
addEventListener('hashchange',()=>location.reload());
draw();
$('share').onclick=async()=>{
 const link=location.origin+location.pathname+'#'+day;
 try{
  await navigator.clipboard.writeText(link);
  $('share').textContent='Link copied';
  setTimeout(()=>$('share').textContent='Copy puzzle link',1800);
 }catch{window.prompt('Copy the puzzle link',link)}
};
