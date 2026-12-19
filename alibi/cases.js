// A case is a finite set of possible histories. Each test is an observation
// function. Its partitions must be unanimous about the target in every branch.
function buildCases(recording) {
  const stars = recording.cases.filter(r=>r.view.total===2 &&
    r.view.west===1 && r.view.phone===1).reverse();
  const times=[];
  for(let x=-2;x<=2;x++)for(let y=-2;y<=2;y++)times.push({edit:1+x,lock:7+y});
  const latency=[];
  for(let a=1;a<10;a++)for(let b=1;b<10;b++) {
    const c=12-a-b;
    if(c>=1&&c<=9)latency.push([a,b,c]);
  }
  const receipt = r=>r.committed.includes('A');
  const bit = n=>n?'Yes':'No';
  return [
   {
    id:'star',title:'The missing star',topic:'Databases',art:'star',
    story:'Four people star a project. The server crashes before anyone gets a reply. When it comes back, only <b>two stars</b> are saved.',
    clue:'One came from each region. One came from each device type. You’re the <b>West phone</b>.',
    question:'Did your star count?',choices:['Yes, mine counted','No, mine was lost','There’s no way to tell'],
    rows:stars,truth:receipt,
    describe:r=>r.stop?'West phone (you) and East laptop saved.':'West laptop and East phone saved.',
    explain:'Both diagonals fit. The totals tell you how many stars came from each region and each device, but lose the link between them.',
    probe:'Which extra count always tells you whether your star survived?',
    probes:[['Connections that closed',r=>r.replies.length],['Stars from East laptops',r=>Number(r.committed.includes('D'))],['Stars that were lost',r=>4-r.view.total]],
    lesson:'If the East laptop made it, the other star must be the West phone. One extra bit separates the two runs.',
    task:'You want exactly one star from you. Each request ID can be saved only once. Your original ID was A. The next attempt will finish.',
    policies:[['Leave it alone',r=>r.stop===1,'Your star is still missing.'],['Retry with a fresh ID',r=>r.retry_new===1,'You now have two stars.'],['Retry with ID A',r=>r.retry_same===1]],
    takeaway:'The database accepts A once. Retrying with A fills in a missing star without duplicating one that survived. You can fix both histories without knowing which happened.',
    note:'Recorded HTTP + SQLite runs', source:'research.html#experiment'
   },{
    id:'clock',title:'The midnight edit',topic:'Clock skew',art:'clock',
    story:'Two machines log an edit and a lock. Their clocks can each be up to <b>two seconds fast or slow</b>, independently.',
    clue:'Both logs use the same date and time zone. Clock errors are whole seconds.',
    question:'Which event happened first?',choices:['Yes, the edit came first','No, the lock came first','Either order is possible'],
    rows:times,truth:r=>r.edit<r.lock,
    describe:r=>'Edit at '+r.edit+' s, lock at '+r.lock+' s relative to midnight.',
    facts:[['Edit clock','00:00:01'],['Lock clock','00:00:07'],['Max error','± 2 s each']],
    explain:'The latest possible edit is 00:00:03. The earliest lock is 00:00:05. Even the worst pair of clocks leaves a gap.',
    probe:'What is the smallest possible gap between the two events?',
    numeric:[['2 seconds',2],['4 seconds',4],['6 seconds',6]],value:r=>r.lock-r.edit,reduce:'min',
    lesson:'The six-second gap can shrink by four seconds if the clocks err in opposite directions.',
    task:'You need a rule for future logs with the same clock bound. When is the real order guaranteed to match the displayed order? Choose the smallest safe gap in whole seconds.',
    numericPolicy:[['3 seconds',3],['4 seconds',4],['5 seconds',5]],pass:(r,v)=>v+(r.lock-7)-(r.edit-1)>0,
    takeaway:'The two errors can erase four seconds. A five-second gap leaves at least one second of separation.'
   },{
    id:'pulse',title:'Dead air',topic:'Failure detection',art:'pulse',
    story:'An editor holds the only write lease. After three heartbeats go missing, a standby wants to take over.',
    clue:'Either the editor stopped or the heartbeat link broke. A running editor keeps writing to storage even when its heartbeats disappear.',
    question:'Has the editor stopped?',choices:['Yes, it stopped','No, it’s running','The monitor can’t tell'],
    facts:[['Last heartbeat','12:00:00'],['Heartbeat interval','1 second'],['Missed signals','3']],
    rows:[{alive:false},{alive:true}],truth:r=>!r.alive,
    describe:r=>r.alive?'The editor keeps writing. Its heartbeat link is down.':'The editor crashed after the last heartbeat.',
    explain:'Both failures produce the same silence. Even a longer silence is possible in either case.',
    probe:'The state stays fixed. What would always distinguish the two failures?',
    probes:[['Count missed beats so far',()=>3],['Listen for another heartbeat',()=> 'Silence'],['Read the host’s process table directly',r=>r.alive?'Running':'Stopped']],
    lesson:'A trusted host observation bypasses the failed link. It answers the question at the time of the check.',
    task:'The standby must start writing, and the old editor must be unable to write. Storage can atomically replace the one accepted lease token. What works even if the old editor is still alive?',
    policies:[['Start with the same token',r=>!r.alive,'Both editors can still write.'],['Replace the token, then start',()=>true],['Wait for another heartbeat',()=>false,'No heartbeat ever arrives.']],
    takeaway:'Storage rejects the old token on every write. That enforcement lets the standby proceed even when the monitor cannot tell why the old editor went silent.'
   },{
    id:'ticket',title:'The last seat',topic:'Concurrency',art:'ticket',
    story:'Maya and Leo both see one ticket left. Each tries to buy it. The seller processes them in a single line and can sell the ticket only once.',
    clue:'A request either goes missing or gets a final decision of sold or rejected. The final receipt for Maya says <b>sold</b>. Leo never gets a reply.',
    facts:[['Inventory','1 seat'],['Maya','Sold'],['Leo','No reply']],
    question:'Did Leo buy the seat?',choices:['Yes, Leo got it','No, Leo missed it','There isn’t enough evidence'],
    rows:[{lost:'before'},{lost:'after'}],truth:()=>false,
    describe:r=>r.lost==='before'?'Maya bought it. Leo’s request never arrived.':'Maya bought it. Leo’s rejection was lost.',
    explain:'One seat and a final sale to Maya exclude a sale to Leo. You can know the outcome without knowing where his message went.',
    probe:'Which observation tells you whether Leo’s request reached the seller? Assume the seller records every arrival.',
    probes:[['Count remaining seats',()=>0],['Look up Leo in the arrival log',r=>bit(r.lost==='after')],['Check Maya’s receipt',()=> 'Sold']],probeTarget:r=>r.lost==='after',
    lesson:'The arrival log separates a missing request from a missing rejection. Inventory alone cannot do that.',
    task:'You must tell Leo the result without claiming more than the evidence establishes. What can you safely say?',
    policies:[['Your request never arrived',r=>r.lost==='before','The seller rejected it.'],['You didn’t get the ticket',()=>true],['Your rejection got lost',r=>r.lost==='after','There was no rejection to lose.']],
    takeaway:'A missing response leaves the path uncertain. The single-seat rule still settles ownership.'
   },{
    id:'packet',title:'The phantom packet',topic:'Networking',art:'packet',
    story:'A client sends one datagram through a relay. The server echoes it once if it arrives. Exactly <b>one of four hops</b> drops a packet. The client receives nothing.',
    clue:'The relay logs the outbound request before forwarding it. There is no record of the reply at the relay. Both relay logs are reliable.',
    facts:[['Route','Client → Relay → Server'],['Request at relay','Seen'],['Reply at relay','Missing']],
    question:'Did the server see the request?',choices:['Yes, it arrived','No, it never reached the server','Both are possible'],
    rows:[{drop:2},{drop:3}],truth:r=>r.drop===3,
    describe:r=>r.drop===2?'The request was lost between relay and server.':'The server echoed the packet. Its reply never reached the relay.',
    explain:'The relay saw the request in both cases. Its missing reply only narrows the loss to the two hops next to the server.',
    probe:'Which additional observation locates the loss?',
    probes:[['Count sends at the client',()=>1],['Check the server’s receive log',r=>r.drop===3?'Seen':'Absent'],['Count returns at the client',()=>0]],
    lesson:'A receive log at the server covers the endpoint between the two possible losses.',
    task:'The same route still has one broken direction. You can bypass the relay with a reliable direct path. Which reroute guarantees a round trip?',
    policies:[['Bypass it on the request only',r=>r.drop===2,'The return hop still drops the echo.'],['Bypass it on the reply only',r=>r.drop===3,'The request still gets lost.'],['Bypass it in both directions',()=>true]],
    takeaway:'A working request path alone cannot force a reply to arrive. The direct round trip covers both possible losses.'
   },{
    id:'average',title:'The good average',topic:'Latency',art:'average',
    story:'Three requests took an average of <b>4 ms</b>. Each took a whole number of milliseconds between 1 and 9. Only the average was recorded.',
    clue:'The service promises that every request finishes within 6 ms. A request taking exactly 6 ms is on time.',
    facts:[['Requests','3'],['Mean','4 ms'],['Deadline','6 ms']],
    question:'Did every request finish on time?',choices:['Yes, all three were on time','No, at least one was late','The mean can’t tell us'],
    rows:latency,truth:r=>Math.max(...r)<=6,describe:r=>'Requests took '+r.join(', ')+' ms. Mean 4 ms.',
    explain:'The same total of 12 ms can be shared evenly or concentrated in one slow request.',
    probe:'Which single measurement would always settle the question?',
    probes:[['The slowest request',r=>Math.max(...r)],['The first request',r=>r[0]],['The fastest request',r=>Math.min(...r)]],
    lesson:'Compare the maximum with the deadline. Neither a single sample nor the minimum covers the whole batch.',
    task:'For every possible batch, raise an alert exactly when at least one request is late.',
    policies:[['Alert when the mean exceeds 6 ms',r=>Math.max(...r)<=6,'The mean hides a late request.'],['Alert when any request exceeds 6 ms',()=>true],['Alert when any request reaches 6 ms',r=>Math.max(...r)!==6,'A 6 ms maximum is still on time.']],
    takeaway:'An average answers a question about the whole batch. A promise about every request needs a measurement that catches even one violation.'
   },{
    id:'queue',title:'The empty queue',topic:'Delivery guarantees',art:'queue',
    story:'A print shop queues two jobs. A worker removes each job before it prints. Power fails, leaving an empty queue and exactly one finished print.',
    clue:'Only your poster and a flyer were queued. The printer can list finished job IDs, but you have not checked the list. Nothing is in flight.',
    facts:[['Jobs submitted','2'],['Jobs waiting','0'],['Prints finished','1']],
    question:'Was your poster printed?',choices:['Yes, it printed','No, the flyer printed','Either job could have printed'],
    rows:[{printed:'poster'},{printed:'flyer'}],truth:r=>r.printed==='poster',
    describe:r=>'The '+r.printed+' printed. The other job was removed and lost.',
    explain:'An empty queue proves both items were taken. It says nothing about which job survived the power cut.',
    probe:'Which record settles it?',
    probes:[['Count jobs taken by the worker',()=>2],['Read the printer’s finished IDs',r=>r.printed],['Read the queue length',()=>0]],
    lesson:'The printer can confirm the physical result. The queue only knows about the handoff.',
    task:'The printer now works reliably. It prints every submission, including repeats. Finish both jobs exactly once.',
    policies:[['Resend both jobs',()=>false,'The completed job prints twice.'],['Resend the poster',r=>r.printed==='flyer','You duplicate the poster and lose the flyer.'],['Check finished IDs, then send the missing job',()=>true]],
    takeaway:'When the operation itself cannot safely repeat, check the final effect before you replay it. A receipt from the queue would have been too early.'
   }
  ];
}

function verdict(rows, target) {
  const outcomes=new Set(rows.map(target));
  return outcomes.size===1 ? (outcomes.has(true)?0:1) : 2;
}
function testProbe(c,index){
  if(c.numeric) {
    const bound=Math[c.reduce](...c.rows.map(c.value));
    return {ok:c.numeric[index][1]===bound,example:c.rows.find(r=>c.value(r)===bound)};
  }
  const partitions=new Map(),target=c.probeTarget||c.truth;
  for(const row of c.rows){
    const key=c.probes[index][1](row);
    if(!partitions.has(key))partitions.set(key,[]);
    partitions.get(key).push(row);
  }
  // Reply with the largest still-ambiguous bucket if one exists.
  const groups=[...partitions].sort((a,b)=>b[1].length-a[1].length);
  const bad=groups.find(([,rs])=>verdict(rs,target)===2);
  if(!bad)return {ok:true};
  return {ok:false,key:bad[0],pair:[bad[1].find(target),bad[1].find(r=>!target(r))]};
}
function failure(c,index){
  return c.rows.find(r=>c.numericPolicy ? !c.pass(r,c.numericPolicy[index][1]) : !c.policies[index][1](r));
}
if(typeof module!=='undefined')module.exports={buildCases,verdict,testProbe,failure};
