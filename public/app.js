/* ==========================================================================
   Per Amour — Lettera di Natale & Buono Regalo QC Terme
   Animazione apertura busta 3D, scrittura calligrafica con stilografica
   dal vivo, audio sintetizzato e selettore destinazioni Italia & Francia.
   ========================================================================== */

const params = new URLSearchParams(window.location.search);
const useRawWording = params.get('raw') === '1';

const LETTER_BLOCKS = [
  { key: 'salutation', text: 'Buon Natale Amour,', charMs: 62, pauseAfterMs: 420 },
  {
    key: 'message',
    text: useRawWording
      ? 'spero che questo piccolo pensiero porti felicità, serenità e quel meritato relax che sognamo da tanto tempo.'
      : 'spero che questo piccolo pensiero porti felicità, serenità e quel meritato relax che sogniamo da tanto tempo.',
    charMs: 46,
    pauseAfterMs: 560
  },
  { key: 'closing', text: 'Ti Amo', charMs: 78, pauseAfterMs: 460 },
  { key: 'signature', text: 'Lory & Brioche', charMs: 72, pauseAfterMs: 260 }
];

const DESTINATIONS = [
  {
    id: 'chamonix',
    name: 'Chamonix-Mont-Blanc',
    country: 'francia',
    badge: 'Francia',
    note: 'Vasche fumanti all’aperto ai piedi del ghiacciaio del Monte Bianco.'
  },
  {
    id: 'pre-saint-didier',
    name: 'Pré Saint Didier',
    country: 'italia',
    badge: 'Valle d’Aosta',
    note: 'Acque termali calde tra le nevi con vista incantevole sul Monte Bianco.'
  },
  {
    id: 'monte-bianco',
    name: 'Monte Bianco',
    country: 'italia',
    badge: 'Valle d’Aosta',
    note: 'Charme alpino tra legni profumati, camino e vapori avvolgenti.'
  },
  {
    id: 'bormio',
    name: 'Bormio · Bagni Vecchi & Nuovi',
    country: 'italia',
    badge: 'Valtellina',
    note: 'Grotte secolari e infinity pool sospesa nel silenzio delle Alpi.'
  },
  {
    id: 'dolomiti',
    name: 'Dolomiti',
    country: 'italia',
    badge: 'Val di Fassa',
    note: 'Sorgenti termali avvolte dalle vette dolomitiche tinte dal tramonto.'
  },
  {
    id: 'san-pellegrino',
    name: 'San Pellegrino',
    country: 'italia',
    badge: 'Bergamo',
    note: 'Affreschi liberty, colonnati storici e percorsi sensoriali senza tempo.'
  },
  {
    id: 'garda',
    name: 'Garda',
    country: 'italia',
    badge: 'Lago di Garda',
    note: 'Dimora rinascimentale immersa nella quiete delle colline del Garda.'
  },
  {
    id: 'salsomaggiore',
    name: 'Salsomaggiore',
    country: 'italia',
    badge: 'Emilia',
    note: 'Splendore Art Déco tra volte dorate e saloni storici a Palazzo Berzieri.'
  },
  {
    id: 'citta',
    name: 'Milano · Torino · Roma',
    country: 'italia',
    badge: 'Città d’Arte',
    note: 'Oasi segrete tra mura spagnole, palazzi d’epoca e pinete imperiali.'
  }
];

/* DOM refs */
const ambientCanvas = document.getElementById('ambient-canvas');
const soundToggleBtn = document.getElementById('sound-toggle');
const skipWritingBtn = document.getElementById('skip-writing-btn');

const envelopeStage = document.getElementById('envelope-stage');
const waxSealBtn = document.getElementById('wax-seal-btn');

const letterStage = document.getElementById('letter-stage');
const letterPaper = document.getElementById('letter-paper');
const letterBody = document.getElementById('letter-body');
const penWrap = document.getElementById('fountain-pen-wrap');
const fountainPen = document.getElementById('fountain-pen');
const penShadow = document.getElementById('pen-shadow');
const flourishSvg = document.getElementById('signature-flourish');
const flourishPath = document.getElementById('flourish-path');
const heartPath = document.getElementById('heart-path');
const heartFill = document.getElementById('heart-fill');
const flourishPaw = document.getElementById('flourish-paw');
const giftCtaBar = document.getElementById('gift-cta-bar');
const revealGiftBtn = document.getElementById('reveal-gift-btn');

const voucherStage = document.getElementById('voucher-stage');
const voucherCustodyNote = document.getElementById('voucher-custody-note');
const voucherCodeBox = document.getElementById('voucher-code-box');
const voucherCodeText = document.getElementById('voucher-code-text');
const voucherExpiryText = document.getElementById('voucher-expiry-text');
const copyCodeBtn = document.getElementById('copy-code-btn');
const destinationsGrid = document.getElementById('destinations-grid');
const destinationNote = document.getElementById('destination-note');
const filterTabs = Array.from(document.querySelectorAll('.filter-tab'));
const whatsappReplyBtn = document.getElementById('whatsapp-reply-btn');
const replayLetterBtn = document.getElementById('replay-letter-btn');

/* State */
let audioEnabled = true;
let isOpening = false;
let isWriting = false;
let skipRequested = false;
let writeRafId = 0;
let activeFilter = 'all';
let selectedDest = null;
let charRecords = [];
let flourishLen = 0;
let heartLen = 0;
let ambientBurst = 0;

/* ==========================================================================
   Sintetizzatore Audio Web (opzionale, sbloccato al clic sul sigillo)
   ========================================================================== */

class CozyAudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.scratchGain = null;
    this.scratchFilter = null;
    this.noiseBuffer = null;
    this.chimeTimer = 0;
    this.chimeStep = 0;
  }

  unlock() {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = audioEnabled ? 0.65 : 0;
        this.master.connect(this.ctx.destination);

        // Buffer di rumore rosa/bianco per carta e pennino
        const len = Math.floor(this.ctx.sampleRate * 1.5);
        this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        let b0 = 0;
        let b1 = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.996 * b0 + white * 0.045;
          b1 = 0.98 * b1 + white * 0.065;
          data[i] = (b0 + b1 + white * 0.25) * 0.65;
        }

        // Loop continuo per il fruscio del pennino su carta cotone
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.loop = true;

        this.scratchFilter = this.ctx.createBiquadFilter();
        this.scratchFilter.type = 'bandpass';
        this.scratchFilter.frequency.value = 2500;
        this.scratchFilter.Q.value = 1.9;

        this.scratchGain = this.ctx.createGain();
        this.scratchGain.gain.value = 0;

        src.connect(this.scratchFilter);
        this.scratchFilter.connect(this.scratchGain);
        this.scratchGain.connect(this.master);
        src.start();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {
      // Fallback silenzioso se audio non disponibile
    }
  }

  setEnabled(flag) {
    audioEnabled = flag;
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(flag ? 0.65 : 0, now, 0.08);
    if (!flag) this.setScratch(0, 0);
  }

  playWaxBreakAndPaper() {
    if (!this.ctx || !audioEnabled || !this.noiseBuffer) return;
    try {
      const now = this.ctx.currentTime;
      // Morbido clic secco di ceralacca
      const pop = this.ctx.createOscillator();
      const popGain = this.ctx.createGain();
      pop.type = 'triangle';
      pop.frequency.setValueAtTime(190, now);
      pop.frequency.exponentialRampToValueAtTime(62, now + 0.09);
      popGain.gain.setValueAtTime(0.28, now);
      popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      pop.connect(popGain);
      popGain.connect(this.master);
      pop.start(now);
      pop.stop(now + 0.12);

      // Fruscio della carta che si apre
      const rustle = this.ctx.createBufferSource();
      rustle.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900, now + 0.12);
      bp.frequency.exponentialRampToValueAtTime(1850, now + 0.72);
      bp.Q.value = 1.1;
      const rGain = this.ctx.createGain();
      rGain.gain.setValueAtTime(0.001, now + 0.1);
      rGain.gain.linearRampToValueAtTime(0.14, now + 0.34);
      rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      rustle.connect(bp);
      bp.connect(rGain);
      rGain.connect(this.master);
      rustle.start(now + 0.08);
      rustle.stop(now + 1.0);
    } catch {}
  }

  setScratch(intensity, speedNorm) {
    if (!this.ctx || !this.scratchGain || !this.scratchFilter) return;
    const now = this.ctx.currentTime;
    const target = audioEnabled ? Math.min(0.14, intensity * 0.13) : 0;
    this.scratchGain.gain.setTargetAtTime(target, now, 0.02);
    const freq = 2050 + Math.min(1, speedNorm) * 1550;
    this.scratchFilter.frequency.setTargetAtTime(freq, now, 0.03);
  }

  playMusicBoxNote(freq, delay = 0, duration = 1.8, volume = 0.06) {
    if (!this.ctx || !audioEnabled) return;
    try {
      const start = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      overtone.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      overtone.frequency.setValueAtTime(freq * 2, start);

      const og = this.ctx.createGain();
      og.gain.value = 0.18;

      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(volume, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, start + duration);

      osc.connect(g);
      overtone.connect(og);
      og.connect(g);
      g.connect(this.master);
      osc.start(start);
      overtone.start(start);
      osc.stop(start + duration + 0.05);
      overtone.stop(start + duration + 0.05);
    } catch {}
  }

  startGentleCarillon() {
    this.stopCarillon();
    const notes = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 783.99];
    this.chimeTimer = window.setInterval(() => {
      if (!audioEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const freq = notes[this.chimeStep % notes.length];
      this.playMusicBoxNote(freq, 0, 2.2, 0.036);
      this.chimeStep++;
    }, 1550);
  }

  stopCarillon() {
    if (this.chimeTimer) {
      clearInterval(this.chimeTimer);
      this.chimeTimer = 0;
    }
  }

  playRevealArpeggio() {
    this.unlock();
    const chord = [523.25, 659.25, 783.99, 987.77, 1046.5];
    chord.forEach((f, idx) => {
      this.playMusicBoxNote(f, idx * 0.09, 2.4, 0.055);
    });
  }
}

const audio = new CozyAudioEngine();

/* ==========================================================================
   Particelle d'atmosfera: brace dorata e neve leggera
   ========================================================================== */

function initAmbientCanvas() {
  const ctx = ambientCanvas.getContext('2d');
  if (!ctx) return;

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 0;
  let height = 0;
  const particles = [];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    ambientCanvas.width = Math.floor(width * dpr);
    ambientCanvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function makeParticle(isGold, spawnBottom = false) {
    return {
      x: Math.random() * width,
      y: spawnBottom ? height + Math.random() * 60 : Math.random() * height,
      r: isGold ? Math.random() * 2.1 + 0.8 : Math.random() * 2.2 + 0.7,
      vy: isGold ? -(Math.random() * 0.24 + 0.08) : Math.random() * 0.36 + 0.14,
      vx: (Math.random() - 0.5) * 0.24,
      phase: Math.random() * Math.PI * 2,
      alpha: isGold ? Math.random() * 0.52 + 0.2 : Math.random() * 0.32 + 0.12,
      gold: isGold
    };
  }

  resize();
  const count = width < 520 ? 34 : 58;
  for (let i = 0; i < count; i++) {
    particles.push(makeParticle(i % 2 === 0));
  }

  window.addEventListener('resize', resize, { passive: true });

  function draw() {
    ctx.clearRect(0, 0, width, height);

    if (ambientBurst > 0) {
      for (let i = 0; i < 3; i++) {
        particles.push({
          x: width * 0.5 + (Math.random() - 0.5) * 180,
          y: height * 0.55 + (Math.random() - 0.5) * 80,
          r: Math.random() * 2.6 + 1.1,
          vy: -(Math.random() * 1.4 + 0.5),
          vx: (Math.random() - 0.5) * 1.9,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.85,
          gold: true,
          burst: true,
          life: 1
        });
      }
      ambientBurst--;
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      if (!prefersReduced) {
        p.phase += 0.012;
        p.x += p.vx + Math.sin(p.phase) * 0.18;
        p.y += p.vy;
      }

      if (p.burst) {
        p.life -= 0.014;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
      } else {
        if (p.y < -12) Object.assign(p, makeParticle(true, true));
        if (p.y > height + 12) {
          p.y = -10;
          p.x = Math.random() * width;
        }
        if (p.x < -12) p.x = width + 10;
        if (p.x > width + 12) p.x = -10;
      }

      const a = p.burst ? p.alpha * p.life : p.alpha * (0.72 + Math.sin(p.phase * 1.7) * 0.28);
      if (p.gold) {
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.6);
        grad.addColorStop(0, `rgba(244, 214, 152, ${a.toFixed(3)})`);
        grad.addColorStop(0.5, `rgba(201, 164, 104, ${(a * 0.4).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(201, 164, 104, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(244, 240, 234, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    requestAnimationFrame(draw);
  }

  requestAnimationFrame(draw);
}

/* ==========================================================================
   Preparazione testo calligrafico senza reflow (layout pre-calcolato)
   ========================================================================== */

function buildLetterDOM() {
  charRecords = [];
  letterBody.setAttribute(
    'aria-label',
    LETTER_BLOCKS.map((b) => b.text).join(' ')
  );

  for (const block of LETTER_BLOCKS) {
    const el = letterBody.querySelector(`[data-block="${block.key}"]`);
    if (!el) continue;
    el.innerHTML = '';
    el.setAttribute('aria-hidden', 'true');

    const tokens = block.text.split(/(\s+)/);
    for (const token of tokens) {
      if (!token) continue;
      if (/^\s+$/.test(token)) {
        const spaceSpan = document.createElement('span');
        spaceSpan.className = 'ink-space';
        spaceSpan.textContent = ' ';
        el.appendChild(spaceSpan);
        charRecords.push({
          el: spaceSpan,
          ch: ' ',
          blockKey: block.key,
          isSpace: true,
          charMs: 82,
          pauseAfterMs: 0,
          xStart: 0,
          xEnd: 0,
          yBase: 0,
          height: 24,
          lineIdx: 0
        });
      } else {
        const wordSpan = document.createElement('span');
        wordSpan.className = 'word';
        for (const ch of token) {
          const chSpan = document.createElement('span');
          chSpan.className = 'ink-char';
          chSpan.textContent = ch;
          wordSpan.appendChild(chSpan);

          const isComma = ch === ',';
          const isPeriod = ch === '.';
          const pause = isComma ? 260 : isPeriod ? 340 : 0;

          charRecords.push({
            el: chSpan,
            ch,
            blockKey: block.key,
            isSpace: false,
            charMs: block.charMs + (/[A-Z&]/.test(ch) ? 24 : 0),
            pauseAfterMs: pause,
            xStart: 0,
            xEnd: 0,
            yBase: 0,
            height: 28,
            lineIdx: 0
          });
        }
        el.appendChild(wordSpan);
      }
    }

    if (charRecords.length > 0) {
      charRecords[charRecords.length - 1].pauseAfterMs += block.pauseAfterMs;
    }
  }

  // Inizializza lo svolazzo e il cuore finale disegnato a mano
  flourishLen = flourishPath.getTotalLength();
  flourishPath.style.strokeDasharray = `${flourishLen}`;
  flourishPath.style.strokeDashoffset = `${flourishLen}`;
  heartLen = heartPath.getTotalLength();
  heartPath.style.strokeDasharray = `${heartLen}`;
  heartPath.style.strokeDashoffset = `${heartLen}`;
  heartFill.style.opacity = '0';
  flourishPaw.style.opacity = '0';
}

function measureCharCoords() {
  const paperRect = letterPaper.getBoundingClientRect();
  if (paperRect.width === 0 || paperRect.height === 0) return;

  let lineIdx = 0;
  let prevTop = null;
  let prevBlock = null;

  for (let i = 0; i < charRecords.length; i++) {
    const rec = charRecords[i];
    const r = rec.el.getBoundingClientRect();
    const xStart = r.left - paperRect.left;
    const xEnd = r.right - paperRect.left;
    const height = Math.max(18, r.height);
    const yBase = r.top - paperRect.top + height * 0.68;

    if (prevTop !== null) {
      if (rec.blockKey !== prevBlock || r.top - prevTop > height * 0.55) {
        lineIdx++;
      }
    }

    rec.xStart = xStart;
    rec.xEnd = xEnd;
    rec.yBase = yBase;
    rec.height = height;
    rec.lineIdx = lineIdx;

    if (!rec.isSpace) {
      prevTop = r.top;
      prevBlock = rec.blockKey;
    }
  }
}

function setCharMask(el, progress) {
  if (progress >= 1) {
    el.style.opacity = '1';
    el.style.webkitMaskImage = 'none';
    el.style.maskImage = 'none';
    return;
  }
  const p = Math.max(0, Math.min(1, progress));
  const lead = p * 108;
  const tail = lead + 22;
  const mask = `linear-gradient(90deg, #000 ${lead.toFixed(1)}%, rgba(0,0,0,0) ${tail.toFixed(1)}%)`;
  el.style.opacity = '1';
  el.style.webkitMaskImage = mask;
  el.style.maskImage = mask;
}

function revealAllImmediately() {
  if (writeRafId) {
    cancelAnimationFrame(writeRafId);
    writeRafId = 0;
  }
  isWriting = false;
  skipWritingBtn.classList.add('hidden');
  audio.setScratch(0, 0);

  for (const rec of charRecords) {
    if (!rec.isSpace) {
      setCharMask(rec.el, 1);
      rec.el.classList.remove('is-wet');
    }
  }
  flourishPath.style.strokeDashoffset = '0';
  heartPath.style.strokeDashoffset = '0';
  heartFill.style.opacity = '1';
  flourishPaw.style.opacity = '1';
  penWrap.classList.remove('is-visible');
  giftCtaBar.classList.add('is-visible');
}

function positionPen(x, y, lift = 0, angleDelta = 0) {
  const lx = x;
  const ly = y - lift * 14;
  penWrap.style.transform = `translate3d(${lx.toFixed(2)}px, ${ly.toFixed(2)}px, 0)`;

  const isSmall = window.innerWidth <= 440;
  const baseScale = isSmall ? 0.76 : 0.92;
  const s = baseScale * (1 + lift * 0.055);
  fountainPen.style.transform = `rotate(${angleDelta.toFixed(2)}deg) scale(${s.toFixed(3)})`;

  const shOffset = 10 + lift * 18;
  penShadow.style.transform = `rotate(-41deg) translate(${(20 + shOffset).toFixed(1)}px, ${(14 + shOffset * 0.65).toFixed(1)}px) scale(${(1 + lift * 0.14).toFixed(3)})`;
  penShadow.style.opacity = `${Math.max(0.28, 0.72 - lift * 0.34).toFixed(2)}`;
}

function keepPenInView(paperY) {
  const rect = letterPaper.getBoundingClientRect();
  const absY = rect.top + paperY;
  const vh = window.innerHeight;
  if (absY > vh * 0.76 || absY < 96) {
    const targetTop = Math.max(0, window.scrollY + absY - vh * 0.46);
    window.scrollTo({ top: targetTop, behavior: 'smooth' });
  }
}

/* Costruisce la sequenza temporale con pause naturali e sollevamenti tra righe */
function buildTimeline() {
  const segments = [];
  let cursor = 0;
  let lastEnd = null;
  let lastLine = -1;

  for (let i = 0; i < charRecords.length; i++) {
    const rec = charRecords[i];

    // Se cambia riga o paragrafo, aggiunge un arco elegante di sollevamento penna
    if (!rec.isSpace && lastEnd && rec.lineIdx !== lastLine) {
      const travelDur = Math.min(620, Math.max(360, 290 + Math.hypot(rec.xStart - lastEnd.x, rec.yBase - lastEnd.y) * 0.45));
      segments.push({
        type: 'lift',
        start: cursor,
        end: cursor + travelDur,
        fromX: lastEnd.x,
        fromY: lastEnd.y,
        toX: rec.xStart,
        toY: rec.yBase,
        lineIdx: rec.lineIdx
      });
      cursor += travelDur;
    }

    const start = cursor;
    const end = cursor + rec.charMs;

    segments.push({
      type: rec.isSpace ? 'space' : 'char',
      rec,
      start,
      end,
      fromX: rec.isSpace && lastEnd ? lastEnd.x : rec.xStart,
      fromY: rec.isSpace && lastEnd ? lastEnd.y : rec.yBase,
      toX: rec.xEnd,
      toY: rec.yBase
    });
    cursor = end;

    if (!rec.isSpace) {
      lastEnd = { x: rec.xEnd, y: rec.yBase };
      lastLine = rec.lineIdx;
    }

    if (rec.pauseAfterMs > 0) {
      segments.push({
        type: 'pause',
        start: cursor,
        end: cursor + rec.pauseAfterMs,
        x: lastEnd ? lastEnd.x : rec.xEnd,
        y: lastEnd ? lastEnd.y : rec.yBase
      });
      cursor += rec.pauseAfterMs;
    }
  }

  // Segmento finale per tracciare lo svolazzo calligrafico sotto "Lory & Brioche"
  const fRect = flourishSvg.getBoundingClientRect();
  const pRect = letterPaper.getBoundingClientRect();
  const vb = flourishSvg.viewBox.baseVal;
  const scaleX = fRect.width / vb.width;
  const scaleY = fRect.height / vb.height;
  const fOriginX = fRect.left - pRect.left;
  const fOriginY = fRect.top - pRect.top;
  const startPt = flourishPath.getPointAtLength(0);
  const fStartX = fOriginX + startPt.x * scaleX;
  const fStartY = fOriginY + startPt.y * scaleY;

  if (lastEnd) {
    segments.push({
      type: 'lift',
      start: cursor,
      end: cursor + 340,
      fromX: lastEnd.x,
      fromY: lastEnd.y,
      toX: fStartX,
      toY: fStartY,
      lineIdx: lastLine + 1
    });
    cursor += 340;
  }

  segments.push({
    type: 'flourish',
    start: cursor,
    end: cursor + 680,
    fOriginX,
    fOriginY,
    scaleX,
    scaleY
  });
  cursor += 680;

  const fEndPt = flourishPath.getPointAtLength(flourishLen);
  const fEndX = fOriginX + fEndPt.x * scaleX;
  const fEndY = fOriginY + fEndPt.y * scaleY;
  const hStartPt = heartPath.getPointAtLength(0);
  const hStartX = fOriginX + hStartPt.x * scaleX;
  const hStartY = fOriginY + hStartPt.y * scaleY;

  segments.push({
    type: 'lift',
    start: cursor,
    end: cursor + 300,
    fromX: fEndX,
    fromY: fEndY,
    toX: hStartX,
    toY: hStartY,
    lineIdx: lastLine + 2
  });
  cursor += 300;

  segments.push({
    type: 'heart',
    start: cursor,
    end: cursor + 1450,
    fOriginX,
    fOriginY,
    scaleX,
    scaleY
  });
  cursor += 1450;

  return { segments, totalMs: cursor };
}

function startHandwriting() {
  if (skipRequested) {
    revealAllImmediately();
    return;
  }

  measureCharCoords();
  const { segments, totalMs } = buildTimeline();

  isWriting = true;
  skipWritingBtn.classList.remove('hidden');

  const firstVisible = charRecords.find((r) => !r.isSpace);
  if (firstVisible) {
    positionPen(firstVisible.xStart, firstVisible.yBase, 0.35, -2);
    penWrap.classList.add('is-visible');
  }

  let segIdx = 0;
  let lastScrolledLine = -1;
  let startTs = null;
  let prevX = firstVisible ? firstVisible.xStart : 0;
  let prevY = firstVisible ? firstVisible.yBase : 0;

  const step = (ts) => {
    if (skipRequested) {
      revealAllImmediately();
      return;
    }

    if (startTs === null) startTs = ts;
    const elapsed = ts - startTs;

    while (segIdx < segments.length && elapsed > segments[segIdx].end) {
      const finished = segments[segIdx];
      if (finished.type === 'char') {
        setCharMask(finished.rec.el, 1);
        const target = finished.rec.el;
        target.classList.add('is-wet');
        window.setTimeout(() => target.classList.remove('is-wet'), 950);
      } else if (finished.type === 'flourish') {
        flourishPath.style.strokeDashoffset = '0';
      } else if (finished.type === 'heart') {
        heartPath.style.strokeDashoffset = '0';
        heartFill.style.opacity = '1';
        flourishPaw.style.opacity = '1';
      }
      segIdx++;
    }

    if (elapsed >= totalMs || segIdx >= segments.length) {
      isWriting = false;
      skipWritingBtn.classList.add('hidden');
      audio.setScratch(0, 0);
      flourishPath.style.strokeDashoffset = '0';
      heartPath.style.strokeDashoffset = '0';
      heartFill.style.opacity = '1';
      flourishPaw.style.opacity = '1';

      // Sollevamento e dissolvenza finale della stilografica
      positionPen(prevX + 18, prevY - 12, 1.0, 6);
      window.setTimeout(() => {
        penWrap.classList.remove('is-visible');
        giftCtaBar.classList.add('is-visible');
        ambientBurst = 10;
      }, 360);
      return;
    }

    const seg = segments[segIdx];
    const t = Math.max(0, Math.min(1, (elapsed - seg.start) / Math.max(1, seg.end - seg.start)));
    let nx = prevX;
    let ny = prevY;
    let lift = 0;
    let angle = 0;
    let scratch = 0;

    if (seg.type === 'char') {
      const ch = seg.rec.ch;
      const isAsc = /[bdfhkltA-Z&]/.test(ch);
      const isDesc = /[gpqyj]/.test(ch);
      const amp = isAsc ? 8.5 : isDesc ? 7.2 : 4.2;
      const wave = isDesc
        ? Math.sin(t * Math.PI * 1.6) * amp
        : -Math.abs(Math.sin(t * Math.PI * 2.1)) * amp;

      nx = seg.fromX + (seg.toX - seg.fromX) * t;
      ny = seg.fromY + wave;
      angle = Math.sin(t * Math.PI * 2) * 2.4;
      scratch = 0.72;

      setCharMask(seg.rec.el, t);
      seg.rec.el.classList.add('is-wet');
      if (seg.rec.lineIdx !== lastScrolledLine) {
        lastScrolledLine = seg.rec.lineIdx;
        keepPenInView(seg.fromY);
      }
    } else if (seg.type === 'space') {
      const ease = t * (2 - t);
      nx = seg.fromX + (seg.toX - seg.fromX) * ease;
      ny = seg.fromY - Math.sin(t * Math.PI) * 5;
      lift = Math.sin(t * Math.PI) * 0.25;
      angle = -1.2;
      scratch = 0;
    } else if (seg.type === 'lift') {
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      nx = seg.fromX + (seg.toX - seg.fromX) * ease;
      ny = seg.fromY + (seg.toY - seg.fromY) * ease;
      lift = Math.sin(t * Math.PI) * 0.92;
      angle = -3.8 * lift;
      scratch = 0;
      keepPenInView(seg.toY);
    } else if (seg.type === 'pause') {
      nx = seg.x;
      ny = seg.y;
      lift = 0.22 * Math.sin(t * Math.PI);
      angle = -0.8;
      scratch = 0;
    } else if (seg.type === 'flourish') {
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const dist = ease * flourishLen;
      flourishPath.style.strokeDashoffset = `${Math.max(0, flourishLen - dist).toFixed(2)}`;
      const pt = flourishPath.getPointAtLength(dist);
      nx = seg.fOriginX + pt.x * seg.scaleX;
      ny = seg.fOriginY + pt.y * seg.scaleY;
      angle = Math.sin(t * Math.PI * 3) * 2.2;
      scratch = 0.58;
    } else if (seg.type === 'heart') {
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const dist = ease * heartLen;
      heartPath.style.strokeDashoffset = `${Math.max(0, heartLen - dist).toFixed(2)}`;
      const pt = heartPath.getPointAtLength(dist);
      nx = seg.fOriginX + pt.x * seg.scaleX;
      ny = seg.fOriginY + pt.y * seg.scaleY;
      angle = Math.sin(t * Math.PI * 2) * 3.5;
      scratch = 0.7;
      keepPenInView(ny);
      if (ease > 0.92) {
        heartFill.style.opacity = '1';
        flourishPaw.style.opacity = '1';
      }
    }

    const speedNorm = Math.min(1, Math.hypot(nx - prevX, ny - prevY) / 9);
    audio.setScratch(scratch, speedNorm);
    positionPen(nx, ny, lift, angle);

    prevX = nx;
    prevY = ny;
    writeRafId = requestAnimationFrame(step);
  };

  writeRafId = requestAnimationFrame(step);
}

/* ==========================================================================
   Transizioni fra scene
   ========================================================================== */

async function waitFontsReady() {
  if (document.fonts && document.fonts.ready) {
    await Promise.race([
      document.fonts.ready,
      new Promise((resolve) => window.setTimeout(resolve, 2000))
    ]);
  }
}

async function openEnvelopeAndWrite() {
  if (isOpening) return;
  isOpening = true;
  skipRequested = false;

  audio.unlock();
  audio.playWaxBreakAndPaper();
  ambientBurst = 8;

  envelopeStage.classList.add('is-opening');
  audio.startGentleCarillon();

  await waitFontsReady();

  // Attende l'apertura della falda e l'uscita del foglio
  await new Promise((resolve) => window.setTimeout(resolve, 1480));

  envelopeStage.classList.remove('is-active');
  envelopeStage.classList.remove('is-opening');
  letterStage.classList.add('is-active');
  window.scrollTo({ top: 0, behavior: 'auto' });

  // Attende la fine della transizione di scala del foglio prima di misurare i caratteri
  await new Promise((resolve) => window.setTimeout(resolve, 920));
  startHandwriting();
}

function showVoucher() {
  audio.playRevealArpeggio();
  ambientBurst = 14;
  letterStage.classList.remove('is-active');
  voucherStage.classList.add('is-active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function replayFromBeginning() {
  if (writeRafId) {
    cancelAnimationFrame(writeRafId);
    writeRafId = 0;
  }
  audio.setScratch(0, 0);
  isOpening = false;
  isWriting = false;
  skipRequested = false;

  giftCtaBar.classList.remove('is-visible');
  penWrap.classList.remove('is-visible');
  skipWritingBtn.classList.add('hidden');
  voucherStage.classList.remove('is-active');
  letterStage.classList.remove('is-active');
  envelopeStage.classList.add('is-active');

  buildLetterDOM();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ==========================================================================
   Buono QC Terme: codice opzionale e selettore destinazioni
   ========================================================================== */

function setupOptionalVoucherCode() {
  const code = params.get('codice') || params.get('code');
  const expiry = params.get('scadenza');
  if (!code || !code.trim()) return;

  voucherCodeText.textContent = code.trim();
  voucherCodeBox.classList.remove('hidden');
  if (voucherCustodyNote) voucherCustodyNote.classList.add('hidden');

  if (expiry && expiry.trim()) {
    voucherExpiryText.textContent = `Valido fino al ${expiry.trim()}`;
    voucherExpiryText.classList.remove('hidden');
  }

  copyCodeBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.trim());
      copyCodeBtn.textContent = 'Copiato ✓';
      window.setTimeout(() => {
        copyCodeBtn.textContent = 'Copia';
      }, 2000);
    } catch {
      copyCodeBtn.textContent = 'Seleziona';
    }
  });
}

function updateWhatsAppReplyLink() {
  const baseMessage = selectedDest
    ? `Buon Natale Amour! Ho appena aperto la tua lettera e il regalo QC Terme… è stupendo! Che ne dici se andiamo a ${selectedDest.name}? Ti amo!`
    : `Buon Natale Amour! Ho appena aperto la tua lettera e il regalo QC Terme… è stupendo! Ti amo!`;
  whatsappReplyBtn.href = `https://wa.me/?text=${encodeURIComponent(baseMessage)}`;
}

function renderDestinations() {
  destinationsGrid.innerHTML = '';
  const visible = DESTINATIONS.filter((d) => activeFilter === 'all' || d.country === activeFilter);

  for (const dest of visible) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = `dest-${dest.id}`;
    btn.className = 'dest-chip';
    if (selectedDest && selectedDest.id === dest.id) {
      btn.classList.add('is-selected');
    }

    const nameSpan = document.createElement('span');
    nameSpan.textContent = dest.name;
    btn.appendChild(nameSpan);

    const badgeSpan = document.createElement('span');
    badgeSpan.className = 'dest-tag';
    badgeSpan.textContent = dest.badge;
    btn.appendChild(badgeSpan);

    btn.addEventListener('click', () => {
      selectedDest = dest;
      audio.unlock();
      audio.playMusicBoxNote(783.99, 0, 1.3, 0.04);
      destinationNote.textContent = `${dest.name} — ${dest.note}`;
      renderDestinations();
      updateWhatsAppReplyLink();
    });

    destinationsGrid.appendChild(btn);
  }
}

/* ==========================================================================
   Event listeners e avvio
   ========================================================================== */

soundToggleBtn.addEventListener('click', () => {
  audio.unlock();
  const next = !audioEnabled;
  audio.setEnabled(next);
  soundToggleBtn.setAttribute('aria-pressed', String(next));
  soundToggleBtn.querySelector('.sound-on').classList.toggle('hidden', !next);
  soundToggleBtn.querySelector('.sound-off').classList.toggle('hidden', next);
});

skipWritingBtn.addEventListener('click', () => {
  skipRequested = true;
  revealAllImmediately();
});

waxSealBtn.addEventListener('click', openEnvelopeAndWrite);
revealGiftBtn.addEventListener('click', showVoucher);
replayLetterBtn.addEventListener('click', replayFromBeginning);

for (const tab of filterTabs) {
  tab.addEventListener('click', () => {
    activeFilter = tab.dataset.filter || 'all';
    for (const t of filterTabs) {
      const isCurrent = t === tab;
      t.classList.toggle('is-active', isCurrent);
      t.setAttribute('aria-selected', String(isCurrent));
    }
    renderDestinations();
  });
}

window.addEventListener(
  'resize',
  () => {
    if (letterStage.classList.contains('is-active')) {
      measureCharCoords();
    }
  },
  { passive: true }
);

// Init (con chiusura automatica dopo 5 giorni dalla consegna del 25 dicembre)
const EXPIRES_AT_MS = new Date('2026-12-31T00:00:00+01:00').getTime();
if (Date.now() > EXPIRES_AT_MS && params.get('preview') !== '1') {
  const shell = document.getElementById('app-shell');
  if (shell) {
    shell.innerHTML =
      '<div style="text-align:center;padding:32px;font-family:var(--font-serif);color:var(--gold-light);"><p style="font-size:1.5rem;font-style:italic;">Questa lettera di Natale si è chiusa ✨</p></div>';
  }
} else {
  initAmbientCanvas();
  buildLetterDOM();
  setupOptionalVoucherCode();
  renderDestinations();
  updateWhatsAppReplyLink();
}
