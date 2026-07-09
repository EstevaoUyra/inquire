/* inquire client — injected into the served post.
 *
 * Threaded, anchored chats: select text or hover a figure -> "✳ Chat".
 * Starting a chat pins an orange bubble + highlight at that spot (like a
 * Google Docs comment); clicking a pin reopens its conversation. Each
 * thread is owned by its own Claude subagent on the other side. Post edits
 * auto-reload the page; pins re-anchor by re-finding their quote. */
(function () {
  'use strict';

  var API = '/__inquire__';
  var STAR = '✳';

  /* ---------------------------------------------------------- markdown */
  function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function inlineMd(s) {
    return s
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img alt="$1" src="$2">')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  }
  function renderMd(md) {
    var out = [];
    var lines = md.replace(/\r/g, '').split('\n');
    var i = 0;
    while (i < lines.length) {
      var line = lines[i];
      if (/^```/.test(line)) {
        var code = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i])) { code.push(lines[i]); i++; }
        i++;
        out.push('<pre><code>' + esc(code.join('\n')) + '</code></pre>');
        continue;
      }
      if (/^#{1,6}\s/.test(line)) {
        var lvl = Math.min(6, line.match(/^#+/)[0].length + 2);
        out.push('<h' + lvl + '>' + inlineMd(esc(line.replace(/^#+\s*/, ''))) + '</h' + lvl + '>');
        i++; continue;
      }
      if (/^\s*[-*]\s/.test(line)) {
        var items = [];
        while (i < lines.length && /^\s*[-*]\s/.test(lines[i])) {
          items.push('<li>' + inlineMd(esc(lines[i].replace(/^\s*[-*]\s/, ''))) + '</li>');
          i++;
        }
        out.push('<ul>' + items.join('') + '</ul>');
        continue;
      }
      if (/^\s*\d+\.\s/.test(line)) {
        var oitems = [];
        while (i < lines.length && /^\s*\d+\.\s/.test(lines[i])) {
          oitems.push('<li>' + inlineMd(esc(lines[i].replace(/^\s*\d+\.\s/, ''))) + '</li>');
          i++;
        }
        out.push('<ol>' + oitems.join('') + '</ol>');
        continue;
      }
      if (/^\s*>\s?/.test(line)) {
        var q = [];
        while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
          q.push(lines[i].replace(/^\s*>\s?/, '')); i++;
        }
        out.push('<blockquote>' + inlineMd(esc(q.join(' '))) + '</blockquote>');
        continue;
      }
      if (line.trim() === '') { i++; continue; }
      var para = [];
      while (i < lines.length && lines[i].trim() !== '' &&
             !/^(```|#{1,6}\s|\s*[-*]\s|\s*\d+\.\s|\s*>)/.test(lines[i])) {
        para.push(lines[i]); i++;
      }
      out.push('<p>' + inlineMd(esc(para.join(' '))) + '</p>');
    }
    return out.join('\n');
  }

  /* --------------------------------------------------------------- state */
  // threads: id -> {id, anchor, messages:[{role,id,inReplyTo,text|markdown,pending}], unread}
  var threads = {};
  var threadOrder = [];
  var draft = null;          // {anchor} — pinned but not yet sent
  var view = 'list';         // 'list' | threadId | 'draft'
  var pins = {};             // threadId|'draft' -> pin element
  var pendingAnns = [];      // span feedback batched into the next send:
                             // {kind, target:{message,role}|{suggestion}, quote, comment?}
  var ANN_ICON = { like: '👍', dislike: '👎', comment: '💬' };
  var suggestions = {};      // id -> suggestion (open ones, rendered on the post)

  function anchorOf(ctx) {
    if (!ctx) return null;
    if (ctx.type === 'selection' && ctx.quote) return ctx;
    if (ctx.type === 'figure' && ctx.figure) return ctx;
    return null;
  }
  function anchorLabel(anchor) {
    if (!anchor) return 'General';
    if (anchor.type === 'figure') {
      return '[fig] ' + (anchor.figure.caption || anchor.figure.label || 'figure').slice(0, 110);
    }
    return '“' + anchor.quote.slice(0, 110) + (anchor.quote.length > 110 ? '…' : '') + '”';
  }

  /* --------------------------------------------------------------- DOM */
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  var panel = el('div', 'inq-panel');
  panel.innerHTML =
    '<div class="inq-resize" title="Drag to resize"></div>' +
    '<div class="inq-head">' +
      '<button class="inq-back" title="All chats" hidden>&#8592;</button>' +
      '<span class="inq-title">' + STAR + ' inquire</span>' +
      '<button class="inq-close" title="Close">&times;</button>' +
    '</div>' +
    '<div class="inq-anchorbar" hidden></div>' +
    '<div class="inq-body"></div>' +
    '<div class="inq-compose" hidden>' +
      '<textarea class="inq-input" rows="6" placeholder="Message this thread… (Enter to send, Shift+Enter for newline)"></textarea>' +
    '</div>';
  var toggle = el('button', 'inq-toggle', STAR + ' Chats');
  var chip = el('button', 'inq-chip', STAR + ' Chat');
  chip.hidden = true;
  var figBtn = el('button', 'inq-figbtn', STAR + ' Chat');
  figBtn.hidden = true;
  var hlLayer = el('div', 'inq-hl-layer');
  var pinLayer = el('div', 'inq-pin-layer');

  var $body = function () { return panel.querySelector('.inq-body'); };
  var $input = function () { return panel.querySelector('.inq-input'); };

  document.addEventListener('DOMContentLoaded', function () {
    document.body.appendChild(hlLayer);
    document.body.appendChild(pinLayer);
    document.body.appendChild(panel);
    document.body.appendChild(toggle);
    document.body.appendChild(chip);
    document.body.appendChild(figBtn);
    loadHistory();
    loadSuggestions();
    connect();
    wireSelection();
    wireFigures();
    wireCompose();
    wireResize();
    wireAnnotations();
    wireLineEdit();
    wirePens();
    window.addEventListener('resize', debounce(drawAnchors, 200));
    // Distill's template keeps transforming the DOM after load; re-anchor a
    // few times until layout settles.
    [400, 1200, 3000].forEach(function (t) {
      setTimeout(function () { drawAnchors(); renderSuggestions(); }, t);
    });
  });

  function debounce(fn, ms) {
    var t;
    return function () { clearTimeout(t); t = setTimeout(fn, ms); };
  }

  /* -------------------------------------------------------- panel views */
  function openPanel() {
    panel.classList.add('open');
    document.documentElement.classList.add('inq-shift');
    sessionStorage.setItem('inq-open', '1');
  }
  function closePanel() {
    panel.classList.remove('open');
    document.documentElement.classList.remove('inq-shift');
    sessionStorage.setItem('inq-open', '0');
    discardDraftIfEmpty();
    setView('list');
  }
  toggle.addEventListener('click', function () { setView('list'); openPanel(); });
  panel.querySelector('.inq-close').addEventListener('click', closePanel);
  panel.querySelector('.inq-back').addEventListener('click', function () {
    discardDraftIfEmpty();
    setView('list');
  });

  function discardDraftIfEmpty() {
    if (draft && view === 'draft') { draft = null; drawAnchors(); }
  }

  function setView(v) {
    view = v;
    sessionStorage.setItem('inq-view', v);
    var isThread = v !== 'list';
    panel.querySelector('.inq-back').hidden = !isThread;
    panel.querySelector('.inq-compose').hidden = !isThread;
    var bar = panel.querySelector('.inq-anchorbar');
    if (isThread) {
      var anchor = v === 'draft' ? (draft && draft.anchor) : (threads[v] && threads[v].anchor);
      bar.textContent = anchorLabel(anchor);
      bar.hidden = false;
      if (threads[v]) { threads[v].unread = false; }
      renderThread();
      setTimeout(function () { $input().focus(); }, 60);
    } else {
      bar.hidden = true;
      renderList();
    }
    drawAnchors();
  }

  function renderList() {
    var b = $body();
    b.className = 'inq-body inq-list';
    b.innerHTML = '';
    if (!threadOrder.length && !draft) {
      b.appendChild(el('div', 'inq-empty',
        'Select text or hover a figure and hit “' + STAR + ' Chat” to start a pinned conversation.'));
    }
    threadOrder.slice().reverse().forEach(function (tid) {
      var t = threads[tid];
      var last = t.messages[t.messages.length - 1];
      var item = el('div', 'inq-item' + (t.unread ? ' inq-item-unread' : ''));
      item.innerHTML =
        '<div class="inq-item-anchor">' + esc(anchorLabel(t.anchor)) + '</div>' +
        '<div class="inq-item-last">' +
          (last ? esc((last.role === 'user' ? 'You: ' : STAR + ' ') +
            (last.text || last.markdown || '').replace(/[#*`>\n]/g, ' ').slice(0, 90)) : '') +
        '</div>';
      item.addEventListener('click', function () { setView(tid); });
      b.appendChild(item);
    });
    var nb = el('button', 'inq-newchat', '+ New general chat');
    nb.addEventListener('click', function () {
      draft = { anchor: null };
      setView('draft');
    });
    b.appendChild(nb);
  }

  function renderThread() {
    // a re-render replaces chat DOM; close any line-edit session anchored
    // in it so its floating panel doesn't outlive the svg
    if (editState && !document.contains(editState.svg)) endLineEdit(false);
    var b = $body();
    b.className = 'inq-body inq-msgs';
    b.innerHTML = '';
    var t = view === 'draft' ? null : threads[view];
    if (!t || !t.messages.length) {
      b.appendChild(el('div', 'inq-empty', 'New conversation — ask away.'));
    } else {
      t.messages.forEach(function (m) { b.appendChild(renderMsg(m)); });
    }
    applyPendingMarks();
    b.scrollTop = b.scrollHeight;
  }

  /* ------------------------------------------------ span annotations -- */
  // Wrap the first occurrence of `quote` inside message element `mEl`.
  function wrapQuote(mEl, quote, cls, title) {
    var walker = document.createTreeWalker(mEl, NodeFilter.SHOW_TEXT, null);
    var nodes = [], text = '';
    while (walker.nextNode()) {
      nodes.push({ node: walker.currentNode, start: text.length });
      text += walker.currentNode.nodeValue;
    }
    var idx = text.indexOf(quote);
    if (idx < 0) return false;
    var end = idx + quote.length;
    var range = document.createRange();
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i], len = n.node.nodeValue.length;
      if (idx >= n.start && idx < n.start + len) range.setStart(n.node, idx - n.start);
      if (end > n.start && end <= n.start + len) range.setEnd(n.node, end - n.start);
    }
    var span = document.createElement('span');
    span.className = cls;
    if (title) span.title = title;
    try { range.surroundContents(span); } catch (e) { return false; }
    return span;
  }

  function applyPendingMarks() {
    pendingAnns.forEach(function (a, i) {
      var mEl = $body().querySelector('[data-mid="' + a.target.message + '"]');
      if (!mEl || mEl.querySelector('[data-ai="' + i + '"]')) return;
      var span = wrapQuote(mEl, a.quote, 'inq-ann inq-ann-' + a.kind,
        'Pending ' + a.kind + ' — click to view');
      if (span) {
        span.dataset.ai = String(i);
        span.addEventListener('click', function (e) {
          e.stopPropagation();
          showAnnView(i, span);
        });
      }
    });
  }

  // Click on a pending bubble: show what it holds + an explicit ✕ to remove.
  function showAnnView(i, span) {
    var a = pendingAnns[i];
    if (!a) return;
    var rect = span.getBoundingClientRect();
    var panelRect = panel.getBoundingClientRect();
    annBar.innerHTML =
      '<span class="inq-annview">' + (ANN_ICON[a.kind] || '💬') + ' ' + esc(a.kind) +
      (a.comment ? ' — <span class="inq-annview-c">' + esc(a.comment) + '</span>' : '') +
      '</span>' +
      '<button class="inq-annx" title="Remove this annotation">✕</button>';
    annBar.style.left = Math.max(8, rect.left - panelRect.left) + 'px';
    annBar.style.top = (rect.bottom - panelRect.top + 6) + 'px';
    annBar.hidden = false;
    annBar.querySelector('.inq-annx').addEventListener('click', function () {
      pendingAnns.splice(i, 1);
      hideAnnBar();
      renderThread();
    });
  }

  var annBar = el('div', 'inq-annbar');
  annBar.hidden = true;
  annBar.addEventListener('mousedown', function (e) { e.preventDefault(); });

  function hideAnnBar() { annBar.hidden = true; annBar.innerHTML = ''; }

  function wireAnnotations() {
    panel.appendChild(annBar);
    panel.addEventListener('mouseup', function (e) {
      if (annBar.contains(e.target)) return;
      setTimeout(function () {
        var sel = window.getSelection();
        var text = sel ? sel.toString().trim() : '';
        if (!text || text.length < 2 || sel.rangeCount === 0) { hideAnnBar(); return; }
        var node = sel.anchorNode;
        var mEl = node && (node.nodeType === 1 ? node : node.parentElement).closest('[data-mid]');
        if (!mEl || !mEl.dataset.mid || !$body().contains(mEl)) { hideAnnBar(); return; }
        var target = { message: mEl.dataset.mid, role: mEl.dataset.mrole };
        var rect = sel.getRangeAt(0).getBoundingClientRect();
        var panelRect = panel.getBoundingClientRect();
        annBar.innerHTML =
          '<button data-k="like">👍</button>' +
          '<button data-k="dislike">👎</button>' +
          '<button data-k="comment">💬</button>';
        annBar.style.left = Math.max(8, rect.left - panelRect.left) + 'px';
        annBar.style.top = (rect.bottom - panelRect.top + 6) + 'px';
        annBar.hidden = false;
        annBar.querySelectorAll('button').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var kind = btn.dataset.k;
            if (kind === 'comment') {
              annBar.innerHTML =
                '<input class="inq-anninput" placeholder="Your comment…">' +
                '<button data-ok="1">✓</button>';
              var input = annBar.querySelector('input');
              input.focus();
              function commit() {
                var c = input.value.trim();
                if (!c) return;
                pendingAnns.push({ kind: 'comment', target: target, quote: text.slice(0, 500), comment: c });
                hideAnnBar();
                window.getSelection().removeAllRanges();
                applyPendingMarks();
              }
              annBar.querySelector('[data-ok]').addEventListener('click', commit);
              input.addEventListener('keydown', function (ev) {
                if (ev.key === 'Enter') { ev.preventDefault(); commit(); }
                if (ev.key === 'Escape') hideAnnBar();
              });
            } else {
              pendingAnns.push({ kind: kind, target: target, quote: text.slice(0, 500) });
              hideAnnBar();
              window.getSelection().removeAllRanges();
              applyPendingMarks();
            }
          });
        });
      }, 10);
    });
    document.addEventListener('mousedown', function (e) {
      if (!annBar.contains(e.target)) hideAnnBar();
    });
  }

  function renderMsg(m) {
    if (m.role === 'user') {
      var wrap = el('div', 'inq-umsg');
      (m.annotations || []).forEach(function (a) {
        var card = el('div', 'inq-annmsg inq-annmsg-' + a.kind);
        card.innerHTML =
          '<span class="inq-annmsg-icon">' + (ANN_ICON[a.kind] || '💬') + '</span>' +
          '<span class="inq-annmsg-quote">“' + esc(a.quote) + '”</span>' +
          (a.comment ? '<div class="inq-annmsg-note">' + esc(a.comment) + '</div>' : '');
        wrap.appendChild(card);
      });
      if (m.text) {
        wrap.appendChild(el('div', 'inq-msg inq-q',
          '<div class="inq-qtext">' + esc(m.text) + '</div>'));
      }
      var qEl = wrap.querySelector('.inq-q') || wrap;
      qEl.dataset ? (qEl.dataset.mid = m.id || '', qEl.dataset.mrole = 'user') : null;
      return wrap;
    }
    var node = el('div', 'inq-msg inq-a' + (m.pending ? ' inq-pending' : ''));
    node.dataset.replyTo = m.inReplyTo || '';
    node.dataset.mid = m.inReplyTo ? 'a-' + m.inReplyTo : '';
    node.dataset.mrole = 'agent';
    if (m.stopped) {
      node.innerHTML = '⏹ stopped — send your next message when ready';
    } else if (m.pending) {
      node.innerHTML = '<span class="inq-spin"></span> Claude is thinking… ' +
        '<button class="inq-stopbtn" title="Stop the agent">⏹ stop</button>';
      node.querySelector('.inq-stopbtn').addEventListener('click', function () {
        var tid = view;
        fetch(API + '/stop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ thread: tid }),
        });
        markStopped(tid);
      });
    } else {
      node.innerHTML = renderMd(m.markdown);
      enhanceSvgAssets(node);
    }
    return node;
  }

  // Candidate SVGs in the chat that carry a figlines spec get inlined (an
  // <img> can't expose its inner DOM) with their own "✎ lines" button, so
  // the reader can tune connectors before a figure ever reaches the post.
  // Saving patches the ASSET file — the tuned spec is what the thread
  // agent installs later.
  var svgCache = {};
  function enhanceSvgAssets(root) {
    root.querySelectorAll('img[src*="/__inquire__/assets/"]').forEach(function (img) {
      var src = img.getAttribute('src');
      if (!/\.svg$/.test(src)) return;
      function apply(text) {
        if (text.indexOf('data-figlines') < 0 || !img.parentNode) return;
        var wrap = el('div', 'inq-svgwrap');
        wrap.innerHTML = text;
        var svg = wrap.querySelector('svg');
        if (!svg) return;
        wrap.dataset.asset = src.split('/').pop();
        img.parentNode.replaceChild(wrap, img);
        var btn = el('button', 'inq-svgwrap-edit', '✎ lines');
        wrap.appendChild(btn);
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          btn.hidden = true;
          startLineEdit(wrap, {
            asset: wrap.dataset.asset,
            onEnd: function () { btn.hidden = false; delete svgCache[src]; },
          });
        });
        wireElementAnnotations(wrap);
      }
      if (svgCache[src] != null) apply(svgCache[src]);
      else fetch(src).then(function (r) { return r.text(); })
        .then(function (t) { svgCache[src] = t; apply(t); })
        .catch(function () {});
    });
  }

  // The agent patched a candidate (or another tab tuned it): refresh the
  // inlined copy in place — no re-post, no reload.
  function refreshAsset(name) {
    Object.keys(svgCache).forEach(function (src) {
      if (src.split('/').pop() === name) delete svgCache[src];
    });
    document.querySelectorAll('.inq-svgwrap[data-asset="' + name + '"]').forEach(function (wrap) {
      if (editState && wrap.contains(editState.svg)) return; // don't clobber a live edit
      var src = API + '/assets/' + name;
      fetch(src).then(function (r) { return r.text(); }).then(function (t) {
        svgCache[src] = t;
        var btn = wrap.querySelector('.inq-svgwrap-edit');
        wrap.innerHTML = t;
        if (btn) wrap.appendChild(btn);
        wireElementAnnotations(wrap);
        wrap.classList.add('inq-flash');
        setTimeout(function () { wrap.classList.remove('inq-flash'); }, 800);
      }).catch(function () {});
    });
    // cache-bust plain <img> assets (PNG candidates)
    document.querySelectorAll('img[src*="' + API + '/assets/' + name + '"]').forEach(function (img) {
      img.src = img.src.split('?')[0] + '?v=' + Date.now();
    });
  }

  // Element-level pointing on candidates: click a connector (or any
  // id-carrying element) to attach 👍/👎/💬 to THAT element — the
  // annotation reaches the agent as target.element {asset, id}, replacing
  // "the third line from THE" prose.
  function wireElementAnnotations(wrap) {
    var svg = wrap.querySelector('svg');
    if (!svg) return;
    applyPendingElementMarks(wrap);
    svg.addEventListener('mouseover', function (e) {
      if (editState && editState.svg === svg) return;
      var t = e.target.closest && e.target.closest('[data-conn],[data-conn-arrow]');
      if (t) t.classList.add('inq-el-hover');
    });
    svg.addEventListener('mouseout', function (e) {
      var t = e.target.closest && e.target.closest('[data-conn],[data-conn-arrow]');
      if (t) t.classList.remove('inq-el-hover');
    });
    svg.addEventListener('click', function (e) {
      if (editState && editState.svg === svg) return; // edit mode owns clicks
      var t = e.target.closest && e.target.closest('[data-conn],[data-conn-arrow],[id]');
      if (!t || !svg.contains(t)) return;
      var id = t.getAttribute('data-conn') || t.getAttribute('data-conn-arrow') || t.id;
      if (!id) return;
      e.stopPropagation();
      showElementAnnBar(wrap, t, id);
    });
  }

  function applyPendingElementMarks(wrap) {
    pendingAnns.forEach(function (a) {
      var elt = a.target.element;
      if (!elt || elt.asset !== wrap.dataset.asset) return;
      var t = wrap.querySelector('[data-conn="' + elt.id + '"]') ||
              wrap.querySelector('#' + CSS.escape(elt.id));
      if (t) { t.classList.add('inq-el-marked'); }
    });
  }

  function showElementAnnBar(wrap, target, id) {
    var rect = target.getBoundingClientRect();
    var panelRect = panel.getBoundingClientRect();
    var annTarget = { element: { asset: wrap.dataset.asset, id: id } };
    var quote = id + ' in ' + wrap.dataset.asset;
    annBar.innerHTML =
      '<span class="inq-annview">' + esc(id) + '</span>' +
      '<button data-k="like">👍</button>' +
      '<button data-k="dislike">👎</button>' +
      '<button data-k="comment">💬</button>';
    annBar.style.left = Math.max(8, rect.left - panelRect.left) + 'px';
    annBar.style.top = (rect.bottom - panelRect.top + 6) + 'px';
    annBar.hidden = false;
    annBar.querySelectorAll('button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var kind = btn.dataset.k;
        if (kind === 'comment') {
          annBar.innerHTML =
            '<span class="inq-annview">' + esc(id) + '</span>' +
            '<input class="inq-anninput" placeholder="What about this element…">' +
            '<button data-ok="1">✓</button>';
          var input = annBar.querySelector('input');
          input.focus();
          function commit() {
            var c = input.value.trim();
            if (!c) return;
            pendingAnns.push({ kind: 'comment', target: annTarget, quote: quote, comment: c });
            hideAnnBar();
            applyPendingElementMarks(wrap);
          }
          annBar.querySelector('[data-ok]').addEventListener('click', commit);
          input.addEventListener('keydown', function (ev) {
            if (ev.key === 'Enter') { ev.preventDefault(); commit(); }
            if (ev.key === 'Escape') hideAnnBar();
          });
        } else {
          pendingAnns.push({ kind: kind, target: annTarget, quote: quote });
          hideAnnBar();
          applyPendingElementMarks(wrap);
        }
      });
    });
  }

  function markStopped(tid) {
    var t = threads[tid];
    if (!t) return;
    t.messages.forEach(function (m) {
      if (m.role === 'claude' && m.pending) { m.pending = false; m.stopped = true; }
    });
    if (view === tid) renderThread();
  }

  /* ----------------------------------------------------------- history */
  function ensureThread(tid, anchor) {
    if (!threads[tid]) {
      threads[tid] = { id: tid, anchor: anchor || null, messages: [], unread: false };
      threadOrder.push(tid);
    } else if (anchor && !threads[tid].anchor) {
      threads[tid].anchor = anchor;
    }
    return threads[tid];
  }

  /* -------------------------------------------------- suggestions ----- */
  function loadSuggestions() {
    fetch(API + '/suggestions').then(function (r) { return r.json(); }).then(function (list) {
      list.forEach(function (s) { suggestions[s.id] = s; });
      renderSuggestions();
    }).catch(function () {});
  }

  function renderSuggestions() {
    document.querySelectorAll('.inq-sug').forEach(function (n) { n.remove(); });
    document.querySelectorAll('.inq-sug-mark').forEach(function (n) {
      n.classList.remove('inq-sug-mark');
    });
    Object.keys(suggestions).forEach(function (id) {
      var s = suggestions[id];
      var block = null;
      if (s.quote) {
        var range = locateQuote(s.quote);
        if (range) {
          var node = range.startContainer;
          block = (node.nodeType === 1 ? node : node.parentElement)
            .closest('p, figure, d-figure, h2, h3, div.aside-box, table');
        }
      }
      var card = el('div', 'inq-sug');
      card.dataset.sid = id;
      card.innerHTML =
        '<div class="inq-sug-head">💡 suggestion <span class="inq-sug-thread">' + esc(s.thread) + '</span>' +
        (s.title ? ' — ' + esc(s.title) : '') + '</div>' +
        (s.note ? '<div class="inq-sug-note">' + esc(s.note) + '</div>' : '') +
        '<div class="inq-sug-preview">' + (s.type === 'delete'
          ? '<em>proposes removing the marked content</em>' : (s.content || '')) + '</div>' +
        '<div class="inq-sug-actions">' +
          '<button class="inq-sug-accept">Accept</button>' +
          (s.type !== 'delete' ? '<button class="inq-sug-editaccept">✎ Accept with edits</button>' : '') +
          '<button class="inq-sug-comment">Request change</button>' +
          '<span class="inq-sug-pending"></span>' +
        '</div>';
      if (block) {
        if (s.type !== 'insert-after') block.classList.add('inq-sug-mark');
        block.parentNode.insertBefore(card, block.nextSibling);
      } else {
        // anchor not locatable in the rendered page: dock the card at the top
        var article = document.querySelector('d-article') || document.body;
        article.insertBefore(card, article.firstChild);
      }
      card.querySelector('.inq-sug-accept').addEventListener('click', function () {
        fetch(API + '/suggestion-accept', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: id }),
        }).then(function (r) {
          if (!r.ok) r.json().then(function (e) {
            card.querySelector('.inq-sug-pending').textContent = '⚠ ' + (e.error || 'failed');
          });
          // on success the post file changes and the page auto-reloads
        });
      });
      // "Accept with edits": the proposed content becomes editable in place;
      // Apply sends the reader's version (both versions are logged server-side).
      var editBtn = card.querySelector('.inq-sug-editaccept');
      if (editBtn) editBtn.addEventListener('click', function () {
        var preview = card.querySelector('.inq-sug-preview');
        var actions = card.querySelector('.inq-sug-actions');
        var origHtml = preview.innerHTML;
        preview.contentEditable = 'true';
        preview.classList.add('inq-sug-editing');
        preview.focus();
        actions.innerHTML =
          '<button class="inq-sug-accept">✓ Apply edited</button>' +
          '<button class="inq-sug-editcancel">✗ Cancel</button>' +
          '<span class="inq-sug-pending"></span>';
        actions.querySelector('.inq-sug-accept').addEventListener('click', function () {
          fetch(API + '/suggestion-accept', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: id, edited: preview.innerHTML }),
          }).then(function (r) {
            if (!r.ok) r.json().then(function (e) {
              actions.querySelector('.inq-sug-pending').textContent = '⚠ ' + (e.error || 'failed');
            });
            // on success the post file changes and the page auto-reloads
          });
        });
        actions.querySelector('.inq-sug-editcancel').addEventListener('click', function () {
          preview.contentEditable = 'false';
          preview.classList.remove('inq-sug-editing');
          preview.innerHTML = origHtml;
          renderSuggestions();
        });
      });
      // "Request change": feedback goes to the owning thread immediately (as
      // an annotation-only message) and the suggestion leaves the page.
      card.querySelector('.inq-sug-comment').addEventListener('click', function () {
        var slot = card.querySelector('.inq-sug-pending');
        slot.innerHTML = '';
        var ta = el('textarea', 'inq-sug-ta');
        ta.placeholder = 'What should change? (Enter to send, Shift+Enter for newline)';
        ta.rows = 3;
        var send = el('button', 'inq-sug-ta-send', 'Send');
        slot.appendChild(ta);
        slot.appendChild(send);
        ta.focus();
        function commit() {
          var c = ta.value.trim();
          if (!c) return;
          var ann = { kind: 'comment', target: { suggestion: id }, quote: s.title || s.type, comment: c };
          fetch(API + '/ask', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ thread: s.thread, question: '', annotations: [ann] }),
          }).then(function (r) { return r.json(); }).then(function (d) {
            var t = ensureThread(d.thread, null);
            t.messages.push({ role: 'user', id: d.id, text: '', annotations: [ann] });
            t.messages.push({ role: 'claude', inReplyTo: d.id, pending: true });
            if (view === d.thread) renderThread();
          });
          fetch(API + '/suggestion-dismiss', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: id, comment: c }),
          });
          delete suggestions[id];
          renderSuggestions();
          if (s.thread in threads) { setView(s.thread); openPanel(); }
        }
        send.addEventListener('click', commit);
        ta.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); commit(); }
          if (ev.key === 'Escape') renderSuggestions();
        });
      });
    });
  }

  function loadHistory() {
    fetch(API + '/history').then(function (r) { return r.json(); }).then(function (log) {
      log.forEach(function (e) {
        if (e.type !== 'message') return;
        var t = ensureThread(e.thread, e.role === 'user' ? anchorOf(e.context) : null);
        if (e.role === 'user') {
          t.messages.push({ role: 'user', id: e.id, text: e.text, annotations: e.annotations });
          t.messages.push({ role: 'claude', inReplyTo: e.id, pending: true });
        } else {
          resolveReply(t, e.inReplyTo, e.markdown);
        }
      });
      var v = sessionStorage.getItem('inq-view');
      if (sessionStorage.getItem('inq-open') === '1') {
        setView(v && v !== 'draft' && threads[v] ? v : 'list');
        openPanel();
      } else {
        drawAnchors();
      }
    }).catch(function () {});
  }

  function resolveReply(t, inReplyTo, markdown) {
    for (var i = 0; i < t.messages.length; i++) {
      var m = t.messages[i];
      if (m.role === 'claude' && m.inReplyTo === inReplyTo) {
        m.pending = false;
        m.markdown = markdown;
        return;
      }
    }
    t.messages.push({ role: 'claude', inReplyTo: inReplyTo, markdown: markdown });
  }

  /* --------------------------------------------------------------- SSE */
  function connect() {
    var es = new EventSource(API + '/events');
    es.addEventListener('reload', function () { location.reload(); });
    es.addEventListener('answer', function (ev) {
      var d = JSON.parse(ev.data);
      var t = ensureThread(d.thread, null);
      resolveReply(t, d.inReplyTo, d.markdown);
      if (view === d.thread) {
        renderThread();
      } else {
        t.unread = true;
        if (view === 'list') renderList();
        drawAnchors();
      }
    });
    es.addEventListener('stopped', function (ev) {
      markStopped(JSON.parse(ev.data).thread);
    });
    es.addEventListener('suggestion', function (ev) {
      var s = JSON.parse(ev.data);
      if (!suggestions[s.id]) { suggestions[s.id] = s; renderSuggestions(); }
    });
    es.addEventListener('suggestion-accepted', function (ev) {
      delete suggestions[JSON.parse(ev.data).id];
      // the accepted patch changes the post file, which triggers a reload
    });
    es.addEventListener('suggestion-dismissed', function (ev) {
      var id = JSON.parse(ev.data).id;
      if (suggestions[id]) { delete suggestions[id]; renderSuggestions(); }
    });
    es.addEventListener('asset-updated', function (ev) {
      refreshAsset(JSON.parse(ev.data).asset);
    });
  }

  /* ------------------------------------------------------- anchoring -- */
  // Re-find a quote in the rendered article by normalized text search and
  // return a Range, or null if the text has changed since the pin was made.
  function locateQuote(quote) {
    var root = document.querySelector('d-article') || document.body;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentElement;
        if (!p || p.closest('.inq-panel, script, style')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    var text = '';
    var map = [];
    var prevSpace = true;
    while (walker.nextNode()) {
      var n = walker.currentNode;
      var v = n.nodeValue;
      for (var i = 0; i < v.length; i++) {
        var c = v[i];
        if (/\s/.test(c)) {
          if (prevSpace) continue;
          c = ' ';
          prevSpace = true;
        } else {
          prevSpace = false;
        }
        text += c;
        map.push({ node: n, offset: i });
      }
    }
    var needle = quote.replace(/\s+/g, ' ').trim();
    if (!needle) return null;
    var idx = text.indexOf(needle);
    if (idx < 0) return null;
    var s = map[idx];
    var e = map[idx + needle.length - 1];
    var range = document.createRange();
    try {
      range.setStart(s.node, s.offset);
      range.setEnd(e.node, e.offset + 1);
    } catch (err) { return null; }
    return range;
  }

  function locateFigure(fig) {
    if (fig.id) {
      var byId = document.getElementById(fig.id);
      if (byId) return byId;
    }
    var figures = document.querySelectorAll('figure, d-figure');
    return figures[fig.index] || null;
  }

  function pageRect(r) {
    return {
      left: r.left + window.scrollX, top: r.top + window.scrollY,
      width: r.width, height: r.height,
    };
  }

  function drawAnchors() {
    hlLayer.innerHTML = '';
    pinLayer.innerHTML = '';
    pins = {};
    var entries = threadOrder.map(function (tid) {
      return { key: tid, anchor: threads[tid].anchor, unread: threads[tid].unread };
    });
    if (draft) entries.push({ key: 'draft', anchor: draft.anchor, unread: false });
    entries.forEach(function (en) {
      if (!en.anchor) return;
      var active = view === en.key;
      var pinPos = null;
      var orphaned = false;
      if (en.anchor.type === 'selection') {
        var range = locateQuote(en.anchor.quote);
        if (!range) {
          // Anchor text changed (e.g. the post was edited). Keep the pin
          // at its last-known position instead of vanishing.
          var cached = en.key !== 'draft' && localStorage.getItem('inq-pin-' + en.key);
          if (!cached) return; // never located: reachable via the list only
          pinPos = JSON.parse(cached);
          orphaned = true;
        }
        var rects = orphaned ? [] : range.getClientRects();
        for (var i = 0; i < rects.length; i++) {
          if (rects[i].width < 2) continue;
          var pr = pageRect(rects[i]);
          var hl = el('div', 'inq-hl' + (active ? ' inq-active' : ''));
          hl.style.left = pr.left + 'px';
          hl.style.top = pr.top + 'px';
          hl.style.width = pr.width + 'px';
          hl.style.height = pr.height + 'px';
          hlLayer.appendChild(hl);
          if (!pinPos) pinPos = { x: pr.left + pr.width + 6, y: pr.top - 8 };
        }
      } else if (en.anchor.type === 'figure') {
        var fig = locateFigure(en.anchor.figure);
        if (!fig) return;
        var fr = pageRect(fig.getBoundingClientRect());
        var box = el('div', 'inq-hl-box' + (active ? ' inq-active' : ''));
        box.style.left = fr.left + 'px';
        box.style.top = fr.top + 'px';
        box.style.width = fr.width + 'px';
        box.style.height = fr.height + 'px';
        hlLayer.appendChild(box);
        pinPos = { x: fr.left + fr.width - 34, y: fr.top + 8 };
      }
      if (!pinPos) return;
      if (!orphaned && en.key !== 'draft') {
        localStorage.setItem('inq-pin-' + en.key, JSON.stringify(pinPos));
      }
      var pin = el('button',
        'inq-pin' + (active ? ' inq-active' : '') + (en.unread ? ' inq-unread' : '') +
        (orphaned ? ' inq-orphan' : ''), STAR);
      pin.style.left = pinPos.x + 'px';
      pin.style.top = pinPos.y + 'px';
      pin.title = en.key === 'draft' ? 'New chat (unsent)'
        : orphaned ? 'Open this chat (the anchored text has changed since)'
        : 'Open this chat';
      pin.addEventListener('click', function () {
        setView(en.key === 'draft' ? 'draft' : en.key);
        openPanel();
      });
      pinLayer.appendChild(pin);
      pins[en.key] = pin;
    });
  }

  /* --------------------------------------------------------- selection */
  function sectionOf(node) {
    var e = node && (node.nodeType === 1 ? node : node.parentElement);
    while (e && e !== document.body) {
      var prev = e;
      while ((prev = prev.previousElementSibling)) {
        if (/^H[1-4]$/.test(prev.tagName)) return prev.textContent.trim();
      }
      e = e.parentElement;
    }
    return null;
  }

  function startDraft(anchor) {
    draft = { anchor: anchor };
    setView('draft');
    openPanel();
    drawAnchors();
  }

  // Show the "✳ Chat" chip for the current selection; returns false when
  // there is no usable selection (caller decides whether to hide the chip).
  function maybeShowChip() {
    var sel = window.getSelection();
    var text = sel ? sel.toString().trim() : '';
    if (text.length < 3 || sel.rangeCount === 0 ||
        (sel.anchorNode && sel.anchorNode.parentElement &&
         sel.anchorNode.parentElement.closest('.inq-panel'))) {
      return false;
    }
    var rect = sel.getRangeAt(0).getBoundingClientRect();
    chip.style.left = Math.max(8, rect.left + rect.width / 2 - 40 + window.scrollX) + 'px';
    chip.style.top = (rect.bottom + 8 + window.scrollY) + 'px';
    chip.hidden = false;
    var anchorNode = sel.anchorNode;
    var block = anchorNode && anchorNode.parentElement
      ? anchorNode.parentElement.closest('p,li,figcaption,h1,h2,h3,h4,td,blockquote,d-title')
      : null;
    chip.onclick = function () {
      chip.hidden = true;
      var quote = text.slice(0, 2000);
      window.getSelection().removeAllRanges();
      startDraft({
        type: 'selection',
        quote: quote,
        paragraph: block ? block.textContent.trim().slice(0, 1500) : null,
        section: sectionOf(anchorNode),
      });
    };
    return true;
  }

  function wireSelection() {
    document.addEventListener('mouseup', function (e) {
      if (panel.contains(e.target) || e.target === chip || e.target.closest('.inq-pin')) return;
      setTimeout(function () {
        if (!maybeShowChip()) chip.hidden = true;
      }, 10);
    });
    document.addEventListener('mousedown', function (e) {
      if (e.target !== chip) chip.hidden = true;
    });
    // Touch: long-press selection (and its drag handles) never ends in a
    // useful mouseup, so follow selectionchange instead. Only ever SHOW the
    // chip here — hiding is left to the mousedown handler above, otherwise
    // the tap on the chip itself (which collapses the selection) would hide
    // it before its click lands.
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
      var selTimer = null;
      document.addEventListener('selectionchange', function () {
        clearTimeout(selTimer);
        selTimer = setTimeout(maybeShowChip, 350);
      });
    }
  }

  /* ----------------------------------------------------------- figures */
  function wireFigures() {
    var current = null;
    function onPoint(e) {
      if (!e.target.closest) return;
      var fig = e.target.closest('figure, d-figure');
      if (fig && !panel.contains(fig)) {
        current = fig;
        var r = fig.getBoundingClientRect();
        figBtn.style.left = (r.right - 92 + window.scrollX) + 'px';
        figBtn.style.top = (r.top + 6 + window.scrollY) + 'px';
        figBtn.hidden = false;
      } else if (!e.target.closest('.inq-figbtn') && !fig) {
        figBtn.hidden = true;
      }
    }
    document.addEventListener('mouseover', onPoint);
    document.addEventListener('touchstart', onPoint, { passive: true }); // tap = hover on touch
    figBtn.addEventListener('click', function () {
      if (!current) return;
      var figures = Array.prototype.slice.call(document.querySelectorAll('figure, d-figure'));
      var idx = figures.indexOf(current);
      var cap = current.querySelector('figcaption');
      figBtn.hidden = true;
      startDraft({
        type: 'figure',
        figure: {
          index: idx,
          id: current.id || null,
          label: 'figure #' + (idx + 1),
          caption: cap ? cap.textContent.trim().slice(0, 600) : null,
          htmlHead: current.innerHTML.replace(/\s+/g, ' ').slice(0, 600),
        },
        section: sectionOf(current),
      });
    });
  }

  /* ------------------------------------------------ paragraph edit pen */
  // Every paragraph gets a hover ✎ pen: click, edit the text in place,
  // Save. The server patches the post source and logs before/after, so
  // hand edits can be meta-analysed later.
  var penBtn = el('button', 'inq-pen', '✎');
  penBtn.hidden = true;
  penBtn.title = 'Edit this paragraph (logged)';
  var penTarget = null;
  var editingP = null;

  function normText(s) { return s.replace(/\s+/g, ' ').trim(); }

  function wirePens() {
    document.body.appendChild(penBtn);
    function onPoint(e) {
      if (!e.target.closest || editingP) return;
      if (e.target === penBtn) return;
      var p = e.target.closest('p');
      if (p && !panel.contains(p) && !p.closest('.inq-sug') &&
          (p.closest('d-article') || p.closest('article') || p.closest('d-abstract')) &&
          !p.querySelector('svg') && !p.querySelector('.katex')) {
        penTarget = p;
        var r = p.getBoundingClientRect();
        penBtn.style.left = (r.right - 24 + window.scrollX) + 'px';
        penBtn.style.top = (r.top - 4 + window.scrollY) + 'px';
        penBtn.hidden = false;
      } else if (!p && !e.target.closest('.inq-pen')) {
        penBtn.hidden = true;
      }
    }
    document.addEventListener('mouseover', onPoint);
    document.addEventListener('touchstart', onPoint, { passive: true }); // tap = hover on touch
    penBtn.addEventListener('click', function () {
      if (!penTarget) return;
      startParaEdit(penTarget);
    });
  }

  function startParaEdit(p) {
    penBtn.hidden = true;
    editingP = p;
    var origHtml = p.innerHTML;
    var origQuote = normText(p.textContent);
    p.contentEditable = 'true';
    p.classList.add('inq-editing');
    p.focus();
    var ctl = el('div', 'inq-editctl',
      '<button data-save>✓ Save</button><button data-cancel>✗ Cancel</button>' +
      '<span class="inq-editctl-note">edits are logged</span>');
    var r = p.getBoundingClientRect();
    ctl.style.left = (r.left + window.scrollX) + 'px';
    ctl.style.top = (r.bottom + window.scrollY + 4) + 'px';
    document.body.appendChild(ctl);
    function done() {
      p.contentEditable = 'false';
      p.classList.remove('inq-editing');
      ctl.remove();
      editingP = null;
    }
    ctl.querySelector('[data-save]').addEventListener('click', function () {
      var newHtml = p.innerHTML;
      if (newHtml === origHtml) { done(); return; }
      fetch(API + '/paragraph-edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quote: origQuote, html: newHtml }),
      }).then(function (r2) {
        if (r2.ok) { done(); } // the file change triggers a page reload
        else r2.json().then(function (e) {
          ctl.querySelector('.inq-editctl-note').textContent = '⚠ ' + (e.error || 'failed');
        });
      });
    });
    ctl.querySelector('[data-cancel]').addEventListener('click', function () {
      p.innerHTML = origHtml;
      done();
    });
  }

  /* ----------------------------------------------- connector edit mode */
  // Figures carrying a <script data-figlines> spec get a "✎ lines" button:
  // drag one handle per bundle (or solo connector), slide global params,
  // watch every affected path recompute live, then Save (server patches
  // the post) or Cancel. Handles are few by design — that's the point.
  var lineBtn = el('button', 'inq-figbtn inq-linebtn', '✎ lines');
  lineBtn.hidden = true;
  var editState = null; // {fig, svg, spec, orig, panel}

  function wireLineEdit() {
    document.body.appendChild(lineBtn);
    document.addEventListener('mouseover', function (e) {
      if (!e.target.closest || editState) return;
      var fig = e.target.closest('figure, d-figure');
      if (fig && fig.querySelector('script[data-figlines]')) {
        var r = fig.getBoundingClientRect();
        lineBtn.style.left = (r.right - 92 + window.scrollX) + 'px';
        lineBtn.style.top = (r.top + 40 + window.scrollY) + 'px';
        lineBtn.hidden = false;
        lineBtn.onclick = function () { startLineEdit(fig); };
      } else if (!e.target.closest('.inq-linebtn')) {
        lineBtn.hidden = true;
      }
    });
  }

  function specOf(fig) {
    try { return JSON.parse(fig.querySelector('script[data-figlines]').textContent); }
    catch (e) { return null; }
  }

  function regenInto(svg, spec) {
    window.figlines.generate(spec).forEach(function (p) {
      var elp = svg.querySelector('[data-conn="' + p.id + '"]');
      if (elp) elp.setAttribute('d', p.d);
      if (p.arrow) {
        var ea = svg.querySelector('[data-conn-arrow="' + p.id + '"]');
        if (ea) ea.setAttribute('transform', p.arrow.transform);
      }
    });
  }

  function connStyle(c, spec) {
    return c.style || (spec.params && spec.params.style) || 'ortho';
  }

  function startLineEdit(fig, opts) {
    var spec = specOf(fig);
    var svg = fig.querySelector('svg');
    if (!spec || !svg || !window.figlines) return;
    if (editState) endLineEdit(true);
    lineBtn.hidden = true;
    var orig = {};
    svg.querySelectorAll('[data-conn]').forEach(function (p) {
      orig[p.getAttribute('data-conn')] = p.getAttribute('d');
    });
    var origArrows = {};
    svg.querySelectorAll('[data-conn-arrow]').forEach(function (p) {
      origArrows[p.getAttribute('data-conn-arrow')] = p.getAttribute('transform');
    });
    spec.tune = spec.tune || {};
    editState = { fig: fig, svg: svg, spec: spec, orig: orig, origArrows: origArrows, opts: opts || {} };

    var svgPt = function (e) {
      var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
      return pt.matrixTransform(svg.getScreenCTM().inverse());
    };

    // Corridor handles (ortho): one handle per corridor; dragging slides the
    // whole highway (tune[name].dpos) with every lane riding along.
    Object.keys(spec.corridors || {}).forEach(function (name) {
      var corr = spec.corridors[name];
      var horiz = corr.axis !== 'v';
      var riders = (spec.connectors || []).filter(function (c) {
        return (c.via || []).indexOf(name) >= 0;
      });
      var h = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      h.setAttribute('r', 7);
      h.setAttribute('class', 'inq-handle inq-handle-corr');
      function place() {
        var t = spec.tune[name] || {};
        var pos = corr.pos + (t.dpos || 0);
        var along = 0, n = 0;
        riders.forEach(function (c) {
          var f = spec.nodes[c.from], to = spec.nodes[c.to];
          if (f) { along += horiz ? f.x : f.y; n++; }
          if (to) { along += horiz ? to.x : to.y; n++; }
        });
        along = n ? along / n : 40;
        h.setAttribute('cx', horiz ? along : pos);
        h.setAttribute('cy', horiz ? pos : along);
      }
      place();
      h.addEventListener('mousedown', function (e) {
        e.preventDefault(); e.stopPropagation();
        var t0 = (spec.tune[name] || {}).dpos || 0;
        var p0 = svgPt(e);
        var drag = function (ev) {
          var pnow = svgPt(ev);
          spec.tune[name] = Object.assign({}, spec.tune[name],
            { dpos: t0 + (horiz ? pnow.y - p0.y : pnow.x - p0.x) });
          regenInto(svg, spec);
          place();
        };
        function up() {
          document.removeEventListener('mousemove', drag);
          document.removeEventListener('mouseup', up);
        }
        document.addEventListener('mousemove', drag);
        document.addEventListener('mouseup', up);
      });
      svg.appendChild(h);
    });

    // one handle per bundle / solo CURVE connector, placed at curve
    // midpoints (ortho connectors are fully determined by their endpoints,
    // corridors, and params — no per-connector handle)
    var groups = {};
    (spec.connectors || []).forEach(function (c) {
      if (connStyle(c, spec) === 'curve') groups[c.bundle || c.id] = true;
    });
    Object.keys(groups).forEach(function (key) {
      var members = (spec.connectors || []).filter(function (c) { return (c.bundle || c.id) === key; });
      var h = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      h.setAttribute('r', 7);
      h.setAttribute('class', 'inq-handle');
      function place() {
        var mx = 0, my = 0;
        members.forEach(function (c) {
          var pe = svg.querySelector('[data-conn="' + c.id + '"]');
          var mid = pe.getPointAtLength(pe.getTotalLength() / 2);
          mx += mid.x; my += mid.y;
        });
        h.setAttribute('cx', mx / members.length);
        h.setAttribute('cy', my / members.length);
      }
      place();
      var drag = null;
      h.addEventListener('mousedown', function (e) {
        e.preventDefault(); e.stopPropagation();
        var t0 = Object.assign({ dx: 0, dy: 0 }, spec.tune[key]);
        var p0 = svgPt(e);
        drag = function (ev) {
          var p = svgPt(ev);
          spec.tune[key] = Object.assign({}, spec.tune[key],
            { dx: t0.dx + (p.x - p0.x), dy: t0.dy + (p.y - p0.y) });
          regenInto(svg, spec);
          place();
        };
        function up() {
          document.removeEventListener('mousemove', drag);
          document.removeEventListener('mouseup', up);
        }
        document.addEventListener('mousemove', drag);
        document.addEventListener('mouseup', up);
      });
      svg.appendChild(h);
    });

    // Connector ops menu: click a connector in edit mode to select it and
    // get candidate operations — lock/unlock, depart/arrive sides, arrow —
    // each HOVER-PREVIEWED live (Sketch-n-Sketch pattern) and committed on
    // click. Locked connectors get a visual badge, travel in spec.locks,
    // and the agent-side apply tool refuses to touch them.
    spec.locks = spec.locks || [];
    function markLocks() {
      svg.querySelectorAll('[data-conn]').forEach(function (pp) {
        pp.classList.toggle('inq-locked', spec.locks.indexOf(pp.getAttribute('data-conn')) >= 0);
      });
    }
    markLocks();
    var opsPanel = null;
    function closeOps() {
      if (opsPanel) { opsPanel.remove(); opsPanel = null; }
      svg.querySelectorAll('.inq-el-selected').forEach(function (n) { n.classList.remove('inq-el-selected'); });
    }
    function connOf(id) {
      return (spec.connectors || []).filter(function (c) { return c.id === id; })[0];
    }
    function previewChange(id, change) {
      var clone = JSON.parse(JSON.stringify(spec));
      var c = clone.connectors.filter(function (k) { return k.id === id; })[0];
      Object.assign(c, change);
      regenInto(svg, clone);
    }
    function commitChange(id, change) {
      Object.assign(connOf(id), change);
      regenInto(svg, spec);
    }
    function selectConn(id, elp) {
      closeOps();
      var conn = connOf(id);
      if (!conn) return;
      elp.classList.add('inq-el-selected');
      var locked = spec.locks.indexOf(id) >= 0;
      var dirRow = function (key, cur) {
        return ['up', 'down', 'left', 'right'].map(function (d) {
          return '<button data-dir="' + key + ':' + d + '" class="' +
            (cur === d ? 'inq-ops-cur' : '') + '">' +
            ({ up: '↑', down: '↓', left: '←', right: '→' })[d] + '</button>';
        }).join('');
      };
      opsPanel = el('div', 'inq-ops');
      opsPanel.innerHTML =
        '<div class="inq-ops-t">' + esc(id) + '</div>' +
        '<button data-op="lock">' + (locked ? '🔓 unlock' : '🔒 lock — agent may not touch') + '</button>' +
        '<div class="inq-ops-row">depart ' + dirRow('depart', conn.depart) + '</div>' +
        '<div class="inq-ops-row">arrive ' + dirRow('arrive', conn.arrive) + '</div>' +
        '<button data-op="arrow">' + (conn.arrow === false ? 'add arrowhead' : 'remove arrowhead') + '</button>';
      var r = elp.getBoundingClientRect();
      opsPanel.style.left = (r.left + window.scrollX) + 'px';
      opsPanel.style.top = (r.bottom + window.scrollY + 6) + 'px';
      document.body.appendChild(opsPanel);
      opsPanel.querySelectorAll('[data-dir]').forEach(function (btn) {
        var kv = btn.dataset.dir.split(':');
        var change = {}; change[kv[0]] = kv[1];
        btn.addEventListener('mouseenter', function () { previewChange(id, change); });
        btn.addEventListener('mouseleave', function () { regenInto(svg, spec); });
        btn.addEventListener('click', function () { commitChange(id, change); selectConn(id, elp); });
      });
      opsPanel.querySelector('[data-op="arrow"]').addEventListener('mouseenter', function () {
        previewChange(id, { arrow: conn.arrow === false });
      });
      opsPanel.querySelector('[data-op="arrow"]').addEventListener('mouseleave', function () {
        regenInto(svg, spec);
      });
      opsPanel.querySelector('[data-op="arrow"]').addEventListener('click', function () {
        commitChange(id, { arrow: conn.arrow === false ? true : false });
        selectConn(id, elp);
      });
      opsPanel.querySelector('[data-op="lock"]').addEventListener('click', function () {
        var i = spec.locks.indexOf(id);
        if (i >= 0) spec.locks.splice(i, 1); else spec.locks.push(id);
        markLocks();
        selectConn(id, elp);
      });
    }
    var onConnClick = function (e) {
      var t = e.target.closest && e.target.closest('[data-conn]');
      if (t && svg.contains(t)) {
        e.stopPropagation();
        selectConn(t.getAttribute('data-conn'), t);
      } else if (!e.target.closest('.inq-ops')) {
        closeOps();
      }
    };
    svg.addEventListener('click', onConnClick);
    editState.onConnClick = onConnClick;
    editState.closeOps = closeOps;

    // param sliders + save/cancel
    var panel = el('div', 'inq-linepanel');
    var params = spec.params || (spec.params = {});
    var rows = Object.keys(params).filter(function (k) {
      return typeof params[k] === 'number';
    }).map(function (k) {
      var v0 = params[k];
      var max = (k.toLowerCase().indexOf('k') === k.length - 1 && v0 <= 1) ? 1 : Math.max(40, v0 * 3);
      return '<label>' + esc(k) + ' <input type="range" data-p="' + esc(k) + '" min="0" max="' + max +
        '" step="' + (max <= 1 ? 0.02 : 1) + '" value="' + v0 + '"><span>' + v0 + '</span></label>';
    }).join('');
    panel.innerHTML = '<div class="inq-linepanel-t">✎ line editing — drag handles, slide params</div>' +
      rows +
      '<div class="inq-linepanel-a"><button data-save>Save</button><button data-cancel>Cancel</button></div>';
    var fr = fig.getBoundingClientRect();
    panel.style.left = (fr.left + window.scrollX) + 'px';
    panel.style.top = (fr.bottom + window.scrollY + 4) + 'px';
    document.body.appendChild(panel);
    editState.panel = panel;

    panel.querySelectorAll('input[type=range]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        params[inp.dataset.p] = parseFloat(inp.value);
        inp.nextElementSibling.textContent = inp.value;
        regenInto(svg, spec);
        svg.querySelectorAll('.inq-handle').forEach(function (hh) { hh.dispatchEvent(new Event('reposition')); });
      });
    });
    panel.querySelector('[data-save]').addEventListener('click', function () {
      var asset = editState.opts.asset;
      fetch(API + (asset ? '/asset-tune' : '/figure-tune'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(asset ? { asset: asset, spec: spec } : { figId: fig.id, spec: spec }),
      }).then(function (r) {
        if (r.ok) { endLineEdit(false); } // post figures reload; assets are already live in place
        else r.json().then(function (e) { alert('tune failed: ' + (e.error || r.status)); });
      });
    });
    panel.querySelector('[data-cancel]').addEventListener('click', function () { endLineEdit(true); });
  }

  function endLineEdit(restore) {
    if (!editState) return;
    if (restore) {
      Object.keys(editState.orig).forEach(function (id) {
        var p = editState.svg.querySelector('[data-conn="' + id + '"]');
        if (p) p.setAttribute('d', editState.orig[id]);
      });
      Object.keys(editState.origArrows || {}).forEach(function (id) {
        var p = editState.svg.querySelector('[data-conn-arrow="' + id + '"]');
        if (p && editState.origArrows[id]) p.setAttribute('transform', editState.origArrows[id]);
      });
    }
    editState.svg.querySelectorAll('.inq-handle').forEach(function (h) { h.remove(); });
    editState.svg.querySelectorAll('.inq-el-selected, .inq-locked').forEach(function (n) {
      n.classList.remove('inq-el-selected');
      if (restore) n.classList.remove('inq-locked');
    });
    if (editState.onConnClick) editState.svg.removeEventListener('click', editState.onConnClick);
    if (editState.closeOps) editState.closeOps();
    if (editState.panel) editState.panel.remove();
    var onEnd = editState.opts && editState.opts.onEnd;
    editState = null;
    if (onEnd) onEnd();
  }

  /* ----------------------------------------------------------- compose */
  function setPanelWidth(px) {
    px = Math.max(300, Math.min(Math.round(px), window.innerWidth - 200));
    document.documentElement.style.setProperty('--inq-w', px + 'px');
    return px;
  }

  function wireResize() {
    var saved = parseInt(localStorage.getItem('inq-w'), 10);
    if (saved) setPanelWidth(saved);
    var grip = panel.querySelector('.inq-resize');
    grip.addEventListener('mousedown', function (e) {
      e.preventDefault();
      panel.classList.add('inq-resizing');
      var w = 400;
      function move(ev) { w = setPanelWidth(window.innerWidth - ev.clientX); }
      function up() {
        panel.classList.remove('inq-resizing');
        localStorage.setItem('inq-w', String(w));
        document.removeEventListener('mousemove', move);
        document.removeEventListener('mouseup', up);
      }
      document.addEventListener('mousemove', move);
      document.addEventListener('mouseup', up);
    });
  }

  function wireCompose() {
    // restore and persist the user's chosen input height (it's resizable)
    var savedH = parseInt(localStorage.getItem('inq-input-h'), 10);
    if (savedH) $input().style.height = savedH + 'px';
    if (window.ResizeObserver) {
      var t;
      new ResizeObserver(function () {
        clearTimeout(t);
        t = setTimeout(function () {
          var h = $input().offsetHeight;
          if (h > 30) localStorage.setItem('inq-input-h', String(h));
        }, 300);
      }).observe($input());
    }
    $input().addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.shiftKey) return;
      e.preventDefault();
      var text = $input().value.trim();
      if ((!text && !pendingAnns.length) || view === 'list') return;
      var isDraft = view === 'draft';
      var anns = pendingAnns.slice();
      var body = {
        thread: isDraft ? null : view,
        question: text,
        context: isDraft ? (draft && draft.anchor) : undefined,
        annotations: anns.length ? anns : undefined,
      };
      $input().value = '';
      fetch(API + '/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }).then(function (r) { return r.json(); }).then(function (d) {
        var t = ensureThread(d.thread, isDraft ? (draft && draft.anchor) : null);
        t.messages.push({ role: 'user', id: d.id, text: text, annotations: anns.length ? anns : undefined });
        t.messages.push({ role: 'claude', inReplyTo: d.id, pending: true });
        pendingAnns = []; // bubbles reset on send; the record lives as annotation messages
        if (isDraft) {
          draft = null;
          setView(d.thread);
        } else {
          renderThread();
        }
      });
    });
  }
})();
