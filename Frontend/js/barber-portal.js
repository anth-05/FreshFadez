(function(){
  // Never run inside another website's frame (clickjacking).
  if (window.top !== window.self){ document.documentElement.textContent = ''; return; }
  var API_BASE = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'http://localhost:3000/api'
    : 'https://freshfadez-api.onrender.com/api';
  var SESSION_KEY = 'ff-barber-session';
  var TAB_KEY = 'ff-portal-tab';
  var LOGIN_URL = './barber-login.html';
  var RESCHEDULE_DAYS_AHEAD = 60; // matches Backend/src/config/businessHours.js

  var I18N = {
    nl: {
      logout:'Uitloggen', hello:'Hoi',
      tab_appts:'Afspraken', tab_avail:'Beschikbaarheid',
      view_upcoming:'Komend', view_past:'Geweest', view_cancelled:'Geannuleerd', refresh:'Vernieuwen',
      loading:'Laden…', retry:'Opnieuw proberen',
      load_error:'Kon de gegevens niet laden. Controleer je internet en probeer het opnieuw.',
      empty_upcoming:'Geen komende afspraken.', empty_past:'Nog geen afgeronde afspraken.', empty_cancelled:'Geen geannuleerde afspraken.',
      search_upcoming:'Zoek in komend', search_past:'Zoek in geweest', search_cancelled:'Zoek in geannuleerd',
      search_ph:'Naam, e-mail of telefoon',
      prev_aria:'Vorige pagina', next_aria:'Volgende pagina', pages_aria:'Pagina\'s', page_n:'Pagina {n}', details:'Details', d_phone:'Telefoon', d_email:'E-mail', d_notes:'Notitie', d_history:'Geschiedenis', flag_note:'Notitie', flag_unpaid:'Niet betaald', flag_clash:'Overlapt met {time}', d_payment:'Reservering', d_policy:'Voorwaarden', policy_on:'akkoord op {when}', pay_paid:'€{fee} online betaald', pay_open:'€{fee} nog niet betaald (klant is bij de betaling of heeft die afgebroken)', flag_moved:'Verplaatst', no_results:'Geen afspraken gevonden voor “{q}”.',
      page_info:'Pagina {page} van {pages} · {total} afspraken',
      yesterday:'Gisteren', count_one:'1 afspraak', count_many:'{n} afspraken',
      today:'Vandaag', tomorrow:'Morgen', min:'min', in_progress:'Nu bezig',
      move:'Verplaatsen', cancel:'Annuleren',
      moved_from:'Verplaatst van {when}', cancelled_on:'Geannuleerd op {when}', by_customer:'door de klant', by_customer_late:'door de klant, binnen 24 uur', fee_done:'Reserveringskosten teruggestort', fee_processing:'Reserveringskosten worden teruggestort', fee_pending:'Reserveringskosten: klant kan ze nog gebruiken, daarna automatisch terug', fee_used:'Reserveringskosten gebruikt voor een nieuwe afspraak', fee_failed:'Terugstorten reserveringskosten niet gelukt, doe dit zelf in Mollie',
      cancel_h:'Afspraak annuleren?', tell_customer:'De klant krijgt geen automatisch bericht. Bel of app zelf even.', refund_fee:'De reserveringskosten (€{fee}) zijn betaald. Terugbetalen doe je in Mollie.', cancel_p:'Het tijdstip komt weer vrij voor andere klanten. Dit kan niet ongedaan worden gemaakt.',
      keep:'Behouden', cancel_confirm:'Ja, annuleren', cancelling:'Annuleren…', cancelled_toast:'Afspraak geannuleerd',
      move_h:'Afspraak verplaatsen', move_date:'Nieuwe datum', close:'Sluiten', move_confirm:'Verplaatsen', moving:'Verplaatsen…',
      moved_toast:'Afspraak verplaatst naar {when}',
      st_free:'Vrij', st_booked:'Bezet', st_blocked:'Geblokt', st_past:'Voorbij', st_current:'Huidig', st_no_room:'Past niet',
      closed_day:'Gesloten op deze dag.', pick_date:'Kies eerst een datum.',
      block_h:'Niet beschikbaar', block_sub:'Haal een periode weg waarin klanten niet kunnen boeken.',
      block_allday:'Hele dag(en)', block_from_date:'Vanaf datum', block_from_time:'Vanaf tijd',
      block_to_date:'Tot en met datum', block_to_time:'Tot tijd', block_reason:'Reden (optioneel, alleen voor jou)',
      block_submit:'Periode blokkeren', blocking:'Blokkeren…', blocked_toast:'Periode geblokkeerd',
      blocks_h:'Geblokkeerde periodes', blocks_empty:'Je hebt geen geblokkeerde periodes.',
      remove:'Vrijgeven', allday:'hele dag',
      unblock_h:'Periode vrijgeven?', unblock_p:'Klanten kunnen deze tijden dan weer boeken.', unblock_confirm:'Vrijgeven', unblocked_toast:'Periode vrijgegeven',
      err_dates:'Vul een begin- en einddatum in.', err_times:'Vul een begin- en eindtijd in.',
      err_order:'Het einde moet na het begin liggen.', err_over:'Deze periode is al voorbij.',
      err_conflicts:'Er staan afspraken in deze periode. Verplaats of annuleer ze eerst:',
      err_already_cancelled:'Deze afspraak was al geannuleerd.', err_started:'Deze afspraak is al begonnen of voorbij.',
      err_not_found:'Deze afspraak bestaat niet meer.', err_outdated:'De server kent deze actie nog niet: de nieuwste versie staat nog niet online. Probeer het opnieuw zodra de update live is.', err_slot_taken:'Dit tijdstip is net bezet of niet meer beschikbaar. Kies een ander tijdstip.',
      err_block_gone:'Deze periode was al vrijgegeven.',
      new_appt:'Nieuwe afspraak', new_h:'Afspraak inplannen', new_p:'Voor een klant die belde of binnenliep. Bezette tijden kun je niet kiezen.',
      no_services:'Er staan nog geen behandelingen in het systeem. Neem contact op met Branch.', new_services:'Behandeling', new_date:'Datum', new_first:'Voornaam', new_last:'Achternaam', new_phone:'Telefoon',
      new_email:'E-mail (optioneel)', new_notes:'Notitie (optioneel)', new_confirm:'Inplannen', planning:'Inplannen…',
      new_total:'Totaal {min} min · {price}', pick_service:'Kies eerst een behandeling.', planned_toast:'Afspraak ingepland op {when}',
      err_new_services:'Kies minstens één behandeling.', err_new_time:'Kies een tijd.', err_new_name:'Vul voor- en achternaam in.',
      err_new_phone:'Vul een geldig telefoonnummer in.', err_new_email:'Dit e-mailadres klopt niet.',
      edit:'Bewerken', edit_h:'Afspraak bewerken', edit_confirm:'Opslaan', saving:'Opslaan…', edited_toast:'Afspraak bijgewerkt',
      length:'Duur in de agenda', ends_at:'Loopt van {start} tot {end}', d_time:'Tijd',
      err_edit_overlap:'Zo lang past niet: dan loopt de afspraak in een volgende afspraak of een geblokkeerde periode.',
      err_over_edit:'Deze afspraak is al afgelopen.',
      erase:'Klantgegevens wissen', erase_h:'Klantgegevens wissen?', erase_p:'Naam, telefoon, e-mail en notitie worden gewist. De datum, behandeling en prijs blijven staan voor je administratie. Dit kan niet ongedaan worden gemaakt.', erase_confirm:'Ja, wissen', erasing:'Wissen…', erased_toast:'Klantgegevens gewist', erased_on:'Gegevens gewist op {when}', err_erase:'Dit kan pas als de afspraak voorbij of geannuleerd is.', waking:'De server wordt opgestart. Dit kan even duren…',
      err_busy:'Te veel acties achter elkaar. Wacht een paar minuten.', err_server:'De server heeft een storing. Probeer het zo opnieuw.',
      err_network:'Kan de server niet bereiken. Probeer het opnieuw.', err_generic:'Er ging iets mis: {msg}'
    },
    en: {
      logout:'Sign out', hello:'Hi',
      tab_appts:'Appointments', tab_avail:'Availability',
      view_upcoming:'Upcoming', view_past:'Past', view_cancelled:'Cancelled', refresh:'Refresh',
      loading:'Loading…', retry:'Try again',
      load_error:'Couldn’t load the data. Check your internet and try again.',
      empty_upcoming:'No upcoming appointments.', empty_past:'No finished appointments yet.', empty_cancelled:'No cancelled appointments.',
      search_upcoming:'Search upcoming', search_past:'Search past', search_cancelled:'Search cancelled',
      search_ph:'Name, email or phone',
      prev_aria:'Previous page', next_aria:'Next page', pages_aria:'Pages', page_n:'Page {n}', details:'Details', d_phone:'Phone', d_email:'Email', d_notes:'Note', d_history:'History', flag_note:'Note', flag_unpaid:'Not paid', flag_clash:'Overlaps {time}', d_payment:'Booking fee', d_policy:'Terms', policy_on:'accepted on {when}', pay_paid:'€{fee} paid online', pay_open:'€{fee} not paid yet (the customer is paying or abandoned it)', flag_moved:'Moved', no_results:'No appointments found for “{q}”.',
      page_info:'Page {page} of {pages} · {total} appointments',
      yesterday:'Yesterday', count_one:'1 appointment', count_many:'{n} appointments',
      today:'Today', tomorrow:'Tomorrow', min:'min', in_progress:'In progress',
      move:'Reschedule', cancel:'Cancel',
      moved_from:'Moved from {when}', cancelled_on:'Cancelled on {when}', by_customer:'by the customer', by_customer_late:'by the customer, within 24 hours', fee_done:'Booking fee refunded', fee_processing:'Booking fee is being refunded', fee_pending:'Booking fee: customer can still use it, then refunded automatically', fee_used:'Booking fee used for a new appointment', fee_failed:'Booking fee refund failed, please do it in Mollie',
      cancel_h:'Cancel appointment?', tell_customer:'The customer doesn’t get an automatic message. Call or text them yourself.', refund_fee:'The booking fee (€{fee}) was paid. You can refund it in Mollie.', cancel_p:'The time slot opens up for other customers again. This can’t be undone.',
      keep:'Keep', cancel_confirm:'Yes, cancel', cancelling:'Cancelling…', cancelled_toast:'Appointment cancelled',
      move_h:'Reschedule appointment', move_date:'New date', close:'Close', move_confirm:'Reschedule', moving:'Rescheduling…',
      moved_toast:'Appointment moved to {when}',
      st_free:'Free', st_booked:'Booked', st_blocked:'Blocked', st_past:'Passed', st_current:'Current', st_no_room:'No room',
      closed_day:'Closed on this day.', pick_date:'Pick a date first.',
      block_h:'Unavailable', block_sub:'Take out a period when customers can’t book.',
      block_allday:'Whole day(s)', block_from_date:'From date', block_from_time:'From time',
      block_to_date:'Until and including', block_to_time:'Until time', block_reason:'Reason (optional, only you see it)',
      block_submit:'Block period', blocking:'Blocking…', blocked_toast:'Period blocked',
      blocks_h:'Blocked periods', blocks_empty:'You have no blocked periods.',
      remove:'Unblock', allday:'whole day',
      unblock_h:'Unblock period?', unblock_p:'Customers will be able to book these times again.', unblock_confirm:'Unblock', unblocked_toast:'Period unblocked',
      err_dates:'Fill in a start and end date.', err_times:'Fill in a start and end time.',
      err_order:'The end has to be after the start.', err_over:'This period is already over.',
      err_conflicts:'There are appointments in this period. Reschedule or cancel them first:',
      err_already_cancelled:'This appointment was already cancelled.', err_started:'This appointment has already started or passed.',
      err_not_found:'This appointment no longer exists.', err_outdated:'The server doesn’t know this action yet: the latest version isn’t live. Try again once the update is deployed.', err_slot_taken:'That time was just taken or is no longer available. Pick another time.',
      err_block_gone:'This period was already unblocked.',
      new_appt:'New appointment', new_h:'Plan in appointment', new_p:'For a customer who called or walked in. Taken times can’t be picked.',
      no_services:'There are no services in the system yet. Contact Branch.', new_services:'Service', new_date:'Date', new_first:'First name', new_last:'Last name', new_phone:'Phone',
      new_email:'Email (optional)', new_notes:'Note (optional)', new_confirm:'Plan in', planning:'Planning…',
      new_total:'Total {min} min · {price}', pick_service:'Pick a service first.', planned_toast:'Appointment planned for {when}',
      err_new_services:'Pick at least one service.', err_new_time:'Pick a time.', err_new_name:'Fill in first and last name.',
      err_new_phone:'Fill in a valid phone number.', err_new_email:'This email address doesn’t look right.',
      edit:'Edit', edit_h:'Edit appointment', edit_confirm:'Save', saving:'Saving…', edited_toast:'Appointment updated',
      length:'Time in the agenda', ends_at:'Runs from {start} to {end}', d_time:'Time',
      err_edit_overlap:'That’s too long: it would run into the next appointment or a blocked period.',
      err_over_edit:'This appointment is already over.',
      erase:'Wipe customer details', erase_h:'Wipe customer details?', erase_p:'Name, phone, email and note are wiped. The date, service and price stay for your records. This can’t be undone.', erase_confirm:'Yes, wipe', erasing:'Wiping…', erased_toast:'Customer details wiped', erased_on:'Details wiped on {when}', err_erase:'This is only possible once the appointment is over or cancelled.', waking:'The server is starting up. This can take a moment…',
      err_busy:'Too many actions in a row. Wait a few minutes.', err_server:'The server has a problem. Try again shortly.',
      err_network:'Can’t reach the server. Please try again.', err_generic:'Something went wrong: {msg}'
    }
  };

  /* ---------- Session ---------- */
  function readSession(){
    var raw = null;
    try { raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY); } catch(e){}
    try {
      var s = JSON.parse(raw);
      return s && s.token && new Date(s.expiresAt) > new Date() ? s : null;
    } catch(e){ return null; }
  }
  function clearSession(){
    try { localStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(SESSION_KEY); } catch(e){}
  }
  function toLogin(){ clearSession(); document.body.classList.add('checking'); location.replace(LOGIN_URL); }

  var session = readSession();
  if (!session) { toLogin(); return; }

  // The back button can bring this page back from memory after signing out: check again.
  window.addEventListener('pageshow', function(e){ if (e.persisted && !readSession()) toLogin(); });
  // Signing out in one tab signs out the others.
  window.addEventListener('storage', function(e){ if (e.key === SESSION_KEY && !readSession()) toLogin(); });
  // On a shared computer (no "stay signed in"), sign out after 30 minutes without use.
  var stays = false;
  try { stays = !!localStorage.getItem(SESSION_KEY); } catch(e){}
  if (!stays){
    var lastUse = Date.now(), IDLE = 30 * 60 * 1000;
    ['pointerdown','keydown','scroll'].forEach(function(ev){ window.addEventListener(ev, function(){ lastUse = Date.now(); }, { passive: true }); });
    var checkIdle = function(){ if (Date.now() - lastUse > IDLE) toLogin(); };
    setInterval(checkIdle, 60 * 1000);
    document.addEventListener('visibilitychange', checkIdle);
  }

  // Resolves to { ok, status, body }; rejects only on network failure. A 401 means the session is gone.
  function api(method, path, body){
    var opts = { method: method, cache: 'no-store', headers: { Authorization: 'Bearer ' + session.token } };
    if (body !== undefined){ opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    var ctl = new AbortController(), timer = setTimeout(function(){ ctl.abort(); }, 75000);
    opts.signal = ctl.signal;
    return fetch(API_BASE + path, opts).finally(function(){ clearTimeout(timer); }).then(function(res){
      if (res.status === 401){ toLogin(); return new Promise(function(){}); }
      if (res.status === 204) return { ok: true, status: 204, body: null };
      return res.json().catch(function(){ return {}; }).then(function(b){ return { ok: res.ok, status: res.status, body: b }; });
    });
  }

  /* ---------- i18n + formatting ---------- */
  var lang = 'nl';
  try { lang = localStorage.getItem('ff-lang') || 'nl'; } catch(e){}
  if (!I18N[lang]) lang = 'nl';
  function t(k, vars){
    var s = I18N[lang][k] || k;
    if (vars) Object.keys(vars).forEach(function(v){ s = s.replace('{' + v + '}', vars[v]); });
    return s;
  }
  function locale(){ return lang === 'nl' ? 'nl-NL' : 'en-GB'; }
  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c];
    });
  }
  function isoLocal(d){
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function todayIso(){ return isoLocal(new Date()); }
  function nowStamp(){ var d = new Date(); return isoLocal(d) + 'T' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function addDaysIso(iso, n){ var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoLocal(d); }
  function fmtDay(iso, style){
    var d = new Date(iso + 'T12:00:00');
    var opts = style === 'short' ? { weekday:'short', day:'numeric', month:'short' } : { weekday:'long', day:'numeric', month:'long' };
    var s = d.toLocaleDateString(locale(), opts);
    if (style !== 'short'){
      if (iso === todayIso()) s = t('today') + ' · ' + s;
      else if (iso === addDaysIso(todayIso(), 1)) s = t('tomorrow') + ' · ' + s;
    }
    return s;
  }
  function fmtWhen(date, time){ return fmtDay(date, 'short') + ' ' + time; }
  function euro(n){ return new Intl.NumberFormat(locale(), { style:'currency', currency:'EUR' }).format(n); }
  function addTime(time, minutes){
    var p = time.split(':'), total = +p[0] * 60 + +p[1] + minutes;
    return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
  }
  // Mirrors lengthOf in Backend/src/lib/slots.js: old bookings without a length take at least an hour.
  function lengthOf(b){ return b.length || Math.max(b.totalDuration || 60, 60); }
  var LENGTH_STEP = 15, MAX_LENGTH = 180; // matches Backend/src/lib/slots.js
  function fillLengths(select, value){
    var html = '';
    for (var m = LENGTH_STEP; m <= MAX_LENGTH; m += LENGTH_STEP){
      html += '<option value="' + m + '"' + (m === value ? ' selected' : '') + '>' + m + ' ' + t('min') + '</option>';
    }
    // Several services booked online can take longer than this list; show that length too, or saving
    // would quietly shorten the appointment to 15 minutes.
    if (value > MAX_LENGTH || value % LENGTH_STEP) html += '<option value="' + value + '" selected>' + value + ' ' + t('min') + '</option>';
    select.innerHTML = html;
  }
  // The API answers 'Not found' for a route it doesn't have (an older server than this page),
  // and 'Booking not found' / 'Block not found' when the item itself is gone.
  function routeMissing(r){ return r.status === 404 && (r.body && r.body.error) === 'Not found'; }
  function itemGone(r){ return r.status === 404 && !routeMissing(r); }
  function errorText(r){ if (r && r.status === 429) return t('err_busy'); if (r && r.status >= 500) return t('err_server'); if (routeMissing(r)) return t('err_outdated'); return t('err_generic', { msg: (r && r.body && r.body.error) || ('HTTP ' + (r && r.status)) }); }

  function setMsg(el, html){ el.innerHTML = html ? '<div class="msg msg-err">' + html + '</div>' : ''; }

  var toastTimer;
  function toast(text){
    var el = document.getElementById('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ el.classList.remove('show'); }, 3200);
  }

  function busy(btn, on, labelKey){
    btn.disabled = on;
    btn.textContent = t(on ? labelKey : btn.dataset.i18n);
  }

  /* ---------- Tabs ---------- */
  var tabs = [document.getElementById('tab-appts'), document.getElementById('tab-avail')];
  function selectTab(tab, focus){
    tabs.forEach(function(x){
      var on = x === tab;
      x.setAttribute('aria-selected', on ? 'true' : 'false');
      x.tabIndex = on ? 0 : -1;
      document.getElementById(x.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
    try { localStorage.setItem(TAB_KEY, tab.id); } catch(e){}
    if (tab.id === 'tab-avail') loadBlocks(); else loadAppointments();
  }
  tabs.forEach(function(tab, i){
    tab.addEventListener('click', function(){ selectTab(tab); });
    tab.addEventListener('keydown', function(e){
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft'){ e.preventDefault(); selectTab(tabs[(i + 1) % 2], true); }
    });
  });

  /* ---------- Appointments ---------- */
  var view = 'upcoming';
  // Each view keeps its own search text and page, so switching views doesn't lose your place.
  var viewState = { upcoming: { q: '', page: 1 }, past: { q: '', page: 1 }, cancelled: { q: '', page: 1 } };
  var bookings = null; // null until a load succeeds
  var paging = null;
  var listEl = document.getElementById('appt-list');
  var pagerEl = document.getElementById('appt-pager');
  var searchEl = document.getElementById('appt-search');
  var loadId = 0;

  document.querySelectorAll('#view-seg [data-view]').forEach(function(b){
    b.addEventListener('click', function(){
      view = b.dataset.view;
      document.querySelectorAll('#view-seg [data-view]').forEach(function(x){ x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      searchEl.value = viewState[view].q;
      updateSearchLabel();
      loadAppointments();
    });
  });
  document.getElementById('refresh').addEventListener('click', loadAppointments);

  function updateSearchLabel(){
    document.querySelector('[data-i18n="search_label"]').textContent = t('search_' + view);
    searchEl.placeholder = t('search_ph');
  }
  var searchTimer;
  searchEl.addEventListener('input', function(){
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function(){
      var q = searchEl.value.trim();
      if (q === viewState[view].q) return;
      viewState[view].q = q;
      viewState[view].page = 1;
      loadAppointments();
    }, 250);
  });
  document.getElementById('page-prev').addEventListener('click', function(){ goPage(-1); });
  document.getElementById('page-next').addEventListener('click', function(){ goPage(1); });
  document.getElementById('mini-prev').addEventListener('click', function(){ goPage(-1); });
  document.getElementById('mini-next').addEventListener('click', function(){ goPage(1); });
  function goPage(dir){ if (paging) toPage(paging.page + dir); }
  function toPage(next){
    if (!paging || next < 1 || next > paging.pages || next === paging.page) return;
    viewState[view].page = next;
    loadAppointments();
    document.getElementById('panel-appts').scrollIntoView({ block: 'start' });
  }

  function loadAppointments(){
    var id = ++loadId;
    var st = viewState[view];
    bookings = null;
    pagerEl.hidden = true;
    document.getElementById('mini-pager').hidden = true;
    listEl.innerHTML = '<div class="state">' + t('loading') + '</div>';
    setTimeout(function(){ if (id === loadId && !bookings && listEl.firstChild && !listEl.querySelector('button')) listEl.firstChild.textContent = t('waking'); }, 4000);
    var qs = '?view=' + view + '&page=' + st.page + (st.q ? '&q=' + encodeURIComponent(st.q) : '');
    api('GET', '/barber/bookings' + qs).then(function(r){
      if (id !== loadId) return;
      if (!r.ok) throw r;
      bookings = r.body.items;
      paging = { page: r.body.page, pages: r.body.pages, total: r.body.total };
      st.page = r.body.page; // the server clamps a page that no longer exists
      renderAppointments();
    }).catch(function(){
      if (id !== loadId) return;
      listEl.innerHTML = '<div class="state">' + t('load_error') + '<br><button type="button" class="btn" id="appt-retry">' + t('retry') + '</button></div>';
      document.getElementById('appt-retry').addEventListener('click', loadAppointments);
    });
  }

  function renderAppointments(){
    renderPager();
    if (!bookings.length){
      var q = viewState[view].q;
      listEl.innerHTML = '<div class="state">' + (q ? esc(t('no_results', { q: q })) : t('empty_' + view)) + '</div>';
      return;
    }
    var perDay = {};
    bookings.forEach(function(b){ perDay[b.date] = (perDay[b.date] || 0) + 1; });
    // Appointments that overlap another one on the same day (only possible with data from an older
    // version); the barber should move one of them.
    var clashWith = {};
    if (view === 'upcoming'){
      bookings.forEach(function(a){
        bookings.forEach(function(b){
          if (a === b || a.date !== b.date) return;
          if (a.time < addTime(b.time, lengthOf(b)) && b.time < addTime(a.time, lengthOf(a))) clashWith[a._id] = clashWith[a._id] || b.time;
        });
      });
    }
    var chev = '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
    var html = '', lastDay = null;
    bookings.forEach(function(b){
      if (b.date !== lastDay){
        if (lastDay) html += '</div>';
        html += dayHeading(b.date, perDay[b.date]) + '<div class="day-group">';
        lastDay = b.date;
      }
      var id = esc(b._id);
      var services = (b.services || []).map(function(s){ return s.name; }).join(', ');
      var started = view === 'upcoming' && b.date + 'T' + b.time <= nowStamp();
      var len = lengthOf(b);
      var moved = b.rescheduledFrom && b.rescheduledFrom.date;
      // An online booking holds its time while the customer pays the fee at Mollie; until then the barber sees it's unpaid.
      var unpaid = b.status === 'confirmed' && b.payment && b.payment.status !== 'paid';
      var flags = (started ? flag('live', t('in_progress')) : '') + (clashWith[b._id] ? flag('clash', t('flag_clash', { time: clashWith[b._id] })) : '') + (unpaid ? flag('unpaid', t('flag_unpaid')) : '') + (moved ? flag('moved', t('flag_moved')) : '') + (b.notes ? flag('note', t('flag_note')) : '');
      // An appointment in progress can still be edited (e.g. it finished early), not moved or cancelled.
      var actions = view !== 'upcoming' ? '' :
        '<div class="r-actions"><button type="button" class="btn" data-edit="' + id + '">' + t('edit') + '</button>' +
        (started ? '' : '<button type="button" class="btn" data-move="' + id + '">' + t('move') + '</button>' +
          '<button type="button" class="btn btn-danger" data-cancel="' + id + '">' + t('cancel') + '</button>') + '</div>';
      var eraseBtn = view !== 'upcoming' && !b.erasedAt ? '<button type="button" class="btn btn-danger erase" data-erase="' + id + '">' + t('erase') + '</button>' : '';
      var history = [];
      if (b.erasedAt) history.push(t('erased_on', { when: new Date(b.erasedAt).toLocaleDateString(locale(), { dateStyle:'medium' }) }));
      if (moved) history.push(t('moved_from', { when: fmtWhen(b.rescheduledFrom.date, b.rescheduledFrom.time) }));
      if (b.status === 'cancelled' && b.cancelledAt) history.push(t('cancelled_on', { when: new Date(b.cancelledAt).toLocaleString(locale(), { dateStyle:'medium', timeStyle:'short' }) }) + (b.cancelledBy === 'customer' ? ' ' + t(b.cancelledLate ? 'by_customer_late' : 'by_customer') : ''));
      if (b.status === 'cancelled' && b.refund) history.push(t('fee_' + b.refund.status));
      html += '<div class="row">' +
        '<button type="button" class="row-main" aria-expanded="false" aria-controls="d-' + id + '">' +
          '<span class="r-time">' + esc(b.time) + '</span>' +
          '<span class="r-who"><span class="r-name">' + esc(b.firstName + ' ' + b.lastName) + '</span>' +
          '<span class="r-meta">' + esc(services) + ' · ' + esc(len) + ' ' + t('min') + ' · ' + esc(euro(b.totalPrice)) + '</span></span>' +
          '<span class="r-flags">' + flags + chev + '</span>' +
        '</button>' +
        (b.erasedAt ? '' : '<a class="r-phone" href="tel:' + esc(b.phone) + '">' + esc(b.phone) + '</a>') +
        actions +
        '<div class="r-details" id="d-' + id + '" hidden><dl>' +
          '<dt>' + t('d_time') + '</dt><dd>' + esc(b.time + '–' + addTime(b.time, len)) + '</dd>' +
          (b.erasedAt ? '' : '<dt>' + t('d_phone') + '</dt><dd><a href="tel:' + esc(b.phone) + '">' + esc(b.phone) + '</a></dd>') +
          (b.email ? '<dt>' + t('d_email') + '</dt><dd><a href="mailto:' + esc(b.email) + '">' + esc(b.email) + '</a></dd>' : '') +
          (b.notes ? '<dt>' + t('d_notes') + '</dt><dd class="r-notes">' + esc(b.notes) + '</dd>' : '') +
          (b.policyAcceptedAt ? '<dt>' + t('d_policy') + '</dt><dd>' + esc(t('policy_on', { when: new Date(b.policyAcceptedAt).toLocaleString(locale(), { dateStyle:'medium', timeStyle:'short' }) })) + '</dd>' : '') +
          (b.payment ? '<dt>' + t('d_payment') + '</dt><dd>' + esc(t(b.payment.status === 'paid' ? 'pay_paid' : 'pay_open', { fee: Number(b.payment.amount || 0).toFixed(2).replace('.', ',') })) + '</dd>' : '') +
          (history.length ? '<dt>' + t('d_history') + '</dt><dd>' + history.map(esc).join('<br>') + '</dd>' : '') +
        '</dl>' + actions + eraseBtn + '</div>' +
      '</div>';
    });
    if (lastDay) html += '</div>';
    listEl.innerHTML = html;
    listEl.querySelectorAll('.row-main').forEach(function(btn){
      btn.addEventListener('click', function(){
        var open = btn.getAttribute('aria-expanded') !== 'true';
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        document.getElementById(btn.getAttribute('aria-controls')).hidden = !open;
      });
    });
    listEl.querySelectorAll('[data-cancel]').forEach(function(btn){ btn.addEventListener('click', function(){ openCancel(btn.dataset.cancel); }); });
    listEl.querySelectorAll('[data-erase]').forEach(function(btn){ btn.addEventListener('click', function(){ openErase(btn.dataset.erase); }); });
    listEl.querySelectorAll('[data-edit]').forEach(function(btn){ btn.addEventListener('click', function(){ openEdit(btn.dataset.edit); }); });
    listEl.querySelectorAll('[data-move]').forEach(function(btn){ btn.addEventListener('click', function(){ openMove(btn.dataset.move); }); });
  }
  var FLAG_ICONS = {
    clash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4 3 20h18z"/><path d="M12 10v4M12 17h.01"/></svg>',
    unpaid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 8v4.5l2.5 1.5"/></svg>',
    live: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="currentColor"/></svg>',
    moved: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h11l-3-3M17 17H6l3 3"/></svg>',
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h10l4 4v12H5z"/><path d="M9 12h6M9 16h4"/></svg>'
  };
  // On phones only the icon shows; the label stays for screen readers.
  function flag(kind, label){
    return '<span class="flag flag-' + kind + '" title="' + esc(label) + '">' + FLAG_ICONS[kind] + '<span class="flag-label">' + esc(label) + '</span></span>';
  }
  function dayHeading(iso, n){
    var today = todayIso();
    var rel = iso === today ? t('today') : iso === addDaysIso(today, 1) ? t('tomorrow') : iso === addDaysIso(today, -1) ? t('yesterday') : '';
    var date = new Date(iso + 'T12:00:00').toLocaleDateString(locale(), { weekday:'long', day:'numeric', month:'long' });
    return '<h3 class="day">' + (rel ? '<span class="day-rel">' + esc(rel) + '</span><span class="day-date">' + esc(date) + '</span>'
      : '<span class="day-rel">' + esc(date.charAt(0).toUpperCase() + date.slice(1)) + '</span>') +
      '<span class="day-count">' + esc(n === 1 ? t('count_one') : t('count_many', { n: n })) + '</span></h3>';
  }
  function renderPager(){
    var hide = !paging || paging.pages <= 1;
    pagerEl.hidden = hide;
    document.getElementById('mini-pager').hidden = hide;
    if (hide) return;
    document.getElementById('pager-info').textContent = t('page_info', paging);
    document.getElementById('mini-info').textContent = paging.page + ' / ' + paging.pages;
    // Numbered buttons like a shop listing: first, last, and the current page with its neighbours.
    // Phones get no neighbours so the row never wraps: ‹ 1 … 4 … 17 ›
    var around = matchMedia('(max-width:640px)').matches ? 0 : 1;
    var nums = [], last = 0;
    for (var n = 1; n <= paging.pages; n++){
      if (n !== 1 && n !== paging.pages && Math.abs(n - paging.page) > around) continue;
      if (n - last > 1) nums.push(n - last === 2 ? last + 1 : null);
      nums.push(n);
      last = n;
    }
    var numsEl = document.getElementById('page-nums');
    numsEl.innerHTML = nums.map(function(n){
      if (n === null) return '<span class="pager-gap" aria-hidden="true">…</span>';
      var cur = n === paging.page;
      return '<button type="button" class="btn" data-page="' + n + '" aria-label="' + esc(t('page_n', { n: n })) + '"' + (cur ? ' aria-current="page"' : '') + '>' + n + '</button>';
    }).join('');
    numsEl.querySelectorAll('[data-page]').forEach(function(b){
      b.addEventListener('click', function(){ toPage(parseInt(b.dataset.page, 10)); });
    });
    ['page-prev','mini-prev'].forEach(function(id){ document.getElementById(id).disabled = paging.page <= 1; });
    ['page-next','mini-next'].forEach(function(id){ document.getElementById(id).disabled = paging.page >= paging.pages; });
  }

  function findBooking(id){ return (bookings || []).filter(function(b){ return b._id === id; })[0]; }
  function who(b){ return b.firstName + ' ' + b.lastName + ' · ' + fmtWhen(b.date, b.time); }

  /* ---------- Dialog helpers ---------- */
  document.querySelectorAll('dialog [data-close]').forEach(function(btn){
    btn.addEventListener('click', function(){ btn.closest('dialog').close(); });
  });
  document.querySelectorAll('dialog').forEach(function(dlg){
    dlg.addEventListener('click', function(e){ if (e.target === dlg) dlg.close(); });
  });

  /* ---------- Wipe customer details (a customer may ask for this) ---------- */
  var dlgErase = document.getElementById('dlg-erase');
  var eraseBtn = document.getElementById('erase-confirm');
  var eraseMsg = document.getElementById('erase-msg');
  var erasing = null;
  function openErase(id){
    erasing = findBooking(id);
    if (!erasing) return;
    document.getElementById('erase-who').textContent = who(erasing);
    setMsg(eraseMsg, '');
    busy(eraseBtn, false);
    dlgErase.showModal();
  }
  eraseBtn.addEventListener('click', function(){
    if (!erasing || eraseBtn.disabled) return;
    busy(eraseBtn, true, 'erasing');
    api('POST', '/barber/bookings/' + erasing._id + '/erase').then(function(r){
      busy(eraseBtn, false);
      if (r.ok){ dlgErase.close(); toast(t('erased_toast')); loadAppointments(); return; }
      setMsg(eraseMsg, esc(r.status === 400 ? t('err_erase') : itemGone(r) ? t('err_not_found') : errorText(r)));
    }).catch(function(){ busy(eraseBtn, false); setMsg(eraseMsg, esc(t('err_network'))); });
  });

  /* ---------- Cancel ---------- */
  var dlgCancel = document.getElementById('dlg-cancel');
  var cancelBtn = document.getElementById('cancel-confirm');
  var cancelMsg = document.getElementById('cancel-msg');
  var cancelling = null;
  function openCancel(id){
    cancelling = findBooking(id);
    if (!cancelling) return;
    document.getElementById('cancel-who').textContent = who(cancelling);
    var paid = cancelling.payment && cancelling.payment.status === 'paid';
    document.getElementById('cancel-tell').textContent = t('tell_customer') + (paid ? ' ' + t('refund_fee', { fee: Number(cancelling.payment.amount || 0).toFixed(2).replace('.', ',') }) : '');
    setMsg(cancelMsg, '');
    busy(cancelBtn, false);
    dlgCancel.showModal();
  }
  cancelBtn.addEventListener('click', function(){
    if (!cancelling || cancelBtn.disabled) return;
    busy(cancelBtn, true, 'cancelling');
    api('POST', '/barber/bookings/' + cancelling._id + '/cancel').then(function(r){
      busy(cancelBtn, false);
      if (r.ok){ dlgCancel.close(); toast(t('cancelled_toast')); loadAppointments(); return; }
      var key = r.status === 409 ? 'err_already_cancelled' : r.status === 400 ? 'err_started' : itemGone(r) ? 'err_not_found' : null;
      setMsg(cancelMsg, esc(key ? t(key) : errorText(r)));
      if (key) loadAppointments();
    }).catch(function(){ busy(cancelBtn, false); setMsg(cancelMsg, esc(t('err_network'))); });
  });

  /* ---------- Reschedule ---------- */
  var dlgMove = document.getElementById('dlg-move');
  var moveDate = document.getElementById('move-date');
  var moveSlots = document.getElementById('move-slots');
  var moveBtn = document.getElementById('move-confirm');
  var moveMsg = document.getElementById('move-msg');
  var moving = null, moveTime = null, slotsId = 0;

  function openMove(id){
    moving = findBooking(id);
    if (!moving) return;
    document.getElementById('move-who').textContent = who(moving);
    moveDate.min = todayIso();
    moveDate.max = addDaysIso(todayIso(), RESCHEDULE_DAYS_AHEAD);
    moveDate.value = moving.date;
    setMsg(moveMsg, '');
    busy(moveBtn, false);
    dlgMove.showModal();
    loadSlots();
  }
  function setMoveTime(time){
    moveTime = time;
    moveBtn.disabled = !time;
    moveSlots.querySelectorAll('[data-time]').forEach(function(s){
      var on = s.dataset.time === time;
      s.classList.toggle('on', on);
      s.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function loadSlots(){
    setMoveTime(null);
    var date = moveDate.value;
    if (!date){ moveSlots.innerHTML = '<div class="slots-state">' + t('pick_date') + '</div>'; return; }
    var id = ++slotsId;
    moveSlots.innerHTML = '<div class="slots-state">' + t('loading') + '</div>';
    api('GET', '/barber/slots?date=' + encodeURIComponent(date) + '&booking=' + encodeURIComponent(moving._id)).then(function(r){
      if (id !== slotsId) return;
      if (!r.ok) throw r;
      if (r.body.closed){ moveSlots.innerHTML = '<div class="slots-state">' + t('closed_day') + '</div>'; return; }
      moveSlots.innerHTML = r.body.slots.map(function(s){
        var current = date === moving.date && s.time === moving.time;
        var label = current ? t('st_current') : t('st_' + s.status);
        var free = s.status === 'free' && !current;
        return '<button type="button" class="slot" ' + (free ? 'data-time="' + s.time + '" aria-pressed="false"' : 'disabled') + '>' +
          s.time + '<small>' + esc(label) + '</small></button>';
      }).join('');
      moveSlots.querySelectorAll('[data-time]').forEach(function(btn){
        btn.addEventListener('click', function(){ setMoveTime(btn.dataset.time); });
      });
    }).catch(function(){
      if (id !== slotsId) return;
      moveSlots.innerHTML = '<div class="slots-state">' + t('load_error') + '<br><button type="button" class="btn" style="margin-top:12px">' + t('retry') + '</button></div>';
      moveSlots.querySelector('button').addEventListener('click', loadSlots);
    });
  }
  moveDate.addEventListener('change', function(){ setMsg(moveMsg, ''); loadSlots(); });
  moveBtn.addEventListener('click', function(){
    if (!moving || !moveTime || moveBtn.disabled) return;
    var date = moveDate.value, time = moveTime;
    busy(moveBtn, true, 'moving');
    api('POST', '/barber/bookings/' + moving._id + '/reschedule', { date: date, time: time }).then(function(r){
      busy(moveBtn, false);
      if (r.ok){
        dlgMove.close();
        toast(t('moved_toast', { when: fmtWhen(date, time) }));
        loadAppointments();
        return;
      }
      if (r.status === 409){ setMsg(moveMsg, esc(t('err_slot_taken'))); loadSlots(); return; }
      if (itemGone(r)){ setMsg(moveMsg, esc(t('err_not_found'))); loadAppointments(); return; }
      setMsg(moveMsg, esc(errorText(r)));
      moveBtn.disabled = !moveTime;
    }).catch(function(){ busy(moveBtn, false); moveBtn.disabled = !moveTime; setMsg(moveMsg, esc(t('err_network'))); });
  });

  /* ---------- Plan in a new appointment ---------- */
  var dlgNew = document.getElementById('dlg-new');
  var newForm = document.getElementById('new-form');
  var newServices = document.getElementById('new-services');
  var newTotal = document.getElementById('new-total');
  var newDate = document.getElementById('new-date');
  var newSlots = document.getElementById('new-slots');
  var newBtn = document.getElementById('new-confirm');
  var newMsg = document.getElementById('new-msg');
  var newFirst = document.getElementById('new-first');
  var newLast = document.getElementById('new-last');
  var newPhone = document.getElementById('new-phone');
  var newEmail = document.getElementById('new-email');
  var newNotes = document.getElementById('new-notes');
  var newLength = document.getElementById('new-length');
  var services = null, newTime = null, newSlotsId = 0;

  document.getElementById('new-appt').addEventListener('click', openNew);

  function openNew(){
    newForm.reset();
    [newFirst, newLast, newPhone, newEmail].forEach(function(el){ el.removeAttribute('aria-invalid'); });
    newDate.min = todayIso();
    newDate.max = addDaysIso(todayIso(), RESCHEDULE_DAYS_AHEAD);
    newDate.value = todayIso();
    fillLengths(newLength, 60);
    setMsg(newMsg, '');
    busy(newBtn, false);
    setNewTime(null);
    dlgNew.showModal();
    if (services) renderServices(); else loadServices();
  }
  function loadServices(){
    newServices.innerHTML = '<div class="slots-state">' + t('loading') + '</div>';
    newSlots.innerHTML = '';
    // Public endpoint, no session needed.
    fetch(API_BASE + '/services').then(function(res){
      if (!res.ok) throw res;
      return res.json();
    }).then(function(list){ services = list; renderServices(); }).catch(function(){
      newServices.innerHTML = '<div class="slots-state">' + t('load_error') + '<br><button type="button" class="btn" style="margin-top:12px">' + t('retry') + '</button></div>';
      newServices.querySelector('button').addEventListener('click', loadServices);
    });
  }
  function renderServices(){
    if (!services.length){ newServices.innerHTML = '<div class="slots-state">' + t('no_services') + '</div>'; newSlots.innerHTML = ''; return; }
    newServices.innerHTML = services.map(function(s){
      return '<label class="svc"><input type="checkbox" value="' + esc(s.slug) + '">' +
        '<span class="svc-name">' + esc(s.name) + '</span>' +
        '<span class="svc-meta">' + esc(s.duration) + ' ' + t('min') + ' · ' + esc(euro(s.price)) + '</span></label>';
    }).join('');
    newServices.querySelectorAll('input').forEach(function(cb){
      cb.addEventListener('change', function(){
        setMsg(newMsg, '');
        // Default to what the services take, rounded up to a quarter; the barber can change it.
        var min = totalMinutes();
        if (min) newLength.value = String(Math.min(Math.ceil(min / LENGTH_STEP) * LENGTH_STEP, MAX_LENGTH));
        updateTotal();
        loadNewSlots();
      });
    });
    updateTotal();
    loadNewSlots();
  }
  function chosenServices(){
    var slugs = Array.prototype.map.call(newServices.querySelectorAll('input:checked'), function(cb){ return cb.value; });
    return (services || []).filter(function(s){ return slugs.indexOf(s.slug) !== -1; });
  }
  function totalMinutes(){ return chosenServices().reduce(function(n, s){ return n + s.duration; }, 0); }
  function updateTotal(){
    var chosen = chosenServices();
    newTotal.hidden = !chosen.length;
    if (!chosen.length) return;
    var min = chosen.reduce(function(n, s){ return n + s.duration; }, 0);
    var price = chosen.reduce(function(n, s){ return n + s.price; }, 0);
    newTotal.textContent = t('new_total', { min: min, price: euro(price) });
  }
  function setNewTime(time){
    newTime = time;
    newBtn.disabled = !time;
    newSlots.querySelectorAll('[data-time]').forEach(function(s){
      var on = s.dataset.time === time;
      s.classList.toggle('on', on);
      s.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  // Start times are judged by the chosen length, so an appointment can't be started where it
  // would run into the next one.
  function loadNewSlots(){
    setNewTime(null);
    var chosen = chosenServices();
    var date = newDate.value;
    if (!chosen.length){ newSlots.innerHTML = '<div class="slots-state">' + t('pick_service') + '</div>'; return; }
    if (!date){ newSlots.innerHTML = '<div class="slots-state">' + t('pick_date') + '</div>'; return; }
    var duration = +newLength.value;
    var id = ++newSlotsId;
    newSlots.innerHTML = '<div class="slots-state">' + t('loading') + '</div>';
    api('GET', '/barber/slots?date=' + encodeURIComponent(date) + '&duration=' + duration).then(function(r){
      if (id !== newSlotsId) return;
      if (!r.ok) throw r;
      if (r.body.closed){ newSlots.innerHTML = '<div class="slots-state">' + t('closed_day') + '</div>'; return; }
      newSlots.innerHTML = r.body.slots.map(function(s){
        var free = s.status === 'free';
        return '<button type="button" class="slot" ' + (free ? 'data-time="' + s.time + '" aria-pressed="false"' : 'disabled') + '>' +
          s.time + '<small>' + esc(t('st_' + s.status)) + '</small></button>';
      }).join('');
      newSlots.querySelectorAll('[data-time]').forEach(function(btn){
        btn.addEventListener('click', function(){ setMsg(newMsg, ''); setNewTime(btn.dataset.time); });
      });
    }).catch(function(){
      if (id !== newSlotsId) return;
      newSlots.innerHTML = '<div class="slots-state">' + t('load_error') + '<br><button type="button" class="btn" style="margin-top:12px">' + t('retry') + '</button></div>';
      newSlots.querySelector('button').addEventListener('click', loadNewSlots);
    });
  }
  newDate.addEventListener('change', function(){ setMsg(newMsg, ''); loadNewSlots(); });
  newLength.addEventListener('change', function(){ setMsg(newMsg, ''); loadNewSlots(); });
  [newFirst, newLast, newPhone, newEmail].forEach(function(el){
    el.addEventListener('input', function(){ el.removeAttribute('aria-invalid'); setMsg(newMsg, ''); });
  });

  // The dialog scrolls, so make sure an error below the fold is actually seen.
  function newError(html){
    setMsg(newMsg, html);
    newMsg.scrollIntoView({ block: 'nearest' });
  }

  newForm.addEventListener('submit', function(e){
    e.preventDefault();
    if (newBtn.disabled) return;
    [newFirst, newLast, newPhone, newEmail].forEach(function(el){ el.removeAttribute('aria-invalid'); });
    var chosen = chosenServices();
    var first = newFirst.value.trim(), last = newLast.value.trim(), phone = newPhone.value.trim(), email = newEmail.value.trim();
    var digits = phone.replace(/\D/g, '').length;
    var err = null, bad = [];
    if (!chosen.length) err = 'err_new_services';
    else if (!newTime) err = 'err_new_time';
    else if (!first || !last){ err = 'err_new_name'; bad = [first ? null : newFirst, last ? null : newLast]; }
    else if (!/^\+?[\d\s()-]+$/.test(phone) || digits < 9 || digits > 15){ err = 'err_new_phone'; bad = [newPhone]; }
    else if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){ err = 'err_new_email'; bad = [newEmail]; }
    if (err){
      bad.forEach(function(el){ if (el) el.setAttribute('aria-invalid', 'true'); });
      if (bad[0] || bad[1]) (bad[0] || bad[1]).focus();
      return newError(esc(t(err)));
    }

    var date = newDate.value, time = newTime;
    busy(newBtn, true, 'planning');
    api('POST', '/barber/bookings', {
      firstName: first, lastName: last, phone: phone, email: email, notes: newNotes.value.trim(),
      serviceSlugs: chosen.map(function(s){ return s.slug; }), date: date, time: time, length: +newLength.value
    }).then(function(r){
      busy(newBtn, false);
      if (r.ok){
        dlgNew.close();
        toast(t('planned_toast', { when: fmtWhen(date, time) }));
        if (view === 'upcoming') loadAppointments();
        return;
      }
      // Someone else (an online customer, another device) took the time in the meantime.
      if (r.status === 409){ newError(esc(t('err_slot_taken'))); loadNewSlots(); return; }
      newError(esc(errorText(r)));
      newBtn.disabled = !newTime;
    }).catch(function(){ busy(newBtn, false); newBtn.disabled = !newTime; newError(esc(t('err_network'))); });
  });

  /* ---------- Edit ---------- */
  var dlgEdit = document.getElementById('dlg-edit');
  var editForm = document.getElementById('edit-form');
  var editLength = document.getElementById('edit-length');
  var editEnds = document.getElementById('edit-ends');
  var editBtn = document.getElementById('edit-confirm');
  var editMsg = document.getElementById('edit-msg');
  var editFields = { firstName: 'edit-first', lastName: 'edit-last', phone: 'edit-phone', email: 'edit-email', notes: 'edit-notes' };
  var editing = null;

  function editInput(key){ return document.getElementById(editFields[key]); }
  function openEdit(id){
    editing = findBooking(id);
    if (!editing) return;
    document.getElementById('edit-who').textContent = who(editing);
    fillLengths(editLength, lengthOf(editing));
    Object.keys(editFields).forEach(function(k){ var el = editInput(k); el.value = editing[k] || ''; el.removeAttribute('aria-invalid'); });
    updateEnds();
    setMsg(editMsg, '');
    busy(editBtn, false);
    dlgEdit.showModal();
  }
  function updateEnds(){
    editEnds.textContent = t('ends_at', { start: editing.time, end: addTime(editing.time, +editLength.value) });
  }
  function editError(html){
    setMsg(editMsg, html);
    editMsg.scrollIntoView({ block: 'nearest' });
  }
  editLength.addEventListener('change', function(){ setMsg(editMsg, ''); updateEnds(); });
  Object.keys(editFields).forEach(function(k){
    editInput(k).addEventListener('input', function(){ editInput(k).removeAttribute('aria-invalid'); setMsg(editMsg, ''); });
  });

  editForm.addEventListener('submit', function(e){
    e.preventDefault();
    if (!editing || editBtn.disabled) return;
    var v = {};
    Object.keys(editFields).forEach(function(k){ v[k] = editInput(k).value.trim(); });
    var digits = v.phone.replace(/\D/g, '').length;
    var err = null, bad = null;
    if (!v.firstName || !v.lastName){ err = 'err_new_name'; bad = editInput(v.firstName ? 'lastName' : 'firstName'); }
    else if (!/^\+?[\d\s()-]+$/.test(v.phone) || digits < 9 || digits > 15){ err = 'err_new_phone'; bad = editInput('phone'); }
    else if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)){ err = 'err_new_email'; bad = editInput('email'); }
    if (err){ bad.setAttribute('aria-invalid', 'true'); bad.focus(); return editError(esc(t(err))); }

    v.length = +editLength.value;
    busy(editBtn, true, 'saving');
    api('PATCH', '/barber/bookings/' + editing._id, v).then(function(r){
      busy(editBtn, false);
      if (r.ok){ dlgEdit.close(); toast(t('edited_toast')); loadAppointments(); return; }
      if (r.status === 409 && /run into/.test(r.body.error || '')) return editError(esc(t('err_edit_overlap')));
      var msg = r.body.error || '';
      var key = itemGone(r) ? 'err_not_found' : r.status === 409 && /cancelled/.test(msg) ? 'err_already_cancelled' : r.status === 400 && /already over/.test(msg) ? 'err_over_edit' : null;
      editError(esc(key ? t(key) : errorText(r)));
      if (key) loadAppointments();
    }).catch(function(){ busy(editBtn, false); editError(esc(t('err_network'))); });
  });

  /* ---------- Availability: blocks ---------- */
  var blockForm = document.getElementById('block-form');
  var allDay = document.getElementById('b-allday');
  var fromDate = document.getElementById('b-from-date');
  var toDate = document.getElementById('b-to-date');
  var fromTime = document.getElementById('b-from-time');
  var toTime = document.getElementById('b-to-time');
  var reason = document.getElementById('b-reason');
  var blockMsg = document.getElementById('block-msg');
  var blockSubmit = document.getElementById('block-submit');
  var blockList = document.getElementById('block-list');
  var blocks = null; // null until a load succeeds
  var blocksId = 0;

  fromDate.min = toDate.min = todayIso();
  fromDate.value = toDate.value = todayIso();
  function syncAllDay(){
    document.querySelectorAll('.time-field').forEach(function(el){ el.hidden = allDay.checked; });
  }
  allDay.addEventListener('change', syncAllDay);
  syncAllDay();
  // Keep "until" from ever sitting before "from" while the barber picks dates.
  fromDate.addEventListener('change', function(){
    if (fromDate.value) toDate.min = fromDate.value;
    if (fromDate.value && (!toDate.value || toDate.value < fromDate.value)) toDate.value = fromDate.value;
  });
  [fromDate, toDate, fromTime, toTime].forEach(function(el){
    el.addEventListener('input', function(){ el.removeAttribute('aria-invalid'); setMsg(blockMsg, ''); });
  });

  blockForm.addEventListener('submit', function(e){
    e.preventDefault();
    if (blockSubmit.disabled) return;
    setMsg(blockMsg, '');
    [fromDate, toDate, fromTime, toTime].forEach(function(el){ el.removeAttribute('aria-invalid'); });

    if (!fromDate.value || !toDate.value){
      [fromDate, toDate].forEach(function(el){ if (!el.value) el.setAttribute('aria-invalid', 'true'); });
      return setMsg(blockMsg, esc(t('err_dates')));
    }
    if (!allDay.checked && (!fromTime.value || !toTime.value)){
      [fromTime, toTime].forEach(function(el){ if (!el.value) el.setAttribute('aria-invalid', 'true'); });
      return setMsg(blockMsg, esc(t('err_times')));
    }
    var start = fromDate.value + 'T' + (allDay.checked ? '00:00' : fromTime.value);
    var end = toDate.value + 'T' + (allDay.checked ? '24:00' : toTime.value);
    if (end <= start){ toDate.setAttribute('aria-invalid', 'true'); return setMsg(blockMsg, esc(t('err_order'))); }
    if (end <= nowStamp()) return setMsg(blockMsg, esc(t('err_over')));

    busy(blockSubmit, true, 'blocking');
    api('POST', '/barber/blocks', { start: start, end: end, reason: reason.value.trim() }).then(function(r){
      busy(blockSubmit, false);
      if (r.ok){ reason.value = ''; toast(t('blocked_toast')); loadBlocks(); return; }
      if (r.status === 409 && r.body.details){
        var items = r.body.details.map(function(b){ return '<li>' + esc(fmtWhen(b.date, b.time) + ' · ' + b.firstName + ' ' + b.lastName) + '</li>'; }).join('');
        return setMsg(blockMsg, esc(t('err_conflicts')) + '<ul>' + items + '</ul>');
      }
      setMsg(blockMsg, esc(errorText(r)));
    }).catch(function(){ busy(blockSubmit, false); setMsg(blockMsg, esc(t('err_network'))); });
  });

  function fmtBlock(b){
    var sd = b.start.slice(0, 10), st = b.start.slice(11), ed = b.end.slice(0, 10), et = b.end.slice(11);
    if (st === '00:00' && et === '24:00'){
      return (sd === ed ? fmtDay(sd, 'short') : fmtDay(sd, 'short') + ' – ' + fmtDay(ed, 'short')) + ' (' + t('allday') + ')';
    }
    return sd === ed ? fmtDay(sd, 'short') + ' ' + st + ' – ' + et : fmtWhen(sd, st) + ' – ' + fmtWhen(ed, et);
  }

  function loadBlocks(){
    var id = ++blocksId;
    blocks = null;
    blockList.innerHTML = '<div class="state">' + t('loading') + '</div>';
    api('GET', '/barber/blocks').then(function(r){
      if (id !== blocksId) return;
      if (!r.ok) throw r;
      blocks = r.body;
      renderBlocks();
    }).catch(function(){
      if (id !== blocksId) return;
      blockList.innerHTML = '<div class="state">' + t('load_error') + '<br><button type="button" class="btn" id="block-retry">' + t('retry') + '</button></div>';
      document.getElementById('block-retry').addEventListener('click', loadBlocks);
    });
  }
  function renderBlocks(){
    if (!blocks.length){ blockList.innerHTML = '<div class="state">' + t('blocks_empty') + '</div>'; return; }
    blockList.innerHTML = blocks.map(function(b){
      return '<div class="block-row"><div><p class="block-when">' + esc(fmtBlock(b)) + '</p>' +
        (b.reason ? '<p class="block-reason">' + esc(b.reason) + '</p>' : '') + '</div>' +
        '<button type="button" class="btn" data-unblock="' + esc(b._id) + '">' + t('remove') + '</button></div>';
    }).join('');
    blockList.querySelectorAll('[data-unblock]').forEach(function(btn){
      btn.addEventListener('click', function(){ openUnblock(btn.dataset.unblock); });
    });
  }

  var dlgUnblock = document.getElementById('dlg-unblock');
  var unblockBtn = document.getElementById('unblock-confirm');
  var unblockMsg = document.getElementById('unblock-msg');
  var unblocking = null;
  function openUnblock(id){
    unblocking = (blocks || []).filter(function(b){ return b._id === id; })[0];
    if (!unblocking) return;
    document.getElementById('unblock-when').textContent = fmtBlock(unblocking);
    setMsg(unblockMsg, '');
    busy(unblockBtn, false);
    dlgUnblock.showModal();
  }
  unblockBtn.addEventListener('click', function(){
    if (!unblocking || unblockBtn.disabled) return;
    unblockBtn.disabled = true;
    api('DELETE', '/barber/blocks/' + unblocking._id).then(function(r){
      unblockBtn.disabled = false;
      if (r.ok || itemGone(r)){
        dlgUnblock.close();
        toast(t(r.ok ? 'unblocked_toast' : 'err_block_gone'));
        loadBlocks();
        return;
      }
      setMsg(unblockMsg, esc(errorText(r)));
    }).catch(function(){ unblockBtn.disabled = false; setMsg(unblockMsg, esc(t('err_network'))); });
  });

  /* ---------- Language ---------- */
  function applyLanguage(){
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(function(el){
      el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(function(el){ el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    updateSearchLabel();
    document.querySelectorAll('[data-lang]').forEach(function(b){
      b.setAttribute('aria-pressed', b.dataset.lang === lang ? 'true' : 'false');
    });
  }
  document.querySelectorAll('[data-lang]').forEach(function(b){
    b.addEventListener('click', function(){
      lang = b.dataset.lang;
      try { localStorage.setItem('ff-lang', lang); } catch(e){}
      applyLanguage();
      if (bookings) renderAppointments();
      if (blocks) renderBlocks();
    });
  });

  document.getElementById('logout').addEventListener('click', toLogin);

  var name = (session.email || '').split('@')[0];
  document.getElementById('barber-name').textContent = name.charAt(0).toUpperCase() + name.slice(1);
  applyLanguage();

  // The stored session is only a hint; the server has the final say on whether it's still valid.
  api('GET', '/auth/me').then(function(){
    document.body.classList.remove('checking');
    var saved = null;
    try { saved = localStorage.getItem(TAB_KEY); } catch(e){}
    selectTab(document.getElementById(saved) || tabs[0]);
  }).catch(function(){
    // Server unreachable: show the shell with its error states rather than a blank page.
    document.body.classList.remove('checking');
    selectTab(tabs[0]);
  });
})();
