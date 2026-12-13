/**
 * Procedural Painterly Textures & Crisp Editorial Folklore Cards (Canvas2D -> Three.js)
 * Series: "Legenda Orang Bunian: Kampung di Balik Kabut" (Part 1 & Part 2)
 *
 * Strictly deterministic (zero Math.random()). Every editorial card renders crisp,
 * real Indonesian text & bespoke Moody Editorial 2D art with high legibility.
 */
import * as THREE from "three";
import {
  clamp01,
  createCanvas2D,
  easeOutCubic,
  finalizeCanvasTexture,
  hash2,
  lerp,
  smoothstep,
} from "../../../lib/editorial25d";

export interface DynamicCanvasBundle {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
}

export const makeDynamicCanvas = (w: number, h: number): DynamicCanvasBundle => {
  const [canvas, ctx] = createCanvas2D(w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return { canvas, ctx, tex };
};

// ---------------------------------------------------------------------------
// 1. Reusable Environment Textures
// ---------------------------------------------------------------------------

export const makeRadialGlowTex = (rgb: string, size = 256): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(size, size);
  const r = size * 0.5;
  const grad = g.createRadialGradient(r, r, 1, r, r, r);
  grad.addColorStop(0, `rgba(${rgb}, 1)`);
  grad.addColorStop(0.45, `rgba(${rgb}, 0.36)`);
  grad.addColorStop(1, `rgba(${rgb}, 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return finalizeCanvasTexture(c);
};

export const makeLightBeamTex = (rgb: string, w = 256, h = 512): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(w, h);
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, `rgba(${rgb}, 0.42)`);
  grad.addColorStop(0.55, `rgba(${rgb}, 0.14)`);
  grad.addColorStop(1, `rgba(${rgb}, 0)`);
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(w * 0.34, 0);
  g.lineTo(w * 0.66, 0);
  g.lineTo(w * 0.96, h);
  g.lineTo(w * 0.04, h);
  g.closePath();
  g.fill();
  return finalizeCanvasTexture(c);
};

export const makeMistBandTex = (rgb = "116, 98, 152", w = 512, h = 256): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(w, h);
  for (let i = 0; i < 18; i++) {
    const cx = (0.1 + hash2(i, 1.7) * 0.8) * w;
    const cy = (0.28 + hash2(i, 3.1) * 0.48) * h;
    const rx = (0.18 + hash2(i, 5.3) * 0.24) * w;
    const grad = g.createRadialGradient(cx, cy, 4, cx, cy, rx);
    grad.addColorStop(0, `rgba(${rgb}, 0.28)`);
    grad.addColorStop(0.55, `rgba(${rgb}, 0.12)`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  }
  return finalizeCanvasTexture(c);
};

export const makeTwilightSkyTex = (purpleShift = 0): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(512, 768);
  const grad = g.createLinearGradient(0, 0, 0, 768);
  if (purpleShift > 0.5) {
    grad.addColorStop(0, "#120D24");
    grad.addColorStop(0.38, "#291B45");
    grad.addColorStop(0.68, "#4A2C59");
    grad.addColorStop(0.88, "#6E435A");
    grad.addColorStop(1, "#2A1F35");
  } else {
    grad.addColorStop(0, "#0F1324");
    grad.addColorStop(0.38, "#1E213C");
    grad.addColorStop(0.68, "#3B2D4D");
    grad.addColorStop(0.86, "#7A4C47");
    grad.addColorStop(1, "#231E2D");
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 768);

  // Layered hazy Sumatra mountain ridges
  const layers = [
    { y: 500, amp: 52, col: "#1C1A2E" },
    { y: 565, amp: 40, col: "#151626" },
    { y: 635, amp: 28, col: "#10121E" },
  ];
  layers.forEach((L, idx) => {
    g.fillStyle = L.col;
    g.beginPath();
    g.moveTo(0, 768);
    for (let x = 0; x <= 512; x += 16) {
      const y = L.y + Math.sin(x * 0.014 + idx * 2.1) * L.amp + Math.cos(x * 0.032 + idx) * (L.amp * 0.35);
      g.lineTo(x, y);
    }
    g.lineTo(512, 768);
    g.closePath();
    g.fill();
  });

  // Soft stars high in twilight zenith
  for (let i = 0; i < 32; i++) {
    const sx = hash2(i, 2.2) * 512;
    const sy = hash2(i, 4.4) * 260;
    const sr = 0.8 + hash2(i, 6.6) * 1.4;
    g.fillStyle = `rgba(235, 228, 250, ${0.22 + hash2(i, 8.1) * 0.4})`;
    g.beginPath();
    g.arc(sx, sy, sr, 0, Math.PI * 2);
    g.fill();
  }
  return finalizeCanvasTexture(c);
};

export const makeColdMorningSkyTex = (): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(512, 768);
  const grad = g.createLinearGradient(0, 0, 0, 768);
  grad.addColorStop(0, "#2C4663");
  grad.addColorStop(0.35, "#5A7D9B");
  grad.addColorStop(0.68, "#94B3C8");
  grad.addColorStop(0.88, "#C7D8E2");
  grad.addColorStop(1, "#7F99AE");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 768);

  const ridges = [
    { y: 505, amp: 48, col: "#536F85" },
    { y: 575, amp: 36, col: "#3D586B" },
    { y: 645, amp: 26, col: "#2A404F" },
  ];
  ridges.forEach((L, idx) => {
    g.fillStyle = L.col;
    g.beginPath();
    g.moveTo(0, 768);
    for (let x = 0; x <= 512; x += 16) {
      const y = L.y + Math.sin(x * 0.013 + idx * 1.8) * L.amp + Math.cos(x * 0.029 + idx) * (L.amp * 0.3);
      g.lineTo(x, y);
    }
    g.lineTo(512, 768);
    g.closePath();
    g.fill();
  });
  return finalizeCanvasTexture(c);
};

export const makeForestTrailTex = (morning = false): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(512, 512);
  g.fillStyle = morning ? "#354944" : "#1D2426";
  g.fillRect(0, 0, 512, 512);
  // Central dirt trail
  const trailGrad = g.createLinearGradient(120, 0, 392, 0);
  trailGrad.addColorStop(0, "rgba(0,0,0,0)");
  trailGrad.addColorStop(0.22, morning ? "#5E574D" : "#352F2C");
  trailGrad.addColorStop(0.5, morning ? "#70665A" : "#443B35");
  trailGrad.addColorStop(0.78, morning ? "#5E574D" : "#352F2C");
  trailGrad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = trailGrad;
  g.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 120; i++) {
    const x = hash2(i, 1.3) * 512;
    const y = hash2(i, 2.9) * 512;
    const r = 4 + hash2(i, 4.7) * 14;
    g.fillStyle = i % 3 === 0
      ? (morning ? "rgba(44, 72, 52, 0.35)" : "rgba(22, 42, 34, 0.42)")
      : "rgba(18, 16, 15, 0.25)";
    g.beginPath();
    g.ellipse(x, y, r, r * 0.55, hash2(i, 7.1) * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  return finalizeCanvasTexture(c, 2, 3, true);
};

export const makeWoodPlankTex = (warm = true): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(512, 512);
  g.fillStyle = warm ? "#422C1F" : "#2A2422";
  g.fillRect(0, 0, 512, 512);
  const plankCount = 8;
  const pw = 512 / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const shade = (hash2(i, 2.1) - 0.5) * 16;
    g.fillStyle = warm
      ? `rgb(${Math.round(74 + shade)}, ${Math.round(48 + shade * 0.7)}, ${Math.round(33 + shade * 0.5)})`
      : `rgb(${Math.round(48 + shade)}, ${Math.round(44 + shade * 0.8)}, ${Math.round(42 + shade * 0.7)})`;
    g.fillRect(i * pw + 2, 0, pw - 4, 512);
    g.strokeStyle = "rgba(14, 10, 8, 0.78)";
    g.lineWidth = 3;
    g.strokeRect(i * pw + 1, 0, pw - 2, 512);
    for (let j = 0; j < 10; j++) {
      g.strokeStyle = "rgba(255, 224, 180, 0.06)";
      g.lineWidth = 1.5;
      const gx = i * pw + 6 + hash2(i * 11 + j, 3.3) * (pw - 12);
      g.beginPath();
      g.moveTo(gx, 0);
      g.bezierCurveTo(gx + 3, 180, gx - 3, 340, gx, 512);
      g.stroke();
    }
  }
  return finalizeCanvasTexture(c, 2, 3, true);
};

export const makePandanMatTex = (): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(512, 512);
  g.fillStyle = "#8C734B";
  g.fillRect(0, 0, 512, 512);
  const step = 24;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const even = ((x / step) + (y / step)) % 2 === 0;
      g.fillStyle = even ? "#9E8458" : "#7B633E";
      g.fillRect(x + 1, y + 1, step - 2, step - 2);
      g.strokeStyle = "rgba(38, 28, 16, 0.35)";
      g.lineWidth = 1;
      g.strokeRect(x, y, step, step);
    }
  }
  // Woven red-maroon traditional border trim
  g.strokeStyle = "#5B2528";
  g.lineWidth = 18;
  g.strokeRect(16, 16, 480, 480);
  g.strokeStyle = "#C9A14A";
  g.lineWidth = 4;
  g.strokeRect(28, 28, 456, 456);
  return finalizeCanvasTexture(c);
};

export const makeWovenBambooWallTex = (): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(512, 512);
  g.fillStyle = "#36251C";
  g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    for (let x = 0; x < 512; x += 32) {
      const alt = ((x + y) / 32) % 2 === 0;
      g.fillStyle = alt ? "#453022" : "#2D1F17";
      g.fillRect(x, y, 31, 31);
    }
  }
  // Carved timber pillars & dado rail
  g.fillStyle = "#221611";
  g.fillRect(0, 356, 512, 156);
  g.fillStyle = "#6E4D2D";
  g.fillRect(0, 346, 512, 14);
  return finalizeCanvasTexture(c, 2, 1, true);
};

export const makeAcousticRingTex = (color = "#F5C26B", size = 512): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  for (let i = 0; i < 3; i++) {
    const r = size * (0.24 + i * 0.11);
    g.strokeStyle = color;
    g.globalAlpha = 0.85 - i * 0.24;
    g.lineWidth = 9 - i * 2.5;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
  }
  g.globalAlpha = 1;
  return finalizeCanvasTexture(c);
};

// ---------------------------------------------------------------------------
// 2. Helper to draw clean framed editorial card chrome
// ---------------------------------------------------------------------------

function drawEditorialCardFrame(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  bgTop: string,
  bgBot: string,
  borderColor = "#D8A94E",
) {
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, bgTop);
  grad.addColorStop(1, bgBot);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);

  // Subtle vignette
  const vig = g.createRadialGradient(w * 0.5, h * 0.48, w * 0.15, w * 0.5, h * 0.5, w * 0.68);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(5,6,12,0.55)");
  g.fillStyle = vig;
  g.fillRect(0, 0, w, h);

  // Crisp double editorial border
  g.strokeStyle = borderColor;
  g.lineWidth = 4;
  g.strokeRect(22, 22, w - 44, h - 44);
  g.strokeStyle = "rgba(245, 220, 165, 0.28)";
  g.lineWidth = 1.5;
  g.strokeRect(32, 32, w - 64, h - 64);
}

// ---------------------------------------------------------------------------
// 3. Dynamic Bespoke Editorial Insert Cards (Part 1 & Part 2)
// ---------------------------------------------------------------------------

/** Part 1 S02: Macro curling golden samba dewa aroma wisps over dark twilight ferns */
export function drawSambaDewaAromaCard(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  u: number,
  sec: number,
) {
  drawEditorialCardFrame(g, w, h, "#161425", "#0E1619", "#E5A448");

  // Warm central ambient twilight lantern mist
  const glow = g.createRadialGradient(w * 0.5, h * 0.44, 15, w * 0.5, h * 0.44, w * 0.42);
  glow.addColorStop(0, "rgba(245, 184, 78, 0.48)");
  glow.addColorStop(0.5, "rgba(186, 114, 64, 0.18)");
  glow.addColorStop(1, "rgba(14, 18, 28, 0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);

  // Curling golden aroma ribbons rising & drifting smoothly
  for (let i = 0; i < 6; i++) {
    const baseX = w * (0.24 + i * 0.105);
    const phase = sec * 1.6 + i * 1.1;
    g.save();
    g.strokeStyle = i % 2 === 0 ? "rgba(248, 206, 118, 0.62)" : "rgba(232, 160, 74, 0.46)";
    g.lineWidth = 14 - (i % 3) * 3;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(baseX + Math.sin(phase) * 16, h * 0.86);
    g.bezierCurveTo(
      baseX - 48 + Math.sin(phase + 1.2) * 28,
      h * 0.62,
      baseX + 54 + Math.cos(phase + 0.8) * 30,
      h * 0.36,
      baseX + Math.sin(phase + 2.1) * 22,
      h * (0.16 - u * 0.04),
    );
    g.stroke();
    g.restore();
  }

  // Dark lush Sumatra tropical fern fronds framing left and right foreground
  const drawFern = (originX: number, dir: number, yBase: number, scale: number) => {
    g.save();
    g.translate(originX, yBase);
    g.rotate(dir * (0.38 + Math.sin(sec * 1.3 + yBase) * 0.04));
    g.strokeStyle = "#0E1C19";
    g.fillStyle = "#142B24";
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(dir * 120 * scale, -90 * scale, dir * 240 * scale, -155 * scale);
    g.stroke();
    for (let k = 1; k <= 9; k++) {
      const t = k / 10;
      const lx = dir * (240 * t) * scale;
      const ly = (-155 * t - Math.sin(t * Math.PI) * 18) * scale;
      const len = (54 - k * 3.5) * scale;
      g.beginPath();
      g.ellipse(lx, ly - 10, len, 11 * scale, dir * -0.55, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.beginPath();
      g.ellipse(lx + dir * 8, ly + 12, len * 0.85, 10 * scale, dir * 0.35, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.restore();
  };
  drawFern(20, 1, h * 0.92, 1.15);
  drawFern(w - 20, -1, h * 0.90, 1.12);
  drawFern(30, 1, h * 0.66, 0.82);
  drawFern(w - 30, -1, h * 0.68, 0.82);

  // Floating warm spice/ember motes
  for (let m = 0; m < 24; m++) {
    const mx = 80 + hash2(m, 1.9) * (w - 160) + Math.sin(sec * 1.4 + m) * 14;
    const my = ((h * 0.88 - ((sec * 42 + hash2(m, 3.7) * 520) % 520)) + h) % (h * 0.88);
    const r = 2.5 + hash2(m, 6.2) * 4.5;
    g.fillStyle = `rgba(255, 224, 148, ${0.4 + 0.35 * Math.sin(sec * 3 + m)})`;
    g.beginPath();
    g.arc(mx, my, r, 0, Math.PI * 2);
    g.fill();
  }

  // Subtle top editorial caption
  g.textAlign = "center";
  g.font = "800 24px 'Bahnschrift', 'Segoe UI', sans-serif";
  g.fillStyle = "#F5C26B";
  g.fillText("AROMA DI TENGAH RIMBA SENJA", w * 0.5, 76);
}

/** Part 1 S04: Folklore plaque card — SAMBA DEWA */
export function drawSambaDewaPlaqueCard(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  u: number,
  sec: number,
) {
  drawEditorialCardFrame(g, w, h, "#191524", "#12101A", "#E5B454");

  const pulse = 0.85 + 0.15 * Math.sin(sec * 3.1);
  const glow = g.createRadialGradient(w * 0.5, h * 0.44, 18, w * 0.5, h * 0.44, 240);
  glow.addColorStop(0, `rgba(235, 174, 72, ${0.34 * pulse})`);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);

  // Stylized brass hanging oil lantern icon at center-top
  const lx = w * 0.5;
  const ly = h * 0.31;
  g.strokeStyle = "#10121C";
  g.lineWidth = 4;
  // Chain
  g.beginPath();
  g.moveTo(lx, 46);
  g.lineTo(lx, ly - 74);
  g.strokeStyle = "#C99A42";
  g.stroke();
  // Lantern dome
  g.fillStyle = "#5B4323";
  g.strokeStyle = "#10121C";
  g.beginPath();
  g.moveTo(lx - 44, ly - 46);
  g.quadraticCurveTo(lx, ly - 84, lx + 44, ly - 46);
  g.closePath();
  g.fill();
  g.stroke();
  // Lantern glass body
  const glassGrad = g.createRadialGradient(lx, ly, 4, lx, ly, 44);
  glassGrad.addColorStop(0, "#FFF3C4");
  glassGrad.addColorStop(0.55, "#F2AE44");
  glassGrad.addColorStop(1, "#9B5620");
  g.fillStyle = glassGrad;
  g.beginPath();
  g.roundRect(lx - 34, ly - 46, 68, 92, 16);
  g.fill();
  g.stroke();
  // Flame
  g.fillStyle = "#FFF9E0";
  g.beginPath();
  g.ellipse(lx, ly + 4, 10, 20 + Math.sin(sec * 8) * 2, 0, 0, Math.PI * 2);
  g.fill();
  // Lantern base
  g.fillStyle = "#4A351B";
  g.beginPath();
  g.roundRect(lx - 42, ly + 44, 84, 18, 6);
  g.fill();
  g.stroke();

  // Crisp Indonesian folklore typography
  const reveal = easeOutCubic(smoothstep(0.05, 0.55, u));
  g.globalAlpha = 0.35 + 0.65 * reveal;
  g.textAlign = "center";
  g.fillStyle = "#C9A258";
  g.font = "700 24px 'Bahnschrift', 'Segoe UI', sans-serif";
  g.fillText("ISTILAH TRADISI LISAN MINANGKABAU", w * 0.5, h * 0.54);

  g.fillStyle = "#FAF2E2";
  g.font = "900 72px 'Bahnschrift', 'Segoe UI', sans-serif";
  g.fillText("SAMBA DEWA", w * 0.5, h * 0.66);

  // Ornamental divider
  g.fillStyle = "#E5B454";
  g.fillRect(w * 0.5 - 125 * reveal, h * 0.70, 250 * reveal, 4);

  g.fillStyle = "#DDD3C2";
  g.font = "600 26px 'Segoe UI', sans-serif";
  g.fillText("Aroma masakan harum di tepi rimba", w * 0.5, h * 0.78);
  g.fillText("pertanda tirai kabut Orang Bunian terbuka", w * 0.5, h * 0.83);
  g.globalAlpha = 1;
}

/** Part 1 S09 & Part 2 S16: Macro brass analog wristwatch stopped at 17:58 */
export function drawWatch1758Card(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  u: number,
  sec: number,
  mode: "twilight_stop" | "morning_still",
) {
  const isMorning = mode === "morning_still";
  drawEditorialCardFrame(
    g,
    w,
    h,
    isMorning ? "#203347" : "#1D152B",
    isMorning ? "#131F2E" : "#110D19",
    isMorning ? "#8CC5EA" : "#E5A448",
  );

  const cx = w * 0.5;
  const cy = h * 0.49;

  // Damar's dark slate-green field jacket cuff & wrist strap
  g.save();
  g.fillStyle = isMorning ? "#3A4E50" : "#243133";
  g.strokeStyle = "#0E1017";
  g.lineWidth = 5;
  g.fillRect(cx - 115, 36, 230, 165);
  g.strokeRect(cx - 115, 36, 230, 165);

  // Leather watch strap
  g.fillStyle = isMorning ? "#593F2F" : "#422C20";
  g.beginPath();
  g.roundRect(cx - 64, 150, 128, 480, 16);
  g.fill();
  g.stroke();
  // Strap stitching
  g.strokeStyle = "rgba(218, 184, 128, 0.45)";
  g.setLineDash([8, 8]);
  g.lineWidth = 2.5;
  g.strokeRect(cx - 52, 165, 104, 450);
  g.setLineDash([]);

  // Brass watch bezel
  g.fillStyle = isMorning ? "#C4A35E" : "#B88C3F";
  g.strokeStyle = "#0D0F16";
  g.lineWidth = 6;
  g.beginPath();
  g.arc(cx, cy, 174, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Crown knob on right
  g.fillStyle = "#A47B34";
  g.beginPath();
  g.roundRect(cx + 168, cy - 22, 26, 44, 6);
  g.fill();
  g.stroke();

  // Ivory watch dial
  const dialGrad = g.createRadialGradient(cx - 35, cy - 35, 12, cx, cy, 154);
  dialGrad.addColorStop(0, isMorning ? "#EAF1F5" : "#EFE5D1");
  dialGrad.addColorStop(1, isMorning ? "#B9CAD6" : "#C5B496");
  g.fillStyle = dialGrad;
  g.beginPath();
  g.arc(cx, cy, 152, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Hour & minute ticks
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const major = i % 5 === 0;
    const r0 = major ? 124 : 136;
    const r1 = 144;
    g.strokeStyle = "#1B1A1D";
    g.lineWidth = major ? 5 : 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    g.stroke();
  }

  // Dial numbers 12, 3, 6, 9
  g.fillStyle = "#19181D";
  g.font = "800 30px 'Georgia', serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("12", cx, cy - 102);
  g.fillText("3", cx + 102, cy);
  g.fillText("6", cx, cy + 104);
  g.fillText("9", cx - 102, cy);

  // Hour hand: 5:58 -> nearly 6
  const hourAngle = ((5 + 58 / 60) / 12) * Math.PI * 2 - Math.PI / 2;
  g.strokeStyle = "#16171C";
  g.lineWidth = 10;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(cx + Math.cos(hourAngle) * 82, cy + Math.sin(hourAngle) * 82);
  g.stroke();

  // Minute hand: 58 min
  const minAngle = (58 / 60) * Math.PI * 2 - Math.PI / 2;
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(cx + Math.cos(minAngle) * 118, cy + Math.sin(minAngle) * 118);
  g.stroke();

  // Second hand: in Part 1 ticks once then shudders and STOPS dead; in Part 2 frozen dead
  let secDeg = 0;
  if (!isMorning) {
    if (u < 0.34) {
      secDeg = lerp(-18, 0, easeOutCubic(u / 0.34));
    } else if (u < 0.44) {
      secDeg = Math.sin((u - 0.34) * Math.PI * 18) * 1.8 * (1 - (u - 0.34) / 0.1);
    } else {
      secDeg = 0;
    }
  }
  const secAngle = (secDeg * Math.PI) / 180 - Math.PI / 2;
  g.strokeStyle = "#C9353F";
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(cx - Math.cos(secAngle) * 24, cy - Math.sin(secAngle) * 24);
  g.lineTo(cx + Math.cos(secAngle) * 126, cy + Math.sin(secAngle) * 126);
  g.stroke();

  // Center pin
  g.fillStyle = "#B88C3F";
  g.beginPath();
  g.arc(cx, cy, 10, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#10121A";
  g.lineWidth = 3;
  g.stroke();

  // Diagonal crystal reflection sheen
  const sheen = Math.sin(sec * 1.4) * 14;
  g.fillStyle = isMorning ? "rgba(180, 224, 255, 0.18)" : "rgba(185, 138, 232, 0.16)";
  g.beginPath();
  g.ellipse(cx - 42 + sheen, cy - 48, 88, 34, -0.58, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Crisp bottom editorial timestamp callout
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.font = "900 44px 'Bahnschrift', 'Segoe UI', sans-serif";
  g.fillStyle = isMorning ? "#9AD4FA" : "#FF6B70";
  g.fillText(isMorning ? "TETAP MATI · 17:58" : "TERHENTI · 17:58", w * 0.5, h - 68);
}

/** Part 1 S13: Topographic trail map showing JURANG KOSONG */
export function drawTrailMapCard(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  u: number,
  sec: number,
) {
  drawEditorialCardFrame(g, w, h, "#1E222A", "#14171E", "#D6B15C");

  // Weathered parchment map sheet
  g.save();
  g.fillStyle = "#DDD1B8";
  g.strokeStyle = "#2A231A";
  g.lineWidth = 5;
  g.beginPath();
  g.roundRect(72, 74, w - 144, h - 148, 8);
  g.fill();
  g.stroke();

  // Topographic contour lines
  g.strokeStyle = "rgba(116, 89, 54, 0.45)";
  g.lineWidth = 2;
  for (let r = 0; r < 8; r++) {
    g.beginPath();
    g.ellipse(w * 0.56, h * 0.46, 54 + r * 36, 40 + r * 28, -0.28, 0, Math.PI * 2);
    g.stroke();
  }
  for (let r = 0; r < 5; r++) {
    g.beginPath();
    g.ellipse(w * 0.28, h * 0.72, 36 + r * 28, 28 + r * 20, 0.4, 0, Math.PI * 2);
    g.stroke();
  }

  // Fold crease shadow
  g.strokeStyle = "rgba(38, 30, 20, 0.24)";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(w * 0.5, 74);
  g.lineTo(w * 0.5, h - 74);
  g.stroke();

  // Dotted hiker trail
  g.strokeStyle = "#3A4E44";
  g.lineWidth = 5;
  g.setLineDash([12, 10]);
  g.beginPath();
  g.moveTo(130, h - 145);
  g.quadraticCurveTo(280, h * 0.62, w * 0.54, h * 0.46);
  g.stroke();
  g.setLineDash([]);

  // Animated crimson target circle around JURANG KOSONG
  const lock = easeOutCubic(smoothstep(0.18, 0.72, u));
  const rx = 128 - lock * 18;
  g.strokeStyle = "#C72E3B";
  g.lineWidth = 6;
  g.beginPath();
  g.arc(w * 0.55, h * 0.45, rx, 0, Math.PI * 2 * lock);
  g.stroke();

  // Red X mark
  g.beginPath();
  g.moveTo(w * 0.55 - 18, h * 0.45 - 18);
  g.lineTo(w * 0.55 + 18, h * 0.45 + 18);
  g.moveTo(w * 0.55 + 18, h * 0.45 - 18);
  g.lineTo(w * 0.55 - 18, h * 0.45 + 18);
  g.stroke();

  // Crisp Indonesian map labels
  g.textAlign = "center";
  g.fillStyle = "#2E251B";
  g.font = "700 22px 'Bahnschrift', sans-serif";
  g.fillText("PETA JALUR BUKIT RIMBA", w * 0.5, 126);

  g.fillStyle = "#B82230";
  g.font = "900 38px 'Bahnschrift', sans-serif";
  g.fillText("JURANG KOSONG", w * 0.55, h * 0.45 + 78);
  g.fillStyle = "#4A3A2B";
  g.font = "700 22px 'Segoe UI', sans-serif";
  g.fillText("Tidak ada pemukiman tercatat", w * 0.55, h * 0.45 + 112);

  // Small compass rose in top-left of parchment
  const cpx = 148;
  const cpy = 190;
  g.save();
  g.translate(cpx, cpy);
  g.rotate(Math.sin(sec * 1.7) * 0.08);
  g.strokeStyle = "#3A2C1D";
  g.lineWidth = 3;
  g.beginPath();
  g.arc(0, 0, 32, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = "#B82230";
  g.beginPath();
  g.moveTo(0, -26);
  g.lineTo(7, 0);
  g.lineTo(-7, 0);
  g.closePath();
  g.fill();
  g.fillStyle = "#2A2118";
  g.beginPath();
  g.moveTo(0, 26);
  g.lineTo(7, 0);
  g.lineTo(-7, 0);
  g.closePath();
  g.fill();
  g.restore();
  g.restore();
}

/** Part 1 S18 & Part 2 S02: Hammered brass talam tray with steaming meal (& optional frozen hand) */
export function drawTalamMealCard(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  u: number,
  sec: number,
  withFrozenHand: boolean,
) {
  drawEditorialCardFrame(
    g,
    w,
    h,
    withFrozenHand ? "#24141A" : "#221814",
    "#120D0C",
    withFrozenHand ? "#E85D68" : "#E5B454",
  );

  const cx = w * 0.5;
  const cy = h * 0.58;

  // Warm overhead lantern pool
  const pool = g.createRadialGradient(cx, cy - 20, 20, cx, cy, 300);
  pool.addColorStop(0, "rgba(248, 194, 92, 0.36)");
  pool.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = pool;
  g.fillRect(0, 0, w, h);

  // Dark teak low table edge
  g.fillStyle = "#322016";
  g.strokeStyle = "#100B08";
  g.lineWidth = 5;
  g.fillRect(46, cy - 30, w - 92, 260);
  g.strokeRect(46, cy - 30, w - 92, 260);

  // Hammered brass talam tray
  const trayGrad = g.createLinearGradient(cx - 250, cy - 90, cx + 250, cy + 90);
  trayGrad.addColorStop(0, "#B08234");
  trayGrad.addColorStop(0.5, "#F2CA6B");
  trayGrad.addColorStop(1, "#8A6121");
  g.fillStyle = trayGrad;
  g.strokeStyle = "#120E0B";
  g.lineWidth = 5;
  g.beginPath();
  g.ellipse(cx, cy + 16, 252, 114, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Inner tray lip
  g.fillStyle = "#C59743";
  g.beginPath();
  g.ellipse(cx, cy + 10, 218, 92, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Banana leaf liner
  g.fillStyle = "#2E5A36";
  g.beginPath();
  g.ellipse(cx, cy + 6, 178, 72, -0.05, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Warm golden rice mound (nasi kuning / hidangan hangat)
  const riceGrad = g.createRadialGradient(cx - 24, cy - 42, 10, cx, cy - 8, 110);
  riceGrad.addColorStop(0, "#F9DE86");
  riceGrad.addColorStop(1, "#C99636");
  g.fillStyle = riceGrad;
  g.beginPath();
  g.moveTo(cx - 96, cy + 12);
  g.quadraticCurveTo(cx, cy - 118, cx + 96, cy + 12);
  g.quadraticCurveTo(cx, cy + 36, cx - 96, cy + 12);
  g.closePath();
  g.fill();
  g.stroke();

  // Side spiced dishes in small brass bowls
  const bowls: Array<[number, number, string]> = [
    [cx - 128, cy + 28, "#8C3B2B"],
    [cx + 126, cy + 24, "#9A5B2C"],
  ];
  bowls.forEach(([bx, by, col]) => {
    g.fillStyle = "#4A321C";
    g.beginPath();
    g.ellipse(bx, by + 6, 46, 22, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = col;
    g.beginPath();
    g.ellipse(bx, by, 38, 16, 0, 0, Math.PI * 2);
    g.fill();
  });

  // Rising delicate steam tendrils
  for (let s = 0; s < 5; s++) {
    const sx = cx - 80 + s * 40;
    const ph = sec * 2.1 + s * 0.9;
    g.strokeStyle = "rgba(255, 240, 208, 0.38)";
    g.lineWidth = 7;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(sx, cy - 44);
    g.bezierCurveTo(
      sx - 20 + Math.sin(ph) * 14,
      cy - 125,
      sx + 20 + Math.cos(ph) * 14,
      cy - 200,
      sx + Math.sin(ph + 1) * 12,
      cy - 265,
    );
    g.stroke();
  }

  // Optional Damar's hand frozen rigid right above the brass tray (Part 2 S02)
  if (withFrozenHand) {
    const tremor = Math.sin(sec * 18) * (1 - smoothstep(0.3, 0.8, u)) * 2.2;
    const hy = lerp(cy - 165, cy - 185, easeOutCubic(u)) + tremor;
    g.save();
    // Sleeve & forearm entering from bottom-left
    g.fillStyle = "#2A393B";
    g.strokeStyle = "#0D1016";
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(32, h - 180);
    g.lineTo(220, hy + 46);
    g.lineTo(255, hy - 22);
    g.lineTo(44, h - 275);
    g.closePath();
    g.fill();
    g.stroke();

    // Brass watch glint on cuff
    g.fillStyle = "#C89B45";
    g.beginPath();
    g.ellipse(215, hy + 10, 22, 34, -0.45, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // Editorial structured hand halted mid-reach
    g.fillStyle = "#D4AE90";
    g.beginPath();
    g.moveTo(232, hy - 14);
    g.quadraticCurveTo(295, hy - 36, 365, hy - 12);
    g.quadraticCurveTo(395, hy + 2, 382, hy + 18);
    g.quadraticCurveTo(352, hy + 24, 326, hy + 18);
    g.quadraticCurveTo(366, hy + 30, 355, hy + 46);
    g.quadraticCurveTo(318, hy + 48, 286, hy + 40);
    g.quadraticCurveTo(252, hy + 52, 220, hy + 42);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();

    g.textAlign = "center";
    g.font = "800 28px 'Bahnschrift', sans-serif";
    g.fillStyle = "#FF6B70";
    g.fillText("PANTANGAN RIMBA · JANGAN DISENTUH", w * 0.5, 86);
  }
}

/** Part 2 S05: SHOWSTOPPER MACRO REVEAL — Smooth upper lip with ZERO philtrum under lantern glow */
export function drawPhiltrumRevealCard(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  u: number,
  sec: number,
) {
  drawEditorialCardFrame(g, w, h, "#1E1118", "#0E0A10", "#E84C5A");

  const cx = w * 0.5;
  const cy = h * 0.44;
  const flicker = 0.94 + 0.06 * Math.sin(sec * 7.2);

  // Warm lantern glow rising from lower-left
  const lan = g.createRadialGradient(cx - 145, cy + 160, 12, cx - 40, cy + 40, 380);
  lan.addColorStop(0, `rgba(255, 196, 92, ${0.52 * flicker})`);
  lan.addColorStop(0.5, `rgba(214, 96, 62, ${0.22 * flicker})`);
  lan.addColorStop(1, "rgba(14, 10, 16, 0)");
  g.fillStyle = lan;
  g.fillRect(0, 0, w, h);

  // Neck + baju kurung collar + solid dark under-chin shadow wedge
  g.fillStyle = "#341F26";
  g.strokeStyle = "#0E0A10";
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(cx - 210, h - 36);
  g.quadraticCurveTo(cx - 170, cy + 210, cx - 76, cy + 175);
  g.lineTo(cx + 76, cy + 175);
  g.quadraticCurveTo(cx + 170, cy + 210, cx + 210, h - 36);
  g.closePath();
  g.fill();
  g.stroke();

  g.fillStyle = "#8C6954";
  g.fillRect(cx - 56, cy + 115, 112, 92);
  g.fillStyle = "#0B070C";
  g.beginPath();
  g.moveTo(cx - 64, cy + 128);
  g.quadraticCurveTo(cx, cy + 190, cx + 64, cy + 128);
  g.lineTo(cx + 46, cy + 190);
  g.lineTo(cx - 46, cy + 190);
  g.closePath();
  g.fill();

  // Sculpted editorial adult face of Tuan Rumah Bunian (close-up portrait)
  const faceGrad = g.createLinearGradient(cx - 140, cy + 40, cx + 145, cy - 80);
  faceGrad.addColorStop(0, "#E4BE99");
  faceGrad.addColorStop(0.52, "#C89D7A");
  faceGrad.addColorStop(1, "#7F5C4A");
  g.fillStyle = faceGrad;
  g.strokeStyle = "#100C12";
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(cx - 146, cy - 78);
  g.bezierCurveTo(cx - 152, cy + 54, cx - 102, cy + 148, cx, cy + 166);
  g.bezierCurveTo(cx + 102, cy + 148, cx + 152, cy + 54, cx + 146, cy - 78);
  g.bezierCurveTo(cx + 140, cy - 218, cx - 140, cy - 218, cx - 146, cy - 78);
  g.closePath();
  g.fill();
  g.stroke();

  // Neat slicked-back dark hair with subtle silver temple streaks
  g.fillStyle = "#1B161E";
  g.beginPath();
  g.moveTo(cx - 150, cy - 68);
  g.bezierCurveTo(cx - 165, cy - 210, cx - 80, cy - 252, cx, cy - 246);
  g.bezierCurveTo(cx + 85, cy - 252, cx + 165, cy - 210, cx + 150, cy - 68);
  g.quadraticCurveTo(cx + 128, cy - 135, cx + 52, cy - 146);
  g.quadraticCurveTo(cx, cy - 156, cx - 58, cy - 142);
  g.quadraticCurveTo(cx - 130, cy - 130, cx - 150, cy - 68);
  g.closePath();
  g.fill();
  g.stroke();

  // Calm symmetrical dark eyebrows & eyes gazing steadily
  g.strokeStyle = "#141018";
  g.lineWidth = 7;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(cx - 98, cy - 64);
  g.quadraticCurveTo(cx - 60, cy - 78, cx - 24, cy - 62);
  g.moveTo(cx + 24, cy - 62);
  g.quadraticCurveTo(cx + 60, cy - 78, cx + 98, cy - 64);
  g.stroke();

  // Eyes (still, polite, eerie calm)
  [-58, 58].forEach((ox) => {
    g.fillStyle = "#EAE3DA";
    g.strokeStyle = "#120E16";
    g.lineWidth = 4;
    g.beginPath();
    g.ellipse(cx + ox, cy - 34, 28, 13, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = "#1A141D";
    g.beginPath();
    g.arc(cx + ox, cy - 34, 10.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#F5C66D";
    g.beginPath();
    g.arc(cx + ox - 3.5, cy - 36, 3.2, 0, Math.PI * 2);
    g.fill();
  });

  // Sculpted nose bridge & base
  g.strokeStyle = "#18121B";
  g.lineWidth = 4.5;
  g.beginPath();
  g.moveTo(cx + 4, cy - 38);
  g.lineTo(cx + 12, cy + 28);
  g.quadraticCurveTo(cx, cy + 44, cx - 22, cy + 32);
  g.stroke();
  // Subtle nostrils
  g.fillStyle = "#3E2620";
  g.beginPath();
  g.ellipse(cx - 12, cy + 34, 7, 3.5, 0.2, 0, Math.PI * 2);
  g.ellipse(cx + 12, cy + 34, 7, 3.5, -0.2, 0, Math.PI * 2);
  g.fill();

  // COMPLETELY SMOOTH UPPER-LIP AREA (ZERO PHILTRUM GROOVE!) — highlighted cleanly
  const smoothGlow = g.createRadialGradient(cx, cy + 64, 4, cx, cy + 64, 52);
  smoothGlow.addColorStop(0, "rgba(255, 224, 184, 0.48)");
  smoothGlow.addColorStop(1, "rgba(255, 224, 184, 0)");
  g.fillStyle = smoothGlow;
  g.beginPath();
  g.arc(cx, cy + 64, 50, 0, Math.PI * 2);
  g.fill();

  // Polite calm smile line (flat upper edge, NO cupid's bow dip!)
  g.strokeStyle = "#181016";
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(cx - 56, cy + 92);
  g.quadraticCurveTo(cx, cy + 104, cx + 56, cy + 92);
  g.stroke();
  g.strokeStyle = "rgba(104, 52, 52, 0.65)";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(cx - 46, cy + 98);
  g.quadraticCurveTo(cx, cy + 114, cx + 46, cy + 98);
  g.stroke();

  // Animated editorial crimson-gold focus ring & callout directly on smooth philtrum zone
  const focus = easeOutCubic(smoothstep(0.18, 0.68, u));
  if (focus > 0.02) {
    g.save();
    g.globalAlpha = focus;
    g.strokeStyle = "#FF5765";
    g.lineWidth = 4.5;
    g.setLineDash([10, 7]);
    g.beginPath();
    g.ellipse(cx, cy + 63, 46, 26, 0, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);

    // Leader line down to crisp Indonesian caption
    g.strokeStyle = "#F5C26B";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(cx + 46, cy + 63);
    g.lineTo(cx + 135, cy + 63);
    g.lineTo(cx + 135, h - 132);
    g.stroke();

    g.textAlign = "center";
    g.fillStyle = "#FF5765";
    g.font = "900 42px 'Bahnschrift', 'Segoe UI', sans-serif";
    g.fillText("TANPA LEKUKAN FILTRUM", w * 0.5, h - 84);
    g.fillStyle = "#F2E6D6";
    g.font = "700 22px 'Segoe UI', sans-serif";
    g.fillText("Kulit di bawah hidung hingga bibir atas rata sepenuhnya", w * 0.5, h - 50);
    g.restore();
  }
}

/** Part 2 S06: Respectful folklore comparison card — Manusia vs Orang Bunian */
export function drawFolkloreComparisonCard(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  u: number,
) {
  drawEditorialCardFrame(g, w, h, "#171C26", "#10141C", "#D9B058");

  g.textAlign = "center";
  g.fillStyle = "#E5B454";
  g.font = "800 26px 'Bahnschrift', sans-serif";
  g.fillText("CIRI DALAM CERITA RAKYAT SUMATRA", w * 0.5, 86);

  const drawLipDiagram = (cx: number, cy: number, hasPhiltrum: boolean, label: string, sub: string, accent: string) => {
    g.save();
    // Face lower-half editorial vignette
    g.fillStyle = "#1E2532";
    g.strokeStyle = accent;
    g.lineWidth = 3.5;
    g.beginPath();
    g.roundRect(cx - 142, cy - 175, 284, 340, 14);
    g.fill();
    g.stroke();

    // Skin oval
    g.fillStyle = "#CFA887";
    g.strokeStyle = "#11131B";
    g.lineWidth = 4;
    g.beginPath();
    g.ellipse(cx, cy - 15, 92, 118, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // Nose base
    g.strokeStyle = "#17141C";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(cx + 3, cy - 82);
    g.lineTo(cx + 9, cy - 36);
    g.quadraticCurveTo(cx, cy - 24, cx - 18, cy - 34);
    g.stroke();

    if (hasPhiltrum) {
      // Clear philtrum vertical ridges + cupid's bow
      g.strokeStyle = "#6B4C3B";
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(cx - 9, cy - 22);
      g.lineTo(cx - 13, cy + 16);
      g.moveTo(cx + 9, cy - 22);
      g.lineTo(cx + 13, cy + 16);
      g.stroke();
      // Cupid's bow lip
      g.strokeStyle = "#16121A";
      g.lineWidth = 4.5;
      g.beginPath();
      g.moveTo(cx - 42, cy + 28);
      g.quadraticCurveTo(cx - 16, cy + 16, cx, cy + 24);
      g.quadraticCurveTo(cx + 16, cy + 16, cx + 42, cy + 28);
      g.stroke();
    } else {
      // Completely smooth flat skin, zero ridges, flat lip edge
      g.strokeStyle = "#FF5765";
      g.lineWidth = 3;
      g.setLineDash([7, 5]);
      g.beginPath();
      g.ellipse(cx, cy - 2, 34, 18, 0, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      g.strokeStyle = "#16121A";
      g.lineWidth = 4.5;
      g.beginPath();
      g.moveTo(cx - 42, cy + 26);
      g.quadraticCurveTo(cx, cy + 32, cx + 42, cy + 26);
      g.stroke();
    }

    g.fillStyle = accent;
    g.font = "900 30px 'Bahnschrift', sans-serif";
    g.fillText(label, cx, cy + 132);
    g.fillStyle = "#D8DCE4";
    g.font = "600 20px 'Segoe UI', sans-serif";
    g.fillText(sub, cx, cy + 158);
    g.restore();
  };

  const reveal = easeOutCubic(smoothstep(0.05, 0.5, u));
  g.globalAlpha = 0.4 + 0.6 * reveal;
  drawLipDiagram(w * 0.28, h * 0.51, true, "MANUSIA", "Ada lekukan filtrum", "#7AD3F6");
  drawLipDiagram(w * 0.72, h * 0.51, false, "ORANG BUNIAN", "Rata tanpa filtrum", "#FF5765");
  g.globalAlpha = 1;

  g.fillStyle = "#B8C0CC";
  g.font = "600 20px 'Segoe UI', sans-serif";
  g.fillText("Tradisi Lisan Melayu & Minangkabau", w * 0.5, h - 54);
}

/** Part 2 S11: Golden acoustic shockwave rings bursting from brass talam & periuk */
export function drawTalamEchoWaveCard(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  u: number,
  sec: number,
) {
  drawEditorialCardFrame(g, w, h, "#1C1628", "#100E18", "#F5C26B");
  const cx = w * 0.5;
  const cy = h * 0.47;

  // Expanding golden acoustic waves shattering purple mist
  for (let i = 0; i < 6; i++) {
    const prog = ((sec * 0.95 + i * 0.18) % 1);
    const rad = 55 + prog * 310;
    const alpha = (1 - prog) * 0.75;
    g.strokeStyle = `rgba(248, 202, 102, ${alpha})`;
    g.lineWidth = 8 * (1 - prog) + 2;
    g.beginPath();
    g.arc(cx, cy, rad, 0, Math.PI * 2);
    g.stroke();
  }

  // Hammered brass talam disc at center
  const brass = g.createRadialGradient(cx - 24, cy - 24, 8, cx, cy, 120);
  brass.addColorStop(0, "#FFE594");
  brass.addColorStop(0.55, "#D9A13B");
  brass.addColorStop(1, "#7A5218");
  g.fillStyle = brass;
  g.strokeStyle = "#120D08";
  g.lineWidth = 6;
  g.beginPath();
  g.arc(cx, cy, 118, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  g.strokeStyle = "rgba(80, 48, 12, 0.5)";
  g.lineWidth = 3;
  g.beginPath();
  g.arc(cx, cy, 88, 0, Math.PI * 2);
  g.stroke();

  // Wooden striker mallet striking the brass tray
  const hitSwing = Math.sin(sec * 8.5) * 0.14;
  g.save();
  g.translate(cx + 150, cy + 125);
  g.rotate(-0.65 + hitSwing);
  g.fillStyle = "#5B3B22";
  g.strokeStyle = "#110B07";
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(-185, -10, 210, 20, 8);
  g.fill();
  g.stroke();
  g.fillStyle = "#D8B982";
  g.beginPath();
  g.ellipse(-185, 0, 28, 22, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.restore();

  g.textAlign = "center";
  g.fillStyle = "#F5C26B";
  g.font = "900 38px 'Bahnschrift', sans-serif";
  g.fillText("GEMA DENTANG TALAM", w * 0.5, h - 88);
  g.fillStyle = "#E4DAC8";
  g.font = "600 22px 'Segoe UI', sans-serif";
  g.fillText("Tradisi warga pencari memecah tirai kabut", w * 0.5, h - 52);
  void u;
}

/** Part 2 S18: Split-time payoff editorial card — Semalam vs Bertahun-tahun */
export function drawTimeDilationCard(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  u: number,
  sec: number,
) {
  drawEditorialCardFrame(g, w, h, "#161B29", "#0E131D", "#E5B454");

  const splitX = w * 0.5;
  // Left half: purple misty night (17:58)
  const leftG = g.createLinearGradient(34, 34, 34, h - 34);
  leftG.addColorStop(0, "#241938");
  leftG.addColorStop(1, "#131020");
  g.fillStyle = leftG;
  g.fillRect(34, 34, splitX - 34, h - 68);

  // Right half: cool morning daylight years later
  const rightG = g.createLinearGradient(splitX, 34, splitX, h - 34);
  rightG.addColorStop(0, "#2A4761");
  rightG.addColorStop(1, "#182838");
  g.fillStyle = rightG;
  g.fillRect(splitX, 34, w - splitX - 34, h - 68);

  // Golden vertical time-rift divider
  g.strokeStyle = "#F5C26B";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(splitX, 46);
  g.lineTo(splitX, h - 46);
  g.stroke();

  // Left icon: frozen 17:58 watch dial
  const lcx = w * 0.27;
  const lcy = h * 0.42;
  g.fillStyle = "#E8DEC8";
  g.strokeStyle = "#C4953F";
  g.lineWidth = 8;
  g.beginPath();
  g.arc(lcx, lcy, 88, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.strokeStyle = "#18171D";
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(lcx, lcy);
  g.lineTo(lcx + 8, lcy + 52);
  g.moveTo(lcx, lcy);
  g.lineTo(lcx - 14, lcy - 68);
  g.stroke();

  g.textAlign = "center";
  g.fillStyle = "#D6B4FC";
  g.font = "900 44px 'Bahnschrift', sans-serif";
  g.fillText("17:58", lcx, h * 0.65);
  g.fillStyle = "#EAE4F2";
  g.font = "700 24px 'Segoe UI', sans-serif";
  g.fillText("SATU MALAM", lcx, h * 0.72);
  g.fillStyle = "#B9B0CA";
  g.font = "600 20px 'Segoe UI', sans-serif";
  g.fillText("di balik kabut bunian", lcx, h * 0.77);

  // Right icon: layered turning years / weathered calendar stack
  const rcx = w * 0.73;
  const rcy = h * 0.42;
  const yearsShift = Math.floor(lerp(1, 12, easeOutCubic(clamp01(u * 1.15))));
  for (let k = 2; k >= 0; k--) {
    g.save();
    g.translate(rcx + k * 7, rcy - k * 6);
    g.fillStyle = k === 0 ? "#EFEAE0" : "#C5C0B6";
    g.strokeStyle = "#16202B";
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(-84, -82, 168, 164, 10);
    g.fill();
    g.stroke();
    if (k === 0) {
      g.fillStyle = "#B53844";
      g.fillRect(-84, -82, 168, 42);
      g.fillStyle = "#FFFFFF";
      g.font = "800 22px 'Bahnschrift', sans-serif";
      g.fillText("DUNIA NYATA", 0, -54);
      g.fillStyle = "#16202B";
      g.font = "900 66px 'Bahnschrift', sans-serif";
      g.fillText(`+${yearsShift}`, 0, 22);
      g.font = "800 18px 'Bahnschrift', sans-serif";
      g.fillText("TAHUN BERLALU", 0, 58);
    }
    g.restore();
  }

  g.fillStyle = "#94D2FF";
  g.font = "900 36px 'Bahnschrift', sans-serif";
  g.fillText("BERTAHUN-TAHUN", rcx, h * 0.65);
  g.fillStyle = "#E6F0F8";
  g.font = "700 24px 'Segoe UI', sans-serif";
  g.fillText("DILATASI WAKTU", rcx, h * 0.72);
  g.fillStyle = "#B8CDE0";
  g.font = "600 20px 'Segoe UI', sans-serif";
  g.fillText("dalam cerita rakyat Sumatra", rcx, h * 0.77);

  // Subtle floating dust glint
  g.fillStyle = `rgba(245, 200, 108, ${0.25 + 0.15 * Math.sin(sec * 4)})`;
  g.beginPath();
  g.arc(splitX, h * 0.42, 12, 0, Math.PI * 2);
  g.fill();
}
