"""Same Evidence / four stars. Run python3 reproduce.py [repetitions].
Only ephemeral loopback sockets and temporary SQLite files. Python 3.9+.
The public observation excludes process timing, port numbers and internal state.
No network faults, real accounts or production systems are involved.
"""
from contextlib import closing
from pathlib import Path
import json
import platform
import socket
import sqlite3
import subprocess
import sys
import tempfile
import os

HOST = '127.0.0.1'
CLIENTS = [('A', 'west', 'phone'), ('B', 'west', 'laptop'),
           ('C', 'east', 'phone'), ('D', 'east', 'laptop')]


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def request(client):
    data = json.dumps(client, separators=(',', ':')).encode('ascii')
    return (b'POST /stars HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n'
            b'Content-Type: application/json\r\nContent-Length: ' +
            str(len(data)).encode('ascii') + b'\r\n\r\n' + data)


def replica(path, number, commit):
    # One fresh process per request. Its only possible successful exit is
    # an immediate process termination on one of the two sides of COMMIT.
    client = CLIENTS[number]
    with socket.socket() as listener:
        listener.bind((HOST, 0))
        listener.listen(1)
        listener.settimeout(5)
        print(listener.getsockname()[1], flush=True)
        conn, _ = listener.accept()
        with conn:
            conn.settimeout(5)
            expected = request(client)
            received = b''
            while len(received) < len(expected):
                chunk = conn.recv(len(expected) - len(received))
                require(chunk, 'Short request')
                received += chunk
            require(received == expected, 'Different request')
            payload = json.loads(received.split(b'\r\n\r\n', 1)[1])
            db = sqlite3.connect(path, isolation_level=None)
            db.execute('PRAGMA synchronous=FULL')
            db.execute('BEGIN IMMEDIATE')
            db.execute('INSERT INTO stars VALUES(?,?,?)', payload)
            if commit:
                db.execute('COMMIT')
            # No Python cleanup, SQLite close or HTTP reply.
            os._exit(47)


def post(path, index, commit):
    cmd = [sys.executable, str(Path(__file__).resolve()), 'child', path,
           str(index), str(int(commit))]
    with subprocess.Popen(cmd, stdout=subprocess.PIPE, text=True) as p:
        try:
            port = int(p.stdout.readline())
            with socket.create_connection((HOST, port), timeout=5) as sock:
                sock.sendall(request(CLIENTS[index]))
                response = sock.recv(4096)
                require(response == b'', 'Expected EOF before any HTTP bytes')
            require(p.wait(timeout=5) == 47, 'Unexpected process status')
        finally:
            if p.poll() is None:
                p.kill()
                p.wait()
    return 'EOF before response'


def run(mask):
    with tempfile.TemporaryDirectory() as folder:
        path = str(Path(folder) / 'stars.sqlite')
        with closing(sqlite3.connect(path)) as db:
            db.execute('PRAGMA journal_mode=DELETE')
            db.execute('CREATE TABLE stars (key TEXT PRIMARY KEY, region TEXT, device TEXT)')
            db.commit()
        observed = [post(path, i, bool(mask & (1 << i))) for i in range(4)]
        with closing(sqlite3.connect(path, isolation_level=None)) as db:
            rows = db.execute('SELECT * FROM stars ORDER BY key').fetchall()
            ids = [row[0] for row in rows]
            expected = [c[0] for i,c in enumerate(CLIENTS) if mask & (1 << i)]
            require(ids == expected, 'Recovered state differs from intended cut')
            counts = dict(db.execute('SELECT region, COUNT(*) FROM stars GROUP BY region'))
            counts.update(db.execute('SELECT device, COUNT(*) FROM stars GROUP BY device'))
            view = dict(total=len(rows), **{k: counts.get(k,0) for k in ['west','east','phone','laptop']})
            view['client'] = observed[0]
            def apply(key):
                db.execute('BEGIN IMMEDIATE')
                db.execute('INSERT OR IGNORE INTO stars VALUES(?,?,?)', (key,'west','phone'))
                db.execute('COMMIT')
                return db.execute("SELECT COUNT(*) FROM stars WHERE key IN ('A','retry-A')").fetchone()[0]
            # Two independent recovered copies for the two retry policies.
            snapshot = str(Path(folder) / 'copy.sqlite')
            with closing(sqlite3.connect(snapshot)) as copy:
                db.backup(copy)
                new_count = apply('retry-A')
                copy.backup(db)
            same_count = apply('A')
            require(same_count == 1 and new_count == 1+int('A' in ids), 'Unexpected retry')
            return dict(committed=''.join(ids), view=view, replies=observed,
                        retry_new=new_count, retry_same=same_count, stop=int('A' in ids))


def main(reps):
    require(reps >= 1, 'Need at least one repetition')
    cases = [run(mask) for mask in range(16)]
    for _ in range(1, reps):
        for mask in range(16):
            require(run(mask) == cases[mask], 'Different repetition')
    groups = {}
    for case in cases:
        key = json.dumps(case['view'], sort_keys=True)
        groups.setdefault(key, []).append(case['committed'])
    twins = [g for g in groups.values() if len(g)>1]
    require(len(groups) == 15 and twins == [['BC','AD']], 'Unexpected grouping')
    print(json.dumps(dict(python=platform.python_version(), sqlite=sqlite3.sqlite_version,
          repetitions=reps, requests=64*reps, order=CLIENTS, distinct_views=len(groups),
          twins=twins, cases=cases), indent=2))


if __name__ == '__main__':
    if sys.argv[1:2] == ['child']:
        replica(sys.argv[2], int(sys.argv[3]), bool(int(sys.argv[4])))
    else:
        main(int(sys.argv[1]) if len(sys.argv)>1 else 3)
