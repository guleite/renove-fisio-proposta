/* =========================================================
   RenoveFisio — Cronofotografia do Movimento
   ========================================================= */
(() => {
  'use strict';

  const WA_NUMBER = '556199996278';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const isMobile = () => window.innerWidth <= 768;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const C = { ink: '#0c110e', paper: '#f2efe8', lime: '#9bcb3b', blue: '#2f9fd0' };

  /* ---------------------------------------------------------
     FIGURA HUMANA (traço) — base de todas as animações
     --------------------------------------------------------- */
  // pose: lean, head, legs:[{t,f},{t,f}], arms:[{a,e},{a,e}]
  function runPose(p) {
    const leg = q => ({ t: .72 * Math.sin(q), f: .25 + 1.35 * Math.pow(Math.max(0, Math.cos(q)), 1.4) });
    const arm = q => ({ a: -.85 * Math.sin(q), e: 1.35 + .25 * Math.sin(q) });
    return { lean: .24, head: -.05, legs: [leg(p), leg(p + Math.PI)], arms: [arm(p), arm(p + Math.PI)] };
  }

  const KEYS = [
    // 0 dor / avaliação
    { lean: .48, head: .32, legs: [{ t: .12, f: .26 }, { t: -.06, f: .2 }], arms: [{ a: -.55, e: -1.8 }, { a: .28, e: .5 }] },
    // 1 plano / em pé
    { lean: .02, head: 0, legs: [{ t: .07, f: .04 }, { t: -.07, f: .04 }], arms: [{ a: .12, e: .15 }, { a: -.1, e: .18 }] },
    // 2 exercício / agachamento
    { lean: .55, head: -.2, legs: [{ t: 1.2, f: 1.65 }, { t: 1.1, f: 1.73 }], arms: [{ a: 1.55, e: .05 }, { a: 1.45, e: .05 }] },
    // 3 autonomia / corrida
    runPose(1.1)
  ];

  function lerpPose(A, B, t) {
    return {
      lean: lerp(A.lean, B.lean, t), head: lerp(A.head, B.head, t),
      legs: A.legs.map((l, i) => ({ t: lerp(l.t, B.legs[i].t, t), f: lerp(l.f, B.legs[i].f, t) })),
      arms: A.arms.map((a, i) => ({ a: lerp(a.a, B.arms[i].a, t), e: lerp(a.e, B.arms[i].e, t) }))
    };
  }
  function poseAt(k) { // k: 0..3 contínuo
    const i = Math.min(2, Math.floor(k));
    return lerpPose(KEYS[i], KEYS[i + 1], ease(clamp(k - i)));
  }

  function joints(P) {
    const hip = [0, 0];
    const dir = a => [Math.sin(a), Math.cos(a)];
    const add = (p, d, l) => [p[0] + d[0] * l, p[1] + d[1] * l];
    const up = [Math.sin(P.lean), -Math.cos(P.lean)];
    const neck = add(hip, up, 34);
    const sh = add(hip, up, 30);
    const head = add(neck, [Math.sin(P.lean + P.head), -Math.cos(P.lean + P.head)], 11);
    const legs = P.legs.map(l => {
      const knee = add(hip, dir(l.t), 30);
      const phi = l.t - l.f;
      const ankle = add(knee, dir(phi), 30);
      const toe = add(ankle, [Math.cos(phi), -Math.sin(phi)], 9);
      return { knee, ankle, toe };
    });
    const arms = P.arms.map(a => {
      const elbow = add(sh, dir(a.a), 20);
      const hand = add(elbow, dir(a.a + a.e), 18);
      return { elbow, hand };
    });
    // apoia no chão
    const ground = Math.max(...legs.map(l => Math.max(l.ankle[1], l.toe[1])));
    return { hip, neck, sh, head, legs, arms, dy: -ground };
  }

  // desenha com o chão em (x, y), escala s
  function drawFigure(ctx, P, x, y, s, color, alpha = 1, width = 5.5) {
    const J = joints(P);
    const T = p => [x + p[0] * s, y + (p[1] + J.dy) * s];
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = color; ctx.fillStyle = color;
    const seg = (pts, w, a) => {
      ctx.globalAlpha = alpha * a; ctx.lineWidth = w * s;
      ctx.beginPath(); pts.forEach((p, i) => { const q = T(p); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.stroke();
    };
    // membros do fundo
    seg([J.hip, J.legs[1].knee, J.legs[1].ankle, J.legs[1].toe], width, .45);
    seg([J.sh, J.arms[1].elbow, J.arms[1].hand], width * .85, .45);
    // tronco
    seg([J.hip, J.neck], width * 1.25, 1);
    // membros da frente
    seg([J.hip, J.legs[0].knee, J.legs[0].ankle, J.legs[0].toe], width, 1);
    seg([J.sh, J.arms[0].elbow, J.arms[0].hand], width * .85, 1);
    // cabeça
    ctx.globalAlpha = alpha; const h = T(J.head);
    ctx.beginPath(); ctx.arc(h[0], h[1], 8.5 * s, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function fitCanvas(cv) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = cv.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: r.width, h: r.height };
  }

  // visibilidade para pausar animações fora da tela
  const visible = new WeakMap();
  const visIO = new IntersectionObserver(es => es.forEach(e => visible.set(e.target, e.isIntersecting)), { rootMargin: '100px' });
  const watch = el => { if (el) { visible.set(el, false); visIO.observe(el); } };

  /* ---------------------------------------------------------
     TIMECODE
     --------------------------------------------------------- */
  const t0 = performance.now();
  const tcEls = $$('.tc, .tc-live');
  const pad = n => String(n).padStart(2, '0');
  function tc(ms) {
    const f = Math.floor(ms / (1000 / 24)) % 24, s = Math.floor(ms / 1000);
    return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(f)}`;
  }

  /* ---------------------------------------------------------
     LOADER
     --------------------------------------------------------- */
  const loaderCv = $('.loader__canvas');
  const loaderCount = $('.loader__count');
  let loaderOn = true;
  function drawLoader(now) {
    const { ctx, w, h } = fitCanvas(loaderCv);
    ctx.clearRect(0, 0, w, h);
    const n = 8, cw = w / n;
    const active = Math.floor(now / 110) % n;
    for (let i = 0; i < n; i++) {
      ctx.strokeStyle = 'rgba(242,239,232,.12)'; ctx.lineWidth = 1;
      ctx.strokeRect(i * cw + .5, .5, cw - 1, h - 1);
      if (i <= active || now > 900) drawFigure(ctx, runPose(i / n * Math.PI * 2), i * cw + cw / 2, h - 16, h / 150, i === active ? C.lime : C.paper, i === active ? 1 : .5, 5);
    }
    loaderCount.textContent = pad(active + 1);
  }
  function finishLoad() {
    document.body.classList.remove('is-loading');
    document.body.classList.add('is-ready');
    setTimeout(() => { loaderOn = false; }, 1100);
  }
  window.addEventListener('load', () => setTimeout(finishLoad, reduced ? 0 : 900));
  setTimeout(finishLoad, 3500); // segurança

  /* ---------------------------------------------------------
     HERO — prancha cronofotográfica
     --------------------------------------------------------- */
  const plateCv = $('.plate__canvas'); watch(plateCv);
  function drawPlate(now) {
    const { ctx, w, h } = fitCanvas(plateCv);
    ctx.clearRect(0, 0, w, h);
    const mob = isMobile();
    const cols = mob ? 4 : 8, rows = mob ? 2 : 1;
    const cw = w / cols, ch = h / rows;
    const speed = now / 1000 * 4.2;
    const active = Math.floor(now / 140) % (cols * rows);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c, x = c * cw, y = r * ch;
      // grade de fundo
      ctx.strokeStyle = 'rgba(242,239,232,.07)'; ctx.lineWidth = 1;
      for (let gx = x + 12; gx < x + cw; gx += 12) { ctx.beginPath(); ctx.moveTo(gx, y + 4); ctx.lineTo(gx, y + ch - 4); ctx.stroke(); }
      for (let gy = y + 12; gy < y + ch; gy += 12) { ctx.beginPath(); ctx.moveTo(x + 4, gy); ctx.lineTo(x + cw - 4, gy); ctx.stroke(); }
      ctx.strokeStyle = i === active ? 'rgba(155,203,59,.8)' : 'rgba(242,239,232,.16)';
      ctx.strokeRect(x + 3.5, y + 3.5, cw - 7, ch - 7);
      const s = (ch - 30) / 125;
      drawFigure(ctx, runPose(speed + i / (cols * rows) * Math.PI * 2), x + cw / 2, y + ch - 12, s, i === active ? C.lime : C.paper, i === active ? 1 : .82, 5.5);
      ctx.fillStyle = 'rgba(242,239,232,.45)';
      ctx.font = `${mob ? 12 : 10}px "Space Mono", monospace`;
      ctx.fillText(pad(i + 1), x + 10, y + 20);
    }
  }

  /* ---------------------------------------------------------
     NAV + MENU
     --------------------------------------------------------- */
  const nav = $('.nav'), burger = $('.nav__burger'), menu = $('.menu');
  let lastY = 0;
  function toggleMenu(open) {
    menu.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', open);
    menu.setAttribute('aria-hidden', !open);
    document.body.classList.toggle('is-locked', open);
  }
  burger.addEventListener('click', () => toggleMenu(!menu.classList.contains('is-open')));
  $$('.menu a').forEach(a => a.addEventListener('click', () => toggleMenu(false)));

  /* ---------------------------------------------------------
     CURSOR
     --------------------------------------------------------- */
  const cursor = $('.cursor'), cLabel = $('.cursor__label');
  let mx = -100, my = -100, cx = -100, cy = -100;
  window.addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; }, { passive: true });
  document.addEventListener('mouseover', e => {
    const t = e.target.closest('[data-cursor]');
    cursor.classList.toggle('is-big', !!t);
    if (t) cLabel.textContent = t.dataset.cursor;
  });

  /* ---------------------------------------------------------
     MANIFESTO — palavras acendem com a rolagem
     --------------------------------------------------------- */
  const man = $('[data-words]');
  if (man) {
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(w => {
            if (!w.trim()) { frag.appendChild(document.createTextNode(w)); return; }
            const s = document.createElement('span'); s.className = 'w'; s.textContent = w; frag.appendChild(s);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) { n.classList.add('w'); }
      });
    };
    walk(man);
  }
  const words = man ? $$('.w', man) : [];

  /* ---------------------------------------------------------
     FILMSTRIP — rolagem horizontal fixada
     --------------------------------------------------------- */
  const strip = $('.strip'), track = $('.strip__track'), stripCount = $('.strip__count b'), stripBar = $('.strip__progress span');
  const frames = $$('.frame');
  function sizeStrip() {
    if (isMobile()) { strip.style.height = ''; track.style.transform = ''; return; }
    const dist = track.scrollWidth - window.innerWidth;
    strip.style.height = (window.innerHeight + Math.max(0, dist)) + 'px';
  }
  function updateStrip() {
    if (isMobile()) return;
    const r = strip.getBoundingClientRect();
    const dist = track.scrollWidth - window.innerWidth;
    const p = clamp(-r.top / (strip.offsetHeight - window.innerHeight));
    track.style.transform = `translate3d(${-p * dist}px,0,0)`;
    stripBar.style.transform = `scaleX(${p})`;
    const mid = window.innerWidth / 2;
    let best = 0, bd = Infinity;
    frames.forEach((f, i) => {
      const fr = f.getBoundingClientRect();
      const d = Math.abs(fr.left + fr.width / 2 - mid);
      if (d < bd) { bd = d; best = i; }
    });
    stripCount.textContent = pad(best + 1);
  }
  // Fotos em P&B; colorem com o mouse por cima (CSS :hover). Em telas de toque, o toque faz o mesmo.
  if (window.matchMedia('(hover: none)').matches) {
    frames.forEach(f => f.addEventListener('click', () => {
      const on = !f.classList.contains('is-marked');
      frames.forEach(o => o.classList.toggle('is-marked', o === f && on));
    }));
  }

  /* ---------------------------------------------------------
     MÉTODO — exposição múltipla
     --------------------------------------------------------- */
  const method = $('.method'), mCv = $('.method__canvas'), steps = $$('.step');
  const mExp = $('.method__exp'), mPhase = $('.method__phase');
  const PHASES = ['AVALIAÇÃO', 'PLANO', 'EXERCÍCIO', 'AUTONOMIA'];
  watch(mCv);
  let mProg = 0, mSmooth = 0, mTrail = [];
  function readMethod() {
    const r = method.getBoundingClientRect();
    mProg = clamp(-r.top / (method.offsetHeight - window.innerHeight));
    const idx = Math.min(3, Math.floor(mProg * 4));
    steps.forEach((s, i) => { s.classList.toggle('is-active', i === idx); s.classList.toggle('is-done', i < idx); });
    mExp.textContent = pad(idx + 1);
    mPhase.textContent = PHASES[idx];
  }
  function drawMethod(now) {
    mSmooth += (mProg - mSmooth) * .09;
    const { ctx, w, h } = fitCanvas(mCv);
    ctx.clearRect(0, 0, w, h);
    const k = clamp(mSmooth * 4 - .35, 0, 3);
    let P = poseAt(k);
    if (k > 2.6) P = lerpPose(P, runPose(now / 1000 * 7), clamp((k - 2.6) / .4));
    const s = isMobile() ? Math.min(h / 190, w / 170) : Math.min(h / 175, w / 150);
    const groundY = isMobile() ? h - 58 : h - 70 * (h / 600) - 20;
    const xStart = w * .3, xEnd = w * .7;
    const x = lerp(xStart, xEnd, mSmooth);
    // chão
    ctx.strokeStyle = 'rgba(12,17,14,.35)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.moveTo(20, groundY + 2); ctx.lineTo(w - 20, groundY + 2); ctx.stroke(); ctx.setLineDash([]);
    // impressões fixas de cada etapa concluída
    for (let i = 0; i < 4; i++) {
      const ki = i;
      if (k > ki + .55 && i < 3) {
        const px = lerp(xStart, xEnd, (ki + .35) / 4 + .02);
        drawFigure(ctx, KEYS[i], px, groundY, s * .92, C.ink, .1, 5.5);
      }
    }
    // rastro (multi-exposição)
    if (!reduced) {
      mTrail.push({ P, x });
      if (mTrail.length > 22) mTrail.shift();
      mTrail.forEach((t, i) => { if (i % 4 === 0 && i < mTrail.length - 1) drawFigure(ctx, t.P, t.x, groundY, s, C.blue, .08 + i / mTrail.length * .18, 5.5); });
    }
    drawFigure(ctx, P, x, groundY, s, C.ink, 1, 5.5);
    // marcador articular
    const J = joints(P);
    const knee = J.legs[0].knee;
    const kx = x + knee[0] * s, ky = groundY + (knee[1] + J.dy) * s;
    ctx.strokeStyle = C.lime; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(kx, ky, 12 * s / 1.6, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = C.lime; ctx.beginPath(); ctx.arc(kx, ky, 3, 0, Math.PI * 2); ctx.fill();
  }

  /* ---------------------------------------------------------
     RENOVE360 — órbita
     --------------------------------------------------------- */
  const orbit = $('.orbit'), ring = $('.orbit__ring'), nodes = $$('.orbit__node');
  const oDeg = $('.orbit__deg'), oTitle = $('.orbit__title'), oText = $('.orbit__text'), oCenter = $('.orbit__center'), oProg = $('.orbit__prog');
  const R360 = [
    ['Diagnóstico', 'Avaliação 360°: movimento, força, mobilidade e histórico para entender o ponto de partida.'],
    ['Base', 'Controle da dor e ganho de mobilidade para o corpo voltar a se mover com segurança.'],
    ['Força', 'Treinamento funcional e fortalecimento progressivo, com carga ajustada a cada sessão.'],
    ['Performance', 'Reavaliação com medidas e um plano de manutenção para você seguir com autonomia.']
  ];
  let oIdx = 0, oTimer = null, oAuto = true;
  function sizeOrbit() { orbit.style.setProperty('--r', (orbit.offsetWidth * .425) + 'px'); }
  function setOrbit(i) {
    oIdx = (i + 4) % 4;
    ring.style.transform = `rotate(${-oIdx * 90}deg)`;
    ring.style.setProperty('--counter', `${oIdx * 90}deg`);
    nodes.forEach((n, j) => { n.classList.toggle('is-active', j === oIdx); n.setAttribute('aria-selected', j === oIdx); });
    oProg.style.strokeDashoffset = 1068 * (1 - (oIdx + 1) / 4);
    oCenter.classList.add('is-swap');
    setTimeout(() => {
      oTitle.textContent = R360[oIdx][0]; oText.textContent = R360[oIdx][1];
      oDeg.textContent = String(oIdx * 90).padStart(3, '0') + '°';
      oCenter.classList.remove('is-swap');
    }, 320);
  }
  nodes.forEach(n => n.addEventListener('click', () => { oAuto = false; setOrbit(+n.dataset.i); }));
  new IntersectionObserver(es => es.forEach(e => {
    clearInterval(oTimer);
    if (e.isIntersecting) oTimer = setInterval(() => { if (oAuto) setOrbit(oIdx + 1); }, 4200);
  }), { threshold: .4 }).observe(orbit);

  /* ---------------------------------------------------------
     PLACAR — split-flap
     --------------------------------------------------------- */
  const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789º';
  $$('.flap').forEach(f => {
    const len = f.classList.contains('flap--lime') ? 8 : 10;
    const txt = f.dataset.text.padEnd(len, ' ');
    f.innerHTML = '';
    [...txt].forEach(() => { const c = document.createElement('span'); c.className = 'c'; c.setAttribute('aria-hidden', 'true'); f.appendChild(c); });
    f._txt = txt;
  });
  function runFlaps(board) {
    $$('.flap', board).forEach((f, fi) => {
      [...f.children].forEach((c, i) => {
        const target = f._txt[i];
        let n = reduced ? 0 : 6 + i * 2 + fi * 3;
        const tick = () => {
          if (n-- <= 0) { c.textContent = target; return; }
          c.textContent = CHARS[Math.floor(Math.random() * CHARS.length)];
          c.classList.remove('flip'); void c.offsetWidth; c.classList.add('flip');
          setTimeout(tick, 55);
        };
        tick();
      });
    });
  }
  const board = $('.flapboard');
  new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { runFlaps(board); o.disconnect(); } }), { threshold: .35 }).observe(board);

  /* ---------------------------------------------------------
     PAUSA ATIVA — cronômetro guiado
     --------------------------------------------------------- */
  const ROUTINES = [
    ['Sente-se com a coluna alta e os ombros soltos. Respire fundo.', 'Leve a orelha direita em direção ao ombro, sem subir o ombro.', 'Volte devagar e repita para o lado esquerdo.'],
    ['Braços ao lado do corpo, cotovelos dobrados a 90°.', 'Aproxime as escápulas, como se segurasse um lápis entre elas.', 'Solte devagar e repita no ritmo da respiração.'],
    ['Braços estendidos à frente, na altura do peito.', 'Faça círculos pequenos para trás, sem dor.', 'Agora círculos para frente, com o pescoço relaxado.']
  ];
  const timer = $('.timer'), tSec = $('.timer__sec'), tFg = $('.timer__fg'), tCues = $('.timer__cues'), tBtn = $('.timer__btn');
  const ptabs = $$('.ptab');
  const DUR = 30, CIRC = 603.2;
  let rIdx = 0, tRun = false, tStart = 0, tElapsed = 0, tRaf = null;
  function renderCues() {
    tCues.innerHTML = ROUTINES[rIdx].map(c => `<li>${c}</li>`).join('');
  }
  function resetTimer() {
    tRun = false; tElapsed = 0; cancelAnimationFrame(tRaf);
    tSec.textContent = DUR; tFg.style.strokeDashoffset = 0;
    timer.classList.remove('is-done'); tBtn.textContent = 'Começar pausa';
    $$('li', tCues).forEach(l => l.classList.remove('is-on'));
  }
  function tickTimer() {
    const el = tElapsed + (performance.now() - tStart) / 1000;
    const left = Math.max(0, DUR - el);
    tSec.textContent = Math.ceil(left);
    tFg.style.strokeDashoffset = CIRC * (el / DUR);
    const ci = Math.min(2, Math.floor(el / 10));
    $$('li', tCues).forEach((l, i) => l.classList.toggle('is-on', i === ci));
    if (left <= 0) {
      tRun = false; tElapsed = 0; timer.classList.add('is-done');
      tSec.textContent = '✓'; tBtn.textContent = 'Repetir pausa';
      return;
    }
    tRaf = requestAnimationFrame(tickTimer);
  }
  tBtn.addEventListener('click', () => {
    if (timer.classList.contains('is-done')) resetTimer();
    if (tRun) { tRun = false; tElapsed += (performance.now() - tStart) / 1000; cancelAnimationFrame(tRaf); tBtn.textContent = 'Continuar'; return; }
    tRun = true; tStart = performance.now(); tBtn.textContent = 'Pausar'; tickTimer();
  });
  ptabs.forEach(t => t.addEventListener('click', () => {
    ptabs.forEach(x => { x.classList.toggle('is-active', x === t); x.setAttribute('aria-selected', x === t); });
    rIdx = +t.dataset.r; renderCues(); resetTimer();
  }));
  renderCues();

  /* ---------------------------------------------------------
     EQUIPE — marcação a lápis
     --------------------------------------------------------- */
  // Todos em P&B; com o mouse por cima (CSS :hover) circula e colore.
  // Em telas de toque, tocar na foto faz o mesmo.
  const cframes = $$('.cframe');
  if (window.matchMedia('(hover: none)').matches) {
    cframes.forEach(c => c.addEventListener('click', () => {
      const on = !c.classList.contains('is-marked');
      cframes.forEach(o => o.classList.toggle('is-marked', o === c && on));
    }));
  }

  /* ---------------------------------------------------------
     FINAL — corredores atravessando
     --------------------------------------------------------- */
  const finCv = $('.final__canvas'); watch(finCv);
  function drawFinal(now) {
    const { ctx, w, h } = fitCanvas(finCv);
    ctx.clearRect(0, 0, w, h);
    const lanes = isMobile() ? 3 : 4;
    for (let l = 0; l < lanes; l++) {
      const y = h * (l + 1) / (lanes + 1) + 30;
      const sp = 60 + l * 18;
      const s = (h / 650) * (.55 + l * .1);
      const n = 3;
      for (let k = 0; k < n; k++) {
        const x = ((now / 1000 * sp + k * (w + 200) / n + l * 140) % (w + 200)) - 100;
        drawFigure(ctx, runPose(now / 1000 * (6 + l) + k), x, y, s, C.ink, .16, 5);
      }
    }
  }

  /* ---------------------------------------------------------
     REVEAL
     --------------------------------------------------------- */
  const revealSel = '.manifesto__facts .fact, .strip__head, .r360__intro > *, .r360__cols, .orbit, .board__copy, .flapboard, .pause__copy > *, .timer, .team__head > *, .contact, .moments figure, .faq__head, .faq details, .visit__card > *, .final .label, .final__title, .final .btn';
  const revIO = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); revIO.unobserve(e.target); }
  }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
  $$(revealSel).forEach((el, i) => {
    el.setAttribute('data-reveal', '');
    const sib = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0;
    el.style.transitionDelay = `${Math.min(sib, 5) * 70}ms`;
    revIO.observe(el);
  });

  /* ---------------------------------------------------------
     SCROLL + LOOP
     --------------------------------------------------------- */
  const boardImg = $('.board__bg img'), boardSec = $('.board');
  function onScroll() {
    const y = window.scrollY;
    if (!menu.classList.contains('is-open')) nav.classList.toggle('is-hidden', y > lastY && y > 300 && !isMobile());
    lastY = y;
    // manifesto
    if (man) {
      const r = man.getBoundingClientRect();
      const p = clamp((window.innerHeight * .85 - r.top) / (r.height + window.innerHeight * .35));
      const on = Math.floor(p * words.length * 1.05);
      words.forEach((w, i) => w.classList.toggle('on', i < on));
    }
    updateStrip();
    readMethod();
    const br = boardSec.getBoundingClientRect();
    if (br.bottom > 0 && br.top < window.innerHeight) boardImg.style.setProperty('--py', `${(br.top / window.innerHeight) * -60}px`);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => { sizeStrip(); sizeOrbit(); onScroll(); });

  function loop(now) {
    const elapsed = now - t0;
    const s = tc(elapsed);
    tcEls.forEach(e => { e.textContent = s; });
    if (loaderOn) drawLoader(elapsed);
    if (visible.get(plateCv)) drawPlate(now);
    if (visible.get(mCv)) drawMethod(now);
    if (visible.get(finCv)) drawFinal(now);
    if (fm.classList.contains('is-open')) drawFormRunner(now);
    // cursor
    cx += (mx - cx) * .22; cy += (my - cy) * .22;
    cursor.style.transform = `translate(${cx}px, ${cy}px)`;
    requestAnimationFrame(loop);
  }

  /* =========================================================
     FORMULÁRIO — Ficha de Movimento
     ========================================================= */
  const fm = $('.fm'), panel = $('.fm__panel'), form = $('.fm__form');
  const stepsF = $$('.fm__step'), dots = $$('.fm__dots i');
  const btnNext = $('.fm__next'), btnBack = $('.fm__back'), errEl = $('.fm__error'), nEl = $('.fm__n');
  const runnerCv = $('.fm__runner'), trackCv = $('.track__runner'), trackFill = $('.track__fill');
  const summary = $('.fm__summary'), polaroid = $('.fm__polaroid'), waBtn = $('.fm__wa'), shutter = $('.shutter');
  const TOTAL = stepsF.length;
  let cur = 1, lastFocus = null, formK = 0, trackMoveUntil = 0;

  function openForm(goal) {
    lastFocus = document.activeElement;
    if (fm.classList.contains('is-done')) resetForm();
    if (goal) {
      const r = $(`input[name="objetivo"][value="${goal}"]`, form);
      if (r) r.checked = true;
    }
    toggleMenu(false);
    fm.classList.add('is-open'); fm.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-locked');
    setTimeout(() => focusStep(), 450);
  }
  function closeForm() {
    fm.classList.remove('is-open'); fm.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-locked');
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }
  $$('[data-open-form]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); openForm(b.dataset.goal); }));
  $$('[data-close-form]').forEach(b => b.addEventListener('click', closeForm));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (fm.classList.contains('is-open')) closeForm(); else toggleMenu(false); }
  });

  function focusStep() {
    const st = stepsF[cur - 1];
    const el = $('input[type="text"], input[type="tel"]', st) || $('input', st);
    if (el && !isMobile()) el.focus({ preventScroll: true });
  }
  function showStep(n, dir = 1) {
    stepsF.forEach((s, i) => {
      s.classList.toggle('is-current', i === n - 1);
      s.classList.toggle('is-prev', i < n - 1);
    });
    cur = n;
    nEl.textContent = pad(n);
    dots.forEach((d, i) => { d.classList.toggle('on', i < n); d.classList.toggle('cur', i === n - 1); });
    btnBack.classList.toggle('is-on', n > 1);
    fm.classList.toggle('is-last', n === TOTAL);
    errEl.textContent = '';
    if (n === TOTAL) buildSummary();
    panel.classList.remove('flash'); void panel.offsetWidth; if (dir > 0) panel.classList.add('flash');
    $('.fm__reel').scrollTop = 0;
    setTimeout(focusStep, 120);
  }

  const val = name => { const el = $(`input[name="${name}"]:checked`, form); return el ? el.value : ''; };
  const vals = name => $$(`input[name="${name}"]:checked`, form).map(e => e.value);
  const nome = () => form.nome.value.trim();
  const phoneDigits = () => form.whatsapp.value.replace(/\D/g, '');

  function validate(n) {
    switch (n) {
      case 1: return nome().length >= 2 || 'Conte para a gente o seu nome.';
      case 2: return !!val('objetivo') || 'Escolha o que você quer renovar.';
      case 3: return vals('regiao').length > 0 || 'Marque pelo menos uma opção.';
      case 4: return !!val('tempo') || 'Toque em um marco da pista.';
      case 5: return (!!val('periodo') && !!val('exames')) || 'Escolha o período e responda sobre os exames.';
      case 6: return (phoneDigits().length >= 10 && phoneDigits().length <= 11) || 'Informe um WhatsApp válido com DDD.';
    }
    return true;
  }
  function next() {
    const ok = validate(cur);
    if (ok !== true) { errEl.textContent = ok; shake(); return; }
    if (cur < TOTAL) showStep(cur + 1, 1);
  }
  function shake() {
    panel.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 300 });
  }
  btnNext.addEventListener('click', next);
  btnBack.addEventListener('click', () => { if (cur > 1) showStep(cur - 1, -1); });
  form.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('input[type="text"]')) { e.preventDefault(); next(); }
  });

  // auto-avanço nas escolhas únicas
  $$('input[name="objetivo"]', form).forEach(r => r.addEventListener('change', () => setTimeout(() => cur === 2 && next(), 380)));
  $$('input[name="tempo"]', form).forEach((r, i) => r.addEventListener('change', () => {
    const pct = (i + .5) / 4 * 100;
    trackCv.style.left = pct + '%';
    trackFill.style.width = pct + '%';
    trackMoveUntil = performance.now() + 900;
    setTimeout(() => cur === 4 && next(), 1100);
  }));
  // "sem dor" exclusivo
  const noneChip = $('.chip--none input', form);
  $$('input[name="regiao"]', form).forEach(c => c.addEventListener('change', () => {
    if (c === noneChip && c.checked) $$('input[name="regiao"]', form).forEach(o => { if (o !== noneChip) o.checked = false; });
    else if (c !== noneChip && c.checked) noneChip.checked = false;
  }));
  // máscara de telefone
  form.whatsapp.addEventListener('input', e => {
    let d = e.target.value.replace(/\D/g, '').slice(0, 11);
    let out = d;
    if (d.length > 2) out = `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length > 7) out = `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
    e.target.value = out;
  });
  form.whatsapp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); form.requestSubmit(); } });

  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function buildSummary() {
    const items = [['NOME', nome()], ['OBJ', val('objetivo')], ['ONDE', vals('regiao').join(', ')], ['TEMPO', val('tempo')], ['PERÍODO', val('periodo')]];
    summary.innerHTML = items.filter(i => i[1]).map(i => `<span><b>${i[0]}</b>${esc(i[1])}</span>`).join('');
  }
  function message() {
    return [
      `Olá, RenoveFisio! Sou ${nome()} e preenchi a Ficha de Movimento no site.`,
      ``,
      `• Objetivo: ${val('objetivo')}`,
      `• Região: ${vals('regiao').join(', ')}`,
      `• Há quanto tempo: ${val('tempo')}`,
      `• Melhor período: ${val('periodo')}`,
      `• Exames: ${val('exames')}`,
      `• Meu WhatsApp: ${form.whatsapp.value}`,
      ``,
      `Gostaria de agendar uma avaliação.`
    ].join('\n');
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    for (let i = 1; i <= TOTAL; i++) {
      const ok = validate(i);
      if (ok !== true) { if (i !== cur) showStep(i, -1); errEl.textContent = ok; shake(); return; }
    }
    const url = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(message())}`;
    waBtn.href = url;
    window.open(url, '_blank', 'noopener');
    polaroid.innerHTML = `<h5>FICHA Nº ${String(Math.floor(Math.random() * 9000) + 1000)} · REVELADA</h5>
      <p><b>${esc(nome())}</b></p><p>${esc(val('objetivo'))}</p><p>${esc(vals('regiao').join(', '))}</p><p>${esc(val('tempo'))} · ${esc(val('periodo'))}</p>`;
    polaroid.classList.remove('dev');
    shutter.classList.remove('is-open');
    fm.classList.add('is-done');
    nEl.textContent = pad(TOTAL);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      shutter.classList.add('is-open');
      polaroid.classList.add('dev');
    }));
    setTimeout(() => waBtn.focus({ preventScroll: true }), 900);
  });

  function resetForm() {
    form.reset();
    fm.classList.remove('is-done');
    shutter.classList.remove('is-open');
    trackCv.style.left = '4%'; trackFill.style.width = '0';
    showStep(1, -1);
  }
  $('.fm__redo').addEventListener('click', resetForm);

  // corredor do cabeçalho evolui a cada quadro
  function drawFormRunner(now) {
    const { ctx, w, h } = fitCanvas(runnerCv);
    ctx.clearRect(0, 0, w, h);
    const target = (cur - 1) / (TOTAL - 1) * 3;
    formK += (target - formK) * .08;
    let P = poseAt(formK);
    if (formK > 2.5) P = lerpPose(P, runPose(now / 1000 * 8), clamp((formK - 2.5) / .5));
    const s = h / 128;
    const x = lerp(24, w - 24, formK / 3);
    // rastro de quadros
    for (let i = 0; i < cur; i++) {
      const kx = lerp(24, w - 24, i / (TOTAL - 1));
      ctx.fillStyle = 'rgba(242,239,232,.25)';
      ctx.fillRect(kx - 1, h - 6, 2, 4);
    }
    ctx.strokeStyle = 'rgba(242,239,232,.15)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, h - 3); ctx.lineTo(w, h - 3); ctx.stroke();
    drawFigure(ctx, P, x, h - 5, s, C.lime, 1, 6);
    // pista do passo 4
    if (cur === 4) {
      const t = fitCanvas(trackCv);
      t.ctx.clearRect(0, 0, t.w, t.h);
      const moving = now < trackMoveUntil;
      drawFigure(t.ctx, moving ? runPose(now / 1000 * 12) : KEYS[1], t.w / 2, t.h - 4, t.h / 125, C.lime, 1, 6);
    }
  }

  /* ---------------------------------------------------------
     INIT
     --------------------------------------------------------- */
  sizeStrip(); sizeOrbit(); onScroll(); showStep(1, -1);
  requestAnimationFrame(loop);
  // recalcula após imagens/fontes
  window.addEventListener('load', () => { sizeStrip(); sizeOrbit(); onScroll(); });
  if (document.fonts) document.fonts.ready.then(() => { sizeStrip(); onScroll(); });
})();
