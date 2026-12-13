/**
 * Original Adult Editorial 2D Character Art (600x1000 procedural canvases, NOINK layer)
 * Series: "Siaran Pukul 01.12" (batch_20261207_siaran_0112)
 *
 * Style: Moody Editorial 2D-on-3D (~5.0 head heights, monoline dark-tinted ink #12151F,
 *        two-tone cel shading, solid dark under-chin occlusion wedge, angular cheekbone
 *        shading, dynamic rim highlight reactive to scene lighting theme).
 * Originality: 100% original Indonesian radio station cast (Galih, Pak Darso, Rendra).
 *              Zero copied reference silhouettes, pink oval cheek blush, or creator marks.
 */

export type RadioLightTheme = "amber_studio" | "cyan_screen" | "crimson_onair" | "slate_corridor" | "flashlight_warm";

export type GalihExpr =
  | "calm_host"
  | "amused_skeptic"
  | "startled"
  | "uneasy"
  | "focused_search"
  | "dread_frozen"
  | "desperate_knock";

interface CharPalette {
  skin: string;
  skinShade: string;
  skinDeep: string;
  jacket: string;
  jacketShade: string;
  tee: string;
  pants: string;
  hair: string;
  hairSpec: string;
  rim: string;
  ink: string;
  chin: string;
  phoneAccent: string;
}

const PAL: Record<RadioLightTheme, CharPalette> = {
  amber_studio: {
    skin: "#D19D78",
    skinShade: "#966649",
    skinDeep: "#613D2B",
    jacket: "#645943",
    jacketShade: "#3B3427",
    tee: "#1F2530",
    pants: "#1B212D",
    hair: "#171A24",
    hairSpec: "#3C465A",
    rim: "#F5B868",
    ink: "#11131C",
    chin: "#090B12",
    phoneAccent: "#D93B48",
  },
  cyan_screen: {
    skin: "#90B0BE",
    skinShade: "#547284",
    skinDeep: "#2D4251",
    jacket: "#3D4E55",
    jacketShade: "#212D34",
    tee: "#141E28",
    pants: "#131C26",
    hair: "#101822",
    hairSpec: "#4B6F84",
    rim: "#6CE4FF",
    ink: "#090E16",
    chin: "#060A10",
    phoneAccent: "#4BD8F5",
  },
  crimson_onair: {
    skin: "#B57F79",
    skinShade: "#724447",
    skinDeep: "#422226",
    jacket: "#52413C",
    jacketShade: "#2E2120",
    tee: "#1B1822",
    pants: "#161620",
    hair: "#13121C",
    hairSpec: "#4F313A",
    rim: "#FF5765",
    ink: "#0C0910",
    chin: "#08050B",
    phoneAccent: "#FF4757",
  },
  slate_corridor: {
    skin: "#A98977",
    skinShade: "#6E554B",
    skinDeep: "#44322E",
    jacket: "#48473D",
    jacketShade: "#2A2B26",
    tee: "#181E2A",
    pants: "#161C27",
    hair: "#131722",
    hairSpec: "#3B4A62",
    rim: "#8FB6DB",
    ink: "#0C1018",
    chin: "#080B12",
    phoneAccent: "#C24A55",
  },
  flashlight_warm: {
    skin: "#C99B72",
    skinShade: "#785741",
    skinDeep: "#3E2B22",
    jacket: "#5D523A",
    jacketShade: "#2B261C",
    tee: "#181C24",
    pants: "#141820",
    hair: "#14161F",
    hairSpec: "#4D4538",
    rim: "#FFE09E",
    ink: "#0D0F16",
    chin: "#07080D",
    phoneAccent: "#D9444B",
  },
};

const ink = (ctx: CanvasRenderingContext2D, col: string, w: number) => {
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
};

/** Deterministic natural blink weight in [0, 1] (0 = open, 1 = closed). */
export const computeBlink = (sec: number, offset = 0): number => {
  const period = 4.3;
  const t = (sec + offset) % period;
  if (t > 4.08 && t < 4.24) {
    return Math.sin(((t - 4.08) / 0.16) * Math.PI);
  }
  return 0;
};

/** Subtle ribbed corduroy jacket fold lines. */
const drawCorduroyTicks = (
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  color: string,
) => {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.22;
  for (let x = x0; x <= x1; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x - 4, y1);
    ctx.stroke();
  }
  ctx.restore();
};

/** Studio headphones worn on ears OR hanging around neck. */
const drawHeadphones = (
  ctx: CanvasRenderingContext2D,
  mode: "ears" | "neck",
  cx: number,
  cy: number,
  scale: number,
  p: CharPalette,
) => {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ink(ctx, p.ink, 5.5);
  if (mode === "ears") {
    // Overhead padded band
    ctx.strokeStyle = "#1B2029";
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(0, -14, 108, Math.PI * 1.04, Math.PI * 1.96);
    ctx.stroke();
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -14, 118, Math.PI * 1.04, Math.PI * 1.96);
    ctx.stroke();
    // Ear cups
    for (const side of [-1, 1]) {
      ctx.fillStyle = "#232934";
      ctx.beginPath();
      ctx.ellipse(side * 106, 16, 22, 42, side * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.phoneAccent;
      ctx.fillRect(side * 106 - 4, -2, 8, 36);
    }
  } else {
    // Hanging loosely around neck collar
    ctx.strokeStyle = "#1A1F28";
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(0, -24, 72, Math.PI * 0.14, Math.PI * 0.86);
    ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.fillStyle = "#232A35";
      ctx.beginPath();
      ctx.ellipse(side * 58, 36, 24, 34, side * -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.ink;
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.fillStyle = p.phoneAccent;
      ctx.beginPath();
      ctx.arc(side * 58, 36, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
};

/** Helper drawing editorial facial expression for Galih or Rendra. */
const drawEditorialFace = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  p: CharPalette,
  opts: {
    expr: GalihExpr;
    blink: number;
    lookX?: number;
    lookY?: number;
    gaunt?: boolean; // true for Rendra (uncanny gaunt hollows)
    rimSide?: -1 | 1;
  },
) => {
  const lx = (opts.lookX ?? 0) * 6;
  const ly = (opts.lookY ?? 0) * 4;
  const rimSide = opts.rimSide ?? 1;

  // Neck + solid dark under-chin occlusion wedge (signature Moody Editorial depth!)
  ink(ctx, p.ink, 5.5);
  ctx.fillStyle = p.skinShade;
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy + 78);
  ctx.lineTo(cx + 42, cy + 78);
  ctx.lineTo(cx + 48, cy + 178);
  ctx.lineTo(cx - 48, cy + 178);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.chin;
  ctx.beginPath();
  ctx.moveTo(cx - 44, cy + 82);
  ctx.lineTo(cx + 44, cy + 82);
  ctx.lineTo(cx + 22, cy + 138);
  ctx.lineTo(cx - 28, cy + 132);
  ctx.closePath();
  ctx.fill();

  // Ears
  for (const s of [-1, 1]) {
    ctx.fillStyle = s === rimSide ? p.skin : p.skinShade;
    ctx.beginPath();
    ctx.ellipse(cx + s * 96, cy + 12, 16, 30, s * -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Head silhouette — angular adult jawline (NO bean-head!)
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.moveTo(cx - 92, cy - 36);
  ctx.quadraticCurveTo(cx - 96, cy - 122, cx, cy - 126);
  ctx.quadraticCurveTo(cx + 96, cy - 122, cx + 92, cy - 36);
  ctx.lineTo(cx + 84, cy + 36);
  ctx.lineTo(cx + 48, cy + 92);
  ctx.quadraticCurveTo(cx, cy + 114, cx - 48, cy + 92);
  ctx.lineTo(cx - 84, cy + 36);
  ctx.closePath();
  ctx.fill();

  // Two-tone angular cel shadow plane on side opposite key light
  ctx.save();
  ctx.clip();
  ctx.fillStyle = p.skinShade;
  const sDir = -rimSide;
  ctx.beginPath();
  ctx.moveTo(cx + sDir * 110, cy - 140);
  ctx.lineTo(cx + sDir * 16, cy - 140);
  ctx.lineTo(cx + sDir * 24, cy - 18);
  ctx.lineTo(cx + sDir * 8, cy + 44);
  ctx.lineTo(cx + sDir * 36, cy + 120);
  ctx.lineTo(cx + sDir * 110, cy + 120);
  ctx.closePath();
  ctx.fill();

  // Angular cheekbone hollow wedge (deeper for Rendra)
  ctx.fillStyle = opts.gaunt ? p.skinDeep : p.skinShade;
  ctx.globalAlpha = opts.gaunt ? 0.72 : 0.4;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * 78, cy + 16);
    ctx.lineTo(cx + s * 44, cy + 36);
    ctx.lineTo(cx + s * 56, cy + 62);
    ctx.lineTo(cx + s * 80, cy + 48);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Crisp directional rim-light edge facing practical lamp / screen / ON AIR
  ctx.strokeStyle = p.rim;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx + rimSide * 88, cy - 55);
  ctx.lineTo(cx + rimSide * 82, cy + 32);
  ctx.lineTo(cx + rimSide * 44, cy + 88);
  ctx.stroke();
  ctx.restore();

  // Re-stroke head outline cleanly
  ink(ctx, p.ink, 5.5);
  ctx.beginPath();
  ctx.moveTo(cx - 92, cy - 36);
  ctx.quadraticCurveTo(cx - 96, cy - 122, cx, cy - 126);
  ctx.quadraticCurveTo(cx + 96, cy - 122, cx + 92, cy - 36);
  ctx.lineTo(cx + 84, cy + 36);
  ctx.lineTo(cx + 48, cy + 92);
  ctx.quadraticCurveTo(cx, cy + 114, cx - 48, cy + 92);
  ctx.lineTo(cx - 84, cy + 36);
  ctx.closePath();
  ctx.stroke();

  // Tired under-eye circles (subtle on Galih, haunting on Rendra)
  ctx.strokeStyle = p.skinDeep;
  ctx.lineWidth = opts.gaunt ? 4.2 : 2.6;
  ctx.globalAlpha = opts.gaunt ? 0.78 : 0.48;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + s * 36, cy + 2, 18, Math.PI * 0.12, Math.PI * 0.88);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Eyes (no cartoon saucers — restrained graphic-novel ovals/bars)
  const wide = opts.expr === "startled" || opts.expr === "dread_frozen";
  const narrow = opts.expr === "focused_search" || opts.expr === "amused_skeptic";
  const eyeH = Math.max(1.5, (wide ? 13 : narrow ? 7.5 : 10) * (1 - opts.blink));
  for (const s of [-1, 1]) {
    const ex = cx + s * 36;
    const ey = cy - 6;
    if (opts.blink > 0.78) {
      ink(ctx, p.ink, 4.5);
      ctx.beginPath();
      ctx.moveTo(ex - 16, ey);
      ctx.lineTo(ex + 16, ey);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#EAE6DF";
      ctx.beginPath();
      ctx.ellipse(ex, ey, 17, eyeH, 0, 0, Math.PI * 2);
      ctx.fill();
      ink(ctx, p.ink, 3.8);
      ctx.stroke();
      // Pupil (pinpoint on dread/startled!)
      const pr = wide ? 4.4 : 6.2;
      ctx.fillStyle = "#0C0F16";
      ctx.beginPath();
      ctx.arc(ex + lx, ey + ly, Math.min(pr, eyeH * 0.92), 0, Math.PI * 2);
      ctx.fill();
      // Tiny rim catchlight
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(ex + lx + 2.2, ey + ly - 2.2, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Expressive eyebrows
  ink(ctx, p.ink, 6.2);
  const drawBrow = (s: -1 | 1, yIn: number, yOut: number) => {
    ctx.beginPath();
    ctx.moveTo(cx + s * 16, cy - 28 + yIn);
    ctx.lineTo(cx + s * 56, cy - 28 + yOut);
    ctx.stroke();
  };
  if (opts.expr === "startled" || opts.expr === "dread_frozen") {
    drawBrow(-1, -10, -4);
    drawBrow(1, -10, -4);
  } else if (opts.expr === "uneasy" || opts.expr === "desperate_knock") {
    drawBrow(-1, -7, 4);
    drawBrow(1, -7, 4);
  } else if (opts.expr === "focused_search") {
    drawBrow(-1, 5, -2);
    drawBrow(1, 5, -2);
  } else if (opts.expr === "amused_skeptic") {
    drawBrow(-1, -5, 1);
    drawBrow(1, 2, -2);
  } else {
    drawBrow(-1, 0, 1);
    drawBrow(1, 0, 1);
  }

  // Angular nose bridge & under-nose cast shadow
  ctx.fillStyle = p.skinDeep;
  ctx.beginPath();
  ctx.moveTo(cx - 2, cy + 28);
  ctx.lineTo(cx + 12, cy + 32);
  ctx.lineTo(cx - 6, cy + 40);
  ctx.closePath();
  ctx.fill();
  ink(ctx, p.ink, 3.8);
  ctx.beginPath();
  ctx.moveTo(cx + 2, cy - 6);
  ctx.lineTo(cx + 10, cy + 29);
  ctx.lineTo(cx - 6, cy + 32);
  ctx.stroke();

  // Nasolabial ticks for Rendra
  if (opts.gaunt) {
    ctx.strokeStyle = p.skinDeep;
    ctx.lineWidth = 2.4;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 22, cy + 34);
      ctx.quadraticCurveTo(cx + s * 32, cy + 52, cx + s * 26, cy + 68);
      ctx.stroke();
    }
  }

  // Mouth
  ink(ctx, p.ink, 4.4);
  const my = cy + 64;
  if (opts.expr === "amused_skeptic") {
    ctx.beginPath();
    ctx.moveTo(cx - 22, my + 2);
    ctx.quadraticCurveTo(cx + 4, my + 6, cx + 26, my - 5);
    ctx.stroke();
  } else if (opts.expr === "startled") {
    ctx.fillStyle = "#181014";
    ctx.beginPath();
    ctx.ellipse(cx, my + 4, 15, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (opts.expr === "desperate_knock") {
    ctx.fillStyle = "#1A1014";
    ctx.beginPath();
    ctx.moveTo(cx - 22, my + 8);
    ctx.quadraticCurveTo(cx, my - 8, cx + 22, my + 8);
    ctx.quadraticCurveTo(cx, my + 16, cx - 22, my + 8);
    ctx.fill();
    ctx.stroke();
  } else if (opts.expr === "dread_frozen" || opts.expr === "uneasy") {
    ctx.beginPath();
    ctx.moveTo(cx - 20, my + 4);
    ctx.quadraticCurveTo(cx, my - 4, cx + 20, my + 5);
    ctx.stroke();
  } else if (opts.gaunt) {
    // Eerie flat slight smile for Rendra finale
    ctx.beginPath();
    ctx.moveTo(cx - 28, my + 1);
    ctx.quadraticCurveTo(cx, my + 6, cx + 30, my - 3);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(cx - 22, my);
    ctx.lineTo(cx + 22, my);
    ctx.stroke();
  }

  // Swept adult Indonesian hair silhouette (distinct angular tufts, zero dot speckles)
  ctx.fillStyle = p.hair;
  ink(ctx, p.ink, 5.5);
  ctx.beginPath();
  ctx.moveTo(cx - 102, cy - 10);
  ctx.quadraticCurveTo(cx - 118, cy - 114, cx - 32, cy - 150);
  ctx.quadraticCurveTo(cx + 48, cy - 166, cx + 96, cy - 116);
  ctx.quadraticCurveTo(cx + 114, cy - 68, cx + 100, cy - 6);
  ctx.lineTo(cx + 88, cy - 46);
  ctx.lineTo(cx + 58, cy - 82);
  // Subtle forehead strand
  ctx.lineTo(cx + 12, cy - 60);
  ctx.lineTo(cx + 18, cy - 86);
  ctx.lineTo(cx - 34, cy - 64);
  ctx.lineTo(cx - 78, cy - 78);
  ctx.lineTo(cx - 88, cy - 36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sharp angular hair highlight ribbon
  ctx.fillStyle = p.hairSpec;
  ctx.beginPath();
  ctx.moveTo(cx - 28, cy - 134);
  ctx.quadraticCurveTo(cx + 24, cy - 142, cx + 68, cy - 112);
  ctx.lineTo(cx + 48, cy - 102);
  ctx.quadraticCurveTo(cx + 16, cy - 122, cx - 22, cy - 116);
  ctx.closePath();
  ctx.fill();
};

/** Chest-up 3/4 editorial portrait of Galih (600x1000). */
export const drawGalihPortrait = (
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: {
    theme: RadioLightTheme;
    expr: GalihExpr;
    sec: number;
    headphones?: "ears" | "neck";
    lookX?: number;
    lookY?: number;
    rimSide?: -1 | 1;
    recoilX?: number;
    holdingMugLeft?: boolean;
  },
) => {
  ctx.clearRect(0, 0, W, H);
  const p = PAL[opts.theme];
  const breathe = Math.sin(opts.sec * 1.9) * 4;
  const cx = W * 0.5 + (opts.recoilX ?? 0);
  const hy = H * 0.34 + breathe * 0.6;
  const rimSide = opts.rimSide ?? 1;

  // Shoulders & faded olive-brown corduroy jacket
  ink(ctx, p.ink, 6.5);
  ctx.fillStyle = p.jacket;
  ctx.beginPath();
  ctx.moveTo(cx - 220, H - 10);
  ctx.lineTo(cx - 202, hy + 245);
  ctx.quadraticCurveTo(cx - 178, hy + 166, cx - 64, hy + 150);
  ctx.lineTo(cx + 64, hy + 150);
  ctx.quadraticCurveTo(cx + 178, hy + 166, cx + 202, hy + 245);
  ctx.lineTo(cx + 220, H - 10);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Jacket shadow half
  ctx.fillStyle = p.jacketShade;
  if (rimSide > 0) {
    ctx.fillRect(cx - 230, hy + 130, 210, H);
  } else {
    ctx.fillRect(cx + 20, hy + 130, 210, H);
  }
  drawCorduroyTicks(ctx, cx - 210, cx + 210, hy + 165, H, p.ink);
  // Rim highlight along lit shoulder
  ctx.strokeStyle = p.rim;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(cx + rimSide * 66, hy + 152);
  ctx.quadraticCurveTo(cx + rimSide * 176, hy + 168, cx + rimSide * 200, hy + 248);
  ctx.lineTo(cx + rimSide * 212, H - 180);
  ctx.stroke();
  ctx.restore();
  ctx.stroke();

  // Inner dark charcoal crewneck tee
  ctx.fillStyle = p.tee;
  ctx.beginPath();
  ctx.moveTo(cx - 56, hy + 150);
  ctx.lineTo(cx + 56, hy + 150);
  ctx.lineTo(cx + 42, H - 10);
  ctx.lineTo(cx - 42, H - 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Jacket lapel collars
  ctx.fillStyle = p.jacketShade;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * 52, hy + 146);
    ctx.lineTo(cx + s * 104, hy + 212);
    ctx.lineTo(cx + s * 52, hy + 286);
    ctx.lineTo(cx + s * 44, hy + 160);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Face
  drawEditorialFace(ctx, cx, hy, p, {
    expr: opts.expr,
    blink: computeBlink(opts.sec, 0.7),
    lookX: opts.lookX,
    lookY: opts.lookY,
    rimSide,
  });

  // Headphones
  if ((opts.headphones ?? "neck") === "ears") {
    drawHeadphones(ctx, "ears", cx, hy, 1.0, p);
  } else {
    drawHeadphones(ctx, "neck", cx, hy + 186, 1.04, p);
  }

  // Optional spare coffee mug held up (rarely used for Galih; see Rendra)
  if (opts.holdingMugLeft) {
    ctx.fillStyle = "#E8DFCE";
    ctx.fillRect(cx - 178, hy + 266, 76, 86);
    ink(ctx, p.ink, 5.5);
    ctx.strokeRect(cx - 178, hy + 266, 76, 86);
  }
};

/** Uncanny double: Rendra seated behind microphone wearing IDENTICAL olive corduroy jacket! */
export const drawRendraDouble = (
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: {
    sec: number;
    raiseMugT: number; // 0..1 lifting spare coffee mug on left side
    turnLookX: number; // -1..1 turning flat gaze directly onto Galih
  },
) => {
  ctx.clearRect(0, 0, W, H);
  const p = PAL.crimson_onair;
  const cx = W * 0.5;
  const hy = H * 0.34 + Math.sin(opts.sec * 1.4) * 2.5;

  // Identical corduroy jacket slightly darker/worn
  ink(ctx, p.ink, 6.5);
  ctx.fillStyle = p.jacket;
  ctx.beginPath();
  ctx.moveTo(cx - 216, H - 10);
  ctx.lineTo(cx - 196, hy + 242);
  ctx.quadraticCurveTo(cx - 172, hy + 164, cx - 60, hy + 148);
  ctx.lineTo(cx + 60, hy + 148);
  ctx.quadraticCurveTo(cx + 172, hy + 164, cx + 196, hy + 242);
  ctx.lineTo(cx + 216, H - 10);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = p.jacketShade;
  ctx.fillRect(cx - 220, hy + 130, 195, H);
  drawCorduroyTicks(ctx, cx - 204, cx + 204, hy + 162, H, p.ink);
  // Eerie red ON AIR rim highlight
  ctx.strokeStyle = "#FF5362";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(cx + 62, hy + 150);
  ctx.quadraticCurveTo(cx + 172, hy + 168, cx + 196, hy + 248);
  ctx.lineTo(cx + 210, H - 120);
  ctx.stroke();
  ctx.restore();
  ctx.stroke();

  ctx.fillStyle = p.tee;
  ctx.beginPath();
  ctx.moveTo(cx - 52, hy + 148);
  ctx.lineTo(cx + 52, hy + 148);
  ctx.lineTo(cx + 38, H - 10);
  ctx.lineTo(cx - 38, H - 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawEditorialFace(ctx, cx, hy, p, {
    expr: "calm_host",
    blink: computeBlink(opts.sec, 2.9),
    lookX: opts.turnLookX,
    lookY: 0,
    gaunt: true,
    rimSide: 1,
  });

  // Headphones worn cleanly on ears — he has replaced the host!
  drawHeadphones(ctx, "ears", cx, hy, 1.0, p);

  // Raised left hand holding spare ceramic coffee mug (high enough to clear lower-middle subtitles!)
  const liftY = (1 - opts.raiseMugT) * 145;
  const mx = cx - 154;
  const my = hy + 132 + liftY;
  // Sleeve & wrist
  ctx.fillStyle = p.jacket;
  ctx.beginPath();
  ctx.moveTo(cx - 196, H - 10);
  ctx.lineTo(mx + 14, my + 78);
  ctx.lineTo(mx + 76, my + 78);
  ctx.lineTo(cx - 110, H - 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Spare ceramic mug
  ctx.fillStyle = "#DFD5C3";
  ctx.fillRect(mx - 6, my, 82, 92);
  ctx.strokeRect(mx - 6, my, 82, 92);
  ctx.strokeStyle = "#DFD5C3";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(mx - 6, my + 46, 22, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ink(ctx, p.ink, 5);
  ctx.strokeRect(mx - 6, my, 82, 92);
  // Subtle fingers gripping mug
  ctx.fillStyle = p.skin;
  ctx.fillRect(mx + 44, my + 24, 34, 48);
  ctx.strokeRect(mx + 44, my + 24, 34, 48);
};

/** Full-body 3/4 rear/side Galih walking or running in corridor (600x1000, foot y = 975). */
export const drawGalihStandingBack = (
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: {
    theme: RadioLightTheme;
    sec: number;
    speed?: number; // 0 = still, 4 = walk, 9 = run
    hasFlashlight?: boolean;
  },
) => {
  ctx.clearRect(0, 0, W, H);
  const p = PAL[opts.theme];
  const spd = opts.speed ?? 4.2;
  const ph = opts.sec * spd;
  const bob = spd > 0.1 ? Math.abs(Math.sin(ph)) * (spd > 6 ? 14 : 7) : Math.sin(opts.sec * 1.8) * 2;
  const stride = spd > 0.1 ? Math.sin(ph) * (spd > 6 ? 34 : 18) : 0;
  const cx = W * 0.5;
  const footY = 972;

  ink(ctx, p.ink, 6);
  // Legs (adult ~5 head heights: head ~148px, legs ~390px)
  ctx.fillStyle = p.pants;
  // Left leg
  ctx.beginPath();
  ctx.moveTo(cx - 56, 560 - bob);
  ctx.lineTo(cx - 6, 560 - bob);
  ctx.lineTo(cx - 18 - stride * 0.6, footY - 18 - Math.max(0, stride));
  ctx.lineTo(cx - 68 - stride * 0.6, footY - 18 - Math.max(0, stride));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Right leg
  ctx.beginPath();
  ctx.moveTo(cx + 6, 560 - bob);
  ctx.lineTo(cx + 56, 560 - bob);
  ctx.lineTo(cx + 68 + stride * 0.6, footY - 18 - Math.max(0, -stride));
  ctx.lineTo(cx + 18 + stride * 0.6, footY - 18 - Math.max(0, -stride));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Shoes
  ctx.fillStyle = "#14171F";
  ctx.fillRect(cx - 72 - stride * 0.6, footY - 26 - Math.max(0, stride), 56, 26);
  ctx.fillRect(cx + 16 + stride * 0.6, footY - 26 - Math.max(0, -stride), 56, 26);

  // Torso jacket (3/4 rear view)
  ctx.fillStyle = p.jacket;
  ctx.beginPath();
  ctx.moveTo(cx - 108, 304 - bob);
  ctx.quadraticCurveTo(cx, 274 - bob, cx + 108, 304 - bob);
  ctx.lineTo(cx + 88, 578 - bob);
  ctx.lineTo(cx - 88, 578 - bob);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = p.jacketShade;
  ctx.fillRect(cx - 120, 270 - bob, 118, 320);
  drawCorduroyTicks(ctx, cx - 102, cx + 102, 300 - bob, 576 - bob, p.ink);
  // Rim highlight right edge
  ctx.strokeStyle = p.rim;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(cx + 104, 308 - bob);
  ctx.lineTo(cx + 84, 574 - bob);
  ctx.stroke();
  ctx.restore();
  ctx.stroke();

  // Arms
  ctx.fillStyle = p.jacketShade;
  ctx.beginPath();
  ctx.moveTo(cx - 104, 314 - bob);
  ctx.lineTo(cx - 134 - stride * 0.4, 520 - bob);
  ctx.lineTo(cx - 94 - stride * 0.4, 526 - bob);
  ctx.lineTo(cx - 76, 360 - bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.jacket;
  ctx.beginPath();
  ctx.moveTo(cx + 104, 314 - bob);
  if (opts.hasFlashlight) {
    // Raised right arm aiming flashlight forward
    ctx.lineTo(cx + 158, 412 - bob);
    ctx.lineTo(cx + 132, 434 - bob);
    ctx.lineTo(cx + 80, 362 - bob);
  } else {
    ctx.lineTo(cx + 134 + stride * 0.4, 520 - bob);
    ctx.lineTo(cx + 94 + stride * 0.4, 526 - bob);
    ctx.lineTo(cx + 76, 360 - bob);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (opts.hasFlashlight) {
    ctx.fillStyle = "#181D26";
    ctx.fillRect(cx + 146, 392 - bob, 52, 22);
    ctx.strokeRect(cx + 146, 392 - bob, 52, 22);
    ctx.fillStyle = "#FFE6A8";
    ctx.fillRect(cx + 194, 390 - bob, 10, 26);
  }

  // Hanging headphones collar silhouette on upper back
  ctx.strokeStyle = "#151922";
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(cx, 294 - bob, 52, 0.2, Math.PI - 0.2);
  ctx.stroke();

  // Neck, jacket collar & sculpted back-of-head hair silhouette with subtle ear hints
  ctx.fillStyle = p.skinShade;
  ctx.fillRect(cx - 26, 240 - bob, 52, 56);
  ctx.fillStyle = p.jacketShade;
  ctx.beginPath();
  ctx.moveTo(cx - 64, 294 - bob);
  ctx.quadraticCurveTo(cx, 272 - bob, cx + 64, 294 - bob);
  ctx.lineTo(cx + 52, 326 - bob);
  ctx.quadraticCurveTo(cx, 310 - bob, cx - 52, 326 - bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Subtle ear edges
  ctx.fillStyle = p.skinShade;
  ctx.beginPath();
  ctx.ellipse(cx - 63, 198 - bob, 10, 19, -0.1, 0, Math.PI * 2);
  ctx.ellipse(cx + 63, 198 - bob, 10, 19, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Organic swept hair contour (not a bare circle)
  ctx.fillStyle = p.hair;
  ctx.beginPath();
  ctx.moveTo(cx - 56, 232 - bob);
  ctx.quadraticCurveTo(cx - 72, 184 - bob, cx - 64, 142 - bob);
  ctx.quadraticCurveTo(cx - 46, 104 - bob, cx - 4, 100 - bob);
  ctx.quadraticCurveTo(cx + 50, 102 - bob, cx + 66, 144 - bob);
  ctx.quadraticCurveTo(cx + 72, 188 - bob, cx + 52, 232 - bob);
  ctx.lineTo(cx + 30, 248 - bob);
  ctx.lineTo(cx + 10, 242 - bob);
  ctx.lineTo(cx - 8, 250 - bob);
  ctx.lineTo(cx - 32, 244 - bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Soft swept hair specular ribbon + right rim light
  ctx.fillStyle = p.hairSpec;
  ctx.beginPath();
  ctx.moveTo(cx - 28, 122 - bob);
  ctx.quadraticCurveTo(cx + 16, 114 - bob, cx + 44, 142 - bob);
  ctx.lineTo(cx + 28, 150 - bob);
  ctx.quadraticCurveTo(cx + 6, 130 - bob, cx - 22, 136 - bob);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = p.rim;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(cx + 26, 110 - bob);
  ctx.quadraticCurveTo(cx + 66, 138 - bob, cx + 56, 218 - bob);
  ctx.stroke();
};

/** Security guard Pak Darso (56) holding phone handset inside foggy gatehouse (Part 2). */
export const drawPakDarsoBooth = (
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  sec: number,
) => {
  ctx.clearRect(0, 0, W, H);
  const cx = W * 0.5;
  const hy = H * 0.36 + Math.sin(sec * 1.5) * 3;
  const p: CharPalette = {
    skin: "#BC8C6A",
    skinShade: "#825A42",
    skinDeep: "#523526",
    jacket: "#1F304A",
    jacketShade: "#121D2E",
    tee: "#C6CDD6",
    pants: "#131A26",
    hair: "#363D49",
    hairSpec: "#8691A3",
    rim: "#F5B868",
    ink: "#0E121B",
    chin: "#080B12",
    phoneAccent: "#E5B454",
  };

  // Navy security uniform shoulders
  ink(ctx, p.ink, 6.5);
  ctx.fillStyle = p.jacket;
  ctx.beginPath();
  ctx.moveTo(cx - 242, H - 10);
  ctx.lineTo(cx - 222, hy + 236);
  ctx.quadraticCurveTo(cx - 196, hy + 162, cx - 70, hy + 148);
  ctx.lineTo(cx + 70, hy + 148);
  ctx.quadraticCurveTo(cx + 196, hy + 162, cx + 222, hy + 236);
  ctx.lineTo(cx + 242, H - 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Epaulettes & simple generic badge bar
  ctx.fillStyle = "#101928";
  ctx.fillRect(cx - 172, hy + 158, 76, 18);
  ctx.fillRect(cx + 96, hy + 158, 76, 18);
  ctx.fillStyle = "#D4AF5A";
  ctx.fillRect(cx + 88, hy + 260, 56, 20);
  ctx.strokeRect(cx + 88, hy + 260, 56, 20);

  // Pale shirt collar
  ctx.fillStyle = p.tee;
  ctx.beginPath();
  ctx.moveTo(cx - 56, hy + 146);
  ctx.lineTo(cx + 56, hy + 146);
  ctx.lineTo(cx, hy + 252);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head + calm expression
  drawEditorialFace(ctx, cx, hy, p, {
    expr: "calm_host",
    blink: computeBlink(sec, 1.8),
    lookX: -0.25,
    gaunt: true,
    rimSide: -1,
  });

  // Tidy greying moustache
  ctx.fillStyle = "#4A5260";
  ctx.beginPath();
  ctx.moveTo(cx - 32, hy + 52);
  ctx.quadraticCurveTo(cx, hy + 42, cx + 32, hy + 52);
  ctx.lineTo(cx + 26, hy + 60);
  ctx.lineTo(cx - 26, hy + 60);
  ctx.closePath();
  ctx.fill();

  // Security peaked cap
  ctx.fillStyle = "#17253A";
  ctx.beginPath();
  ctx.moveTo(cx - 108, hy - 68);
  ctx.quadraticCurveTo(cx, hy - 178, cx + 108, hy - 68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#0B111C";
  ctx.beginPath();
  ctx.ellipse(cx, hy - 66, 114, 22, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#D4AF5A";
  ctx.fillRect(cx - 102, hy - 78, 204, 10);

  // Landline handset pressed to right ear
  ctx.fillStyle = "#161B22";
  ctx.beginPath();
  ctx.roundRect(cx + 76, hy - 22, 46, 160, 18);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.roundRect(cx + 96, hy + 42, 44, 62, 12);
  ctx.fill();
  ctx.stroke();
};

/** Hand close-up editorial insert: steel deadbolt lock / door handle / AUTO play button. */
export const drawHandLockInsert = (
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: { mode: "lock_bolt" | "auto_button" | "pound_glass"; t: number; locked?: boolean; theme: RadioLightTheme },
) => {
  ctx.clearRect(0, 0, W, H);
  const p = PAL[opts.theme];
  ink(ctx, p.ink, 6.5);

  if (opts.mode === "lock_bolt") {
    // Steel door frame & heavy sliding deadbolt
    ctx.fillStyle = "#262F3D";
    ctx.fillRect(60, 180, W - 120, 440);
    ctx.strokeRect(60, 180, W - 120, 440);
    // Keep plate on left
    ctx.fillStyle = "#485466";
    ctx.fillRect(110, 326, 94, 148);
    ctx.strokeRect(110, 326, 94, 148);
    // Sliding bolt bar
    const slide = opts.locked ? -96 : 0;
    const curSlide = slide * Math.min(1, Math.max(0, opts.t));
    ctx.fillStyle = "#B8C4D4";
    ctx.fillRect(220 + curSlide, 364, 224, 72);
    ctx.strokeRect(220 + curSlide, 364, 224, 72);
    // Thumb knob
    ctx.fillStyle = "#E53946";
    ctx.beginPath();
    ctx.arc(392 + curSlide, 400, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Status stamp
    ctx.fillStyle = opts.locked && opts.t > 0.6 ? "#FF5765" : "#F5CB4C";
    ctx.font = "900 42px 'Bahnschrift', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(opts.locked && opts.t > 0.6 ? "TERKUNCI" : "GRENDEL STUDIO", W / 2, 260);
    // Inked hand pushing knob
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.roundRect(384 + curSlide, 386, 150, 118, 28);
    ctx.fill();
    ctx.stroke();
  } else if (opts.mode === "auto_button") {
    // Auto-DJ 3-minute song deck button
    ctx.fillStyle = "#1E2633";
    ctx.fillRect(68, 170, W - 136, 460);
    ctx.strokeRect(68, 170, W - 136, 460);
    ctx.fillStyle = "#09131D";
    ctx.fillRect(108, 220, W - 216, 146);
    ctx.strokeStyle = "#F5CB4C";
    ctx.lineWidth = 4;
    ctx.strokeRect(108, 220, W - 216, 146);
    ctx.fillStyle = "#FFE28A";
    ctx.textAlign = "center";
    ctx.font = "900 66px 'Consolas', monospace";
    ctx.fillText(opts.t > 0.45 ? "02:59" : "03:00", W / 2, 304);
    ctx.font = "800 24px 'Bahnschrift', sans-serif";
    ctx.fillText("LAGU OTOMATIS · STUDIO 1", W / 2, 344);
    // Illuminated button
    const pressed = opts.t > 0.45;
    ctx.fillStyle = pressed ? "#34D399" : "#D9444B";
    ink(ctx, p.ink, 6);
    ctx.fillRect(172, 426, W - 344, 126);
    ctx.strokeRect(172, 426, W - 344, 126);
    ctx.fillStyle = "#0B111A";
    ctx.font = "900 42px 'Bahnschrift', sans-serif";
    ctx.fillText(pressed ? "AUTO ON" : "AUTO PLAY", W / 2, 502);
    // Finger tapping down
    const fy = 610 - Math.sin(Math.min(1, opts.t) * Math.PI) * 90;
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.roundRect(W / 2 - 36, fy, 72, 180, 26);
    ctx.fill();
    ctx.stroke();
  } else {
    // Open palm pressing desperately against fogged studio glass (Part 6)
    const cg = ctx.createRadialGradient(W / 2, H / 2, 24, W / 2, H / 2, 230);
    cg.addColorStop(0, "rgba(215, 232, 246, 0.42)");
    cg.addColorStop(1, "rgba(215, 232, 246, 0)");
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, W, H);
    const hit = Math.sin(opts.t * Math.PI * 6) * 10;
    ctx.save();
    ctx.translate(W / 2 + hit, H / 2 + 48);
    ctx.scale(0.82, 0.82);
    ink(ctx, p.ink, 5.0);
    ctx.fillStyle = p.skinShade;
    ctx.beginPath();
    ctx.roundRect(-78, -36, 156, 156, 36);
    ctx.fill();
    ctx.stroke();
    // Fingers pressed upward
    const fx = [-62, -20, 20, 60];
    const fh = [114, 138, 128, 98];
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.roundRect(fx[i] - 16, -28 - fh[i], 32, fh[i] + 12, 15);
      ctx.fill();
      ctx.stroke();
    }
    // Thumb
    ctx.beginPath();
    ctx.roundRect(-120, 18, 56, 34, 15);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
};
