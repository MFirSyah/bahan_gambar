/**
 * Procedural Canvas Textures & Crisp Evidence Insert Drawers
 * Series: "Siaran Pukul 01.12" (batch_20261207_siaran_0112)
 * Style: Moody Editorial 2D-on-3D — cool slate-indigo shadows, warm amber analog glow,
 *        crimson ON AIR accents, zero noisy photo textures, 100% deterministic.
 */
import * as THREE from "three";
import { hash2 } from "../../../lib/editorial25d";

export const makeCanvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  return [c, g];
};

export const makeDynamicCanvas = (w: number, h: number) => {
  const [canvas, ctx] = makeCanvas(w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return { canvas, ctx, tex };
};

const finishTex = (
  c: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  wrap = false,
): THREE.CanvasTexture => {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
};

/** Studio acoustic ribbed slat & slate-indigo plaster wall. */
export const makeAcousticWallTex = (repeatX = 2): THREE.CanvasTexture => {
  const W = 512;
  const H = 512;
  const [c, g] = makeCanvas(W, H);

  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#151E2E");
  bg.addColorStop(0.55, "#1E2B40");
  bg.addColorStop(1, "#121A27");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // Subtle acoustic foam / wood-slat ribs in upper zone
  for (let x = 0; x < W; x += 16) {
    g.fillStyle = x % 32 === 0 ? "rgba(44, 58, 78, 0.55)" : "rgba(10, 15, 24, 0.55)";
    g.fillRect(x, 28, 8, H * 0.54);
  }
  // Soft painterly blotches so wall reads painted, not sterile digital
  for (let i = 0; i < 28; i++) {
    const bx = hash2(i, 3.1) * W;
    const by = hash2(i, 7.4) * H;
    const br = 30 + hash2(i, 9.2) * 75;
    const rg = g.createRadialGradient(bx, by, 2, bx, by, br);
    rg.addColorStop(0, i % 2 === 0 ? "rgba(12, 17, 27, 0.25)" : "rgba(86, 112, 145, 0.10)");
    rg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = rg;
    g.fillRect(bx - br, by - br, br * 2, br * 2);
  }

  // Horizontal wood trim rail
  const dadoY = Math.round(H * 0.62);
  g.fillStyle = "#3E2F26";
  g.fillRect(0, dadoY - 8, W, 16);
  g.fillStyle = "rgba(245, 181, 103, 0.16)";
  g.fillRect(0, dadoY - 8, W, 3);

  // Lower dark acoustic wainscoting
  g.fillStyle = "#141D2B";
  g.fillRect(0, dadoY + 8, W, H - dadoY - 8);
  g.strokeStyle = "rgba(10, 13, 21, 0.5)";
  g.lineWidth = 2;
  for (let x = 0; x < W; x += 64) {
    g.strokeRect(x + 8, dadoY + 24, 48, H - dadoY - 44);
  }
  return finishTex(c, repeatX, 1, repeatX > 1);
};

/** Foggy hilltop night vista seen through the tall broadcast studio window. */
export const makeHilltopVistaTex = (): THREE.CanvasTexture => {
  const W = 512;
  const H = 640;
  const [c, g] = makeCanvas(W, H);

  // Lifted cool slate-indigo midnight sky with low mist glow
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#0A111E");
  sky.addColorStop(0.45, "#15243A");
  sky.addColorStop(0.78, "#263D59");
  sky.addColorStop(1, "#18273B");
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  // Faint stars high above
  for (let i = 0; i < 42; i++) {
    const sx = hash2(i, 1.7) * W;
    const sy = hash2(i, 2.9) * H * 0.36;
    const r = 0.7 + hash2(i, 4.1) * 1.4;
    g.fillStyle = `rgba(210, 228, 250, ${0.18 + hash2(i, 5.3) * 0.38})`;
    g.beginPath();
    g.arc(sx, sy, r, 0, Math.PI * 2);
    g.fill();
  }

  // Soft veiled moon halo behind clouds
  const moonG = g.createRadialGradient(W * 0.74, H * 0.22, 8, W * 0.74, H * 0.22, 130);
  moonG.addColorStop(0, "rgba(195, 220, 248, 0.28)");
  moonG.addColorStop(0.35, "rgba(125, 162, 204, 0.11)");
  moonG.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = moonG;
  g.fillRect(0, 0, W, H * 0.55);

  // Distant pine ridge (foggy)
  g.fillStyle = "#192A40";
  g.beginPath();
  g.moveTo(0, H);
  for (let x = 0; x <= W; x += 16) {
    const ridge = H * 0.63 + Math.sin(x * 0.012) * 26 - (hash2(x, 8.1) * 28);
    g.lineTo(x, ridge);
  }
  g.lineTo(W, H);
  g.closePath();
  g.fill();

  // Radio transmitter lattice tower silhouette on left-center ridge
  const tx = W * 0.33;
  const tTop = H * 0.14;
  const tBot = H * 0.72;
  g.strokeStyle = "#0F1928";
  g.lineWidth = 3.2;
  g.beginPath();
  g.moveTo(tx - 3, tTop);
  g.lineTo(tx - 32, tBot);
  g.moveTo(tx + 3, tTop);
  g.lineTo(tx + 32, tBot);
  g.stroke();
  g.lineWidth = 2;
  const steps = 11;
  for (let i = 0; i < steps; i++) {
    const f0 = i / steps;
    const f1 = (i + 1) / steps;
    const y0 = tTop + (tBot - tTop) * f0;
    const y1 = tTop + (tBot - tTop) * f1;
    const w0 = 3 + 29 * f0;
    const w1 = 3 + 29 * f1;
    g.beginPath();
    g.moveTo(tx - w0, y0);
    g.lineTo(tx + w0, y0);
    g.lineTo(tx - w1, y1);
    g.moveTo(tx - w0, y0);
    g.lineTo(tx + w1, y1);
    g.stroke();
  }
  // Guy wires
  g.strokeStyle = "rgba(18, 29, 44, 0.55)";
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(tx, tTop + 55);
  g.lineTo(tx - 150, tBot);
  g.moveTo(tx, tTop + 55);
  g.lineTo(tx + 150, tBot);
  g.stroke();

  // Horizontal mist bands
  const mist = g.createLinearGradient(0, H * 0.58, 0, H * 0.86);
  mist.addColorStop(0, "rgba(110, 148, 188, 0)");
  mist.addColorStop(0.5, "rgba(110, 148, 188, 0.22)");
  mist.addColorStop(1, "rgba(16, 26, 40, 0)");
  g.fillStyle = mist;
  g.fillRect(0, H * 0.58, W, H * 0.3);

  // Foreground dark pine silhouettes
  const drawPine = (px: number, baseY: number, h: number, w: number, col: string) => {
    g.fillStyle = col;
    for (let t = 0; t < 4; t++) {
      const f = t / 4;
      const ty = baseY - h + f * h * 0.72;
      const tw = w * (0.35 + f * 0.65);
      g.beginPath();
      g.moveTo(px, ty);
      g.lineTo(px - tw, ty + h * 0.36);
      g.lineTo(px + tw, ty + h * 0.36);
      g.closePath();
      g.fill();
    }
  };
  for (let i = 0; i < 16; i++) {
    const px = i * 36 - 10 + hash2(i, 12.1) * 20;
    const ph = 110 + hash2(i, 13.7) * 115;
    drawPine(px, H * 0.96, ph, 26 + hash2(i, 15.2) * 16, i % 2 === 0 ? "#0B1320" : "#0F1A2B");
  }
  return finishTex(c);
};

/** Diagonal checkerboard terrazzo floor — locks eye into dramatic 9:16 vertical perspective. */
export const makeCorridorTileTex = (repeatX = 2.5, repeatY = 10): THREE.CanvasTexture => {
  const S = 256;
  const [c, g] = makeCanvas(S, S);
  g.fillStyle = "#162030";
  g.fillRect(0, 0, S, S);

  // Rotate 45 deg conceptually using diamonds
  const half = S / 2;
  const drawDiamond = (cx: number, cy: number, col: string) => {
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(cx, cy - half);
    g.lineTo(cx + half, cy);
    g.lineTo(cx, cy + half);
    g.lineTo(cx - half, cy);
    g.closePath();
    g.fill();
    g.strokeStyle = "#0B1019";
    g.lineWidth = 3;
    g.stroke();
  };
  drawDiamond(half, half, "#26354B");
  drawDiamond(0, 0, "#26354B");
  drawDiamond(S, 0, "#26354B");
  drawDiamond(0, S, "#26354B");
  drawDiamond(S, S, "#26354B");

  // Terrazzo speckles & subtle sheen scuffs
  for (let i = 0; i < 160; i++) {
    const sx = hash2(i, 2.2) * S;
    const sy = hash2(i, 6.7) * S;
    g.fillStyle = i % 3 === 0 ? "rgba(180, 205, 232, 0.08)" : "rgba(8, 12, 20, 0.16)";
    g.fillRect(sx, sy, 2 + hash2(i, 9.1) * 3, 2);
  }
  return finishTex(c, repeatX, repeatY, true);
};

/** Radio station corridor wall with metal cable conduit & damp streaks. */
export const makeStationCorridorWallTex = (repeatX = 4): THREE.CanvasTexture => {
  const W = 512;
  const H = 512;
  const [c, g] = makeCanvas(W, H);

  const upper = g.createLinearGradient(0, 0, 0, H * 0.64);
  upper.addColorStop(0, "#192436");
  upper.addColorStop(0.4, "#26364E");
  upper.addColorStop(1, "#1E2C40");
  g.fillStyle = upper;
  g.fillRect(0, 0, W, H * 0.64);

  // Painterly plaster toning
  for (let i = 0; i < 36; i++) {
    const bx = hash2(i, 4.1) * W;
    const by = hash2(i, 5.2) * H * 0.64;
    const br = 24 + hash2(i, 6.3) * 70;
    const rg = g.createRadialGradient(bx, by, 2, bx, by, br);
    rg.addColorStop(0, i % 2 === 0 ? "rgba(12, 18, 29, 0.24)" : "rgba(84, 110, 142, 0.11)");
    rg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = rg;
    g.fillRect(bx - br, by - br, br * 2, br * 2);
  }

  // High horizontal metal broadcast cable conduit
  g.fillStyle = "#101723";
  g.fillRect(0, 44, W, 12);
  g.fillStyle = "rgba(140, 175, 210, 0.2)";
  g.fillRect(0, 44, W, 2.5);
  for (let x = 32; x < W; x += 128) {
    g.fillStyle = "#2E3C50";
    g.fillRect(x, 40, 8, 20);
  }

  // Thin vertical panel seams
  g.strokeStyle = "rgba(11, 16, 25, 0.35)";
  g.lineWidth = 2;
  for (let x = 0; x < W; x += 128) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, H * 0.64);
    g.stroke();
  }

  // Dark dado + thin burgundy-amber vintage station stripe
  const dy = Math.round(H * 0.64);
  g.fillStyle = "#5A282D";
  g.fillRect(0, dy - 7, W, 11);
  g.fillStyle = "#151F2E";
  g.fillRect(0, dy + 4, W, H - dy - 4);
  g.fillStyle = "#0E1520";
  g.fillRect(0, H - 22, W, 22);
  return finishTex(c, repeatX, 1, repeatX > 1);
};

/** Aged concrete archive wall with form-tie dots & vertical damp stains. */
export const makeArchiveWallTex = (repeatX = 2): THREE.CanvasTexture => {
  const W = 512;
  const H = 512;
  const [c, g] = makeCanvas(W, H);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#141D2A");
  bg.addColorStop(0.5, "#1E2B3B");
  bg.addColorStop(1, "#121923");
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  g.strokeStyle = "rgba(9, 13, 20, 0.42)";
  g.lineWidth = 2;
  for (let x = 0; x < W; x += 128) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, H);
    g.stroke();
  }
  for (let y = 0; y < H; y += 128) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }
  // Concrete form-tie holes (Ref 01 tactile motif)
  g.fillStyle = "rgba(8, 12, 18, 0.62)";
  for (let x = 32; x < W; x += 128) {
    for (let y = 32; y < H; y += 128) {
      g.beginPath();
      g.arc(x, y, 4, 0, Math.PI * 2);
      g.arc(x + 64, y, 4, 0, Math.PI * 2);
      g.fill();
    }
  }
  // Water drips
  for (let i = 0; i < 24; i++) {
    const dx = hash2(i, 11.1) * W;
    const dl = 80 + hash2(i, 12.2) * 200;
    const dg = g.createLinearGradient(0, 0, 0, dl);
    dg.addColorStop(0, "rgba(9, 14, 22, 0.36)");
    dg.addColorStop(1, "rgba(9, 14, 22, 0)");
    g.fillStyle = dg;
    g.fillRect(dx, 0, 3 + hash2(i, 13.3) * 4, dl);
  }
  return finishTex(c, repeatX, 1, repeatX > 1);
};

/** Dark warm wood plank texture for broadcast booth & attic crawlspace. */
export const makeWoodPlankTex = (repeatX = 3, repeatY = 5): THREE.CanvasTexture => {
  const W = 256;
  const H = 256;
  const [c, g] = makeCanvas(W, H);
  g.fillStyle = "#2A201B";
  g.fillRect(0, 0, W, H);
  const rows = 6;
  const rh = H / rows;
  for (let r = 0; r < rows; r++) {
    const shade = Math.round((hash2(r, 1.5) - 0.5) * 18);
    g.fillStyle = `rgb(${44 + shade}, ${33 + shade}, ${27 + shade})`;
    g.fillRect(0, r * rh, W, rh - 2);
    g.fillStyle = "#140F0C";
    g.fillRect(0, (r + 1) * rh - 2, W, 2);
    // Plank joint
    const jx = ((r * 97 + 40) % (W - 24)) + 12;
    g.fillRect(jx, r * rh, 2, rh);
    // Subtle grain streaks
    g.strokeStyle = "rgba(18, 12, 9, 0.25)";
    g.lineWidth = 1;
    for (let k = 0; k < 4; k++) {
      const gy = r * rh + 6 + k * 9;
      g.beginPath();
      g.moveTo(0, gy);
      g.lineTo(W, gy + (hash2(r * 5 + k, 4.4) - 0.5) * 4);
      g.stroke();
    }
  }
  return finishTex(c, repeatX, repeatY, true);
};

/** Illuminated or dim ON AIR lightbox sign texture. */
export const makeOnAirSignTex = (lit: boolean): THREE.CanvasTexture => {
  const W = 512;
  const H = 160;
  const [c, g] = makeCanvas(W, H);
  g.fillStyle = "#10131C";
  g.fillRect(0, 0, W, H);
  if (lit) {
    const rg = g.createRadialGradient(W / 2, H / 2, 16, W / 2, H / 2, W * 0.56);
    rg.addColorStop(0, "#FF4A57");
    rg.addColorStop(0.55, "#B81D2B");
    rg.addColorStop(1, "#4A0C14");
    g.fillStyle = rg;
  } else {
    g.fillStyle = "#2A151A";
  }
  g.fillRect(14, 14, W - 28, H - 28);
  g.strokeStyle = "#080A0F";
  g.lineWidth = 8;
  g.strokeRect(14, 14, W - 28, H - 28);

  g.font = "900 84px 'Bahnschrift', 'Segoe UI', Arial, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  if (lit) {
    g.shadowColor = "rgba(255, 190, 195, 0.9)";
    g.shadowBlur = 18;
    g.fillStyle = "#FFF4F4";
  } else {
    g.fillStyle = "#62353B";
  }
  g.fillText("ON AIR", W / 2, H / 2 + 4);
  g.shadowBlur = 0;
  return finishTex(c);
};

/** Station door texture (STUDIO 1 or RUANG ARSIP · EXT 02). */
export const makeStationDoorTex = (opts: {
  title: string;
  subtitle: string;
  windowGlow?: string;
  condensation?: number;
}): THREE.CanvasTexture => {
  const W = 384;
  const H = 768;
  const [c, g] = makeCanvas(W, H);
  g.fillStyle = "#232A35";
  g.fillRect(0, 0, W, H);
  // Subtle wood/steel panel bevel
  g.fillStyle = "#2C3442";
  g.fillRect(16, 16, W - 32, H - 32);
  g.strokeStyle = "#0F131B";
  g.lineWidth = 6;
  g.strokeRect(16, 16, W - 32, H - 32);

  // Upper frosted glass pane
  const gx = 58;
  const gy = 68;
  const gw = W - 116;
  const gh = 260;
  g.fillStyle = opts.windowGlow ?? "#132030";
  g.fillRect(gx, gy, gw, gh);
  // Diagonal glass reflection
  g.fillStyle = "rgba(180, 218, 245, 0.08)";
  g.beginPath();
  g.moveTo(gx, gy + 120);
  g.lineTo(gx + 130, gy);
  g.lineTo(gx + 185, gy);
  g.lineTo(gx, gy + 175);
  g.closePath();
  g.fill();

  // Optional breath condensation mist on glass
  if (opts.condensation && opts.condensation > 0.01) {
    const a = Math.min(1, opts.condensation);
    const cg = g.createRadialGradient(gx + gw * 0.52, gy + gh * 0.56, 8, gx + gw * 0.52, gy + gh * 0.56, 86);
    cg.addColorStop(0, `rgba(218, 236, 250, ${0.68 * a})`);
    cg.addColorStop(0.55, `rgba(178, 210, 235, ${0.32 * a})`);
    cg.addColorStop(1, "rgba(178, 210, 235, 0)");
    g.fillStyle = cg;
    g.fillRect(gx, gy, gw, gh);
  }
  g.strokeStyle = "#10141D";
  g.lineWidth = 8;
  g.strokeRect(gx, gy, gw, gh);

  // Brass/steel plaque
  g.fillStyle = "#151B24";
  g.fillRect(62, 366, W - 124, 72);
  g.strokeStyle = "#C9A154";
  g.lineWidth = 3;
  g.strokeRect(62, 366, W - 124, 72);
  g.fillStyle = "#F2E4C6";
  g.textAlign = "center";
  g.font = "800 28px 'Bahnschrift', 'Segoe UI', sans-serif";
  g.fillText(opts.title, W / 2, 398);
  g.fillStyle = "#D8B36A";
  g.font = "700 18px 'Bahnschrift', 'Segoe UI', sans-serif";
  g.fillText(opts.subtitle, W / 2, 424);

  // Lower recessed panel
  g.strokeStyle = "#141923";
  g.lineWidth = 4;
  g.strokeRect(56, 476, W - 112, 224);

  // Handle plate on right side
  g.fillStyle = "#7D8796";
  g.fillRect(W - 64, 412, 26, 76);
  g.fillStyle = "#B8C2D0";
  g.fillRect(W - 92, 444, 50, 12);
  g.strokeStyle = "#0D1017";
  g.lineWidth = 2;
  g.strokeRect(W - 92, 444, 50, 12);
  return finishTex(c);
};

/** Soft vertical light shaft / volumetric cone texture with feathered side edges. */
export const makeLightBeamTex = (rgb = "245, 188, 108"): THREE.CanvasTexture => {
  const W = 256;
  const H = 512;
  const [c, g] = makeCanvas(W, H);
  // Build soft feathered beam row-by-row horizontally so there are ZERO hard diagonal seams!
  for (let y = 0; y < H; y += 2) {
    const vf = y / H;
    const vAlpha = Math.pow(1 - vf, 1.45) * 0.32;
    const halfW = W * (0.18 + vf * 0.31);
    const hg = g.createLinearGradient(W / 2 - halfW, y, W / 2 + halfW, y);
    hg.addColorStop(0, `rgba(${rgb}, 0)`);
    hg.addColorStop(0.28, `rgba(${rgb}, ${vAlpha * 0.55})`);
    hg.addColorStop(0.5, `rgba(${rgb}, ${vAlpha})`);
    hg.addColorStop(0.72, `rgba(${rgb}, ${vAlpha * 0.55})`);
    hg.addColorStop(1, `rgba(${rgb}, 0)`);
    g.fillStyle = hg;
    g.fillRect(0, y, W, 2);
  }
  return finishTex(c);
};

/** Soft radial practical lamp / beacon glow sprite texture. */
export const makeRadialGlowTex = (rgb = "255, 72, 86"): THREE.CanvasTexture => {
  const S = 256;
  const [c, g] = makeCanvas(S, S);
  const rg = g.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S / 2);
  rg.addColorStop(0, `rgba(${rgb}, 0.95)`);
  rg.addColorStop(0.28, `rgba(${rgb}, 0.45)`);
  rg.addColorStop(0.68, `rgba(${rgb}, 0.12)`);
  rg.addColorStop(1, `rgba(${rgb}, 0)`);
  g.fillStyle = rg;
  g.fillRect(0, 0, S, S);
  return finishTex(c);
};

/** Analog broadcast console VU meters + fader deck texture. */
export const drawRadioConsoleVU = (
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sec: number,
  level: number,
) => {
  ctx.fillStyle = "#181E28";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#0B0E14";
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  // Two warm illuminated VU meter windows
  for (let m = 0; m < 2; m++) {
    const mx = 28 + m * (W / 2 - 14);
    const my = 24;
    const mw = W / 2 - 42;
    const mh = H * 0.44;
    const mg = ctx.createLinearGradient(0, my, 0, my + mh);
    mg.addColorStop(0, "#FFE0A0");
    mg.addColorStop(1, "#D6943B");
    ctx.fillStyle = mg;
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = "#0F1219";
    ctx.lineWidth = 4;
    ctx.strokeRect(mx, my, mw, mh);

    // Scale arc
    ctx.strokeStyle = "#2E2115";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx + mw / 2, my + mh + 22, mh * 0.88, Math.PI * 1.24, Math.PI * 1.76);
    ctx.stroke();
    // Red peak zone
    ctx.strokeStyle = "#B81D2B";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(mx + mw / 2, my + mh + 22, mh * 0.88, Math.PI * 1.62, Math.PI * 1.76);
    ctx.stroke();

    // Animated deterministic needle
    const osc =
      0.5 +
      0.32 * Math.sin(sec * (5.2 + m * 1.3)) +
      0.18 * Math.sin(sec * (11.7 - m * 2.1));
    const val = Math.max(0.04, Math.min(1, level * osc));
    const ang = Math.PI * (1.26 + val * 0.48);
    const pivotX = mx + mw / 2;
    const pivotY = my + mh + 18;
    ctx.strokeStyle = "#18110C";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(pivotX + Math.cos(ang) * (mh * 0.96), pivotY + Math.sin(ang) * (mh * 0.96));
    ctx.stroke();

    ctx.fillStyle = "#2A1C10";
    ctx.font = "800 16px 'Bahnschrift', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(m === 0 ? "VU · L" : "VU · R", mx + mw / 2, my + mh - 10);
  }

  // Lower fader tracks & knobs
  const fTop = H * 0.58;
  const fH = H * 0.34;
  for (let i = 0; i < 6; i++) {
    const fx = 52 + i * ((W - 104) / 5);
    ctx.fillStyle = "#0B0E14";
    ctx.fillRect(fx - 4, fTop, 8, fH);
    const pos = 0.25 + 0.55 * hash2(i, 7.7);
    ctx.fillStyle = i === 0 ? "#E53946" : "#C8D2DF";
    ctx.fillRect(fx - 15, fTop + pos * (fH - 18), 30, 18);
    ctx.strokeStyle = "#090B10";
    ctx.lineWidth = 2;
    ctx.strokeRect(fx - 15, fTop + pos * (fH - 18), 30, 18);
  }
};

// ---------------------------------------------------------------------------
// Crisp, 100%-legible Evidence Insert Drawers (768 x 768 dynamic canvases)
// ---------------------------------------------------------------------------

/** Vintage station wall clock moving from 01:11 into 01:12 (or fixed time). */
export const drawAnalogClock = (
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  hour: number,
  minute: number,
  second: number,
  label = "STUDIO 1 · WIB",
) => {
  ctx.fillStyle = "#131C2B";
  ctx.fillRect(0, 0, W, H);
  const cx = W / 2;
  const cy = H * 0.44;
  const R = Math.min(W, H) * 0.36;

  // Outer vignette glow
  const vg = ctx.createRadialGradient(cx, cy, R * 0.8, cx, cy, W * 0.65);
  vg.addColorStop(0, "rgba(245, 185, 102, 0.16)");
  vg.addColorStop(1, "rgba(8, 12, 20, 0.7)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // Brass/steel bezel
  ctx.fillStyle = "#1E2530";
  ctx.beginPath();
  ctx.arc(cx, cy, R + 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#090C12";
  ctx.lineWidth = 10;
  ctx.stroke();

  // Aged parchment dial
  const dg = ctx.createRadialGradient(cx - 25, cy - 30, 15, cx, cy, R);
  dg.addColorStop(0, "#F3E8D2");
  dg.addColorStop(0.75, "#D9C9AA");
  dg.addColorStop(1, "#A89678");
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#2E251D";
  ctx.lineWidth = 6;
  ctx.stroke();

  // Ticks & numerals
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const major = i % 5 === 0;
    ctx.strokeStyle = major ? "#14161D" : "#564A3D";
    ctx.lineWidth = major ? 6 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (R - (major ? 26 : 14)), cy + Math.sin(a) * (R - (major ? 26 : 14)));
    ctx.lineTo(cx + Math.cos(a) * (R - 6), cy + Math.sin(a) * (R - 6));
    ctx.stroke();
  }
  ctx.fillStyle = "#14161D";
  ctx.font = "900 38px 'Bahnschrift', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const [n, aIdx] of [[12, 0], [3, 3], [6, 6], [9, 9]]) {
    const a = (aIdx / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(String(n), cx + Math.cos(a) * (R - 58), cy + Math.sin(a) * (R - 58));
  }
  ctx.fillStyle = "#5B4A38";
  ctx.font = "700 18px 'Bahnschrift', sans-serif";
  ctx.fillText(label, cx, cy + R * 0.42);

  // Hour, minute, crimson second hand
  const hAng = (((hour % 12) + minute / 60) / 12) * Math.PI * 2 - Math.PI / 2;
  const mAng = ((minute + second / 60) / 60) * Math.PI * 2 - Math.PI / 2;
  const sAng = (second / 60) * Math.PI * 2 - Math.PI / 2;

  ctx.strokeStyle = "#11131B";
  ctx.lineCap = "round";
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(hAng) * (R * 0.5), cy + Math.sin(hAng) * (R * 0.5));
  ctx.stroke();

  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(mAng) * (R * 0.74), cy + Math.sin(mAng) * (R * 0.74));
  ctx.stroke();

  ctx.strokeStyle = "#D92B3A";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(sAng) * 34, cy - Math.sin(sAng) * 34);
  ctx.lineTo(cx + Math.cos(sAng) * (R * 0.84), cy + Math.sin(sAng) * (R * 0.84));
  ctx.stroke();

  ctx.fillStyle = "#14161D";
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.fill();

  // Digital sub-readout plaque below clock
  const mm = String(Math.floor(minute)).padStart(2, "0");
  const hh = String(Math.floor(hour)).padStart(2, "0");
  const ss = String(Math.floor(second) % 60).padStart(2, "0");
  ctx.fillStyle = "#0B0E15";
  ctx.fillRect(cx - 165, H * 0.84 - 40, 330, 80);
  ctx.strokeStyle = "#D92B3A";
  ctx.lineWidth = 4;
  ctx.strokeRect(cx - 165, H * 0.84 - 40, 330, 80);
  ctx.fillStyle = "#FF5563";
  ctx.font = "900 54px 'Consolas', 'Bahnschrift', monospace";
  ctx.fillText(`${hh}:${mm}:${ss}`, cx, H * 0.84 + 3);
};

/** Answering machine insert with glowing message number, red LED & live voice waveform. */
export const drawAnsweringMachine = (
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: { msgLabel: string; sourceLabel: string; statusLabel: string; sec: number; playing: boolean; accent?: string },
) => {
  ctx.fillStyle = "#101622";
  ctx.fillRect(0, 0, W, H);
  // Metallic unit chassis
  ctx.fillStyle = "#222A36";
  ctx.fillRect(46, 130, W - 92, H - 260);
  ctx.strokeStyle = "#080B10";
  ctx.lineWidth = 8;
  ctx.strokeRect(46, 130, W - 92, H - 260);

  // Header strip & blinking red LED
  ctx.fillStyle = "#171D27";
  ctx.fillRect(68, 154, W - 136, 70);
  const blink = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(opts.sec * 5.4));
  ctx.fillStyle = `rgba(255, 62, 78, ${blink})`;
  ctx.beginPath();
  ctx.arc(114, 189, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#E8EEF5";
  ctx.font = "800 28px 'Bahnschrift', sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("MESIN PENJAWAB · STUDIO 1", 148, 190);

  // Crisp glowing OLED/LCD display
  const sx = 76;
  const sy = 250;
  const sw = W - 152;
  const sh = 276;
  const accent = opts.accent ?? "#FF4C5B";
  ctx.fillStyle = "#080F18";
  ctx.fillRect(sx, sy, sw, sh);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(sx, sy, sw, sh);

  ctx.fillStyle = accent;
  ctx.font = "900 58px 'Consolas', 'Bahnschrift', monospace";
  ctx.textAlign = "center";
  ctx.fillText(opts.msgLabel, W / 2, sy + 64);

  ctx.fillStyle = "#D8E8F8";
  ctx.font = "800 28px 'Bahnschrift', sans-serif";
  ctx.fillText(opts.sourceLabel, W / 2, sy + 116);

  // Animated deterministic waveform bars
  const bars = 28;
  const bw = (sw - 80) / bars;
  for (let i = 0; i < bars; i++) {
    const env = Math.sin(((i + 0.5) / bars) * Math.PI);
    const amp = opts.playing
      ? (0.18 + 0.82 * Math.abs(Math.sin(opts.sec * 7.8 + i * 0.65) * Math.cos(opts.sec * 3.1 - i * 0.35))) * env
      : 0.08;
    const bh = Math.max(6, amp * 88);
    ctx.fillStyle = i % 3 === 0 ? accent : "#F5CB4C";
    ctx.fillRect(sx + 40 + i * bw + 2, sy + 206 - bh / 2, bw - 5, bh);
  }

  ctx.fillStyle = "#8BA8C7";
  ctx.font = "700 21px 'Consolas', monospace";
  ctx.fillText(opts.statusLabel, W / 2, sy + sh - 18);

  // Cassette indicator buttons below
  const labels = ["PLAY", "STOP", "REW", "DEL"];
  for (let i = 0; i < 4; i++) {
    const bx = 94 + i * 150;
    ctx.fillStyle = i === 0 && opts.playing ? "#B82532" : "#2F3949";
    ctx.fillRect(bx, 558, 128, 52);
    ctx.strokeStyle = "#090C12";
    ctx.lineWidth = 4;
    ctx.strokeRect(bx, 558, 128, 52);
    ctx.fillStyle = "#EEF2F7";
    ctx.font = "800 22px 'Bahnschrift', sans-serif";
    ctx.fillText(labels[i], bx + 64, 585);
  }
};

/** Studio desk telephone Caller ID glowing macro insert (`EXT 02 — RUANG ARSIP`). */
export const drawCallerIdPhone = (
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: { line1: string; line2: string; line3: string; sec: number; color?: string },
) => {
  ctx.fillStyle = "#0B111C";
  ctx.fillRect(0, 0, W, H);
  const col = opts.color ?? "#66E3FF";
  const pulse = 0.82 + 0.18 * Math.sin(opts.sec * 4.5);

  // Desk phone casing
  ctx.fillStyle = "#1E2633";
  ctx.fillRect(54, 150, W - 108, H - 300);
  ctx.strokeStyle = "#080B10";
  ctx.lineWidth = 9;
  ctx.strokeRect(54, 150, W - 108, H - 300);

  // Backlit screen glow
  const gx = 92;
  const gy = 212;
  const gw = W - 184;
  const gh = 264;
  const rg = ctx.createRadialGradient(W / 2, gy + gh / 2, 20, W / 2, gy + gh / 2, 340);
  rg.addColorStop(0, `rgba(102, 227, 255, ${0.24 * pulse})`);
  rg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = rg;
  ctx.fillRect(0, 80, W, H - 160);

  ctx.fillStyle = "#071824";
  ctx.fillRect(gx, gy, gw, gh);
  ctx.strokeStyle = col;
  ctx.lineWidth = 5;
  ctx.strokeRect(gx, gy, gw, gh);

  // Subtle scanlines
  ctx.fillStyle = "rgba(102, 227, 255, 0.05)";
  for (let y = gy; y < gy + gh; y += 6) ctx.fillRect(gx, y, gw, 2);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#9CDFF0";
  ctx.font = "700 25px 'Consolas', monospace";
  ctx.fillText(opts.line1, W / 2, gy + 56);

  ctx.fillStyle = col;
  ctx.font = "900 94px 'Bahnschrift', 'Consolas', sans-serif";
  ctx.fillText(opts.line2, W / 2, gy + 144);

  ctx.fillStyle = "#FFE59A";
  ctx.font = "800 34px 'Bahnschrift', sans-serif";
  ctx.fillText(opts.line3, W / 2, gy + 220);

  // Keypad hints
  for (let r = 0; r < 2; r++) {
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = "#2C3748";
      ctx.fillRect(118 + k * 140, 514 + r * 44, 112, 30);
    }
  }
};

/** Security gate CCTV monitor showing empty foggy hill road (`22:00 TERGEMBOK`). */
export const drawSecurityMonitor = (
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sec: number,
) => {
  ctx.fillStyle = "#0B1118";
  ctx.fillRect(0, 0, W, H);
  // Monitor frame
  ctx.fillStyle = "#1F2630";
  ctx.fillRect(42, 110, W - 84, H - 220);
  ctx.strokeStyle = "#07090D";
  ctx.lineWidth = 8;
  ctx.strokeRect(42, 110, W - 84, H - 220);

  const sx = 72;
  const sy = 144;
  const sw = W - 144;
  const sh = H - 288;
  const bg = ctx.createLinearGradient(0, sy, 0, sy + sh);
  bg.addColorStop(0, "#0C181C");
  bg.addColorStop(0.55, "#193136");
  bg.addColorStop(1, "#0E1D21");
  ctx.fillStyle = bg;
  ctx.fillRect(sx, sy, sw, sh);

  // Foggy mountain access road converging to iron gate
  ctx.fillStyle = "#223D42";
  ctx.beginPath();
  ctx.moveTo(sx + sw * 0.1, sy + sh);
  ctx.lineTo(sx + sw * 0.42, sy + sh * 0.48);
  ctx.lineTo(sx + sw * 0.58, sy + sh * 0.48);
  ctx.lineTo(sx + sw * 0.9, sy + sh);
  ctx.closePath();
  ctx.fill();

  // Iron gate bars & heavy chain silhouette
  ctx.strokeStyle = "#0A1417";
  ctx.lineWidth = 7;
  const gy = sy + sh * 0.44;
  ctx.strokeRect(sx + sw * 0.24, gy - 85, sw * 0.52, 130);
  for (let i = 1; i < 8; i++) {
    const bx = sx + sw * 0.24 + (sw * 0.52 * i) / 8;
    ctx.beginPath();
    ctx.moveTo(bx, gy - 85);
    ctx.lineTo(bx, gy + 45);
    ctx.stroke();
  }
  // Padlock icon centered on gate
  ctx.fillStyle = "#9CE6C8";
  ctx.fillRect(W / 2 - 18, gy - 20, 36, 32);
  ctx.strokeStyle = "#9CE6C8";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(W / 2, gy - 22, 13, Math.PI, 0);
  ctx.stroke();

  // Subtle scanlines + slow fog drift
  const drift = Math.sin(sec * 0.6) * 28;
  const fg = ctx.createRadialGradient(W / 2 + drift, gy + 10, 10, W / 2 + drift, gy + 10, 260);
  fg.addColorStop(0, "rgba(145, 224, 210, 0.16)");
  fg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = fg;
  ctx.fillRect(sx, sy, sw, sh);

  ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
  for (let y = sy; y < sy + sh; y += 5) ctx.fillRect(sx, y, sw, 2);

  // Crisp CCTV overlay HUD
  ctx.fillStyle = "#8DF0C8";
  ctx.font = "800 26px 'Consolas', monospace";
  ctx.textAlign = "left";
  ctx.fillText("CAM 01 · GERBANG BUKIT", sx + 22, sy + 42);
  ctx.fillText("TERGEMBOK SEJAK 22:00", sx + 22, sy + sh - 26);

  const recOn = Math.sin(sec * 4.2) > -0.2;
  if (recOn) {
    ctx.fillStyle = "#FF4E5B";
    ctx.beginPath();
    ctx.arc(sx + sw - 92, sy + 34, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#E4FFF4";
  ctx.textAlign = "right";
  ctx.fillText("REC", sx + sw - 26, sy + 42);
  ctx.fillText("01:16 WIB", sx + sw - 26, sy + sh - 26);
};

/** Macro evidence: EXT 02 wall jack with cleanly snipped telephone cord. */
export const drawCutPhoneWall = (ctx: CanvasRenderingContext2D, W: number, H: number, sec: number) => {
  ctx.fillStyle = "#16202E";
  ctx.fillRect(0, 0, W, H);
  // Warm flashlight circle across concrete wall
  const fx = W * 0.5 + Math.sin(sec * 0.9) * 14;
  const fy = H * 0.5 + Math.cos(sec * 0.7) * 10;
  const fg = ctx.createRadialGradient(fx, fy, 40, fx, fy, 360);
  fg.addColorStop(0, "rgba(245, 214, 152, 0.34)");
  fg.addColorStop(0.6, "rgba(140, 165, 195, 0.10)");
  fg.addColorStop(1, "rgba(7, 11, 18, 0.78)");
  ctx.fillStyle = fg;
  ctx.fillRect(0, 0, W, H);

  // Wall phone socket plate labeled EXT 02
  ctx.fillStyle = "#CFC5B2";
  ctx.fillRect(W / 2 - 96, 130, 192, 166);
  ctx.strokeStyle = "#11151E";
  ctx.lineWidth = 7;
  ctx.strokeRect(W / 2 - 96, 130, 192, 166);
  ctx.fillStyle = "#1A1E26";
  ctx.fillRect(W / 2 - 26, 224, 52, 42);
  ctx.fillStyle = "#241E18";
  ctx.font = "900 34px 'Bahnschrift', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("EXT 02", W / 2, 184);

  // Top hanging snipped cord stub
  ctx.strokeStyle = "#151922";
  ctx.lineWidth = 18;
  ctx.lineCap = "butt";
  ctx.beginPath();
  ctx.moveTo(W / 2, 266);
  ctx.quadraticCurveTo(W / 2 + 12, 336, W / 2 - 18, 392);
  ctx.stroke();

  // Exposed copper strands at clean diagonal cut!
  for (const [dx, col] of [[-5, "#D97A42"], [0, "#4BA86E"], [5, "#D9444B"]] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 18 + dx, 392);
    ctx.lineTo(W / 2 - 22 + dx * 1.5, 412);
    ctx.stroke();
  }

  // Gap highlight ring emphasizing clean cut
  ctx.strokeStyle = "rgba(255, 87, 101, 0.72)";
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(W / 2 - 12, 434, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Lower severed wire end falling off bottom
  ctx.strokeStyle = "#151922";
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 2, 476);
  ctx.quadraticCurveTo(W / 2 + 34, 580, W / 2 + 16, H - 70);
  ctx.stroke();

  ctx.fillStyle = "#F5E5C6";
  ctx.font = "800 32px 'Bahnschrift', sans-serif";
  ctx.fillText("KABEL TERGUNTING RATA", W / 2, H - 36);
};

/** Macro evidence: Magnetic tape reel labeled "GALIH" with white splice tape segments. */
export const drawTapeReelLabel = (
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sec: number,
  spinning: boolean,
) => {
  ctx.fillStyle = "#111722";
  ctx.fillRect(0, 0, W, H);
  // Warm amber table pool
  const tg = ctx.createRadialGradient(W / 2, H * 0.44, 40, W / 2, H * 0.44, 360);
  tg.addColorStop(0, "rgba(245, 185, 102, 0.25)");
  tg.addColorStop(1, "rgba(9, 13, 21, 0.85)");
  ctx.fillStyle = tg;
  ctx.fillRect(0, 0, W, H);

  const cx = W / 2;
  const cy = H * 0.42;
  const R = 216;
  const rot = spinning ? sec * 2.1 : 0.35;

  // Reel flange
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.fillStyle = "#2E3642";
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#0B0E14";
  ctx.lineWidth = 9;
  ctx.stroke();

  // Dark brown magnetic tape pack inside
  ctx.fillStyle = "#3A2218";
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.78, 0, Math.PI * 2);
  ctx.fill();

  // 3 classic reel spokes
  ctx.fillStyle = "#4A5566";
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(-26, -R + 14);
    ctx.lineTo(26, -R + 14);
    ctx.lineTo(18, -55);
    ctx.lineTo(-18, -55);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#0D1017";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }
  // Center hub
  ctx.fillStyle = "#8C98A8";
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#10151F";
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Masking-tape marker label across lower flange (readable upright)
  ctx.save();
  ctx.translate(cx, cy + 128);
  ctx.rotate(-0.04);
  ctx.fillStyle = "#EFE2C4";
  ctx.fillRect(-156, -42, 312, 84);
  ctx.strokeStyle = "#1A1815";
  ctx.lineWidth = 4;
  ctx.strokeRect(-156, -42, 312, 84);
  ctx.fillStyle = "#161412";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 46px 'Bahnschrift', 'Segoe UI', sans-serif";
  ctx.fillText("GALIH", 0, -10);
  ctx.fillStyle = "#9C232D";
  ctx.font = "800 21px 'Consolas', monospace";
  ctx.fillText("POTONGAN · 01:12", 0, 23);
  ctx.restore();

  // Bottom horizontal ribbon illustrating white splice tape marks!
  const ry = H * 0.84;
  ctx.fillStyle = "#3E2419";
  ctx.fillRect(64, ry - 18, W - 128, 36);
  ctx.strokeStyle = "#0A0D13";
  ctx.lineWidth = 4;
  ctx.strokeRect(64, ry - 18, W - 128, 36);
  const offset = spinning ? (sec * 120) % 160 : 0;
  ctx.fillStyle = "#F4EFE4";
  for (let x = 90 + offset; x < W - 90; x += 155) {
    ctx.beginPath();
    ctx.moveTo(x - 10, ry - 19);
    ctx.lineTo(x + 12, ry - 19);
    ctx.lineTo(x + 2, ry + 19);
    ctx.lineTo(x - 20, ry + 19);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#F3E2BE";
  ctx.font = "700 22px 'Consolas', monospace";
  ctx.textAlign = "center";
  ctx.fillText("SAMBUNGAN SELOTIP PITA", W / 2, H - 46);
};

/** Aged obsessive habit notebook insert (Part 4). */
export const drawHabitNotebook = (ctx: CanvasRenderingContext2D, W: number, H: number, highlightIdx: number) => {
  ctx.fillStyle = "#111722";
  ctx.fillRect(0, 0, W, H);
  // Open yellowed paper page
  ctx.fillStyle = "#EAE0C8";
  ctx.fillRect(68, 72, W - 136, H - 144);
  ctx.strokeStyle = "#14161D";
  ctx.lineWidth = 8;
  ctx.strokeRect(68, 72, W - 136, H - 144);

  // Spiral binding edge on left
  for (let y = 104; y < H - 90; y += 44) {
    ctx.fillStyle = "#2A313D";
    ctx.fillRect(46, y, 42, 12);
    ctx.fillStyle = "#141720";
    ctx.beginPath();
    ctx.arc(92, y + 6, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ruled lines
  ctx.strokeStyle = "rgba(86, 118, 152, 0.35)";
  ctx.lineWidth = 2;
  for (let y = 160; y < H - 96; y += 54) {
    ctx.beginPath();
    ctx.moveTo(118, y);
    ctx.lineTo(W - 92, y);
    ctx.stroke();
  }

  ctx.textAlign = "left";
  ctx.fillStyle = "#8C1E28";
  ctx.font = "900 32px 'Bahnschrift', sans-serif";
  ctx.fillText("LOG PENGAMATAN — GALIH", 128, 134);

  const rows = [
    ["00:40", "KOPI: SISI KIRI MEJA (12 CM)"],
    ["01:02", "JEDA NAPAS: 1,4 DETIK"],
    ["01:05", "LEPAS HEADPHONE KIRI"],
    ["01:12", "LAMPU MATI → SIKU KIRI NAIK"],
    ["01:18", "LAGU OTOMATIS: 3 MENIT"],
  ];
  rows.forEach(([tm, txt], idx) => {
    const ry = 214 + idx * 86;
    if (idx === highlightIdx) {
      ctx.fillStyle = "rgba(217, 43, 58, 0.18)";
      ctx.fillRect(118, ry - 36, W - 216, 62);
      ctx.strokeStyle = "#B82230";
      ctx.lineWidth = 3;
      ctx.strokeRect(118, ry - 36, W - 216, 62);
    }
    ctx.fillStyle = "#7D1E26";
    ctx.font = "900 28px 'Consolas', monospace";
    ctx.fillText(tm, 132, ry);
    ctx.fillStyle = "#191B22";
    ctx.font = "800 26px 'Bahnschrift', sans-serif";
    ctx.fillText(txt, 232, ry);
  });

  ctx.fillStyle = "#4A433A";
  ctx.font = "italic 700 22px 'Segoe UI', sans-serif";
  ctx.fillText("Catatan: suara siap diuji malam ini.", 132, H - 110);
};

/** Aged dismissal letter with Rendra's monochrome ID photo (Part 4). */
export const drawDismissalLetter = (ctx: CanvasRenderingContext2D, W: number, H: number) => {
  ctx.fillStyle = "#101620";
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-0.025);
  ctx.fillStyle = "#E5DCCB";
  ctx.fillRect(-300, -320, 600, 640);
  ctx.strokeStyle = "#14161D";
  ctx.lineWidth = 8;
  ctx.strokeRect(-300, -320, 600, 640);

  // Header
  ctx.fillStyle = "#1D2430";
  ctx.fillRect(-260, -280, 520, 68);
  ctx.fillStyle = "#F2E9D8";
  ctx.textAlign = "center";
  ctx.font = "900 32px 'Bahnschrift', sans-serif";
  ctx.fillText("SURAT PEMBERHENTIAN", 0, -238);

  // Monochrome ID photo on top-right
  const px = 110;
  const py = -182;
  ctx.fillStyle = "#333A44";
  ctx.fillRect(px, py, 140, 178);
  ctx.strokeStyle = "#111319";
  ctx.lineWidth = 4;
  ctx.strokeRect(px, py, 140, 178);
  // Stylized monochrome bust of Rendra
  ctx.fillStyle = "#6C7480";
  ctx.beginPath();
  ctx.arc(px + 70, py + 72, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#22272F";
  ctx.beginPath();
  ctx.arc(px + 70, py + 58, 35, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(px + 24, py + 114, 92, 64);
  ctx.fillStyle = "#15181F";
  ctx.fillRect(px + 54, py + 70, 9, 4);
  ctx.fillRect(px + 77, py + 70, 9, 4);
  ctx.fillRect(px + 58, py + 90, 24, 3);
  // Paperclip
  ctx.strokeStyle = "#9AA4B2";
  ctx.lineWidth = 4;
  ctx.strokeRect(px + 96, py - 14, 16, 42);

  // Letter details
  ctx.textAlign = "left";
  ctx.fillStyle = "#1A1D24";
  ctx.font = "800 24px 'Consolas', monospace";
  ctx.fillText("NAMA   :", -254, -140);
  ctx.font = "900 44px 'Bahnschrift', sans-serif";
  ctx.fillText("RENDRA", -254, -90);
  ctx.font = "700 24px 'Bahnschrift', sans-serif";
  ctx.fillText("JABATAN: PENYIAR DINI HARI", -254, -36);
  ctx.fillText("SHIFT  : 00.00 – 04.00 WIB", -254, 4);
  ctx.fillText("STATUS : NONAKTIF (1 THN LALU)", -254, 44);

  // Abstract body text lines
  ctx.fillStyle = "#56524C";
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(-254, 96 + i * 28, i === 3 ? 310 : 490, 10);
  }

  // Red diagonal stamp
  ctx.save();
  ctx.translate(45, 200);
  ctx.rotate(-0.18);
  ctx.strokeStyle = "#B8212E";
  ctx.lineWidth = 6;
  ctx.strokeRect(-146, -34, 292, 68);
  ctx.fillStyle = "#B8212E";
  ctx.textAlign = "center";
  ctx.font = "900 36px 'Bahnschrift', sans-serif";
  ctx.fillText("DIBERHENTIKAN", 0, 11);
  ctx.restore();
  ctx.restore();
};

/** Rough wooden attic beam with fresh black marker warning (Part 5). */
export const drawMarkerBeamNote = (ctx: CanvasRenderingContext2D, W: number, H: number, sec: number) => {
  ctx.fillStyle = "#0F141C";
  ctx.fillRect(0, 0, W, H);
  // Rough timber beam across frame
  const bg = ctx.createLinearGradient(0, 160, 0, H - 160);
  bg.addColorStop(0, "#544131");
  bg.addColorStop(0.5, "#6B543E");
  bg.addColorStop(1, "#3E2F23");
  ctx.fillStyle = bg;
  ctx.fillRect(36, 160, W - 72, H - 320);
  ctx.strokeStyle = "#120E0B";
  ctx.lineWidth = 9;
  ctx.strokeRect(36, 160, W - 72, H - 320);

  // Wood grain streaks
  ctx.strokeStyle = "rgba(32, 22, 14, 0.28)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const y = 178 + i * 16;
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.lineTo(W - 40, y + (hash2(i, 3.3) - 0.5) * 14);
    ctx.stroke();
  }

  // Flashlight specular sweep across wet ink
  const gx = W * 0.5 + Math.sin(sec * 1.4) * 90;
  const fg = ctx.createRadialGradient(gx, H / 2, 24, gx, H / 2, 340);
  fg.addColorStop(0, "rgba(255, 232, 186, 0.34)");
  fg.addColorStop(1, "rgba(8, 10, 14, 0.55)");
  ctx.fillStyle = fg;
  ctx.fillRect(36, 160, W - 72, H - 320);

  // Fresh dark marker message
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#0B0B0D";
  ctx.font = "900 50px 'Bahnschrift', 'Segoe UI', sans-serif";
  ctx.fillText("LAGU OTOMATIS", W / 2, H / 2 - 74);
  ctx.fillText("TINGGAL", W / 2, H / 2 - 12);
  ctx.fillStyle = "#1A0A0C";
  ctx.font = "900 84px 'Bahnschrift', sans-serif";
  ctx.fillText("30 DETIK.", W / 2, H / 2 + 72);

  // Subtle wet ink drip under period
  ctx.fillStyle = "#0B0B0D";
  ctx.fillRect(W / 2 + 168, H / 2 + 94, 7, 24 + Math.min(18, sec * 1.5));
};

/** Corridor wall speaker vibrating with subtle broadcast rings (Part 6). */
export const drawSpeakerGrillWave = (ctx: CanvasRenderingContext2D, W: number, H: number, sec: number) => {
  // Lifted moody slate surround (keeps mean frame luma well above 0.04 black-frame floor)
  const bg = ctx.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.65);
  bg.addColorStop(0, "#3A2531");
  bg.addColorStop(0.55, "#232F43");
  bg.addColorStop(1, "#182233");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Brushed metallic wall speaker enclosure
  const eg = ctx.createLinearGradient(0, 104, 0, H - 104);
  eg.addColorStop(0, "#5B6C82");
  eg.addColorStop(0.5, "#445368");
  eg.addColorStop(1, "#2F3B4D");
  ctx.fillStyle = eg;
  ctx.fillRect(96, 104, W - 192, H - 208);
  ctx.strokeStyle = "#090C12";
  ctx.lineWidth = 9;
  ctx.strokeRect(96, 104, W - 192, H - 208);

  // Corner mounting screws
  ctx.fillStyle = "#8C9CB2";
  for (const [sx, sy] of [[126, 134], [W - 126, 134], [126, H - 134], [W - 126, H - 134]]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp top header strip
  ctx.fillStyle = "#161E2B";
  ctx.fillRect(142, 132, W - 284, 48);
  ctx.fillStyle = "#F2E4C8";
  ctx.font = "800 24px 'Bahnschrift', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("MONITOR KORIDOR · ON AIR", W / 2, 156);

  // Horizontal metal louvers
  for (let y = 202; y < H - 178; y += 26) {
    ctx.fillStyle = "#141B26";
    ctx.fillRect(144, y, W - 288, 12);
    ctx.fillStyle = "rgba(215, 230, 248, 0.14)";
    ctx.fillRect(144, y + 12, W - 288, 3);
  }

  // Warm backlit crimson-amber speaker cone glow
  const cg = ctx.createRadialGradient(W / 2, H * 0.52, 18, W / 2, H * 0.52, 230);
  cg.addColorStop(0, "rgba(255, 118, 124, 0.36)");
  cg.addColorStop(0.6, "rgba(245, 185, 102, 0.14)");
  cg.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = cg;
  ctx.fillRect(96, 104, W - 192, H - 208);

  // Expanding bright soundwave rings
  for (let r = 0; r < 3; r++) {
    const ph = (sec * 1.25 + r / 3) % 1;
    const rad = 64 + ph * 265;
    ctx.strokeStyle = `rgba(255, 132, 140, ${(1 - ph) * 0.88})`;
    ctx.lineWidth = 6 * (1 - ph) + 2;
    ctx.beginPath();
    ctx.arc(W / 2, H * 0.52, rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Bottom live LED & label
  ctx.fillStyle = "#FF5362";
  ctx.beginPath();
  ctx.arc(W - 158, H - 140, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFE4B0";
  ctx.textAlign = "left";
  ctx.font = "800 22px 'Consolas', monospace";
  ctx.fillText("CH-01 · LIVE", 148, H - 140);
};
