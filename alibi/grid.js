'use strict';
// Bit zero is the top left. Each clue is a row or column population count.
const count4=Array.from({length:16},(_,n)=>n.toString(2).split('1').length-1);
const count=n=>count4[n&15]+count4[n>>4&15]+count4[n>>8&15]+count4[n>>12];
function totals(n){
 const counts=[];
 for(let i=0;i<4;i++) counts.push(count4[(n>>(4*i))&15]);
 for(let j=0;j<4;j++) counts.push(count(n&(0x1111<<j)));
 return counts;
}
function catalog(){
 const groups=new Map();
 for(let n=0;n<65536;n++){
  const key=totals(n).join('');
  if(!groups.has(key))groups.set(key,[[],[]]);
  groups.get(key)[n&1].push(n);
 }
 const pools=[[],[],[],[],[]];
 for(const pair of groups.values()){
  if(!pair[0].length||!pair[1].length)continue;
  for(const group of pair)for(const n of group){
   let moves=17,answer;
   for(const m of pair[1-(n&1)]){
    const d=count(n^m);
    if(d<moves){moves=d;answer=m}
   }
   pools[moves/2].push({n,answer,par:moves/2,alternatives:pair[1-(n&1)].length});
  }
 }
 return {pools,views:groups.size};
}
// Fixed UTC calendar. Each difficulty cycles through its pool independently.
function puzzle(day,pools){
 const level=[3,2,3,4,3,2,3][day%7],pool=pools[level];
 const week=Math.floor(day/7),slot=day%7;
 const turn=level===4?week:level===2?week*2+(slot===5?1:0):week*4+Math.floor(slot/2);
 return pool[(turn*101+37)%pool.length];
}
if(typeof module!=='undefined')module.exports={catalog,totals,count,puzzle};
