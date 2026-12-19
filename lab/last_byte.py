#!/usr/bin/env python3
"""The last byte | Dev Shah | local networking experiment.

Run python3 last_byte.py and open the URL printed below. Python 3.9+, no packages.
One experiment at a time. A new run replaces any unfinished run in another tab.
Each replica is a temporary process on its own loopback port. The controller
can only stop its own workers. No elevated privileges, XDP or public hosting.
Inspect Network > piece in browser developer tools. A truncated response on
Kill is intentional. The two replicas share an immutable, strong ETag namespace.
"""
import json
import multiprocessing as mp
import secrets
import threading
import signal
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

IP = "127.0.0.1"
# Identical versions on different replicas use the same strong validator.
VERSIONS = {"A": ("♞", '"knight-v1"'), "B": ("♞", '"knight-v1"'),
            "changed": ("♜", '"rook-v2"')}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *unused):
        pass

    def valid_host(self):
        if self.headers.get("Host") != f"{IP}:{self.server.server_port}":
            self.send_error(403)
            return False
        return True

    def common(self, mime, length, code=200):
        self.send_response(code)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(length))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-store")


def worker(role, origin, pipe, release):
    signal.signal(signal.SIGINT, signal.SIG_IGN)
    symbol, tag = VERSIONS[role]
    data = symbol.encode("utf-8")
    finished = threading.Event()

    class Replica(Handler):
        def do_OPTIONS(self):
            self.send_response(204)
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Access-Control-Allow-Headers", "Range, If-Range")
            self.send_header("Access-Control-Allow-Methods", "GET")
            self.end_headers()

        def do_GET(self):
            if not self.valid_host():
                return
            if self.path != "/piece":
                return self.send_error(404)
            # This lab supports exactly one range. Ignore other ranges.
            partial = (role != "A" and self.headers.get("Range") == "bytes=2-"
                       and self.headers.get("If-Range") == tag)
            body = data[2:] if partial else data
            self.common("application/octet-stream", len(body), 206 if partial else 200)
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Access-Control-Expose-Headers", "ETag, Content-Range")
            self.send_header("ETag", tag)
            self.send_header("Accept-Ranges", "bytes")
            if partial:
                self.send_header("Content-Range", "bytes 2-2/3")
            self.end_headers()
            if role == "A":
                self.wfile.write(body[:2])
                self.wfile.flush()
                if not release.wait(125):
                    return
                self.wfile.write(body[2:])
            else:
                self.wfile.write(body)
            self.wfile.flush()
            finished.set()

    server = ThreadingHTTPServer((IP, 0), Replica)
    thread = threading.Thread(target=server.serve_forever, args=(0.03,), daemon=True)
    thread.start()
    pipe.send(server.server_port)
    try:
        if role == "A":
            if pipe.poll(120) and pipe.recv() == "drain":
                # Stop listening before we complete the already accepted GET.
                server.shutdown()
                server.server_close()
                release.set()
                finished.wait(3)
        else:
            finished.wait(30)
    except EOFError:
        pass
    finally:
        server.shutdown()
        server.server_close()
        pipe.close()


class Lab:
    def __init__(self, origin):
        self.origin = origin
        self.active = None
        self.run_id = None

    def stop(self, drain=False):
        if self.active is None:
            return
        process, pipe, release = self.active
        self.active = None
        try:
            if drain:
                pipe.send("drain")
                process.join(4)
            if process.is_alive():
                process.kill()
            process.join(2)
            if drain and process.exitcode != 0:
                raise ValueError("Drain failed")
            return process.exitcode
        finally:
            pipe.close()

    def launch(self, role):
        self.stop()
        ctx = mp.get_context("spawn")
        parent, child = ctx.Pipe()
        release = ctx.Event()
        proc = ctx.Process(target=worker, args=(role, self.origin, child, release), daemon=True)
        proc.start()
        child.close()
        self.active = proc, parent, release
        if not parent.poll(5):
            self.stop()
            raise ValueError("Worker startup timed out")
        return dict(id=self.run_id, pid=proc.pid, url=f"http://{IP}:{parent.recv()}/piece")

    def control(self, action, run_id):
        if action == "start":
            self.run_id = secrets.token_hex(16)
            self.phase = "open"
            return self.launch("A")
        if not self.run_id or self.run_id != run_id:
            raise ValueError("Session replaced")
        if action in ("drain", "kill") and self.phase == "open":
            if not self.active or not self.active[0].is_alive():
                raise ValueError("Session expired")
            self.phase = action
            return dict(exit=self.stop(action == "drain"))
        if self.phase == "kill" and action in ("B", "changed"):
            self.phase = "done"
            return self.launch(action)
        raise ValueError("Invalid transition")


class Control(Handler):
    def do_GET(self):
        if not self.valid_host():
            return
        if self.path != "/":
            return self.send_error(404)
        body = HTML.encode()
        self.common("text/html; charset=utf-8", len(body))
        self.send_header("X-Frame-Options", "DENY")
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if not self.valid_host():
            return
        if self.headers.get("Origin") != self.server.lab.origin or self.headers.get("X-Lab") != "1":
            return self.send_error(403)
        with self.server.lock:
            try:
                result = self.server.lab.control(self.path[1:], self.headers.get("X-Run"))
            except (ValueError, OSError, EOFError):
                return self.send_error(409)
        body = json.dumps(result).encode()
        self.common("application/json", len(body))
        self.end_headers()
        self.wfile.write(body)


def main():
    with ThreadingHTTPServer((IP, 0), Control) as server:
        url = f"http://{IP}:{server.server_port}"
        server.lab, server.lock = Lab(url), threading.Lock()
        print(f"Open {url}/  |  Ctrl+C to stop", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            with server.lock:
                server.lab.stop()


HTML = r'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>The last byte · Dev Shah</title><link rel="icon" href="data:,">
<style>
*{box-sizing:border-box}body{margin:0;background:#101315;color:#f2f1ea;font:15px/1.52 system-ui,sans-serif;--mint:#75e3bf;--sub:#adb6b9;--line:#32393a;--gold:#ffbd79}
main{width:min(710px,90%);margin:0 auto;padding:clamp(20px,5vh,64px) 0 30px}
header,footer,.row,.commands{display:flex;align-items:center;justify-content:space-between;gap:12px}
header,footer,.micro,.label,button,ol{font:13px/1.5 ui-monospace,'DejaVu Sans Mono',monospace}
header{border-bottom:1px solid var(--line);padding-bottom:16px}
header b{font-size:16px}header b span,.green,summary,button:hover{color:var(--mint)}.mode,.label,footer{color:var(--sub);font-size:12px}
.mode:before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--mint);margin-right:7px}
h1{font:normal clamp(55px,10vw,85px)/1.05 Georgia,serif;letter-spacing:-.055em;margin:30px 0 8px}
h1 i{font-weight:400;color:var(--mint)}
p{margin:0;color:#cbd0d0}#lead{font-size:clamp(16px,3vw,19px);max-width:56ch;min-height:3.15em}
.panel{background:#171c1f;border:1px solid var(--line);border-radius:12px;padding:clamp(14px,3vw,25px);margin:23px 0 14px}
.row{margin-bottom:18px}.label{text-transform:uppercase;letter-spacing:.09em;font-size:11px}.row b{font-weight:400;color:var(--mint)}
.diagram{display:grid;grid-template-columns:repeat(3,1fr) .55fr 1.15fr;gap:clamp(5px,1vw,12px);text-align:center;align-items:start}
.cell{background:#102924;color:var(--mint);border:1px solid #2c574c;border-radius:7px;height:clamp(68px,15vw,111px);display:grid;place-items:center;font:500 clamp(26px,6vw,50px)/1 monospace;letter-spacing:-.04em}
.empty{color:#849294;background:transparent;border:1px dashed #576165}
.arrow{border:0;background:none;font:28px system-ui;color:#97a2a5}
.gold{color:var(--gold)}.cell.gold{background:#34291d;border-color:#755434}
.out{background:repeating-conic-gradient(#20292c 0 25%,#273134 0 50%) 0 0 / 50% 50%;color:#f6f4e9;font:clamp(42px,9vw,78px)/1 'DejaVu Sans',serif;border:1px solid #454e4e;letter-spacing:0}
.out.wait{font:26px Georgia;color:#bbc4c4}
.micro{font-size:12px;color:var(--sub);margin-top:8px;white-space:nowrap}
.commands{margin-top:23px;justify-content:start;flex-wrap:wrap;gap:10px}
button{cursor:pointer;background:none;border:1px solid #475455;color:#e6edeb;padding:11px 16px;border-radius:6px;min-height:44px}
button:first-child{background:var(--mint);color:#0e211e;border-color:transparent;font-weight:bold}
button.danger{background:var(--gold);color:#281805}button:hover{filter:brightness(1.08);border-color:var(--mint)}
button:focus-visible,summary:focus-visible{outline:2px solid white;outline-offset:4px}
#help{margin-top:14px;font-size:14px;color:var(--sub)}
ol{list-style:none;margin:11px 0 0;padding:0;font-size:12px;color:#cad2d3}
li{display:grid;grid-template-columns:25px 1fr;gap:8px;border-top:1px solid #252d2e;padding:7px 0;overflow-wrap:anywhere}
li span{color:#95a2a3}section{margin:24px 0 14px}
details{border-top:1px solid var(--line);padding:14px 0}details p{font-size:14px;margin:8px 0}
summary{cursor:pointer;font:13px monospace}footer{border-top:1px solid var(--line);padding-top:15px}footer a{color:inherit}
@media(max-width:490px){h1{margin-top:23px}.micro{font-size:10px}button{font-size:12px;padding:9px 11px}.commands{gap:7px;margin-top:16px}.mode,footer,.label{font-size:10px}#lead{min-height:4.6em}.panel{margin-top:14px}}
</style></head><body><main>
<header><b><span>&gt;</span> dev shah</b><div class="mode" id="mode">local experiment</div></header>
<h1>The last <i>byte.</i></h1>
<p id="lead" aria-live="polite">Opening a connection to server A…</p>
<div class="panel">
<div class="row label"><span>UTF-8 / one chess piece</span><b id="count">0 of 3 bytes</b></div>
<div class="diagram">
<div><div id="b0" class="cell empty">··</div><div class="micro" id="l0">byte 0</div></div>
<div><div id="b1" class="cell empty">··</div><div class="micro" id="l1">byte 1</div></div>
<div><div id="b2" class="cell empty">··</div><div class="micro" id="l2">byte 2</div></div>
<div aria-hidden="true" class="cell arrow">→</div>
<div><div id="out" class="cell out wait">?</div><div class="micro" id="piece">pending</div></div>
</div>
<div class="commands" id="buttons"></div>
<p id="help"></p>
</div>
<section><div class="label" id="trace">Transfer log</div><ol id="log"></ol></section>
<details><summary>Why does the last byte matter?</summary>
<p>A knight (♞) is <code>E2 99 9E</code>. A rook (♜) is <code>E2 99 9C</code>. Both start the same way. A UTF-8 decoder needs the third byte to tell them apart.</p>
<p>A drain closes the listening socket and lets the original connection finish. Killing A breaks that connection. The browser keeps the two bytes it already read. It can ask B for the rest in a separate HTTP request.</p>
<p>Both servers use the same version tags. With <code>If-Range</code>, a matching copy can return the final byte with status 206. If the version changed, B sends a complete replacement with status 200. This client refuses to silently switch pieces.</p>
</details>
<details><summary>How to verify this run</summary><p id="verify">Open the Network panel, filter for “piece”, then start a new run. Look for a truncated 200 response from A and a new request to a different port. Check the Range, If-Range, ETag and Content-Range headers.</p>
<p>The payload is three bytes. HTTP headers and control messages cost more. This experiment uses loopback HTTP and a browser decoder. It does not use XDP. Each local run has 120 seconds to choose its first action.</p></details>
<footer><a href="https://shahdev.me/">shahdev.me</a><span>01 / connection failure</span></footer>
<script>
"use strict";
const tape = null;
const $ = id => document.getElementById(id);
const hex = bytes => [...bytes].map(x=>x.toString(16).toUpperCase().padStart(2,'0')).join(' ');
let run='',reader,tag,decoder,received=0,replica;
if(tape){
 $('mode').textContent='recorded replay';
 $('verify').textContent='This replay uses the response bytes and headers recorded in three local runs. It decodes them again in your browser. Run python3 last_byte.py on a computer to inspect live transfers.';
 $('trace').textContent='Recorded transfer log';
}
function log(msg,tone=''){
 const li=document.createElement('li'),n=document.createElement('span');
 n.textContent=String($('log').children.length+1).padStart(2,'0');
 li.className=tone;li.append(n,document.createTextNode(msg));$('log').append(li);
}
function view(lead,help,...actions){
 $('lead').textContent=lead;$('help').textContent=help;$('buttons').replaceChildren();
 for(const [name,fn,style] of actions){
  let btn=document.createElement('button');btn.textContent=name;btn.className=style||'';
  btn.onclick=()=>{$('buttons').replaceChildren();fn().catch(fail)};
  $('buttons').append(btn);
 }
}
const again=['Run again',start];
function fail(e){
 log(e.message,'gold');
 view('This run ended early.','A local run expires after two minutes or when another tab starts a run.',again);
}
async function control(action){
 const res=await fetch('/'+action,{method:'POST',headers:{'X-Lab':'1','X-Run':run}});
 if(!res.ok)throw Error('The controller could not complete this step.');
 return res.json();
}
function append(bytes,source){
 for(let value of bytes){
  let cell=$('b'+received);cell.textContent=hex([value]);cell.className='cell'+(source==='B'?' gold':'');
  $('l'+received).textContent='server '+source;received++;
 }
 $('count').textContent=received+' of 3 bytes';
 const output=decoder.decode(Uint8Array.from(bytes),{stream:received<3});
 if(output){
  $('out').textContent=output;$('out').className='cell out';
  $('piece').textContent=output==='♞'?'knight':'other';
 }
}
async function start(){
 received=0;run='';decoder=new TextDecoder('utf-8',{fatal:true});
 $('log').replaceChildren();$('out').textContent='?';$('out').className='cell out wait';$('piece').textContent='pending';
 for(let i=0;i<3;i++){$('b'+i).className='cell empty';$('b'+i).textContent='··';$('l'+i).textContent='byte '+i}
 $('count').textContent='0 of 3 bytes';
 view('Opening a connection to server A…','');
 let bytes=[];
 if(tape){tag=tape.first.tag;bytes=tape.first.bytes}
 else{
  replica=await control('start');run=replica.id;
  const a=await fetch(replica.url);tag=a.headers.get('ETag');
  if(a.status!==200||!tag||tag.startsWith('W/')||a.headers.get('Content-Length')!=='3')throw Error('Unexpected initial headers');
  reader=a.body.getReader();
  while(bytes.length<2){let r=await reader.read();if(r.done)throw Error('Missing prefix');bytes.push(...r.value)}
 }
 if(bytes.length!==2)throw Error('Unexpected prefix size');
 log('A  GET /piece  →  200 OK  ·  3 bytes promised'+(tape?'':'  ·  PID '+replica.pid));
 append(bytes,'A');log('A  '+hex(bytes)+'  ·  paused before the last byte','green');
 view('Your browser has two bytes of a chess knight. Kill the server before the third byte arrives.',
 'Kill stops the process immediately. Drain lets the open connection finish.',
 ['Kill server A',()=>stop('kill'),'danger'],['Drain A',()=>stop('drain')]);
}
async function stop(action){
 const killed=action==='kill';
 let rest=[],broken=false,exit;
 if(tape){broken=tape[action].broken;rest=tape[action].tail}
 else{
  exit=(await control(action)).exit;
  try{for(;;){let r=await reader.read();if(r.done)break;rest.push(...r.value)}}catch(e){broken=true}
 }
 if(killed){
  if(!broken||rest.length)throw Error('Expected a truncated response');
  log('A  connection lost after 2 bytes'+(tape?'':'  ·  process exit '+exit),'gold');
  view('A is gone. Can server B finish the knight with just one byte?',
  'Try a matching copy first. Then run it again with a different version on B.',
  ['Resume from B',()=>resume('B')],['Try changed copy',()=>resume('changed')]);
 }else{
  if(broken||rest.length!==1)throw Error('Drain failed');
  append(rest,'A');log('A  listener closed  ·  '+hex(rest)+' arrived on the original connection','green');
  view('A finished the knight before exiting. Server B never got a request.',
  'Draining stops new connections while giving current work time to finish.',again);
 }
}
async function resume(role){
 const range='bytes='+received+'-';
 log('B  Range: '+range+'  ·  If-Range: '+tag);
 let status,etag,contentRange,bytes;
 if(tape){({status,etag,contentRange,bytes}=tape[role])}
 else{
  const b=await control(role);
  const res=await fetch(b.url,{headers:{Range:range,'If-Range':tag}});
  status=res.status;etag=res.headers.get('ETag');contentRange=res.headers.get('Content-Range');
  bytes=[...new Uint8Array(await res.arrayBuffer())];
 }
 if(status===206&&etag===tag&&contentRange==='bytes 2-2/3'&&bytes.length===1){
  log('B  206 Partial Content  ·  '+contentRange+'  ·  '+hex(bytes),'green');
  append(bytes,'B');
  view('Two servers delivered one knight. Your browser recovered the missing byte on a new connection.',
  'A sent E2 99. B sent 9E. Your browser checked that both servers had the same version before combining the bytes.',again);
 }else if(status===200&&etag!==tag&&bytes.length===3){
  const other=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(bytes));
  log('B  200 OK  ·  '+etag+'  ·  '+hex(bytes)+'  '+other,'gold');
  $('piece').textContent='blocked';
  view('B has a rook '+other+'. The version check stopped a knight from turning into a rook.',
  'Both pieces start with E2 99. Adding 9C here would draw a perfectly valid rook. This client rejected the new version.',again);
 }else throw Error('Unexpected reply. No bytes appended.');
}
start().catch(fail);
</script></main></body></html>'''

if __name__ == "__main__":
    main()
