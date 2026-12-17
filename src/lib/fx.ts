// Konfetti, Emoji-Explosionen und Bildschirmwackeln auf einer Leinwand über allem.

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  size: number;
  color: string;
  emoji?: string;
  life: number;
}

const COLORS = ['#ff4d6d', '#ffd60a', '#2ec4b6', '#3a86ff', '#8338ec', '#ff9f1c', '#06d6a0', '#ff70a6'];
let canvas: HTMLCanvasElement | null = null;
let g: CanvasRenderingContext2D | null = null;
const parts: Particle[] = [];
let running = false;

export function attachFx(c: HTMLCanvasElement) {
  canvas = c;
  g = c.getContext('2d');
  const resize = () => {
    const dpr = window.devicePixelRatio || 1;
    c.width = innerWidth * dpr;
    c.height = innerHeight * dpr;
    g?.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  addEventListener('resize', resize);
}

function loop() {
  if (!g || !canvas) return;
  g.clearRect(0, 0, innerWidth, innerHeight);
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.vy += 0.25;
    p.vx *= 0.99;
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vr;
    p.life--;
    if (p.life <= 0 || p.y > innerHeight + 50) {
      parts.splice(i, 1);
      continue;
    }
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.rot);
    g.globalAlpha = Math.min(1, p.life / 30);
    if (p.emoji) {
      g.font = `${p.size}px system-ui`;
      g.textAlign = 'center';
      g.fillText(p.emoji, 0, 0);
    } else {
      g.fillStyle = p.color;
      g.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    }
    g.restore();
  }
  if (parts.length) requestAnimationFrame(loop);
  else running = false;
}

function start() {
  if (!running) {
    running = true;
    requestAnimationFrame(loop);
  }
}

export function confetti(x = innerWidth / 2, y = innerHeight / 2, count = 60, power = 12) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = Math.random() * power;
    parts.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - power * 0.6,
      rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 0.4,
      size: 8 + Math.random() * 8,
      color: COLORS[i % COLORS.length],
      life: 90 + Math.random() * 60,
    });
  }
  start();
}

export function emojiBurst(emojis: string[], x = innerWidth / 2, y = innerHeight / 2, count = 24, power = 16) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 4 + Math.random() * power;
    parts.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 8,
      rot: 0,
      vr: (Math.random() - 0.5) * 0.2,
      size: 28 + Math.random() * 28,
      color: '',
      emoji: emojis[i % emojis.length],
      life: 100 + Math.random() * 40,
    });
  }
  start();
}

export function rain(emojis: string[], count = 40) {
  for (let i = 0; i < count; i++) {
    parts.push({
      x: Math.random() * innerWidth,
      y: -40 - Math.random() * innerHeight * 0.6,
      vx: (Math.random() - 0.5) * 2,
      vy: 2 + Math.random() * 4,
      rot: 0,
      vr: (Math.random() - 0.5) * 0.1,
      size: 30 + Math.random() * 30,
      color: '',
      emoji: emojis[i % emojis.length],
      life: 220,
    });
  }
  start();
}

export function shake(strength: 'klein' | 'gross' = 'klein') {
  const el = document.getElementById('app');
  if (!el) return;
  const cls = strength === 'gross' ? 'shake-big' : 'shake';
  el.classList.remove('shake', 'shake-big');
  void el.offsetWidth;
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), 600);
}
