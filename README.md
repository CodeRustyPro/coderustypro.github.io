# [Alibi](https://shahdev.me) by Dev Shah

Seven short puzzles about what an observer can prove when machines fail. In [One latte, please](https://shahdev.me/#coffee), place a pretend order, lose the connection and see the result of each decision in two possible outcomes. The café uses recorded HTTP requests and SQLite writes. Order #42 is request A in the runs labeled None and A. The other six cases use finite models in `alibi/cases.js`.

The [daily grid](https://shahdev.me/daily.html) asks you to construct a counterexample in the fewest moves. It changes at midnight UTC. The browser groups every 4 × 4 binary grid by its row and column totals. Of 42,866 boards whose top left can change, 39,518 require moving two stars, 3,276 require three, and 72 require four. The calendar rotates through the three pools to include the rarest boards each week.

## Reproduce the [research notes](https://shahdev.me/research.html)

Use Python 3.9+ with SQLite. The first command starts short-lived loopback servers in temporary directories. Output may differ in Python and SQLite version fields.

```sh
python3 alibi/data/reproduce.py 3
python3 alibi/data/scale.py
python3 scripts/benchmark.py > prompts.jsonl
python3 scripts/benchmark.py score < answers.jsonl
```

The evaluation set contains a question for each of 16,145 distinct 4 × 4 views. Provide one JSON object per line, e.g. `{"id":0,"answer":"uncertain"}`. Answers must be `saved`, `lost` or `uncertain`. Missing or invalid answers count as incorrect. Duplicate or unknown IDs raise an error. The scorer reports recall by answer class. A constant uncertain answer gets 4,743 correct. No agent results are claimed.

The site serves DM Sans, Barlow Condensed and Caveat locally. License files are in `alibi/fonts/`.

## [Dev Shah and the systems labs](https://shahdev.me/dev.html)

A portfolio with six small experiments. Start with [The last byte](https://shahdev.me/dev.html#last-byte). Can two workers deliver one chess knight?

| Experiment | What actually runs |
| --- | --- |
| [The last byte](https://shahdev.me/dev.html#last-byte) | Two browser workers transfer UTF-8 bytes. The client can terminate A, let it finish, or check B’s version. |
| [The immortal connection](https://shahdev.me/lab.html#connection) | An in-memory model of Maglev and flow affinity using generated TCP tuples. |
| [The herd](https://shahdev.me/lab.html#herd) | A deterministic queue simulation with adjustable reporting delay. |
| [The missing packet](https://shahdev.me/lab.html#packet) | A simplified duplicate-ACK and retransmission model. |
| [The 14 KB challenge](https://shahdev.me/lab.html#window) | An illustrative TCP slow-start model with adjustable MSS. |
| [The journey](https://shahdev.me/dev.html#journey) | Actual browser navigation timing for the document, subject to browser reporting and caching. |

The static site needs no backend. The four models export their current state as JSON. The browser worker demo runs entirely on the device. The [HTTP replay](https://shahdev.me/replay.html) reuses bytes and headers recorded in three loopback experiments. For a real HTTP exchange, run either local lab below.

## Run the labs

**Browser with local servers.** Use Python 3.9 or newer. No packages, root permissions or accounts needed.

```sh
python3 lab/last_byte.py
```

Open the printed loopback URL. In the browser's Network panel, filter for `piece`. Kill A after it has sent two bytes of a three-byte response. The failed request is intentional. Resume from B and inspect the new request, including `Range: bytes=2-`, `If-Range` and the reply's `Content-Range`. A matching copy returns one byte (206). A different version returns a full replacement (200), which the client refuses to splice. Drain lets the first connection finish. One experiment is active at a time. Stop the controller with Ctrl+C.

**C replicas with a Python client.** Run on Linux or macOS with a C compiler and Python 3.9+. The programs bind only to ephemeral loopback ports. Each run starts and stops its own two disposable processes.

```sh
cc -std=c11 -Wall -Wextra -O2 lab/piece.c -o lab/piece
python3 lab/run_pair.py kill
python3 lab/run_pair.py drain
python3 lab/run_pair.py changed
```

The C server intentionally implements just the three-byte test fixture and a single range. Keep the lab local. For packet analysis use an isolated machine and its loopback interface. The client prints source ports. Limit any capture to the test connections and keep unrelated traffic out of saved traces.

## Develop

Run `python3 -m http.server 8000 --bind 127.0.0.1` from the repository root and open [localhost](http://127.0.0.1:8000). GitHub Pages serves the files directly. Keep the custom domain in `CNAME`.

Edit the browser content in `index.html` above the closing HTML tag. The terminal view is generated from `scripts/build_resume.py`. After editing either, run the commands below. The generated suffix contains real ANSI escapes in an HTML comment. It clears the visible terminal and resets styling without requesting scrollback deletion.

```sh
python3 scripts/build_resume.py index.html
node scripts/check_models.cjs
```

The website works independently of the [Linux research lab](https://github.com/CodeRustyPro/Maglev-Load-Balancer/tree/d50f902df4aa628d32b8004866d81788004a11b5). Its Maglev model uses the same offsets and skips for IDs 1 through 3. Adding the third backend changes 91 of 251 slots. The queue simulator has a separate workload and its numbers are illustrative. No experiment controls the web host or another visitor’s session.
