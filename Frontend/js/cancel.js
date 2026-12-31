// The page behind "Afspraak annuleren" in the confirmation email. The reference sits after the # in the address.
(function(){
  var FF = JSON.parse(document.getElementById('ff-data').textContent), T = FF.t;
  var box = document.getElementById('cancel'), h1 = document.getElementById('cancel-h');
  var card = document.getElementById('cancel-card'), text = document.getElementById('cancel-text'), actions = document.getElementById('cancel-actions');
  var API = (location.hostname === 'localhost' || location.hostname === '127.0.0.1') ? 'http://localhost:3000/api' : 'https://freshfadez-api.onrender.com/api';
  var title = h1.textContent, ref = '';

  function euro(n){ return FF.lang === 'en' ? '€' + n.toFixed(2) : '€ ' + n.toFixed(2).replace('.', ','); }
  function fill(s, v){ return s.replace(/\{(\w+)\}/g, function(m, k){ return v[k] === undefined ? m : v[k]; }); }
  function when(b){
    var d = new Date(b.date + 'T12:00:00Z');
    return T.dayNamesFull[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + T.months[d.getUTCMonth()].toLowerCase() + ' ' + T.ui_at + ' ' + b.time;
  }
  // Paragraphs of plain text; {phone} becomes a link to call.
  function say(lines, warn){
    text.textContent = '';
    lines.filter(Boolean).forEach(function(line, i){
      var p = document.createElement('p'), parts = line.split('{phone}');
      if (warn && !i) p.className = 'warn';
      p.appendChild(document.createTextNode(parts[0]));
      if (parts.length > 1){
        var a = document.createElement('a');
        a.href = 'tel:' + box.dataset.phone; a.textContent = box.dataset.phoneLabel;
        p.appendChild(a); p.appendChild(document.createTextNode(parts[1]));
      }
      text.appendChild(p);
    });
  }
  function act(label, onClick, href){
    var b = document.createElement(href ? 'a' : 'button');
    b.className = 'btn btn-ink'; b.textContent = label;
    if (href) b.href = href; else { b.type = 'button'; b.addEventListener('click', function(){ onClick(b); }); }
    actions.textContent = ''; actions.appendChild(b);
    return b;
  }
  function call(path, body){
    var ctl = 'AbortController' in window ? new AbortController() : null;
    var timer = ctl && setTimeout(function(){ ctl.abort(); }, 75000);
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
      .then(function(res){ return res.json().catch(function(){ return {}; }).then(function(b){ clearTimeout(timer); return { status: res.status, body: b }; }); }, function(err){ clearTimeout(timer); throw err; });
  }
  function heading(s, focus){ h1.textContent = s; if (focus) h1.focus(); }

  function show(b, opts){
    opts = opts || {};
    card.hidden = false;
    document.getElementById('cancel-when').textContent = when(b);
    document.getElementById('cancel-what').textContent = b.services.map(function(s){ return T['svc_' + s.slug] || s.name; }).join(', ') + ' · ' + euro(b.totalPrice);
    var v = { fee: euro(b.fee || 0), amount: euro(b.totalPrice) };
    if (b.state === 'cancelled'){
      heading(T.can_done_title, opts.focus);
      if (b.until) v.until = when(b.until);
      var fee = { pending: T.can_credit, processing: T.can_back, done: T.can_back, used: T.can_used, failed: T.can_back_failed }[b.refund];
      say([opts.now ? T.can_done : '', fee ? fill(fee, v) : '']);
      act(T.can_new, null, box.dataset.home + (b.refund === 'pending' ? '#opnieuw=' + ref : ''));
    } else if (b.state === 'over'){
      heading(T.can_over_title, opts.focus); say([T.can_over]); actions.textContent = '';
    } else {
      var late = b.state === 'late';
      heading(title);
      say([opts.changed ? T.can_changed : '', fill(late ? T.can_late : T.can_free, v), late ? (b.fee ? fill(T.can_late_fee, v) : '') : (b.refund ? fill(T.can_credit_before, v) : '')], late && !opts.changed);
      act(late ? T.can_btn_late : T.can_btn, function(btn){ cancel(btn, late); });
    }
  }
  function none(){ card.hidden = true; heading(T.can_none_title); say([T.can_none]); actions.textContent = ''; }
  function failed(){ heading(T.can_error_title, true); say([T.can_error]); act(T.ui_retry, load); }

  function cancel(btn, late){
    btn.disabled = true; btn.textContent = T.can_busy;
    call('/cancel', { ref: ref, acceptLate: late }).then(function(r){
      if (r.status === 200) return show(r.body, { now: true, focus: true });
      if (r.status === 409 && r.body.details) return show(r.body.details, { changed: true });
      if (r.status === 400) return load();
      if (r.status === 404) return none();
      failed();
    }).catch(function(err){ console.error(err); failed(); });
  }
  function load(){
    ref = location.hash.slice(1);
    // Keep the reference when switching language.
    document.querySelectorAll('.langs a').forEach(function(a){ a.href = a.getAttribute('href').split('#')[0] + (ref ? '#' + ref : ''); });
    if (!ref) return none();
    heading(title); card.hidden = true; actions.textContent = ''; say([T.can_loading]);
    var waking = setTimeout(function(){ say([T.can_loading, T.can_waking]); }, 4000);
    call('/cancel/view', { ref: ref }).then(function(r){
      clearTimeout(waking);
      if (r.status === 200) return show(r.body);
      if (r.status === 404) return none();
      failed();
    }).catch(function(err){ clearTimeout(waking); console.error(err); failed(); });
  }
  window.addEventListener('hashchange', load);
  load();
})();
