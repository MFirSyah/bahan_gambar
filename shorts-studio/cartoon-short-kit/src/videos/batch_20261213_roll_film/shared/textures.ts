/**
 * Procedural 3D world textures & crisp 2D editorial evidence insert cards (768x768)
 * for "Roll Film Tanpa Pemilik" (Part 1 - Part 3).
 *
 * Strictly zero Math.random() per frame, zero blur on evidence text,
 * crisp Indonesian labels, and safe luminance bounds (never black <0.04 or blown >0.93).
 */
import * as THREE from "three";
import { clamp01, hash2, lerp, smoothstep } from "../../../lib/editorial25d";

export interface DynamicCanvasBundle {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
}

export function makeDynamicCanvas(width: number, height: number): DynamicCanvasBundle {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return { canvas, ctx, tex };
}

function finalizeStaticTex(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/** Diagonal checkerboard vintage photo-shop floor tiles for strong 9:16 perspective. */
export function makeCheckerTileTex(crimsonTint = false): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d")!;
  const a = crimsonTint ? "#2B1E28" : "#283244";
  const b = crimsonTint ? "#1B131B" : "#18202E";
  const grout = crimsonTint ? "#120B12" : "#0E131D";
  const step = 64;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      const alt = ((x / step + y / step) % 2) === 0;
      g.fillStyle = alt ? a : b;
      g.fillRect(x, y, step, step);
      g.strokeStyle = grout;
      g.lineWidth = 3;
      g.strokeRect(x + 1.5, y + 1.5, step - 3, step - 3);
      // Subtle painterly tile wear
      const speck = hash2(x * 0.13, y * 0.29);
      g.fillStyle = `rgba(255, 240, 230, ${0.03 + speck * 0.04})`;
      g.fillRect(x + 6, y + 6, step - 12, 8);
    }
  }
  return finalizeStaticTex(c, 4, 5);
}

/** Painterly low-key darkroom / shop interior plaster wall. */
export function makeDarkroomWallTex(crimsonMode = true): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d")!;
  const grd = g.createLinearGradient(0, 0, 0, 512);
  if (crimsonMode) {
    grd.addColorStop(0, "#2D1A26");
    grd.addColorStop(0.55, "#231521");
    grd.addColorStop(1, "#18101A");
  } else {
    grd.addColorStop(0, "#233045");
    grd.addColorStop(0.6, "#1A2436");
    grd.addColorStop(1, "#131A28");
  }
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 512);

  // Subtle vertical paneling & plaster texture
  for (let i = 0; i < 64; i++) {
    const x = hash2(i, 1.1) * 512;
    const y = hash2(i, 2.3) * 512;
    const rw = 24 + hash2(i, 3.7) * 65;
    const rh = 12 + hash2(i, 4.9) * 38;
    g.fillStyle = crimsonMode ? "rgba(255, 110, 125, 0.035)" : "rgba(180, 208, 240, 0.035)";
    g.fillRect(x, y, rw, rh);
  }
  g.strokeStyle = "rgba(8, 10, 16, 0.32)";
  g.lineWidth = 2;
  for (let x = 0; x < 512; x += 128) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 512);
    g.stroke();
  }
  // Chair rail / dado line
  g.fillStyle = crimsonMode ? "#1A0F18" : "#141C2B";
  g.fillRect(0, 338, 512, 16);
  return finalizeStaticTex(c, 2, 1);
}

/** Rain-slicked night alley asphalt texture with reflective wet sheen bands. */
export function makeWetAsphaltTex(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#192130";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 140; i++) {
    const x = hash2(i, 1.7) * 512;
    const y = hash2(i, 3.1) * 512;
    const w = 18 + hash2(i, 5.2) * 86;
    const h = 4 + hash2(i, 6.4) * 14;
    g.fillStyle = i % 3 === 0 ? "rgba(240, 180, 96, 0.07)" : "rgba(120, 160, 210, 0.06)";
    g.fillRect(x, y, w, h);
  }
  return finalizeStaticTex(c, 3, 4);
}

/** Soft additive radial glow texture for safelight, streetlamp, and controlled camera flash. */
export function makeRadialGlowTex(rgb: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(128, 128, 4, 128, 128, 124);
  grd.addColorStop(0, `rgba(${rgb}, 0.92)`);
  grd.addColorStop(0.35, `rgba(${rgb}, 0.42)`);
  grd.addColorStop(0.7, `rgba(${rgb}, 0.12)`);
  grd.addColorStop(1, `rgba(${rgb}, 0.0)`);
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  return finalizeStaticTex(c);
}

/** Soft volumetric light beam cone texture (cheap on RX 570 4 GB). */
export function makeLightBeamTex(rgb: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const g = c.getContext("2d")!;
  const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, `rgba(${rgb}, 0.65)`);
  grd.addColorStop(0.55, `rgba(${rgb}, 0.22)`);
  grd.addColorStop(1, `rgba(${rgb}, 0.0)`);
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(92, 0);
  g.lineTo(164, 0);
  g.lineTo(250, 512);
  g.lineTo(6, 512);
  g.closePath();
  g.fill();
  return finalizeStaticTex(c);
}

/** Drying monochrome B&W photo hanging on darkroom wire. */
export function makeHangingPhotoTex(seed: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 320;
  const g = c.getContext("2d")!;
  g.fillStyle = "#E6DCE0";
  g.fillRect(0, 0, 256, 320);
  g.strokeStyle = "#161016";
  g.lineWidth = 6;
  g.strokeRect(3, 3, 250, 314);
  g.fillStyle = "#2A1E24";
  g.fillRect(18, 22, 220, 240);
  // Subtle eerie photo silhouette inside drying print
  g.fillStyle = "#6E525D";
  if (seed % 3 === 0) {
    // Shop doorway silhouette
    g.fillRect(58, 56, 140, 206);
    g.fillStyle = "#B8949E";
    g.fillRect(88, 86, 80, 128);
  } else if (seed % 3 === 1) {
    // Back of figure silhouette
    g.beginPath();
    g.arc(128, 118, 34, 0, Math.PI * 2);
    g.fill();
    g.fillRect(72, 152, 112, 110);
  } else {
    // Corridor perspective lines
    g.fillStyle = "#9E7A85";
    g.beginPath();
    g.moveTo(18, 262);
    g.lineTo(106, 132);
    g.lineTo(150, 132);
    g.lineTo(238, 262);
    g.closePath();
    g.fill();
  }
  return finalizeStaticTex(c);
}

/** Crisp tear-off wall calendar prop showing yesterday's date (12 DES). */
export function makeWallCalendarTex(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 320;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ECE4D8";
  g.fillRect(0, 0, 256, 320);
  g.fillStyle = "#9C2430";
  g.fillRect(0, 0, 256, 78);
  g.strokeStyle = "#151018";
  g.lineWidth = 8;
  g.strokeRect(4, 4, 248, 312);
  g.fillStyle = "#FFF5EE";
  g.font = "bold 32px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("DESEMBER", 128, 52);
  g.fillStyle = "#18131A";
  g.font = "bold 124px 'Bahnschrift', Arial, sans-serif";
  g.fillText("12", 128, 212);
  g.fillStyle = "#8C222D";
  g.font = "bold 24px 'Bahnschrift', Arial, sans-serif";
  g.fillText("KEMARIN", 128, 282);
  return finalizeStaticTex(c);
}

/** Vintage neon/painted signboard "KIOS FOTO 1984" above front window. */
export function makeShopSignTex(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 140;
  const g = c.getContext("2d")!;
  g.fillStyle = "#1D2638";
  g.fillRect(0, 0, 512, 140);
  g.strokeStyle = "#E6A94F";
  g.lineWidth = 6;
  g.strokeRect(8, 8, 496, 124);
  g.fillStyle = "#F5C66F";
  g.font = "bold 50px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("KIOS FOTO 1984", 256, 74);
  g.fillStyle = "#CFD9E8";
  g.font = "bold 22px 'Bahnschrift', Arial, sans-serif";
  g.fillText("CUCI CETAK FILM ANALOG 35MM", 256, 110);
  return finalizeStaticTex(c);
}

// ===========================================================================
// CRISP 2D EDITORIAL EVIDENCE INSERT CARDS (768x768, ZERO BLUR / ZERO DOF)
// ===========================================================================

function drawCardFrame(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  bgTop: string,
  bgBot: string,
  accent: string,
  headerTag: string,
  footerLabel: string,
) {
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, bgTop);
  grd.addColorStop(1, bgBot);
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);

  // Subtle architectural border
  g.strokeStyle = accent;
  g.lineWidth = 6;
  g.strokeRect(18, 18, w - 36, h - 36);
  g.strokeStyle = "rgba(255, 255, 255, 0.14)";
  g.lineWidth = 2;
  g.strokeRect(30, 30, w - 60, h - 60);

  // Top tag bar (clean typographic header inside card frame)
  g.fillStyle = "rgba(10, 12, 18, 0.78)";
  g.fillRect(32, 32, w - 64, 54);
  g.fillStyle = accent;
  g.font = "bold 23px 'Bahnschrift', 'Segoe UI', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText(headerTag, w * 0.5, 67, w - 92);

  // Footer caption inside card
  g.fillStyle = "rgba(10, 12, 18, 0.82)";
  g.fillRect(32, h - 94, w - 64, 62);
  g.fillStyle = "#F5EFE6";
  g.font = "bold 24px 'Bahnschrift', 'Segoe UI', Arial, sans-serif";
  g.fillText(footerLabel, w * 0.5, h - 54, w - 92);
}

/** Part 1 S02/S03: Brown unmarked envelope + 35mm B&W roll film + exact cash. */
export function drawEnvelopeRollCard(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  u: number,
  sec: number,
) {
  drawCardFrame(
    g,
    w,
    h,
    "#202736",
    "#131722",
    "#E5A84E",
    "PUKUL 20.55 · CELAH BAWAH PINTU",
    "1 ROLL FILM HITAM-PUTIH · TANPA NOTA",
  );

  const slideY = lerp(24, -10, smoothstep(0.05, 0.85, u));
  g.save();
  g.translate(w * 0.5, h * 0.5 + slideY);

  // Brown kraft envelope
  g.fillStyle = "#B88754";
  g.strokeStyle = "#121016";
  g.lineWidth = 6;
  g.beginPath();
  g.roundRect(-245, -135, 340, 230, 10);
  g.fill();
  g.stroke();
  // Envelope flap lines
  g.strokeStyle = "#7D5631";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(-240, -130);
  g.lineTo(-75, -18);
  g.lineTo(90, -130);
  g.stroke();
  // Stamp "TANPA NAMA"
  g.strokeStyle = "#8C222D";
  g.lineWidth = 4;
  g.strokeRect(-195, 16, 210, 48);
  g.fillStyle = "#7A1D26";
  g.font = "bold 26px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("TANPA NAMA", -90, 50);

  // 35mm Black-and-white film canister beside envelope
  const rollShift = Math.sin(sec * 2.0) * 3;
  g.save();
  g.translate(155, -20 + rollShift);
  g.rotate(0.14);
  // Film leader tongue sticking out
  g.fillStyle = "#2E252D";
  g.strokeStyle = "#100E14";
  g.lineWidth = 4;
  g.fillRect(-105, -22, 65, 58);
  g.strokeRect(-105, -22, 65, 58);
  // Sprocket holes
  g.fillStyle = "#D6C5B0";
  for (let sx = -96; sx <= -52; sx += 14) {
    g.fillRect(sx, -16, 8, 7);
    g.fillRect(sx, 22, 8, 7);
  }
  // Spool cap top & bottom
  g.fillStyle = "#1B1E28";
  g.beginPath();
  g.roundRect(-48, -78, 96, 160, 10);
  g.fill();
  g.stroke();
  g.fillStyle = "#D9D6CE";
  g.fillRect(-44, -44, 88, 96);
  g.fillStyle = "#161820";
  g.font = "bold 20px 'Bahnschrift', Arial, sans-serif";
  g.fillText("B&W 400", 0, -4, 78);
  g.font = "bold 15px 'Bahnschrift', Arial, sans-serif";
  g.fillText("35MM · 12 EXP", 0, 24, 78);
  // Spool nub
  g.fillStyle = "#323746";
  g.fillRect(-20, -98, 40, 22);
  g.strokeRect(-20, -98, 40, 22);
  g.restore();

  // Folded exact cash bills peeking out
  g.fillStyle = "#5B7D65";
  g.strokeStyle = "#101614";
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(45, 76, 175, 62, 6);
  g.fill();
  g.stroke();
  g.fillStyle = "#DCEAD8";
  g.font = "bold 22px 'Bahnschrift', Arial, sans-serif";
  g.fillText("UANG PAS", 132, 115);

  g.restore();
}

/** Part 1 S08, S10, S13, S16-S19: Developing monochrome prints inside crimson tray. */
export function drawDevelopingPhotoCard(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  u: number,
  sec: number,
  mode: "shop_front" | "counter_dark" | "corridor_dark" | "bima_back_calendar",
) {
  const reveal = smoothstep(0.05, 0.78, u);
  const titleMap = {
    shop_front: "CETAKAN #01 · BAKI CAIRAN PENGEMBANG",
    counter_dark: "CETAKAN #02 · KONTER KACA DEPAN",
    corridor_dark: "CETAKAN #03 · LORONG RUANG CETAK",
    bima_back_calendar: "CETAKAN #04 · KAMAR GELAP KEMARIN MALAM",
  };
  const footMap = {
    shop_front: "DIPOTRET DARI SEBERANG GANG HUJAN",
    counter_dark: "LAMPU UTAMA PADAM · KONTER KOSONG",
    corridor_dark: "LENSA BERGERAK MASUK KE DALAM KIOS",
    bima_back_calendar: "PUNGGUNG BIMA · KALENDER 12 DES (KEMARIN)",
  };
  drawCardFrame(
    g,
    w,
    h,
    "#32131D",
    "#180A11",
    mode === "bima_back_calendar" ? "#FF4E5C" : "#E5535E",
    titleMap[mode],
    footMap[mode],
  );

  // Darkroom chemical bath tray rim
  g.fillStyle = "#240D15";
  g.strokeStyle = "#6B2433";
  g.lineWidth = 6;
  g.beginPath();
  g.roundRect(62, 112, w - 124, h - 228, 16);
  g.fill();
  g.stroke();

  // Glossy white photo print submerged in liquid
  const px = 110;
  const py = 142;
  const pw = w - 220;
  const ph = h - 294;
  g.fillStyle = "#E8D5D8";
  g.strokeStyle = "#14080C";
  g.lineWidth = 5;
  g.fillRect(px, py, pw, ph);
  g.strokeRect(px, py, pw, ph);

  // Inner print area
  const ix = px + 22;
  const iy = py + 22;
  const iw = pw - 44;
  const ih = ph - 44;
  g.fillStyle = "#2E1920";
  g.fillRect(ix, iy, iw, ih);

  g.save();
  g.beginPath();
  g.rect(ix, iy, iw, ih);
  g.clip();
  g.globalAlpha = 0.25 + 0.75 * reveal;

  if (mode === "shop_front") {
    // Photo #1: Front facade of Kios Foto 1984 across rainy street
    g.fillStyle = "#48323A";
    g.fillRect(ix, iy, iw, ih * 0.62);
    g.fillStyle = "#24161C";
    g.fillRect(ix, iy + ih * 0.62, iw, ih * 0.38);
    // Shop building & glowing storefront window
    g.fillStyle = "#1D1318";
    g.fillRect(ix + 65, iy + 55, iw - 130, ih * 0.56);
    g.fillStyle = "#C9A2AA";
    g.fillRect(ix + 100, iy + 135, iw - 200, 125);
    g.fillStyle = "#2C181F";
    g.fillRect(ix + 175, iy + 135, 8, 125);
    g.fillRect(ix + 100, iy + 195, iw - 200, 7);
    // Signboard inside B&W print
    g.fillStyle = "#DFC7CC";
    g.font = "bold 24px 'Bahnschrift', Arial, sans-serif";
    g.textAlign = "center";
    g.fillText("KIOS FOTO 1984", ix + iw * 0.5, iy + 104);
    // Rain streaks
    g.strokeStyle = "rgba(240, 215, 222, 0.45)";
    g.lineWidth = 2;
    for (let r = 0; r < 24; r++) {
      const rx = ix + ((r * 37) % iw);
      const ry = iy + ((r * 59 + sec * 40) % ih);
      g.beginPath();
      g.moveTo(rx, ry);
      g.lineTo(rx - 8, ry + 34);
      g.stroke();
    }
  } else if (mode === "counter_dark") {
    // Photo #2: Dark empty front glass counter inside shop
    g.fillStyle = "#1A1015";
    g.fillRect(ix, iy, iw, ih);
    // Diagonal floor tiles receding
    g.strokeStyle = "#5B3B45";
    g.lineWidth = 2.5;
    for (let k = -3; k <= 6; k++) {
      g.beginPath();
      g.moveTo(ix + iw * 0.5 + k * 24, iy + ih * 0.48);
      g.lineTo(ix + k * 95, iy + ih);
      g.stroke();
    }
    // Glass showcase counter
    g.fillStyle = "#7D5B65";
    g.fillRect(ix + 54, iy + 150, iw - 108, 118);
    g.fillStyle = "#301C23";
    g.fillRect(ix + 68, iy + 164, iw - 136, 90);
    // Turned-off ceiling lamp silhouette
    g.fillStyle = "#A37E88";
    g.beginPath();
    g.arc(ix + iw * 0.5, iy + 54, 24, Math.PI, 0);
    g.fill();
  } else if (mode === "corridor_dark") {
    // Photo #3: Narrow corridor pointing straight toward the darkroom door
    g.fillStyle = "#1B1016";
    g.fillRect(ix, iy, iw, ih);
    g.fillStyle = "#3E262F";
    g.beginPath();
    g.moveTo(ix, iy);
    g.lineTo(ix + 145, iy + 92);
    g.lineTo(ix + 145, iy + 320);
    g.lineTo(ix, iy + ih);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(ix + iw, iy);
    g.lineTo(ix + iw - 145, iy + 92);
    g.lineTo(ix + iw - 145, iy + 320);
    g.lineTo(ix + iw, iy + ih);
    g.closePath();
    g.fill();
    // Darkroom door at far end with glowing red slit underneath
    g.fillStyle = "#12090D";
    g.fillRect(ix + 145, iy + 92, iw - 290, 228);
    g.fillStyle = "#FF6B78";
    g.fillRect(ix + 145, iy + 314, iw - 290, 9);
    g.fillStyle = "#E6BAC2";
    g.font = "bold 20px 'Bahnschrift', Arial, sans-serif";
    g.textAlign = "center";
    g.fillText("KAMAR GELAP", ix + iw * 0.5, iy + 142);
  } else {
    // Photo #4 (CLIFFHANGER): Bima's OWN BACK hunched over tray + Calendar "12 DES" on back wall!
    g.fillStyle = "#3B222A";
    g.fillRect(ix, iy, iw, ih);
    // Dark rectangular vignette hint of the pass-through box frame (planted clue for Part 2!)
    g.strokeStyle = "#0F0609";
    g.lineWidth = 26;
    g.strokeRect(ix + 10, iy + 10, iw - 20, ih - 20);
    // Back wall tear-off calendar showing "12 DES" clearly!
    g.fillStyle = "#F0DCE0";
    g.fillRect(ix + iw - 155, iy + 52, 102, 128);
    g.fillStyle = "#A32230";
    g.fillRect(ix + iw - 155, iy + 52, 102, 32);
    g.fillStyle = "#FFFFFF";
    g.font = "bold 16px 'Bahnschrift', Arial, sans-serif";
    g.textAlign = "center";
    g.fillText("DES", ix + iw - 104, iy + 74);
    g.fillStyle = "#1A0F14";
    g.font = "bold 62px 'Bahnschrift', Arial, sans-serif";
    g.fillText("12", ix + iw - 104, iy + 144);
    // Red editorial callout circle locking onto the calendar on reveal
    if (reveal > 0.45) {
      g.strokeStyle = "#FF4757";
      g.lineWidth = 5;
      g.beginPath();
      g.arc(ix + iw - 104, iy + 116, 68, 0, Math.PI * 2);
      g.stroke();
    }
    // Bima's back silhouette hunched over darkroom tray (cross apron straps visible!)
    g.fillStyle = "#170D12";
    g.beginPath();
    g.arc(ix + 190, iy + 168, 44, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(ix + 108, iy + 232);
    g.quadraticCurveTo(ix + 190, iy + 202, ix + 272, iy + 232);
    g.lineTo(ix + 292, iy + ih);
    g.lineTo(ix + 88, iy + ih);
    g.closePath();
    g.fill();
    // Crossed apron straps on his back
    g.strokeStyle = "#6E4A54";
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(ix + 132, iy + 232);
    g.lineTo(ix + 248, iy + 365);
    g.moveTo(ix + 248, iy + 232);
    g.lineTo(ix + 132, iy + 365);
    g.stroke();
  }

  // Animated translucent liquid developer wave ripples sweeping across photo
  g.globalAlpha = 1;
  g.strokeStyle = "rgba(255, 118, 134, 0.28)";
  g.lineWidth = 3;
  for (let k = 0; k < 4; k++) {
    const wy = iy + ((k * 105 + sec * 38) % ih);
    g.beginPath();
    g.moveTo(ix, wy);
    g.bezierCurveTo(ix + iw * 0.33, wy - 12, ix + iw * 0.66, wy + 12, ix + iw, wy);
    g.stroke();
  }
  g.restore();
}

/** Part 2 S03/S05: 35mm negative strip on bright white lightbox + magnifying loupe tracking frames 05-10. */
export function drawNegativeStripCard(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  u: number,
  sec: number,
) {
  drawCardFrame(
    g,
    w,
    h,
    "#202C3D",
    "#131A26",
    "#7CC8F5",
    "MEJA LAMPU PUTIH · SISA 8 BINGKAI NEGATIF",
    "BINGKAI 05–10 MENYOROT BRANKAS DI BAWAH MEJA",
  );

  // Backlit frosted glass surface
  g.fillStyle = "#DCE9F7";
  g.strokeStyle = "#182230";
  g.lineWidth = 6;
  g.beginPath();
  g.roundRect(54, 116, w - 108, h - 236, 12);
  g.fill();
  g.stroke();

  // Two parallel 35mm negative film strips
  const drawStrip = (yCenter: number, startFrame: number) => {
    g.fillStyle = "#1C222E";
    g.fillRect(74, yCenter - 76, w - 148, 152);
    // Sprocket holes top & bottom
    g.fillStyle = "#DCE9F7";
    for (let sx = 86; sx < w - 90; sx += 26) {
      g.fillRect(sx, yCenter - 68, 14, 10);
      g.fillRect(sx, yCenter + 58, 14, 10);
    }
    // 4 frames per strip
    for (let f = 0; f < 4; f++) {
      const fx = 90 + f * 148;
      const num = startFrame + f;
      g.fillStyle = num === 12 ? "#422732" : "#354154";
      g.fillRect(fx, yCenter - 46, 134, 92);
      g.strokeStyle = "#8FAAC8";
      g.lineWidth = 2;
      g.strokeRect(fx, yCenter - 46, 134, 92);
      // Frame number
      g.fillStyle = "#F0B956";
      g.font = "bold 16px 'Bahnschrift', Arial, sans-serif";
      g.textAlign = "left";
      g.fillText(`#${String(num).padStart(2, "0")}`, fx + 6, yCenter - 26);
      // Stylized inverted silhouette of safe drawer inside frames 05-10
      if (num >= 5 && num <= 10) {
        g.strokeStyle = "#C9DEF2";
        g.lineWidth = 2.5;
        g.strokeRect(fx + 26, yCenter - 12, 82, 46);
        g.beginPath();
        g.arc(fx + 67, yCenter + 11, 13, 0, Math.PI * 2);
        g.stroke();
      } else if (num === 12) {
        g.fillStyle = "#FF8B94";
        g.font = "bold 18px 'Bahnschrift', Arial, sans-serif";
        g.textAlign = "center";
        g.fillText("BELUM DICETAK", fx + 67, yCenter + 16);
      }
    }
  };

  drawStrip(265, 5);
  drawStrip(485, 9);

  // Sliding brass magnifying loupe moving smoothly across frames 05-08
  const lx = lerp(175, 560, smoothstep(0.05, 0.92, u));
  const ly = 265 + Math.sin(sec * 2.5) * 6;
  g.save();
  g.beginPath();
  g.arc(lx, ly, 76, 0, Math.PI * 2);
  g.fillStyle = "rgba(180, 232, 255, 0.24)";
  g.fill();
  g.strokeStyle = "#18202C";
  g.lineWidth = 14;
  g.stroke();
  g.strokeStyle = "#D9A84E";
  g.lineWidth = 5;
  g.stroke();
  g.restore();
}

/** Part 2 S09/S11: Magnified edge of Photo #4 revealing the Pass-Through Light-Trap Box wooden frame. */
export function drawLoupeEdgeCard(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  u: number,
  sec: number,
) {
  drawCardFrame(
    g,
    w,
    h,
    "#241A24",
    "#140E16",
    "#FF5E6B",
    "PERBESARAN KACA PEMBESAR · TEPI FOTO #04",
    "BINGKAI KOTAK SERAH-TERIMA KEDAP CAHAYA",
  );

  // Inner magnified view inside heavy circular loupe frame
  const cx = w * 0.5;
  const cy = h * 0.5 - 6;
  const radius = 248;

  g.save();
  g.beginPath();
  g.arc(cx, cy, radius, 0, Math.PI * 2);
  g.clip();

  // Darkroom interior photo seen through the square wooden box mouth
  g.fillStyle = "#4A2730";
  g.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  // Bima silhouette slightly off-center
  g.fillStyle = "#1C0E14";
  g.beginPath();
  g.arc(cx + 38, cy - 28, 44, 0, Math.PI * 2);
  g.fill();
  g.fillRect(cx - 28, cy + 20, 134, 180);

  // Heavy square wood inner rim of the pass-through box framing the shot!
  g.fillStyle = "#261816";
  g.fillRect(cx - radius, cy - radius, 125, radius * 2);
  g.fillRect(cx - radius, cy - radius, radius * 2, 108);
  g.strokeStyle = "#C99254";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(cx - radius + 125, cy - radius + 108);
  g.lineTo(cx + radius, cy - radius + 108);
  g.moveTo(cx - radius + 125, cy - radius + 108);
  g.lineTo(cx - radius + 125, cy + radius);
  g.stroke();

  // Pulsing editorial indicator arrows pointing at the box inner lip
  const pulse = 0.72 + 0.28 * Math.sin(sec * 5.0);
  g.strokeStyle = `rgba(255, 86, 98, ${pulse})`;
  g.lineWidth = 6;
  const boxX = cx - radius + 125;
  const boxY = cy - radius + 108;
  g.strokeRect(boxX - 24, boxY - 24, 185, 76);
  g.fillStyle = "#FFE5E8";
  g.font = "bold 24px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "left";
  g.fillText("TEPI KOTAK KAYU", boxX - 8, boxY + 22);

  g.restore();

  // Outer brass loupe housing ring
  g.strokeStyle = "#121018";
  g.lineWidth = 18;
  g.beginPath();
  g.arc(cx, cy, radius, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = "#D4A34A";
  g.lineWidth = 5;
  g.beginPath();
  g.arc(cx, cy, radius - 4, 0, Math.PI * 2);
  g.stroke();

  // subtle zoom crosshair drift
  const drift = lerp(-6, 6, u);
  g.strokeStyle = "rgba(255, 255, 255, 0.32)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(cx - 24 + drift, cy);
  g.lineTo(cx + 24 + drift, cy);
  g.moveTo(cx + drift, cy - 24);
  g.lineTo(cx + drift, cy + 24);
  g.stroke();
}

/** Part 2 S16-S19: Inside the dusty wooden pass-through box — fresh lens scrape + spare key "KIOS 1984". */
export function drawPassThroughKeyCard(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  u: number,
  sec: number,
) {
  drawCardFrame(
    g,
    w,
    h,
    "#261B1A",
    "#150E10",
    "#EAB34B",
    "DALAM KOTAK KEDAP CAHAYA · BUKTI FISIK",
    "KUNCI SEREP KIOS 1984 · HILANG 6 TAHUN LALU",
  );

  // Interior dusty dark walnut wood shelf
  g.fillStyle = "#3A2820";
  g.fillRect(54, 114, w - 108, h - 230);
  g.strokeStyle = "#120B0A";
  g.lineWidth = 6;
  g.strokeRect(54, 114, w - 108, h - 230);

  // Subtle wood grain & dust speckles
  g.strokeStyle = "rgba(24, 14, 10, 0.45)";
  g.lineWidth = 3;
  for (let y = 138; y < h - 130; y += 26) {
    g.beginPath();
    g.moveTo(60, y);
    g.lineTo(w - 60, y + 6);
    g.stroke();
  }

  // Fresh bright metallic lens-barrel scrape grooves in the wood dust
  const glint = 0.72 + 0.28 * Math.sin(sec * 4.5);
  g.strokeStyle = `rgba(226, 206, 178, ${glint})`;
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(118, 224);
  g.lineTo(315, 250);
  g.moveTo(126, 240);
  g.lineTo(302, 264);
  g.stroke();
  g.fillStyle = "#F5D07E";
  g.font = "bold 22px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "left";
  g.fillText("GORESAN LARAS LENSA BARU", 112, 198);

  // Vintage brass spare key resting on dusty bottom
  const rot = lerp(-0.18, -0.10, smoothstep(0.05, 0.9, u));
  g.save();
  g.translate(w * 0.52, h * 0.58);
  g.rotate(rot);

  // Shadow under key
  g.fillStyle = "rgba(8, 5, 5, 0.55)";
  g.beginPath();
  g.ellipse(8, 18, 170, 44, 0, 0, Math.PI * 2);
  g.fill();

  // Key bow (head) + shaft + teeth
  g.fillStyle = "#D9AE4E";
  g.strokeStyle = "#140E0A";
  g.lineWidth = 6;
  g.beginPath();
  g.arc(-115, 0, 46, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = "#3A2820";
  g.beginPath();
  g.arc(-126, 0, 16, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  g.fillStyle = "#D9AE4E";
  g.beginPath();
  g.moveTo(-72, -14);
  g.lineTo(132, -14);
  g.lineTo(148, 0);
  g.lineTo(132, 14);
  g.lineTo(106, 14);
  g.lineTo(106, 36);
  g.lineTo(84, 36);
  g.lineTo(84, 16);
  g.lineTo(56, 16);
  g.lineTo(56, 32);
  g.lineTo(34, 32);
  g.lineTo(34, 14);
  g.lineTo(-72, 14);
  g.closePath();
  g.fill();
  g.stroke();

  // Keyring + Faded yellow plastic/paper tag "KIOS 1984"
  g.strokeStyle = "#B8BCC8";
  g.lineWidth = 5;
  g.beginPath();
  g.arc(-168, 0, 22, 0, Math.PI * 2);
  g.stroke();

  g.save();
  g.translate(-178, 52);
  g.rotate(0.28);
  g.fillStyle = "#E8CA74";
  g.strokeStyle = "#16110C";
  g.lineWidth = 5;
  g.beginPath();
  g.roundRect(-24, -18, 184, 72, 10);
  g.fill();
  g.stroke();
  g.fillStyle = "#1A130E";
  g.font = "bold 30px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("KIOS 1984", 68, 30);
  g.restore();

  g.restore();
}

/** Part 3 S04-S07: Frame #12 emerging in crimson tray — 2018 Hit-and-Run clipping + "BUKA LACI KODE 1984". */
export function drawFrame12ClippingCard(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  u: number,
  sec: number,
) {
  const reveal = smoothstep(0.04, 0.72, u);
  drawCardFrame(
    g,
    w,
    h,
    "#36121C",
    "#180910",
    "#FF4D5A",
    "BINGKAI #12 · CETAKAN TERAKHIR",
    "PESAN SPIDOL: BUKA LACI KODE 1984",
  );

  // Crimson print paper emerging
  g.fillStyle = "#EBD6DA";
  g.strokeStyle = "#14080C";
  g.lineWidth = 6;
  g.fillRect(68, 118, w - 136, h - 240);
  g.strokeRect(68, 118, w - 136, h - 240);

  g.save();
  g.globalAlpha = 0.25 + 0.75 * reveal;

  // Left: Torn 2018 Newspaper Clipping
  g.fillStyle = "#D4C6C0";
  g.strokeStyle = "#26181C";
  g.lineWidth = 4;
  g.fillRect(96, 148, 306, 444);
  g.strokeRect(96, 148, 306, 444);
  g.fillStyle = "#1E1418";
  g.fillRect(112, 166, 274, 46);
  g.fillStyle = "#F0E5DF";
  g.font = "bold 22px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("BERITA KOTA · 2018", 249, 197);

  g.fillStyle = "#1A1014";
  g.font = "bold 30px 'Bahnschrift', Arial, sans-serif";
  g.fillText("TABRAK LARI", 249, 254);
  g.fillText("TAK TERPECAHKAN", 249, 290);

  // Small dark halftone street accident sketch
  g.fillStyle = "#3A272E";
  g.fillRect(122, 312, 254, 145);
  g.fillStyle = "#9C7A82";
  g.fillRect(156, 366, 178, 52);
  g.fillStyle = "#1E1216";
  g.beginPath();
  g.arc(194, 420, 18, 0, Math.PI * 2);
  g.arc(298, 420, 18, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#E6D2D6";
  g.font = "bold 18px 'Bahnschrift', Arial, sans-serif";
  g.fillText("PELAKU KABUR · MALAM HUJAN", 249, 488);
  g.fillStyle = "#3A282D";
  for (let ly = 514; ly <= 562; ly += 16) {
    g.fillRect(122, ly, 254, 7);
  }

  // Right: Taped stark white handwritten marker note
  g.save();
  g.translate(546, 365);
  g.rotate(-0.04);
  g.fillStyle = "#F7ECEE";
  g.strokeStyle = "#160B0F";
  g.lineWidth = 4;
  g.fillRect(-124, -142, 248, 284);
  g.strokeRect(-124, -142, 248, 284);
  // Masking tape strip top
  g.fillStyle = "rgba(225, 198, 138, 0.85)";
  g.fillRect(-52, -162, 104, 34);
  // Bold black marker text
  g.fillStyle = "#120A0D";
  g.font = "bold 38px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("BUKA", 0, -64);
  g.fillText("LACI", 0, -14);
  g.fillText("KODE", 0, 36);
  g.fillStyle = "#B81D2B";
  g.font = "bold 58px 'Bahnschrift', Arial, sans-serif";
  g.fillText("1984", 0, 106);
  g.restore();

  // Developer liquid sheen ripple
  g.strokeStyle = "rgba(255, 110, 126, 0.32)";
  g.lineWidth = 3;
  const ry = 150 + ((sec * 42) % 420);
  g.beginPath();
  g.moveTo(80, ry);
  g.quadraticCurveTo(w * 0.5, ry - 16, w - 80, ry);
  g.stroke();

  g.restore();
}

/** Part 3 S09/S10: Heavy rusty iron combination safe dial turning onto 1-9-8-4 + latch unlock. */
export function drawSafeDial1984Card(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  u: number,
  sec: number,
) {
  const lockedClick = u > 0.72;
  drawCardFrame(
    g,
    w,
    h,
    "#211A22",
    "#120F16",
    lockedClick ? "#F0B94E" : "#E54856",
    "BRANKAS BESI BAWAH MEJA CETAK",
    lockedClick ? "KLIK LOGAM BERAT · LACI TERBUKA" : "MEMUTAR KODE TAHUN KIOS: 1 - 9 - 8 - 4",
  );

  // Rusty iron plate background
  g.fillStyle = "#2C2930";
  g.fillRect(58, 116, w - 116, h - 234);
  g.strokeStyle = "#121015";
  g.lineWidth = 6;
  g.strokeRect(58, 116, w - 116, h - 234);

  // Corner bolts
  for (const [bx, by] of [
    [94, 152],
    [w - 94, 152],
    [94, h - 152],
    [w - 94, h - 152],
  ]) {
    g.fillStyle = "#524644";
    g.beginPath();
    g.arc(bx, by, 14, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }

  // 4-digit mechanical tumbler wheels: 1 - 9 - 8 - 4
  const targetDigits = ["1", "9", "8", "4"];
  for (let i = 0; i < 4; i++) {
    const dx = 160 + i * 116;
    const dy = 214;
    const settled = u > 0.16 + i * 0.14;
    g.fillStyle = "#14161D";
    g.strokeStyle = settled ? "#F0B94E" : "#6F788C";
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(dx, dy, 92, 112, 8);
    g.fill();
    g.stroke();
    const spinVal = String(Math.floor((sec * 9 + i * 3) % 10));
    g.fillStyle = settled ? "#FFE299" : "#99A6BA";
    g.font = "bold 64px 'Bahnschrift', Arial, sans-serif";
    g.textAlign = "center";
    g.fillText(settled ? targetDigits[i] : spinVal, dx + 46, dy + 78);
  }

  // Rotating iron combination handle below tumblers
  const cx = w * 0.5;
  const cy = 478;
  const angle = lockedClick ? 0.55 : lerp(0, 0.45, smoothstep(0.55, 0.72, u));
  g.save();
  g.translate(cx, cy);
  g.rotate(angle);
  g.fillStyle = "#48444E";
  g.strokeStyle = "#100E14";
  g.lineWidth = 6;
  g.beginPath();
  g.arc(0, 0, 74, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = "#7D747A";
  g.fillRect(-16, -64, 32, 128);
  g.strokeRect(-16, -64, 32, 128);
  g.restore();
}

/** Part 3 S13-S15: Backlit 2018 hit-and-run negative reveal — Father's old sedan license plate! */
export function drawSedanNegativeCard(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  u: number,
  sec: number,
) {
  const focus = smoothstep(0.08, 0.72, u);
  drawCardFrame(
    g,
    w,
    h,
    "#1C2838",
    "#101724",
    "#7DD3FC",
    "NEGATIF BUKTI 2018 · MEJA LAMPU PUTIH",
    "SEDAN TUA MENDIANG AYAH · GARASI BELAKANG",
  );

  // Glowing backlit negative frame
  g.fillStyle = "#DCEBFF";
  g.strokeStyle = "#141D2B";
  g.lineWidth = 6;
  g.beginPath();
  g.roundRect(54, 114, w - 108, h - 232, 12);
  g.fill();
  g.stroke();

  // Heavy 35mm dark border with sprockets
  g.fillStyle = "#18202C";
  g.fillRect(72, 134, w - 144, h - 272);
  g.fillStyle = "#DCEBFF";
  for (let sx = 92; sx < w - 102; sx += 38) {
    g.fillRect(sx, 144, 22, 14);
    g.fillRect(sx, h - 166, 22, 14);
  }

  // Inverted photographic negative view of rainy night street + old 1990s sedan rear
  const vx = 96;
  const vy = 176;
  const vw = w - 192;
  const vh = h - 360;
  const nGrd = g.createLinearGradient(0, vy, 0, vy + vh);
  nGrd.addColorStop(0, "#BFD5EA");
  nGrd.addColorStop(0.55, "#8DA8C4");
  nGrd.addColorStop(1, "#556E88");
  g.fillStyle = nGrd;
  g.fillRect(vx, vy, vw, vh);

  // Vintage boxy sedan silhouette (high contrast negative look)
  g.fillStyle = "#222E3D";
  g.strokeStyle = "#EAF4FF";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(vx + 86, vy + 188);
  g.lineTo(vx + 132, vy + 94);
  g.lineTo(vx + vw - 132, vy + 94);
  g.lineTo(vx + vw - 86, vy + 188);
  g.lineTo(vx + vw - 76, vy + 286);
  g.lineTo(vx + 76, vy + 286);
  g.closePath();
  g.fill();
  g.stroke();

  // Rear windshield & dark negative tail lights
  g.fillStyle = "#9EBAD4";
  g.fillRect(vx + 148, vy + 108, vw - 296, 68);
  g.fillStyle = "#111822";
  g.fillRect(vx + 96, vy + 204, 78, 34);
  g.fillRect(vx + vw - 174, vy + 204, 78, 34);

  // SHARP HIGHLIGHTED LICENSE PLATE ("B 1984 RF")
  const px = vx + vw * 0.5 - 102;
  const py = vy + 206;
  g.fillStyle = "#F4F9FF";
  g.strokeStyle = "#0F1622";
  g.lineWidth = 5;
  g.fillRect(px, py, 204, 58);
  g.strokeRect(px, py, 204, 58);
  g.fillStyle = "#0E141F";
  g.font = "bold 36px 'Bahnschrift', Arial, sans-serif";
  g.textAlign = "center";
  g.fillText("B 1984 RF", vx + vw * 0.5, py + 41);

  // Animated crimson-gold editorial target lock box around the license plate
  const pulse = 0.65 + 0.35 * Math.sin(sec * 5.2);
  g.strokeStyle = `rgba(255, 76, 92, ${clamp01(focus * pulse)})`;
  g.lineWidth = 6;
  g.strokeRect(px - 16, py - 14, 236, 86);
}
