"""Exercise the C replicas over loopback."""
import argparse
import contextlib
import http.client
from pathlib import Path
import subprocess

HERE = Path(__file__).resolve().parent


@contextlib.contextmanager
def replica(role):
    command = [str(HERE / "piece"), role]
    with subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.PIPE) as proc:
        try:
            port = proc.stdout.readline().strip()
            if not port:
                raise RuntimeError("Replica failed to listen")
            yield proc, int(port)
        finally:
            if proc.poll() is None:
                proc.kill()
            proc.wait()


def request(port, tag=None):
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=8)
    conn.connect()
    headers = {"Range": "bytes=2-", "If-Range": tag} if tag else {}
    print("Source port", conn.sock.getsockname()[1], "GET /piece", headers)
    conn.request("GET", "/piece", headers=headers)
    response = conn.getresponse()
    print("Replica", response.getheader("X-Replica"), response.status, response.getheader("ETag"))
    return response


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def run(mode):
    with replica("A") as (a, port), replica("changed" if mode == "changed" else "B") as (b, port_b):
        with request(port) as first:
            tag = first.getheader("ETag")
            prefix = first.read(2)
            require(first.status == 200 and tag == '"knight-v1"' and
                    first.getheader("X-Replica") == "A" and prefix == b"\xe2\x99" and
                    first.getheader("Content-Length") == "3", "Wrong first response")
            print("Received", prefix.hex(" "), "from A")
            if mode == "drain":
                a.stdin.write(b"D")
                a.stdin.flush()
                result = prefix + first.read()
                require(result.decode() == "♞" and a.wait(timeout=5) == 0, "Drain failed")
                print("A completed the original connection:", result.decode())
                return
            a.kill()
            a.wait(timeout=5)
            try:
                first.read()
            except (http.client.IncompleteRead, ConnectionResetError):
                print("A stopped. The HTTP response was truncated.")
            else:
                raise RuntimeError("Expected a truncated response")
        with request(port_b, tag) as second:
            payload = second.read()
            require(second.getheader("X-Replica") == "B" and b.wait(timeout=5) == 0, "Expected B")
            if mode == "changed":
                require(second.status == 200 and second.getheader("ETag") != tag and
                        payload.decode() == "♜", "Expected a replacement")
                print("Refused changed copy:", payload.hex(" "), payload.decode())
            else:
                require(second.status == 206 and second.getheader("ETag") == tag and
                        second.getheader("Content-Range") == "bytes 2-2/3" and
                        payload == b"\x9e", "Invalid range response")
                print("B supplied", payload.hex(), "decoded:", (prefix + payload).decode())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["kill", "drain", "changed"])
    run(parser.parse_args().mode)
