(function(){
  // Never run inside another website's frame (clickjacking).
  if (window.top !== window.self){ document.documentElement.textContent = ''; return; }
  var I18N = {
    nl: {
      back:'Terug naar site', title:'Welkom terug',
      lede:'Log in op het barber portal om je agenda, afspraken en beschikbaarheid te beheren.',
      email:'E-mailadres', password:'Wachtwoord', show:'Toon', hide:'Verberg',
      remember:'7 dagen ingelogd blijven', forgot:'Wachtwoord vergeten?', submit:'Inloggen',
      help:'Alleen voor medewerkers van Fresh Fadez. Vink "ingelogd blijven" alleen aan op je eigen telefoon.',
      err_email:'Vul een geldig e-mailadres in.', err_password:'Vul je wachtwoord in.',
      forgot_note:'Neem contact op met je websitebeheerder om je wachtwoord te resetten.',
      submitting:'Bezig met inloggen…',
      bad_login:'E-mailadres of wachtwoord klopt niet.',
      too_many:'Te veel pogingen. Probeer het over 15 minuten opnieuw.',
      network:'Kan de server niet bereiken. Controleer je verbinding en probeer opnieuw.',
      server:'Er ging iets mis. Probeer het later opnieuw.',
      no_storage:'Je browser blokkeert opslag, dus je blijft niet ingelogd. Zet de privémodus uit of gebruik een andere browser.',
      waking:'De server wordt opgestart. Dit kan even duren…'
    },
    en: {
      back:'Back to site', title:'Welcome back',
      lede:'Sign in to the barber portal to manage your schedule, appointments and availability.',
      email:'Email address', password:'Password', show:'Show', hide:'Hide',
      remember:'Keep me signed in for 7 days', forgot:'Forgot password?', submit:'Sign in',
      help:'For Fresh Fadez staff only. Only stay signed in on your own phone.',
      err_email:'Enter a valid email address.', err_password:'Enter your password.',
      forgot_note:'Contact your website admin to reset your password.',
      submitting:'Signing in…',
      bad_login:'Email or password is incorrect.',
      too_many:'Too many attempts. Try again in 15 minutes.',
      network:'Can’t reach the server. Check your connection and try again.',
      server:'Something went wrong. Please try again later.',
      no_storage:'Your browser blocks storage, so you can’t stay signed in. Turn off private mode or use another browser.',
      waking:'The server is starting up. This can take a moment…'
    }
  };

  var API_BASE = (location.hostname === 'localhost' || location.hostname === '127.0.0.1')
    ? 'http://localhost:3000/api'
    : 'https://freshfadez-api.onrender.com/api';
  var SESSION_KEY = 'ff-barber-session';
  var PORTAL_URL = './barber-portal.html';

  // "Keep me signed in" keeps the session in localStorage; otherwise it dies with the browser session.
  function readSession(){
    var raw = null;
    try { raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY); } catch(e){}
    try {
      var s = JSON.parse(raw);
      return s && s.token && new Date(s.expiresAt) > new Date() ? s : null;
    } catch(e){ return null; }
  }
  function saveSession(session, remember){
    try {
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(session));
    } catch(e){}
  }

  if (readSession()) { location.replace(PORTAL_URL); return; }

  var lang = 'nl';
  try { lang = localStorage.getItem('ff-lang') || 'nl'; } catch(e){}
  if (!I18N[lang]) lang = 'nl';
  function t(k){ return I18N[lang][k]; }

  var form = document.getElementById('login-form');
  var email = document.getElementById('email');
  var password = document.getElementById('password');
  var pwToggle = document.getElementById('pw-toggle');
  var notice = document.getElementById('notice');
  var submitBtn = document.getElementById('submit');
  var remember = document.getElementById('remember');
  var noticeKey = null;

  function applyLanguage(){
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-i18n]').forEach(function(el){
      var k = el.dataset.i18n;
      if (el === pwToggle) k = password.type === 'password' ? 'show' : 'hide';
      if (el === submitBtn && submitBtn.disabled) k = 'submitting';
      el.textContent = t(k);
    });
    document.querySelectorAll('[data-lang]').forEach(function(b){
      b.setAttribute('aria-pressed', b.dataset.lang === lang ? 'true' : 'false');
    });
    if (noticeKey) notice.textContent = t(noticeKey);
    ['email','password'].forEach(function(id){
      var err = document.getElementById(id + '-err');
      if (!err.hidden) err.textContent = t('err_' + id);
    });
  }
  document.querySelectorAll('[data-lang]').forEach(function(b){
    b.addEventListener('click', function(){
      lang = b.dataset.lang;
      try { localStorage.setItem('ff-lang', lang); } catch(e){}
      applyLanguage();
    });
  });

  pwToggle.addEventListener('click', function(){
    var show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    pwToggle.setAttribute('aria-pressed', show ? 'true' : 'false');
    pwToggle.textContent = t(show ? 'hide' : 'show');
  });

  function showNotice(k){ noticeKey = k; notice.textContent = t(k); notice.hidden = false; }
  function setError(input, bad){
    var err = document.getElementById(input.id + '-err');
    input.setAttribute('aria-invalid', bad ? 'true' : 'false');
    err.hidden = !bad;
    err.textContent = bad ? t('err_' + input.id) : '';
  }
  [email, password].forEach(function(input){
    input.addEventListener('input', function(){ if (input.getAttribute('aria-invalid') === 'true') setError(input, false); });
  });

  document.getElementById('forgot').addEventListener('click', function(e){
    e.preventDefault();
    showNotice('forgot_note');
  });

  form.addEventListener('submit', function(e){
    e.preventDefault();
    var emailBad = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
    var pwBad = !password.value;
    setError(email, emailBad);
    setError(password, pwBad);
    if (emailBad) { email.focus(); return; }
    if (pwBad) { password.focus(); return; }

    notice.hidden = true; noticeKey = null;
    submitBtn.disabled = true;
    submitBtn.textContent = t('submitting');
    var slow = setTimeout(function(){ showNotice('waking'); }, 4000);
    var ctl = new AbortController(), giveUp = setTimeout(function(){ ctl.abort(); }, 75000);
    fetch(API_BASE + '/auth/login', {
      method: 'POST',
      signal: ctl.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.value.trim(), password: password.value, remember: remember.checked })
    }).finally(function(){ clearTimeout(slow); clearTimeout(giveUp); if (noticeKey === 'waking'){ notice.hidden = true; noticeKey = null; } }).then(function(res){
      if (res.ok) return res.json().then(function(session){
        saveSession(session, remember.checked);
        // Some browsers block storage (strict private mode); without it the portal would send you straight back.
        if (!readSession()){ showNotice('no_storage'); resetSubmit(); return; }
        location.replace(PORTAL_URL);
      });
      if (res.status === 401) { showNotice('bad_login'); password.value = ''; password.focus(); }
      else if (res.status === 429) showNotice('too_many');
      else showNotice('server');
      resetSubmit();
    }).catch(function(){
      showNotice('network');
      resetSubmit();
    });
  });

  function resetSubmit(){
    submitBtn.disabled = false;
    submitBtn.textContent = t('submit');
  }

  applyLanguage();
})();
