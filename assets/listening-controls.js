'use strict';
(() => {
  // Open the audio mixer only on an intentional seek-control interaction.
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  let context;
  const format = s => {
    const n = Math.floor(Math.max(0, Number.isFinite(s) ? s : 0));
    return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
  };
  function add(audio, index) {
    const box = document.createElement('details');
    box.className = 'listening-controls';
    box.hidden = true;
    const uid = 'listening-controls-' + index;
    box.innerHTML = '<summary>再生位置・速度</summary><div class="lc-body">' +
      '<label for="' + uid + '-seek">再生位置</label>' +
      '<input id="' + uid + '-seek" type="range" min="0" max="0" step="0.1" value="0" disabled>' +
      '<output class="lc-time" for="' + uid + '-seek">0:00 / 0:00</output>' +
      '<div class="lc-row"><button type="button" class="lc-back" disabled>5秒戻す</button>' +
      '<label>再生速度<select class="lc-rate" aria-label="再生速度">' +
      '<option value="0.75">0.75倍</option><option value="0.85">0.85倍</option><option value="1" selected>1.0倍（標準）</option>' +
      '<option value="1.15">1.15倍</option><option value="1.25">1.25倍</option></select></label></div>' +
      '<button type="button" class="lc-review" hidden>この位置から聞き直す</button>' +
      '<p class="lc-buffer" role="status" hidden>指定した位置から再生できるよう、読み込んでいます。</p>' +
      '<p class="lc-error" role="status" hidden></p></div>';
    audio.after(box);
    const slider = box.querySelector('input'), back = box.querySelector('.lc-back'),
      rate = box.querySelector('.lc-rate'), clock = box.querySelector('output'), replay = box.querySelector('.lc-review'),
      error = box.querySelector('.lc-error'), buffer = box.querySelector('.lc-buffer');
    const reviewId = audio.dataset.listeningReview;
    const review = reviewId ? document.getElementById(reviewId) : null;
    const loaded = () => Number.isFinite(audio.duration) && audio.duration > 0;
    const hasSource = () => !!(audio.getAttribute('src') || audio.querySelector('source[src]'));
    let isReviewPlay = false;
    let nativePlay;
    // The browser's built-in seekbar jumps before JavaScript can fade. Where
    // this was the only player (PDF companion), keep native controls as a
    // no-JS fallback and funnel normal use through the same smooth seek path.
    if (audio.dataset.listeningControls === 'native' && audio.controls) {
      nativePlay = document.createElement('button');
      nativePlay.type = 'button';
      nativePlay.className = 'listening-native-play';
      audio.before(nativePlay);
      nativePlay.addEventListener('click', async () => {
        error.hidden = true;
        if (!audio.paused) { smoothPause(); return; }
        try {
          if (audio.error) audio.load();
          await audio.play();
        } catch { box.open = true; error.textContent = '再生できませんでした。もう一度お試しください。'; error.hidden = false; }
      });
      audio.controls = false;
    }
    function update() {
      box.hidden = !hasSource();
      buffer.hidden = !pending?.buffering;
      if (nativePlay) {
        nativePlay.hidden = !hasSource();
        nativePlay.textContent = audio.paused ? '再生する' : '一時停止';
      }
      const seekable = loaded() && !audio.error;
      slider.disabled = back.disabled = !seekable;
      slider.max = seekable ? String(Math.max(0, audio.duration - 0.15)) : '0';
      slider.value = String(seekable ? ((pending?.position) ?? audio.currentTime) : 0);
      slider.setAttribute('aria-valuetext', format((pending?.position) ?? audio.currentTime));
      clock.value = format((pending?.position) ?? audio.currentTime) + ' / ' + format(audio.duration);
      back.disabled = !seekable || audio.currentTime <= 0;
      replay.hidden = !(review && !review.hidden);
      replay.disabled = !seekable;
      replay.textContent = isReviewPlay && !audio.paused ? '聞き直しを一時停止' : 'この位置から聞き直す';
    }
    // A single transaction owns both position and speed changes. In particular, a
    // seeked event from an older touch/input must never unmute a newer seek.
    let mixer, resumeJob, pending = null, serial = 0, delay, fallbackFade;
    let pauseDone = null, quietUntil = 0, releaseTimer;
    let nativeBase = null, nativeCanFade, resetOnResume = false;
    const running = () => !audio.paused && !audio.ended;
    const sourceKey = () => audio.currentSrc || audio.getAttribute('src') || audio.querySelector('source')?.src;
    function fromSameOrigin() {
      try {
        return /^https?:$/.test(location.protocol) &&
          new URL(sourceKey(), location.href).origin === location.origin;
      } catch { return false; }
    }
    function connectMixer() {
      if (mixer || nativeBase !== null || !context || context.state !== 'running' || !fromSameOrigin()) return;
      try {
        const gain = context.createGain();
        gain.connect(context.destination);
        context.createMediaElementSource(audio).connect(gain);
        mixer = gain.gain;
        context.addEventListener('statechange', () => {
          if (resetOnResume && context.state === 'running' && !pending && !pauseDone) {
            resetOnResume = false;
            restoreOutput();
          }
        });
      } catch { /* Use the native player if routing isn't available. */ }
    }
    function prepareMixer() {
      if (mixer && context.state === 'running') return undefined;
      if (!AudioContextClass || !fromSameOrigin()) return undefined;
      try {
        context ||= new AudioContextClass();
        if (context.state === 'running') {
          connectMixer();
          return undefined;
        }
        resumeJob ||= Promise.resolve(context.resume()).then(connectMixer, () => {}).finally(() => { resumeJob = null; });
        return resumeJob;
      } catch { return undefined; }
    }
    function ramp(to, ms) {
      if (mixer && context.state === 'running') {
        const now = context.currentTime;
        if (mixer.cancelAndHoldAtTime) mixer.cancelAndHoldAtTime(now);
        else {
          const current = mixer.value;
          mixer.cancelScheduledValues(now);
          mixer.setValueAtTime(current, now);
        }
        mixer.linearRampToValueAtTime(to, now + ms / 1000);
        return true;
      }
      // On some platforms the setter is ignored. Don't mute/unmute abruptly to
      // emulate a fade; that can itself make a click.
      if (mixer || nativeCanFade === false || !running()) return false;
      const original = audio.volume;
      if (nativeBase === null) {
        if (!original || audio.muted) return false;
        nativeBase = original;
      }
      const from = audio.volume, target = nativeBase * to;
      if (Math.abs(from - target) < .0001) {
        if (to === 1) nativeBase = null;
        return true;
      }
      clearInterval(fallbackFade);
      const start = performance.now();
      const step = () => {
        const f = Math.min(1, (performance.now() - start) / ms);
        const next = from + (target - from) * f;
        try {
          audio.volume = Math.min(1, Math.max(0, next));
          if (Math.abs(audio.volume - next) > .005) throw Error('unsupported volume');
        } catch {
          nativeCanFade = false;
          clearInterval(fallbackFade);
          restoreNative();
          return;
        }
        if (f >= 1) {
          clearInterval(fallbackFade);
          if (to === 1) nativeBase = null;
        }
      };
      fallbackFade = setInterval(step, 6);
      return true;
    }
    function restoreNative() {
      if (nativeBase !== null) {
        try { audio.volume = nativeBase; } catch {}
        nativeBase = null;
      }
    }
    function restoreOutput() {
      clearTimeout(releaseTimer);
      const quiet = quietUntil - performance.now();
      if (quiet > 0) {
        releaseTimer = setTimeout(restoreOutput, quiet + 1);
        return;
      }
      if (pending || pauseDone) return; // The newer transition owns the gain.
      if (nativeBase !== null) restoreNative();
      if (mixer) {
        if (context.state === 'running') ramp(1, 35);
        else resetOnResume = true;
      }
    }
    function cancelPending() {
      const finish = pauseDone;
      pauseDone = null;
      ++serial;
      clearTimeout(delay);
      clearInterval(fallbackFade);
      pending = null;
      restoreOutput();
      // A pause or source replacement must never leave controls showing a
      // requested rate that was not actually applied.
      rate.value = String(audio.playbackRate);
      update();
      finish?.();
    }
    function applyRate(value) {
      if ('preservesPitch' in audio) audio.preservesPitch = true;
      if ('webkitPreservesPitch' in audio) audio.webkitPreservesPitch = true;
      try { audio.playbackRate = value; } catch {}
    }
    function request(position, speed, debounce = 0) {
      if (pauseDone) return; // A user stop/pause takes priority over any trailing drag.
      if (position !== null && (!loaded() || !Number.isFinite(position))) return;
      const target = position === null ? null : Math.min(Math.max(0, position), Math.max(0, audio.duration - 0.15));
      if (target !== null && Math.abs(audio.currentTime - target) < 0.03 && !pending && speed === null) return;
      // Carry over the latest position/speed if the other control is changed
      // while a fade or drag is already in flight.
      const next = { src: sourceKey(), position: target ?? pending?.position ?? null, speed: speed ?? pending?.speed ?? null };
      const current = ++serial;
      clearTimeout(delay);
      pending = next;
      const valid = () => current === serial && next.src === sourceKey();
      const initial = running();
      // Enter resume() during the gesture, rather than after a timeout. A
      // bounded fallback ensures operation on devices that decline Web Audio.
      const prep = initial ? prepareMixer() : undefined;
      const complete = (smoothed, usedNative) => {
        if (!valid()) return;
        pending = null;
        if (smoothed) {
          if (usedNative) {
            if (!ramp(1, 45)) restoreNative();
          } else ramp(1, 45);
        }
        rate.value = String(audio.playbackRate);
        update();
      };
      const change = (smoothed, usedNative) => {
        if (!valid()) return;
        if (next.speed !== null) applyRate(next.speed);
        if (next.position !== null) {
          try { audio.currentTime = next.position; }
          catch { complete(smoothed, usedNative); return; }
        }
        if (!smoothed || !running()) { complete(smoothed, usedNative); return; }
        const changedAt = performance.now();
        const baseline = next.position ?? audio.currentTime;
        const settle = () => {
          if (!valid()) return;
          const elapsed = performance.now() - changedAt;
          // "seeked" can precede delivery of usable audio, so wait for
          // continuous post-change media time rather than that event alone.
          const active = !audio.seeking && audio.readyState >= 3 &&
            audio.currentTime >= baseline + .022;
          if (elapsed >= 34 && active) {
            complete(true, usedNative);
            return;
          }
          // A fixed timeout must not unmute a still-stalled decoder. Keep this
          // transition interruptible: stop, error, a new seek, or a source
          // switch cancels it and restores the previous user volume.
          if (elapsed >= 950 && !next.buffering) {
            next.buffering = true;
            update();
          }
          delay = setTimeout(settle, next.buffering ? 75 : 12);
        };
        delay = setTimeout(settle, 30);
      };
      const start = () => {
        if (!valid()) return;
        if (!running()) { change(false, false); return; }
        const usingNative = !(mixer && context.state === 'running');
        const smoothed = ramp(0, 25);
        if (smoothed) delay = setTimeout(() => change(true, usingNative), usingNative ? 38 : 32);
        else change(false, false);
      };
      if (!initial) change(false, false);
      else {
        delay = setTimeout(() => {
          if (prep) Promise.race([prep, new Promise(resolve => setTimeout(resolve, 190))]).then(start);
          else start();
        }, debounce);
      }
      update();
    }
    function smoothPause(done = () => {}) {
      if (pauseDone) return;
      if (!running()) { audio.pause(); done(); return; }
      const current = ++serial;
      clearTimeout(delay);
      pending = null;
      pauseDone = done;
      const prep = prepareMixer();
      const finish = () => {
        if (current !== serial) return;
        pauseDone = null;
        // HTML pause state can change one render quantum before the mixer
        // has drained already queued media; don't unmute that outgoing tail.
        quietUntil = performance.now() + 72;
        audio.pause();
        cancelPending();
        done();
      };
      const start = () => {
        if (current !== serial) return;
        const useMixer = mixer && context.state === 'running';
        if (ramp(0, 28)) delay = setTimeout(finish, useMixer ? 34 : 42);
        else finish();
      };
      if (prep) Promise.race([prep, new Promise(resolve => setTimeout(resolve, 140))]).then(start);
      else start();
    }
    // Pages with their own stop button can clean up only after the quiet pause.
    audio.alphaPauseSmooth = smoothPause;
    box.querySelector('summary').addEventListener('click', prepareMixer);
    slider.addEventListener('pointerdown', prepareMixer);
    slider.addEventListener('keydown', prepareMixer);
    slider.addEventListener('input', () => request(Number(slider.value), null, 55));
    slider.addEventListener('change', () => request(Number(slider.value), null));
    back.addEventListener('click', () => request((pending?.position ?? audio.currentTime) - 5, null));
    audio.addEventListener('pause', cancelPending);
    audio.addEventListener('emptied', cancelPending);
    audio.addEventListener('error', cancelPending);
    rate.addEventListener('change', () => request(null, Number(rate.value)));
    box.addEventListener('toggle', () => {
      if (box.open && hasSource() && !loaded() && audio.paused && !audio.error) audio.preload = 'metadata';
    });
    audio.addEventListener('emptied', () => {
      if (audio.dataset.listeningControls === 'dictation') {
        rate.value = '1';
        audio.playbackRate = 1;
      }
      update();
    });
    if (review) {
      const watch = new MutationObserver(update);
      watch.observe(review,{attributes:true,attributeFilter:['hidden']});
    }
    replay.addEventListener('click', async () => {
      if (replay.hidden || !loaded()) return;
      error.hidden = true;
      if (isReviewPlay && !audio.paused) { smoothPause(); return; }
      if (audio.currentTime >= audio.duration - 0.15) audio.currentTime = 0;
      try { await audio.play(); isReviewPlay = true; update(); }
      catch { error.textContent = '聞き直しを開始できませんでした。もう一度お試しください。';error.hidden=false; }
    });
    for (const e of ['loadedmetadata','durationchange','timeupdate','seeked','play','pause','ended','error']) audio.addEventListener(e,update);
    new MutationObserver(update).observe(audio,{attributes:true,attributeFilter:['src']});
    update();
  }
  document.querySelectorAll('audio[data-listening-controls]').forEach(add);
})();
