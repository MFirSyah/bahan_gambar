import * as THREE from "three";

/** Deterministic pseudo-random helper in [0, 1) — zero Math.random() per frame. */
export const hash2 = (x: number, y: number): number => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
};

const makeCanvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  return [c, g];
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

/** Aged Indonesian boarding-house corridor plaster wall with wainscoting dado band & damp streaks. */
export const makeCorridorWallTex = (repeatX = 3): THREE.CanvasTexture => {
  const W = 512;
  const H = 512;
  const [c, g] = makeCanvas(W, H);

  // Upper plaster wall: lifted cool slate-blue-indigo (never crushed pure black)
  const upperGrad = g.createLinearGradient(0, 0, 0, H * 0.62);
  upperGrad.addColorStop(0, "#1E2A3D");
  upperGrad.addColorStop(0.35, "#2C3C54");
  upperGrad.addColorStop(1, "#253348");
  g.fillStyle = upperGrad;
  g.fillRect(0, 0, W, H * 0.62);

  // Soft painterly blotches / damp plaster staining
  for (let i = 0; i < 42; i++) {
    const bx = hash2(i, 1.1) * W;
    const by = hash2(i, 2.3) * H * 0.6;
    const br = 24 + hash2(i, 3.7) * 78;
    const dark = hash2(i, 4.9) > 0.45;
    const rg = g.createRadialGradient(bx, by, 2, bx, by, br);
    rg.addColorStop(0, dark ? "rgba(14, 21, 33, 0.24)" : "rgba(76, 98, 128, 0.14)");
    rg.addColorStop(1, "rgba(0, 0, 0, 0)");
    g.fillStyle = rg;
    g.fillRect(bx - br, by - br, br * 2, br * 2);
  }

  // Subtle vertical water drip streaks from ceiling
  for (let i = 0; i < 20; i++) {
    const sx = hash2(i, 11.4) * W;
    const sy = hash2(i, 12.8) * 60;
    const sl = 65 + hash2(i, 14.2) * 190;
    const sw = 2 + hash2(i, 15.6) * 5;
    const dg = g.createLinearGradient(0, sy, 0, sy + sl);
    dg.addColorStop(0, "rgba(13, 19, 30, 0.34)");
    dg.addColorStop(1, "rgba(13, 19, 30, 0)");
    g.fillStyle = dg;
    g.fillRect(sx, sy, sw, sl);
  }

  // Hairline plaster cracks
  g.strokeStyle = "rgba(12, 16, 26, 0.45)";
  g.lineWidth = 1.6;
  for (let k = 0; k < 5; k++) {
    let px = 40 + hash2(k, 21) * (W - 80);
    let py = 30 + hash2(k, 22) * 180;
    g.beginPath();
    g.moveTo(px, py);
    for (let s = 0; s < 6; s++) {
      px += (hash2(k * 7 + s, 23) - 0.5) * 28;
      py += 14 + hash2(k * 7 + s, 24) * 24;
      g.lineTo(px, py);
    }
    g.stroke();
  }

  // Subtle concrete panel vertical seams
  g.strokeStyle = "rgba(14, 20, 31, 0.28)";
  g.lineWidth = 2;
  for (let x = 0; x < W; x += 128) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, H * 0.62);
    g.stroke();
  }

  // Crown molding band near ceiling
  g.fillStyle = "#182130";
  g.fillRect(0, 0, W, 16);
  g.fillStyle = "rgba(130, 156, 188, 0.16)";
  g.fillRect(0, 16, W, 3);

  // Lower wainscoting / painted dark dado (classic Indonesian kos wall)
  const dadoY = Math.round(H * 0.62);
  const dadoGrad = g.createLinearGradient(0, dadoY, 0, H);
  dadoGrad.addColorStop(0, "#1D2838");
  dadoGrad.addColorStop(0.6, "#18212F");
  dadoGrad.addColorStop(1, "#121822");
  g.fillStyle = dadoGrad;
  g.fillRect(0, dadoY, W, H - dadoY);

  // Dado wooden chair rail
  g.fillStyle = "#3E312B";
  g.fillRect(0, dadoY - 8, W, 16);
  g.fillStyle = "rgba(220, 178, 125, 0.18)";
  g.fillRect(0, dadoY - 8, W, 3);
  g.fillStyle = "rgba(8, 10, 16, 0.65)";
  g.fillRect(0, dadoY + 8, W, 6);

  // Damp rising edge near floor + dark tile baseboard
  for (let i = 0; i < 18; i++) {
    const mx = hash2(i, 31) * W;
    const mr = 25 + hash2(i, 32) * 48;
    const mg = g.createRadialGradient(mx, H - 22, 4, mx, H - 22, mr);
    mg.addColorStop(0, "rgba(10, 14, 20, 0.42)");
    mg.addColorStop(1, "rgba(10, 14, 20, 0)");
    g.fillStyle = mg;
    g.fillRect(mx - mr, H - 22 - mr, mr * 2, mr * 2);
  }
  g.fillStyle = "#141A24";
  g.fillRect(0, H - 26, W, 26);
  g.strokeStyle = "#0B0F17";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, H - 26);
  g.lineTo(W, H - 26);
  g.stroke();

  return finishTex(c, repeatX, 1, true);
};

/** Damp, completely empty interior plaster walls of Room 7 with ghostly missing-furniture silhouette. */
export const makeDampRoomWallTex = (withGhostOutline = false): THREE.CanvasTexture => {
  const W = 512;
  const H = 512;
  const [c, g] = makeCanvas(W, H);

  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "#192332");
  grad.addColorStop(0.5, "#233246");
  grad.addColorStop(1, "#151E2B");
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  // Heavy damp moisture patches (dark blue-teal mold tint)
  for (let i = 0; i < 60; i++) {
    const bx = hash2(i, 51) * W;
    const by = hash2(i, 52) * H;
    const br = 22 + hash2(i, 53) * 90;
    const rg = g.createRadialGradient(bx, by, 4, bx, by, br);
    const kind = hash2(i, 54);
    if (kind < 0.5) {
      rg.addColorStop(0, "rgba(12, 24, 30, 0.32)");
    } else if (kind < 0.8) {
      rg.addColorStop(0, "rgba(18, 28, 42, 0.28)");
    } else {
      rg.addColorStop(0, "rgba(74, 102, 128, 0.14)");
    }
    rg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = rg;
    g.fillRect(bx - br, by - br, br * 2, br * 2);
  }

  // Ghostly faded mark where a missing mattress/cupboard once stood 3 years ago
  if (withGhostOutline) {
    g.fillStyle = "rgba(56, 76, 98, 0.14)";
    g.fillRect(150, 290, 212, 195);
    g.strokeStyle = "rgba(10, 15, 24, 0.24)";
    g.lineWidth = 4;
    g.strokeRect(150, 290, 212, 195);
  }

  // Water drips & peeling paint lines
  for (let i = 0; i < 32; i++) {
    const sx = hash2(i, 61) * W;
    const sy = hash2(i, 62) * 140;
    const sl = 80 + hash2(i, 63) * 260;
    const sw = 2 + hash2(i, 64) * 6;
    const dg = g.createLinearGradient(0, sy, 0, sy + sl);
    dg.addColorStop(0, "rgba(8, 14, 21, 0.42)");
    dg.addColorStop(1, "rgba(8, 14, 21, 0)");
    g.fillStyle = dg;
    g.fillRect(sx, sy, sw, sl);
  }

  // Fine editorial cracks
  g.strokeStyle = "rgba(9, 13, 20, 0.58)";
  g.lineWidth = 2;
  for (let k = 0; k < 8; k++) {
    let px = 30 + hash2(k, 71) * (W - 60);
    let py = 25 + hash2(k, 72) * (H - 120);
    g.beginPath();
    g.moveTo(px, py);
    for (let s = 0; s < 7; s++) {
      px += (hash2(k * 9 + s, 73) - 0.5) * 32;
      py += 12 + hash2(k * 9 + s, 74) * 28;
      g.lineTo(px, py);
    }
    g.stroke();
  }

  // Baseboard grime strip
  g.fillStyle = "#0F1621";
  g.fillRect(0, H - 24, W, 24);

  return finishTex(c, 1, 1, false);
};

/** Diagonal vintage ceramic tile floor for strong vertical 9:16 perspective leading lines. */
export const makeCorridorFloorTex = (rx = 2, ry = 11): THREE.CanvasTexture => {
  const S = 512;
  const [c, g] = makeCanvas(S, S);
  g.fillStyle = "#141C29";
  g.fillRect(0, 0, S, S);

  const tiles = 4;
  const step = S / tiles;
  for (let r = 0; r < tiles; r++) {
    for (let col = 0; col < tiles; col++) {
      const even = (r + col) % 2 === 0;
      const jitter = (hash2(r, col) - 0.5) * 10;
      const baseR = (even ? 48 : 30) + jitter;
      const baseG = (even ? 61 : 40) + jitter;
      const baseB = (even ? 82 : 56) + jitter;
      g.fillStyle = `rgb(${Math.round(baseR)}, ${Math.round(baseG)}, ${Math.round(baseB)})`;
      g.fillRect(col * step + 4, r * step + 4, step - 8, step - 8);

      // Subtle beveled top-left catchlight for painterly sheen
      g.strokeStyle = even ? "rgba(165, 190, 224, 0.14)" : "rgba(120, 145, 180, 0.08)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(col * step + 5, (r + 1) * step - 6);
      g.lineTo(col * step + 5, r * step + 5);
      g.lineTo((col + 1) * step - 6, r * step + 5);
      g.stroke();

      // Occasional hairline tile crack
      if (hash2(r * 13, col * 29) > 0.72) {
        g.strokeStyle = "rgba(10, 14, 22, 0.55)";
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(col * step + 18, r * step + 12);
        g.lineTo(col * step + step * 0.55, r * step + step * 0.48);
        g.lineTo(col * step + step - 14, r * step + step * 0.72);
        g.stroke();
      }
    }
  }

  // Dark grout lines
  g.strokeStyle = "#0E141E";
  g.lineWidth = 6;
  for (let i = 0; i <= tiles; i++) {
    g.beginPath();
    g.moveTo(i * step, 0);
    g.lineTo(i * step, S);
    g.stroke();
    g.beginPath();
    g.moveTo(0, i * step);
    g.lineTo(S, i * step);
    g.stroke();
  }

  const tex = finishTex(c, rx, ry, true);
  tex.rotation = Math.PI * 0.25;
  tex.center.set(0.5, 0.5);
  return tex;
};

/** Cold matte cracked cement floor inside empty Room 7. */
export const makeRoomFloorTex = (): THREE.CanvasTexture => {
  const S = 512;
  const [c, g] = makeCanvas(S, S);
  g.fillStyle = "#1D2838";
  g.fillRect(0, 0, S, S);

  for (let i = 0; i < 55; i++) {
    const x = hash2(i, 81) * S;
    const y = hash2(i, 82) * S;
    const r = 18 + hash2(i, 83) * 70;
    const rg = g.createRadialGradient(x, y, 2, x, y, r);
    rg.addColorStop(0, hash2(i, 84) > 0.5 ? "rgba(10, 16, 24, 0.3)" : "rgba(74, 96, 122, 0.14)");
    rg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = rg;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Subtle floor grid joints (large cement slabs)
  g.strokeStyle = "rgba(10, 14, 22, 0.52)";
  g.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    const p = (i * S) / 4;
    g.beginPath();
    g.moveTo(p, 0);
    g.lineTo(p, S);
    g.stroke();
    g.beginPath();
    g.moveTo(0, p);
    g.lineTo(S, p);
    g.stroke();
  }

  // Hairline cracks
  g.strokeStyle = "rgba(8, 12, 18, 0.55)";
  g.lineWidth = 1.6;
  for (let k = 0; k < 6; k++) {
    let x = hash2(k, 91) * S;
    let y = hash2(k, 92) * S;
    g.beginPath();
    g.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (hash2(k * 5 + s, 93) - 0.5) * 44;
      y += (hash2(k * 5 + s, 94) - 0.5) * 44;
      g.lineTo(x, y);
    }
    g.stroke();
  }

  return finishTex(c, 2, 2, true);
};

/** Aged dark teak boarding-house door with sharp room number plaque and optional weathered seal strips. */
export const makeDoorTex = (opts: {
  roomLabel: string;
  sealed?: boolean;
  tornSeal?: boolean;
  accentTint?: string;
}): THREE.CanvasTexture => {
  const W = 512;
  const H = 1024;
  const [c, g] = makeCanvas(W, H);

  // Dark weathered teak base
  const woodGrad = g.createLinearGradient(0, 0, W, H);
  woodGrad.addColorStop(0, "#46352E");
  woodGrad.addColorStop(0.5, "#3A2B25");
  woodGrad.addColorStop(1, "#2A1F1B");
  g.fillStyle = woodGrad;
  g.fillRect(0, 0, W, H);

  // Painterly vertical wood grain streaks
  for (let i = 0; i < 70; i++) {
    const x = hash2(i, 101) * W;
    const sw = 2 + hash2(i, 102) * 10;
    g.fillStyle =
      hash2(i, 103) > 0.5 ? "rgba(22, 14, 11, 0.24)" : "rgba(118, 86, 68, 0.12)";
    g.fillRect(x, 0, sw, H);
  }

  // Border ink line & frame stiles
  const drawPanel = (x: number, y: number, w: number, h: number) => {
    g.fillStyle = "#291E1A";
    g.fillRect(x, y, w, h);
    // Inner recessed wood tone
    g.fillStyle = "#332520";
    g.fillRect(x + 14, y + 14, w - 28, h - 28);
    // Bevel shadow top/left
    g.strokeStyle = "rgba(10, 7, 6, 0.78)";
    g.lineWidth = 5;
    g.strokeRect(x + 2, y + 2, w - 4, h - 4);
    // Warm bevel highlight bottom/right
    g.strokeStyle = "rgba(176, 132, 98, 0.24)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x + w - 12, y + 14);
    g.lineTo(x + w - 12, y + h - 12);
    g.lineTo(x + 14, y + h - 12);
    g.stroke();
  };

  drawPanel(64, 78, W - 128, 355);
  drawPanel(64, 515, W - 128, 405);

  // Upper grime & subtle scratches around doorknob
  g.fillStyle = "rgba(15, 10, 9, 0.35)";
  g.beginPath();
  g.arc(W - 82, 520, 48, 0, Math.PI * 2);
  g.fill();

  // Subtle vertical scratch marks on Room 7 upper panel (eerie foreshadowing)
  if (opts.roomLabel === "7" || opts.roomLabel === "07") {
    g.strokeStyle = "rgba(175, 140, 112, 0.18)";
    g.lineWidth = 2;
    for (let s = 0; s < 3; s++) {
      g.beginPath();
      g.moveTo(155 + s * 14, 305 + s * 5);
      g.lineTo(148 + s * 13, 392 + s * 4);
      g.stroke();
    }
  }

  // Tarnished brass keyhole escutcheon plate
  g.fillStyle = "#6F5834";
  g.strokeStyle = "#120F0E";
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(W - 102, 476, 56, 145, 18);
  g.fill();
  g.stroke();
  // Metallic sheen
  g.fillStyle = "rgba(242, 206, 128, 0.3)";
  g.fillRect(W - 96, 484, 12, 128);
  // Keyhole cylinder & dark slot
  g.fillStyle = "#18130E";
  g.beginPath();
  g.arc(W - 74, 576, 12, 0, Math.PI * 2);
  g.fill();
  g.fillRect(W - 79, 578, 10, 22);

  // Crisp weathered room number plaque (top center)
  const px = W * 0.5 - 66;
  const py = 188;
  const pw = 132;
  const ph = 112;
  g.fillStyle = "rgba(8, 6, 6, 0.55)";
  g.fillRect(px + 6, py + 8, pw, ph);
  const pGrad = g.createLinearGradient(px, py, px, py + ph);
  pGrad.addColorStop(0, opts.roomLabel === "7" ? "#D5A756" : "#8B8172");
  pGrad.addColorStop(1, opts.roomLabel === "7" ? "#9C7332" : "#5F584E");
  g.fillStyle = pGrad;
  g.strokeStyle = "#14110F";
  g.lineWidth = 5;
  g.beginPath();
  g.roundRect(px, py, pw, ph, 10);
  g.fill();
  g.stroke();
  // Inner border & 4 corner rivets
  g.strokeStyle = "rgba(255, 240, 200, 0.42)";
  g.lineWidth = 2;
  g.strokeRect(px + 8, py + 8, pw - 16, ph - 16);
  g.fillStyle = "#2A2018";
  for (const [rx, ry] of [
    [px + 14, py + 14],
    [px + pw - 14, py + 14],
    [px + 14, py + ph - 14],
    [px + pw - 14, py + ph - 14],
  ]) {
    g.beginPath();
    g.arc(rx, ry, 4, 0, Math.PI * 2);
    g.fill();
  }
  // Sharp numeral
  g.fillStyle = "#161210";
  g.font = "900 72px 'Bahnschrift', 'Segoe UI', Arial, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(opts.roomLabel, W * 0.5, py + ph * 0.54);

  // Diagonal aged paper / cloth seal strips across Room 7 door
  const drawSealStrip = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    label: string,
    torn: boolean,
  ) => {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const len = Math.hypot(x2 - x1, y2 - y1);
    g.save();
    g.translate(x1, y1);
    g.rotate(angle);
    const drawHalf = (sx: number, sw: number) => {
      g.fillStyle = "rgba(7, 5, 5, 0.48)";
      g.fillRect(sx, -24 + 7, sw, 48);
      const tg = g.createLinearGradient(0, -24, 0, 24);
      tg.addColorStop(0, "#D3BE92");
      tg.addColorStop(0.5, "#C2A97A");
      tg.addColorStop(1, "#A68C5E");
      g.fillStyle = tg;
      g.fillRect(sx, -24, sw, 48);
      // Muted crimson top & bottom warning stripe
      g.fillStyle = "#8C2A32";
      g.fillRect(sx, -24, sw, 7);
      g.fillRect(sx, 17, sw, 7);
      // Crisp editorial ink border
      g.strokeStyle = "#181412";
      g.lineWidth = 3;
      g.strokeRect(sx, -24, sw, 48);
    };
    if (!torn) {
      drawHalf(0, len);
      g.fillStyle = "#5B1B21";
      g.font = "800 22px 'Bahnschrift', 'Segoe UI', Arial, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(label, len * 0.5, 1);
    } else {
      // Torn open right half detached; dangling left stub
      drawHalf(0, len * 0.58);
      g.fillStyle = "#5B1B21";
      g.font = "800 21px 'Bahnschrift', 'Segoe UI', Arial, sans-serif";
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.fillText("TERSEG", 34, 1);
    }
    g.restore();
  };

  if (opts.sealed) {
    drawSealStrip(-12, 438, W + 16, 610, "TERSEGEL  •  DILARANG MASUK", Boolean(opts.tornSeal));
    drawSealStrip(-14, 650, W + 14, 412, "TERSEGEL  •  KAMAR 7", Boolean(opts.tornSeal));
  }

  // Outer door frame ink stroke
  g.strokeStyle = "#0F0C0B";
  g.lineWidth = 8;
  g.strokeRect(4, 4, W - 8, H - 8);

  return finishTex(c, 1, 1, false);
};

/** Close-up vintage wall clock face fixed at 02:13 (with separate animated second hand). */
export const makeWallClockTex = (): THREE.CanvasTexture => {
  const S = 512;
  const [c, g] = makeCanvas(S, S);
  const cx = S / 2;
  const cy = S / 2;
  const r = S * 0.45;

  g.clearRect(0, 0, S, S);

  // Outer brass-dark casing
  g.fillStyle = "#1F1C22";
  g.beginPath();
  g.arc(cx, cy, r + 18, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#0A0C12";
  g.lineWidth = 8;
  g.stroke();

  // Warm rim ring
  g.strokeStyle = "#6F5B42";
  g.lineWidth = 6;
  g.beginPath();
  g.arc(cx, cy, r + 5, 0, Math.PI * 2);
  g.stroke();

  // Aged yellowed parchment dial
  const fg = g.createRadialGradient(cx - 25, cy - 30, 12, cx, cy, r);
  fg.addColorStop(0, "#E7DFCE");
  fg.addColorStop(0.74, "#D2C5AC");
  fg.addColorStop(1, "#9B8E76");
  g.fillStyle = fg;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();

  // Subtle grime edge inner shadow
  g.strokeStyle = "rgba(25, 20, 16, 0.35)";
  g.lineWidth = 12;
  g.beginPath();
  g.arc(cx, cy, r - 6, 0, Math.PI * 2);
  g.stroke();

  // 60 minute ticks
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isHour = i % 5 === 0;
    const r0 = r - (isHour ? 26 : 14);
    const r1 = r - 7;
    g.strokeStyle = isHour ? "#1A181C" : "rgba(26, 24, 28, 0.65)";
    g.lineWidth = isHour ? 5 : 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    g.stroke();
  }

  // Crisp Arabic numerals 1..12
  g.fillStyle = "#16151A";
  g.font = "800 40px 'Georgia', 'Bahnschrift', serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let n = 1; n <= 12; n++) {
    const a = (n / 12) * Math.PI * 2 - Math.PI / 2;
    const nr = r - 58;
    g.fillText(String(n), cx + Math.cos(a) * nr, cy + Math.sin(a) * nr + 2);
  }

  // Subtle tiny digital sub-readout? No — keep classic analog vintage clock + crisp `02:13`
  // hands right at 2 hours 13 minutes!
  // Hour hand: (2 + 13/60) / 12
  const hourAngle = ((2 + 13 / 60) / 12) * Math.PI * 2 - Math.PI / 2;
  g.save();
  g.translate(cx, cy);
  g.rotate(hourAngle);
  g.fillStyle = "#121318";
  g.beginPath();
  g.moveTo(-18, -8);
  g.lineTo(106, -4);
  g.lineTo(118, 0);
  g.lineTo(106, 4);
  g.lineTo(-18, 8);
  g.closePath();
  g.fill();
  g.restore();

  // Minute hand: 13 / 60
  const minAngle = (13 / 60) * Math.PI * 2 - Math.PI / 2;
  g.save();
  g.translate(cx, cy);
  g.rotate(minAngle);
  g.fillStyle = "#121318";
  g.beginPath();
  g.moveTo(-22, -5.5);
  g.lineTo(162, -2.5);
  g.lineTo(176, 0);
  g.lineTo(162, 2.5);
  g.lineTo(-22, 5.5);
  g.closePath();
  g.fill();
  g.restore();

  // Center brass rivet
  g.fillStyle = "#3A3128";
  g.beginPath();
  g.arc(cx, cy, 11, 0, Math.PI * 2);
  g.fill();

  // Subtle hairline crack on lower glass + soft diagonal sheen
  g.strokeStyle = "rgba(255, 255, 255, 0.25)";
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(cx + 85, cy + 165);
  g.lineTo(cx + 42, cy + 102);
  g.lineTo(cx + 12, cy + 92);
  g.stroke();

  g.save();
  g.beginPath();
  g.arc(cx, cy, r - 2, 0, Math.PI * 2);
  g.clip();
  const glass = g.createLinearGradient(cx - r, cy - r, cx + r * 0.5, cy + r * 0.4);
  glass.addColorStop(0, "rgba(255, 248, 232, 0.16)");
  glass.addColorStop(0.45, "rgba(255, 248, 232, 0.04)");
  glass.addColorStop(0.47, "rgba(255, 248, 232, 0.0)");
  g.fillStyle = glass;
  g.fillRect(0, 0, S, S);
  g.restore();

  return finishTex(c, 1, 1, false);
};

/** Draws crisp, readable Indonesian old-phone screen directly into a reusable CanvasTexture. */
export const drawPhoneScreen = (
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: {
    mode: "off" | "wake" | "message";
    glow: number; // 0..1
    msgReveal: number; // 0..1
    pulse: number; // 0..1
  },
): void => {
  const { mode, glow, msgReveal, pulse } = opts;

  // Base dark glass
  ctx.fillStyle = "#080D15";
  ctx.fillRect(0, 0, W, H);

  if (mode !== "off" && glow > 0.01) {
    // Spectral cold cyan-blue LCD wallpaper glow
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.42, 20, W * 0.5, H * 0.5, H * 0.65);
    bg.addColorStop(0, `rgba(42, 118, 152, ${(0.95 * glow).toFixed(3)})`);
    bg.addColorStop(0.55, `rgba(18, 52, 78, ${(0.95 * glow).toFixed(3)})`);
    bg.addColorStop(1, `rgba(9, 20, 34, ${(0.98 * glow).toFixed(3)})`);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle horizontal old-LCD scanlines
    ctx.fillStyle = `rgba(0, 0, 0, ${(0.1 * glow).toFixed(3)})`;
    for (let y = 0; y < H; y += 5) {
      ctx.fillRect(0, y, W, 1.5);
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, glow));

    // Status bar
    ctx.fillStyle = "#D4F0FA";
    ctx.font = "700 24px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("Tidak ada layanan", 28, 38);

    // Low battery icon (4% red)
    ctx.fillStyle = "#E84B58";
    ctx.textAlign = "right";
    ctx.fillText("4%", W - 76, 38);
    ctx.strokeStyle = "#E84B58";
    ctx.lineWidth = 3;
    ctx.strokeRect(W - 66, 26, 38, 22);
    ctx.fillRect(W - 63, 29, 7, 16);
    ctx.fillRect(W - 28, 32, 5, 10);

    // Large lockscreen clock 02:13
    ctx.fillStyle = "#F0FAFF";
    ctx.font = "800 132px 'Bahnschrift', 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("02:13", W * 0.5, 184);

    ctx.fillStyle = "#A9DCEF";
    ctx.font = "600 28px 'Segoe UI', Arial, sans-serif";
    ctx.fillText("1 PESAN BARU", W * 0.5, 262);

    if (mode === "wake") {
      // Subtle glowing notification pill preview before full message
      ctx.fillStyle = "rgba(9, 20, 34, 0.86)";
      ctx.strokeStyle = `rgba(110, 222, 248, ${(0.55 + pulse * 0.35).toFixed(3)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(38, 340, W - 76, 128, 22);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#E84B58";
      ctx.beginPath();
      ctx.arc(76, 388, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#F4FBFF";
      ctx.font = "800 30px 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("NOMOR TAK DIKENAL", 102, 390);
      ctx.fillStyle = "#9CD9EE";
      ctx.font = "600 26px 'Segoe UI', Arial, sans-serif";
      ctx.fillText("Pesan masuk • Baru saja", 102, 434);
    }

    if (mode === "message" && msgReveal > 0.01) {
      const slideY = (1 - msgReveal) * 28;
      ctx.save();
      ctx.translate(0, slideY);
      ctx.globalAlpha = glow * msgReveal;

      // Crisp high-contrast notification card
      ctx.fillStyle = "rgba(7, 15, 26, 0.94)";
      ctx.strokeStyle = "#6ADDF8";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(26, 326, W - 52, 392, 26);
      ctx.fill();
      ctx.stroke();

      // Header row
      ctx.fillStyle = "#E84B58";
      ctx.beginPath();
      ctx.arc(64, 376, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#FFB4BB";
      ctx.font = "800 27px 'Bahnschrift', 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("NOMOR TAK DIKENAL", 88, 378);

      ctx.fillStyle = "#8DC7DD";
      ctx.font = "600 22px 'Segoe UI', Arial, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText("Baru saja", W - 52, 378);

      // Divider
      ctx.strokeStyle = "rgba(106, 221, 248, 0.28)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(48, 416);
      ctx.lineTo(W - 48, 416);
      ctx.stroke();

      // Main chilling Indonesian text — ultra large & crisp
      ctx.textAlign = "left";
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "800 48px 'Segoe UI', Arial, sans-serif";
      ctx.fillText("Jangan masuk.", 50, 492);

      ctx.fillStyle = "#FFE5E8";
      ctx.font = "800 44px 'Segoe UI', Arial, sans-serif";
      ctx.fillText("Aku berdiri tepat", 50, 570);
      ctx.fillStyle = "#FF6E7A";
      ctx.fillText("di belakangmu.", 50, 628);

      // Subtle footer signal warning
      ctx.fillStyle = `rgba(255, 110, 122, ${(0.55 + pulse * 0.45).toFixed(3)})`;
      ctx.font = "700 22px 'Segoe UI', Arial, sans-serif";
      ctx.fillText("●  Terbaca 02:13", 50, 686);

      ctx.restore();
    }

    ctx.restore();
  }

  // Aged cracked corner glass overlay (always visible subtly, sharper when lit)
  ctx.strokeStyle =
    mode === "off" ? "rgba(170, 205, 225, 0.14)" : "rgba(215, 245, 255, 0.34)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(W, 88);
  ctx.lineTo(W - 64, 134);
  ctx.lineTo(W - 118, 126);
  ctx.moveTo(W - 64, 134);
  ctx.lineTo(W - 42, 206);
  ctx.moveTo(0, H - 140);
  ctx.lineTo(54, H - 96);
  ctx.lineTo(94, H - 44);
  ctx.stroke();

  // Diagonal subtle screen reflection sheen
  const ref = ctx.createLinearGradient(0, 0, W, H * 0.6);
  ref.addColorStop(0, "rgba(255, 255, 255, 0.10)");
  ref.addColorStop(0.35, "rgba(255, 255, 255, 0.02)");
  ref.addColorStop(0.37, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = ref;
  ctx.fillRect(0, 0, W, H);
};

/** Soft vertical cone/beam alpha gradient texture for fake volumetric shafts (cheap on RX 570!). */
export const makeLightBeamTex = (r: number, gr: number, b: number): THREE.CanvasTexture => {
  const [c, g] = makeCanvas(256, 512);
  const vg = g.createLinearGradient(0, 0, 0, 512);
  vg.addColorStop(0.0, `rgba(${r}, ${gr}, ${b}, 0.0)`);
  vg.addColorStop(0.14, `rgba(${r}, ${gr}, ${b}, 0.65)`);
  vg.addColorStop(0.42, `rgba(${r}, ${gr}, ${b}, 0.26)`);
  vg.addColorStop(0.82, `rgba(${r}, ${gr}, ${b}, 0.05)`);
  vg.addColorStop(1.0, `rgba(${r}, ${gr}, ${b}, 0.0)`);
  g.fillStyle = vg;
  g.fillRect(0, 0, 256, 512);

  // Soft horizontal mask (composite destination-in)
  g.globalCompositeOperation = "destination-in";
  const hg = g.createLinearGradient(0, 0, 256, 0);
  hg.addColorStop(0, "rgba(255,255,255,0)");
  hg.addColorStop(0.28, "rgba(255,255,255,0.85)");
  hg.addColorStop(0.5, "rgba(255,255,255,1)");
  hg.addColorStop(0.72, "rgba(255,255,255,0.85)");
  hg.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = hg;
  g.fillRect(0, 0, 256, 512);
  g.globalCompositeOperation = "source-over";

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
};

/** Radial soft pool/glow sprite for under-door light spill, dust motes, and contact shadows. */
export const makeRadialGlowTex = (
  r: number,
  gr: number,
  b: number,
  peakAlpha = 0.75,
): THREE.CanvasTexture => {
  const [c, g] = makeCanvas(128, 128);
  const rg = g.createRadialGradient(64, 64, 3, 64, 64, 60);
  rg.addColorStop(0, `rgba(${r}, ${gr}, ${b}, ${peakAlpha})`);
  rg.addColorStop(0.45, `rgba(${r}, ${gr}, ${b}, ${(peakAlpha * 0.38).toFixed(3)})`);
  rg.addColorStop(1, `rgba(${r}, ${gr}, ${b}, 0)`);
  g.fillStyle = rg;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
};

/** Concentric shockwave ring texture for subtle visual knock ripples on Room 7 door. */
export const makeKnockRingTex = (): THREE.CanvasTexture => {
  const [c, g] = makeCanvas(256, 256);
  g.strokeStyle = "rgba(244, 198, 134, 0.9)";
  g.lineWidth = 10;
  g.beginPath();
  g.arc(128, 128, 96, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = "rgba(255, 232, 190, 0.35)";
  g.lineWidth = 4;
  g.beginPath();
  g.arc(128, 128, 72, 0, Math.PI * 2);
  g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
};

/** Aged keyhole close-up plate texture for the hand + key insert shot. */
export const makeKeyholeWallTex = (): THREE.CanvasTexture => {
  const W = 512;
  const H = 512;
  const [c, g] = makeCanvas(W, H);

  // Dark weathered teak wood zoomed close
  g.fillStyle = "#3A2B24";
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 80; i++) {
    const x = hash2(i, 201) * W;
    const sw = 3 + hash2(i, 202) * 14;
    g.fillStyle = hash2(i, 203) > 0.5 ? "rgba(18, 11, 8, 0.25)" : "rgba(128, 92, 70, 0.12)";
    g.fillRect(x, 0, sw, H);
  }

  // Torn seal tape edge entering from left
  g.save();
  g.translate(-20, 160);
  g.rotate(0.18);
  g.fillStyle = "rgba(0,0,0,0.4)";
  g.fillRect(0, 8, 250, 74);
  g.fillStyle = "#C3AA7B";
  g.fillRect(0, 0, 240, 74);
  g.fillStyle = "#8C2A32";
  g.fillRect(0, 0, 240, 10);
  g.fillRect(0, 64, 240, 10);
  g.strokeStyle = "#161210";
  g.lineWidth = 4;
  g.strokeRect(0, 0, 240, 74);
  g.fillStyle = "#5B1B21";
  g.font = "900 30px 'Bahnschrift', sans-serif";
  g.fillText("TERSEGEL", 30, 48);
  g.restore();

  // Large tarnished brass lock plate
  const px = 215;
  const py = 110;
  const pw = 148;
  const ph = 310;
  g.fillStyle = "rgba(8, 5, 4, 0.62)";
  g.beginPath();
  g.roundRect(px + 10, py + 12, pw, ph, 40);
  g.fill();

  const bg = g.createLinearGradient(px, py, px + pw, py + ph);
  bg.addColorStop(0, "#9E7E49");
  bg.addColorStop(0.45, "#745931");
  bg.addColorStop(1, "#46351C");
  g.fillStyle = bg;
  g.strokeStyle = "#120E0B";
  g.lineWidth = 7;
  g.beginPath();
  g.roundRect(px, py, pw, ph, 40);
  g.fill();
  g.stroke();

  // Screw heads
  for (const sy of [py + 34, py + ph - 34]) {
    g.fillStyle = "#3E2E19";
    g.beginPath();
    g.arc(px + pw / 2, sy, 11, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#120E0B";
    g.lineWidth = 3;
    g.stroke();
    g.beginPath();
    g.moveTo(px + pw / 2 - 7, sy - 4);
    g.lineTo(px + pw / 2 + 7, sy + 4);
    g.stroke();
  }

  // Brass cylinder bezel
  const kx = px + pw / 2;
  const ky = py + 188;
  g.fillStyle = "#B89356";
  g.beginPath();
  g.arc(kx, ky, 42, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#120E0B";
  g.lineWidth = 6;
  g.stroke();

  // Scratches around keyhole from past keys
  g.strokeStyle = "rgba(255, 232, 178, 0.35)";
  g.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const a = hash2(i, 211) * Math.PI * 2;
    g.beginPath();
    g.moveTo(kx + Math.cos(a) * 16, ky + Math.sin(a) * 16);
    g.lineTo(kx + Math.cos(a + 0.15) * 34, ky + Math.sin(a + 0.15) * 34);
    g.stroke();
  }

  // Dark keyhole recess (subtle eerie faint cyan-amber glimmer inside)
  g.fillStyle = "#080A10";
  g.beginPath();
  g.arc(kx, ky - 8, 12, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(kx - 7, ky - 2);
  g.lineTo(kx + 7, ky - 2);
  g.lineTo(kx + 10, ky + 28);
  g.lineTo(kx - 10, ky + 28);
  g.closePath();
  g.fill();

  return finishTex(c, 1, 1, false);
};
