/* Tactile — ten micro-interactions in vanilla JS.
 * CSS handles everything it can (transitions, keyframes). JavaScript is only
 * used where an effect depends on live input: pointer position, hold time,
 * drag velocity or measured layout. */
(function () {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const root = document.documentElement;

  /* ---------- global motion settings ---------- */

  const motion = {
    slow: 1, // 4 when slow motion is on
    reduced: false, // true when the OS asks for less motion (and the visitor hasn't overridden it)
  };

  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  function applyReduce(on) {
    motion.reduced = on;
    root.classList.toggle('reduce', on);
  }
  applyReduce(reduceQuery.matches);
  $('#motion-note').hidden = !reduceQuery.matches;
  $('#force-motion').addEventListener('click', () => {
    applyReduce(false);
    $('#motion-note').hidden = true;
  });

  const slowBtn = $('#slowmo');
  slowBtn.addEventListener('click', () => {
    const on = slowBtn.getAttribute('aria-checked') !== 'true';
    slowBtn.setAttribute('aria-checked', on);
    motion.slow = on ? 4 : 1;
    root.style.setProperty('--slow', motion.slow);
  });

  /** Restart a CSS animation by toggling its class. */
  function replay(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth; // force a style recalc so the animation can start again
    el.classList.add(cls);
  }

  /** Wait, scaled for slow motion. */
  const wait = (ms) => new Promise((r) => setTimeout(r, ms * motion.slow));

  /** A requestAnimationFrame loop that hands you dt (ms), already scaled for slow motion. */
  function loop(step) {
    let last = performance.now();
    let running = true;
    function frame(now) {
      if (!running) return;
      const dt = Math.min(48, now - last) / motion.slow;
      last = now;
      if (step(dt) === false) running = false;
      else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return () => (running = false);
  }

  /* ============ 01 Toggle squash ============ */

  $$('.toggle').forEach((t) => {
    t.addEventListener('click', () => {
      if (t.id !== 'slowmo') t.setAttribute('aria-checked', t.getAttribute('aria-checked') !== 'true');
      replay($('.toggle-knob i', t), 'squash');
    });
  });

  /* ============ 02 Hold to confirm ============ */

  (function holdToConfirm() {
    const btn = $('#demo-hold');
    const fill = $('.hold-fill', btn);
    const label = $('.hold-label', btn);
    const HOLD_MS = 1200;
    const DRAIN_MS = 350;
    let p = 0;
    let holding = false;
    let done = false;
    let running = false;

    function render() {
      fill.style.transform = `scaleX(${p})`;
    }

    function start() {
      if (done) return;
      holding = true;
      btn.classList.add('holding');
      label.textContent = 'Keep holding…';
      if (running) return;
      running = true;
      loop((dt) => {
        if (motion.reduced && holding) p = Math.min(1, p + dt / HOLD_MS);
        else p = holding ? p + dt / HOLD_MS : p - dt / DRAIN_MS;
        p = clamp(p, 0, 1);
        render();
        if (p === 1 && !done) {
          confirm();
          running = false;
          return false;
        }
        if (!holding && p === 0) {
          running = false;
          return false;
        }
      });
    }

    function stop() {
      if (done || !holding) return;
      holding = false;
      btn.classList.remove('holding');
      label.textContent = 'Hold to delete';
    }

    async function confirm() {
      done = true;
      holding = false;
      btn.classList.remove('holding');
      btn.classList.add('done');
      label.textContent = 'Project deleted';
      if (navigator.vibrate) navigator.vibrate(12);
      await wait(1800);
      btn.classList.remove('done');
      p = 0;
      render();
      label.textContent = 'Hold to delete';
      done = false;
    }

    btn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      btn.setPointerCapture(e.pointerId);
      start();
    });
    btn.addEventListener('pointerup', stop);
    btn.addEventListener('pointercancel', stop);
    btn.addEventListener('lostpointercapture', stop);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    btn.addEventListener('keydown', (e) => {
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
        e.preventDefault();
        start();
      }
    });
    btn.addEventListener('keyup', (e) => {
      if (e.key === ' ' || e.key === 'Enter') stop();
    });
    btn.addEventListener('blur', stop);
  })();

  /* ============ 03 Magnetic button ============ */

  (function magnetic() {
    const stage = $('#magnet-stage');
    const btn = $('#demo-magnet');
    const label = $('span', btn);
    const RADIUS = 140;
    const PULL = 0.35;
    const target = { x: 0, y: 0 };
    const pos = { x: 0, y: 0 };
    let stopLoop = null;

    function animate() {
      if (stopLoop) return;
      stopLoop = loop((dt) => {
        // Frame-rate independent easing towards the target.
        const k = motion.reduced ? 1 : 1 - Math.exp(-dt / 55);
        pos.x += (target.x - pos.x) * k;
        pos.y += (target.y - pos.y) * k;
        btn.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
        label.style.transform = `translate(${pos.x * 0.4}px, ${pos.y * 0.4}px)`;
        const settled = Math.abs(target.x - pos.x) < 0.05 && Math.abs(target.y - pos.y) < 0.05;
        if (settled && target.x === 0 && target.y === 0) {
          stopLoop = null;
          return false;
        }
      });
    }

    function onMove(e) {
      // Measure from the button's resting centre (its layout box ignores transforms via offsetLeft/Top).
      const s = stage.getBoundingClientRect();
      const cx = s.left + stage.clientLeft + btn.offsetLeft + btn.offsetWidth / 2;
      const cy = s.top + stage.clientTop + btn.offsetTop + btn.offsetHeight / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const inField = Math.hypot(dx, dy) < RADIUS;
      stage.classList.toggle('active', inField);
      target.x = inField ? dx * PULL : 0;
      target.y = inField ? dy * PULL : 0;
      animate();
    }

    function release() {
      stage.classList.remove('active');
      target.x = 0;
      target.y = 0;
      animate();
    }

    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerdown', onMove);
    stage.addEventListener('pointerleave', release);
    stage.addEventListener('pointerup', (e) => {
      if (e.pointerType !== 'mouse') release();
    });
    stage.addEventListener('pointercancel', release);
  })();

  /* ============ 04 Tab pill glide ============ */

  (function tabPill() {
    const seg = $('#demo-seg');
    const pill = $('.seg-pill', seg);
    const hover = $('.seg-hover', seg);
    const tabs = $$('button', seg);
    const caption = $('#seg-caption');
    const captions = {
      Overview: '3 projects running smoothly',
      Activity: '14 deploys in the last 24 hours',
      Team: '6 people · 2 online now',
      Settings: 'Billing, domains and access',
    };

    function place(el, tab) {
      el.style.width = `${tab.offsetWidth}px`;
      el.style.transform = `translateX(${tab.offsetLeft}px)`;
    }

    function jumpTo(tab) {
      seg.classList.add('no-anim');
      place(pill, tab);
      place(hover, tab);
      void seg.offsetWidth;
      seg.classList.remove('no-anim');
    }

    async function select(tab) {
      if (tab.classList.contains('on')) return;
      tabs.forEach((t) => {
        const on = t === tab;
        t.classList.toggle('on', on);
        t.setAttribute('aria-selected', on);
      });
      place(pill, tab);
      caption.classList.add('swap');
      await wait(160);
      caption.textContent = captions[tab.textContent.trim()];
      caption.classList.remove('swap');
    }

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse') return;
        seg.classList.add('hovering');
        place(hover, tab);
      });
    });
    seg.addEventListener('pointerleave', () => seg.classList.remove('hovering'));

    const initial = () => jumpTo($('.on', seg));
    initial();
    if (document.fonts) document.fonts.ready.then(initial);
    window.addEventListener('resize', initial);
  })();

  /* ============ 05 Skeleton handoff ============ */

  (function skeleton() {
    const profile = $('#demo-profile');
    const reloadBtn = $('#reload-profile');
    let busy = false;

    async function load() {
      if (busy) return;
      busy = true;
      profile.classList.remove('loaded');
      await wait(1500);
      profile.classList.add('loaded');
      busy = false;
    }

    reloadBtn.addEventListener('click', load);

    // Start the first load when the card scrolls into view, so people actually see it.
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          load();
        }
      },
      { threshold: 0.5 }
    );
    io.observe(profile);
  })();

  /* ============ 06 Button to progress ============ */

  (function buttonToProgress() {
    const btn = $('#demo-deploy');
    const bar = $('.deploy-bar', btn);
    const label = $('.deploy-label', btn);
    let state = 'idle';

    btn.addEventListener('click', () => {
      if (state !== 'idle') return;
      state = 'loading';
      btn.classList.add('loading');
      btn.setAttribute('aria-busy', 'true');

      let shown = 0;
      let actual = 0;
      let nextJump = 0;

      loop((dt) => {
        // Real uploads arrive in uneven chunks; fake that so it doesn't look scripted.
        nextJump -= dt;
        if (nextJump <= 0 && actual < 1) {
          actual = Math.min(1, actual + 0.08 + Math.random() * 0.2);
          nextJump = 140 + Math.random() * 260;
        }
        shown += (actual - shown) * (motion.reduced ? 1 : 1 - Math.exp(-dt / 90));
        if (actual === 1 && 1 - shown < 0.004) shown = 1;
        bar.style.transform = `scaleX(${shown})`;
        label.textContent = `Deploying… ${Math.round(shown * 100)}%`;
        if (shown === 1) {
          finish();
          return false;
        }
      });
    });

    async function finish() {
      state = 'done';
      btn.classList.replace('loading', 'done');
      btn.removeAttribute('aria-busy');
      label.textContent = 'Deployed';
      await wait(2200);
      btn.classList.remove('done');
      bar.style.transform = 'scaleX(0)';
      label.textContent = 'Deploy';
      state = 'idle';
    }
  })();

  /* ============ 07 Origin-aware menu ============ */

  (function originMenu() {
    const stage = $('#menu-stage');
    const menu = $('#demo-menu');
    const triggers = $$('.dots', stage);
    const GAP = 8;
    let openFor = null;

    function open(trigger) {
      const sw = stage.clientWidth;
      const sh = stage.clientHeight;
      const tx = trigger.offsetLeft;
      const ty = trigger.offsetTop;
      const tw = trigger.offsetWidth;
      const th = trigger.offsetHeight;
      const mw = menu.offsetWidth;
      const mh = menu.offsetHeight;

      // Below the trigger if it fits, otherwise above. Align to the trigger's nearer edge.
      const below = ty + th + GAP + mh <= sh - 6;
      const top = clamp(below ? ty + th + GAP : ty - GAP - mh, 6, sh - mh - 6);
      let left = tx + tw / 2 < sw / 2 ? tx : tx + tw - mw;
      if (Math.abs(tx + tw / 2 - sw / 2) < 30) left = tx + tw / 2 - mw / 2; // centred trigger
      left = clamp(left, 6, sw - mw - 6);

      // The whole trick: scale from the trigger's centre, measured in the menu's own box.
      const originX = tx + tw / 2 - left;
      const originY = ty + th / 2 - top;

      // If it's already open elsewhere, snap it closed first so it re-grows from the new button.
      if (openFor) {
        menu.style.transition = 'none';
        menu.classList.remove('open');
        void menu.offsetWidth;
        menu.style.transition = '';
        openFor.setAttribute('aria-expanded', 'false');
      }

      menu.style.left = `${left}px`;
      menu.style.top = `${top}px`;
      menu.style.transformOrigin = `${originX}px ${originY}px`;
      void menu.offsetWidth;
      menu.classList.add('open');
      menu.setAttribute('aria-hidden', 'false');
      trigger.setAttribute('aria-expanded', 'true');
      openFor = trigger;
    }

    function close() {
      if (!openFor) return;
      menu.classList.remove('open');
      menu.setAttribute('aria-hidden', 'true');
      openFor.setAttribute('aria-expanded', 'false');
      openFor = null;
    }

    triggers.forEach((t) => {
      t.setAttribute('aria-expanded', 'false');
      t.addEventListener('click', (e) => {
        e.stopPropagation();
        if (openFor === t) close();
        else open(t);
      });
    });
    $$('button', menu).forEach((b) => b.addEventListener('click', close));
    document.addEventListener('click', (e) => {
      if (!menu.contains(e.target)) close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
    });
  })();

  /* ============ 08 Search expand ============ */

  (function searchExpand() {
    const box = $('#demo-search');
    const input = $('input', box);
    const btn = $('.search-btn', box);
    const list = $('.results', box);
    const items = [
      ['01', 'Toggle squash', 'toggle-squash'],
      ['02', 'Hold to confirm', 'hold-to-confirm'],
      ['03', 'Magnetic button', 'magnetic-button'],
      ['04', 'Tab pill glide', 'tab-pill-glide'],
      ['05', 'Skeleton handoff', 'skeleton-handoff'],
      ['06', 'Button to progress', 'button-to-progress'],
      ['07', 'Origin-aware menu', 'origin-aware-menu'],
      ['08', 'Search expand', 'search-expand'],
      ['09', 'Velocity tilt', 'velocity-tilt'],
      ['10', 'Liquid heart', 'liquid-heart'],
    ];

    function render(q = '') {
      const term = q.trim().toLowerCase();
      const matches = items.filter(([, name]) => name.toLowerCase().includes(term)).slice(0, 3);
      list.innerHTML = matches.length
        ? matches
            .map(
              ([n, name, id], i) =>
                `<li role="option" data-id="${id}" style="--i:${i}"><b>${n}</b> · ${name}</li>`
            )
            .join('')
        : `<li style="--i:0">No match for “${term.replace(/[<>&"]/g, '')}”</li>`;
    }

    function open() {
      render(input.value);
      box.classList.add('open');
      btn.setAttribute('aria-expanded', 'true');
      btn.setAttribute('aria-label', 'Close search');
      input.tabIndex = 0;
      input.focus({ preventScroll: true });
    }

    function close() {
      box.classList.remove('open');
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-label', 'Open search');
      input.tabIndex = -1;
      input.value = '';
      input.blur();
    }

    btn.addEventListener('click', () => (box.classList.contains('open') ? close() : open()));
    input.addEventListener('input', () => {
      render(input.value);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
      if (e.key === 'Enter') {
        const first = $('li[data-id]', list);
        if (first) first.click();
      }
    });
    list.addEventListener('pointerdown', (e) => e.preventDefault()); // keep focus in the input
    list.addEventListener('click', (e) => {
      const li = e.target.closest('li[data-id]');
      if (!li) return;
      const card = document.getElementById(li.dataset.id);
      close();
      card.scrollIntoView({ behavior: motion.reduced ? 'auto' : 'smooth', block: 'start' });
    });
    document.addEventListener('pointerdown', (e) => {
      if (!box.contains(e.target) && box.classList.contains('open')) close();
    });
  })();

  /* ============ 09 Velocity tilt ============ */

  (function velocityTilt() {
    const stage = $('#tilt-stage');
    const card = $('#demo-tilt');
    const STIFFNESS = 0.00018; // spring strength, per ms²
    const DAMPING = 0.014; // friction, per ms
    let x = 0, y = 0, vx = 0, vy = 0, rot = 0;
    let dragging = false;
    let grabX = 0, grabY = 0, lastX = 0, lastY = 0, lastT = 0;
    let stopLoop = null;

    function draw() {
      card.style.transform = `translate(${x}px, ${y}px) rotate(${rot}deg)`;
    }

    function run() {
      if (stopLoop) return;
      stopLoop = loop((dt) => {
        if (!dragging) {
          // Spring back to the centre: acceleration pulls towards 0, friction slows it.
          const ax = -STIFFNESS * x - DAMPING * vx;
          const ay = -STIFFNESS * y - DAMPING * vy;
          vx += ax * dt;
          vy += ay * dt;
          x += vx * dt;
          y += vy * dt;
          if (motion.reduced) x = y = vx = vy = 0;
        } else if (performance.now() - lastT > 40) {
          // Held still mid-drag: let the measured speed fade so the card straightens up.
          vx *= Math.exp(-dt / 60);
          vy *= Math.exp(-dt / 60);
        }
        // Rotation follows horizontal speed, smoothed so it doesn't jitter.
        const target = clamp(vx * 14, -25, 25);
        rot += (target - rot) * (motion.reduced ? 1 : 1 - Math.exp(-dt / 60));
        draw();
        const still = Math.abs(x) + Math.abs(y) < 0.1 && Math.abs(vx) + Math.abs(vy) < 0.001 && Math.abs(rot) < 0.05;
        if (!dragging && still) {
          x = y = vx = vy = rot = 0;
          draw();
          stopLoop = null;
          return false;
        }
      });
    }

    card.addEventListener('pointerdown', (e) => {
      dragging = true;
      card.setPointerCapture(e.pointerId);
      card.classList.add('dragging');
      grabX = e.clientX - x;
      grabY = e.clientY - y;
      lastX = e.clientX;
      lastY = e.clientY;
      lastT = performance.now();
      vx = vy = 0;
      run();
    });

    card.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const now = performance.now();
      const dt = Math.max(1, now - lastT) / motion.slow;
      // Smoothed velocity in px per ms: recent movement counts most.
      vx = vx * 0.6 + ((e.clientX - lastX) / dt) * 0.4;
      vy = vy * 0.6 + ((e.clientY - lastY) / dt) * 0.4;
      lastX = e.clientX;
      lastY = e.clientY;
      lastT = now;
      const s = stage.getBoundingClientRect();
      const maxX = s.width / 2;
      const maxY = s.height / 2;
      x = clamp(e.clientX - grabX, -maxX, maxX);
      y = clamp(e.clientY - grabY, -maxY, maxY);
    });

    function drop() {
      if (!dragging) return;
      dragging = false;
      card.classList.remove('dragging');
      // If the pointer stopped before letting go, don't fling.
      if (performance.now() - lastT > 80) vx = vy = 0;
    }
    card.addEventListener('pointerup', drop);
    card.addEventListener('pointercancel', drop);
    card.addEventListener('lostpointercapture', drop);
  })();

  /* ============ 10 Liquid heart ============ */

  (function liquidHeart() {
    const btn = $('#demo-heart');
    const count = $('#like-count');
    let likes = 1284;

    btn.addEventListener('click', () => {
      const liked = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', liked);
      btn.classList.toggle('liked', liked);
      likes += liked ? 1 : -1;
      count.textContent = likes.toLocaleString('en-NZ');
      replay(count, 'bump');
      if (liked) {
        replay(btn, 'pop');
        if (navigator.vibrate) navigator.vibrate(8);
      } else {
        btn.classList.remove('pop');
      }
    });
  })();
})();
