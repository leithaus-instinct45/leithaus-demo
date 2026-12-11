/* Leithaus — "اسمع الخبر"
   Two ways to hear one story:
   1) device voice (Web Speech API, ar-EG)  2) a recorded WAV file. */

(function () {
  'use strict';

  var cards = Array.prototype.slice.call(document.querySelectorAll('.card'));
  var synth = window.speechSynthesis || null;
  var arabicVoice = null;
  var active = null;          // { card: Element, mode: 'speech' | 'audio' }
  var watchdog = null;
  var speechStarted = false;
  var toastEl = document.querySelector('.toast');
  var toastTimer = null;

  /* ---------- small helpers ---------- */

  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 4000);
  }

  function fmt(t) {
    if (!isFinite(t) || t < 0) t = 0;
    var m = Math.floor(t / 60);
    var s = Math.floor(t % 60);
    return m + ':' + (s < 10 ? '0' + s : s);
  }

  /* ---------- voices ---------- */

  function loadVoices() {
    if (!synth || typeof synth.getVoices !== 'function') return;
    var list = synth.getVoices() || [];
    var arabic = list.filter(function (v) { return /^ar([-_]|$)/i.test(v.lang || ''); });
    if (!arabic.length) { arabicVoice = null; return; }
    arabicVoice =
      arabic.filter(function (v) { return /^ar[-_]EG$/i.test(v.lang); })[0] ||
      arabic.filter(function (v) { return /maged|egypt|egy/i.test(v.name || ''); })[0] ||
      arabic[0];
  }

  if (synth) {
    loadVoices();
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', loadVoices);
    } else {
      synth.onvoiceschanged = loadVoices;
    }
  }

  /* ---------- card state ---------- */

  function clearCard(card) {
    card.classList.remove('is-speaking', 'is-audio');

    var speakBtn = card.querySelector('[data-speak]');
    var playBtn = card.querySelector('[data-play]');
    var buttons = [speakBtn, playBtn];

    buttons.forEach(function (b) {
      if (!b) return;
      b.classList.remove('is-stop');
      b.setAttribute('aria-pressed', 'false');
    });

    if (speakBtn) {
      var l1 = speakBtn.querySelector('.label');
      if (l1) l1.textContent = 'اسمع';
    }
    if (playBtn) {
      var l2 = playBtn.querySelector('.label');
      if (l2) l2.textContent = 'صوت مسجّل';
    }

    var fill = card.querySelector('.track i');
    if (fill) fill.style.width = '0%';
    var now = card.querySelector('.time-now');
    if (now) now.textContent = '0:00';
  }

  function markPlaying(card, mode) {
    cards.forEach(function (c) { if (c !== card) clearCard(c); });
    clearCard(card);

    card.classList.add(mode === 'speech' ? 'is-speaking' : 'is-audio');

    var btn = card.querySelector(mode === 'speech' ? '[data-speak]' : '[data-play]');
    if (btn) {
      btn.classList.add('is-stop');
      btn.setAttribute('aria-pressed', 'true');
      var label = btn.querySelector('.label');
      if (label) label.textContent = 'وقف';
    }

    active = { card: card, mode: mode };
  }

  function stopEverything() {
    active = null;
    if (synth) { try { synth.cancel(); } catch (e) {} }
    clearInterval(watchdog);
    watchdog = null;

    cards.forEach(function (card) {
      var a = card.querySelector('audio');
      if (a && !a.paused) { try { a.pause(); } catch (e) {} }
      clearCard(card);
    });
  }

  /* ---------- device voice ---------- */

  function speak(card) {
    if (active && active.card === card && active.mode === 'speech') { stopEverything(); return; }

    stopEverything();

    if (!synth || typeof window.SpeechSynthesisUtterance === 'undefined') {
      toast('المتصفح ده مش بيدعم القراءة الصوتية. جرّب «صوت مسجّل».');
      return;
    }

    loadVoices();

    var text = card.getAttribute('data-text') || '';
    var u = new window.SpeechSynthesisUtterance(text);
    u.lang = 'ar-EG';
    if (arabicVoice) {
      u.voice = arabicVoice;
      u.lang = arabicVoice.lang || 'ar-EG';
    }
    u.rate = 0.95;
    u.pitch = 1;
    u.volume = 1;

    speechStarted = false;
    u.onstart = function () { speechStarted = true; };
    u.onend = function () {
      if (active && active.card === card && active.mode === 'speech') stopEverything();
    };
    u.onerror = function (ev) {
      if (active && active.card === card && active.mode === 'speech') stopEverything();
      if (ev && (ev.error === 'not-allowed' || ev.error === 'audio-busy')) {
        toast('مش قادر أشغّل الصوت دلوقتي. جرّب تاني.');
      }
    };

    markPlaying(card, 'speech');

    try {
      synth.speak(u);
    } catch (err) {
      stopEverything();
      toast('مش قادر أشغّل الصوت. جرّب «صوت مسجّل».');
      return;
    }

    var t0 = Date.now();
    watchdog = setInterval(function () {
      if (!active || active.card !== card || active.mode !== 'speech') {
        clearInterval(watchdog);
        watchdog = null;
        return;
      }
      if (Date.now() - t0 < 2500) return;
      if (!synth.speaking && !synth.pending) {
        stopEverything();
        if (!speechStarted) toast('الجهاز مش لاقي صوت عربي متاح. جرّب «صوت مسجّل».');
      }
    }, 500);
  }

  /* ---------- recorded file ---------- */

  function playRecorded(card) {
    var a = card.querySelector('audio');
    if (!a) return;

    if (active && active.card === card && active.mode === 'audio') { stopEverything(); return; }

    stopEverything();
    markPlaying(card, 'audio');

    var p = a.play();
    if (p && typeof p.catch === 'function') {
      p.catch(function () {
        if (active && active.card === card && active.mode === 'audio') stopEverything();
        toast('الملف مش اتشغّل. جرّب تاني.');
      });
    }
  }

  /* ---------- wiring ---------- */

  cards.forEach(function (card) {
    var a = card.querySelector('audio');
    if (!a) return;

    var fill = card.querySelector('.track i');
    var nowEl = card.querySelector('.time-now');
    var totalEl = card.querySelector('.time-total');

    a.addEventListener('timeupdate', function () {
      if (!active || active.card !== card || active.mode !== 'audio') return;
      var d = (a.duration && isFinite(a.duration)) ? a.duration : 0;
      if (totalEl && d) totalEl.textContent = fmt(d);
      if (fill && d) fill.style.width = Math.min(100, (a.currentTime / d) * 100) + '%';
      if (nowEl) nowEl.textContent = fmt(a.currentTime);
    });

    a.addEventListener('ended', function () {
      if (active && active.card === card && active.mode === 'audio') stopEverything();
    });

    a.addEventListener('pause', function () {
      if (active && active.card === card && active.mode === 'audio' && !a.ended) stopEverything();
    });

    a.addEventListener('error', function () {
      if (active && active.card === card && active.mode === 'audio') stopEverything();
      toast('الملف الصوتي مش متاح.');
    });
  });

  document.addEventListener('click', function (ev) {
    var target = ev.target;
    if (!target || !target.closest) return;

    var speakBtn = target.closest('[data-speak]');
    if (speakBtn) {
      var c1 = speakBtn.closest('.card');
      if (c1) { ev.preventDefault(); speak(c1); }
      return;
    }

    var playBtn = target.closest('[data-play]');
    if (playBtn) {
      var c2 = playBtn.closest('.card');
      if (c2) { ev.preventDefault(); playRecorded(c2); }
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && active) stopEverything();
  });

  window.addEventListener('pagehide', function () {
    if (active) stopEverything();
  });
})();
