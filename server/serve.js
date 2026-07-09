#!/usr/bin/env node
/**
 * inquire — wrap a static article in a Claude-interactive layer.
 *
 * Serves a post directory, injects a selection/figure Q&A sidebar into its
 * HTML, and bridges questions/answers to a Claude Code session through a
 * file queue:
 *
 *   browser --POST /__inquire__/ask--> sessions/<date>/inbox/<id>.json
 *   claude  --writes--> sessions/<date>/answers/<id>.md
 *   server  --SSE 'answer'--> browser sidebar
 *
 * Any change to the post directory triggers an SSE 'reload'.
 *
 * Usage: node server/serve.js <post-dir> [port] [session-day] [--lan]
 *   --lan binds 0.0.0.0 so phones on the same network can connect
 *   (default binding stays 127.0.0.1).
 */
'use strict';

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SERVER_DIR = __dirname;
const REPO_DIR = path.dirname(SERVER_DIR);

const argv = process.argv.slice(2);
const lan = argv.includes('--lan');
const args = argv.filter((a) => a !== '--lan');

const postDir = path.resolve(args[0] || '.');
const port = parseInt(args[1] || '4321', 10);

if (!fs.existsSync(path.join(postDir, 'index.html'))) {
  console.error(`No index.html in ${postDir}`);
  process.exit(1);
}

// ---------------------------------------------------------------- session
// Optional 3rd arg pins the session day (e.g. to keep live threads across a
// server restart); default is today.
const today = args[2] || new Date().toISOString().slice(0, 10);
const sessionDir = path.join(REPO_DIR, 'sessions', today);
const inboxDir = path.join(sessionDir, 'inbox');
const processedDir = path.join(sessionDir, 'processed');
const answersDir = path.join(sessionDir, 'answers');
const assetsDir = path.join(sessionDir, 'assets');
const controlDir = path.join(sessionDir, 'control');
const suggestionsDir = path.join(sessionDir, 'suggestions');
const acceptedDir = path.join(suggestionsDir, 'accepted');
const dismissedDir = path.join(suggestionsDir, 'dismissed');
const chatLog = path.join(sessionDir, 'chat.jsonl');
for (const d of [inboxDir, processedDir, answersDir, assetsDir, controlDir, acceptedDir, dismissedDir]) {
  fs.mkdirSync(d, { recursive: true });
}

function appendLog(entry) {
  fs.appendFileSync(chatLog, JSON.stringify(entry) + '\n');
}

function readLog() {
  if (!fs.existsSync(chatLog)) return [];
  return fs.readFileSync(chatLog, 'utf8')
    .split('\n').filter(Boolean)
    .map((l) => { try { return JSON.parse(l); } catch { return null; } })
    .filter(Boolean);
}

// Rebuild thread/message state from the log on restart.
// Log entries: {type:'message', role:'user'|'claude', thread:'t-001',
//               id:'m-001'|'a-m-001', inReplyTo?, time, text|markdown, context?}
const msgThread = {};   // user msgId -> threadId
const answered = new Set(); // user msgIds whose reply is already logged
let tCounter = 0;
let mCounter = 0;
for (const e of readLog()) {
  if (e.type !== 'message') continue;
  if (e.role === 'user') {
    msgThread[e.id] = e.thread;
    mCounter = Math.max(mCounter, parseInt(e.id.slice(2), 10) || 0);
    tCounter = Math.max(tCounter, parseInt(e.thread.slice(2), 10) || 0);
  } else if (e.inReplyTo) {
    answered.add(e.inReplyTo);
  }
}
const pad = (n) => String(n).padStart(3, '0');

// ------------------------------------------------------------------- SSE
const clients = new Set();

function sse(event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) res.write(payload);
}

// ------------------------------------------------------------- watchers
function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

// Post dir changed -> reload browsers. The post dir can vanish and
// reappear (e.g. git branch switches in its repo), which kills fs.watch,
// so re-arm the watcher whenever it drops.
const onPostChange = debounce(() => {
  console.log('[inquire] post changed -> reload');
  sse('reload', {});
}, 250);
let postWatcher = null;
function armPostWatcher() {
  if (postWatcher) return;
  try {
    postWatcher = fs.watch(postDir, { recursive: true }, onPostChange);
    postWatcher.on('error', () => { postWatcher.close(); postWatcher = null; });
  } catch {
    postWatcher = null; // dir missing right now; retry on next tick
  }
}
armPostWatcher();
let ticks = 0;
setInterval(() => {
  ticks += 1;
  // A replace faster than this interval leaves a dead watcher on a live
  // path, so refresh unconditionally every ~30s as a backstop.
  if (postWatcher && (!fs.existsSync(postDir) || ticks % 15 === 0)) {
    postWatcher.close();
    postWatcher = null;
  }
  if (!postWatcher && fs.existsSync(postDir)) {
    const wasDead = ticks > 1;
    armPostWatcher();
    if (wasDead && ticks % 15 !== 0) onPostChange(); // dir came back; contents may have changed
  }
}, 2000).unref();

// Suggestion files: agents propose post changes here; they NEVER edit the
// post directly. The reader accepts (server applies the patch) or comments.
function readSuggestion(f) {
  try {
    const s = JSON.parse(fs.readFileSync(path.join(suggestionsDir, f), 'utf8'));
    if (!s.id || !s.thread || !s.anchor_html || !['replace', 'insert-after', 'delete'].includes(s.type)) return null;
    return s;
  } catch { return null; }
}

function openSuggestions() {
  return fs.readdirSync(suggestionsDir)
    .filter((f) => f.endsWith('.json'))
    .map(readSuggestion)
    .filter(Boolean);
}

const seenSuggestions = new Set();
const pushSuggestions = debounce(() => {
  for (const s of openSuggestions()) {
    if (!seenSuggestions.has(s.id)) {
      seenSuggestions.add(s.id);
      appendLog({ type: 'suggestion', ...s, time: s.time || new Date().toISOString() });
      console.log(`[inquire] suggestion ${s.id} (${s.thread}): ${s.title || s.type}`);
    }
    sse('suggestion', s);
  }
}, 300);
fs.watch(suggestionsDir, pushSuggestions);

// Answer file answers/<userMsgId>.md appeared/changed -> push, log once.
// Rewriting the file re-pushes (client replaces the message in place).
const pushAnswer = debounce(() => {
  for (const f of fs.readdirSync(answersDir)) {
    if (!f.endsWith('.md')) continue;
    const inReplyTo = f.slice(0, -3);
    const thread = msgThread[inReplyTo];
    if (!thread) continue; // reply to a message this session doesn't know
    const markdown = fs.readFileSync(path.join(answersDir, f), 'utf8');
    if (!markdown.trim()) continue;
    if (!answered.has(inReplyTo)) {
      answered.add(inReplyTo);
      appendLog({
        type: 'message', role: 'claude', thread, id: `a-${inReplyTo}`,
        inReplyTo, time: new Date().toISOString(), markdown,
      });
      console.log(`[inquire] reply ${inReplyTo} (${thread}) -> ${clients.size} client(s)`);
    }
    sse('answer', { thread, inReplyTo, markdown });
  }
}, 300);
fs.watch(answersDir, pushAnswer);

// Asset changed (agent applied a spec patch, or a reader tuned lines):
// push so open sidebars refresh the inlined candidate in place — the
// near-instant "keep everything, change only this" loop.
let assetTimers = {};
fs.watch(assetsDir, (ev, f) => {
  if (!f || !/\.(svg|png)$/.test(f)) return;
  clearTimeout(assetTimers[f]);
  assetTimers[f] = setTimeout(() => {
    delete assetTimers[f];
    if (!fs.existsSync(path.join(assetsDir, f))) return;
    console.log(`[inquire] asset updated: ${f}`);
    sse('asset-updated', { asset: f });
  }, 300);
});

// ---------------------------------------------------------------- server
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.md': 'text/plain; charset=utf-8',
  '.bib': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
};

const INJECT = '\n<link rel="stylesheet" href="/__inquire__/client.css">' +
               '\n<script src="/__inquire__/figlines.js"></script>' +
               '\n<script src="/__inquire__/client.js" defer></script>\n';
const figlines = require('./figlines.js');

function safeJoin(root, urlPath) {
  const p = path.normalize(path.join(root, decodeURIComponent(urlPath)));
  return p.startsWith(root) ? p : null;
}

function serveFile(res, file) {
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); res.end('not found'); return; }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    if (ext === '.html') {
      let html = buf.toString('utf8');
      html = html.includes('</body>')
        ? html.replace('</body>', INJECT + '</body>')
        : html + INJECT;
      res.end(html);
    } else {
      res.end(buf);
    }
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;

  // --- inquire endpoints ---
  if (p === '/__inquire__/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    res.write('retry: 1500\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  if (p === '/__inquire__/ask' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      let q;
      try { q = JSON.parse(body); } catch { res.writeHead(400); res.end(); return; }
      // {thread?, question, context?} — no thread means "start a new one"
      let thread = typeof q.thread === 'string' && /^t-\d+$/.test(q.thread) ? q.thread : null;
      const isNew = !thread;
      if (isNew) { tCounter += 1; thread = `t-${pad(tCounter)}`; }
      mCounter += 1;
      const id = `m-${pad(mCounter)}`;
      msgThread[id] = thread;
      // span-level feedback on earlier messages, batched with this send
      let annotations;
      if (Array.isArray(q.annotations) && q.annotations.length) {
        annotations = q.annotations.slice(0, 20).map((a) => ({
          kind: ['like', 'dislike', 'comment'].includes(a.kind) ? a.kind : 'comment',
          target: (a.target || {}).suggestion
            ? { suggestion: String(a.target.suggestion).slice(0, 60) }
            : (a.target || {}).element
            ? {
                // an element inside a candidate SVG: id = data-conn / node id
                // in that asset's figlines spec
                element: {
                  asset: path.basename(String(a.target.element.asset || '')).slice(0, 120),
                  id: String(a.target.element.id || '').slice(0, 80),
                },
              }
            : {
                message: String((a.target || {}).message || '').slice(0, 40),
                role: (a.target || {}).role === 'agent' ? 'agent' : 'user',
              },
          quote: String(a.quote || '').slice(0, 500),
          ...(a.comment ? { comment: String(a.comment).slice(0, 1000) } : {}),
        }));
      }
      const entry = {
        type: 'message', role: 'user', thread, id, newThread: isNew,
        time: new Date().toISOString(),
        text: String(q.question || '').slice(0, 5000),
        ...(annotations ? { annotations } : {}),
        context: q.context || null,
      };
      fs.writeFileSync(path.join(inboxDir, `${id}.json`), JSON.stringify(entry, null, 2));
      appendLog(entry);
      console.log(`[inquire] ${isNew ? 'new thread' : 'message'} ${thread}/${id}: ${entry.text.slice(0, 80)}`);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ thread, id }));
    });
    return;
  }

  if (p === '/__inquire__/stop' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      let q;
      try { q = JSON.parse(body); } catch { res.writeHead(400); res.end(); return; }
      const thread = typeof q.thread === 'string' && /^t-\d+$/.test(q.thread) ? q.thread : null;
      if (!thread) { res.writeHead(400); res.end(); return; }
      // control files wake the router, which stops the thread's agent
      const f = path.join(controlDir, `stop-${thread}-${Date.now()}.json`);
      fs.writeFileSync(f, JSON.stringify({ type: 'stop', thread, time: new Date().toISOString() }, null, 2));
      appendLog({ type: 'stop', thread, time: new Date().toISOString() });
      console.log(`[inquire] stop requested for ${thread}`);
      sse('stopped', { thread });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    });
    return;
  }

  if (p === '/__inquire__/suggestions') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(openSuggestions()));
    return;
  }

  if (p === '/__inquire__/suggestion-accept' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      let q;
      try { q = JSON.parse(body); } catch { res.writeHead(400); res.end(); return; }
      const file = fs.readdirSync(suggestionsDir).filter((f) => f.endsWith('.json'))
        .find((f) => { const s = readSuggestion(f); return s && s.id === q.id; });
      const s = file && readSuggestion(file);
      if (!s) { res.writeHead(404); res.end('{"error":"unknown suggestion"}'); return; }
      const postFile = path.join(postDir, 'index.html');
      const html = fs.readFileSync(postFile, 'utf8');
      const first = html.indexOf(s.anchor_html);
      if (first < 0 || html.indexOf(s.anchor_html, first + 1) >= 0) {
        res.writeHead(409, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'anchor not found or not unique — post changed since suggestion' }));
        return;
      }
      // "Accept with edits": the reader freely edited the proposed content
      // before accepting. Apply their version, and log both versions so the
      // reader-vs-agent delta can be meta-analysed later.
      const edited = typeof q.edited === 'string' && q.edited !== s.content ? q.edited : null;
      const content = edited != null ? edited : (s.content || '');
      let patched;
      if (s.type === 'replace') patched = html.replace(s.anchor_html, content);
      else if (s.type === 'delete') patched = html.replace(s.anchor_html, '');
      else patched = html.replace(s.anchor_html, s.anchor_html + '\n' + content);
      fs.writeFileSync(postFile, patched);
      const record = { ...s, ...(edited != null ? { acceptedContent: edited } : {}) };
      fs.writeFileSync(path.join(acceptedDir, file), JSON.stringify(record, null, 2));
      fs.unlinkSync(path.join(suggestionsDir, file));
      appendLog({
        type: 'suggestion-accepted', id: s.id, thread: s.thread,
        time: new Date().toISOString(),
        ...(edited != null ? { withEdits: true, originalContent: s.content || '', acceptedContent: edited } : {}),
      });
      console.log(`[inquire] suggestion ${s.id} accepted${edited != null ? ' (with reader edits)' : ''} and applied`);
      sse('suggestion-accepted', { id: s.id });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"ok":true}');
    });
    return;
  }

  // Request-change on a suggestion: the feedback goes to the thread as an
  // annotation message (client posts that via /ask); the suggestion itself
  // leaves the page.
  if (p === '/__inquire__/suggestion-dismiss' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      let q;
      try { q = JSON.parse(body); } catch { res.writeHead(400); res.end(); return; }
      const file = fs.readdirSync(suggestionsDir).filter((f) => f.endsWith('.json'))
        .find((f) => { const s = readSuggestion(f); return s && s.id === q.id; });
      const s = file && readSuggestion(file);
      if (!s) { res.writeHead(404); res.end('{"error":"unknown suggestion"}'); return; }
      fs.renameSync(path.join(suggestionsDir, file), path.join(dismissedDir, file));
      appendLog({
        type: 'suggestion-dismissed', id: s.id, thread: s.thread,
        time: new Date().toISOString(),
        ...(q.comment ? { comment: String(q.comment).slice(0, 1000) } : {}),
      });
      console.log(`[inquire] suggestion ${s.id} dismissed (change requested)`);
      sse('suggestion-dismissed', { id: s.id });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"ok":true}');
    });
    return;
  }

  // Direct reader edit of a paragraph (the ✎ pen). The reader owns the
  // post, so this writes it — but every edit is logged with before/after
  // for later meta-analysis of what the reader changed by hand.
  if (p === '/__inquire__/paragraph-edit' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      let q;
      try { q = JSON.parse(body); } catch { res.writeHead(400); res.end(); return; }
      if (typeof q.quote !== 'string' || typeof q.html !== 'string') {
        res.writeHead(400); res.end('{"error":"quote and html required"}'); return;
      }
      const norm = (h) => h.replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ').trim();
      const postFile = path.join(postDir, 'index.html');
      const html = fs.readFileSync(postFile, 'utf8');
      const target = norm(q.quote);
      const re = /<p\b[^>]*>([\s\S]*?)<\/p>/g;
      let m, hit = null, hits = 0;
      while ((m = re.exec(html))) {
        if (norm(m[1]) === target) { hits += 1; hit = m; }
      }
      if (!hit || hits !== 1) {
        res.writeHead(409, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: hits > 1 ? 'paragraph not unique in source' : 'paragraph not found in source' }));
        return;
      }
      const before = hit[1];
      const openTag = hit[0].slice(0, hit[0].indexOf('>') + 1);
      const patched = html.slice(0, hit.index) +
        openTag + q.html + '</p>' + html.slice(hit.index + hit[0].length);
      fs.writeFileSync(postFile, patched);
      appendLog({
        type: 'reader-edit', time: new Date().toISOString(),
        quote: target.slice(0, 200), before, after: q.html,
      });
      console.log(`[inquire] reader edited paragraph: ${target.slice(0, 60)}…`);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"ok":true}');
    });
    return;
  }

  if (p === '/__inquire__/history') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(readLog()));
    return;
  }

  if (p.startsWith('/__inquire__/assets/')) {
    const file = safeJoin(assetsDir, p.slice('/__inquire__/assets/'.length));
    if (!file) { res.writeHead(403); res.end(); return; }
    serveFile(res, file);
    return;
  }

  if (p === '/__inquire__/client.js' || p === '/__inquire__/client.css' ||
      p === '/__inquire__/figlines.js') {
    serveFile(res, path.join(SERVER_DIR, p.slice('/__inquire__/'.length)));
    return;
  }

  // Regenerate a spec's connectors inside an SVG/HTML fragment: patch each
  // data-conn path's d, its arrowhead transform, and the embedded spec.
  // Returns {text} or {error, code}.
  function applySpecPaths(text, spec) {
    let paths;
    try { paths = figlines.generate(spec); } catch (e) {
      return { error: String(e.message || e), code: 422 };
    }
    for (const pth of paths) {
      const pr = new RegExp('(<path[^>]*data-conn="' + pth.id + '"[^>]*\\bd=")[^"]*(")');
      if (!pr.test(text)) return { error: 'connector missing: ' + pth.id, code: 409 };
      text = text.replace(pr, '$1' + pth.d + '$2');
      if (pth.arrow) {
        const ar = new RegExp('(<path[^>]*data-conn-arrow="' + pth.id + '"[^>]*\\btransform=")[^"]*(")');
        if (ar.test(text)) text = text.replace(ar, '$1' + pth.arrow.transform + '$2');
      }
    }
    text = text.replace(/(<script type="application\/json" data-figlines(?:="[^"]*")?>)[\s\S]*?(<\/script>)/,
      '$1\n' + JSON.stringify(spec, null, 1) + '\n$2');
    return { text };
  }

  // Reader-tuned connectors on a CANDIDATE in the chat (a session asset,
  // not yet in the post): patch the asset SVG so the tuned spec is what
  // the thread agent installs later.
  if (p === '/__inquire__/asset-tune' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      let q;
      try { q = JSON.parse(body); } catch { res.writeHead(400); res.end(); return; }
      const name = path.basename(String(q.asset || ''));
      const file = path.join(assetsDir, name);
      if (!q.spec || !name.endsWith('.svg') || !fs.existsSync(file)) {
        res.writeHead(404); res.end('{"error":"unknown asset"}'); return;
      }
      const out = applySpecPaths(fs.readFileSync(file, 'utf8'), q.spec);
      if (out.error) {
        res.writeHead(out.code, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: out.error }));
        return;
      }
      fs.writeFileSync(file, out.text);
      appendLog({ type: 'asset-tune', asset: name, time: new Date().toISOString() });
      console.log(`[inquire] asset-tune applied to ${name}`);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"ok":true}');
    });
    return;
  }

  // Reader-tuned connector spec: regenerate paths and patch the figure.
  // This is the READER's own action (like Accept), so it writes the post.
  if (p === '/__inquire__/figure-tune' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      let q;
      try { q = JSON.parse(body); } catch { res.writeHead(400); res.end(); return; }
      if (!q.figId || !q.spec) { res.writeHead(400); res.end(); return; }
      const postFile = path.join(postDir, 'index.html');
      let html = fs.readFileSync(postFile, 'utf8');
      const figRe = new RegExp('(<figure[^>]*id="' + q.figId + '"[\\s\\S]*?</figure>)');
      const fm = html.match(figRe);
      if (!fm) { res.writeHead(404); res.end('{"error":"figure not found"}'); return; }
      const out = applySpecPaths(fm[1], q.spec);
      if (out.error) {
        res.writeHead(out.code, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: out.error }));
        return;
      }
      html = html.replace(figRe, out.text);
      fs.writeFileSync(postFile, html);
      appendLog({ type: 'figure-tune', figId: q.figId, time: new Date().toISOString() });
      console.log(`[inquire] figure-tune applied to ${q.figId}`);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"ok":true}');
    });
    return;
  }

  // --- static post files ---
  const file = safeJoin(postDir, p === '/' ? 'index.html' : p);
  if (!file) { res.writeHead(403); res.end(); return; }
  serveFile(res, file);
});

server.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`[inquire] serving ${postDir}`);
  console.log(`[inquire] session  ${sessionDir}`);
  console.log(`[inquire] open     http://localhost:${port}`);
  if (lan) {
    for (const ifaces of Object.values(os.networkInterfaces())) {
      for (const i of ifaces) {
        if (i.family === 'IPv4' && !i.internal) {
          console.log(`[inquire] phone    http://${i.address}:${port}`);
        }
      }
    }
  }
});
