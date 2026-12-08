/* CPC site search (staging prototype). Loads search-index.json and opens an overlay.
   Open with the magnifying glass in the nav, "/" or Ctrl/Cmd+K. */
(function () {
  var IDX = null, loading = null, ov, input, list, lastQ = '';
  var ROOT = (function () { var c = document.currentScript || document.querySelector('script[src$="search.js"]'); return c ? c.src.replace(/search\.js(\?.*)?$/, '') : './'; })();
  var NAVY = '#003366', RED = '#ce1126';

  // Scouting words people actually type -> words on our pages
  var SYN = {
    aol: ['arrow of light'], 'b&g': ['blue and gold'], bng: ['blue and gold'], 'blue & gold': ['blue and gold'], pwd: ['pinewood derby'],
    derby: ['pinewood'], popcorn: ['popcorn kernel', 'fundraising'], kernel: ['popcorn'], fos: ['friends of scouting'],
    sm: ['scoutmaster'], asm: ['assistant scoutmaster'], cm: ['cubmaster'], cc: ['committee chair'], de: ['district executive'],
    ypt: ['safeguarding youth', 'youth protection'], syt: ['safeguarding youth'], 'youth protection': ['safeguarding youth'],
    eagle: ['eagle scout'], 'boy scouts': ['scouts bsa'], bsa: ['scouts bsa'], cubs: ['cub scouts'], cub: ['cub scouts'],
    webelos: ['webelos', 'arrow of light'], 'sea scout': ['sea scouts'], crew: ['venturing'], ship: ['sea scouts'], post: ['exploring'],
    camp: ['summer camp', 'camps'], camps: ['summer camp'], baldwin: ['camp baldwin'], meriwether: ['camp meriwether'], pioneer: ['camp pioneer'],
    klondike: ['klondike', 'winter'], snow: ['winter'], horse: ['horse', 'ranch'], rent: ['facility rentals'], rental: ['facility rentals'],
    join: ['join', 'adventure kit'], signup: ['join', 'register'], 'sign up': ['join', 'register'], register: ['register', 'registration'],
    donate: ['donate', 'impact', 'giving'], give: ['donate', 'giving'], money: ['treasurer', 'fundraising', 'budget'],
    calendar: ['events', 'calendar'], events: ['events', 'calendar'], roundtable: ['roundtable'], training: ['training', 'trained'],
    district: ['district'], 'my district': ['districts'], volunteer: ['volunteer', 'help wanted'], help: ['help wanted', 'contact'],
    job: ['jobs', 'job opportunities'], jobs: ['job opportunities'], shop: ['scout shop'], uniform: ['uniform', 'scout shop'],
    scholarship: ['scholarships'], alumni: ['alumni'], merit: ['merit badge'], badge: ['badge', 'advancement'],
    marketing: ['marketing essentials'], flyer: ['marketing', 'printing'], flyers: ['marketing', 'printing'], banner: ['signs and banners'],
    contact: ['contact'], phone: ['contact'], email: ['contact']
  };
  var QUICK = [
    ['Get a FREE Adventure Kit', 'join/'], ['Summer Camp', 'adventures/summer-camp/'], ['Find my district', 'about/districts/'],
    ['Events calendar', 'events/'], ['Leader roles', 'role/unit-leader/'], ['Donate', 'donate/'], ['Contact us', 'about/contact/']
  ];
  var ORDER = ['Programs', 'New families', 'Camps & adventures', 'Events', 'Pack roles', 'Troop roles', 'District roles', 'Districts', 'Leader tools', 'Eagle & alumni', 'About the council'];

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function norm(s) { return String(s || '').toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9&' ]+/g, ' ').replace(/\s+/g, ' ').trim(); }

  function load() {
    if (IDX) return Promise.resolve(IDX);
    if (!loading) loading = fetch(ROOT + 'search-index.json').then(function (r) { return r.json(); }).then(function (d) {
      IDX = d.map(function (p) { p._t = norm(p.t); p._h = norm(p.h); p._k = norm(p.k); p._x = norm(p.x + ' ' + p.d); return p; });
      return IDX;
    });
    return loading;
  }

  function terms(q) {
    var n = norm(q), out = [];
    if (!n) return out;
    var groups = [];
    Object.keys(SYN).forEach(function (k) { if ((' ' + n + ' ').indexOf(' ' + k + ' ') > -1) groups.push(SYN[k]); });
    n.split(' ').forEach(function (w) { if (w.length > 1 || /\d/.test(w)) out.push([w].concat(SYN[w] || [])); });
    if (n.indexOf(' ') > -1) out.push([n].concat(SYN[n] || []));
    groups.forEach(function (g) { out.push(g); });
    return out;
  }

  function scoreField(f, t) {
    if (!f) return 0;
    if (f.indexOf(t) === -1) return 0;
    return (' ' + f + ' ').indexOf(' ' + t) > -1 ? 2 : 1; // word start counts more
  }

  function search(q) {
    var T = terms(q); if (!T.length) return [];
    var res = [];
    IDX.forEach(function (p) {
      var s = 0, hits = 0;
      T.forEach(function (alts) {
        var best = 0;
        alts.forEach(function (a, ai) {
          var v = (scoreField(p._t, a) * 12 + scoreField(p._h, a) * 6 + scoreField(p._k, a) * 3 + scoreField(p._x, a) * 1) * (ai === 0 ? 1 : 0.8);
          if (v > best) best = v;
        });
        if (best) { s += best; hits++; }
      });
      if (!s) return;
      if (hits === T.length) s *= 1.6; // all words matched
      if (p._t === norm(q)) s += 40;
      res.push({ p: p, s: s });
    });
    res.sort(function (a, b) { return b.s - a.s; });
    var cut = res.length ? res[0].s * 0.22 : 0;
    return res.filter(function (o) { return o.s >= cut; }).slice(0, 18);
  }

  function snippet(p, q) {
    var T = terms(q), x = p.x, lx = x.toLowerCase(), pos = -1, w = '';
    for (var i = 0; i < T.length && pos < 0; i++) for (var j = 0; j < T[i].length; j++) { var k = lx.indexOf(T[i][j]); if (k > -1) { pos = k; w = T[i][j]; break; } }
    var s = pos < 0 ? (p.d || x.slice(0, 150)) : (pos > 60 ? '…' : '') + x.slice(Math.max(0, pos - 60), pos + 110) + '…';
    s = esc(s);
    T.forEach(function (alts) { alts.forEach(function (a) { if (a.length < 3) return; s = s.replace(new RegExp('(' + a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'), '<mark>$1</mark>'); }); });
    return s;
  }

  function logMiss(q) {
    try { var k = 'cpc-search-misses', a = JSON.parse(localStorage.getItem(k) || '[]'); a.push({ q: q, t: Date.now() }); localStorage.setItem(k, JSON.stringify(a.slice(-200))); } catch (e) {}
    // On the live site, send this to analytics (e.g. HubSpot or GA4 "search_no_results") to find content gaps.
  }

  function render(q) {
    lastQ = q;
    if (!norm(q)) {
      list.innerHTML = '<div class="cs-h">Popular</div><div class="cs-quick">' + QUICK.map(function (x) { return '<a href="' + ROOT + x[1] + '">' + esc(x[0]) + '</a>'; }).join('') + '</div>' +
        '<p class="cs-tip">Try “summer camp”, “AOL”, “popcorn”, “roundtable”, “Eagle” or “Pack treasurer”.</p>';
      return;
    }
    var r = search(q);
    if (!r.length) {
      logMiss(q);
      list.innerHTML = '<div class="cs-empty"><strong>No pages match “' + esc(q) + '”.</strong><br>Try a shorter word, or <a href="' + ROOT + 'about/contact/">contact the council</a> and we’ll point you in the right direction.</div>' +
        '<div class="cs-h">Popular</div><div class="cs-quick">' + QUICK.map(function (x) { return '<a href="' + ROOT + x[1] + '">' + esc(x[0]) + '</a>'; }).join('') + '</div>';
      return;
    }
    var top = r[0].p, best = '<div class="cs-h">Best match</div><a class="cs-r cs-best" href="' + ROOT + top.u + '"><span class="cs-t">' + esc(top.t) + '</span><span class="cs-s">' + snippet(top, q) + '</span></a>';
    r = r.slice(1);
    var byCat = {}; r.forEach(function (o) { (byCat[o.p.c] = byCat[o.p.c] || []).push(o.p); });
    var cats = Object.keys(byCat).sort(function (a, b) {
      var ia = r.findIndex(function (o) { return o.p.c === a; }), ib = r.findIndex(function (o) { return o.p.c === b; });
      return ia - ib;
    });
    list.innerHTML = best + cats.map(function (c) {
      return '<div class="cs-h">' + esc(c) + '</div>' + byCat[c].slice(0, 6).map(function (p) {
        return '<a class="cs-r" href="' + ROOT + p.u + '"><span class="cs-t">' + esc(p.t) + '</span><span class="cs-s">' + snippet(p, q) + '</span></a>';
      }).join('');
    }).join('');
  }

  function open() {
    if (!ov) build();
    ov.style.display = 'flex'; document.documentElement.style.overflow = 'hidden';
    input.value = ''; render(''); setTimeout(function () { input.focus(); }, 30);
    load().catch(function () { list.innerHTML = '<div class="cs-empty">Search is unavailable right now.</div>'; });
  }
  function close() { if (ov) { ov.style.display = 'none'; document.documentElement.style.overflow = ''; } }

  function build() {

    ov = document.createElement('div'); ov.className = 'cs-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'Search the site');
    ov.innerHTML = '<div class="cs-box"><div class="cs-top">' + ICON(NAVY, 24) + '<input type="search" placeholder="Search camps, roles, events, districts…" aria-label="Search"><button class="cs-x" type="button">Esc</button></div><div class="cs-list" role="listbox"></div></div>';
    document.body.appendChild(ov);
    input = ov.querySelector('input'); list = ov.querySelector('.cs-list');
    ov.querySelector('.cs-x').onclick = close;
    ov.addEventListener('mousedown', function (e) { if (e.target === ov) close(); });
    var t; input.addEventListener('input', function () { clearTimeout(t); var v = input.value; t = setTimeout(function () { load().then(function () { render(v); }); }, 90); });
    input.addEventListener('keydown', function (e) {
      var items = [].slice.call(list.querySelectorAll('a')), cur = list.querySelector('a.on'), i = items.indexOf(cur);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); if (cur) cur.classList.remove('on');
        i = e.key === 'ArrowDown' ? Math.min(items.length - 1, i + 1) : Math.max(0, i - 1);
        if (items[i]) { items[i].classList.add('on'); items[i].scrollIntoView({ block: 'nearest' }); }
      } else if (e.key === 'Enter') { var a = cur || items[0]; if (a) location.href = a.getAttribute('href'); }
    });
  }

  function addCss() {
    if (document.getElementById('cs-css')) return;
    var css = document.createElement('style'); css.id = 'cs-css';
    css.textContent =
      '.cs-ov{position:fixed;inset:0;z-index:9999;background:rgba(0,20,51,.55);display:none;align-items:flex-start;justify-content:center;padding:6vh 16px 16px}' +
      '.cs-box{width:100%;max-width:760px;background:#fff;border-radius:14px;box-shadow:0 24px 60px rgba(0,20,51,.4);overflow:hidden;display:flex;flex-direction:column;max-height:84vh;font-family:proxima-nova,Montserrat,Arial,sans-serif;color:#1F2933}' +
      '.cs-top{display:flex;align-items:center;gap:12px;padding:16px 18px;border-bottom:4px solid ' + RED + '}' +
      '.cs-top input{flex:1;border:0;outline:0;font-size:22px;font-family:inherit;color:' + NAVY + ';min-width:0}' +
      '.cs-x{border:0;background:#EEF2F7;color:' + NAVY + ';font-weight:700;border-radius:8px;padding:8px 12px;cursor:pointer;font-family:inherit}' +
      '.cs-list{overflow:auto;padding:8px 10px 16px}' +
      '.cs-h{font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:' + RED + ';padding:14px 10px 6px}' +
      '.cs-r{display:block;padding:10px 12px;border-radius:8px;text-decoration:none;color:#1F2933}' +
      '.cs-r:hover,.cs-r:focus,.cs-r.on{background:#EEF2F7;outline:0}' +
      '.cs-best{border:1px solid #D6CEBD;background:#FAF8F3}.cs-t{display:block;font-weight:700;color:' + NAVY + ';font-size:17px}' +
      '.cs-s{display:block;font-size:14px;line-height:1.45;color:#515354;margin-top:2px}' +
      '.cs-s mark{background:#FFF1B8;color:inherit;padding:0 1px;border-radius:2px}' +
      '.cs-quick{display:flex;flex-wrap:wrap;gap:8px;padding:4px 10px}' +
      '.cs-quick a{border:1px solid #D6CEBD;border-radius:999px;padding:8px 14px;text-decoration:none;color:' + NAVY + ';font-weight:700;font-size:15px}' +
      '.cs-quick a:hover{background:#F4F1EA}' +
      '.cs-tip{margin:14px 10px 0;font-size:14px;color:#515354}.cs-empty{padding:16px 10px;font-size:16px;line-height:1.5}' +
      '.cs-btn{background:transparent;border:0;color:#fff;cursor:pointer;display:inline-flex;align-items:center;gap:6px;font:inherit;padding:4px}' +
      '.cs-btn:hover{opacity:.85}.cs-float{position:fixed;top:14px;right:14px;z-index:9998;background:' + NAVY + ';border-radius:999px;padding:10px;box-shadow:0 6px 16px rgba(0,0,0,.25)}';
    document.head.appendChild(css);
  }
  addCss();

  function ICON(c, s) { return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="' + c + '" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.6-3.6"></path></svg>'; }

  function addButton() {
    if (document.querySelector('.cs-btn')) return true;
    var donate = [].slice.call(document.querySelectorAll('header a')).find(function (a) { return a.textContent.trim() === 'Donate'; });
    var b = document.createElement('button'); b.type = 'button'; b.className = 'cs-btn'; b.setAttribute('aria-label', 'Search the site'); b.title = 'Search (press /)';
    b.innerHTML = ICON('#FFFFFF', 20); b.onclick = open;
    if (donate && donate.offsetParent !== null) { donate.parentNode.insertBefore(b, donate.nextSibling); return true; }
    if (document.querySelector('header')) { b.classList.add('cs-float'); document.body.appendChild(b); return true; }
    return false;
  }

  document.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase(), typing = tag === 'input' || tag === 'textarea' || e.target.isContentEditable;
    if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) { e.preventDefault(); open(); }
    else if (e.key === 'Escape') close();
  });
  var tries = 0, iv = setInterval(function () { if (addButton() || ++tries > 60) clearInterval(iv); }, 150);
  window.addEventListener('resize', function () { var b = document.querySelector('.cs-btn'); if (b && !b.classList.contains('cs-float') && b.offsetParent === null) { b.remove(); addButton(); } });
})();

// Welcome Sheet Builder: grow the embedded frame to fit the app (Dec 8, 2026)
window.addEventListener('message',function(e){var h=e.data&&e.data.wsbHeight;if(!h)return;var f=document.querySelector('iframe[title="Welcome Sheet Builder"]');if(f&&e.source===f.contentWindow)f.style.height=Math.max(900,Math.ceil(h)+4)+'px';});
