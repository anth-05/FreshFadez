(function(){
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ================= Texts =================
     The page is built per language (see site-src/); the script only gets the texts it needs. */
  var FF = JSON.parse(document.getElementById('ff-data').textContent), I18N = FF.t, currentLang = FF.lang;
  function t(key){ return I18N[key]; }
  function euro(n){ return currentLang === 'en' ? ('€' + n.toFixed(2)) : ('€ ' + n.toFixed(2).replace('.', ',')); }

  /* ================= Booking engine (real backend) ================= */
  var API_BASE = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'http://localhost:3000/api'
    : 'https://freshfadez-api.onrender.com/api';

  // Known services from the build, so the popup opens at once while a sleeping server wakes up.
  var SERVICES = FF.services.slice();
  var servicesLoaded = true, servicesLoadFailed = false;
  var selected = {};
  var dateOffset = null, selectedDate = null, selectedTime = null;
  var availabilityRequestId = 0;

  function spinnerSvg(){
    return '<svg class="bk-spin" width="20" height="20" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2.5" stroke-opacity=".25"/><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
  }
  function checkIconSvg(){ return '<svg width="13" height="13" viewBox="0 0 24 24" fill="none"><path d="M5 12.5 10 17.5 19 7.5" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>'; }
  function clockIconSvg(){ return '<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.25" stroke="currentColor" stroke-width="1.75"/><path d="M12 7.5V12l3 2" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>'; }

  // A request that gives up after a while, so nobody stares at a spinner forever. The limit is long
  // because the server can need up to a minute to wake up.
  function request(path, opts){
    opts = opts || {};
    var ctl = 'AbortController' in window ? new AbortController() : null;
    var timer = ctl && setTimeout(function(){ ctl.abort(); }, 75000);
    if (ctl) opts.signal = ctl.signal;
    return fetch(API_BASE + path, opts).then(function(res){ clearTimeout(timer); return res; }, function(err){ clearTimeout(timer); throw err; });
  }

  function loadServices(){
    servicesLoadFailed = false;
    return request('/services').then(function(res){
      if (!res.ok) throw new Error('Failed to load services');
      return res.json();
    }).then(function(data){
      if (!Array.isArray(data)) throw new Error('Unexpected answer');
      SERVICES = data.map(function(s){ return { id: s.slug, category: s.category, duration: s.duration, price: s.price }; });
      servicesLoaded = true;
      // Drop a choice that is no longer offered, so it can't make the booking fail later.
      Object.keys(selected).forEach(function(id){ if (!SERVICES.some(function(s){ return s.id === id; })) delete selected[id]; });
    }).catch(function(err){
      console.error(err);
      servicesLoadFailed = !servicesLoaded;
    }).then(function(){
      renderServices();
      renderPriceList();
    });
  }

  function categories(){
    var seen = [], out = [];
    SERVICES.forEach(function(s){ if (seen.indexOf(s.category) === -1){ seen.push(s.category); out.push(s.category); } });
    return out;
  }

  function renderServices(){
    var groups = document.getElementById('bk-service-groups');
    var goBtn = document.getElementById('bk-go-time');
    if (!servicesLoaded && !servicesLoadFailed){
      groups.innerHTML = '<div class="bk-loading">' + spinnerSvg() + '<span>' + t('ui_loading') + '</span></div>';
      document.getElementById('bk-total-price').textContent = euro(0);
      goBtn.classList.add('disabled');
      return;
    }
    if (servicesLoadFailed){
      groups.innerHTML = '<div class="bk-loading"><span>' + t('ui_load_error') + '</span><button type="button" class="bk-retry" id="bk-retry-services">' + t('ui_retry') + '</button></div>';
      document.getElementById('bk-total-price').textContent = euro(0);
      goBtn.classList.add('disabled');
      var retryBtn = document.getElementById('bk-retry-services');
      if (retryBtn) retryBtn.addEventListener('click', loadServices);
      return;
    }
    if (SERVICES.length === 0){
      groups.innerHTML = '<div class="bk-loading"><span>' + t('ui_no_services') + '</span></div>';
      document.getElementById('bk-total-price').textContent = euro(0);
      goBtn.classList.add('disabled');
      return;
    }

    groups.innerHTML = categories().map(function(cat){
      var items = SERVICES.filter(function(s){ return s.category === cat; }).map(function(s){
        var sel = !!selected[s.id];
        return '<button type="button" class="bk-service-row" aria-pressed="' + sel + '" data-toggle="' + s.id + '">' +
          '<span class="bk-check' + (sel ? ' on' : '') + '">' + (sel ? checkIconSvg() : '') + '</span>' +
          '<span><span class="bk-svc-name">' + t('svc_' + s.id) + '</span>' +
          '<div class="bk-svc-meta">' + s.duration + ' ' + t('ui_minutes') + '</div></span>' +
          '<span class="bk-svc-price">' + euro(s.price) + '</span>' +
        '</button>';
      }).join('');
      return '<div><div class="bk-cat-label">' + t('cat_' + cat) + '</div>' + items + '</div>';
    }).join('');

    groups.querySelectorAll('[data-toggle]').forEach(function(btn){
      btn.addEventListener('click', function(){ toggleService(btn.dataset.toggle); var again = groups.querySelector('[data-toggle="' + btn.dataset.toggle + '"]'); if (again) again.focus({preventScroll:true}); });
    });

    var totalItems = SERVICES.filter(function(s){ return selected[s.id]; });
    var total = totalItems.reduce(function(sum, s){ return sum + s.price; }, 0);
    document.getElementById('bk-total-price').textContent = euro(total);
    goBtn.classList.toggle('disabled', totalItems.length === 0);
  }
  function toggleService(id){ selected[id] = !selected[id]; renderServices(); }

  // Dates are the shop's dates, also for someone booking from another time zone.
  function shopToday(){
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
    catch(e){ return new Date().toISOString().slice(0, 10); }
  }
  function dateInfo(iso){
    var d = new Date(iso + 'T12:00:00Z');
    return { day: I18N.days[d.getUTCDay()], date: d.getUTCDate(), month: I18N.months[d.getUTCMonth()], weekdayIdx: d.getUTCDay(), iso: iso };
  }
  function bookingDates(){
    var out = [], start = new Date(shopToday() + 'T12:00:00Z').getTime();
    function iso(i){ return new Date(start + i * 864e5).toISOString().slice(0, 10); }
    // During a holiday the two weeks count from the first day back (bookableDaysAhead in the backend).
    var away = 0;
    while (holidayOn(iso(away))) away++;
    for (var i = 0; i < away + 14; i++) out.push(dateInfo(iso(i)));
    return out;
  }
  function holidayOn(iso){ return (FF.holidays || []).filter(function(h){ return h.from <= iso && iso <= h.to; })[0]; }
  function isClosed(d){ return d.weekdayIdx === 0 || !!holidayOn(d.iso); }
  function longDate(iso){ var d = dateInfo(iso); return I18N.dayNamesFull[d.weekdayIdx] + ' ' + d.date + ' ' + d.month.toLowerCase(); }
  function renderHoliday(dates){
    var note = document.getElementById('bk-holiday'), h = dates.map(function(d){ return holidayOn(d.iso); }).filter(Boolean)[0];
    note.hidden = !h;
    if (!h) return;
    var back = new Date(h.to + 'T12:00:00Z').getTime(), first;
    do { back += 864e5; first = new Date(back).toISOString().slice(0, 10); } while (isClosed(dateInfo(first)));
    note.textContent = t('ui_holiday').replace('{last}', longDate(h.to)).replace('{first}', longDate(first));
  }

  function renderDates(){
    var dates = bookingDates();
    var strip = document.getElementById('bk-date-strip'), lastOffset = Math.max(0, dates.length - 7);
    // Opens on the first week with a day that can be booked.
    if (dateOffset === null){
      var firstOpen = 0;
      while (firstOpen < dates.length - 1 && isClosed(dates[firstOpen])) firstOpen++;
      dateOffset = Math.min(lastOffset, Math.floor(firstOpen / 7) * 7);
    }
    dateOffset = Math.max(0, Math.min(lastOffset, dateOffset));
    renderHoliday(dates);
    strip.innerHTML = dates.slice(dateOffset, dateOffset + 7).map(function(d){
      var active = d.iso === selectedDate;
      if (isClosed(d)){
        return '<div class="bk-date-closed"' + (holidayOn(d.iso) ? ' title="' + t('ui_holiday_short') + '"' : '') + '><div class="d1">' + d.day + '</div><div class="d2">' + d.date + '</div><div class="d3">' + d.month + '</div></div>';
      }
      return '<button type="button" class="bk-date-chip' + (active ? ' on' : '') + '" aria-pressed="' + active + '" data-date="' + d.iso + '"><div class="d1">' + d.day + '</div><div class="d2">' + d.date + '</div><div class="d3">' + d.month + '</div></button>';
    }).join('');
    strip.querySelectorAll('[data-date]').forEach(function(btn){
      btn.addEventListener('click', function(){ pickDate(btn.dataset.date); });
    });
    document.getElementById('bk-date-prev').disabled = dateOffset === 0;
    document.getElementById('bk-date-next').disabled = dateOffset >= lastOffset;
    renderTimes();
  }
  function shiftDate(dir){ dateOffset += dir * 7; renderDates(); }
  function clearTimeError(){ document.getElementById('time-error').classList.remove('show'); }
  function pickDate(iso){ clearTimeError(); selectedDate = iso; selectedTime = null; renderDates(); }

  function renderTimes(){
    var section = document.getElementById('bk-time-section');
    if (!selectedDate){ section.hidden = true; return; }
    section.hidden = false;
    var d = dateInfo(selectedDate);
    document.getElementById('bk-time-label').textContent = t('ui_available_times_on') + ' ' + I18N.dayNamesFull[d.weekdayIdx] + ' ' + d.date + ' ' + d.month.toLowerCase();

    var requestId = ++availabilityRequestId;
    var grid = document.getElementById('bk-time-grid');
    grid.innerHTML = '<div class="bk-loading" style="grid-column:1/-1">' + spinnerSvg() + '<span>' + t('ui_loading') + '</span></div>';

    // The booking server may have been asleep: say so instead of showing an endless spinner.
    setTimeout(function(){
      var wait = requestId === availabilityRequestId && grid.querySelector('.bk-spin + span');
      if (wait) wait.textContent = t('ui_waking');
    }, 4000);

    // Only offer start times where the full length of the chosen services fits.
    var duration = SERVICES.filter(function(s){ return selected[s.id]; }).reduce(function(sum, s){ return sum + s.duration; }, 0);
    request('/availability?date=' + d.iso + (duration ? '&duration=' + duration : '')).then(function(res){
      if (!res.ok) throw new Error('Failed to load availability');
      return res.json();
    }).then(function(data){
      if (requestId !== availabilityRequestId) return;
      if (!data.slots.some(function(s){ return s.available; })){
        grid.innerHTML = '<div class="bk-loading" style="grid-column:1/-1"><span>' + t('ui_no_times') + '</span></div>';
        return;
      }
      grid.innerHTML = data.slots.map(function(s){
        var active = s.time === selectedTime;
        if (!s.available) return '<button type="button" class="bk-time-chip" disabled>' + s.time + '</button>';
        return '<button type="button" class="bk-time-chip' + (active ? ' on' : '') + '" data-time="' + s.time + '">' + s.time + '</button>';
      }).join('');
      grid.querySelectorAll('[data-time]').forEach(function(btn){
        btn.addEventListener('click', function(){ pickTime(btn.dataset.time); });
      });
    }).catch(function(err){
      console.error(err);
      if (requestId !== availabilityRequestId) return;
      grid.innerHTML = '<div class="bk-loading" style="grid-column:1/-1"><span>' + t('ui_load_error') + '</span><button type="button" class="bk-retry" id="bk-retry-times">' + t('ui_retry') + '</button></div>';
      var retryBtn = document.getElementById('bk-retry-times');
      if (retryBtn) retryBtn.addEventListener('click', renderTimes);
    });
  }
  function pickTime(time){ clearTimeError(); selectedTime = time; renderSummary(); goStep(3); }

  function renderSummary(){
    var d = dateInfo(selectedDate);
    var label = I18N.dayNamesFull[d.weekdayIdx] + ' ' + d.date + ' ' + d.month.toLowerCase() + ' ' + t('ui_at') + ' ' + selectedTime;
    document.getElementById('summary-line').textContent = label;
    var items = SERVICES.filter(function(s){ return selected[s.id]; });
    var duration = items.reduce(function(sum, s){ return sum + s.duration; }, 0);
    document.getElementById('summary-duration').innerHTML = clockIconSvg() + '<span>' + duration + ' ' + t('ui_minutes') + '</span>' +
      '<img src="' + FF.base + 'images/ff-logo-white.svg" alt="" width="16" height="12" style="margin-left:6px">' + '<span>Fresh Fadez</span>';
    document.getElementById('summary-items').innerHTML = items.map(function(s){
      return '<div class="bk-summary-item"><span>' + t('svc_' + s.id) + '</span><span>' + euro(s.price) + '</span></div>';
    }).join('');
    var total = items.reduce(function(sum, s){ return sum + s.price; }, 0);
    document.getElementById('summary-total').textContent = euro(total);
    document.getElementById('confirm-line').textContent = label;
    document.getElementById('confirm-total').textContent = t('modal_total') + ' ' + euro(total) + ' · Fresh Fadez';
    document.getElementById('summary-fee-amount').textContent = euro(PAYMENT.fee);
    document.getElementById('summary-fee-note').textContent = t('pay_in_store').replace('{amount}', euro(total));
  }

  /* ---- Reservation fee (Mollie): paid online, the appointment itself is paid in the shop ---- */
  var PAYMENT = { enabled: false, fee: 0 };
  // Booking again after cancelling: the fee paid then counts for this appointment. The reference comes
  // from the cancel page or email (#opnieuw=…); the booking system decides whether it is still good.
  var CREDIT = null;
  function setCredit(ref){
    CREDIT = ref || null;
    try { if (ref) sessionStorage.setItem('ff-credit', ref); else sessionStorage.removeItem('ff-credit'); } catch(e){}
    applyPaymentUi();
  }
  function readCredit(){
    var m = location.hash.match(/^#opnieuw=([\w.-]{20,100})$/), ref = m && m[1];
    // Out of the address at once, so it isn't shared or counted along.
    if (m) history.replaceState(null, '', location.pathname + location.search);
    else { try { ref = sessionStorage.getItem('ff-credit'); } catch(e){} }
    if (!ref) return;
    setCredit(ref);
    if (m){ if (bookingDone) resetBooking(); goToBooking(1); }
    request('/cancel/view', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ref: ref }) }).then(function(res){
      if (res.status !== 404 && !res.ok) throw new Error('status ' + res.status);
      return res.ok ? res.json() : {};
    }).then(function(b){
      if (CREDIT !== ref) return;
      if (b.refund !== 'pending' || b.state !== 'cancelled') return setCredit(null);
      // Same services as before, unless the customer already chose something.
      if (m && !Object.keys(selected).some(function(id){ return selected[id]; })){
        b.services.forEach(function(s){ if (SERVICES.some(function(x){ return x.id === s.slug; })) selected[s.slug] = true; });
        renderServices();
      }
    }).catch(function(err){ console.error(err); });
  }
  window.addEventListener('hashchange', function(){ if (/^#opnieuw=/.test(location.hash)) readCredit(); });

  function applyPaymentUi(){
    document.getElementById('summary-fee').hidden = !PAYMENT.enabled;
    document.querySelectorAll('[data-credit]').forEach(function(el){ el.hidden = !(CREDIT && PAYMENT.enabled); });
    document.getElementById('summary-fee-label').textContent = t(CREDIT ? 'pay_credit_label' : 'pay_fee_label');
    var btn = document.getElementById('confirm-btn');
    if (!btn.classList.contains('busy')) btn.textContent = confirmLabel();
    if (selectedTime) renderSummary();
    // The emails can be off (see mailEnabled in the backend); then keep the built-in text.
    if (PAYMENT.emails) document.getElementById('bk-keep').firstChild.nodeValue = t('modal_keep_mail') + ' ';
    var note = document.getElementById('fee-note');
    if (note){ note.hidden = !PAYMENT.enabled; note.textContent = t('price_fee').replace('{fee}', euro(PAYMENT.fee)); }
  }
  function loadPaymentConfig(){
    request('/payments/config').then(function(res){ return res.ok ? res.json() : null; })
      .then(function(c){ if (c && typeof c.fee === 'number') PAYMENT = c; applyPaymentUi(); })
      .catch(function(err){ console.error(err); });
  }

  function isoLabel(iso, time){
    var p = iso.split('-'), d = new Date(+p[0], p[1] - 1, +p[2]);
    return I18N.dayNamesFull[d.getDay()] + ' ' + d.getDate() + ' ' + I18N.months[d.getMonth()].toLowerCase() + ' ' + t('ui_at') + ' ' + time;
  }
  // What step 4 shows: 'confirmed' (no payment needed), or the outcome of the Mollie payment.
  var result = null;
  function showResult(state, data){
    result = { state: state, data: data };
    bookingDone = state === 'confirmed' || state === 'paid' || state === 'failed' || state === 'dropped';
    renderResult();
    goStep(4);
  }
  function renderResult(){
    if (!result) return;
    var st = result.state, data = result.data || {};
    var icons = { open: 'ff-clock', confirmed: 'ff-check', paid: 'ff-check', pending: 'ff-clock', failed: 'ff-close', dropped: 'ff-close' };
    var badge = document.getElementById('bk-result-badge');
    badge.className = 'bk-check-badge' + (st === 'failed' || st === 'dropped' ? ' fail' : st === 'checking' || st === 'pending' || st === 'open' ? ' wait' : '');
    badge.innerHTML = st === 'checking' ? spinnerSvg() : '<svg width="32" height="32" aria-hidden="true"><use href="#' + icons[st] + '"/></svg>';
    var titles = { open: 'pay_open_title', confirmed: 'modal_step4_title', paid: 'modal_step4_title', checking: 'pay_checking', pending: 'pay_pending_title', failed: 'pay_failed_title', dropped: 'pay_dropped_title' };
    document.getElementById('bk-result-title').textContent = t(titles[st]);
    var line = document.getElementById('confirm-line'), sub = document.getElementById('confirm-total');
    if (st === 'open'){
      line.textContent = isoLabel(data.date, data.time);
      sub.textContent = t('pay_open_body').replace('{fee}', euro(data.fee || 0));
    } else if (st === 'paid'){
      line.textContent = isoLabel(data.date, data.time);
      sub.textContent = t('pay_paid_sub').replace('{fee}', euro(data.fee)).replace('{amount}', euro(data.totalPrice));
    } else if (st === 'pending' || st === 'failed' || st === 'dropped'){
      line.textContent = '';
      sub.textContent = t('pay_' + st + '_body').replace('{fee}', euro(data.fee || 0));
    }
    document.getElementById('bk-keep').hidden = st !== 'confirmed' && st !== 'paid';
    line.hidden = !line.textContent;
    document.getElementById('bk-receipt').hidden = st === 'checking';
    document.getElementById('bk-done-actions').hidden = st === 'checking';
    var restart = document.getElementById('bk-restart');
    restart.hidden = st === 'pending';
    document.getElementById('bk-done-actions').classList.toggle('go-on', st === 'open' || st === 'failed');
    restart.textContent = t(st === 'open' ? 'pay_continue' : st === 'failed' ? 'pay_retry' : 'modal_restart');
  }

  // Mollie sends the customer back to /?booking=<id>. The id stays in the address until the outcome
  // is final, so refreshing a payment that is still processing checks it again.
  function checkPayment(id, attempt){
    if (!attempt){ showResult('checking'); goToBooking(4); }
    request('/payments/bookings/' + encodeURIComponent(id)).then(function(res){
      // An old or mistyped link: there is nothing to show, so just show the website.
      if (res.status === 404){ history.replaceState(null, '', location.pathname); bookingDone = true; closeBooking(); return null; }
      if (!res.ok) throw new Error('status ' + res.status);
      return res.json();
    }).then(function(b){
      if (!b) return;
      var failed = b.status === 'cancelled' || ['canceled','expired','failed'].indexOf(b.paymentStatus) !== -1;
      if (b.paymentStatus === 'paid' && !failed) return finishPayment('paid', b);
      // Paid, but the shop cancelled the appointment meanwhile: never say that nothing was charged.
      if (b.paymentStatus === 'paid') return finishPayment('dropped', b);
      if (failed) return finishPayment('failed', b);
      if (attempt < 6) return setTimeout(function(){ checkPayment(id, attempt + 1); }, 2500);
      showResult(b.checkoutUrl ? 'open' : 'pending', b);
    }).catch(function(err){
      console.error(err);
      if (attempt < 2) return setTimeout(function(){ checkPayment(id, attempt + 1); }, 2500);
      showResult('pending');
    });
  }
  // Came back without Mollie's link (back button, page reloaded): the time is still held for this
  // customer, so offer to go on paying instead of showing their own time as taken.
  function resumePayment(){
    var id = null;
    try { id = sessionStorage.getItem('ff-paying'); } catch(e){}
    if (!id) return;
    request('/payments/bookings/' + encodeURIComponent(id)).then(function(res){ return res.ok ? res.json() : {}; }).then(function(b){
      if (b.checkoutUrl){ showResult('open', b); goToBooking(4); }
      else { forgetPayment(); if (b.paymentStatus === 'paid' && b.status === 'confirmed'){ showResult('paid', b); goToBooking(4); } }
    }).catch(function(err){ console.error(err); });
  }
  function forgetPayment(){ try { sessionStorage.removeItem('ff-paying'); } catch(e){} }
  function finishPayment(state, b){
    forgetPayment();
    history.replaceState(null, '', location.pathname + location.hash);
    showResult(state, b);
  }

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  // Same rule as the backend: digits, spaces, dashes, brackets, optional leading +, and 9–15 digits.
  function isValidPhone(v){
    var digits = v.replace(/\D/g, '').length;
    return /^\+?[\d\s()-]+$/.test(v) && digits >= 9 && digits <= 15;
  }
  var FIELDS = {
    'f-first': function(v){ return v ? '' : 'err_first'; },
    'f-last': function(v){ return v ? '' : 'err_last'; },
    'f-email': function(v){ return EMAIL_RE.test(v) ? '' : 'err_email'; },
    'f-phone': function(v){ return isValidPhone(v) ? '' : 'err_phone'; },
    'f-agree': function(v, el){ return el.checked ? '' : 'err_agree'; }
  };
  function setFieldError(id, key){
    var el = document.getElementById(id);
    el.classList.toggle('invalid', !!key);
    el.setAttribute('aria-invalid', key ? 'true' : 'false');
    document.getElementById(id + '-msg').textContent = key ? t(key) : '';
  }
  function fieldError(id){ var el = document.getElementById(id); return FIELDS[id](el.value.trim(), el); }
  // Checks every field, shows what's wrong under it and moves to the first problem.
  function validateForm(){
    var firstBad = null;
    Object.keys(FIELDS).forEach(function(id){
      var key = fieldError(id);
      setFieldError(id, key);
      if (key && !firstBad) firstBad = id;
    });
    if (firstBad) document.getElementById(firstBad).focus();
    return !firstBad;
  }
  // While typing only clear a message; show one after leaving a filled-in field.
  Object.keys(FIELDS).forEach(function(id){
    var el = document.getElementById(id);
    el.addEventListener(id === 'f-agree' ? 'change' : 'input', function(){ if (!fieldError(id)) setFieldError(id, ''); });
    el.addEventListener('blur', function(){ if (id !== 'f-agree' && el.value.trim()) setFieldError(id, fieldError(id)); });
  });

  // The same details sent again keep the same number, so a second try never makes a second booking.
  var attempt = { key: null, id: null };
  function requestIdFor(payload){
    var key = JSON.stringify(payload);
    if (attempt.key !== key){
      var bytes = new Uint8Array(16);
      (window.crypto || window.msCrypto).getRandomValues(bytes);
      attempt = { key: key, id: Array.prototype.map.call(bytes, function(b){ return ('0' + b.toString(16)).slice(-2); }).join('') };
    }
    return attempt.id;
  }
  function confirmLabel(){ return PAYMENT.enabled && !CREDIT ? t('pay_confirm').replace('{fee}', euro(PAYMENT.fee)) : t('modal_confirm'); }
  function resetConfirm(){
    var btn = document.getElementById('confirm-btn');
    btn.classList.remove('disabled','busy');
    btn.textContent = confirmLabel();
  }
  // Back from the payment page with the browser's back button: the page returns as it was left.
  window.addEventListener('pageshow', function(e){ if (e.persisted) resetConfirm(); });

  function confirmBooking(){
    var btn = document.getElementById('confirm-btn');
    if (btn.classList.contains('busy') || !validateForm()) return;
    var errorEl = document.getElementById('booking-error');
    errorEl.classList.remove('show');
    btn.classList.add('disabled','busy');
    btn.textContent = t('ui_submitting');

    var d = dateInfo(selectedDate);
    var payload = {
      firstName: document.getElementById('f-first').value.trim(),
      lastName: document.getElementById('f-last').value.trim(),
      email: document.getElementById('f-email').value.trim(),
      phone: document.getElementById('f-phone').value.trim(),
      notes: document.getElementById('f-notes').value.trim(),
      serviceSlugs: Object.keys(selected).filter(function(id){ return selected[id]; }),
      acceptedPolicy: document.getElementById('f-agree').checked,
      date: d.iso,
      time: selectedTime,
      website: document.getElementById('f-website').value,
      lang: currentLang
    };

    if (CREDIT) payload.creditRef = CREDIT;
    payload.requestId = requestIdFor(payload);
    request('/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function(res){
      // An error doesn't always come with readable details (a proxy, the rate limit); the status says enough.
      return res.json().catch(function(err){ if (res.ok) throw err; return {}; }).then(function(body){ return { res: res, body: body }; });
    }).then(function(r){
      if (!r.res.ok){
        // The earlier fee was sent back or used meanwhile: say so and let the customer decide to pay.
        if (r.res.status === 409 && r.body.details && r.body.details.credit === 'gone'){
          setCredit(null);
          resetConfirm();
          errorEl.textContent = t('pay_credit_gone');
          errorEl.classList.add('show');
          return;
        }
        resetConfirm();
        // The time was taken (or ran out) meanwhile: explain it on the time step the client is sent back to.
        if (r.res.status === 409){
          var timeError = document.getElementById('time-error');
          timeError.textContent = t('ui_slot_taken');
          timeError.classList.add('show');
          selectedTime = null;
          attempt = { key: null, id: null };
          goStep(2);
          return;
        }
        errorEl.textContent = t(r.res.status === 400 ? 'ui_booking_rejected' : r.res.status === 429 ? 'ui_too_many' : r.res.status === 502 && r.body.error ? 'ui_pay_down' : 'ui_booking_error');
        errorEl.classList.add('show');
        return;
      }
      if (r.body.checkoutUrl){
        btn.textContent = t('pay_redirect');
        try { sessionStorage.setItem('ff-paying', r.body._id); } catch(e){}
        window.location.href = r.body.checkoutUrl;
        return;
      }
      if (payload.creditRef) setCredit(null);
      resetConfirm();
      var fee = r.body.payment;
      if (fee && fee.status === 'paid') showResult('paid', { date: r.body.date, time: r.body.time, fee: fee.amount, totalPrice: r.body.totalPrice });
      else showResult('confirmed');
    }).catch(function(err){
      console.error(err);
      errorEl.textContent = t(navigator.onLine === false ? 'ui_offline' : 'ui_booking_error');
      errorEl.classList.add('show');
      resetConfirm();
    });
  }
  document.getElementById('confirm-btn').addEventListener('click', confirmBooking);
  // Enter (or "Go" on a phone keyboard) in a field sends the form.
  ['f-first','f-last','f-email','f-phone','f-notes'].forEach(function(id){
    document.getElementById(id).addEventListener('keydown', function(e){ if (e.key === 'Enter'){ e.preventDefault(); confirmBooking(); } });
  });

  /* ---- Price list on the page: built with the known prices, refreshed from the booking system ---- */
  function renderPriceList(){
    SERVICES.forEach(function(s){
      document.querySelectorAll('[data-price-for="' + s.id + '"]').forEach(function(el){ el.textContent = euro(s.price); });
      document.querySelectorAll('[data-time-for="' + s.id + '"]').forEach(function(el){ el.textContent = s.duration + ' ' + t('ui_minutes'); });
    });
  }
  document.querySelectorAll('[data-book]').forEach(function(b){
    b.addEventListener('click', function(){ quickBook(b.dataset.book); });
  });

  function quickBook(slug){
    bookingDone = false;
    result = null;
    selected = {};
    selected[slug] = true;
    selectedTime = null; selectedDate = null; dateOffset = null;
    renderServices();
    goToBooking(2);
  }

  /* ================= Booking popup ================= */
  var overlay = document.getElementById('bk-overlay');
  var panel = document.getElementById('bk-panel');
  var lastFocus = null, bookingDone = false;

  function setPageInert(on){
    Array.prototype.forEach.call(document.body.children, function(el){
      if (el === overlay || el.tagName === 'SCRIPT' || el.tagName === 'svg') return;
      if (on) el.setAttribute('inert', ''); else el.removeAttribute('inert');
    });
  }
  function goToBooking(step){
    // A finished booking starts fresh next time the popup opens.
    if ((bookingDone || (result && result.state === 'open')) && !step) resetBooking();
    if (step) goStep(step);
    if (overlay.classList.contains('open')) return;
    lastFocus = document.activeElement;
    setMenu(false);
    document.documentElement.style.overflow = 'hidden';
    overlay.setAttribute('aria-hidden', 'false');
    setPageInert(true);
    overlay.classList.add('open');
    panel.focus({preventScroll:true});
  }
  function closeBooking(){
    if (!overlay.classList.contains('open')) return;
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    setPageInert(false);
    document.documentElement.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus({preventScroll:true});
  }
  overlay.addEventListener('mousedown', function(e){ if (e.target === overlay) closeBooking(); });
  overlay.querySelectorAll('[data-bk-close]').forEach(function(b){ b.addEventListener('click', closeBooking); });
  document.addEventListener('keydown', function(e){
    if (!overlay.classList.contains('open')) return;
    if (e.key === 'Escape'){ e.stopImmediatePropagation(); closeBooking(); return; }
    if (e.key !== 'Tab') return;
    var f = Array.prototype.filter.call(panel.querySelectorAll('button,input,[href],[tabindex]:not([tabindex="-1"])'), function(el){ return !el.disabled && el.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)){ e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
  }, true);
  function resetBooking(){
    bookingDone = false;
    result = null;
    selected = {}; dateOffset = null; selectedDate = null; selectedTime = null;
    ['f-first','f-last','f-email','f-phone','f-notes'].forEach(function(id){
      var el = document.getElementById(id);
      el.value = '';
    });
    document.getElementById('f-agree').checked = false;
    Object.keys(FIELDS).forEach(function(id){ setFieldError(id, ''); });
    var confirmBtn = document.getElementById('confirm-btn');
    confirmBtn.classList.remove('disabled','busy');
    applyPaymentUi();
    document.getElementById('booking-error').classList.remove('show');
    clearTimeError();
    renderServices();
    goStep(1);
  }
  function goStep(n){
    document.querySelectorAll('.bk-step').forEach(function(s){ s.classList.remove('show','in'); });
    var el = document.querySelector('.bk-step[data-step="' + n + '"]');
    el.classList.add('show');
    void el.offsetWidth;
    el.classList.add('in');

    var progress = document.getElementById('bk-progress');
    if (n === 4){
      progress.style.display = 'none';
    } else {
      progress.style.display = '';
      [1,2,3].forEach(function(i){
        var dot = document.querySelector('[data-dot="' + i + '"]');
        dot.classList.toggle('active', i === n);
        dot.classList.toggle('done', i < n);
      });
    }
    document.getElementById('bk-panel').scrollTop = 0;
    if (n === 2) renderDates();
    if (n === 3) setTimeout(function(){ document.getElementById('f-first').focus(); }, 300);
  }

  document.getElementById('bk-back-2').addEventListener('click', function(){ goStep(1); });
  document.getElementById('bk-back-3').addEventListener('click', function(){ goStep(2); });
  document.getElementById('bk-go-time').addEventListener('click', function(){ if (!this.classList.contains('disabled')) goStep(2); });
  document.getElementById('bk-date-prev').addEventListener('click', function(){ shiftDate(-1); });
  document.getElementById('bk-date-next').addEventListener('click', function(){ shiftDate(1); });
  document.getElementById('bk-restart').addEventListener('click', function(){
    if (result && result.state === 'open'){ window.location.href = result.data.checkoutUrl; return; }
    resetBooking();
  });

  document.querySelectorAll('[data-open-booking]').forEach(function(b){
    b.addEventListener('click', function(){ goToBooking(); });
  });

  /* ================= Mobile menu ================= */
  var menuBtn = document.getElementById('menu-btn');
  var sheet = document.getElementById('menu-sheet');
  var topbarEl = document.getElementById('topbar');
  function setMenu(open){
    sheet.hidden = !open;
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.setAttribute('aria-label', t(open ? 'menu_close' : 'menu_open'));
    topbarEl.classList.toggle('open', open);
  }
  menuBtn.addEventListener('click', function(){ setMenu(sheet.hidden); });
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && !sheet.hidden){ setMenu(false); menuBtn.focus(); } });
  matchMedia('(min-width: 761px)').addEventListener('change', function(m){ if (m.matches) setMenu(false); });

  /* Eased scrolling to any section */
  var scrolling = null;
  function ease(t){ return t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2; }
  function scrollToEl(el){
    var start = window.scrollY;
    var end = el.id === 'top' ? 0 : el.getBoundingClientRect().top + start - 72;
    end = Math.max(0, Math.min(end, document.documentElement.scrollHeight - innerHeight));
    if (reduce){ window.scrollTo(0, end); return; }
    var dist = end - start;
    var dur = Math.min(1100, Math.max(500, Math.abs(dist) * 0.35));
    var t0 = null;
    if (scrolling) cancelAnimationFrame(scrolling);
    function step(ts){
      if (t0 === null) t0 = ts;
      var p = Math.min(1, (ts - t0) / dur);
      window.scrollTo(0, start + dist * ease(p));
      if (p < 1) scrolling = requestAnimationFrame(step); else scrolling = null;
    }
    scrolling = requestAnimationFrame(step);
  }
  ['wheel','touchstart','keydown'].forEach(function(ev){
    window.addEventListener(ev, function(){ if (scrolling){ cancelAnimationFrame(scrolling); scrolling = null; } }, {passive:true});
  });

  document.querySelectorAll('a[href^="#"]').forEach(function(a){
    a.addEventListener('click', function(e){
      var href = a.getAttribute('href');
      if (href === '#' || href.length < 2) return;
      var el = document.getElementById(href.slice(1));
      if (!el) return;
      e.preventDefault();
      setMenu(false);
      scrollToEl(el);
    });
  });

  /* Mobile booking bar */
  var mcta = document.getElementById('mobile-cta');
  var mctaBtn = document.getElementById('mobile-cta-btn');
  var visitEl = document.getElementById('visit');
  var bookHeroEl = document.querySelector('.book-hero');
  function updateCta(){
    // Hidden while the big button in the hero or the closing block is in view.
    var heroGone = bookHeroEl ? bookHeroEl.getBoundingClientRect().bottom < 0 : window.scrollY > 200;
    var visitAway = !visitEl || visitEl.getBoundingClientRect().top > innerHeight * 0.85;
    var show = heroGone && visitAway;
    mcta.classList.toggle('show', show);
    mctaBtn.tabIndex = show ? 0 : -1;
    var showTop = window.scrollY > innerHeight * 0.9;
    toTop.classList.toggle('show', showTop);
    toTop.tabIndex = showTop ? 0 : -1;
  }
  var toTop = document.getElementById('to-top');
  toTop.addEventListener('click', function(){
    scrollToEl(document.getElementById('top'));
    var b = document.querySelector('.brand'); if (b) b.focus({preventScroll:true});
  });
  window.addEventListener('scroll', updateCta, {passive:true});
  window.addEventListener('resize', updateCta);
  updateCta();

  /* Frosted nav on scroll */
  var topbar = topbarEl;
  function updateTopbar(){
    topbar.classList.toggle('scrolled', window.scrollY > 24);
  }
  window.addEventListener('scroll', function(){ requestAnimationFrame(updateTopbar); }, {passive:true});
  updateTopbar();

  /* Scroll reveal */
  if (!reduce && 'IntersectionObserver' in window){
    var groups = [['.how-step'],['.about-img','.about-copy'],['.rounds li'],['.style'],['.visit-card']];
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(en){ if (en.isIntersecting){ en.target.classList.add('in'); io.unobserve(en.target); } });
    }, {rootMargin:'0px 0px -8% 0px', threshold:0.08});
    groups.forEach(function(sels){
      var n = 0;
      sels.forEach(function(sel){
        document.querySelectorAll(sel).forEach(function(el){
          if (el.getBoundingClientRect().top < innerHeight) return;
          el.style.setProperty('--d', (n++ * 90) + 'ms');
          el.classList.add('reveal');
          io.observe(el);
        });
      });
    });
  }

  /* ================= Init ================= */
  renderServices();
  renderDates();
  applyPaymentUi();
  goStep(1);
  loadServices();
  loadPaymentConfig();
  var returnId = new URLSearchParams(location.search).get('booking');
  if (returnId) checkPayment(returnId, 0); else resumePayment();
  readCredit();
})();
