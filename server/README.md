# inquire server

Wraps a static article (e.g. a Distill-template post) in a Claude-interactive
layer: the reader selects text or a figure in the browser and asks a question;
a Claude Code session answers in a sidebar, and can edit the post itself —
the page auto-reloads on any change.

Zero dependencies (Node stdlib only).

## Run

```sh
node server/serve.js <post-dir> [port] [session-day] [--lan]   # default port 4321
# e.g.
node server/serve.js ../acs/steering/learn/steering-basics 4321
```

Open http://localhost:4321. The server injects `client.js`/`client.css` into
any HTML it serves; the post files themselves are never modified by the
wrapper.

## Reading from a phone

`--lan` binds `0.0.0.0` instead of `127.0.0.1` and prints a
`http://<lan-ip>:<port>` URL to open on a phone on the same network
(default binding stays localhost-only). The client is touch-aware: the
✳ Chat chip follows `selectionchange` (long-press to select), and tapping
a figure or paragraph stands in for hover (figure chat button, edit pen).

From a **different network**, put the Mac and the phone on a
[Tailscale](https://tailscale.com) tailnet (`brew install --cask
tailscale-app`, log in on both devices), run the server with `--lan`, and
open `http://<mac-tailscale-ip>:4321` on the phone — the Tailscale IP is in
the app, or `tailscale status`. Nothing is exposed publicly; the tailnet is
a private WireGuard network between your own devices.

## Threads

Conversations are threaded and anchored, like Google Docs comments. Starting
a chat from a selection or figure pins a translucent orange ✳ bubble (plus a
highlight) at that spot; clicking the pin reopens that conversation. Pins
re-anchor after every reload by re-finding their quote in the rendered text
(a quote that no longer exists leaves the thread reachable from the sidebar
list only). Each thread is owned by its own Claude subagent, so parallel
conversations never share context.

## How it connects to Claude

Everything goes through files under `sessions/<date>/`:

```
sessions/2026-07-05/
  inbox/m-001.json    # one file per user message; {thread, id, newThread, text, context}
  processed/          # thread agents move inbox files here after replying
  answers/m-001.md    # reply to message m-001 (markdown); server pushes it via SSE
  assets/             # images/diagrams agents make for answers; served at /__inquire__/assets/
  threads.json        # router bookkeeping: thread id -> owning agent id
  chat.jsonl          # append-only log of every message in every thread
```

The **router** (the main Claude session) runs a background watcher that
blocks until a file appears in `inbox/`, which wakes the session:

```sh
INBOX=sessions/<date>/inbox
while [ -z "$(find "$INBOX" -name '*.json' -print -quit 2>/dev/null)" ]; do sleep 2; done
find "$INBOX" -name '*.json' -exec sh -c 'echo "--- $1"; cat "$1"' _ {} \;
```

(run in background so the session is re-invoked when it exits; use `find`,
not a bare glob — zsh prints "no matches found" on empty globs, flooding the
task output)

On wake, for each inbox message the router does one of two things, then
restarts the watcher:

- `newThread: true` → spawn a background **thread agent** from the template
  in [THREAD_AGENT.md](THREAD_AGENT.md) (it carries the anchor context and
  first message) and record `thread -> agent id` in `threads.json`.
- `newThread: false` → SendMessage the follow-up to the recorded agent.

Thread agents write replies to `answers/<msgId>.md`, move their inbox file
to `processed/`, and for improvement requests edit the post directly — the
server watches the post dir and SSE-broadcasts a reload. The sidebar and
pins survive reloads (`chat.jsonl` + quote re-anchoring).

## Endpoints

| Route | Purpose |
| --- | --- |
| `GET /` and static paths | post files, HTML gets the client injected |
| `POST /__inquire__/ask` | `{thread?, question, context?}` → inbox file; returns `{thread, id}` (no `thread` starts one) |
| `GET /__inquire__/events` | SSE: `reload` (post changed), `answer` (`{thread, inReplyTo, markdown}`) |
| `GET /__inquire__/history` | chat.jsonl as a JSON array (sidebar rehydration) |
| `GET /__inquire__/assets/*` | session assets dir |

## Notes

- Binds to 127.0.0.1 unless `--lan` is passed (then 0.0.0.0).
- The post-dir watcher self-heals if the directory vanishes and reappears
  (e.g. a git branch switch in the post's repo).
- Thread ids (`t-NNN`) and message ids (`m-NNN`) are numbered per
  session-day from `chat.jsonl`, so a server restart continues the sequence.
