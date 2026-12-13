/**
 * Procedural 2D Editorial Textures & High-Sharpness Archival Evidence Cards
 * Series: "Misteri Mercusuar Pulau Flannan (1900)" (batch_20261207_flannan_1900)
 *
 * Style: Moody Editorial 2D-on-3D documentary aesthetic — cool Atlantic slate-indigo
 *        shadows paired with warm brass/amber lantern key light and parchment/slate
 *        primary archive inserts. 100% deterministic (zero Math.random() per frame).
 */
import * as THREE from "three";
import { clamp01, hash2 } from "../../../lib/editorial25d";

export interface DynamicCanvasTex {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
}

export function makeDynamicCanvas(width: number, height: number): DynamicCanvasTex {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Failed to acquire 2D canvas context");
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return { canvas, ctx, tex };
}

function makeStaticCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  opts?: { repeatX?: number; repeatY?: number; srgb?: boolean },
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  if (opts?.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace;
  if (opts?.repeatX || opts?.repeatY) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  tex.needsUpdate = true;
  return tex;
}

export function makeRadialGlowTex(rgb: string): THREE.CanvasTexture {
  return makeStaticCanvasTex(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, `rgba(${rgb}, 1)`);
    g.addColorStop(0.35, `rgba(${rgb}, 0.45)`);
    g.addColorStop(0.75, `rgba(${rgb}, 0.1)`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

export function makeLightBeamTex(rgb: string): THREE.CanvasTexture {
  return makeStaticCanvasTex(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, `rgba(${rgb}, 0.72)`);
    g.addColorStop(0.45, `rgba(${rgb}, 0.25)`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.44);
    ctx.lineTo(w, h * 0.04);
    ctx.lineTo(w, h * 0.96);
    ctx.lineTo(0, h * 0.56);
    ctx.closePath();
    ctx.fill();
  });
}

export function makeDownConeTex(rgb: string): THREE.CanvasTexture {
  return makeStaticCanvasTex(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, `rgba(${rgb}, 0.62)`);
    g.addColorStop(0.55, `rgba(${rgb}, 0.18)`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(w * 0.36, 0);
    ctx.lineTo(w * 0.64, 0);
    ctx.lineTo(w * 0.98, h);
    ctx.lineTo(w * 0.02, h);
    ctx.closePath();
    ctx.fill();
  });
}

/** Lifted cool Atlantic slate-indigo night/dusk storm sky (never crushed #000000). */
export function makeAtlanticSkyTex(mood: "storm_dark" | "dusk_mist" | "beacon_night"): THREE.CanvasTexture {
  return makeStaticCanvasTex(512, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    if (mood === "dusk_mist") {
      g.addColorStop(0, "#182436");
      g.addColorStop(0.45, "#283952");
      g.addColorStop(0.78, "#41566E");
      g.addColorStop(1, "#556C82");
    } else if (mood === "beacon_night") {
      g.addColorStop(0, "#121D30");
      g.addColorStop(0.45, "#1E2E47");
      g.addColorStop(0.8, "#2F435E");
      g.addColorStop(1, "#445B75");
    } else {
      g.addColorStop(0, "#141E2F");
      g.addColorStop(0.42, "#1F2E44");
      g.addColorStop(0.76, "#31445C");
      g.addColorStop(1, "#455B73");
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Subtle pale moon break in clouds for figure-ground contrast
    const mx = w * (mood === "dusk_mist" ? 0.72 : 0.28);
    const my = h * 0.28;
    const mg = ctx.createRadialGradient(mx, my, 4, mx, my, 155);
    mg.addColorStop(0, mood === "beacon_night" ? "rgba(235, 224, 198, 0.34)" : "rgba(186, 210, 232, 0.28)");
    mg.addColorStop(0.45, "rgba(148, 178, 206, 0.12)");
    mg.addColorStop(1, "rgba(148, 178, 206, 0)");
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, w, h);

    // Painterly banded Atlantic storm clouds
    for (let i = 0; i < 24; i++) {
      const cx = hash2(i, 1.1) * w;
      const cy = h * (0.08 + hash2(i, 2.3) * 0.62);
      const rx = 70 + hash2(i, 3.7) * 140;
      const ry = 14 + hash2(i, 5.2) * 28;
      const dark = i % 3 === 0;
      ctx.fillStyle = dark ? "rgba(16, 26, 40, 0.34)" : "rgba(128, 156, 184, 0.14)";
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, (hash2(i, 7.1) - 0.5) * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }

    // Horizon mist glow
    const hg = ctx.createLinearGradient(0, h * 0.68, 0, h);
    hg.addColorStop(0, "rgba(140, 168, 192, 0)");
    hg.addColorStop(1, "rgba(140, 168, 192, 0.22)");
    ctx.fillStyle = hg;
    ctx.fillRect(0, h * 0.68, w, h * 0.32);
  });
}

/** Weathered whitewashed Scottish lighthouse masonry tower texture. */
export function makeLighthouseTowerTex(): THREE.CanvasTexture {
  return makeStaticCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = "#C8C5BC";
      ctx.fillRect(0, 0, w, h);
      const rows = 18;
      const rh = h / rows;
      for (let r = 0; r < rows; r++) {
        const y = r * rh;
        const offset = (r % 2) * 32;
        for (let c = -1; c < 9; c++) {
          const x = c * 64 + offset;
          const v = hash2(r * 13 + c, 4.2);
          const tone = Math.round(186 + v * 28);
          ctx.fillStyle = `rgb(${tone}, ${tone - 3}, ${tone - 10})`;
          ctx.fillRect(x + 1, y + 1, 62, rh - 2);
        }
        ctx.fillStyle = "rgba(42, 50, 62, 0.22)";
        ctx.fillRect(0, y, w, 1.5);
      }
      // Subtle vertical salt/rain weather drips
      for (let i = 0; i < 36; i++) {
        const x = hash2(i, 9.4) * w;
        const dy = hash2(i, 3.1) * h * 0.5;
        const len = 80 + hash2(i, 6.7) * 200;
        const g = ctx.createLinearGradient(0, dy, 0, dy + len);
        g.addColorStop(0, "rgba(48, 60, 74, 0.16)");
        g.addColorStop(1, "rgba(48, 60, 74, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(x, dy, 4 + hash2(i, 2.2) * 8, len);
      }
      // Dark stone base band
      ctx.fillStyle = "#485362";
      ctx.fillRect(0, h * 0.88, w, h * 0.12);
    },
    { repeatX: 2, repeatY: 1 },
  );
}

/** Scottish dark wet granite / basalt masonry wall texture. */
export function makeGraniteWallTex(repeatX = 2, repeatY = 2): THREE.CanvasTexture {
  return makeStaticCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = "#2E3A4A";
      ctx.fillRect(0, 0, w, h);
      const rows = 10;
      const rh = h / rows;
      for (let r = 0; r < rows; r++) {
        const y = r * rh;
        const off = (r % 2) * 44;
        for (let c = -1; c < 7; c++) {
          const x = c * 88 + off;
          const n = hash2(r * 17 + c, 1.9);
          const br = Math.round(48 + n * 30);
          ctx.fillStyle = `rgb(${br}, ${br + 8}, ${br + 18})`;
          ctx.fillRect(x + 2, y + 2, 84, rh - 4);
          // Warm highlight bevel top edge
          ctx.fillStyle = "rgba(182, 198, 214, 0.12)";
          ctx.fillRect(x + 2, y + 2, 84, 3);
        }
      }
      // Damp moss/salt streaks
      for (let i = 0; i < 22; i++) {
        const x = hash2(i, 8.2) * w;
        ctx.fillStyle = "rgba(22, 34, 42, 0.22)";
        ctx.fillRect(x, 0, 5 + hash2(i, 4.9) * 12, h * (0.4 + hash2(i, 5.1) * 0.6));
      }
    },
    { repeatX, repeatY },
  );
}

/** Diagonal slate-and-limestone floor tiles for crisp 9:16 vertical perspective. */
export function makeLighthouseFloorTex(repeatX = 3, repeatY = 3): THREE.CanvasTexture {
  return makeStaticCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = "#253040";
      ctx.fillRect(0, 0, w, h);
      const s = 128;
      for (let y = 0; y < h; y += s) {
        for (let x = 0; x < w; x += s) {
          const odd = ((x / s) + (y / s)) % 2 === 1;
          const n = hash2(x, y) * 14;
          ctx.fillStyle = odd
            ? `rgb(${Math.round(52 + n)}, ${Math.round(62 + n)}, ${Math.round(76 + n)})`
            : `rgb(${Math.round(92 + n)}, ${Math.round(96 + n)}, ${Math.round(98 + n)})`;
          ctx.fillRect(x + 2, y + 2, s - 4, s - 4);
        }
      }
      ctx.strokeStyle = "rgba(14, 18, 26, 0.65)";
      ctx.lineWidth = 4;
      for (let i = 0; i <= w; i += s) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }
    },
    { repeatX, repeatY },
  );
}

/** Weathered maritime oak wood planks texture. */
export function makeOakPlankTex(repeatX = 2, repeatY = 2): THREE.CanvasTexture {
  return makeStaticCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = "#3E2F24";
      ctx.fillRect(0, 0, w, h);
      const planks = 8;
      const ph = h / planks;
      for (let i = 0; i < planks; i++) {
        const n = hash2(i, 2.7);
        const r = Math.round(64 + n * 24);
        const g = Math.round(48 + n * 18);
        const b = Math.round(36 + n * 14);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(0, i * ph + 2, w, ph - 4);
        ctx.strokeStyle = "rgba(25, 18, 12, 0.25)";
        ctx.lineWidth = 1.5;
        for (let k = 0; k < 5; k++) {
          const gy = i * ph + 6 + k * ((ph - 12) / 4);
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(w * 0.3, gy + (n - 0.5) * 6, w * 0.7, gy - (n - 0.5) * 6, w, gy);
          ctx.stroke();
        }
      }
    },
    { repeatX, repeatY },
  );
}

/** Stylized painterly Atlantic sea water texture with foam crests. */
export function makeAtlanticSeaTex(): THREE.CanvasTexture {
  return makeStaticCanvasTex(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = "#1B2E42";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 42; i++) {
        const y = hash2(i, 1.4) * h;
        const x = hash2(i, 3.8) * w;
        const rw = 55 + hash2(i, 5.2) * 140;
        ctx.fillStyle = i % 3 === 0 ? "rgba(180, 206, 224, 0.24)" : "rgba(38, 66, 92, 0.55)";
        ctx.beginPath();
        ctx.ellipse(x, y, rw, 5 + hash2(i, 6.1) * 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    { repeatX: 6, repeatY: 6 },
  );
}

/** Oak panelled lighthouse kitchen door texture. */
export function makeKitchenDoorTex(): THREE.CanvasTexture {
  // Oak door texture (warm lifted chestnut oak so lighting reads cleanly)
  return makeStaticCanvasTex(384, 640, (ctx, w, h) => {
    ctx.fillStyle = "#624936";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#18120E";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    // Vertical boards
    for (let x = 64; x < w; x += 64) {
      ctx.fillStyle = "rgba(14, 10, 8, 0.45)";
      ctx.fillRect(x - 2, 0, 4, h);
    }
    // Cross braces
    ctx.fillStyle = "#2F231B";
    ctx.fillRect(18, 95, w - 36, 46);
    ctx.fillRect(18, h - 145, w - 36, 46);
    ctx.strokeStyle = "#17110D";
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 95, w - 36, 46);
    ctx.strokeRect(18, h - 145, w - 36, 46);
    // Iron rivets
    ctx.fillStyle = "#1B2028";
    for (let x = 40; x <= w - 40; x += 60) {
      for (const y of [118, h - 122]) {
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Brass latch handle
    ctx.fillStyle = "#C9A14A";
    ctx.fillRect(w - 72, h * 0.49, 28, 84);
    ctx.strokeStyle = "#1A140C";
    ctx.lineWidth = 3;
    ctx.strokeRect(w - 72, h * 0.49, 28, 84);
    ctx.beginPath();
    ctx.arc(w - 58, h * 0.535, 16, 0, Math.PI * 2);
    ctx.fillStyle = "#E5BE66";
    ctx.fill();
    ctx.stroke();
  });
}

// ---------------------------------------------------------------------------
// Shared helper for crisp editorial archival card framing (NO DOF blur!)
// ---------------------------------------------------------------------------
function drawCardBase(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  bgTop: string,
  bgBot: string,
  borderCol: string,
  badgeText: string,
  badgeBg: string,
  badgeFg = "#0E131D",
) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, bgTop);
  g.addColorStop(1, bgBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Subtle paper / linen grain lines (deterministic)
  ctx.fillStyle = "rgba(0,0,0,0.035)";
  for (let i = 0; i < 48; i++) {
    ctx.fillRect(0, hash2(i, 1.7) * h, w, 2);
  }

  // Outer double editorial border
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(28, 28, w - 56, h - 56);

  // Top classification badge
  ctx.font = "800 24px 'Bahnschrift', 'Segoe UI', Arial, sans-serif";
  const tw = ctx.measureText(badgeText).width;
  const bw = tw + 44;
  const bx = (w - bw) / 2;
  ctx.fillStyle = badgeBg;
  ctx.fillRect(bx, 46, bw, 44);
  ctx.strokeStyle = "#10141E";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(bx, 46, bw, 44);
  ctx.fillStyle = badgeFg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(badgeText, w / 2, 69);
}

// ---------------------------------------------------------------------------
// Evidence Insert 1: Nautical Map — SS Archtor (15 Des) & Leith/Hesperus (18-26 Des)
// ---------------------------------------------------------------------------
export function drawScotlandMapCard(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sec: number,
  u: number,
  mode: "archtor" | "leith_hesperus",
) {
  drawCardBase(
    ctx,
    w,
    h,
    "#152233",
    "#0F1926",
    "#D9B45A",
    mode === "archtor" ? "ARSIP MARITIM · 15 DES 1900" : "ARSIP PELABUHAN · 18–26 DES 1900",
    "#E6BF5C",
  );

  // Graticule grid
  ctx.strokeStyle = "rgba(154, 186, 214, 0.16)";
  ctx.lineWidth = 1.5;
  for (let x = 70; x < w - 50; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 120);
    ctx.lineTo(x, h - 170);
    ctx.stroke();
  }
  for (let y = 140; y < h - 160; y += 75) {
    ctx.beginPath();
    ctx.moveTo(50, y);
    ctx.lineTo(w - 50, y);
    ctx.stroke();
  }

  // Stylized Scotland mainland & Outer Hebrides landmass
  ctx.fillStyle = "#2B3D4E";
  ctx.strokeStyle = "#7EA2BE";
  ctx.lineWidth = 3;
  // Mainland Scotland east/south-east
  ctx.beginPath();
  ctx.moveTo(410, 210);
  ctx.lineTo(540, 195);
  ctx.lineTo(625, 250);
  ctx.lineTo(665, 365);
  ctx.lineTo(610, 470);
  ctx.lineTo(670, 520);
  ctx.lineTo(545, 570);
  ctx.lineTo(395, 540);
  ctx.lineTo(370, 400);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Isle of Lewis (Outer Hebrides)
  ctx.beginPath();
  ctx.moveTo(270, 225);
  ctx.lineTo(338, 210);
  ctx.lineTo(348, 305);
  ctx.lineTo(295, 390);
  ctx.lineTo(255, 360);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Labels
  ctx.fillStyle = "#B8CDE0";
  ctx.font = "700 22px 'Bahnschrift', 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SKOTLANDIA", 520, 390);
  ctx.font = "600 18px 'Bahnschrift', 'Segoe UI', sans-serif";
  ctx.fillText("ATLANTIK UTARA", 170, 455);
  ctx.fillText("ISLE OF LEWIS", 302, 418);

  // Flannan Isles (Eilean Mòr) marker
  const fx = 185;
  const fy = 260;
  const pulse = 18 + Math.sin(sec * 4.5) * 6;
  ctx.strokeStyle = mode === "archtor" ? "rgba(242, 92, 98, 0.7)" : "rgba(242, 201, 76, 0.7)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(fx, fy, pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = mode === "archtor" ? "#F25C62" : "#F2C94C";
  ctx.beginPath();
  ctx.arc(fx, fy, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFF4D6";
  ctx.font = "800 22px 'Bahnschrift', 'Segoe UI', sans-serif";
  ctx.fillText("EILEAN MÒR", fx, fy - 52);
  ctx.font = "600 16px 'Bahnschrift', 'Segoe UI', sans-serif";
  ctx.fillStyle = "#F2C94C";
  ctx.fillText("(Kep. Flannan)", fx, fy - 31);

  // Leith / Edinburgh marker
  const lx = 588;
  const ly = 485;
  ctx.fillStyle = "#F2C94C";
  ctx.beginPath();
  ctx.arc(lx, ly, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "800 21px 'Bahnschrift', 'Segoe UI', sans-serif";
  ctx.fillText("LEITH / EDINBURGH", lx - 10, ly + 28);

  // Animated route curve
  ctx.save();
  ctx.setLineDash([12, 9]);
  ctx.lineWidth = 4.5;
  if (mode === "archtor") {
    ctx.strokeStyle = "#F2C94C";
    ctx.beginPath();
    ctx.moveTo(65, 290);
    ctx.quadraticCurveTo(220, 145, 588, 175);
    ctx.quadraticCurveTo(695, 290, lx, ly);
    ctx.stroke();
    // Moving dot
    const p = clamp01(0.15 + u * 0.75);
    const px = 65 + (fx - 65 + 160) * p;
    const py = 270 - Math.sin(p * Math.PI) * 65;
    ctx.setLineDash([]);
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(px, py, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "700 19px 'Bahnschrift', 'Segoe UI', sans-serif";
    ctx.fillStyle = "#FFE28A";
    ctx.fillText("SS ARCHTOR (Philadelphia → Leith)", 365, 145);
  } else {
    ctx.strokeStyle = "#7AD3F6";
    ctx.beginPath();
    ctx.moveTo(318, 285);
    ctx.quadraticCurveTo(250, 240, fx + 12, fy);
    ctx.stroke();
    // Storm swirl lines blocking Hesperus
    ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(255, 114, 118, 0.75)";
    ctx.lineWidth = 3;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(250, 260, 18 + k * 11, sec * 1.4 + k, sec * 1.4 + k + Math.PI * 1.2);
      ctx.stroke();
    }
    ctx.fillStyle = "#A9E4FC";
    ctx.font = "800 20px 'Bahnschrift', 'Segoe UI', sans-serif";
    ctx.fillText("KAPAL HESPERUS · TERTUNDA BADAI", 384, 148);
  }
  ctx.restore();

  // Compass rose top-right
  const rx = 670;
  const ry = 175;
  ctx.strokeStyle = "rgba(230, 191, 92, 0.65)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(rx, ry, 28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(rx, ry - 36);
  ctx.lineTo(rx, ry + 36);
  ctx.moveTo(rx - 36, ry);
  ctx.lineTo(rx + 36, ry);
  ctx.stroke();
  ctx.fillStyle = "#E6BF5C";
  ctx.font = "800 16px 'Georgia', serif";
  ctx.fillText("U", rx, ry - 44);

  // Bottom editorial caption strip
  ctx.fillStyle = "#0B121C";
  ctx.fillRect(36, h - 160, w - 72, 118);
  ctx.strokeStyle = "#D9B45A";
  ctx.lineWidth = 2;
  ctx.strokeRect(36, h - 160, w - 72, 118);
  ctx.textAlign = "center";
  ctx.fillStyle = "#F5E9CE";
  ctx.font = "800 32px 'Bahnschrift', 'Segoe UI', sans-serif";
  ctx.fillText(
    mode === "archtor" ? "LAMPU PADAM TOTAL" : "LAPORAN TIBA DI LEITH",
    w / 2,
    h - 116,
  );
  ctx.fillStyle = "#B8CDE0";
  ctx.font = "600 22px 'Segoe UI', Arial, sans-serif";
  ctx.fillText(
    mode === "archtor"
      ? "15 Des 1900 · Tengah malam · Cuaca buruk Atlantik"
      : "18 Des 1900 · Hesperus baru bisa merapat 26 Des 1900",
    w / 2,
    h - 74,
  );
}

// ---------------------------------------------------------------------------
// Evidence Insert 2: Stopped Brass Kitchen Wall Clock
// ---------------------------------------------------------------------------
export function drawStoppedClockCard(ctx: CanvasRenderingContext2D, w: number, h: number, sec: number) {
  drawCardBase(ctx, w, h, "#192230", "#101722", "#C9A14A", "TEMUAN DALAM MENARA · 26 DES 1900", "#E6BF5C");
  const cx = w / 2;
  const cy = h * 0.46;
  const r = 205;

  // Cold shadow halo
  const sg = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, r * 1.45);
  sg.addColorStop(0, "rgba(120, 172, 210, 0.22)");
  sg.addColorStop(1, "rgba(12, 18, 28, 0)");
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, w, h);

  // Dark oak & brass case
  ctx.beginPath();
  ctx.arc(cx, cy, r + 26, 0, Math.PI * 2);
  ctx.fillStyle = "#2E2118";
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#0B0D12";
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
  ctx.fillStyle = "#B9913F";
  ctx.fill();
  ctx.stroke();

  // Aged ivory dial
  ctx.beginPath();
  ctx.arc(cx, cy, r - 6, 0, Math.PI * 2);
  ctx.fillStyle = "#E6DEC8";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#26221C";
  ctx.stroke();

  // Roman numerals
  const romans = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
  ctx.fillStyle = "#17181E";
  ctx.font = "700 30px 'Georgia', serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(romans[i], cx + Math.cos(a) * (r - 44), cy + Math.sin(a) * (r - 44));
    ctx.strokeStyle = "#24221D";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 18), cy + Math.sin(a) * (r - 18));
    ctx.lineTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8));
    ctx.stroke();
  }

  ctx.fillStyle = "#4B4740";
  ctx.font = "700 18px 'Georgia', serif";
  ctx.fillText("N.L.B. · EILEAN MÒR", cx, cy + 72);

  // COMPLETELY STOPPED hands (with tiny cold glass sheen moving across dial so frame stays alive!)
  const drawHand = (angle: number, len: number, width: number, col: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.strokeStyle = col;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.lineTo(0, -len);
    ctx.stroke();
    ctx.restore();
  };
  drawHand(Math.PI * 0.44, 108, 12, "#15171F");
  drawHand(Math.PI * 1.12, 152, 8, "#15171F");
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.fillStyle = "#8C6D2B";
  ctx.fill();

  // Moving subtle lantern reflection sweep on clock glass
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 6, 0, Math.PI * 2);
  ctx.clip();
  const gx = cx - 220 + ((Math.sin(sec * 0.9) * 0.5 + 0.5) * 440);
  const gg = ctx.createLinearGradient(gx - 80, cy - 200, gx + 80, cy + 200);
  gg.addColorStop(0, "rgba(255, 220, 156, 0)");
  gg.addColorStop(0.5, "rgba(255, 220, 156, 0.16)");
  gg.addColorStop(1, "rgba(255, 220, 156, 0)");
  ctx.fillStyle = gg;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();

  ctx.fillStyle = "#0C121B";
  ctx.fillRect(52, h - 146, w - 104, 104);
  ctx.strokeStyle = "#C9A14A";
  ctx.lineWidth = 2;
  ctx.strokeRect(52, h - 146, w - 104, 104);
  ctx.fillStyle = "#F5E9CE";
  ctx.font = "800 32px 'Bahnschrift', 'Segoe UI', sans-serif";
  ctx.fillText("JAM DINDING BERHENTI", w / 2, h - 106);
  ctx.fillStyle = "#9EC0DA";
  ctx.font = "600 22px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("Perapian dingin · Tidak diputar selama berhari-hari", w / 2, h - 68);
}

// ---------------------------------------------------------------------------
// Evidence Insert 3: 3-Peg Coat Rack — 1 of 3 Oilskins Left Behind
// ---------------------------------------------------------------------------
export function drawOilskinCloseCard(ctx: CanvasRenderingContext2D, w: number, h: number, sec: number) {
  drawCardBase(ctx, w, h, "#1E2836", "#121A24", "#E6BF5C", "PETUNJUK KUNCI · 26 DES 1900", "#E6BF5C");

  // Granite wall subtle backdrop
  for (let r = 0; r < 6; r++) {
    ctx.strokeStyle = "rgba(14, 20, 28, 0.35)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(40, 140 + r * 92);
    ctx.lineTo(w - 40, 140 + r * 92);
    ctx.stroke();
  }

  // Horizontal oak peg rail
  ctx.fillStyle = "#3E2D20";
  ctx.fillRect(72, 180, w - 144, 52);
  ctx.strokeStyle = "#120D09";
  ctx.lineWidth = 4;
  ctx.strokeRect(72, 180, w - 144, 52);

  const pegs = [190, 384, 578];
  const labels = ["KOSONG", "KOSONG", "TERTINGGAL"];
  const names = ["DUCAT*", "MARSHALL*", "MCARTHUR*"];

  pegs.forEach((px, i) => {
    // Brass peg
    ctx.fillStyle = "#B8903D";
    ctx.beginPath();
    ctx.arc(px, 206, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#120E08";
    ctx.lineWidth = 3;
    ctx.stroke();

    if (i < 2) {
      // Faint ghost dust outline of missing oilskin
      ctx.save();
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = "rgba(182, 205, 224, 0.42)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px - 36, 250);
      ctx.lineTo(px + 36, 250);
      ctx.lineTo(px + 62, 530);
      ctx.lineTo(px - 62, 530);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = "rgba(242, 96, 102, 0.92)";
      ctx.font = "800 22px 'Bahnschrift', 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(labels[i], px, 390);
    } else {
      // Hanging yellow-ochre waterproof oilskin coat (gentle air sway)
      const sway = Math.sin(sec * 1.4) * 5;
      ctx.save();
      ctx.translate(px, 212);
      ctx.rotate(sway * 0.004);

      // Coat shadow
      ctx.fillStyle = "rgba(0,0,0,0.36)";
      ctx.beginPath();
      ctx.moveTo(-42, 30);
      ctx.lineTo(54, 30);
      ctx.lineTo(82, 336);
      ctx.lineTo(-56, 336);
      ctx.closePath();
      ctx.fill();

      // Oilskin body
      ctx.fillStyle = "#C9962E";
      ctx.strokeStyle = "#14110B";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-18, 6);
      ctx.lineTo(18, 6);
      ctx.lineTo(56, 46);
      ctx.lineTo(74, 326);
      ctx.lineTo(-70, 326);
      ctx.lineTo(-54, 46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Cool shadow fold left side
      ctx.fillStyle = "#8C6319";
      ctx.beginPath();
      ctx.moveTo(-18, 6);
      ctx.lineTo(-4, 18);
      ctx.lineTo(-14, 324);
      ctx.lineTo(-68, 324);
      ctx.lineTo(-52, 46);
      ctx.closePath();
      ctx.fill();

      // Warm highlight ridge right
      ctx.fillStyle = "#E8BC57";
      ctx.beginPath();
      ctx.moveTo(16, 20);
      ctx.lineTo(44, 52);
      ctx.lineTo(52, 320);
      ctx.lineTo(26, 320);
      ctx.closePath();
      ctx.fill();

      // Heavy metal clasps
      ctx.fillStyle = "#2A241A";
      for (let k = 0; k < 4; k++) {
        ctx.fillRect(-10, 74 + k * 54, 24, 9);
      }

      // Sou'wester rain hat perched atop peg
      ctx.fillStyle = "#B88522";
      ctx.beginPath();
      ctx.ellipse(0, 6, 44, 14, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -4, 22, Math.PI, 0);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }

    ctx.fillStyle = i === 2 ? "#F2C94C" : "#9BB2C7";
    ctx.font = "700 18px 'Bahnschrift', 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(names[i], px, 158);
  });

  // Bottom bar
  ctx.fillStyle = "#0B111A";
  ctx.fillRect(42, h - 156, w - 84, 114);
  ctx.strokeStyle = "#E6BF5C";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(42, h - 156, w - 84, 114);
  ctx.fillStyle = "#F5CB4C";
  ctx.font = "800 31px 'Bahnschrift', 'Segoe UI', sans-serif";
  ctx.fillText("2 HILANG · 1 TERTINGGAL", w / 2, h - 115);
  ctx.fillStyle = "#D4DEE8";
  ctx.font = "600 20px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("Aturan NLB melarang menara ditinggal kosong bersamaan", w / 2, h - 77);
  ctx.fillStyle = "#8CA3B8";
  ctx.font = "500 15px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("*Identifikasi pemilik jas hujan berdasarkan dugaan laporan resmi 1901", w / 2, h - 52);
}

// ---------------------------------------------------------------------------
// Evidence Insert 4: Captain Jim Harvie's Emergency Telegram (26 Des 1900)
// ---------------------------------------------------------------------------
export function drawTelegramCard(ctx: CanvasRenderingContext2D, w: number, h: number, u: number) {
  drawCardBase(ctx, w, h, "#E3D6B8", "#CFC09C", "#2A241C", "TELEGRAM RESMI NLB · 26 DES 1900", "#2A241C", "#F2E6C8");

  ctx.fillStyle = "#2A231B";
  ctx.textAlign = "center";
  ctx.font = "700 26px 'Georgia', serif";
  ctx.fillText("NORTHERN LIGHTHOUSE BOARD", w / 2, 134);
  ctx.font = "600 19px 'Consolas', monospace";
  ctx.fillText("EDINBURGH, SCOTLAND  |  URGENT DISPATCH", w / 2, 166);

  ctx.strokeStyle = "#3E3428";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(64, 188);
  ctx.lineTo(w - 64, 188);
  ctx.stroke();

  // Header fields
  ctx.textAlign = "left";
  ctx.font = "700 21px 'Consolas', monospace";
  ctx.fillStyle = "#3B2F22";
  ctx.fillText("DARI  : CAPT. JIM HARVIE (SS HESPERUS)", 72, 228);
  ctx.fillText("TGL   : 26 DESEMBER 1900 (ISLE OF LEWIS)", 72, 260);
  ctx.fillText("STATUS: DARURAT — TIGA PENJAGA HILANG", 72, 292);

  // Typed telegraph tape box
  ctx.fillStyle = "#F1E8D2";
  ctx.fillRect(62, 326, w - 124, 214);
  ctx.strokeStyle = "#4A3D2E";
  ctx.lineWidth = 2;
  ctx.strokeRect(62, 326, w - 124, 214);

  const lines = [
    "\"A DREADFUL ACCIDENT HAS",
    "HAPPENED AT THE FLANNANS.",
    "THE THREE KEEPERS HAVE",
    "DISAPPEARED FROM THE ISLAND.\"",
  ];
  const visibleChars = Math.floor(clamp01(0.28 + u * 0.9) * 120);
  let consumed = 0;
  ctx.font = "700 29px 'Consolas', 'Courier New', monospace";
  ctx.fillStyle = "#171410";
  ctx.textAlign = "center";
  lines.forEach((ln, idx) => {
    const show = Math.max(0, Math.min(ln.length, visibleChars - consumed));
    consumed += ln.length;
    ctx.fillText(ln.slice(0, show), w / 2, 378 + idx * 42);
  });

  // Indonesian translation line
  ctx.fillStyle = "#2A241C";
  ctx.font = "italic 700 23px 'Georgia', serif";
  ctx.fillText("“Kecelakaan mengerikan terjadi di Flannan.", w / 2, 588);
  ctx.fillText("Ketiga penjaga telah menghilang dari pulau.”", w / 2, 620);

  // Subtle dark circular postmark (shifted down-right so it never touches closing quote text)
  ctx.save();
  ctx.translate(634, 684);
  ctx.rotate(-0.18);
  ctx.strokeStyle = "rgba(138, 36, 36, 0.72)";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(138, 36, 36, 0.82)";
  ctx.font = "800 13px 'Bahnschrift', sans-serif";
  ctx.fillText("ARSIP NLB", 0, -8);
  ctx.fillText("26 DEC 1900", 0, 10);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Evidence Insert 5: West Landing 33-Meter Elevation & Damage Plate
// ---------------------------------------------------------------------------
export function drawWestLandingDiagramCard(ctx: CanvasRenderingContext2D, w: number, h: number, u: number) {
  drawCardBase(ctx, w, h, "#142030", "#0C1520", "#E6BF5C", "INSPEKSI MUIRHEAD · 29 DES 1900", "#E6BF5C");

  // Sea level at bottom
  const seaY = 588;
  const topY = 212;
  ctx.fillStyle = "#1E4262";
  ctx.fillRect(42, seaY, w - 84, 58);
  ctx.strokeStyle = "#84C5E8";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(42, seaY);
  ctx.lineTo(w - 42, seaY);
  ctx.stroke();
  ctx.fillStyle = "#AEE0FA";
  ctx.font = "700 19px 'Consolas', monospace";
  ctx.textAlign = "left";
  ctx.fillText("PERMUKAAN LAUT · 0 m", 58, seaY + 34);

  // Faceted western basalt cliff profile
  ctx.fillStyle = "#2C3948";
  ctx.strokeStyle = "#91A9BE";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(220, seaY);
  ctx.lineTo(270, 440);
  ctx.lineTo(295, 310);
  ctx.lineTo(350, topY);
  ctx.lineTo(695, topY);
  ctx.lineTo(695, seaY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Animated 33m vertical elevation ruler (offset right so text never overlaps cliff edge or ruler)
  const rise = clamp01(0.2 + u * 0.95);
  const curY = seaY - (seaY - topY) * rise;
  const rulerX = 186;
  ctx.strokeStyle = "#F2C94C";
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(rulerX, seaY);
  ctx.lineTo(rulerX, curY);
  ctx.stroke();
  // Ticks
  ctx.beginPath();
  ctx.moveTo(rulerX - 18, seaY);
  ctx.lineTo(rulerX + 18, seaY);
  ctx.moveTo(rulerX - 18, curY);
  ctx.lineTo(rulerX + 18, curY);
  ctx.stroke();
  ctx.fillStyle = "#F2C94C";
  ctx.textAlign = "center";
  ctx.font = "800 38px 'Bahnschrift', 'Segoe UI', sans-serif";
  ctx.fillText(`${Math.round(33 * rise)} m`, 108, (seaY + curY) / 2 - 8);
  ctx.font = "700 16px 'Bahnschrift', sans-serif";
  ctx.fillStyle = "#FFE69C";
  ctx.fillText(`(~${Math.round(110 * rise)} KAKI)`, 108, (seaY + curY) / 2 + 22);

  // Dashed horizontal line at 33m
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = "rgba(242, 201, 76, 0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(rulerX + 18, topY);
  ctx.lineTo(350, topY);
  ctx.stroke();
  ctx.restore();

  // Wrecked items callouts on cliff shelf
  const items = [
    { y: 262, t: "PETI PASOKAN KAYU HANCUR" },
    { y: 334, t: "REL BESI BENGKOK PARAH" },
    { y: 406, t: "PELAMPUNG TERLEPAS DARI TALI" },
    { y: 478, t: "BATU ~1 TON BERGESER" },
  ];
  items.forEach((it, i) => {
    const on = u >= i * 0.14 - 0.1;
    ctx.fillStyle = on ? "rgba(242, 92, 98, 0.2)" : "rgba(40,56,74,0.2)";
    ctx.fillRect(360, it.y - 24, 326, 48);
    ctx.strokeStyle = on ? "#F25C62" : "#566B80";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(360, it.y - 24, 326, 48);
    ctx.fillStyle = on ? "#FFFFFF" : "#8AA0B4";
    ctx.font = "800 18px 'Bahnschrift', 'Segoe UI', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`■  ${it.t}`, 374, it.y + 2);
  });

  // Title footer
  ctx.textAlign = "center";
  ctx.fillStyle = "#F5E9CE";
  ctx.font = "800 29px 'Bahnschrift', 'Segoe UI', sans-serif";
  ctx.fillText("DERMAGA BARAT · EILEAN MÒR", w / 2, h - 66);
  ctx.fillStyle = "#9AC0DC";
  ctx.font = "600 19px 'Segoe UI', sans-serif";
  ctx.fillText("Dermaga timur utuh — kerusakan ekstrem di sisi barat", w / 2, h - 38);
}

// ---------------------------------------------------------------------------
// Evidence Insert 6: Famous Myth Logbook Spread + Debunk Stamp
// ---------------------------------------------------------------------------
export function drawMythLogbookCard(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  stamped: boolean,
  stampT: number,
) {
  drawCardBase(
    ctx,
    w,
    h,
    "#DFD2B7",
    "#C4B391",
    stamped ? "#B83238" : "#3E3224",
    stamped ? "FAKTA ARSIP · TERBONGKAR" : "VERSI POPULER (MITOS)",
    stamped ? "#B83238" : "#54422E",
    "#FFF5E4",
  );

  // Book center spine crease
  const sg = ctx.createLinearGradient(w / 2 - 28, 0, w / 2 + 28, 0);
  sg.addColorStop(0, "rgba(40,28,18,0)");
  sg.addColorStop(0.5, "rgba(40,28,18,0.28)");
  sg.addColorStop(1, "rgba(40,28,18,0)");
  ctx.fillStyle = sg;
  ctx.fillRect(w / 2 - 28, 110, 56, h - 180);

  // Ruled ledger lines
  ctx.strokeStyle = "rgba(92, 74, 52, 0.25)";
  ctx.lineWidth = 1.5;
  for (let y = 175; y < 560; y += 38) {
    ctx.beginPath();
    ctx.moveTo(64, y);
    ctx.lineTo(w - 64, y);
    ctx.stroke();
  }

  ctx.textAlign = "center";
  ctx.fillStyle = "#32261A";
  ctx.font = "italic 700 26px 'Georgia', serif";
  ctx.fillText("Kutipan Legenda Populer:", w / 2, 152);

  ctx.font = "italic 700 34px 'Georgia', serif";
  ctx.fillStyle = "#1E1610";
  ctx.fillText("“Badai berakhir.", w / 2, 260);
  ctx.fillText("Laut tenang.", w / 2, 318);
  ctx.fillText("Tuhan di atas segalanya.”", w / 2, 376);

  ctx.font = "italic 600 22px 'Georgia', serif";
  ctx.fillStyle = "#4D3E2E";
  ctx.fillText("(\"Storm ended. Sea calm. God is over all.\")", w / 2, 434);
  ctx.fillText("Penjaga menangis · Kursi terguling · Makanan sisa", w / 2, 496);

  if (stamped) {
    const sc = 1 + (1 - clamp01(stampT)) * 0.45;
    const alpha = clamp01(stampT * 1.4);
    ctx.save();
    ctx.translate(w / 2, 345);
    ctx.rotate(-0.22);
    ctx.scale(sc, sc);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(244, 232, 220, 0.88)";
    ctx.fillRect(-265, -62, 530, 124);
    ctx.strokeStyle = "#B8262C";
    ctx.lineWidth = 10;
    ctx.strokeRect(-265, -62, 530, 124);
    ctx.lineWidth = 3;
    ctx.strokeRect(-252, -49, 504, 98);
    ctx.fillStyle = "#B8262C";
    ctx.font = "800 44px 'Bahnschrift', 'Impact', sans-serif";
    ctx.fillText("TIDAK ADA DI ARSIP", 0, -4);
    ctx.font = "700 21px 'Bahnschrift', sans-serif";
    ctx.fillText("BUKAN CATATAN RESMI NLB / NRS 1900", 0, 34);
    ctx.restore();
  }

  ctx.fillStyle = "#2A2016";
  ctx.font = "700 21px 'Bahnschrift', 'Segoe UI', sans-serif";
  ctx.fillText(
    stamped
      ? "Diverifikasi terhadap arsip National Records of Scotland"
      : "Sering dikutip selama lebih dari 100 tahun",
    w / 2,
    h - 68,
  );
}

// ---------------------------------------------------------------------------
// Evidence Insert 7: Myth Timeline (1912 Poem & 1929 Magazine)
// ---------------------------------------------------------------------------
export function drawMythTimelineCard(ctx: CanvasRenderingContext2D, w: number, h: number, u: number) {
  drawCardBase(ctx, w, h, "#161E2B", "#0E141E", "#D9B45A", "JEJAK ASAL-USUL MITOS", "#E6BF5C");

  // Vertical timeline spine
  ctx.strokeStyle = "#D9B45A";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(138, 165);
  ctx.lineTo(138, 610);
  ctx.stroke();

  const entries = [
    {
      y: 225,
      year: "1900",
      tag: "FAKTA ARSIP",
      col: "#6AD49B",
      title: "Log 13 Des & Slate 15 Des (09:00)",
      sub: "Catatan cuaca rutin · Dapur rapi · Tidak ada horor",
    },
    {
      y: 385,
      year: "1912",
      tag: "PUISI SASTRA",
      col: "#F2C94C",
      title: "Balada 'Flannan Isle' — W. W. Gibson",
      sub: "Mempopulerkan kursi terguling & makanan sisa",
    },
    {
      y: 545,
      year: "1929",
      tag: "MAJALAH AS",
      col: "#F25C62",
      title: "True Strange Stories (Agustus 1929)",
      sub: "Kemunculan awal 'buku log menangis' & kutipan puitis",
    },
  ];

  entries.forEach((e, i) => {
    const active = u >= i * 0.22 - 0.15;
    ctx.globalAlpha = active ? 1 : 0.35;
    ctx.fillStyle = e.col;
    ctx.beginPath();
    ctx.arc(138, e.y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0E141E";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = "#1E2B3D";
    ctx.fillRect(184, e.y - 54, w - 236, 108);
    ctx.strokeStyle = e.col;
    ctx.lineWidth = 3;
    ctx.strokeRect(184, e.y - 54, w - 236, 108);

    ctx.textAlign = "left";
    ctx.fillStyle = e.col;
    ctx.font = "800 22px 'Bahnschrift', sans-serif";
    ctx.fillText(`${e.year}  ·  ${e.tag}`, 206, e.y - 24);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 24px 'Bahnschrift', 'Segoe UI', sans-serif";
    ctx.fillText(e.title, 206, e.y + 8);
    ctx.fillStyle = "#C0D0E0";
    ctx.font = "500 18px 'Segoe UI', sans-serif";
    ctx.fillText(e.sub, 206, e.y + 36);
  });
  ctx.globalAlpha = 1;

  ctx.textAlign = "center";
  ctx.fillStyle = "#9BB2C7";
  ctx.font = "600 18px 'Segoe UI', sans-serif";
  ctx.fillText("Rujukan penelusuran arsip: NLB, NRS & Mike Dash (Fortean Times)", w / 2, h - 58);
}

// ---------------------------------------------------------------------------
// Evidence Insert 8: Verified Primary Log (13 Dec) + Chalk Slate (15 Dec 09:00)
// ---------------------------------------------------------------------------
export function drawRealArchiveSlateCard(ctx: CanvasRenderingContext2D, w: number, h: number) {
  drawCardBase(ctx, w, h, "#18222F", "#101722", "#6AD49B", "ARSIP ASLI · NRS / NLB 1900", "#6AD49B");

  // Left: Paper logbook 13 Dec
  ctx.fillStyle = "#E6DBC2";
  ctx.fillRect(58, 155, 306, 400);
  ctx.strokeStyle = "#3A2F23";
  ctx.lineWidth = 5;
  ctx.strokeRect(58, 155, 306, 400);
  ctx.textAlign = "center";
  ctx.fillStyle = "#241D15";
  ctx.font = "800 22px 'Georgia', serif";
  ctx.fillText("BUKU LOG RESMI", 211, 204);
  ctx.font = "700 26px 'Bahnschrift', sans-serif";
  ctx.fillStyle = "#8C3328";
  ctx.fillText("13 DES 1900", 211, 248);
  ctx.strokeStyle = "rgba(60,48,34,0.35)";
  ctx.lineWidth = 2;
  for (let y = 286; y <= 490; y += 34) {
    ctx.beginPath();
    ctx.moveTo(82, y);
    ctx.lineTo(340, y);
    ctx.stroke();
  }
  ctx.fillStyle = "#3A3128";
  ctx.font = "600 18px 'Consolas', monospace";
  ctx.fillText("BAROMETER  : NORMAL", 211, 314);
  ctx.fillText("ANGIN      : RUTIN", 211, 348);
  ctx.fillText("LAMPU      : MENYALA", 211, 382);
  ctx.fillText("CATATAN    : STANDAR", 211, 416);
  ctx.fillStyle = "#5B4C3B";
  ctx.font = "italic 600 17px 'Georgia', serif";
  ctx.fillText("Entri terakhir disalin", 211, 514);

  // Right: Wooden-framed chalk slate 15 Dec 09:00
  ctx.fillStyle = "#5A422E";
  ctx.fillRect(404, 155, 306, 400);
  ctx.fillStyle = "#222A32";
  ctx.fillRect(422, 173, 270, 364);
  ctx.strokeStyle = "#120D08";
  ctx.lineWidth = 4;
  ctx.strokeRect(404, 155, 306, 400);
  ctx.fillStyle = "#ECECE4";
  ctx.font = "800 22px 'Bahnschrift', sans-serif";
  ctx.fillText("PAPAN TULIS (SLATE)", 557, 214);
  ctx.fillStyle = "#F2C94C";
  ctx.font = "800 26px 'Bahnschrift', sans-serif";
  ctx.fillText("15 DES · 09:00 PAGI", 557, 256);
  ctx.fillStyle = "rgba(236, 236, 228, 0.9)";
  ctx.font = "600 19px 'Consolas', monospace";
  ctx.fillText("09:00  CUACA RUTIN", 557, 326);
  ctx.fillText("LAMPU  DIBERSIHKAN", 557, 366);
  ctx.fillText("MINYAK DIISI PENUH", 557, 406);
  ctx.fillText("DAPUR  DIRAPIKAN", 557, 446);
  ctx.fillStyle = "#A8C6B5";
  ctx.font = "600 16px 'Segoe UI', sans-serif";
  ctx.fillText("Siap disalin ke buku log", 557, 508);

  ctx.fillStyle = "#0B111A";
  ctx.fillRect(58, h - 140, w - 116, 92);
  ctx.strokeStyle = "#6AD49B";
  ctx.lineWidth = 2;
  ctx.strokeRect(58, h - 140, w - 116, 92);
  ctx.fillStyle = "#E8F5EE";
  ctx.font = "800 26px 'Bahnschrift', sans-serif";
  ctx.fillText("HILANG ANTARA SIANG–SORE 15 DES 1900", w / 2, h - 102);
  ctx.fillStyle = "#A5C0D6";
  ctx.font = "600 18px 'Segoe UI', sans-serif";
  ctx.fillText("Tanpa pesan panik, tangisan, atau kalimat puitis di arsip asli", w / 2, h - 69);
}

// ---------------------------------------------------------------------------
// Evidence Insert 9: Official Muirhead Report (8 Januari 1901)
// ---------------------------------------------------------------------------
export function drawMuirheadReportCard(ctx: CanvasRenderingContext2D, w: number, h: number) {
  drawCardBase(ctx, w, h, "#E6DAC0", "#D1C19F", "#242018", "LAPORAN RESMI · 8 JANUARI 1901", "#242018", "#F4E9CC");

  ctx.textAlign = "center";
  ctx.fillStyle = "#1E1912";
  ctx.font = "700 27px 'Georgia', serif";
  ctx.fillText("NORTHERN LIGHTHOUSE BOARD", w / 2, 138);
  ctx.font = "600 19px 'Georgia', serif";
  ctx.fillText("Laporan Investigasi — Robert Muirhead, Superintendent", w / 2, 174);

  ctx.strokeStyle = "#3A3022";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(68, 200);
  ctx.lineTo(w - 68, 200);
  ctx.stroke();

  const bullets = [
    { n: "1", t: "Ducat & Marshall diduga turun ke", t2: "dermaga barat mengamankan peralatan." },
    { n: "2", t: "Gelombang raksasa mendadak (rogue wave)", t2: "menyapu tebing hingga setinggi ~33 meter." },
    { n: "3", t: "McArthur diduga berlari menolong", t2: "tanpa jas hujan — dan ikut terseret." },
  ];
  ctx.textAlign = "left";
  bullets.forEach((b, i) => {
    const y = 266 + i * 116;
    ctx.fillStyle = "#2A241B";
    ctx.beginPath();
    ctx.arc(106, y + 6, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#F2C94C";
    ctx.font = "800 24px 'Bahnschrift', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(b.n, 106, y + 8);
    ctx.textAlign = "left";
    ctx.fillStyle = "#1A150F";
    ctx.font = "700 25px 'Georgia', serif";
    ctx.fillText(b.t, 152, y - 4);
    ctx.fillText(b.t2, 152, y + 28);
  });

  ctx.strokeStyle = "#4A3E2D";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(68, 594);
  ctx.lineTo(w - 68, 594);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#7D2626";
  ctx.font = "800 24px 'Bahnschrift', sans-serif";
  ctx.fillText("STATUS AKHIR: TANPA SAKSI MATA · 0 JENAZAH DITEMUKAN", w / 2, 642);
  ctx.fillStyle = "#3F3528";
  ctx.font = "italic 600 20px 'Georgia', serif";
  ctx.fillText("Robert Muirhead — Edinburgh, Januari 1901", w / 2, 682);
}

/** Subtle crisp upper-frame editorial date/label stamp (transparent NOINK plane). */
export function drawLocationStampTex(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  topTag: string,
  mainLabel: string,
  accent = "#F2C94C",
) {
  ctx.clearRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.strokeStyle = "#080C12";
  ctx.lineJoin = "round";

  // Top small tag
  ctx.font = "800 24px 'Bahnschrift', 'Segoe UI', sans-serif";
  ctx.lineWidth = 7;
  ctx.strokeText(topTag, w / 2, h * 0.32);
  ctx.fillStyle = accent;
  ctx.fillText(topTag, w / 2, h * 0.32);

  // Main location/year stamp
  ctx.font = "800 38px 'Bahnschrift', 'Segoe UI', sans-serif";
  ctx.lineWidth = 9;
  ctx.strokeText(mainLabel, w / 2, h * 0.7);
  ctx.fillStyle = "#F5F2EA";
  ctx.fillText(mainLabel, w / 2, h * 0.7);

  // Thin editorial divider line
  ctx.fillStyle = accent;
  ctx.fillRect(w * 0.28, h * 0.49, w * 0.44, 3);
}

// ---------------------------------------------------------------------------
// Targeted Visual Repair Textures (ONLY batch_20261207_flannan_1900)
// ---------------------------------------------------------------------------

/** Detailed Roman-numeral antique wall clock face (replaces blank white circle on kitchen walls). */
export function makeWallClockFaceTex(): THREE.CanvasTexture {
  return makeStaticCanvasTex(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    const r = 114;

    // Dark oak rim & brass bezel
    ctx.beginPath();
    ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
    ctx.fillStyle = "#332419";
    ctx.fill();
    ctx.strokeStyle = "#100C09";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = "#B8903E";
    ctx.fill();
    ctx.stroke();

    // Aged ivory dial
    ctx.beginPath();
    ctx.arc(cx, cy, r - 11, 0, Math.PI * 2);
    ctx.fillStyle = "#E7DEC8";
    ctx.fill();
    ctx.strokeStyle = "#2A241D";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Minute track ring
    ctx.beginPath();
    ctx.arc(cx, cy, r - 20, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(42, 36, 29, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const romans = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
    ctx.fillStyle = "#181920";
    ctx.font = "700 17px 'Georgia', serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      ctx.fillText(romans[i], cx + Math.cos(a) * (r - 36), cy + Math.sin(a) * (r - 36));
      ctx.strokeStyle = "#1F1D18";
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 20), cy + Math.sin(a) * (r - 20));
      ctx.lineTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12));
      ctx.stroke();
    }

    ctx.fillStyle = "#5A5247";
    ctx.font = "700 11px 'Georgia', serif";
    ctx.fillText("N.L.B.", cx, cy + 38);

    // Frozen hands (matching drawStoppedClockCard)
    const drawHand = (angle: number, len: number, lw: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.strokeStyle = "#15171F";
      ctx.lineWidth = lw;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.lineTo(0, -len);
      ctx.stroke();
      ctx.restore();
    };
    drawHand(Math.PI * 0.44, 54, 7.5);
    drawHand(Math.PI * 1.12, 76, 5);
    ctx.beginPath();
    ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = "#8C6D2B";
    ctx.fill();
    ctx.strokeStyle = "#15171F";
    ctx.lineWidth = 2;
    ctx.stroke();
  });
}

/** Wrought-iron lighthouse compound outer gate (transparent bars so dark tower shows behind). */
export function makeWroughtIronGateTex(): THREE.CanvasTexture {
  return makeStaticCanvasTex(512, 640, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const ink = "#0B0E14";
    const iron = "#283240";
    const rim = "#6B8099";

    const drawLeaf = (x0: number, x1: number, isLeft: boolean) => {
      const lw = x1 - x0;
      const topY = 128;
      const botY = h - 18;

      // Vertical pickets with spear finials
      const cols = 6;
      for (let i = 0; i <= cols; i++) {
        const px = x0 + 16 + (i * (lw - 32)) / cols;
        // Slight arch curve upward toward center seam
        const t = isLeft ? i / cols : 1 - i / cols;
        const spearTop = topY - Math.sin(t * Math.PI * 0.5) * 62;

        ctx.fillStyle = iron;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3;
        ctx.fillRect(px - 6, spearTop + 18, 12, botY - (spearTop + 18));
        ctx.strokeRect(px - 6, spearTop + 18, 12, botY - (spearTop + 18));
        // Rim highlight edge
        ctx.fillStyle = rim;
        ctx.fillRect(px - 4, spearTop + 20, 3, botY - (spearTop + 22));

        // Spearhead finial
        ctx.fillStyle = "#3A4757";
        ctx.beginPath();
        ctx.moveTo(px, spearTop - 16);
        ctx.lineTo(px + 10, spearTop + 14);
        ctx.lineTo(px, spearTop + 22);
        ctx.lineTo(px - 10, spearTop + 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Outer gate frame bars (top rail arched, mid rail, lock rail, bottom solid kick plate)
      ctx.fillStyle = "#1E2632";
      ctx.fillRect(x0 + 6, botY - 82, lw - 12, 74);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4;
      ctx.strokeRect(x0 + 6, botY - 82, lw - 12, 74);

      for (const ry of [210, 360, botY - 88]) {
        ctx.fillStyle = iron;
        ctx.fillRect(x0 + 4, ry, lw - 8, 18);
        ctx.strokeRect(x0 + 4, ry, lw - 8, 18);
        ctx.fillStyle = rim;
        ctx.fillRect(x0 + 6, ry + 2, lw - 12, 3);
      }

      // Diagonal brace bar
      ctx.strokeStyle = iron;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(isLeft ? x0 + 14 : x1 - 14, botY - 82);
      ctx.lineTo(isLeft ? x1 - 14 : x0 + 14, 224);
      ctx.stroke();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Side stile frames
      ctx.fillStyle = "#222B38";
      ctx.fillRect(x0 + 2, topY - 4, 16, botY - topY + 6);
      ctx.strokeRect(x0 + 2, topY - 4, 16, botY - topY + 6);
      ctx.fillRect(x1 - 18, topY - 62, 16, botY - topY + 64);
      ctx.strokeRect(x1 - 18, topY - 62, 16, botY - topY + 64);
    };

    drawLeaf(8, w / 2 - 4, true);
    drawLeaf(w / 2 + 4, w - 8, false);

    // Closed central iron drop-latch & brass handle ring (visually closed, NOT open)
    ctx.fillStyle = "#181E27";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.5;
    ctx.fillRect(w / 2 - 46, 352, 92, 34);
    ctx.strokeRect(w / 2 - 46, 352, 92, 34);
    ctx.fillStyle = "#C9A14A";
    ctx.fillRect(w / 2 - 34, 364, 68, 10);
    ctx.strokeRect(w / 2 - 34, 364, 68, 10);
    ctx.beginPath();
    ctx.arc(w / 2, 396, 16, 0, Math.PI * 2);
    ctx.strokeStyle = "#C9A14A";
    ctx.lineWidth = 5;
    ctx.stroke();
  });
}

/** Recognizable 1900 iron tramp steamer (SS Archtor) — full hull, bow/stern, bridge, masts, funnel & smoke. */
export function drawSteamshipArchtorTex(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sec: number,
) {
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  const ink = "#0A0E15";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  // 1. Billowing coal smoke drifting leftward from funnel (animated)
  const funnelTopX = 468;
  const funnelTopY = 124;
  for (let i = 0; i < 8; i++) {
    const t = ((sec * 0.45 + i * 0.14) % 1);
    const sx = funnelTopX - 18 - t * 330;
    const sy = funnelTopY - 8 - Math.sin(t * 2.2) * 32 - t * 36;
    const rx = 22 + t * 52;
    const ry = 14 + t * 28;
    const alpha = (1 - t) * 0.52;
    ctx.fillStyle = i % 2 === 0 ? `rgba(52, 64, 78, ${alpha})` : `rgba(116, 134, 152, ${alpha * 0.72})`;
    ctx.beginPath();
    ctx.ellipse(sx, sy, rx, ry, -0.14, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Foremast (right, bow) & Mainmast (left, stern) + rigging stays & derrick booms
  const drawMast = (mx: number, baseY: number, topY: number, yardY: number, boomDir: 1 | -1) => {
    ctx.strokeStyle = "#8C9EAE";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(mx, topY + 12);
    ctx.lineTo(mx - 125, baseY + 6);
    ctx.moveTo(mx, topY + 12);
    ctx.lineTo(mx + 125, baseY + 6);
    ctx.moveTo(mx, yardY);
    ctx.lineTo(mx + boomDir * 72, baseY - 2);
    ctx.stroke();

    // Mast spar
    ctx.strokeStyle = ink;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(mx, baseY + 8);
    ctx.lineTo(mx, topY);
    ctx.stroke();
    ctx.strokeStyle = "#B8A582";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(mx, baseY + 6);
    ctx.lineTo(mx, topY + 2);
    ctx.stroke();

    // Cross-tree yardarm
    ctx.strokeStyle = "#9C8B6E";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(mx - 28, yardY);
    ctx.lineTo(mx + 28, yardY);
    ctx.stroke();

    // Angled cargo derrick boom
    ctx.strokeStyle = "#8C7B62";
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(mx, baseY - 12);
    ctx.lineTo(mx + boomDir * 78, baseY - 68);
    ctx.stroke();

    // Masthead running lamp glow
    const lg = ctx.createRadialGradient(mx, topY + 6, 1, mx, topY + 6, 22);
    lg.addColorStop(0, "rgba(255, 232, 165, 0.95)");
    lg.addColorStop(0.45, "rgba(255, 200, 102, 0.38)");
    lg.addColorStop(1, "rgba(255, 200, 102, 0)");
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(mx, topY + 6, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFF4CE";
    ctx.beginPath();
    ctx.arc(mx, topY + 6, 4.5, 0, Math.PI * 2);
    ctx.fill();
  };

  drawMast(286, 294, 96, 165, 1);
  drawMast(738, 286, 78, 152, -1);

  // Aerial wire connecting masts
  ctx.strokeStyle = "rgba(176, 198, 218, 0.55)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(286, 108);
  ctx.quadraticCurveTo(512, 138, 738, 92);
  ctx.stroke();

  // 3. Tall raked black-topped ochre funnel + steam whistle pipe
  ctx.save();
  ctx.translate(480, 240);
  ctx.rotate(-0.11);
  // Funnel body
  ctx.fillStyle = "#C78B35";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.rect(-26, -124, 52, 128);
  ctx.fill();
  ctx.stroke();
  // Shaded side
  ctx.fillStyle = "#8C5D1C";
  ctx.fillRect(-24, -122, 17, 124);
  // Specular rim highlight (right/moon side)
  ctx.fillStyle = "#E8B763";
  ctx.fillRect(14, -122, 9, 124);
  // Black funnel band & red company stripe
  ctx.fillStyle = "#181E27";
  ctx.fillRect(-26, -124, 52, 32);
  ctx.strokeRect(-26, -124, 52, 32);
  ctx.fillStyle = "#9C3434";
  ctx.fillRect(-25, -92, 50, 12);
  // Brass steam pipe front of funnel
  ctx.fillStyle = "#D4AF54";
  ctx.fillRect(26, -110, 6, 98);
  ctx.restore();

  // Ventilator cowls beside funnel
  for (const vx of [414, 536]) {
    ctx.fillStyle = "#CFD6DC";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.fillRect(vx - 6, 206, 12, 34);
    ctx.strokeRect(vx - 6, 206, 12, 34);
    ctx.beginPath();
    ctx.arc(vx + 2, 204, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#8C2E2E";
    ctx.beginPath();
    ctx.ellipse(vx + 7, 204, 4.5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Two-tier cream superstructure, chartroom & wheelhouse bridge
  // Lower deckhouse
  ctx.fillStyle = "#C9C3B4";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4.5;
  ctx.fillRect(362, 248, 286, 56);
  ctx.strokeRect(362, 248, 286, 56);
  ctx.fillStyle = "#9A9486";
  ctx.fillRect(364, 248, 92, 54);

  // Upper bridge & wheelhouse (forward/right)
  ctx.fillStyle = "#DDD6C5";
  ctx.fillRect(422, 204, 204, 46);
  ctx.strokeRect(422, 204, 204, 46);
  ctx.fillStyle = "#EAE3D2";
  ctx.fillRect(540, 174, 78, 32);
  ctx.strokeRect(540, 174, 78, 32);
  // Dark wood bridge roof overhang
  ctx.fillStyle = "#2E251E";
  ctx.fillRect(532, 168, 94, 10);
  ctx.strokeRect(532, 168, 94, 10);

  // Warm lit amber wheelhouse windows & starboard lamp
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = "#FFDA7B";
    ctx.fillRect(548 + i * 16, 182, 11, 14);
    ctx.strokeStyle = "#302418";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(548 + i * 16, 182, 11, 14);
  }
  const bglow = ctx.createRadialGradient(582, 189, 8, 582, 189, 54);
  bglow.addColorStop(0, "rgba(255, 214, 115, 0.45)");
  bglow.addColorStop(1, "rgba(255, 214, 115, 0)");
  ctx.fillStyle = bglow;
  ctx.beginPath();
  ctx.arc(582, 189, 54, 0, Math.PI * 2);
  ctx.fill();

  // Lifeboats slung on curved davits (left/mid bridge deck)
  for (const bx of [396, 488]) {
    ctx.fillStyle = "#ECE8DC";
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx - 30, 226);
    ctx.lineTo(bx + 30, 226);
    ctx.quadraticCurveTo(bx + 22, 242, bx, 242);
    ctx.quadraticCurveTo(bx - 22, 242, bx - 30, 226);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#8C4C2F";
    ctx.fillRect(bx - 28, 224, 56, 4);
  }

  // Lit portholes across lower deckhouse
  for (let x = 382; x <= 628; x += 28) {
    ctx.fillStyle = x % 56 === 0 ? "#FFD775" : "#405266";
    ctx.beginPath();
    ctx.arc(x, 274, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // White deck stanchion railings (fore well-deck, stern deck & bridge deck)
  ctx.strokeStyle = "#DDE4EA";
  ctx.lineWidth = 2.4;
  const drawRail = (rx0: number, rx1: number, ry: number) => {
    ctx.beginPath();
    ctx.moveTo(rx0, ry);
    ctx.lineTo(rx1, ry);
    ctx.moveTo(rx0, ry + 8);
    ctx.lineTo(rx1, ry + 8);
    for (let x = rx0; x <= rx1; x += 18) {
      ctx.moveTo(x, ry);
      ctx.lineTo(x, ry + 16);
    }
    ctx.stroke();
  };
  drawRail(164, 360, 286);
  drawRail(648, 822, 282);
  drawRail(422, 626, 190);

  // 5. Full Iron Steamer Hull (classic 1900 sheer line: raised poop stern, mid bridge, flared bow!)
  ctx.beginPath();
  ctx.moveTo(106, 276); // stern top
  ctx.lineTo(222, 286); // poop deck break
  ctx.lineTo(228, 300); // aft well-deck
  ctx.lineTo(356, 302);
  ctx.lineTo(364, 294);
  ctx.lineTo(646, 292);
  ctx.lineTo(656, 299); // fore well-deck
  ctx.lineTo(798, 294);
  ctx.lineTo(806, 268); // forecastle break
  ctx.lineTo(942, 246); // sharp flared steamer bow tip!
  ctx.quadraticCurveTo(914, 326, 876, 386); // raked cutwater bow down to waterline
  ctx.lineTo(132, 386); // waterline keel
  ctx.quadraticCurveTo(108, 344, 106, 276); // counter stern
  ctx.closePath();

  const hullGrad = ctx.createLinearGradient(0, 250, 0, 390);
  hullGrad.addColorStop(0, "#384A5E"); // lifted steel-slate so hull NEVER blends into night sky/sea!
  hullGrad.addColorStop(0.55, "#263444");
  hullGrad.addColorStop(1, "#192330");
  ctx.fillStyle = hullGrad;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.stroke();

  // Bright top rim highlight along steel gunwale so silhouette pops cleanly
  ctx.strokeStyle = "#8EB2CE";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(108, 278);
  ctx.lineTo(222, 288);
  ctx.moveTo(808, 270);
  ctx.lineTo(940, 248);
  ctx.stroke();

  // Horizontal steel plating strake lines + rivets feel
  ctx.strokeStyle = "rgba(155, 185, 210, 0.24)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(118, 324);
  ctx.lineTo(906, 314);
  ctx.moveTo(126, 350);
  ctx.lineTo(892, 344);
  ctx.stroke();

  // Red-oxide anti-fouling boot-top waterline band (unmistakable ship visual signature!)
  ctx.fillStyle = "#8C3332";
  ctx.beginPath();
  ctx.moveTo(124, 360);
  ctx.lineTo(890, 356);
  ctx.lineTo(876, 386);
  ctx.lineTo(132, 386);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Hull portholes & anchor hawsepipe
  for (let x = 252; x <= 776; x += 48) {
    ctx.fillStyle = x === 492 || x === 540 || x === 684 ? "#FFDC82" : "#6D8399";
    ctx.beginPath();
    ctx.arc(x, 322, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  // White hull name "SS ARCHTOR" on bow + steel anchor
  ctx.fillStyle = "#F0E8D4";
  ctx.font = "800 18px 'Bahnschrift', 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("SS ARCHTOR", 844, 294);
  ctx.fillStyle = "#8FA6B8";
  ctx.beginPath();
  ctx.arc(898, 286, 6, 0, Math.PI * 2);
  ctx.fill();
  // Starboard green navigation lamp glow
  ctx.fillStyle = "#5CE08C";
  ctx.beginPath();
  ctx.arc(624, 200, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // 6. Foaming white waterline wake & churning bow wave spray (animated)
  const waveShift = Math.sin(sec * 3.2) * 8;
  ctx.fillStyle = "rgba(218, 238, 248, 0.88)";
  ctx.beginPath();
  ctx.moveTo(72, 392);
  for (let x = 72; x <= 952; x += 44) {
    const hgt = 7 + Math.sin(x * 0.045 + sec * 4.5) * 5 + (x > 820 ? 14 : 0);
    ctx.quadraticCurveTo(x + 22, 386 - hgt, x + 44, 390 + Math.cos(x * 0.03 + sec * 3.8) * 3);
  }
  ctx.lineTo(958, 412);
  ctx.lineTo(64, 412);
  ctx.closePath();
  ctx.fill();

  // Secondary lower turquoise-foam splash wave
  ctx.fillStyle = "rgba(130, 182, 210, 0.55)";
  ctx.beginPath();
  ctx.ellipse(902 + waveShift * 0.4, 384, 52, 18, -0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(232, 245, 252, 0.78)";
  ctx.beginPath();
  ctx.ellipse(914, 376, 30, 12, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Stern wake trail bubbles
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = `rgba(210, 234, 246, ${0.52 - i * 0.07})`;
    ctx.beginPath();
    ctx.ellipse(84 - i * 12, 396 + Math.sin(sec * 3 + i) * 3, 22 - i * 2, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/** First-order 1900 catadioptric Fresnel lighthouse lens (clean, polished, unlit oil burner inside). */
export function drawFresnelLensTex(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sec: number,
) {
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2;
  const ink = "#0D121A";
  ctx.lineJoin = "round";

  // Fluted cast-iron & brass rotation pedestal base
  const pedTop = 610;
  const pedGrad = ctx.createLinearGradient(cx - 170, 0, cx + 170, 0);
  pedGrad.addColorStop(0, "#2A3442");
  pedGrad.addColorStop(0.35, "#4E5F72");
  pedGrad.addColorStop(0.7, "#384654");
  pedGrad.addColorStop(1, "#1D242E");
  ctx.fillStyle = pedGrad;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx - 145, pedTop);
  ctx.lineTo(cx + 145, pedTop);
  ctx.lineTo(cx + 185, h - 22);
  ctx.lineTo(cx - 185, h - 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Brass mercury-bath collar & clockwork gear ring
  ctx.fillStyle = "#C99F45";
  ctx.fillRect(cx - 176, pedTop - 42, 352, 44);
  ctx.strokeRect(cx - 176, pedTop - 42, 352, 44);
  ctx.fillStyle = "#F0CE78";
  ctx.fillRect(cx - 170, pedTop - 36, 340, 10);
  for (let gx = cx - 156; gx <= cx + 156; gx += 26) {
    ctx.fillStyle = "#6E521C";
    ctx.fillRect(gx - 5, pedTop - 16, 10, 12);
  }
  // Vertical pedestal inspection door
  ctx.fillStyle = "#222C38";
  ctx.fillRect(cx - 58, pedTop + 34, 116, 175);
  ctx.strokeRect(cx - 58, pedTop + 34, 116, 175);
  ctx.fillStyle = "#D4AD54";
  ctx.beginPath();
  ctx.arc(cx + 34, pedTop + 122, 8, 0, Math.PI * 2);
  ctx.fill();

  // Main beehive glass Fresnel optic silhouette (catadioptric dome + dioptric belt + lower catadioptric)
  const lensTop = 104;
  const lensBot = pedTop - 42;
  const lensMidY = (lensTop + lensBot) * 0.52;
  const halfW = 198;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - 118, lensTop);
  ctx.quadraticCurveTo(cx, lensTop - 32, cx + 118, lensTop);
  ctx.quadraticCurveTo(cx + halfW + 18, lensTop + 120, cx + halfW, lensMidY);
  ctx.lineTo(cx + halfW - 14, lensBot);
  ctx.lineTo(cx - halfW + 14, lensBot);
  ctx.lineTo(cx - halfW, lensMidY);
  ctx.quadraticCurveTo(cx - halfW - 18, lensTop + 120, cx - 118, lensTop);
  ctx.closePath();

  const glassG = ctx.createLinearGradient(cx - halfW, lensTop, cx + halfW, lensBot);
  glassG.addColorStop(0, "#7FA7C4");
  glassG.addColorStop(0.28, "#D4EAF7");
  glassG.addColorStop(0.5, "#9BC4DE");
  glassG.addColorStop(0.75, "#E8F5FC");
  glassG.addColorStop(1, "#5C829E");
  ctx.fillStyle = glassG;
  ctx.fill();
  ctx.clip();

  // Horizontal stepped upper & lower catadioptric glass prism rings
  for (let py = lensTop + 16; py < lensBot; py += 21) {
    const inBelt = Math.abs(py - lensMidY) < 92;
    ctx.fillStyle = inBelt ? "rgba(255, 255, 255, 0.14)" : "rgba(236, 248, 255, 0.48)";
    ctx.fillRect(cx - halfW - 20, py, (halfW + 20) * 2, 7);
    ctx.fillStyle = "rgba(28, 56, 80, 0.36)";
    ctx.fillRect(cx - halfW - 20, py + 11, (halfW + 20) * 2, 5);
  }

  // Central visible UNLIT brass multi-wick oil burner & glass chimney inside (proves ready & clean!)
  ctx.fillStyle = "#B88C34";
  ctx.fillRect(cx - 34, lensMidY + 38, 68, 128);
  ctx.strokeStyle = "#2A1F0E";
  ctx.lineWidth = 3;
  ctx.strokeRect(cx - 34, lensMidY + 38, 68, 128);
  ctx.fillStyle = "#E8C36B";
  ctx.fillRect(cx - 24, lensMidY + 18, 48, 22);
  ctx.strokeRect(cx - 24, lensMidY + 18, 48, 22);
  // Trimmed dry dark wick tips (unlit!)
  ctx.fillStyle = "#2A241E";
  ctx.fillRect(cx - 14, lensMidY + 6, 28, 13);
  // Clear glass lamp chimney
  ctx.fillStyle = "rgba(240, 250, 255, 0.35)";
  ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
  ctx.lineWidth = 2.5;
  ctx.fillRect(cx - 22, lensMidY - 82, 44, 98);
  ctx.strokeRect(cx - 22, lensMidY - 82, 44, 98);

  // Rotating concentric bullseye flash panels (animated subtle slide across front belt)
  const slide = Math.sin(sec * 0.55) * 26;
  const drawBullseye = (bx: number, by: number, rx: number, ry: number) => {
    for (let r = 4; r >= 1; r--) {
      const k = r / 4;
      ctx.beginPath();
      ctx.ellipse(bx, by, rx * k, ry * k, 0, 0, Math.PI * 2);
      ctx.fillStyle = r % 2 === 0 ? "rgba(222, 243, 255, 0.42)" : "rgba(116, 166, 198, 0.35)";
      ctx.fill();
      ctx.strokeStyle = r === 4 ? "#B98E35" : "rgba(28, 58, 82, 0.62)";
      ctx.lineWidth = r === 4 ? 5 : 2.5;
      ctx.stroke();
    }
    // Clean specular star glint in glass core
    ctx.fillStyle = "rgba(255, 250, 232, 0.85)";
    ctx.beginPath();
    ctx.ellipse(bx - rx * 0.14, by - ry * 0.18, rx * 0.12, ry * 0.1, -0.35, 0, Math.PI * 2);
    ctx.fill();
  };
  drawBullseye(cx + slide, lensMidY, 74, 82);
  drawBullseye(cx - 178 + slide, lensMidY, 46, 78);
  drawBullseye(cx + 178 + slide, lensMidY, 46, 78);

  // Sweeping daylight reflection streak across polished glass
  const gx = cx - 220 + ((Math.sin(sec * 0.85) * 0.5 + 0.5) * 440);
  const sheen = ctx.createLinearGradient(gx - 55, lensTop, gx + 55, lensBot);
  sheen.addColorStop(0, "rgba(255, 248, 224, 0)");
  sheen.addColorStop(0.5, "rgba(255, 248, 224, 0.38)");
  sheen.addColorStop(1, "rgba(255, 248, 224, 0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(cx - halfW - 20, lensTop, (halfW + 20) * 2, lensBot - lensTop);

  // Vertical/helical brass lens muntin ribs separating panels
  ctx.strokeStyle = "#C79C42";
  ctx.lineWidth = 10;
  for (const ox of [-102, 102]) {
    ctx.beginPath();
    ctx.moveTo(cx + ox * 0.62, lensTop);
    ctx.quadraticCurveTo(cx + ox * 1.12 + slide * 0.5, lensMidY, cx + ox * 0.96, lensBot);
    ctx.stroke();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = "#C79C42";
    ctx.lineWidth = 10;
  }
  ctx.restore();

  // Crisp outer ink outline + brass horizontal structural hoops
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx - 118, lensTop);
  ctx.quadraticCurveTo(cx, lensTop - 32, cx + 118, lensTop);
  ctx.quadraticCurveTo(cx + halfW + 18, lensTop + 120, cx + halfW, lensMidY);
  ctx.lineTo(cx + halfW - 14, lensBot);
  ctx.lineTo(cx - halfW + 14, lensBot);
  ctx.lineTo(cx - halfW, lensMidY);
  ctx.quadraticCurveTo(cx - halfW - 18, lensTop + 120, cx - 118, lensTop);
  ctx.closePath();
  ctx.stroke();

  for (const [hy, hw] of [
    [lensMidY - 94, 198],
    [lensMidY + 94, 196],
    [lensTop + 72, 162],
  ] as const) {
    ctx.fillStyle = "#C99F45";
    ctx.fillRect(cx - hw, hy - 8, hw * 2, 16);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.5;
    ctx.strokeRect(cx - hw, hy - 8, hw * 2, 16);
    ctx.fillStyle = "#F5D98A";
    ctx.fillRect(cx - hw + 6, hy - 5, hw * 2 - 12, 4);
  }

  // Copper flue hood crown at very top of optic
  ctx.fillStyle = "#9C742B";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx - 126, lensTop + 4);
  ctx.lineTo(cx + 126, lensTop + 4);
  ctx.lineTo(cx + 62, 54);
  ctx.lineTo(cx - 62, 54);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#3A4450";
  ctx.fillRect(cx - 32, 16, 64, 40);
  ctx.strokeRect(cx - 32, 16, 64, 40);

  // Subtle status badge gleaming off clean brass base
  ctx.fillStyle = "rgba(255, 240, 196, 0.9)";
  ctx.font = "800 18px 'Bahnschrift', 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("BERSIH · SIAP DINYALAKAN", cx, pedTop + 16);
}

/** Evidence Insert: Cold Dead Stone Hearth (Part 2 S02 first half — matches "Perapian mati berhari-hari"). */
export function drawColdHearthCard(ctx: CanvasRenderingContext2D, w: number, h: number, sec: number) {
  drawCardBase(ctx, w, h, "#182230", "#0F1620", "#8CBAD8", "TEMUAN DALAM MENARA · 26 DES 1900", "#8CBAD8");

  const cx = w / 2;
  // Granite fireplace surround
  ctx.fillStyle = "#344252";
  ctx.strokeStyle = "#0E131B";
  ctx.lineWidth = 6;
  ctx.fillRect(108, 146, w - 216, 444);
  ctx.strokeRect(108, 146, w - 216, 444);

  // Stone masonry lines around hearth
  ctx.strokeStyle = "rgba(12, 18, 26, 0.55)";
  ctx.lineWidth = 3;
  for (let y = 212; y < 580; y += 64) {
    ctx.beginPath();
    ctx.moveTo(110, y);
    ctx.lineTo(w - 110, y);
    ctx.stroke();
  }
  // Heavy stone mantel shelf
  ctx.fillStyle = "#4C5E72";
  ctx.fillRect(82, 128, w - 164, 42);
  ctx.strokeStyle = "#0E131B";
  ctx.lineWidth = 5;
  ctx.strokeRect(82, 128, w - 164, 42);
  ctx.fillStyle = "rgba(200, 224, 242, 0.24)";
  ctx.fillRect(86, 132, w - 172, 7);

  // Unlit brass candlestick & tin matchbox resting on cold mantel
  ctx.fillStyle = "#C29B44";
  ctx.fillRect(156, 102, 24, 26);
  ctx.fillStyle = "#E8DFC8";
  ctx.fillRect(162, 76, 12, 26);
  ctx.fillStyle = "#4A3A2C";
  ctx.fillRect(548, 112, 58, 16);

  // Dark recessed firebox opening (zero flame, zero orange glow — cold blue slate draft!)
  const fbg = ctx.createRadialGradient(cx, 404, 18, cx, 404, 220);
  fbg.addColorStop(0, "#1E2C3D");
  fbg.addColorStop(1, "#0B1018");
  ctx.fillStyle = fbg;
  ctx.beginPath();
  ctx.moveTo(192, 560);
  ctx.lineTo(192, 286);
  ctx.quadraticCurveTo(cx, 228, w - 192, 286);
  ctx.lineTo(w - 192, 560);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#080B10";
  ctx.lineWidth = 6;
  ctx.stroke();

  // Cast-iron fire grate bars
  ctx.fillStyle = "#242D38";
  ctx.fillRect(236, 468, w - 472, 26);
  for (let gx = 252; gx <= w - 252; gx += 34) {
    ctx.fillRect(gx - 6, 426, 12, 68);
  }

  // Pale cold grey ash heap & dead blackened coal/logs
  ctx.fillStyle = "#6F7B87";
  ctx.beginPath();
  ctx.moveTo(212, 558);
  ctx.quadraticCurveTo(cx - 80, 488, cx, 496);
  ctx.quadraticCurveTo(cx + 92, 486, w - 212, 558);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#8C98A4";
  ctx.beginPath();
  ctx.ellipse(cx - 10, 524, 118, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Charred unlit coal lumps & crossed dead log stubs
  for (let i = 0; i < 9; i++) {
    const lx = 264 + i * 28 + (hash2(i, 3.1) - 0.5) * 14;
    const ly = 482 + hash2(i, 6.2) * 32;
    ctx.fillStyle = i % 3 === 0 ? "#2D343E" : "#181D24";
    ctx.beginPath();
    ctx.ellipse(lx, ly, 18, 12, hash2(i, 1.8), 0, Math.PI * 2);
    ctx.fill();
  }

  // Faint drifting cold blue draft ribbons (no warm smoke — visibly icy!)
  for (let k = 0; k < 3; k++) {
    const phase = sec * 1.1 + k * 2.0;
    const xBase = cx - 72 + k * 72;
    ctx.strokeStyle = "rgba(154, 206, 238, 0.28)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(xBase, 470);
    ctx.bezierCurveTo(
      xBase + Math.sin(phase) * 26,
      405,
      xBase - Math.cos(phase) * 24,
      345,
      xBase + Math.sin(phase + 1) * 18,
      284,
    );
    ctx.stroke();
  }

  // Hanging iron kettle swung cold to the side
  ctx.strokeStyle = "#181F28";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx + 92, 260);
  ctx.lineTo(cx + 92, 354);
  ctx.stroke();
  ctx.fillStyle = "#2A333E";
  ctx.beginPath();
  ctx.arc(cx + 92, 384, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(160, 202, 230, 0.35)";
  ctx.beginPath();
  ctx.arc(cx + 80, 372, 10, 0, Math.PI * 2);
  ctx.fill();

  // Hearth stone apron
  ctx.fillStyle = "#566678";
  ctx.fillRect(88, 558, w - 176, 36);
  ctx.strokeStyle = "#0E131B";
  ctx.lineWidth = 4;
  ctx.strokeRect(88, 558, w - 176, 36);

  // Bottom bar
  ctx.fillStyle = "#0C121B";
  ctx.fillRect(52, h - 146, w - 104, 104);
  ctx.strokeStyle = "#8CBAD8";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(52, h - 146, w - 104, 104);
  ctx.textAlign = "center";
  ctx.fillStyle = "#EBF4FA";
  ctx.font = "800 32px 'Bahnschrift', 'Segoe UI', sans-serif";
  ctx.fillText("PERAPIAN MATI & DINGIN", w / 2, h - 106);
  ctx.fillStyle = "#9EC0DA";
  ctx.font = "600 22px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("Hanya abu dingin tersisa · Padam berhari-hari", w / 2, h - 68);
}

/** Distinct leather-bound 1900 myth logbook cover card for Part 3 S01 (eliminates repeat of S03 quote card!). */
export function drawMythLogbookCoverCard(ctx: CanvasRenderingContext2D, w: number, h: number, sec: number) {
  drawCardBase(ctx, w, h, "#1E1614", "#120D0C", "#D9B45A", "PART 3 · LEGENDA VS ARSIP 1900", "#D9B45A");

  // Drop shadow under closed leather volume
  ctx.fillStyle = "rgba(0, 0, 0, 0.52)";
  ctx.fillRect(172, 146, 444, 462);

  // Thick leather spine (left)
  ctx.fillStyle = "#3A1E1A";
  ctx.strokeStyle = "#0C0706";
  ctx.lineWidth = 5;
  ctx.fillRect(156, 132, 62, 464);
  ctx.strokeRect(156, 132, 62, 464);
  // Raised binding hubs on spine
  for (let hy = 188; hy <= 540; hy += 86) {
    ctx.fillStyle = "#522A24";
    ctx.fillRect(156, hy, 62, 16);
    ctx.strokeRect(156, hy, 62, 16);
  }

  // Front weathered crimson-brown leather cover
  const cg = ctx.createLinearGradient(218, 132, 602, 596);
  cg.addColorStop(0, "#5C2C26");
  cg.addColorStop(0.5, "#46201C");
  cg.addColorStop(1, "#2D1412");
  ctx.fillStyle = cg;
  ctx.fillRect(218, 132, 384, 464);
  ctx.strokeRect(218, 132, 384, 464);

  // Page edge deckle (right side thickness)
  ctx.fillStyle = "#D8C9A8";
  ctx.fillRect(602, 142, 14, 444);
  ctx.strokeRect(602, 142, 14, 444);

  // Tarnished brass corner protectors
  const drawCorner = (x: number, y: number, sx: number, sy: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx, sy);
    ctx.fillStyle = "#C9A14A";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(54, 0);
    ctx.lineTo(0, 54);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#18100A";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  };
  drawCorner(602, 132, -1, 1);
  drawCorner(602, 596, -1, -1);

  // Gold-tooled blind frame on leather cover
  ctx.strokeStyle = "rgba(232, 194, 104, 0.85)";
  ctx.lineWidth = 4;
  ctx.strokeRect(250, 168, 320, 392);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(262, 180, 296, 368);

  // Subtle moving lantern sheen across leather grain
  const sx = 220 + ((Math.sin(sec * 0.8) * 0.5 + 0.5) * 380);
  const sh = ctx.createLinearGradient(sx - 70, 132, sx + 70, 596);
  sh.addColorStop(0, "rgba(255, 224, 162, 0)");
  sh.addColorStop(0.5, "rgba(255, 224, 162, 0.14)");
  sh.addColorStop(1, "rgba(255, 224, 162, 0)");
  ctx.fillStyle = sh;
  ctx.fillRect(218, 132, 384, 464);

  // Embossed gold cover lettering + lighthouse emblem
  const tx = 410;
  ctx.textAlign = "center";
  ctx.fillStyle = "#E8C46A";
  ctx.font = "700 22px 'Georgia', serif";
  ctx.fillText("FLANNAN ISLE", tx, 240);
  ctx.font = "800 44px 'Georgia', serif";
  ctx.fillText("LOGBOOK", tx, 300);
  ctx.fillStyle = "#C9A14A";
  ctx.fillRect(tx - 88, 324, 176, 3);

  // Subtle question-mark wax seal / red ribbon cue
  ctx.beginPath();
  ctx.arc(tx, 396, 46, 0, Math.PI * 2);
  ctx.fillStyle = "#9A262C";
  ctx.fill();
  ctx.strokeStyle = "#E8C46A";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#FFF1D6";
  ctx.font = "800 48px 'Georgia', serif";
  ctx.fillText("?", tx, 398);

  ctx.fillStyle = "#E0C996";
  ctx.font = "italic 700 21px 'Georgia', serif";
  ctx.fillText("DESEMBER 1900", tx, 492);
  ctx.font = "700 13.5px 'Bahnschrift', sans-serif";
  ctx.fillStyle = "#F2A89B";
  ctx.fillText("“CATATAN TERAKHIR” PALING TERKENAL?", tx, 526);

  // Hanging red silk bookmark ribbon
  const sway = Math.sin(sec * 1.5) * 4;
  ctx.fillStyle = "#A8242C";
  ctx.beginPath();
  ctx.moveTo(466, 596);
  ctx.lineTo(492, 596);
  ctx.lineTo(492 + sway, 648);
  ctx.lineTo(479 + sway, 634);
  ctx.lineTo(466 + sway, 648);
  ctx.closePath();
  ctx.fill();

  // Footer
  ctx.fillStyle = "#F5E9CE";
  ctx.font = "800 28px 'Bahnschrift', 'Segoe UI', sans-serif";
  ctx.fillText("BENARKAH BUKU LOG ITU ADA?", w / 2, h - 80);
  ctx.fillStyle = "#C7B29C";
  ctx.font = "600 19px 'Segoe UI', sans-serif";
  ctx.fillText("Memisahkan legenda 100 tahun dari arsip resmi Skotlandia", w / 2, h - 48);
}

/** Recognizable 4-quarter red & off-white maritime lifebuoy with grab-rope loops & snapped trailing rope. */
export function makeLifebuoyTex(): THREE.CanvasTexture {
  return makeStaticCanvasTex(320, 320, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    const rOut = 112;
    const rIn = 58;
    const ink = "#10141D";

    // Trailing snapped hemp mooring rope at lower-left
    ctx.strokeStyle = "#C4AD7C";
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - 88, cy + 70);
    ctx.bezierCurveTo(cx - 122, cy + 108, cx - 72, cy + 138, cx - 134, cy + 148);
    ctx.stroke();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.stroke();

    // 4 alternating red & cream ring quadrants
    for (let q = 0; q < 4; q++) {
      const a0 = q * (Math.PI / 2) - Math.PI / 4;
      const a1 = a0 + Math.PI / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, rOut, a0, a1);
      ctx.arc(cx, cy, rIn, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = q % 2 === 0 ? "#C93D38" : "#ECE4D2";
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 5;
      ctx.stroke();
    }

    // Subtle curved volume shadow along inner/lower rim
    ctx.strokeStyle = "rgba(12, 18, 28, 0.25)";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, rIn + 6, 0.1, Math.PI - 0.1);
    ctx.stroke();

    // 4 canvas rope bands & looped white grab lines around outside
    ctx.strokeStyle = "#DED3B6";
    ctx.lineWidth = 7;
    for (let i = 0; i < 4; i++) {
      const a0 = i * (Math.PI / 2);
      const a1 = a0 + Math.PI / 2;
      const am = (a0 + a1) / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a0) * (rOut + 2), cy + Math.sin(a0) * (rOut + 2));
      ctx.quadraticCurveTo(
        cx + Math.cos(am) * (rOut + 28),
        cy + Math.sin(am) * (rOut + 28),
        cx + Math.cos(a1) * (rOut + 2),
        cy + Math.sin(a1) * (rOut + 2),
      );
      ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const a = i * (Math.PI / 2);
      ctx.save();
      ctx.translate(cx + Math.cos(a) * ((rOut + rIn) / 2), cy + Math.sin(a) * ((rOut + rIn) / 2));
      ctx.rotate(a);
      ctx.fillStyle = "#5C4D3A";
      ctx.fillRect(-30, -8, 60, 16);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3;
      ctx.strokeRect(-30, -8, 60, 16);
      ctx.restore();
    }
  });
}

/** Dramatic curving Atlantic rogue wave crest billboard (Part 3 S08 reconstruction). */
export function drawRogueWaveTex(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sec: number,
) {
  ctx.clearRect(0, 0, w, h);
  const ink = "#091522";

  // Helper computing smooth asymmetrical rogue wave ridge height across width
  const crestY = (x: number) => {
    const nx = x / w;
    const swell = Math.sin(nx * Math.PI) * 105 + Math.sin(nx * Math.PI * 2.1 - 0.6) * 28;
    const motion = Math.sin(nx * 14 + sec * 3.0) * 10;
    return 255 - swell + motion;
  };

  // 1. Soft feathered sea-spray mist plume behind the curling lip (radial gradients — NO hard dots!)
  for (let i = 0; i < 18; i++) {
    const px = (i / 17) * w + Math.sin(sec * 1.4 + i) * 12;
    const cy = crestY(px) - 24 - hash2(i, 4.7) * 58;
    const rad = 52 + hash2(i, 2.9) * 68;
    const mg = ctx.createRadialGradient(px, cy, 4, px, cy, rad);
    mg.addColorStop(0, "rgba(218, 238, 250, 0.34)");
    mg.addColorStop(0.55, "rgba(166, 206, 230, 0.14)");
    mg.addColorStop(1, "rgba(166, 206, 230, 0)");
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(px, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Towering surging hollow wave wall body (deep oceanic indigo -> translucent storm teal near lip)
  const wg = ctx.createLinearGradient(0, 120, 0, h);
  wg.addColorStop(0, "#5E9CB8");
  wg.addColorStop(0.22, "#2F6888");
  wg.addColorStop(0.55, "#193F5B");
  wg.addColorStop(1, "#0C2134");

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 24) {
    ctx.lineTo(x, crestY(x));
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fillStyle = wg;
  ctx.fill();
  ctx.clip();

  // Translucent emerald-teal backlighting shining right below the crest thin wall
  const backlit = ctx.createLinearGradient(0, 140, 0, 340);
  backlit.addColorStop(0, "rgba(132, 212, 232, 0.45)");
  backlit.addColorStop(1, "rgba(24, 64, 92, 0)");
  ctx.fillStyle = backlit;
  ctx.fillRect(0, 110, w, 240);

  // Diagonal sweeping water barrel arcs & churning foam ribbons (gives authentic rushing wave motion!)
  ctx.lineCap = "round";
  for (let s = -2; s < 18; s++) {
    const sx = (s / 15) * w + ((sec * 24) % 48);
    const top = crestY(Math.max(0, Math.min(w, sx)));
    ctx.strokeStyle =
      s % 3 === 0
        ? "rgba(210, 238, 250, 0.28)"
        : s % 2 === 0
          ? "rgba(116, 182, 212, 0.24)"
          : "rgba(9, 25, 42, 0.36)";
    ctx.lineWidth = 4 + (Math.abs(s) % 3) * 4;
    ctx.beginPath();
    ctx.moveTo(sx + 65, top + 12);
    ctx.bezierCurveTo(sx - 20, top + 110, sx - 90, top + 240, sx - 160, h + 10);
    ctx.stroke();
  }

  // Lacy drifting foam streaks racing down the concave wave face
  for (let i = 0; i < 24; i++) {
    const fx = hash2(i, 6.1) * w;
    const fy = crestY(fx) + 55 + hash2(i, 3.8) * 190;
    const rw = 36 + hash2(i, 8.2) * 76;
    ctx.fillStyle = "rgba(206, 234, 248, 0.16)";
    ctx.beginPath();
    ctx.ellipse(fx, fy, rw, 8 + hash2(i, 1.5) * 8, -0.32, 0, Math.PI * 2);
    ctx.fill();
  }

  // Deep overhanging under-lip barrel shadow
  ctx.fillStyle = "rgba(9, 24, 40, 0.48)";
  ctx.beginPath();
  ctx.moveTo(0, crestY(0) + 18);
  for (let x = 0; x <= w; x += 24) {
    ctx.lineTo(x, crestY(x) + 18);
  }
  for (let x = w; x >= 0; x -= 24) {
    ctx.lineTo(x, crestY(x) + 64 + Math.sin(x * 0.04 + sec * 2.5) * 12);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 3. Organic scalloped white overhanging breaking foam crest lip (smooth bezier curves!)
  ctx.fillStyle = "#E6F4FB";
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-12, crestY(0) + 16);
  for (let x = 0; x <= w + 24; x += 32) {
    const y0 = crestY(Math.min(w, x));
    const curl = Math.abs(Math.sin(x * 0.025 + sec * 3.1)) * 22 + Math.cos(x * 0.06 - sec * 2.2) * 8;
    ctx.quadraticCurveTo(x - 16, y0 - curl - 14, x, y0 - curl * 0.5);
  }
  for (let x = w + 24; x >= -12; x -= 36) {
    const y0 = crestY(Math.max(0, Math.min(w, x)));
    const tendril = 26 + Math.abs(Math.sin(x * 0.038 - sec * 2.8)) * 34;
    ctx.quadraticCurveTo(x + 18, y0 + tendril + 14, x, y0 + tendril * 0.65);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle shaded cool blue-grey underside inside foam roll for 3D editorial depth
  ctx.fillStyle = "rgba(128, 178, 206, 0.46)";
  ctx.beginPath();
  ctx.moveTo(-12, crestY(0) + 20);
  for (let x = 0; x <= w + 24; x += 36) {
    const y0 = crestY(Math.min(w, x));
    ctx.lineTo(x, y0 + 10 + Math.sin(x * 0.04 + sec * 2.4) * 6);
  }
  for (let x = w + 24; x >= -12; x -= 36) {
    const y0 = crestY(Math.max(0, Math.min(w, x)));
    ctx.lineTo(x, y0 + 30 + Math.abs(Math.sin(x * 0.038 - sec * 2.8)) * 22);
  }
  ctx.closePath();
  ctx.fill();
}
