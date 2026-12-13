/**
 * Procedural Painterly World Textures & Upgraded Editorial Forensic Evidence Canvases
 * Episode: "Misteri Pria Somerton" (ep012_pria_somerton_1948) — Full Visual Rebuild
 *
 * Every diegetic text element is rendered crisply in Indonesian/authentic archive spelling
 * with generous safe margins (zero clipping or box overflow), rich painterly surface grain,
 * and organic prop contours. Zero Math.random() per frame.
 */
import * as THREE from "three";
import {
  createCanvas2D,
  createDynamicCanvasTexture,
  easeOutCubic,
  finalizeCanvasTexture,
  hash2,
  lerp,
  smoothstep,
} from "../../../lib/editorial25d";

export const makeDynamicCanvas = createDynamicCanvasTexture;

export const makeRadialGlowTex = (rgb: string, size = 256): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(size, size);
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, 1, r, r, r);
  grad.addColorStop(0, `rgba(${rgb}, 0.85)`);
  grad.addColorStop(0.45, `rgba(${rgb}, 0.25)`);
  grad.addColorStop(1, `rgba(${rgb}, 0.0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return finalizeCanvasTexture(c);
};

export const makeLightBeamTex = (rgb: string, w = 256, h = 512): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(w, h);
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, `rgba(${rgb}, 0.42)`);
  grad.addColorStop(0.55, `rgba(${rgb}, 0.14)`);
  grad.addColorStop(1, `rgba(${rgb}, 0.0)`);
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

export const makeCoastalDawnSkyTex = (): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(512, 512);
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#0A111D");
  grad.addColorStop(0.38, "#162438");
  grad.addColorStop(0.72, "#2B405B");
  grad.addColorStop(0.88, "#6D7686");
  grad.addColorStop(0.96, "#B9916F");
  grad.addColorStop(1, "#CFA177");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 24; i++) {
    const x = hash2(i, 1.7) * 512;
    const y = 140 + hash2(i, 3.1) * 240;
    const rx = 50 + hash2(i, 5.2) * 130;
    const ry = 10 + hash2(i, 7.4) * 20;
    g.fillStyle = i % 2 === 0 ? "rgba(182, 202, 224, 0.075)" : "rgba(236, 194, 146, 0.065)";
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  }
  return finalizeCanvasTexture(c);
};

export const makeSeawallConcreteTex = (): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(512, 512);
  const bg = g.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, "#646E7B");
  bg.addColorStop(0.55, "#545E6A");
  bg.addColorStop(1, "#3A434E");
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 56; i++) {
    const x = hash2(i, 2.3) * 512;
    const y = hash2(i, 4.9) * 512;
    const r = 16 + hash2(i, 6.1) * 58;
    const rg = g.createRadialGradient(x, y, 2, x, y, r);
    rg.addColorStop(0, i % 3 === 0 ? "rgba(24,32,42,0.24)" : "rgba(140,152,166,0.13)");
    rg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = rg;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Subtle damp salt-water runoff vertical streaks near seawall base
  for (let i = 0; i < 18; i++) {
    const sx = hash2(i, 8.2) * 512;
    const sw = 6 + hash2(i, 3.3) * 14;
    const sg = g.createLinearGradient(0, 260, 0, 512);
    sg.addColorStop(0, "rgba(20, 28, 36, 0)");
    sg.addColorStop(1, "rgba(18, 25, 34, 0.28)");
    g.fillStyle = sg;
    g.fillRect(sx, 260, sw, 252);
  }
  // Horizontal poured-concrete form-tie seams
  g.strokeStyle = "rgba(20, 26, 34, 0.36)";
  g.lineWidth = 3;
  for (const y of [128, 256, 384]) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(512, y);
    g.stroke();
  }
  return finalizeCanvasTexture(c, 3, 1, true);
};

export const makeBeachSandTex = (): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(512, 512);
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#434952");
  grad.addColorStop(0.5, "#5A574E");
  grad.addColorStop(1, "#393E47");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 180; i++) {
    const x = hash2(i, 9.1) * 512;
    const y = hash2(i, 3.7) * 512;
    const w = 16 + hash2(i, 6.2) * 48;
    g.fillStyle = i % 2 === 0 ? "rgba(22,26,34,0.16)" : "rgba(186,176,152,0.11)";
    g.beginPath();
    g.ellipse(x, y, w * 0.5, 2.2, 0, 0, Math.PI * 2);
    g.fill();
  }
  return finalizeCanvasTexture(c, 4, 4, true);
};

export const makeCheckerTileTex = (a = "#252D3B", b = "#1B222D", grout = "#10151E"): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(512, 512);
  const cells = 4;
  const s = 512 / cells;
  for (let r = 0; r < cells; r++) {
    for (let col = 0; col < cells; col++) {
      g.fillStyle = (r + col) % 2 === 0 ? a : b;
      g.fillRect(col * s, r * s, s, s);
      g.strokeStyle = grout;
      g.lineWidth = 4;
      g.strokeRect(col * s, r * s, s, s);
    }
  }
  return finalizeCanvasTexture(c, 4, 5, true);
};

export const makeWoodDeskTex = (): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(512, 512);
  g.fillStyle = "#31241B";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 54; i++) {
    const y = i * 9.6;
    g.strokeStyle = i % 3 === 0 ? "rgba(16, 10, 6, 0.36)" : "rgba(96, 68, 45, 0.22)";
    g.lineWidth = 2 + (i % 3);
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(170, y + Math.sin(i) * 4, 340, y - Math.cos(i) * 4, 512, y);
    g.stroke();
  }
  return finalizeCanvasTexture(c, 2, 2, true);
};

export const makeLeatherTex = (base = "#663B22", dark = "#3D2212"): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(256, 256);
  // Seamless uniform warm leather base (NO diagonal gradient that creates repeating grid tiles!)
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  // Subtle wrapped organic tonal mottling (seamless across tile edges)
  for (let i = 0; i < 28; i++) {
    const x = hash2(i, 1.3) * 256;
    const y = hash2(i, 4.7) * 256;
    const r = 24 + hash2(i, 7.9) * 42;
    for (const ox of [-256, 0, 256]) {
      for (const oy of [-256, 0, 256]) {
        const rg = g.createRadialGradient(x + ox, y + oy, 2, x + ox, y + oy, r);
        rg.addColorStop(0, i % 2 === 0 ? "rgba(38, 19, 8, 0.14)" : "rgba(182, 118, 72, 0.10)");
        rg.addColorStop(1, "rgba(0, 0, 0, 0)");
        g.fillStyle = rg;
        g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
    }
  }
  // Fine seamless pebbled leather grain
  for (let i = 0; i < 360; i++) {
    const x = hash2(i, 2.1) * 256;
    const y = hash2(i, 6.7) * 256;
    const r = 1.4 + hash2(i, 9.3) * 3.8;
    g.fillStyle = i % 2 === 0 ? dark : "rgba(218, 168, 118, 0.09)";
    g.globalAlpha = i % 2 === 0 ? 0.16 : 1;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  return finalizeCanvasTexture(c, 2, 2, true);
};

export const makePlaidLiningTex = (): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(256, 256);
  g.fillStyle = "#5B4A38";
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = "rgba(130, 48, 38, 0.25)";
  for (let i = 0; i < 256; i += 32) {
    g.fillRect(i, 0, 10, 256);
    g.fillRect(0, i, 256, 10);
  }
  g.strokeStyle = "rgba(230, 198, 138, 0.24)";
  g.lineWidth = 2;
  for (let i = 16; i < 256; i += 32) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 256);
    g.moveTo(0, i);
    g.lineTo(256, i);
    g.stroke();
  }
  return finalizeCanvasTexture(c, 2, 2, true);
};

export const makeArchiveGlassTex = (): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(512, 768);
  const grad = g.createRadialGradient(256, 360, 40, 256, 384, 420);
  grad.addColorStop(0, "#7C4C54");
  grad.addColorStop(0.55, "#5A333C");
  grad.addColorStop(1, "#2A181F");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 768);

  // Subtle frosted glass vertical ribs
  for (let x = 0; x < 512; x += 14) {
    g.fillStyle = x % 28 === 0 ? "rgba(255, 224, 210, 0.045)" : "rgba(10, 6, 10, 0.07)";
    g.fillRect(x, 0, 7, 768);
  }

  // Painted vintage office glass lettering near upper transom
  g.fillStyle = "rgba(248, 226, 212, 0.72)";
  g.font = "800 30px 'Bahnschrift', 'Segoe UI', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("ARSIP RAHASIA", 256, 98);
  g.strokeStyle = "rgba(248, 226, 212, 0.45)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(116, 114);
  g.lineTo(396, 114);
  g.stroke();
  g.font = "700 22px 'Consolas', monospace";
  g.fillText("1948  —  2022", 256, 146);
  return finalizeCanvasTexture(c);
};

export const makePadlockGlowTex = (): THREE.CanvasTexture => {
  const [c, g] = createCanvas2D(512, 512);
  const cx = 256;
  const cy = 278;

  // Soft golden aura
  const glow = g.createRadialGradient(cx, cy, 18, cx, cy, 190);
  glow.addColorStop(0, "rgba(242, 201, 76, 0.28)");
  glow.addColorStop(1, "rgba(242, 201, 76, 0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, 512, 512);

  // Shackle arch
  g.strokeStyle = "rgba(232, 190, 94, 0.85)";
  g.lineWidth = 26;
  g.lineCap = "round";
  g.beginPath();
  g.arc(cx, cy - 58, 66, Math.PI, 0);
  g.stroke();
  g.strokeStyle = "rgba(26, 20, 14, 0.75)";
  g.lineWidth = 5;
  g.beginPath();
  g.arc(cx, cy - 58, 79, Math.PI, 0);
  g.arc(cx, cy - 58, 53, Math.PI, 0);
  g.stroke();

  // Sculpted brass lock body
  const bg = g.createLinearGradient(cx - 100, cy - 48, cx + 100, cy + 120);
  bg.addColorStop(0, "rgba(240, 202, 108, 0.90)");
  bg.addColorStop(0.55, "rgba(196, 150, 62, 0.88)");
  bg.addColorStop(1, "rgba(128, 92, 34, 0.90)");
  g.fillStyle = bg;
  g.beginPath();
  g.roundRect(cx - 104, cy - 46, 208, 162, 22);
  g.fill();
  g.strokeStyle = "rgba(24, 18, 12, 0.85)";
  g.lineWidth = 6;
  g.stroke();

  // Keyhole
  g.fillStyle = "#18130D";
  g.beginPath();
  g.arc(cx, cy + 16, 18, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(cx - 11, cy + 24);
  g.lineTo(cx + 11, cy + 24);
  g.lineTo(cx + 18, cy + 74);
  g.lineTo(cx - 18, cy + 74);
  g.closePath();
  g.fill();

  return finalizeCanvasTexture(c);
};

// ---------------------------------------------------------------------------
// Shared Editorial Evidence Plate Frame
// ---------------------------------------------------------------------------
function drawEditorialFrame(
  g: CanvasRenderingContext2D,
  W: number,
  H: number,
  headerTag: string,
  accent = "#F2C94C",
  bgTop = "#151B26",
  bgBot = "#0B0F17",
) {
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, bgTop);
  grad.addColorStop(1, bgBot);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  // Subtle archival paper/linen vignette texture
  for (let i = 0; i < 42; i++) {
    const x = hash2(i, 3.1) * W;
    const y = hash2(i, 7.3) * H;
    const r = 24 + hash2(i, 2.9) * 84;
    const rg = g.createRadialGradient(x, y, 1, x, y, r);
    rg.addColorStop(0, i % 2 === 0 ? "rgba(255,250,240,0.025)" : "rgba(0,0,0,0.06)");
    rg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = rg;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Refined double dossier frame with chamfered corner accents
  g.strokeStyle = accent;
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(22, 22, W - 44, H - 44, 8);
  g.stroke();

  g.strokeStyle = "rgba(245, 240, 230, 0.22)";
  g.lineWidth = 2;
  g.beginPath();
  g.roundRect(34, 34, W - 68, H - 68, 5);
  g.stroke();

  // Header typography
  g.fillStyle = accent;
  g.font = "800 25px 'Bahnschrift', 'Segoe UI', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText(headerTag, W / 2, 74);

  g.strokeStyle = accent;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(86, 92);
  g.lineTo(W - 86, 92);
  g.stroke();
}

/** S04 — Empty pockets evidence cloth: vintage punched rail ticket, cigarette box, gum, empty wallet slot. */
export function drawEmptyPocketsCard(g: CanvasRenderingContext2D, W: number, H: number, sec: number, u: number) {
  drawEditorialFrame(g, W, H, "INVENTARIS SAKU · 1 DESEMBER 1948", "#E8545C", "#171C25", "#0C1016");

  // Subtle dark forensic cloth weave beneath items
  g.fillStyle = "rgba(255, 255, 255, 0.025)";
  g.fillRect(54, 112, W - 108, 520);

  // 1. Vintage notched 1948 South Australian Railways ticket
  g.save();
  g.translate(222, 232);
  g.rotate(-0.07);
  g.fillStyle = "#E4D9BC";
  g.beginPath();
  g.roundRect(-130, -56, 260, 112, 6);
  g.fill();
  g.strokeStyle = "#19191A";
  g.lineWidth = 4;
  g.stroke();
  // Ticket notch cutouts left & right (separate subpaths so no line crosses the middle!)
  g.fillStyle = "#151A22";
  g.beginPath();
  g.arc(-130, 0, 10, -Math.PI / 2, Math.PI / 2);
  g.fill();
  g.beginPath();
  g.arc(130, 0, 10, Math.PI / 2, Math.PI * 1.5);
  g.fill();
  // Inner vintage border
  g.strokeStyle = "rgba(56, 46, 36, 0.45)";
  g.lineWidth = 2;
  g.strokeRect(-114, -44, 228, 88);
  g.fillStyle = "#1E2228";
  g.font = "800 21px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("TIKET KERETA 1948", 0, -14);
  g.font = "700 17px 'Bahnschrift', Arial, sans-serif";
  g.fillText("ADELAIDE — HENLEY BEACH", 0, 14);
  g.fillStyle = "#912B2B";
  g.font = "800 16px 'Bahnschrift', Arial, sans-serif";
  g.fillText("TIDAK TERPAKAI", 0, 38);
  g.restore();

  // 2. Cigarette packet + foil stick of Juicy Fruit gum
  g.save();
  g.translate(548, 228);
  g.rotate(0.06);
  g.fillStyle = "#CDA85C";
  g.beginPath();
  g.roundRect(-92, -62, 184, 124, 6);
  g.fill();
  g.strokeStyle = "#161616";
  g.lineWidth = 4;
  g.stroke();
  // Vintage band stripe
  g.fillStyle = "#7D2C2A";
  g.fillRect(-90, -16, 180, 30);
  g.fillStyle = "#F5EBD0";
  g.font = "800 18px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("ROKOK & PERMEN", 0, 6);
  g.fillStyle = "#2A2218";
  g.font = "700 15px 'Bahnschrift', Arial, sans-serif";
  g.fillText("BUKTI SAKU JAS", 0, 44);
  g.restore();

  // 3. Stark empty dashed wallet & ID box pulsing smoothly
  const pulse = 0.72 + 0.28 * Math.sin(sec * 3.2);
  const reveal = smoothstep(0.22, 0.72, u);
  g.save();
  g.setLineDash([14, 10]);
  g.strokeStyle = `rgba(232, 84, 92, ${lerp(0.55, 1.0, pulse)})`;
  g.lineWidth = 5;
  g.beginPath();
  g.roundRect(96, 376, W - 192, 240, 10);
  g.stroke();
  g.setLineDash([]);

  g.fillStyle = "rgba(232, 84, 92, 0.11)";
  g.beginPath();
  g.roundRect(96, 376, W - 192, 240, 10);
  g.fill();

  // Faint outline of an absent wallet crossed cleanly with crimson X
  g.strokeStyle = "rgba(218, 200, 185, 0.22)";
  g.lineWidth = 3;
  g.beginPath();
  g.roundRect(W / 2 - 74, 412, 148, 102, 10);
  g.stroke();

  g.strokeStyle = `rgba(255, 107, 112, ${reveal})`;
  g.lineWidth = 9;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(W / 2 - 42, 424);
  g.lineTo(W / 2 + 42, 504);
  g.moveTo(W / 2 + 42, 424);
  g.lineTo(W / 2 - 42, 504);
  g.stroke();

  g.fillStyle = "#FF8086";
  g.font = "800 33px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("DOMPET & IDENTITAS: NIHIL", W / 2, 574);
  g.restore();

  g.fillStyle = "#BCC8D8";
  g.font = "700 21px 'Segoe UI', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("TIDAK DITEMUKAN UANG MAUPUN KARTU PENGENAL", W / 2, 686);
}

/** S05 — Macro curved wool suit inner collar with snipped label threads & anatomical tailor's shears. */
export function drawCutCollarCard(g: CanvasRenderingContext2D, W: number, H: number, _sec: number, u: number) {
  drawEditorialFrame(g, W, H, "PEMERIKSAAN PAKAIAN · 1948", "#FF6B70", "#1B151C", "#0E0B10");

  // Sculpted curved inner wool coat yoke (organic garment contours, not a flat rectangle)
  g.save();
  g.beginPath();
  g.moveTo(74, 152);
  g.quadraticCurveTo(W / 2, 118, W - 74, 152);
  g.lineTo(W - 68, 636);
  g.quadraticCurveTo(W / 2, 654, 68, 636);
  g.closePath();
  g.fillStyle = "#3E3731";
  g.fill();
  g.save();
  g.clip();
  // Herringbone wool texture
  g.strokeStyle = "rgba(255, 250, 240, 0.055)";
  g.lineWidth = 2.5;
  for (let x = 40; x < W; x += 14) {
    g.beginPath();
    g.moveTo(x, 110);
    g.lineTo(x + 48, 660);
    g.stroke();
  }
  g.restore();
  g.strokeStyle = "#121014";
  g.lineWidth = 5;
  g.stroke();

  // Curved inner satin lining yoke
  g.fillStyle = "#26232A";
  g.beginPath();
  g.moveTo(116, 166);
  g.quadraticCurveTo(W / 2, 198, W - 116, 166);
  g.lineTo(W - 144, 620);
  g.quadraticCurveTo(W / 2, 636, 144, 620);
  g.closePath();
  g.fill();
  g.strokeStyle = "#100F14";
  g.lineWidth = 4.5;
  g.stroke();

  // Ghost imprint & snipped thread stubs where tailor's brand label was cut away
  const lx = W / 2 - 150;
  const ly = 258;
  g.fillStyle = "rgba(222, 206, 184, 0.13)";
  g.beginPath();
  g.roundRect(lx, ly, 300, 128, 4);
  g.fill();
  g.setLineDash([9, 9]);
  g.strokeStyle = "#E6D9C2";
  g.lineWidth = 3;
  g.stroke();
  g.setLineDash([]);

  // Remaining curled snipped golden-cream thread stubs
  g.strokeStyle = "#F5D999";
  g.lineWidth = 3.2;
  g.lineCap = "round";
  for (let i = 0; i < 8; i++) {
    const tx = lx + 20 + i * 37;
    g.beginPath();
    g.moveTo(tx, ly - 5);
    g.quadraticCurveTo(tx + 6, ly + 2, tx + 3, ly + 10);
    g.moveTo(tx, ly + 122);
    g.quadraticCurveTo(tx - 6, ly + 130, tx - 3, ly + 138);
    g.stroke();
  }

  // Smoothly gliding 1940s tailor's steel shears (sculpted blades + brass bolt + ergonomic finger rings!)
  const snipT = smoothstep(0.28, 0.85, u);
  const scX = lerp(W - 20, W / 2 + 52, easeOutCubic(snipT));
  const bladeAng = lerp(0.32, 0.05, smoothstep(0.45, 0.84, u));
  g.save();
  g.translate(scX, ly + 64);

  const drawShearHalf = (sign: 1 | -1) => {
    g.save();
    g.rotate(sign * bladeAng);
    g.strokeStyle = "#141820";
    g.lineWidth = 4;
    // Tapered steel blade
    const bg = g.createLinearGradient(-160, -10, 40, 10);
    bg.addColorStop(0, "#DCE6F0");
    bg.addColorStop(0.6, "#9EB0C2");
    bg.addColorStop(1, "#6C7C8E");
    g.fillStyle = bg;
    g.beginPath();
    g.moveTo(-162, sign * 2);
    g.quadraticCurveTo(-80, sign * 15, 22, sign * 14);
    g.lineTo(54, sign * 10);
    g.lineTo(54, -sign * 2);
    g.lineTo(-162, sign * 2);
    g.closePath();
    g.fill();
    g.stroke();
    // Ergonomic loop handle ring
    g.strokeStyle = "#3E4A58";
    g.lineWidth = 10;
    g.beginPath();
    g.ellipse(84, sign * 26, 30, 18, sign * 0.25, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = "#141820";
    g.lineWidth = 3;
    g.stroke();
    g.restore();
  };
  drawShearHalf(-1);
  drawShearHalf(1);

  // Brass pivot rivet
  g.fillStyle = "#E4BC5D";
  g.beginPath();
  g.arc(0, 0, 9, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#141820";
  g.lineWidth = 3;
  g.stroke();
  g.restore();

  g.fillStyle = "#FF8086";
  g.font = "800 31px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("SELURUH LABEL PAKAIAN DIGUNTING", W / 2, 512);
  g.fillStyle = "#DDD5C6";
  g.font = "700 21px 'Segoe UI', Arial, sans-serif";
  g.fillText("TANDA BINATU & MEREK JAS HILANG BERSIH", W / 2, 556);
  g.restore();
}

/** S08 — Turned wooden bobbin of rare Barbour orange waxed thread + forensic tweezers. */
export function drawOrangeThreadCard(g: CanvasRenderingContext2D, W: number, H: number, sec: number, u: number) {
  drawEditorialFrame(g, W, H, "BUKTI KOPER · STASIUN ADELAIDE", "#F59E0B", "#1D1611", "#0E0B09");

  const cx = W / 2 - 18;
  const cy = 348;
  const glow = g.createRadialGradient(cx, cy, 20, cx, cy, 235);
  glow.addColorStop(0, "rgba(245, 146, 42, 0.36)");
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  g.fillStyle = glow;
  g.fillRect(72, 118, W - 144, 460);

  // Contact shadow under wooden spool
  g.fillStyle = "rgba(8, 5, 3, 0.55)";
  g.beginPath();
  g.ellipse(cx, cy + 148, 134, 32, 0, 0, Math.PI * 2);
  g.fill();

  // Bottom turned wooden flange (curved rim thickness!)
  const woodGrad = g.createLinearGradient(cx - 125, cy, cx + 125, cy);
  woodGrad.addColorStop(0, "#59381E");
  woodGrad.addColorStop(0.45, "#9A693C");
  woodGrad.addColorStop(1, "#4B2E18");
  g.fillStyle = woodGrad;
  g.strokeStyle = "#120D09";
  g.lineWidth = 4.5;
  g.beginPath();
  g.ellipse(cx, cy + 126, 122, 34, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.beginPath();
  g.ellipse(cx, cy + 114, 122, 32, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Wound glossy orange Barbour waxed thread core (organic convex silhouette!)
  const threadGrad = g.createLinearGradient(cx - 98, cy, cx + 98, cy);
  threadGrad.addColorStop(0, "#9E3B10");
  threadGrad.addColorStop(0.35, "#EA6E20");
  threadGrad.addColorStop(0.65, "#FFA548");
  threadGrad.addColorStop(1, "#8A320C");
  g.fillStyle = threadGrad;
  g.beginPath();
  g.moveTo(cx - 92, cy - 108);
  g.quadraticCurveTo(cx - 104, cy, cx - 92, cy + 112);
  g.quadraticCurveTo(cx, cy + 128, cx + 92, cy + 112);
  g.quadraticCurveTo(cx + 104, cy, cx + 92, cy - 108);
  g.quadraticCurveTo(cx, cy - 92, cx - 92, cy - 108);
  g.closePath();
  g.fill();
  g.stroke();

  // Individual curved waxed thread windings
  g.strokeStyle = "rgba(84, 24, 5, 0.38)";
  g.lineWidth = 2.8;
  for (let y = cy - 94; y <= cy + 102; y += 9.5) {
    g.beginPath();
    g.moveTo(cx - 94, y);
    g.quadraticCurveTo(cx, y + 12, cx + 94, y);
    g.stroke();
  }

  // Top turned wooden flange + vintage paper spool label ring & center borehole
  g.fillStyle = woodGrad;
  g.beginPath();
  g.ellipse(cx, cy - 108, 122, 32, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = "#B38252";
  g.beginPath();
  g.ellipse(cx, cy - 118, 120, 30, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  // Spool center borehole
  g.fillStyle = "#22160D";
  g.beginPath();
  g.ellipse(cx, cy - 118, 28, 9, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Loose curled orange waxed thread strand extending gently toward forensic tweezers
  const strandT = smoothstep(0.15, 0.85, u);
  const tipX = cx + lerp(118, 224, strandT);
  const tipY = cy + 92 + Math.sin(sec * 1.8) * 6;
  g.strokeStyle = "#FF993B";
  g.lineWidth = 5.5;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(cx + 94, cy + 32);
  g.bezierCurveTo(cx + 158, cy + 18, cx + 166, cy + 114, tipX, tipY);
  g.stroke();

  // Precision steel tweezers holding tip of orange thread
  g.strokeStyle = "#C8D5E2";
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(W - 54, cy + 12);
  g.lineTo(tipX - 2, tipY - 3);
  g.moveTo(W - 54, cy + 32);
  g.lineTo(tipX + 2, tipY + 4);
  g.stroke();

  g.fillStyle = "#FFB65C";
  g.font = "800 31px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("BENANG LILIN ORANYE LANGKA", W / 2, 588);
  g.fillStyle = "#E6D8C5";
  g.font = "700 21px 'Segoe UI', Arial, sans-serif";
  g.fillText("TIDAK DIJUAL BEBAS DI AUSTRALIA · 1948", W / 2, 632);
}

/** S09 — Ornate brass forensic loupe with handle matching orange stitches on wool pocket seam. */
export function drawStitchMatchCard(g: CanvasRenderingContext2D, W: number, H: number, _sec: number, u: number) {
  drawEditorialFrame(g, W, H, "UJI KECOCOKAN SERAT · FORENSIK", "#F59E0B", "#151A22", "#0C1016");

  const cx = W / 2 - 14;
  const cy = 342;
  const r = 186;

  // Mahogany & brass magnifying glass handle projecting cleanly bottom-right (away from text!)
  g.save();
  g.translate(cx + r * 0.72, cy + r * 0.72);
  g.rotate(-0.76);
  g.fillStyle = "#C99F45";
  g.fillRect(-14, -8, 28, 30);
  g.strokeStyle = "#121418";
  g.lineWidth = 4;
  g.strokeRect(-14, -8, 28, 30);
  g.fillStyle = "#4F2E1E";
  g.beginPath();
  g.roundRect(-16, 20, 32, 118, 10);
  g.fill();
  g.stroke();
  g.restore();

  // Clipped magnified wool trouser fabric inside circular lens
  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = "#2E3540";
  g.fillRect(cx - r, cy - r, r * 2, r * 2);
  // Crisp diagonal woven wool twill
  g.strokeStyle = "rgba(255,255,255,0.065)";
  g.lineWidth = 3;
  for (let i = -r; i < r * 2; i += 13) {
    g.beginPath();
    g.moveTo(cx - r + i, cy - r);
    g.lineTo(cx - r + i - 170, cy + r);
    g.stroke();
  }
  // Curved trouser pocket repair seam
  g.strokeStyle = "#11161E";
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(cx - r, cy + 16);
  g.quadraticCurveTo(cx, cy - 6, cx + r, cy - 12);
  g.stroke();

  // Hand-sewn waxed orange stitches across seam with highlight sheen
  g.lineCap = "round";
  for (let i = -4; i <= 4; i++) {
    const sx = cx + i * 35;
    g.strokeStyle = "#9C3F12";
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(sx - 11, cy - 26);
    g.lineTo(sx + 10, cy + 28);
    g.stroke();
    g.strokeStyle = "#FF9338";
    g.lineWidth = 8;
    g.stroke();
  }

  // Subtle curved lens glass specular arc
  g.strokeStyle = "rgba(255, 255, 255, 0.24)";
  g.lineWidth = 8;
  g.beginPath();
  g.arc(cx, cy, r - 18, Math.PI * 1.08, Math.PI * 1.48);
  g.stroke();
  g.restore();

  // Double-beveled brass loupe bezel
  g.strokeStyle = "#12151C";
  g.lineWidth = 18;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = "#E5B954";
  g.lineWidth = 11;
  g.stroke();

  const badgeT = smoothstep(0.24, 0.72, u);
  g.save();
  g.globalAlpha = badgeT;
  g.fillStyle = "#F59E0B";
  g.font = "800 32px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("JAHITAN SAKU CELANA: IDENTIK", W / 2, 614);
  g.fillStyle = "#D5DFE8";
  g.font = "700 21px 'Segoe UI', Arial, sans-serif";
  g.fillText("KOPER STASIUN TERBUKTI MILIK KORBAN", W / 2, 658);
  g.restore();
}

/** S10 — Woven cloth laundry tag "T. KEANE" atop Missing Persons Registry + red stamp. */
export function drawTKeaneDossierCard(g: CanvasRenderingContext2D, W: number, H: number, _sec: number, u: number) {
  drawEditorialFrame(g, W, H, "ARSIP ORANG HILANG · 1949", "#FF6B70", "#171C24", "#0C1018");

  // Archival ledger page with aged corners
  g.fillStyle = "#E8DFC8";
  g.beginPath();
  g.roundRect(82, 126, W - 164, 536, 6);
  g.fill();
  g.strokeStyle = "#1A1916";
  g.lineWidth = 4;
  g.stroke();

  g.fillStyle = "#22201C";
  g.font = "800 23px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("DAFTAR ORANG HILANG — AUSTRALIA (1948–1949)", W / 2, 170);
  g.strokeStyle = "rgba(91, 84, 72, 0.55)";
  g.lineWidth = 2;
  for (let y = 204; y <= 616; y += 44) {
    g.beginPath();
    g.moveTo(112, y);
    g.lineTo(W - 112, y);
    g.stroke();
  }

  // Woven cloth laundry tag with stitched ends sliding cleanly into spotlight
  const tagY = lerp(224, 294, easeOutCubic(smoothstep(0.05, 0.36, u)));
  g.save();
  g.translate(W / 2, tagY);
  g.rotate(-0.035);
  // Subtle drop shadow
  g.fillStyle = "rgba(18, 14, 10, 0.25)";
  g.fillRect(-192, -52, 392, 114);
  g.fillStyle = "#FAF6EC";
  g.fillRect(-196, -58, 392, 116);
  g.strokeStyle = "#262320";
  g.lineWidth = 3.5;
  g.strokeRect(-196, -58, 392, 116);
  // Stitched red tailor borders on left & right tag ends
  g.setLineDash([6, 5]);
  g.strokeStyle = "#A83B3B";
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(-174, -50);
  g.lineTo(-174, 50);
  g.moveTo(174, -50);
  g.lineTo(174, 50);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = "#161C2E";
  g.font = "800 54px 'Georgia', serif";
  g.textAlign = "center";
  g.fillText("T. KEANE", 0, 19);
  g.restore();

  // Official red stamp "TIDAK TERCATAT" settling cleanly with padded frame
  const stampT = smoothstep(0.52, 0.72, u);
  if (stampT > 0.01) {
    const scale = lerp(1.32, 1.0, easeOutCubic(stampT));
    g.save();
    g.translate(W / 2, 488);
    g.rotate(-0.11);
    g.scale(scale, scale);
    g.globalAlpha = stampT;
    g.strokeStyle = "#B82222";
    g.lineWidth = 7;
    g.beginPath();
    g.roundRect(-224, -46, 448, 92, 6);
    g.stroke();
    g.fillStyle = "rgba(198, 40, 40, 0.13)";
    g.fill();
    g.fillStyle = "#B82222";
    g.font = "900 42px 'Bahnschrift', Arial, sans-serif";
    g.textAlign = "center";
    g.fillText("TIDAK TERCATAT", 0, 15);
    g.restore();
  }
}

/** S13 — Precision twin-pronged steel tweezers unrolling fibrous deckle-edge "Tamám Shud" scrap. */
export function drawTamamShudScrapCard(g: CanvasRenderingContext2D, W: number, H: number, _sec: number, u: number) {
  drawEditorialFrame(g, W, H, "SAKU JAM TERSEMBUNYI · APRIL 1949", "#F2C94C", "#161116", "#0B090C");

  const unfold = easeOutCubic(smoothstep(0.08, 0.68, u));
  const cx = W / 2 + 16;
  const cy = 356;
  const halfW = lerp(132, 258, unfold);

  // Soft warm spotlight behind scrap
  const glow = g.createRadialGradient(cx, cy, 18, cx, cy, 240);
  glow.addColorStop(0, "rgba(242, 201, 76, 0.22)");
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  g.fillStyle = glow;
  g.fillRect(60, 120, W - 120, 440);

  // Authentic ragged deckle-torn cream book paper scrap
  g.save();
  const buildScrap = () => {
    g.beginPath();
    g.moveTo(cx - halfW, cy - 64);
    g.lineTo(cx - halfW * 0.62, cy - 78);
    g.lineTo(cx - halfW * 0.2, cy - 66);
    g.lineTo(cx + halfW * 0.24, cy - 82);
    g.lineTo(cx + halfW * 0.72, cy - 64);
    g.lineTo(cx + halfW, cy - 74);
    g.lineTo(cx + halfW - 10, cy + 68);
    g.lineTo(cx + halfW * 0.45, cy + 56);
    g.lineTo(cx - halfW * 0.12, cy + 78);
    g.lineTo(cx - halfW * 0.6, cy + 60);
    g.lineTo(cx - halfW + 8, cy + 70);
    g.closePath();
  };
  const pg = g.createLinearGradient(cx - halfW, cy, cx + halfW, cy);
  pg.addColorStop(0, "#DFD2B0");
  pg.addColorStop(0.5, "#F5ECD4");
  pg.addColorStop(1, "#DDD0AE");
  g.fillStyle = pg;
  buildScrap();
  g.fill();
  g.strokeStyle = "#2A241B";
  g.lineWidth = 4;
  g.stroke();

  // Subtle folded crease shadows from tight rolling inside watch pocket
  g.strokeStyle = "rgba(110, 92, 64, 0.22)";
  g.lineWidth = 5;
  for (const fx of [-halfW * 0.42, halfW * 0.36]) {
    g.beginPath();
    g.moveTo(cx + fx, cy - 62);
    g.lineTo(cx + fx - 6, cy + 62);
    g.stroke();
  }

  // Authentic crisp serif printed words "Tamám Shud"
  g.globalAlpha = smoothstep(0.18, 0.58, u);
  g.fillStyle = "#181512";
  g.font = "italic 700 66px 'Georgia', 'Times New Roman', serif";
  g.textAlign = "center";
  g.fillText("Tamám Shud", cx, cy + 20);
  g.restore();

  // Sculpted twin-pronged stainless steel tweezers gripping left edge
  g.save();
  g.fillStyle = "#C6D3E0";
  g.strokeStyle = "#161B24";
  g.lineWidth = 3.5;
  // Upper prong
  g.beginPath();
  g.moveTo(52, 224);
  g.lineTo(66, 214);
  g.lineTo(cx - halfW + 22, cy - 10);
  g.lineTo(cx - halfW + 14, cy - 4);
  g.closePath();
  g.fill();
  g.stroke();
  // Lower prong
  g.fillStyle = "#95A4B4";
  g.beginPath();
  g.moveTo(52, 250);
  g.lineTo(66, 240);
  g.lineTo(cx - halfW + 20, cy + 8);
  g.lineTo(cx - halfW + 12, cy + 14);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();

  g.fillStyle = "#F2C94C";
  g.font = "800 27px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("DITEMUKAN OLEH PROF. SIR JOHN CLELAND", W / 2, 574);
  g.fillStyle = "#D4CCB8";
  g.font = "700 21px 'Segoe UI', Arial, sans-serif";
  g.fillText("TERGULUNG RAPAT DI SAKU JAM CELANA KORBAN", W / 2, 618);
}

/** S14 — Classic gold-tooled Rubaiyat hardcover with spine ribs & editorial translation card. */
export function drawRubaiyatBookCard(g: CanvasRenderingContext2D, W: number, H: number, _sec: number, u: number) {
  drawEditorialFrame(g, W, H, "BUKU PUISI PERSIA · RUBÁIYÁT", "#F2C94C", "#1B1514", "#0E0B0B");

  // Classic burgundy leather hardcover with cream page block & raised spine ribs
  const bx = 126;
  const by = 148;
  // Cream gilded fore-edge
  g.fillStyle = "#EAE0C6";
  g.beginPath();
  g.roundRect(bx + 14, by + 6, 246, 344, 6);
  g.fill();
  g.strokeStyle = "#160C0D";
  g.lineWidth = 4;
  g.stroke();

  // Leather cover
  const covGrad = g.createLinearGradient(bx, by, bx + 245, by + 345);
  covGrad.addColorStop(0, "#76252E");
  covGrad.addColorStop(0.65, "#5A1C23");
  covGrad.addColorStop(1, "#3B1116");
  g.fillStyle = covGrad;
  g.beginPath();
  g.roundRect(bx, by, 246, 346, 6);
  g.fill();
  g.stroke();

  // Raised book spine crease + gold bands
  g.fillStyle = "rgba(18, 6, 8, 0.35)";
  g.fillRect(bx, by + 4, 24, 338);
  g.strokeStyle = "#E6BF63";
  g.lineWidth = 3;
  g.strokeRect(bx + 32, by + 20, 196, 306);
  g.strokeStyle = "rgba(230, 191, 99, 0.45)";
  g.lineWidth = 1.5;
  g.strokeRect(bx + 40, by + 28, 180, 290);

  g.fillStyle = "#F4D582";
  g.font = "700 30px 'Georgia', serif";
  g.textAlign = "center";
  g.fillText("THE", bx + 130, by + 114);
  g.fillText("RUBÁIYÁT", bx + 130, by + 156);
  g.font = "italic 23px 'Georgia', serif";
  g.fillText("of Omar Khayyám", bx + 130, by + 198);
  g.font = "700 16px 'Georgia', serif";
  g.fillStyle = "rgba(244, 213, 130, 0.72)";
  g.fillText("EDISI LANGKA · 1941", bx + 130, by + 286);

  // Translation parchment card right side
  const glowT = smoothstep(0.16, 0.58, u);
  g.save();
  g.globalAlpha = glowT;
  g.fillStyle = "#EFE4C8";
  g.beginPath();
  g.roundRect(424, 188, 256, 260, 6);
  g.fill();
  g.strokeStyle = "#E6BF63";
  g.lineWidth = 4;
  g.stroke();
  g.fillStyle = "#1B1612";
  g.font = "italic 700 34px 'Georgia', serif";
  g.fillText("Tamám Shud", 552, 264);
  g.strokeStyle = "#9C7B32";
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(464, 292);
  g.lineTo(640, 292);
  g.stroke();
  g.fillStyle = "#9A1F28";
  g.font = "900 32px 'Bahnschrift', Arial, sans-serif";
  g.fillText("“TELAH", 552, 352);
  g.fillText("BERAKHIR”", 552, 394);
  g.restore();

  g.fillStyle = "#E8DEC8";
  g.font = "700 23px 'Segoe UI', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("FRASA PENUTUP HALAMAN TERAKHIR EDISI LANGKA", W / 2, 592);
}

/** S17 — Smooth torn page match sliding scrap millimeter-by-millimeter into book tear. */
export function drawTornPageMatchCard(g: CanvasRenderingContext2D, W: number, H: number, _sec: number, u: number) {
  drawEditorialFrame(g, W, H, "UJI KECOCOKAN HALAMAN · JULI 1949", "#F2C94C", "#161B24", "#0C1018");

  const snap = easeOutCubic(smoothstep(0.16, 0.72, u));
  const px = 122;
  const py = 142;
  const pw = W - 244;
  const ph = 420;

  // Book final page with missing jagged bottom-center section
  g.fillStyle = "#EBE1C7";
  g.beginPath();
  g.moveTo(px, py);
  g.lineTo(px + pw, py);
  g.lineTo(px + pw, py + ph);
  g.lineTo(px + pw - 92, py + ph);
  g.lineTo(px + pw - 114, py + ph - 108);
  g.lineTo(px + pw * 0.56, py + ph - 88);
  g.lineTo(px + pw * 0.40, py + ph - 118);
  g.lineTo(px + 104, py + ph - 94);
  g.lineTo(px + 90, py + ph);
  g.lineTo(px, py + ph);
  g.closePath();
  g.fill();
  g.strokeStyle = "#221E18";
  g.lineWidth = 4;
  g.stroke();

  g.fillStyle = "#4A4338";
  g.font = "italic 22px 'Georgia', serif";
  g.textAlign = "center";
  g.fillText("LXXV — Rubáiyát of Omar Khayyám", W / 2, py + 74);
  for (let i = 0; i < 4; i++) {
    g.fillStyle = "rgba(65, 58, 48, 0.42)";
    g.beginPath();
    g.roundRect(W / 2 - 168, py + 116 + i * 34, 336, 8, 4);
    g.fill();
  }

  // Sliding torn scrap matching exact jagged contour
  const offsetY = lerp(112, 0, snap);
  g.save();
  g.translate(0, offsetY);
  g.fillStyle = "#F5ECD4";
  g.beginPath();
  g.moveTo(px + 90, py + ph);
  g.lineTo(px + 104, py + ph - 94);
  g.lineTo(px + pw * 0.40, py + ph - 118);
  g.lineTo(px + pw * 0.56, py + ph - 88);
  g.lineTo(px + pw - 114, py + ph - 108);
  g.lineTo(px + pw - 92, py + ph);
  g.closePath();
  g.fill();
  g.strokeStyle = snap > 0.9 ? "#F2C94C" : "#221E18";
  g.lineWidth = snap > 0.9 ? 6 : 4;
  g.stroke();

  g.fillStyle = "#171411";
  g.font = "italic 700 42px 'Georgia', serif";
  g.textAlign = "center";
  g.fillText("Tamám Shud", W / 2, py + ph - 32);
  g.restore();

  const fitAlpha = smoothstep(0.68, 0.88, u);
  if (fitAlpha > 0.01) {
    g.save();
    g.globalAlpha = fitAlpha;
    g.fillStyle = "#F2C94C";
    g.font = "900 32px 'Bahnschrift', Arial, sans-serif";
    g.textAlign = "center";
    g.fillText("TEPI SOBEKAN COCOK 100%", W / 2, 656);
    g.restore();
  }
}

/** S18 — Raking warm beam across textured back cover revealing debossed pencil phone number. */
export function drawBackCoverIndentCard(g: CanvasRenderingContext2D, W: number, H: number, _sec: number, u: number) {
  drawEditorialFrame(g, W, H, "SAMPUL BELAKANG · CAHAYA MIRING", "#7AD3F6", "#13171F", "#090C12");

  // Textured cream pebbled inner back cover
  g.fillStyle = "#D6CBB1";
  g.beginPath();
  g.roundRect(86, 126, W - 172, 512, 6);
  g.fill();
  g.strokeStyle = "#2A251D";
  g.lineWidth = 4;
  g.stroke();

  // Raking diagonal beam sweeping smoothly across cover
  const beamX = lerp(96, W - 96, smoothstep(0.05, 0.9, u));
  const beam = g.createLinearGradient(beamX - 185, 126, beamX + 185, 638);
  beam.addColorStop(0, "rgba(255, 232, 168, 0.0)");
  beam.addColorStop(0.5, "rgba(255, 240, 190, 0.46)");
  beam.addColorStop(1, "rgba(255, 232, 168, 0.0)");
  g.fillStyle = beam;
  g.fillRect(88, 128, W - 176, 508);

  // Debossed pencil indentation (highlight + shadow offset for authentic relief!)
  const rev = smoothstep(0.2, 0.72, u);
  g.save();
  g.globalAlpha = rev;
  g.font = "italic 700 46px 'Consolas', 'Courier New', monospace";
  g.textAlign = "center";
  g.fillStyle = "rgba(255, 250, 236, 0.72)";
  g.fillText("X 3 2 3 9", W / 2 + 2, 326);
  g.fillStyle = "rgba(38, 34, 28, 0.82)";
  g.fillText("X 3 2 3 9", W / 2, 324);

  g.font = "700 21px 'Bahnschrift', Arial, sans-serif";
  g.fillStyle = "#1E293B";
  g.fillText("BEKAS TEKANAN PENSIL — NOMOR TAK TERDAFTAR", W / 2, 392);
  g.fillStyle = "#8C2D2D";
  g.font = "800 23px 'Bahnschrift', Arial, sans-serif";
  g.fillText("MENGARAH KE PERAWAT LOKAL DEKAT PANTAI", W / 2, 438);
  g.restore();

  g.fillStyle = "#7AD3F6";
  g.font = "800 24px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("TERLIHAT DI BAWAH SOROT CAHAYA MIRING", W / 2, 688);
}

/** S19 — Exact authentic 5-line Somerton Man cipher (WRGOABABD...) on cryptographer board. */
export function drawFiveLineCipherCard(g: CanvasRenderingContext2D, W: number, H: number, sec: number, u: number) {
  drawEditorialFrame(g, W, H, "SANDI LIMA BARIS · ARSIP 1949", "#FF6B70", "#171117", "#0B080C");

  g.fillStyle = "#1E1A22";
  g.beginPath();
  g.roundRect(68, 122, W - 136, 462, 6);
  g.fill();
  g.strokeStyle = "#483A4E";
  g.lineWidth = 3;
  g.stroke();

  const lines = [
    { text: "W R G O A B A B D", crossed: false },
    { text: "M L I A O I", crossed: true },
    { text: "W T B I M P A N E T P", crossed: false },
    { text: "M L I A B O A I A Q C", crossed: false },
    { text: "I T T M T S A M S T G Z", crossed: false },
  ];

  g.font = "800 38px 'Consolas', 'Courier New', monospace";
  g.textAlign = "center";
  lines.forEach((ln, idx) => {
    const show = smoothstep(idx * 0.1, idx * 0.1 + 0.25, u);
    const y = 205 + idx * 74;
    g.save();
    g.globalAlpha = show;
    g.fillStyle = ln.crossed ? "#9E8D94" : "#F5E9D0";
    g.fillText(ln.text, W / 2, y);
    if (ln.crossed) {
      g.strokeStyle = "#E8545C";
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(W / 2 - 140, y - 12);
      g.lineTo(W / 2 + 140, y - 12);
      g.stroke();
    }
    g.restore();
  });

  // Smooth continuous crimson analysis beam (no wrap jump: gentle sine oscillation)
  const scanY = 148 + (0.5 - 0.5 * Math.cos(sec * 1.45)) * 400;
  g.fillStyle = "rgba(255, 87, 101, 0.14)";
  g.fillRect(72, scanY, W - 144, 18);

  const failT = smoothstep(0.54, 0.84, u);
  g.save();
  g.globalAlpha = failT;
  g.fillStyle = "#FF7378";
  g.font = "900 31px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("GAGAL DIPECAHKAN KRIPTOGRAFER", W / 2, 650);
  g.restore();
}

/** S21 — Timeline jump 1948 -> 1958 -> 2021 -> JULI 2022 shifting amber to cyan. */
export function drawJuly2022TimelineCard(g: CanvasRenderingContext2D, W: number, H: number, _sec: number, u: number) {
  drawEditorialFrame(g, W, H, "LOMPATAN 74 TAHUN PENYELIDIKAN", "#66E3FF", "#0C1824", "#070E16");

  const prog = easeOutCubic(smoothstep(0.05, 0.84, u));
  const y = 368;
  const x0 = 104;
  const x1 = W - 104;

  g.strokeStyle = "rgba(140, 175, 200, 0.35)";
  g.lineWidth = 6;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(x0, y);
  g.lineTo(x1, y);
  g.stroke();

  const curX = lerp(x0, x1, prog);
  const grad = g.createLinearGradient(x0, y, curX, y);
  grad.addColorStop(0, "#F2C94C");
  grad.addColorStop(1, "#66E3FF");
  g.strokeStyle = grad;
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(x0, y);
  g.lineTo(curX, y);
  g.stroke();

  const marks = [
    { yr: "1948", sub: "PENEMUAN", p: 0.0 },
    { yr: "1958", sub: "KORONER", p: 0.33 },
    { yr: "2021", sub: "EKSHUMASI", p: 0.66 },
    { yr: "2022", sub: "DNA RAMBUT", p: 1.0 },
  ];
  for (const m of marks) {
    const mx = lerp(x0, x1, m.p);
    const active = prog >= m.p - 0.03;
    g.fillStyle = active ? (m.p > 0.6 ? "#66E3FF" : "#F2C94C") : "#2C3D4F";
    g.beginPath();
    g.arc(mx, y, m.p === 1 ? 18 : 13, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = active ? "#F5F8FC" : "#73899C";
    g.font = "800 30px 'Bahnschrift', Arial, sans-serif";
    g.textAlign = "center";
    g.fillText(m.yr, mx, y - 34);
    g.font = "700 17px 'Bahnschrift', Arial, sans-serif";
    g.fillText(m.sub, mx, y + 44);
  }

  g.fillStyle = "#66E3FF";
  g.font = "900 56px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("JULI 2022", W / 2, 574);
}

/** S23 — Glowing cyan genetic genealogy tree with sculpted Carl "Charles" Webb portrait bust! */
export function drawGenealogyRevealCard(g: CanvasRenderingContext2D, W: number, H: number, sec: number, u: number) {
  drawEditorialFrame(g, W, H, "IDENTIFIKASI GENEALOGI DNA · 2022", "#66E3FF", "#0A1722", "#060D14");

  const lock = easeOutCubic(smoothstep(0.12, 0.72, u));
  const nodes = [
    [130, 175], [260, 155], [510, 160], [640, 180],
    [185, 265], [320, 250], [455, 255], [590, 270],
  ];
  g.strokeStyle = "rgba(102, 227, 255, 0.42)";
  g.lineWidth = 3;
  for (const [nx, ny] of nodes) {
    g.beginPath();
    g.moveTo(nx, ny);
    g.lineTo(W / 2, 345);
    g.stroke();
    g.fillStyle = "#66E3FF";
    g.beginPath();
    g.arc(nx, ny, 7, 0, Math.PI * 2);
    g.fill();
  }

  // Center profile card
  g.fillStyle = "rgba(14, 34, 50, 0.94)";
  g.beginPath();
  g.roundRect(88, 304, W - 176, 316, 8);
  g.fill();
  g.strokeStyle = "#66E3FF";
  g.lineWidth = 4;
  g.stroke();

  // Sculpted editorial portrait medallion of Carl "Charles" Webb (matches Somerton Man!)
  const px = 204;
  const py = 462;
  g.save();
  g.beginPath();
  g.arc(px, py, 76, 0, Math.PI * 2);
  g.fillStyle = "#163247";
  g.fill();
  g.clip();

  // Tailored suit shoulders, collar & tie inside medallion
  g.fillStyle = "#2A475D";
  g.beginPath();
  g.moveTo(px - 76, py + 84);
  g.quadraticCurveTo(px - 68, py + 36, px - 22, py + 28);
  g.lineTo(px + 22, py + 28);
  g.quadraticCurveTo(px + 68, py + 36, px + 76, py + 84);
  g.closePath();
  g.fill();
  g.fillStyle = "#D4EEF8";
  g.beginPath();
  g.moveTo(px - 18, py + 28);
  g.lineTo(px, py + 62);
  g.lineTo(px + 18, py + 28);
  g.closePath();
  g.fill();
  g.fillStyle = "#1E3648";
  g.beginPath();
  g.moveTo(px - 5, py + 32);
  g.lineTo(px + 5, py + 32);
  g.lineTo(px + 8, py + 76);
  g.lineTo(px - 8, py + 76);
  g.closePath();
  g.fill();

  // Organic neck + angular editorial jawline & 1948 side-part hair
  g.fillStyle = "#6B98AE";
  g.fillRect(px - 14, py + 12, 28, 22);
  g.fillStyle = "#B8E6F5";
  g.beginPath();
  g.moveTo(px - 28, py - 24);
  g.quadraticCurveTo(px - 28, py - 52, px, py - 54);
  g.quadraticCurveTo(px + 28, py - 52, px + 28, py - 24);
  g.lineTo(px + 25, py + 2);
  g.lineTo(px + 15, py + 20);
  g.quadraticCurveTo(px, py + 28, px - 15, py + 20);
  g.lineTo(px - 25, py + 2);
  g.closePath();
  g.fill();
  // 1948 side-parted hair
  g.fillStyle = "#193042";
  g.beginPath();
  g.moveTo(px - 30, py - 18);
  g.quadraticCurveTo(px - 32, py - 56, px - 4, py - 58);
  g.quadraticCurveTo(px + 32, py - 58, px + 30, py - 18);
  g.quadraticCurveTo(px + 14, py - 38, px - 12, py - 34);
  g.closePath();
  g.fill();
  // Calm eyes, nose, mouth
  g.strokeStyle = "#142736";
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(px - 18, py - 12);
  g.lineTo(px - 6, py - 12);
  g.moveTo(px + 6, py - 12);
  g.lineTo(px + 18, py - 12);
  g.moveTo(px, py - 14);
  g.lineTo(px - 2, py + 2);
  g.moveTo(px - 9, py + 12);
  g.lineTo(px + 9, py + 12);
  g.stroke();
  g.restore();

  g.strokeStyle = "#66E3FF";
  g.lineWidth = 3.5;
  g.beginPath();
  g.arc(px, py, 76, 0, Math.PI * 2);
  g.stroke();

  g.save();
  g.globalAlpha = lock;
  g.textAlign = "left";
  g.fillStyle = "#7AD3F6";
  g.font = "800 19px 'Bahnschrift', Arial, sans-serif";
  g.fillText("KLAIM RISET DNA INDEPENDEN", 304, 374);
  g.fillStyle = "#FFFFFF";
  g.font = "900 40px 'Bahnschrift', Arial, sans-serif";
  g.fillText("CARL", 304, 432);
  g.fillText("“CHARLES” WEBB", 304, 480);
  g.fillStyle = "#C6E7F5";
  g.font = "700 21px 'Segoe UI', Arial, sans-serif";
  g.fillText("Insinyur Listrik · Melbourne", 304, 530);
  g.fillText("Lahir 1905 · Silsilah 4.000 Kerabat", 304, 566);
  g.restore();

  const pulse = 0.72 + 0.28 * Math.sin(sec * 3.0);
  g.fillStyle = `rgba(102, 227, 255, ${pulse})`;
  g.font = "700 19px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("PROF. DEREK ABBOTT & COLLEEN FITZPATRICK · JULI 2022", W / 2, 680);
}

/** S24 — South Australia Coroner dossier: FIXED text margins & stamp padding (zero clipping!). */
export function drawCoronerDossierCard(g: CanvasRenderingContext2D, W: number, H: number, _sec: number, u: number) {
  drawEditorialFrame(g, W, H, "STATUS HUKUM · KORONER AUSTRALIA SELATAN", "#F2C94C", "#18191E", "#0C0D12");

  // Manila archival folder with top tab & generous interior padding
  g.fillStyle = "#D4C5A3";
  g.beginPath();
  g.moveTo(74, 152);
  g.lineTo(74, 130);
  g.lineTo(290, 130);
  g.lineTo(314, 152);
  g.lineTo(W - 74, 152);
  g.lineTo(W - 74, 658);
  g.lineTo(74, 658);
  g.closePath();
  g.fill();
  g.strokeStyle = "#1E1B16";
  g.lineWidth = 4;
  g.stroke();

  g.fillStyle = "#1C1A17";
  g.font = "800 26px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("BERKAS KASUS SOMERTON (1948)", W / 2, 206);

  g.strokeStyle = "rgba(44, 38, 30, 0.35)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(106, 224);
  g.lineTo(W - 106, 224);
  g.stroke();

  // Clean two-column aligned metadata (guaranteed well inside folder margins!)
  const rows: ReadonlyArray<[string, string]> = [
    ["• Pengesahan Koroner", ":  MASIH DITUNGGU"],
    ["• Penyebab Kematian", ":  BELUM TERKONFIRMASI"],
    ["• Sandi Lima Baris", ":  BELUM TERPECAHKAN"],
  ];
  g.textAlign = "left";
  rows.forEach(([k, v], i) => {
    const ry = 278 + i * 50;
    g.fillStyle = "#2A251E";
    g.font = "700 20px 'Segoe UI', Arial, sans-serif";
    g.fillText(k, 102, ry);
    g.fillStyle = i === 0 ? "#8A4B0C" : "#7C2424";
    g.font = "800 20px 'Bahnschrift', Arial, sans-serif";
    g.fillText(v, 336, ry);
  });

  // Amber official seal with generous horizontal box padding (ZERO text overflow!)
  const sT = smoothstep(0.16, 0.56, u);
  g.save();
  g.translate(W / 2, 524);
  g.rotate(-0.06);
  g.globalAlpha = sT;
  g.strokeStyle = "#9C5A12";
  g.lineWidth = 6.5;
  g.beginPath();
  g.roundRect(-256, -46, 512, 92, 6);
  g.stroke();
  g.fillStyle = "rgba(242, 201, 76, 0.24)";
  g.fill();
  g.fillStyle = "#85460B";
  g.font = "900 32px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("PENGESAHAN MASIH DITUNGGU", 0, 12);
  g.restore();
}

/** S26 — Top-down evidence table texture with safely framed Tamam Shud scrap, spool & cipher sheet. */
export function drawFinaleTopDownTableTex(g: CanvasRenderingContext2D, W: number, H: number, sec: number, u: number) {
  g.fillStyle = "#1A1511";
  g.fillRect(0, 0, W, H);
  // Rich wood grain
  for (let i = 0; i < 64; i++) {
    g.strokeStyle = i % 2 === 0 ? "rgba(10, 7, 5, 0.36)" : "rgba(78, 56, 38, 0.22)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, i * 16.5);
    g.bezierCurveTo(W * 0.33, i * 16.5 + Math.sin(i) * 5, W * 0.66, i * 16.5 - Math.cos(i) * 5, W, i * 16.5);
    g.stroke();
  }

  // Open archival five-line cipher sheet centered cleanly
  g.save();
  g.translate(W / 2, H / 2 + 12);
  g.rotate(-0.03);
  g.fillStyle = "rgba(6, 4, 3, 0.45)";
  g.fillRect(-232, -166, 476, 344);
  g.fillStyle = "#E8DEC5";
  g.fillRect(-238, -172, 476, 344);
  g.strokeStyle = "#181410";
  g.lineWidth = 5.5;
  g.strokeRect(-238, -172, 476, 344);

  g.fillStyle = "#26211C";
  g.font = "800 31px 'Consolas', monospace";
  g.textAlign = "center";
  g.fillText("W R G O A B A B D", 0, -90);
  g.fillStyle = "#7D6F63";
  g.fillText("M L I A O I", 0, -36);
  g.strokeStyle = "#A3262A";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(-108, -46);
  g.lineTo(108, -46);
  g.stroke();
  g.fillStyle = "#26211C";
  g.fillText("W T B I M P A N E T P", 0, 18);
  g.fillText("M L I A B O A I A Q C", 0, 72);
  g.fillText("I T T M T S A M S T G Z", 0, 126);
  g.restore();

  // Torn deckle-edge "Tamám Shud" scrap resting cleanly inward top-left (zero edge clipping!)
  g.save();
  g.translate(W * 0.41, H * 0.25);
  g.rotate(0.08);
  g.fillStyle = "#F5ECD4";
  g.beginPath();
  g.moveTo(-116, -34);
  g.lineTo(-42, -40);
  g.lineTo(36, -32);
  g.lineTo(116, -38);
  g.lineTo(112, 36);
  g.lineTo(28, 30);
  g.lineTo(-48, 38);
  g.lineTo(-114, 32);
  g.closePath();
  g.fill();
  g.strokeStyle = "#1F1B16";
  g.lineWidth = 4;
  g.stroke();
  g.fillStyle = "#171410";
  g.font = "italic 700 30px 'Georgia', serif";
  g.textAlign = "center";
  g.fillText("Tamám Shud", 0, 10);
  g.restore();

  // Wooden orange thread spool resting safely inward top-right (zero edge clipping!)
  g.save();
  g.translate(W * 0.67, H * 0.24);
  // Outer wooden rim
  g.fillStyle = "#7E532E";
  g.beginPath();
  g.arc(0, 0, 42, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#1B120B";
  g.lineWidth = 4.5;
  g.stroke();
  // Wound orange thread ring
  g.fillStyle = "#F27B29";
  g.beginPath();
  g.arc(0, 0, 32, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#8C320A";
  g.lineWidth = 2.5;
  g.stroke();
  // Center wooden spindle borehole
  g.fillStyle = "#2A1B10";
  g.beginPath();
  g.arc(0, 0, 11, 0, Math.PI * 2);
  g.fill();
  // Loose curling orange thread tail
  g.strokeStyle = "#FF9436";
  g.lineWidth = 4;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(28, 16);
  g.quadraticCurveTo(56, 34, 42, 62);
  g.stroke();
  g.restore();

  // Smooth warm desk spotlight gently tightening over the unsolved cipher
  const rad = lerp(430, 305, smoothstep(0.12, 0.96, u)) + Math.sin(sec * 1.4) * 4;
  const spot = g.createRadialGradient(W / 2, H / 2, 55, W / 2, H / 2, rad);
  spot.addColorStop(0, "rgba(255, 224, 150, 0.14)");
  spot.addColorStop(0.65, "rgba(18, 16, 22, 0.20)");
  spot.addColorStop(1, "rgba(8, 10, 16, 0.88)");
  g.fillStyle = spot;
  g.fillRect(0, 0, W, H);
}
