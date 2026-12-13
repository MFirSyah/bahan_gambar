/**
 * Organic Editorial Adult 2D Character Art (600x1000 procedural canvases, NOINK layer)
 * Episode: "Misteri Pria Somerton" (ep012_pria_somerton_1948) — Full Visual Rebuild
 *
 * Style: Moody Editorial 2D-on-3D (~5.1 head heights, crisp dark ink #10131C,
 *        two-tone sculpted cel shading, solid dark under-chin occlusion wedge,
 *        organic Bezier shoulders/elbows/wrists/hips/thighs/knees/calves,
 *        complete bilateral arms & structured editorial hands with thumbs/fingers,
 *        subtle directional rim highlight isolated strictly via save/restore).
 */

export type SomertonCharTheme =
  | "dawn_slate"
  | "amber_station"
  | "lab_neutral"
  | "night_street"
  | "cyan_dna";

interface CharPalette {
  skin: string;
  skinShade: string;
  skinDeep: string;
  suit: string;
  suitShade: string;
  suitLight: string;
  shirt: string;
  shirtShade: string;
  tie: string;
  coat: string;
  coatShade: string;
  coatLight: string;
  hair: string;
  hairSpec: string;
  rim: string;
  ink: string;
  chin: string;
  brass: string;
}

const CHAR_PALETTES: Record<SomertonCharTheme, CharPalette> = {
  dawn_slate: {
    skin: "#C9AA96",
    skinShade: "#8F7364",
    skinDeep: "#5A443C",
    suit: "#49433E",
    suitShade: "#2A2625",
    suitLight: "#5E5751",
    shirt: "#E2DDD2",
    shirtShade: "#B9B2A5",
    tie: "#422731",
    coat: "#2C3645",
    coatShade: "#19202B",
    coatLight: "#3C495C",
    hair: "#362C27",
    hairSpec: "#584A42",
    rim: "#9DC8EB",
    ink: "#10131C",
    chin: "#070910",
    brass: "#D8B35B",
  },
  amber_station: {
    skin: "#D9B290",
    skinShade: "#9C7356",
    skinDeep: "#604230",
    suit: "#4E4339",
    suitShade: "#2D251F",
    suitLight: "#65574B",
    shirt: "#ECE4D5",
    shirtShade: "#C5B9A5",
    tie: "#522A27",
    coat: "#3B342D",
    coatShade: "#221D19",
    coatLight: "#4E453C",
    hair: "#2E2520",
    hairSpec: "#52443A",
    rim: "#F5C26B",
    ink: "#11100E",
    chin: "#080706",
    brass: "#E7BD5F",
  },
  lab_neutral: {
    skin: "#D4B39A",
    skinShade: "#987761",
    skinDeep: "#5E4536",
    suit: "#3D444E",
    suitShade: "#232830",
    suitLight: "#505966",
    shirt: "#EEECE4",
    shirtShade: "#C8C5BA",
    tie: "#5E2B2E",
    coat: "#DDD7C9",
    coatShade: "#ABA495",
    coatLight: "#EEE9DE",
    hair: "#D4D8DD",
    hairSpec: "#EEF2F6",
    rim: "#F2D17B",
    ink: "#12151C",
    chin: "#090B10",
    brass: "#DAB55B",
  },
  night_street: {
    skin: "#C2A490",
    skinShade: "#81695C",
    skinDeep: "#4E3D37",
    suit: "#393E4A",
    suitShade: "#20242E",
    suitLight: "#4C5362",
    shirt: "#DAD8D0",
    shirtShade: "#B0AEA6",
    tie: "#352E3C",
    coat: "#2C394A",
    coatShade: "#18212C",
    coatLight: "#3C4D63",
    hair: "#2A2523",
    hairSpec: "#4B4440",
    rim: "#8CC8EE",
    ink: "#0C1018",
    chin: "#06080E",
    brass: "#D5B15E",
  },
  cyan_dna: {
    skin: "#C0D2DC",
    skinShade: "#7B92A1",
    skinDeep: "#465D6C",
    suit: "#28394A",
    suitShade: "#15212D",
    suitLight: "#395066",
    shirt: "#DDEFF6",
    shirtShade: "#A7C5D2",
    tie: "#1D3B4C",
    coat: "#D2E7F0",
    coatShade: "#92B4C2",
    coatLight: "#E8F5FA",
    hair: "#202A34",
    hairSpec: "#485E70",
    rim: "#6CE6FF",
    ink: "#091119",
    chin: "#04090F",
    brass: "#7ED9EE",
  },
};

const setInk = (ctx: CanvasRenderingContext2D, col: string, w: number) => {
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
};

function computeBlink(sec: number, offset = 0): number {
  const period = 4.6;
  const t = (sec + offset) % period;
  if (t > 4.38 && t < 4.54) {
    return Math.sin(((t - 4.38) / 0.16) * Math.PI);
  }
  return 0;
}

// ---------------------------------------------------------------------------
// Organic Anatomical Primitives (guaranteed ink hygiene via save/restore)
// ---------------------------------------------------------------------------

/**
 * Draws a continuous, smooth, single-contour organic two-segment limb
 * (shoulder -> elbow -> wrist OR hip -> knee -> ankle) with tapered muscle/fabric volume,
 * smooth rounded joint inflection, cel-shaded underside, and subtle cloth crease.
 * Eliminates disconnected segments, sharp polygonal elbows/knees, and boxy limbs.
 */
function drawOrganicLimb(
  ctx: CanvasRenderingContext2D,
  opts: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    w0: number; // proximal width (shoulder / hip)
    w1: number; // joint width (elbow / knee)
    w2: number; // distal width (wrist / ankle cuff)
    fill: string;
    shade: string;
    ink: string;
    inkWidth?: number;
    cuffColor?: string;
    cuffShirtColor?: string;
    rimColor?: string;
    rimSide?: 1 | -1; // +1 = positive normal side, -1 = negative normal side
    foldHint?: boolean;
    /** Optional smooth deltoid shoulder cap integration for foreground arms ("L" = viewer-left outer, "R" = viewer-right outer) */
    shoulderOuter?: "L" | "R";
  },
) {
  const {
    x0,
    y0,
    x1,
    y1,
    x2,
    y2,
    w0,
    w1,
    w2,
    fill,
    shade,
    ink,
    inkWidth = 4.8,
    cuffColor,
    cuffShirtColor,
    rimColor,
    rimSide = 1,
    foldHint = true,
    shoulderOuter,
  } = opts;

  const a01 = Math.atan2(y1 - y0, x1 - x0);
  const a12 = Math.atan2(y2 - y1, x2 - x1);
  const n0x = -Math.sin(a01);
  const n0y = Math.cos(a01);
  const n2x = -Math.sin(a12);
  const n2y = Math.cos(a12);

  // Smooth bisector normal at the middle joint (elbow / knee)
  let bx = n0x + n2x;
  let by = n0y + n2y;
  const blen = Math.hypot(bx, by);
  if (blen < 1e-4) {
    bx = n0x;
    by = n0y;
  } else {
    bx /= blen;
    by /= blen;
  }
  // Prevent miter pinching on sharp bends
  const dot = Math.max(0.45, bx * n0x + by * n0y);
  const jointScale = Math.min(1.22, 1 / dot);

  const r0 = w0 * 0.5;
  const r1 = w1 * 0.5 * jointScale;
  const r2 = w2 * 0.5;

  // Midpoint organic bulge control offsets (bicep / thigh & forearm / calf)
  const m01x = (x0 + x1) * 0.5;
  const m01y = (y0 + y1) * 0.5;
  const m12x = (x1 + x2) * 0.5;
  const m12y = (y1 + y2) * 0.5;
  const bulge01 = (r0 + r1) * 0.54;
  const bulge12 = (r1 + r2) * 0.53;

  const p0L = [x0 + n0x * r0, y0 + n0y * r0];
  const p0R = [x0 - n0x * r0, y0 - n0y * r0];
  const p1L = [x1 + bx * r1, y1 + by * r1];
  const p1R = [x1 - bx * r1, y1 - by * r1];
  const p2L = [x2 + n2x * r2, y2 + n2y * r2];
  const p2R = [x2 - n2x * r2, y2 - n2y * r2];

  const c01L = [m01x + n0x * bulge01, m01y + n0y * bulge01];
  const c01R = [m01x - n0x * bulge01, m01y - n0y * bulge01];
  const c12L = [m12x + n2x * bulge12, m12y + n2y * bulge12];
  const c12R = [m12x - n2x * bulge12, m12y - n2y * bulge12];

  const buildPath = () => {
    ctx.beginPath();
    // True C1 tangent-continuous semicircular deltoid/hip ball cap (ZERO boxy shoulder notches!)
    ctx.moveTo(p0L[0], p0L[1]);
    ctx.quadraticCurveTo(c01L[0], c01L[1], p1L[0], p1L[1]);
    ctx.quadraticCurveTo(c12L[0], c12L[1], p2L[0], p2L[1]);
    ctx.lineTo(p2R[0], p2R[1]);
    ctx.quadraticCurveTo(c12R[0], c12R[1], p1R[0], p1R[1]);
    ctx.quadraticCurveTo(c01R[0], c01R[1], p0R[0], p0R[1]);
    ctx.arc(x0, y0, r0, a01 - Math.PI / 2, a01 + Math.PI / 2, true);
    ctx.closePath();
  };

  // Helper to evaluate a point at parameter t on a quadratic Bézier (P0 -> C -> P1)
  const quadPt = (pA: number[], c: number[], pB: number[], t: number): [number, number] => {
    const mt = 1 - t;
    return [
      mt * mt * pA[0] + 2 * mt * t * c[0] + t * t * pB[0],
      mt * mt * pA[1] + 2 * mt * t * c[1] + t * t * pB[1],
    ];
  };
  const quadSubCtrl = (c: number[], pB: number[], t: number): [number, number] => [
    c[0] + (pB[0] - c[0]) * t,
    c[1] + (pB[1] - c[1]) * t,
  ];

  ctx.save();
  // Base fill
  ctx.fillStyle = fill;
  buildPath();
  ctx.fill();

  // Clipped two-tone cel shade + subtle rim edge
  ctx.save();
  buildPath();
  ctx.clip();

  // Shaded half opposite rimSide
  const shSign = -rimSide;
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x2 + shSign * n2x * (r2 * 1.4), y2 + shSign * n2y * (r2 * 1.4));
  ctx.lineTo(x1 + shSign * bx * (r1 * 1.4), y1 + shSign * by * (r1 * 1.4));
  ctx.lineTo(x0 + shSign * n0x * (r0 * 1.4), y0 + shSign * n0y * (r0 * 1.4));
  ctx.closePath();
  ctx.fill();

  if (rimColor) {
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 4.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    if (rimSide > 0) {
      ctx.moveTo(p0L[0], p0L[1]);
      ctx.quadraticCurveTo(c01L[0], c01L[1], p1L[0], p1L[1]);
      ctx.quadraticCurveTo(c12L[0], c12L[1], p2L[0], p2L[1]);
    } else {
      ctx.moveTo(p0R[0], p0R[1]);
      ctx.quadraticCurveTo(c01R[0], c01R[1], p1R[0], p1R[1]);
      ctx.quadraticCurveTo(c12R[0], c12R[1], p2R[0], p2R[1]);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Stroke outer/inner contours + cuff cleanly:
  // When shoulderOuter is set, wrap the outer ink smoothly around the rounded deltoid dome
  // and tuck the inner armpit line cleanly into the torso (ZERO sharp corner step!).
  setInk(ctx, ink, inkWidth);
  ctx.beginPath();
  if (shoulderOuter === "L") {
    // Outer deltoid dome wraps smoothly from upper shoulder slope -> left -> elbow -> cuff -> armpit
    ctx.arc(x0, y0, r0, a01 + Math.PI * 1.12, a01 + Math.PI / 2, true);
    ctx.quadraticCurveTo(c01L[0], c01L[1], p1L[0], p1L[1]);
    ctx.quadraticCurveTo(c12L[0], c12L[1], p2L[0], p2L[1]);
    ctx.lineTo(p2R[0], p2R[1]);
    ctx.quadraticCurveTo(c12R[0], c12R[1], p1R[0], p1R[1]);
    const pitT = 0.28;
    const pitEnd = quadPt(p0R, c01R, p1R, pitT);
    const pitCtrl = quadSubCtrl(c01R, p1R, pitT);
    ctx.quadraticCurveTo(pitCtrl[0], pitCtrl[1], pitEnd[0], pitEnd[1]);
  } else if (shoulderOuter === "R") {
    // Inner armpit starts cleanly tucked inside chest -> cuff -> outer elbow -> wraps smoothly around R deltoid dome
    const pitT = 0.28;
    const pitStart = quadPt(p0L, c01L, p1L, pitT);
    const pitCtrl = quadSubCtrl(c01L, p1L, pitT);
    ctx.moveTo(pitStart[0], pitStart[1]);
    ctx.quadraticCurveTo(pitCtrl[0], pitCtrl[1], p1L[0], p1L[1]);
    ctx.quadraticCurveTo(c12L[0], c12L[1], p2L[0], p2L[1]);
    ctx.lineTo(p2R[0], p2R[1]);
    ctx.quadraticCurveTo(c12R[0], c12R[1], p1R[0], p1R[1]);
    ctx.quadraticCurveTo(c01R[0], c01R[1], p0R[0], p0R[1]);
    ctx.arc(x0, y0, r0, a01 - Math.PI / 2, a01 - Math.PI * 1.12, true);
  } else {
    ctx.moveTo(p0L[0], p0L[1]);
    ctx.quadraticCurveTo(c01L[0], c01L[1], p1L[0], p1L[1]);
    ctx.quadraticCurveTo(c12L[0], c12L[1], p2L[0], p2L[1]);
    ctx.lineTo(p2R[0], p2R[1]);
    ctx.quadraticCurveTo(c12R[0], c12R[1], p1R[0], p1R[1]);
    ctx.quadraticCurveTo(c01R[0], c01R[1], p0R[0], p0R[1]);
  }
  ctx.stroke();

  // Subtle fabric fold tick at inner elbow/knee bend
  if (foldHint) {
    setInk(ctx, ink, Math.max(2.2, inkWidth * 0.55));
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.moveTo(x1 - bx * (r1 * 0.25), y1 - by * (r1 * 0.25));
    ctx.lineTo(x1 + bx * (r1 * 0.35), y1 + by * (r1 * 0.35));
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Optional tailored sleeve cuff / peeking shirt cuff
  if (cuffShirtColor) {
    const ux = Math.cos(a12);
    const uy = Math.sin(a12);
    ctx.fillStyle = cuffShirtColor;
    setInk(ctx, ink, 3.2);
    ctx.beginPath();
    ctx.moveTo(p2L[0] - n2x * 3, p2L[1] - n2y * 3);
    ctx.lineTo(p2L[0] - n2x * 3 + ux * 9, p2L[1] - n2y * 3 + uy * 9);
    ctx.lineTo(p2R[0] + n2x * 3 + ux * 9, p2R[1] + n2y * 3 + uy * 9);
    ctx.lineTo(p2R[0] + n2x * 3, p2R[1] + n2y * 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  if (cuffColor) {
    const ux = Math.cos(a12);
    const uy = Math.sin(a12);
    setInk(ctx, cuffColor, 4.2);
    ctx.beginPath();
    ctx.moveTo(p2L[0] - ux * 10, p2L[1] - uy * 10);
    ctx.lineTo(p2R[0] - ux * 10, p2R[1] - uy * 10);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws a sculpted editorial human hand (wrist taper -> palm -> thumb -> curved fingers)
 * so hands are ALWAYS organic, anatomically intact, and expressive — never floating ovals.
 */
function drawEditorialHand(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    angle: number;
    scale?: number;
    pose: "relaxed" | "grip" | "hold_book" | "open_reach";
    flipY?: boolean;
    skin: string;
    skinShade: string;
    ink: string;
  },
) {
  const { x, y, angle, scale = 1, pose, flipY = false, skin, skinShade, ink } = opts;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (flipY) ctx.scale(1, -1);
  ctx.scale(scale, scale);
  setInk(ctx, ink, 3.8);

  if (pose === "grip") {
    // Palm + wrapped knuckles gripping flashlight / magnifier handle
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-10, -13);
    ctx.quadraticCurveTo(6, -18, 22, -14);
    ctx.quadraticCurveTo(32, -8, 30, 8);
    ctx.quadraticCurveTo(26, 19, 8, 17);
    ctx.quadraticCurveTo(-8, 16, -12, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Shaded lower palm
    ctx.fillStyle = skinShade;
    ctx.beginPath();
    ctx.moveTo(-6, 4);
    ctx.quadraticCurveTo(10, 8, 28, 4);
    ctx.quadraticCurveTo(24, 17, 6, 15);
    ctx.quadraticCurveTo(-8, 14, -10, 6);
    ctx.closePath();
    ctx.fill();

    // Curled finger separation seams
    setInk(ctx, ink, 2.5);
    for (const fy of [-6, 1, 8]) {
      ctx.beginPath();
      ctx.moveTo(14, fy);
      ctx.lineTo(27, fy + 1);
      ctx.stroke();
    }
    // Opposable thumb wrapping over top
    setInk(ctx, ink, 3.6);
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-4, -11);
    ctx.quadraticCurveTo(6, -24, 21, -19);
    ctx.quadraticCurveTo(26, -14, 18, -8);
    ctx.quadraticCurveTo(6, -6, -4, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (pose === "hold_book") {
    // Supporting palm underneath + thumb pressed cleanly onto front edge
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-12, -10);
    ctx.quadraticCurveTo(4, -16, 26, -12);
    ctx.quadraticCurveTo(36, -6, 34, 6);
    ctx.quadraticCurveTo(28, 16, 6, 15);
    ctx.quadraticCurveTo(-10, 14, -12, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Finger contour ticks
    setInk(ctx, ink, 2.4);
    ctx.beginPath();
    ctx.moveTo(18, -3);
    ctx.lineTo(32, -2);
    ctx.moveTo(17, 4);
    ctx.lineTo(30, 5);
    ctx.stroke();

    // Upper thumb clamping book spine
    setInk(ctx, ink, 3.5);
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-4, -9);
    ctx.quadraticCurveTo(10, -22, 24, -15);
    ctx.quadraticCurveTo(26, -9, 15, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (pose === "open_reach") {
    // Open welcoming/receiving editorial hand with tapered fingers & thumb
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-12, -10);
    ctx.quadraticCurveTo(2, -17, 16, -22); // thumb out
    ctx.quadraticCurveTo(22, -22, 18, -12);
    ctx.lineTo(34, -12); // index tip
    ctx.quadraticCurveTo(40, -9, 36, -3);
    ctx.lineTo(39, -1); // middle tip
    ctx.quadraticCurveTo(41, 4, 34, 6);
    ctx.lineTo(31, 11); // ring/pinky contour
    ctx.quadraticCurveTo(20, 17, 4, 15);
    ctx.quadraticCurveTo(-10, 14, -12, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    setInk(ctx, ink, 2.2);
    ctx.beginPath();
    ctx.moveTo(16, -4);
    ctx.lineTo(33, -4);
    ctx.moveTo(16, 3);
    ctx.lineTo(31, 4);
    ctx.stroke();
  } else {
    // Relaxed natural hand resting at side or lap
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-10, -11);
    ctx.quadraticCurveTo(8, -16, 26, -10);
    ctx.quadraticCurveTo(36, -4, 34, 6);
    ctx.quadraticCurveTo(28, 16, 12, 16);
    ctx.quadraticCurveTo(-6, 16, -12, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Soft thumb fold & relaxed finger lines
    ctx.fillStyle = skinShade;
    ctx.beginPath();
    ctx.moveTo(8, 3);
    ctx.quadraticCurveTo(22, 5, 32, 3);
    ctx.quadraticCurveTo(26, 15, 10, 14);
    ctx.closePath();
    ctx.fill();

    setInk(ctx, ink, 2.3);
    ctx.beginPath();
    ctx.moveTo(16, -5);
    ctx.quadraticCurveTo(24, -4, 31, -2);
    ctx.moveTo(15, 2);
    ctx.quadraticCurveTo(23, 3, 30, 5);
    ctx.moveTo(2, -11);
    ctx.quadraticCurveTo(10, -18, 19, -12);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws a polished 1948 Oxford leather dress shoe (fully isolated via save/restore
 * so rim sheen NEVER leaks into subsequent outlines).
 */
function drawDressShoe(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: 1 | -1,
  pal: CharPalette,
  tilt = 0,
  scale = 1,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(dir * scale, scale);

  // Upper leather vamp & sculpted rounded toe
  ctx.fillStyle = "#1D1918";
  ctx.beginPath();
  ctx.moveTo(-28, -18);
  ctx.lineTo(8, -16);
  ctx.quadraticCurveTo(34, -12, 52, 0);
  ctx.quadraticCurveTo(58, 7, 50, 14);
  ctx.lineTo(-30, 14);
  ctx.quadraticCurveTo(-34, 0, -28, -18);
  ctx.closePath();
  ctx.fill();
  setInk(ctx, pal.ink, 4.5);
  ctx.stroke();

  // Stacked leather heel & sole edge
  ctx.fillStyle = "#0F0D0D";
  ctx.beginPath();
  ctx.moveTo(-30, 11);
  ctx.lineTo(50, 11);
  ctx.lineTo(48, 19);
  ctx.lineTo(-8, 19);
  ctx.lineTo(-10, 21);
  ctx.lineTo(-30, 21);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Polished toe cap seam + subtle directional sheen (isolated!)
  ctx.strokeStyle = pal.rim;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(6, -9);
  ctx.quadraticCurveTo(28, -6, 42, 3);
  ctx.stroke();

  ctx.restore();
}

/**
 * Shared sculptural adult editorial head & neck builder.
 * Gives every character coherent human skull volume, neck-to-collar taper,
 * ears, cheekbone planes, under-chin shadow wedge, and clean facial features.
 */
function drawEditorialNeckAndHead(
  ctx: CanvasRenderingContext2D,
  opts: {
    cx: number;
    cy: number;
    scale?: number;
    tilt?: number;
    pal: CharPalette;
    rimSide?: 1 | -1;
    facing?: "front" | "three_quarter_right";
    jawSharpness?: number;
  },
) {
  const {
    cx,
    cy,
    scale = 1,
    tilt = 0,
    pal,
    rimSide = -1,
    facing = "front",
  } = opts;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Organic tapered neck merging seamlessly into collar/trapezius
  setInk(ctx, pal.ink, 5);
  ctx.fillStyle = pal.skinShade;
  ctx.beginPath();
  ctx.moveTo(-34, 58);
  ctx.quadraticCurveTo(-30, 96, -42, 126);
  ctx.lineTo(42, 126);
  ctx.quadraticCurveTo(30, 96, 34, 58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Signature Moody Editorial solid dark under-chin occlusion wedge
  ctx.fillStyle = pal.chin;
  ctx.beginPath();
  ctx.moveTo(-36, 62);
  ctx.lineTo(36, 62);
  ctx.lineTo(18, 102);
  ctx.lineTo(-20, 98);
  ctx.closePath();
  ctx.fill();

  ctx.rotate(tilt);

  // Anatomical ears
  setInk(ctx, pal.ink, 4.5);
  if (facing === "front") {
    for (const s of [-1, 1] as const) {
      ctx.fillStyle = s === rimSide ? pal.skin : pal.skinShade;
      ctx.beginPath();
      ctx.ellipse(s * 66, 6, 12, 22, s * -0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Subtle inner ear helix line
      setInk(ctx, pal.ink, 2.2);
      ctx.beginPath();
      ctx.arc(s * 65, 6, 6, s > 0 ? -1.1 : Math.PI - 1.1, s > 0 ? 1.1 : Math.PI + 1.1);
      ctx.stroke();
      setInk(ctx, pal.ink, 4.5);
    }
  } else {
    // 3/4 view facing right: prominent left ear
    ctx.fillStyle = rimSide < 0 ? pal.skin : pal.skinShade;
    ctx.beginPath();
    ctx.ellipse(-56, 8, 13, 22, 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    setInk(ctx, pal.ink, 2.2);
    ctx.beginPath();
    ctx.arc(-55, 8, 6, Math.PI - 1.0, Math.PI + 1.0);
    ctx.stroke();
  }

  // Sculpted adult editorial head silhouette (NO egg oval!)
  const buildHeadPath = () => {
    ctx.beginPath();
    if (facing === "front") {
      ctx.moveTo(-64, -28);
      ctx.quadraticCurveTo(-66, -86, 0, -90);
      ctx.quadraticCurveTo(66, -86, 64, -28);
      ctx.lineTo(59, 26);
      ctx.lineTo(36, 66);
      ctx.quadraticCurveTo(0, 82, -36, 66);
      ctx.lineTo(-59, 26);
      ctx.closePath();
    } else {
      // 3/4 adult profile facing right: brow prominence, cheekbone, crisp jaw
      ctx.moveTo(-58, -32);
      ctx.quadraticCurveTo(-58, -88, 2, -90);
      ctx.quadraticCurveTo(58, -86, 60, -24);
      ctx.quadraticCurveTo(64, 4, 58, 28);
      ctx.lineTo(44, 62);
      ctx.quadraticCurveTo(16, 79, -18, 70);
      ctx.lineTo(-48, 42);
      ctx.quadraticCurveTo(-58, 12, -58, -32);
      ctx.closePath();
    }
  };

  ctx.fillStyle = pal.skin;
  buildHeadPath();
  ctx.fill();

  // Clipped two-tone sculpted facial planes + subtle cheekbone hollow + directional rim
  ctx.save();
  buildHeadPath();
  ctx.clip();

  const shDir = -rimSide;
  ctx.fillStyle = pal.skinShade;
  ctx.beginPath();
  ctx.moveTo(shDir * 85, -105);
  ctx.lineTo(shDir * 8, -105);
  ctx.lineTo(shDir * 14, -16);
  ctx.lineTo(shDir * 4, 34);
  ctx.lineTo(shDir * 24, 92);
  ctx.lineTo(shDir * 85, 92);
  ctx.closePath();
  ctx.fill();

  // Subtle angular cheekbone plane on lit side
  ctx.fillStyle = pal.skinShade;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.moveTo(rimSide * 56, 10);
  ctx.lineTo(rimSide * 30, 26);
  ctx.lineTo(rimSide * 38, 48);
  ctx.lineTo(rimSide * 58, 36);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Clean directional rim highlight strictly along lit jaw/cheek contour
  ctx.strokeStyle = pal.rim;
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  if (facing === "front") {
    ctx.moveTo(rimSide * 61, -34);
    ctx.lineTo(rimSide * 57, 24);
    ctx.lineTo(rimSide * 34, 63);
  } else if (rimSide > 0) {
    ctx.moveTo(57, -24);
    ctx.quadraticCurveTo(60, 4, 55, 26);
    ctx.lineTo(42, 60);
  } else {
    ctx.moveTo(-55, -28);
    ctx.quadraticCurveTo(-55, 10, -45, 40);
    ctx.lineTo(-18, 67);
  }
  ctx.stroke();
  ctx.restore();

  // Clean crisp dark ink head outline
  setInk(ctx, pal.ink, 5.2);
  buildHeadPath();
  ctx.stroke();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 1. The Somerton Man / Carl "Charles" Webb (1948 Editorial Reconstruction)
//    Used in: S01, S02, S03 (seated_seawall), S25 (closeup_shadow), standing
// ---------------------------------------------------------------------------
export function drawSomertonMan(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: {
    theme: SomertonCharTheme;
    pose: "seated_seawall" | "standing" | "closeup_shadow";
    sec: number;
    shadowSweep?: number;
  },
) {
  ctx.clearRect(0, 0, W, H);
  const pal = CHAR_PALETTES[opts.theme];
  const breathe = Math.sin(opts.sec * 0.9) * 1.1;

  if (opts.pose === "closeup_shadow") {
    const cx = W * 0.5;
    const cy = H * 0.44;
    const sweep = opts.shadowSweep ?? 0.45;

    ctx.save();
    // 1. Broad tailored 1948 wool suit shoulders & curved upper arms
    const buildShoulders = () => {
      ctx.beginPath();
      ctx.moveTo(cx - 265, H * 1.0);
      ctx.quadraticCurveTo(cx - 252, cy + 250, cx - 222, cy + 195);
      ctx.quadraticCurveTo(cx - 190, cy + 148, cx - 86, cy + 132);
      ctx.lineTo(cx + 86, cy + 132);
      ctx.quadraticCurveTo(cx + 190, cy + 148, cx + 222, cy + 195);
      ctx.quadraticCurveTo(cx + 252, cy + 250, cx + 265, H * 1.0);
      ctx.closePath();
    };
    ctx.fillStyle = pal.suit;
    buildShoulders();
    ctx.fill();

    ctx.save();
    buildShoulders();
    ctx.clip();
    // Soft twilight cel shading on right shoulder & arm sleeve seam
    ctx.fillStyle = pal.suitShade;
    ctx.fillRect(cx - 10, cy + 120, 300, H);
    // Subtle wool weave diagonal lines
    ctx.strokeStyle = "rgba(255, 250, 240, 0.045)";
    ctx.lineWidth = 2;
    for (let x = cx - 260; x < cx + 260; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, cy + 130);
      ctx.lineTo(x + 48, H);
      ctx.stroke();
    }
    // Tailored armhole / shoulder seams
    setInk(ctx, pal.ink, 4.5);
    ctx.beginPath();
    ctx.moveTo(cx - 178, cy + 166);
    ctx.quadraticCurveTo(cx - 166, cy + 255, cx - 178, H);
    ctx.moveTo(cx + 178, cy + 166);
    ctx.quadraticCurveTo(cx + 166, cy + 255, cx + 178, H);
    ctx.stroke();
    // Cool coastal rim light strictly along left deltoid contour
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx - 88, cy + 134);
    ctx.quadraticCurveTo(cx - 188, cy + 150, cx - 220, cy + 198);
    ctx.quadraticCurveTo(cx - 246, cy + 250, cx - 256, H - 120);
    ctx.stroke();
    ctx.restore();

    setInk(ctx, pal.ink, 6.5);
    buildShoulders();
    ctx.stroke();

    // 2. Crisp 1948 white dress shirt collar, V-opening & diagonal striped tie
    ctx.fillStyle = pal.shirt;
    ctx.beginPath();
    ctx.moveTo(cx - 72, cy + 128);
    ctx.lineTo(cx, cy + 322);
    ctx.lineTo(cx + 72, cy + 128);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Shirt collar points
    ctx.fillStyle = pal.shirt;
    for (const s of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 46, cy + 112);
      ctx.lineTo(cx + s * 80, cy + 146);
      ctx.lineTo(cx + s * 44, cy + 196);
      ctx.lineTo(cx + s * 16, cy + 154);
      ctx.closePath();
      ctx.fill();
      setInk(ctx, pal.ink, 4.8);
      ctx.stroke();
    }

    // Knotted dark striped tie
    ctx.fillStyle = pal.tie;
    ctx.beginPath();
    ctx.moveTo(cx - 20, cy + 152);
    ctx.lineTo(cx + 20, cy + 152);
    ctx.lineTo(cx + 14, cy + 186);
    ctx.lineTo(cx - 14, cy + 186);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx - 14, cy + 186);
    ctx.lineTo(cx + 14, cy + 186);
    ctx.lineTo(cx + 30, cy + 345);
    ctx.lineTo(cx, cy + 370);
    ctx.lineTo(cx - 30, cy + 345);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Subtle diagonal tie stripes
    ctx.strokeStyle = "rgba(220, 200, 180, 0.22)";
    ctx.lineWidth = 3;
    for (let y = cy + 208; y < cy + 335; y += 26) {
      ctx.beginPath();
      ctx.moveTo(cx - 18, y);
      ctx.lineTo(cx + 20, y - 16);
      ctx.stroke();
    }

    // Double-breasted notched suit lapels
    setInk(ctx, pal.ink, 5.5);
    for (const s of [-1, 1] as const) {
      ctx.fillStyle = s < 0 ? pal.suitLight : pal.suitShade;
      ctx.beginPath();
      ctx.moveTo(cx + s * 74, cy + 132);
      ctx.lineTo(cx + s * 134, cy + 190);
      ctx.lineTo(cx + s * 102, cy + 220);
      ctx.lineTo(cx + s * 124, cy + 244);
      ctx.lineTo(cx + s * 24, cy + 365);
      ctx.lineTo(cx + s * 64, cy + 155);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 3. Organic tapered neck + under-chin shadow wedge (NO rectangle!)
    ctx.fillStyle = pal.skinShade;
    ctx.beginPath();
    ctx.moveTo(cx - 52, cy + 72);
    ctx.quadraticCurveTo(cx - 48, cy + 114, cx - 64, cy + 148);
    ctx.lineTo(cx + 64, cy + 148);
    ctx.quadraticCurveTo(cx + 48, cy + 114, cx + 52, cy + 72);
    ctx.closePath();
    ctx.fill();
    setInk(ctx, pal.ink, 5.8);
    ctx.stroke();

    ctx.fillStyle = pal.chin;
    ctx.beginPath();
    ctx.moveTo(cx - 54, cy + 74);
    ctx.lineTo(cx + 54, cy + 74);
    ctx.lineTo(cx + 28, cy + 126);
    ctx.lineTo(cx - 32, cy + 122);
    ctx.closePath();
    ctx.fill();

    // 4. Anatomical ears
    for (const s of [-1, 1] as const) {
      ctx.fillStyle = s < 0 ? pal.skin : pal.skinShade;
      ctx.beginPath();
      ctx.ellipse(cx + s * 112, cy + 2, 18, 34, s * -0.1, 0, Math.PI * 2);
      ctx.fill();
      setInk(ctx, pal.ink, 5.5);
      ctx.stroke();
      setInk(ctx, pal.ink, 3);
      ctx.beginPath();
      ctx.arc(cx + s * 110, cy + 2, 10, s > 0 ? -1.0 : Math.PI - 1.0, s > 0 ? 1.0 : Math.PI + 1.0);
      ctx.stroke();
    }

    // 5. Sculpted adult editorial head (angular cheekbone & strong 1948 jaw)
    const buildCloseHead = () => {
      ctx.beginPath();
      ctx.moveTo(cx - 108, cy - 66);
      ctx.quadraticCurveTo(cx - 112, cy - 168, cx, cy - 174);
      ctx.quadraticCurveTo(cx + 112, cy - 168, cx + 108, cy - 66);
      ctx.lineTo(cx + 98, cy + 26);
      ctx.lineTo(cx + 62, cy + 92);
      ctx.quadraticCurveTo(cx, cy + 118, cx - 62, cy + 92);
      ctx.lineTo(cx - 98, cy + 26);
      ctx.closePath();
    };
    ctx.fillStyle = pal.skin;
    buildCloseHead();
    ctx.fill();

    // Clipped facial planes + SOFT feathered half-shadow sweep
    ctx.save();
    buildCloseHead();
    ctx.clip();

    // Sculpted cheekbone hollow on lit left side
    ctx.fillStyle = pal.skinShade;
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.moveTo(cx - 98, cy + 6);
    ctx.lineTo(cx - 56, cy + 32);
    ctx.lineTo(cx - 64, cy + 74);
    ctx.lineTo(cx - 96, cy + 48);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // Soft-feathered dramatic atmospheric shadow sweep across right half of face
    const splitX = cx + 22 - sweep * 38;
    const shadowGrad = ctx.createLinearGradient(splitX - 38, cy, splitX + 42, cy);
    shadowGrad.addColorStop(0, "rgba(10, 14, 22, 0.0)");
    shadowGrad.addColorStop(0.55, "rgba(12, 16, 26, 0.56)");
    shadowGrad.addColorStop(1, "rgba(8, 12, 20, 0.80)");
    ctx.fillStyle = shadowGrad;
    ctx.fillRect(cx - 130, cy - 190, 260, 320);

    // Subtle cool coastal rim along left temple & jaw contour
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx - 104, cy - 72);
    ctx.lineTo(cx - 94, cy + 24);
    ctx.lineTo(cx - 58, cy + 88);
    ctx.stroke();
    ctx.restore();

    // Crisp outer ink outline of face
    setInk(ctx, pal.ink, 6.5);
    buildCloseHead();
    ctx.stroke();

    // 6. 1948 neatly side-parted swept hair with volume & subtle highlight ribbon
    ctx.fillStyle = pal.hair;
    ctx.beginPath();
    ctx.moveTo(cx - 114, cy - 38);
    ctx.quadraticCurveTo(cx - 122, cy - 180, cx - 16, cy - 196);
    ctx.quadraticCurveTo(cx + 122, cy - 198, cx + 116, cy - 38);
    ctx.lineTo(cx + 100, cy - 78);
    ctx.quadraticCurveTo(cx + 62, cy - 130, cx - 22, cy - 126);
    ctx.lineTo(cx - 48, cy - 104); // neat 1948 side part notch
    ctx.lineTo(cx - 54, cy - 122);
    ctx.quadraticCurveTo(cx - 88, cy - 112, cx - 102, cy - 74);
    ctx.closePath();
    ctx.fill();
    setInk(ctx, pal.ink, 6.2);
    ctx.stroke();

    // Subtle hair sheen ribbon
    ctx.fillStyle = pal.hairSpec;
    ctx.beginPath();
    ctx.moveTo(cx - 46, cy - 164);
    ctx.quadraticCurveTo(cx + 14, cy - 174, cx + 68, cy - 146);
    ctx.lineTo(cx + 50, cy - 134);
    ctx.quadraticCurveTo(cx + 12, cy - 154, cx - 40, cy - 148);
    ctx.closePath();
    ctx.fill();

    // 7. Serene, dignified closed-eye editorial facial features
    setInk(ctx, pal.ink, 6);
    // Structured adult eyebrows
    ctx.beginPath();
    ctx.moveTo(cx - 76, cy - 42);
    ctx.quadraticCurveTo(cx - 48, cy - 48, cx - 22, cy - 40);
    ctx.moveTo(cx + 22, cy - 40);
    ctx.quadraticCurveTo(cx + 48, cy - 48, cx + 76, cy - 42);
    ctx.stroke();

    // Subtle upper eyelid crease + closed serene lash line
    setInk(ctx, pal.skinDeep, 2.8);
    ctx.beginPath();
    ctx.moveTo(cx - 70, cy - 22);
    ctx.quadraticCurveTo(cx - 46, cy - 28, cx - 26, cy - 20);
    ctx.moveTo(cx + 26, cy - 20);
    ctx.quadraticCurveTo(cx + 46, cy - 28, cx + 70, cy - 22);
    ctx.stroke();

    setInk(ctx, pal.ink, 5);
    ctx.beginPath();
    ctx.moveTo(cx - 72, cy - 10);
    ctx.quadraticCurveTo(cx - 48, cy + 2, cx - 24, cy - 10);
    ctx.moveTo(cx + 24, cy - 10);
    ctx.quadraticCurveTo(cx + 48, cy + 2, cx + 72, cy - 10);
    ctx.stroke();

    // Sculpted straight nose bridge + subtle underside shadow wedge
    ctx.fillStyle = pal.skinDeep;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(cx - 4, cy + 26);
    ctx.lineTo(cx + 14, cy + 29);
    ctx.lineTo(cx - 8, cy + 38);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    setInk(ctx, pal.ink, 4.5);
    ctx.beginPath();
    ctx.moveTo(cx - 2, cy - 34);
    ctx.lineTo(cx - 10, cy + 24);
    ctx.quadraticCurveTo(cx, cy + 30, cx + 10, cy + 25);
    ctx.stroke();

    // Restrained still mouth + subtle lower-lip shadow
    setInk(ctx, pal.ink, 4.6);
    ctx.beginPath();
    ctx.moveTo(cx - 32, cy + 62);
    ctx.quadraticCurveTo(cx, cy + 66, cx + 32, cy + 60);
    ctx.stroke();
    setInk(ctx, pal.skinDeep, 3);
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy + 74);
    ctx.quadraticCurveTo(cx, cy + 78, cx + 16, cy + 74);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (opts.pose === "seated_seawall") {
    // Anatomically grounded seated figure leaning calmly against concrete seawall.
    // Pelvis sits flush on beach sand (~y=915), legs extend naturally forward with
    // crossed ankles resting solidly at y = 955..970 (ZERO floating gap above shadow!).
    const cx = W * 0.44;
    ctx.save();

    // 1. Grounded seated pelvis & legs contact shadow directly flush on beach sand
    ctx.fillStyle = "rgba(8, 12, 20, 0.50)";
    ctx.beginPath();
    ctx.ellipse(cx + 38, 962, 186, 20, 0.01, 0, Math.PI * 2);
    ctx.fill();

    // 2. Back / right extended wool trouser leg (hip -> knee -> ankle -> Oxford shoe)
    drawOrganicLimb(ctx, {
      x0: cx + 14,
      y0: 874,
      x1: cx + 114,
      y1: 892,
      x2: cx + 208,
      y2: 942,
      w0: 76,
      w1: 60,
      w2: 44,
      fill: pal.suitShade,
      shade: "#181617",
      ink: pal.ink,
      inkWidth: 5,
      foldHint: true,
    });
    drawDressShoe(ctx, cx + 226, 948, 1, pal, 0.22, 0.96);

    // 3. Grounded seated pelvis/hip mass resting directly onto sand shadow (zero gap!)
    ctx.fillStyle = pal.suitShade;
    ctx.beginPath();
    ctx.ellipse(cx - 12, 888, 82, 52, 0.04, 0, Math.PI * 2);
    ctx.fill();
    setInk(ctx, pal.ink, 5);
    ctx.stroke();

    // 4. Front / left wool trouser leg crossed slightly over right ankle (historical pose!)
    drawOrganicLimb(ctx, {
      x0: cx - 36,
      y0: 882,
      x1: cx + 68,
      y1: 908,
      x2: cx + 160,
      y2: 954,
      w0: 78,
      w1: 62,
      w2: 46,
      fill: pal.suit,
      shade: pal.suitShade,
      ink: pal.ink,
      inkWidth: 5,
      rimColor: pal.rim,
      rimSide: 1,
      foldHint: true,
    });
    drawDressShoe(ctx, cx + 180, 960, 1, pal, 0.10, 1.0);

    // 5. Right (far) arm COMPLETE — flowing smoothly from right shoulder down onto right thigh!
    drawOrganicLimb(ctx, {
      x0: cx + 58,
      y0: 648 + breathe,
      x1: cx + 86,
      y1: 762,
      x2: cx + 64,
      y2: 844,
      w0: 46,
      w1: 40,
      w2: 34,
      fill: pal.suitShade,
      shade: "#191718",
      ink: pal.ink,
      inkWidth: 4.6,
      cuffShirtColor: pal.shirtShade,
      foldHint: true,
      shoulderOuter: "R",
    });
    drawEditorialHand(ctx, {
      x: cx + 60,
      y: 858,
      angle: 1.65,
      scale: 0.78,
      pose: "relaxed",
      skin: pal.skinShade,
      skinShade: pal.skinDeep,
      ink: pal.ink,
    });

    // 6. Tailored 1948 double-breasted wool suit jacket (sloped human shoulders merging seamlessly into arms)
    const buildJacket = () => {
      ctx.beginPath();
      ctx.moveTo(cx - 88, 636 + breathe);
      ctx.quadraticCurveTo(cx - 56, 604 + breathe, cx - 4, 602 + breathe);
      ctx.quadraticCurveTo(cx + 50, 604 + breathe, cx + 76, 636 + breathe);
      ctx.quadraticCurveTo(cx + 88, 722, cx + 72, 828);
      ctx.quadraticCurveTo(cx + 54, 896, cx - 10, 900);
      ctx.quadraticCurveTo(cx - 72, 898, cx - 92, 848);
      ctx.quadraticCurveTo(cx - 102, 740, cx - 88, 636 + breathe);
      ctx.closePath();
    };
    ctx.fillStyle = pal.suit;
    buildJacket();
    ctx.fill();

    // Clipped cel shading + rim on jacket
    ctx.save();
    buildJacket();
    ctx.clip();
    ctx.fillStyle = pal.suitShade;
    ctx.beginPath();
    ctx.moveTo(cx - 2, 598);
    ctx.lineTo(cx + 100, 598);
    ctx.lineTo(cx + 100, 912);
    ctx.lineTo(cx - 10, 912);
    ctx.closePath();
    ctx.fill();
    // Subtle left rim highlight
    ctx.strokeStyle = pal.rim;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 54, 608 + breathe);
    ctx.quadraticCurveTo(cx - 86, 630 + breathe, cx - 94, 740);
    ctx.stroke();
    ctx.restore();

    setInk(ctx, pal.ink, 5.2);
    buildJacket();
    ctx.stroke();

    // Shirt V, collar & knotted tie
    ctx.fillStyle = pal.shirt;
    ctx.beginPath();
    ctx.moveTo(cx - 34, 608 + breathe);
    ctx.lineTo(cx - 6, 716 + breathe);
    ctx.lineTo(cx + 26, 610 + breathe);
    ctx.closePath();
    ctx.fill();
    setInk(ctx, pal.ink, 4.2);
    ctx.stroke();

    ctx.fillStyle = pal.tie;
    ctx.beginPath();
    ctx.moveTo(cx - 14, 620 + breathe);
    ctx.lineTo(cx + 6, 620 + breathe);
    ctx.lineTo(cx + 10, 712 + breathe);
    ctx.lineTo(cx - 6, 726 + breathe);
    ctx.lineTo(cx - 18, 712 + breathe);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tailored notched lapels & double-breasted buttons
    for (const s of [-1, 1] as const) {
      ctx.fillStyle = s < 0 ? pal.suitLight : pal.suitShade;
      ctx.beginPath();
      ctx.moveTo(cx - 4 + s * 32, 610 + breathe);
      ctx.lineTo(cx - 4 + s * 62, 650 + breathe);
      ctx.lineTo(cx - 4 + s * 44, 672 + breathe);
      ctx.lineTo(cx - 4 + s * 54, 688 + breathe);
      ctx.lineTo(cx - 4 + s * 10, 738 + breathe);
      ctx.closePath();
      ctx.fill();
      setInk(ctx, pal.ink, 3.6);
      ctx.stroke();
    }
    ctx.fillStyle = "#191716";
    for (const by of [756, 796]) {
      for (const bx of [cx - 26, cx + 16]) {
        ctx.beginPath();
        ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Verified historical detail: unlit half-smoked cigarette resting cleanly on right collar/lapel
    ctx.save();
    ctx.translate(cx + 28, 662 + breathe);
    ctx.rotate(0.18);
    ctx.fillStyle = "#EAE5DA";
    ctx.fillRect(-13, -3.5, 26, 7);
    ctx.fillStyle = "#C8A46C";
    ctx.fillRect(-13, -3.5, 7, 7);
    setInk(ctx, pal.ink, 2.2);
    ctx.strokeRect(-13, -3.5, 26, 7);
    ctx.restore();

    // 7. Left (near) arm COMPLETE — organic shoulder curve -> elbow -> cuff -> hand resting on thigh!
    drawOrganicLimb(ctx, {
      x0: cx - 72,
      y0: 646 + breathe,
      x1: cx - 98,
      y1: 764,
      x2: cx - 64,
      y2: 860,
      w0: 48,
      w1: 42,
      w2: 35,
      fill: pal.suit,
      shade: pal.suitShade,
      ink: pal.ink,
      inkWidth: 4.8,
      cuffShirtColor: pal.shirt,
      rimColor: pal.rim,
      rimSide: 1,
      foldHint: true,
      shoulderOuter: "L",
    });
    drawEditorialHand(ctx, {
      x: cx - 54,
      y: 874,
      angle: 0.72,
      scale: 0.84,
      pose: "relaxed",
      skin: pal.skin,
      skinShade: pal.skinShade,
      ink: pal.ink,
    });

    // 8. Sculptural adult head & neck tilting calmly back against concrete seawall
    const headX = cx - 8;
    const headY = 512 + breathe;
    drawEditorialNeckAndHead(ctx, {
      cx: headX,
      cy: headY,
      scale: 0.88,
      tilt: -0.09,
      pal,
      rimSide: -1,
      facing: "front",
    });

    // Hair & calm closed facial features aligned to tilted head
    ctx.save();
    ctx.translate(headX, headY);
    ctx.rotate(-0.09);
    ctx.scale(0.88, 0.88);

    // 1948 side-part hair
    ctx.fillStyle = pal.hair;
    setInk(ctx, pal.ink, 5.2);
    ctx.beginPath();
    ctx.moveTo(-68, -22);
    ctx.quadraticCurveTo(-72, -96, -8, -104);
    ctx.quadraticCurveTo(72, -104, 68, -22);
    ctx.lineTo(58, -46);
    ctx.quadraticCurveTo(30, -76, -18, -72);
    ctx.lineTo(-32, -58);
    ctx.lineTo(-36, -70);
    ctx.quadraticCurveTo(-56, -64, -60, -44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hair sheen
    ctx.fillStyle = pal.hairSpec;
    ctx.beginPath();
    ctx.moveTo(-26, -88);
    ctx.quadraticCurveTo(10, -94, 42, -78);
    ctx.lineTo(30, -70);
    ctx.quadraticCurveTo(8, -82, -22, -78);
    ctx.closePath();
    ctx.fill();

    // Brows, serene closed eyes, nose & calm mouth
    setInk(ctx, pal.ink, 4.4);
    ctx.beginPath();
    ctx.moveTo(-44, -22);
    ctx.quadraticCurveTo(-28, -26, -12, -21);
    ctx.moveTo(12, -21);
    ctx.quadraticCurveTo(28, -26, 44, -22);
    ctx.stroke();

    setInk(ctx, pal.ink, 3.8);
    ctx.beginPath();
    ctx.moveTo(-42, -4);
    ctx.quadraticCurveTo(-27, 4, -14, -4);
    ctx.moveTo(14, -4);
    ctx.quadraticCurveTo(27, 4, 42, -4);
    ctx.stroke();

    setInk(ctx, pal.ink, 3.4);
    ctx.beginPath();
    ctx.moveTo(-1, -18);
    ctx.lineTo(-6, 16);
    ctx.lineTo(6, 18);
    ctx.stroke();

    setInk(ctx, pal.ink, 3.6);
    ctx.beginPath();
    ctx.moveTo(-18, 38);
    ctx.quadraticCurveTo(0, 40, 18, 36);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    return;
  }

  // Standing full-body Somerton Man / Carl Webb (organic complete anatomy, foot y = 968)
  const cx = W * 0.5;
  ctx.save();
  ctx.fillStyle = "rgba(8, 12, 20, 0.36)";
  ctx.beginPath();
  ctx.ellipse(cx, 972, 92, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  drawOrganicLimb(ctx, {
    x0: cx - 32,
    y0: 620,
    x1: cx - 38,
    y1: 790,
    x2: cx - 42,
    y2: 950,
    w0: 60,
    w1: 50,
    w2: 40,
    fill: pal.suitShade,
    shade: "#181617",
    ink: pal.ink,
  });
  drawOrganicLimb(ctx, {
    x0: cx + 32,
    y0: 620,
    x1: cx + 36,
    y1: 790,
    x2: cx + 40,
    y2: 950,
    w0: 60,
    w1: 50,
    w2: 40,
    fill: pal.suit,
    shade: pal.suitShade,
    ink: pal.ink,
    rimColor: pal.rim,
    rimSide: -1,
  });
  drawDressShoe(ctx, cx - 46, 958, -1, pal);
  drawDressShoe(ctx, cx + 44, 958, 1, pal);

  // Pelvis/hips + suit torso
  ctx.fillStyle = pal.suit;
  setInk(ctx, pal.ink, 5.2);
  ctx.beginPath();
  ctx.moveTo(cx - 94, 362 + breathe);
  ctx.quadraticCurveTo(cx, 336 + breathe, cx + 94, 362 + breathe);
  ctx.quadraticCurveTo(cx + 88, 512, cx + 82, 654);
  ctx.lineTo(cx - 82, 654);
  ctx.quadraticCurveTo(cx - 88, 512, cx - 94, 362 + breathe);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Both complete arms
  drawOrganicLimb(ctx, {
    x0: cx - 86,
    y0: 378 + breathe,
    x1: cx - 108,
    y1: 504,
    x2: cx - 98,
    y2: 632,
    w0: 48,
    w1: 40,
    w2: 32,
    fill: pal.suit,
    shade: pal.suitShade,
    ink: pal.ink,
    cuffShirtColor: pal.shirt,
    rimColor: pal.rim,
    rimSide: -1,
  });
  drawEditorialHand(ctx, {
    x: cx - 96,
    y: 646,
    angle: Math.PI * 0.5,
    scale: 0.8,
    pose: "relaxed",
    skin: pal.skin,
    skinShade: pal.skinShade,
    ink: pal.ink,
  });
  drawOrganicLimb(ctx, {
    x0: cx + 86,
    y0: 378 + breathe,
    x1: cx + 108,
    y1: 504,
    x2: cx + 98,
    y2: 632,
    w0: 48,
    w1: 40,
    w2: 32,
    fill: pal.suitShade,
    shade: "#181617",
    ink: pal.ink,
    cuffShirtColor: pal.shirtShade,
  });
  drawEditorialHand(ctx, {
    x: cx + 96,
    y: 646,
    angle: Math.PI * 0.5,
    scale: 0.8,
    pose: "relaxed",
    flipY: true,
    skin: pal.skinShade,
    skinShade: pal.skinDeep,
    ink: pal.ink,
  });

  drawEditorialNeckAndHead(ctx, {
    cx,
    cy: 244 + breathe,
    scale: 0.92,
    pal,
    rimSide: -1,
    facing: "front",
  });
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 2. South Australia Police Detective (1948–1949) — Belted Trench Coat & Fedora
//    Used in: S03 (arriving with notebook), S06 (walking with flashlight), S15 (receiving book)
// ---------------------------------------------------------------------------
export function drawDetective1948(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: {
    theme: SomertonCharTheme;
    sec: number;
    walkBlend?: number; // smooth 0..1 walk amplitude (NO abrupt boolean snap!)
    holdingFlashlight?: boolean;
    receivingBook?: boolean;
    facingRight?: boolean;
  },
) {
  ctx.clearRect(0, 0, W, H);
  const pal = CHAR_PALETTES[opts.theme];
  const dir = opts.facingRight === false ? -1 : 1;
  const wb = Math.max(0, Math.min(1, opts.walkBlend ?? 0));
  const phase = opts.sec * 4.2;
  const stride = Math.sin(phase) * 44 * wb;
  const leftLift = Math.max(0, -Math.sin(phase)) * 18 * wb;
  const rightLift = Math.max(0, Math.sin(phase)) * 18 * wb;
  const bob = wb > 0.01 ? -Math.abs(Math.cos(phase)) * 8 * wb : Math.sin(opts.sec * 1.1) * 1.8;

  ctx.save();
  if (dir < 0) {
    ctx.translate(W, 0);
    ctx.scale(-1, 1);
  }
  const cx = W * 0.48;

  // Ground contact shadow
  ctx.fillStyle = "rgba(8, 12, 20, 0.40)";
  ctx.beginPath();
  ctx.ellipse(cx + 4, 974, 108, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // 1. Articulated organic legs (hip -> knee -> ankle -> Oxford shoes, zero stick legs!)
  const backHipX = cx - 22;
  const backKneeX = cx - 26 - stride * 0.55;
  const backKneeY = 804 - leftLift * 0.65;
  const backAnkleX = cx - 32 - stride;
  const backAnkleY = 950 - leftLift;

  const frontHipX = cx + 22;
  const frontKneeX = cx + 28 + stride * 0.55;
  const frontKneeY = 804 - rightLift * 0.65;
  const frontAnkleX = cx + 26 + stride;
  const frontAnkleY = 950 - rightLift;

  drawOrganicLimb(ctx, {
    x0: backHipX,
    y0: 668 + bob,
    x1: backKneeX,
    y1: backKneeY,
    x2: backAnkleX,
    y2: backAnkleY,
    w0: 58,
    w1: 48,
    w2: 38,
    fill: pal.suitShade,
    shade: "#141820",
    ink: pal.ink,
    inkWidth: 4.8,
  });
  drawDressShoe(ctx, backAnkleX + 6, backAnkleY + 10, 1, pal, -leftLift * 0.008, 0.96);

  drawOrganicLimb(ctx, {
    x0: frontHipX,
    y0: 668 + bob,
    x1: frontKneeX,
    y1: frontKneeY,
    x2: frontAnkleX,
    y2: frontAnkleY,
    w0: 60,
    w1: 50,
    w2: 40,
    fill: pal.suit,
    shade: pal.suitShade,
    ink: pal.ink,
    inkWidth: 4.8,
    rimColor: pal.rim,
    rimSide: 1,
  });
  drawDressShoe(ctx, frontAnkleX + 8, frontAnkleY + 10, 1, pal, -rightLift * 0.008, 0.98);

  // 2. Back/left arm COMPLETE (swings naturally counter to walk, or supports notebook!)
  const backArmSwing = -stride * 0.65;
  drawOrganicLimb(ctx, {
    x0: cx - 66,
    y0: 386 + bob,
    x1: cx - 98 + backArmSwing * 0.45,
    y1: 508 + bob,
    x2: cx - 80 + backArmSwing * 0.9,
    y2: 626 + bob,
    w0: 46,
    w1: 39,
    w2: 33,
    fill: pal.coatShade,
    shade: "#11161F",
    ink: pal.ink,
    inkWidth: 4.6,
    foldHint: true,
    shoulderOuter: "L",
  });
  drawEditorialHand(ctx, {
    x: cx - 80 + backArmSwing * 0.9,
    y: 640 + bob,
    angle: Math.PI * 0.52 - backArmSwing * 0.006,
    scale: 0.78,
    pose: "relaxed",
    skin: pal.skinShade,
    skinShade: pal.skinDeep,
    ink: pal.ink,
  });

  // 3. Organic tailored 1948 gabardine trench coat (curved raglan shoulders, cinched waist, flared skirt)
  const buildCoat = () => {
    ctx.beginPath();
    ctx.moveTo(cx - 76, 366 + bob);
    ctx.quadraticCurveTo(cx - 42, 336 + bob, cx + 4, 336 + bob);
    ctx.quadraticCurveTo(cx + 52, 338 + bob, cx + 82, 368 + bob);
    // Waist taper
    ctx.quadraticCurveTo(cx + 88, 466 + bob, cx + 76, 540 + bob);
    // Flared lower trench coat hem
    ctx.quadraticCurveTo(cx + 102, 652 + bob, cx + 114, 756 + bob);
    ctx.quadraticCurveTo(cx + 6, 768 + bob, cx - 106, 754 + bob);
    ctx.quadraticCurveTo(cx - 96, 650 + bob, cx - 76, 540 + bob);
    ctx.quadraticCurveTo(cx - 90, 462 + bob, cx - 76, 366 + bob);
    ctx.closePath();
  };
  ctx.fillStyle = pal.coat;
  buildCoat();
  ctx.fill();

  // Clipped two-tone cel shade, storm flap crease & lit front edge rim
  ctx.save();
  buildCoat();
  ctx.clip();
  ctx.fillStyle = pal.coatShade;
  ctx.beginPath();
  ctx.moveTo(cx - 120, 320 + bob);
  ctx.lineTo(cx - 12, 320 + bob);
  ctx.lineTo(cx - 24, 775 + bob);
  ctx.lineTo(cx - 120, 775 + bob);
  ctx.closePath();
  ctx.fill();
  // Subtle trench coat front rim highlight
  ctx.strokeStyle = pal.rim;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx + 52, 342 + bob);
  ctx.quadraticCurveTo(cx + 84, 368 + bob, cx + 78, 540 + bob);
  ctx.quadraticCurveTo(cx + 102, 650 + bob, cx + 110, 752 + bob);
  ctx.stroke();
  ctx.restore();

  setInk(ctx, pal.ink, 5.2);
  buildCoat();
  ctx.stroke();

  // Raised storm lapels, shirt V & tie
  ctx.fillStyle = pal.shirt;
  ctx.beginPath();
  ctx.moveTo(cx - 20, 342 + bob);
  ctx.lineTo(cx + 14, 434 + bob);
  ctx.lineTo(cx + 38, 346 + bob);
  ctx.closePath();
  ctx.fill();
  setInk(ctx, pal.ink, 4);
  ctx.stroke();

  ctx.fillStyle = pal.tie;
  ctx.beginPath();
  ctx.moveTo(cx + 4, 354 + bob);
  ctx.lineTo(cx + 20, 354 + bob);
  ctx.lineTo(cx + 18, 428 + bob);
  ctx.lineTo(cx + 6, 428 + bob);
  ctx.closePath();
  ctx.fill();

  // Upturned gabardine lapels
  for (const s of [-1, 1] as const) {
    ctx.fillStyle = s > 0 ? pal.coatLight : pal.coatShade;
    ctx.beginPath();
    ctx.moveTo(cx + 10 + s * 28, 336 + bob);
    ctx.lineTo(cx + 10 + s * 62, 386 + bob);
    ctx.lineTo(cx + 10 + s * 40, 446 + bob);
    ctx.lineTo(cx + 10 + s * 16, 424 + bob);
    ctx.closePath();
    ctx.fill();
    setInk(ctx, pal.ink, 4);
    ctx.stroke();
  }

  // Tailored waist belt with brass buckle
  ctx.fillStyle = "#181E28";
  ctx.beginPath();
  ctx.roundRect(cx - 80, 532 + bob, 160, 22, 6);
  ctx.fill();
  setInk(ctx, pal.ink, 4.2);
  ctx.stroke();
  // Brass belt buckle
  ctx.strokeStyle = pal.brass;
  ctx.lineWidth = 4;
  ctx.strokeRect(cx + 10, 534 + bob, 24, 18);

  // Double-breasted trench buttons
  ctx.fillStyle = "#12161E";
  for (const by of [474, 588, 646]) {
    ctx.beginPath();
    ctx.arc(cx - 10, by + bob, 5.5, 0, Math.PI * 2);
    ctx.arc(cx + 36, by + bob, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Front/right arm COMPLETE (organic sleeve curving smoothly into hand + prop!)
  const elX = cx + 88;
  const elY = 496 + bob;
  const wrX = opts.receivingBook ? cx + 178 : cx + 168;
  const wrY = opts.receivingBook ? 476 + bob : 466 + bob;

  drawOrganicLimb(ctx, {
    x0: cx + 62,
    y0: 386 + bob,
    x1: elX,
    y1: elY,
    x2: wrX,
    y2: wrY,
    w0: 48,
    w1: 41,
    w2: 34,
    fill: pal.coat,
    shade: pal.coatShade,
    ink: pal.ink,
    inkWidth: 4.8,
    cuffColor: pal.coatShade,
    rimColor: pal.rim,
    rimSide: -1,
    foldHint: true,
    shoulderOuter: "R",
  });

  if (opts.holdingFlashlight) {
    // Detailed 1940s ribbed steel/chrome flashlight held cleanly in fist
    ctx.save();
    ctx.translate(wrX + 26, wrY - 4);
    ctx.rotate(-0.08);
    // Cylindrical body
    ctx.fillStyle = "#5B6572";
    ctx.beginPath();
    ctx.roundRect(-24, -12, 54, 24, 4);
    ctx.fill();
    setInk(ctx, pal.ink, 4);
    ctx.stroke();
    // Flared chrome reflector head
    ctx.fillStyle = "#7D8896";
    ctx.beginPath();
    ctx.moveTo(28, -14);
    ctx.lineTo(48, -22);
    ctx.lineTo(48, 22);
    ctx.lineTo(28, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Warm glowing glass lens
    ctx.fillStyle = "#FFE7A4";
    ctx.beginPath();
    ctx.ellipse(49, 0, 5, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    drawEditorialHand(ctx, {
      x: wrX + 8,
      y: wrY,
      angle: -0.08,
      scale: 0.85,
      pose: "grip",
      skin: pal.skin,
      skinShade: pal.skinShade,
      ink: pal.ink,
    });
  } else if (opts.receivingBook) {
    // Open welcoming editorial hand reaching out to receive the Rubaiyat volume
    drawEditorialHand(ctx, {
      x: wrX + 6,
      y: wrY,
      angle: -0.1,
      scale: 0.88,
      pose: "open_reach",
      skin: pal.skin,
      skinShade: pal.skinShade,
      ink: pal.ink,
    });
  } else {
    // Open police pocket notebook with ruled cream pages
    ctx.save();
    ctx.translate(wrX + 26, wrY - 12);
    ctx.rotate(-0.14);
    // Dark leather backing
    ctx.fillStyle = "#2A221C";
    ctx.beginPath();
    ctx.roundRect(-22, -36, 48, 66, 4);
    ctx.fill();
    setInk(ctx, pal.ink, 3.8);
    ctx.stroke();
    // Cream pages
    ctx.fillStyle = "#EAE2CC";
    ctx.fillRect(-16, -30, 36, 54);
    ctx.strokeStyle = "rgba(40, 36, 30, 0.35)";
    ctx.lineWidth = 1.6;
    for (let ly = -20; ly <= 16; ly += 8) {
      ctx.beginPath();
      ctx.moveTo(-12, ly);
      ctx.lineTo(16, ly);
      ctx.stroke();
    }
    ctx.restore();

    drawEditorialHand(ctx, {
      x: wrX + 8,
      y: wrY + 2,
      angle: -0.12,
      scale: 0.84,
      pose: "hold_book",
      skin: pal.skin,
      skinShade: pal.skinShade,
      ink: pal.ink,
    });
  }

  // 5. Sculpted 3/4 adult head, complete facial features & classic 1940s fedora
  const headX = cx + 4;
  const headY = 248 + bob;
  drawEditorialNeckAndHead(ctx, {
    cx: headX,
    cy: headY,
    scale: 0.9,
    pal,
    rimSide: 1,
    facing: "three_quarter_right",
  });

  ctx.save();
  ctx.translate(headX, headY);
  ctx.scale(0.9, 0.9);
  // Short side hair beneath fedora
  ctx.fillStyle = pal.hair;
  setInk(ctx, pal.ink, 4);
  ctx.beginPath();
  ctx.moveTo(-56, -24);
  ctx.lineTo(-42, -32);
  ctx.lineTo(-44, 2);
  ctx.lineTo(-56, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Complete serious 3/4 face: angled brows, expressive eyes (with blink), nose bridge & restrained mouth
  const blink = computeBlink(opts.sec, 1.3);
  setInk(ctx, pal.ink, 4.8);
  ctx.beginPath();
  ctx.moveTo(4, -22);
  ctx.lineTo(36, -24);
  ctx.moveTo(44, -23);
  ctx.lineTo(56, -20);
  ctx.stroke();

  // Calm, moody graphic-novel 3/4 eyes (restrained heavy upper lid, NOT startled wide ovals!)
  const eyeH = Math.max(1.4, 5.2 * (1 - blink));
  for (const [ex, rx] of [
    [16, 10.5],
    [47, 6.8],
  ] as const) {
    if (blink > 0.78) {
      setInk(ctx, pal.ink, 3.6);
      ctx.beginPath();
      ctx.moveTo(ex - rx, -6);
      ctx.lineTo(ex + rx, -6);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#DDD8CE";
      ctx.beginPath();
      ctx.ellipse(ex, -5, rx, eyeH, 0, 0, Math.PI * 2);
      ctx.fill();
      setInk(ctx, pal.ink, 2.8);
      ctx.stroke();
      ctx.fillStyle = "#0E1118";
      ctx.beginPath();
      ctx.arc(ex + 2.2, -5, Math.min(3.6, eyeH * 0.88), 0, Math.PI * 2);
      ctx.fill();
      // Heavy calm upper eyelid line
      setInk(ctx, pal.ink, 3.8);
      ctx.beginPath();
      ctx.moveTo(ex - rx - 1, -7.5);
      ctx.quadraticCurveTo(ex, -10.5, ex + rx + 1, -7.5);
      ctx.stroke();
    }
  }

  // Sculpted 3/4 nose bridge & under-nose shadow
  ctx.fillStyle = pal.skinDeep;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.moveTo(36, 16);
  ctx.lineTo(50, 19);
  ctx.lineTo(34, 24);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  setInk(ctx, pal.ink, 3.6);
  ctx.beginPath();
  ctx.moveTo(38, -14);
  ctx.lineTo(48, 16);
  ctx.lineTo(34, 19);
  ctx.stroke();

  // Determined closed mouth
  setInk(ctx, pal.ink, 4);
  ctx.beginPath();
  ctx.moveTo(14, 42);
  ctx.quadraticCurveTo(30, 40, 44, 42);
  ctx.stroke();

  // Classic 1940s pinched-crown felt fedora angled low over brow
  setInk(ctx, pal.ink, 5);
  ctx.fillStyle = "#202734";
  ctx.beginPath();
  ctx.ellipse(6, -42, 108, 22, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Hat crown with center pinch
  ctx.fillStyle = "#262F3E";
  ctx.beginPath();
  ctx.moveTo(-64, -44);
  ctx.quadraticCurveTo(-58, -104, -40, -118);
  ctx.quadraticCurveTo(4, -102, 46, -116);
  ctx.quadraticCurveTo(60, -98, 64, -46);
  ctx.quadraticCurveTo(0, -34, -64, -44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Dark grosgrain hat ribbon band
  ctx.fillStyle = "#11151D";
  ctx.beginPath();
  ctx.moveTo(-63, -58);
  ctx.quadraticCurveTo(0, -48, 63, -60);
  ctx.lineTo(64, -46);
  ctx.quadraticCurveTo(0, -34, -64, -44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Subtle brim rim highlight
  ctx.strokeStyle = pal.rim;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(46, -114);
  ctx.quadraticCurveTo(58, -96, 62, -48);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 3. Prof. Sir John Burton Cleland (Pathologist, April 1949)
//    Used in: S11 (forensic examination with brass magnifier)
// ---------------------------------------------------------------------------
export function drawProfCleland(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: {
    theme: SomertonCharTheme;
    sec: number;
    holdingMagnifier?: boolean;
    inspectT?: number; // smooth 0..1 gentle leaning inspection motion
  },
) {
  ctx.clearRect(0, 0, W, H);
  const pal = CHAR_PALETTES[opts.theme];
  const inspect = opts.inspectT ?? 0.5;
  const breathe = Math.sin(opts.sec * 1.1) * 2.0;
  const magLift = Math.sin(inspect * Math.PI) * 18;
  const cx = W * 0.48;

  ctx.save();

  // Ground shadow
  ctx.fillStyle = "rgba(8, 12, 20, 0.38)";
  ctx.beginPath();
  ctx.ellipse(cx, 972, 102, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // 1. Organic tailored wool trousers & leather shoes (NO rectangle blocks!)
  drawOrganicLimb(ctx, {
    x0: cx - 34,
    y0: 688,
    x1: cx - 40,
    y1: 822,
    x2: cx - 44,
    y2: 952,
    w0: 58,
    w1: 48,
    w2: 38,
    fill: pal.suitShade,
    shade: "#171B22",
    ink: pal.ink,
  });
  drawOrganicLimb(ctx, {
    x0: cx + 34,
    y0: 688,
    x1: cx + 38,
    y1: 822,
    x2: cx + 42,
    y2: 952,
    w0: 58,
    w1: 48,
    w2: 38,
    fill: pal.suit,
    shade: pal.suitShade,
    ink: pal.ink,
    rimColor: pal.rim,
    rimSide: 1,
  });
  drawDressShoe(ctx, cx - 48, 960, -1, pal);
  drawDressShoe(ctx, cx + 46, 960, 1, pal);

  // 2. Left arm COMPLETE — naturally bent resting down toward examination table!
  drawOrganicLimb(ctx, {
    x0: cx - 72,
    y0: 392 + breathe,
    x1: cx - 114,
    y1: 506 + breathe,
    x2: cx - 92,
    y2: 616 + breathe,
    w0: 46,
    w1: 40,
    w2: 34,
    fill: pal.coatShade,
    shade: "#8E8779",
    ink: pal.ink,
    inkWidth: 4.8,
    cuffShirtColor: pal.shirtShade,
    foldHint: true,
    shoulderOuter: "L",
  });
  drawEditorialHand(ctx, {
    x: cx - 90,
    y: 630 + breathe,
    angle: 1.42,
    scale: 0.82,
    pose: "relaxed",
    skin: pal.skinShade,
    skinShade: pal.skinDeep,
    ink: pal.ink,
  });

  // 3. Tailored cream forensic laboratory coat (sloped human shoulders, NOT a white fridge!)
  const buildLabCoat = () => {
    ctx.beginPath();
    ctx.moveTo(cx - 86, 372 + breathe);
    ctx.quadraticCurveTo(cx - 52, 342 + breathe, cx, 340 + breathe);
    ctx.quadraticCurveTo(cx + 52, 342 + breathe, cx + 88, 372 + breathe);
    ctx.quadraticCurveTo(cx + 96, 512, cx + 102, 768);
    ctx.quadraticCurveTo(cx, 780, cx - 102, 768);
    ctx.quadraticCurveTo(cx - 96, 512, cx - 86, 372 + breathe);
    ctx.closePath();
  };
  ctx.fillStyle = pal.coat;
  buildLabCoat();
  ctx.fill();

  ctx.save();
  buildLabCoat();
  ctx.clip();
  // Shaded left half
  ctx.fillStyle = pal.coatShade;
  ctx.beginPath();
  ctx.moveTo(cx - 115, 330);
  ctx.lineTo(cx - 14, 330);
  ctx.lineTo(cx - 22, 785);
  ctx.lineTo(cx - 115, 785);
  ctx.closePath();
  ctx.fill();
  // Coat pocket + center placket crease
  setInk(ctx, pal.ink, 3.2);
  ctx.beginPath();
  ctx.moveTo(cx + 2, 516 + breathe);
  ctx.lineTo(cx + 2, 770);
  ctx.stroke();
  ctx.fillStyle = pal.coatLight;
  ctx.strokeRect(cx + 24, 578 + breathe, 48, 52);
  // Subtle warm rim along right shoulder
  ctx.strokeStyle = pal.rim;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx + 54, 344 + breathe);
  ctx.quadraticCurveTo(cx + 88, 372 + breathe, cx + 96, 560);
  ctx.stroke();
  ctx.restore();

  setInk(ctx, pal.ink, 5.2);
  buildLabCoat();
  ctx.stroke();

  // Dark waistcoat + crisp shirt collar + burgundy bow tie inside tailored lapels
  ctx.fillStyle = pal.suit;
  ctx.beginPath();
  ctx.moveTo(cx - 42, 348 + breathe);
  ctx.lineTo(cx + 2, 516 + breathe);
  ctx.lineTo(cx + 44, 348 + breathe);
  ctx.closePath();
  ctx.fill();
  setInk(ctx, pal.ink, 4.4);
  ctx.stroke();

  ctx.fillStyle = pal.shirt;
  ctx.beginPath();
  ctx.moveTo(cx - 28, 344 + breathe);
  ctx.lineTo(cx + 2, 412 + breathe);
  ctx.lineTo(cx + 30, 344 + breathe);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Coat notched lapels
  for (const s of [-1, 1] as const) {
    ctx.fillStyle = s > 0 ? pal.coatLight : pal.coatShade;
    ctx.beginPath();
    ctx.moveTo(cx + s * 42, 344 + breathe);
    ctx.lineTo(cx + s * 74, 396 + breathe);
    ctx.lineTo(cx + s * 52, 422 + breathe);
    ctx.lineTo(cx + s * 62, 442 + breathe);
    ctx.lineTo(cx + s * 4, 518 + breathe);
    ctx.closePath();
    ctx.fill();
    setInk(ctx, pal.ink, 4);
    ctx.stroke();
  }

  // Neat burgundy bow tie
  ctx.fillStyle = pal.tie;
  setInk(ctx, pal.ink, 3.2);
  ctx.beginPath();
  ctx.moveTo(cx + 2, 362 + breathe);
  ctx.lineTo(cx - 22, 350 + breathe);
  ctx.lineTo(cx - 20, 374 + breathe);
  ctx.closePath();
  ctx.moveTo(cx + 2, 362 + breathe);
  ctx.lineTo(cx + 26, 350 + breathe);
  ctx.lineTo(cx + 24, 374 + breathe);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + 2, 362 + breathe, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Lab coat buttons
  ctx.fillStyle = "#B5AEA0";
  for (const by of [552, 610, 668]) {
    ctx.beginPath();
    ctx.arc(cx + 12, by + breathe, 5.5, 0, Math.PI * 2);
    ctx.fill();
    setInk(ctx, pal.ink, 2.4);
    ctx.stroke();
  }

  // 4. Right arm COMPLETE — organic shoulder seamlessly outside lapel -> elbow -> hand holding magnifier!
  const elX = cx + 124;
  const elY = 500 + breathe;
  const wrX = cx + 184;
  const wrY = 466 + breathe - magLift;

  drawOrganicLimb(ctx, {
    x0: cx + 72,
    y0: 392 + breathe,
    x1: elX,
    y1: elY,
    x2: wrX,
    y2: wrY,
    w0: 46,
    w1: 40,
    w2: 33,
    fill: pal.coat,
    shade: pal.coatShade,
    ink: pal.ink,
    inkWidth: 4.8,
    cuffShirtColor: pal.shirt,
    rimColor: pal.rim,
    rimSide: -1,
    foldHint: true,
    shoulderOuter: "R",
  });

  if (opts.holdingMagnifier !== false) {
    // Ornate 1940s mahogany & brass forensic magnifying glass
    ctx.save();
    ctx.translate(wrX + 10, wrY - 6);
    ctx.rotate(-0.62);
    // Turned wooden handle
    ctx.fillStyle = "#4A2C1D";
    ctx.beginPath();
    ctx.roundRect(-8, -46, 16, 62, 5);
    ctx.fill();
    setInk(ctx, pal.ink, 3.6);
    ctx.stroke();
    // Brass ferrule collar
    ctx.fillStyle = pal.brass;
    ctx.fillRect(-10, -56, 20, 14);
    ctx.strokeRect(-10, -56, 20, 14);
    // Magnifier glass lens + beveled brass rim
    const lg = ctx.createRadialGradient(-10, -104, 4, 0, -96, 44);
    lg.addColorStop(0, "rgba(220, 245, 255, 0.55)");
    lg.addColorStop(0.7, "rgba(145, 198, 224, 0.34)");
    lg.addColorStop(1, "rgba(85, 128, 152, 0.45)");
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(0, -96, 40, 0, Math.PI * 2);
    ctx.fill();
    setInk(ctx, pal.ink, 11);
    ctx.stroke();
    setInk(ctx, pal.brass, 6.5);
    ctx.stroke();
    // Crisp specular glass crescent
    ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, -96, 30, Math.PI * 1.12, Math.PI * 1.48);
    ctx.stroke();
    ctx.restore();
  }

  drawEditorialHand(ctx, {
    x: wrX + 8,
    y: wrY - 2,
    angle: -0.58,
    scale: 0.85,
    pose: "grip",
    skin: pal.skin,
    skinShade: pal.skinShade,
    ink: pal.ink,
  });

  // 5. Dignified aged pathologist head, swept silver hair, wire spectacles & neat mustache
  const headX = cx + 2;
  const headY = 244 + breathe;
  drawEditorialNeckAndHead(ctx, {
    cx: headX,
    cy: headY,
    scale: 0.92,
    pal,
    rimSide: 1,
    facing: "front",
  });

  ctx.save();
  ctx.translate(headX, headY);
  ctx.scale(0.92, 0.92);

  // Swept silver-white scholarly hair with natural temples (NO clown skullcap!)
  ctx.fillStyle = pal.hair;
  setInk(ctx, pal.ink, 4.8);
  ctx.beginPath();
  ctx.moveTo(-66, -18);
  ctx.quadraticCurveTo(-72, -88, -14, -100);
  ctx.quadraticCurveTo(68, -102, 66, -18);
  ctx.lineTo(58, -42);
  ctx.quadraticCurveTo(44, -74, 0, -74);
  ctx.quadraticCurveTo(-44, -74, -58, -42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Hair parting lines
  ctx.strokeStyle = pal.hairSpec;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-36, -86);
  ctx.quadraticCurveTo(4, -92, 42, -78);
  ctx.stroke();

  // Expressive aged brows + attentive eyes behind wire spectacles
  const blink = computeBlink(opts.sec, 2.1);
  setInk(ctx, "#8A8E96", 5);
  ctx.beginPath();
  ctx.moveTo(-42, -24);
  ctx.quadraticCurveTo(-24, -30, -8, -24);
  ctx.moveTo(8, -24);
  ctx.quadraticCurveTo(26, -30, 44, -24);
  ctx.stroke();

  const eyeH = Math.max(1.5, 7 * (1 - blink));
  for (const ex of [-22, 24]) {
    if (blink > 0.78) {
      setInk(ctx, pal.ink, 3.2);
      ctx.beginPath();
      ctx.moveTo(ex - 11, -6);
      ctx.lineTo(ex + 11, -6);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#F0ECE4";
      ctx.beginPath();
      ctx.ellipse(ex, -6, 11, eyeH, 0, 0, Math.PI * 2);
      ctx.fill();
      setInk(ctx, pal.ink, 2.6);
      ctx.stroke();
      ctx.fillStyle = "#12161E";
      ctx.beginPath();
      ctx.arc(ex + 2, -5, Math.min(3.8, eyeH * 0.85), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sculpted nose & subtle aged cheek creases
  ctx.fillStyle = pal.skinDeep;
  ctx.globalAlpha = 0.4;
  ctx.beginPath();
  ctx.moveTo(-2, 16);
  ctx.lineTo(12, 19);
  ctx.lineTo(-4, 24);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  setInk(ctx, pal.ink, 3.4);
  ctx.beginPath();
  ctx.moveTo(2, -16);
  ctx.lineTo(8, 16);
  ctx.lineTo(-4, 18);
  ctx.stroke();

  // Round gold wire spectacles with subtle glass tint
  for (const ex of [-22, 24]) {
    ctx.fillStyle = "rgba(210, 234, 248, 0.16)";
    ctx.beginPath();
    ctx.arc(ex, -6, 18, 0, Math.PI * 2);
    ctx.fill();
    setInk(ctx, "#8A7440", 3.4);
    ctx.stroke();
  }
  setInk(ctx, "#8A7440", 3.2);
  ctx.beginPath();
  ctx.moveTo(-4, -6);
  ctx.quadraticCurveTo(1, -10, 6, -6);
  ctx.moveTo(-40, -6);
  ctx.lineTo(-60, -10);
  ctx.moveTo(42, -6);
  ctx.lineTo(60, -10);
  ctx.stroke();

  // Sculpted trimmed silver mustache + calm mouth underneath
  ctx.fillStyle = pal.hair;
  setInk(ctx, pal.ink, 2.8);
  ctx.beginPath();
  ctx.moveTo(0, 27);
  ctx.quadraticCurveTo(-18, 25, -28, 37);
  ctx.quadraticCurveTo(-12, 41, 0, 36);
  ctx.quadraticCurveTo(14, 41, 30, 37);
  ctx.quadraticCurveTo(20, 25, 0, 27);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  setInk(ctx, pal.ink, 3.2);
  ctx.beginPath();
  ctx.moveTo(-14, 46);
  ctx.quadraticCurveTo(1, 48, 16, 45);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 4. Glenelg Local Citizen Witness (July 1949) — Flat Cap & Tweed Jacket
//    Used in: S15 (handing over rare Rubaiyat book to detective)
// ---------------------------------------------------------------------------
export function drawGlenelgWitness(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: {
    theme: SomertonCharTheme;
    sec: number;
    extendAmount?: number; // smooth 0..1 extending book to detective
  },
) {
  ctx.clearRect(0, 0, W, H);
  const pal = CHAR_PALETTES[opts.theme];
  const ext = Math.max(0, Math.min(1, opts.extendAmount ?? 0.55));
  const breathe = Math.sin(opts.sec * 1.2 + 0.5) * 1.8;
  const cx = W * 0.42;

  const tweed = "#594A3E";
  const tweedShade = "#382E26";
  const tweedLight = "#6E5C4E";

  ctx.save();

  // Ground shadow
  ctx.fillStyle = "rgba(8, 12, 20, 0.38)";
  ctx.beginPath();
  ctx.ellipse(cx + 6, 972, 100, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // 1. Organic wool trousers (hip -> knee -> ankle -> Oxford shoes, ZERO rectangles!)
  drawOrganicLimb(ctx, {
    x0: cx - 28,
    y0: 660,
    x1: cx - 34,
    y1: 806,
    x2: cx - 40,
    y2: 952,
    w0: 56,
    w1: 47,
    w2: 38,
    fill: pal.suitShade,
    shade: "#141720",
    ink: pal.ink,
  });
  drawOrganicLimb(ctx, {
    x0: cx + 28,
    y0: 660,
    x1: cx + 38,
    y1: 806,
    x2: cx + 34,
    y2: 952,
    w0: 58,
    w1: 48,
    w2: 38,
    fill: pal.suit,
    shade: pal.suitShade,
    ink: pal.ink,
    rimColor: pal.rim,
    rimSide: 1,
  });
  drawDressShoe(ctx, cx - 38, 960, 1, pal, 0, 0.96);
  drawDressShoe(ctx, cx + 38, 960, 1, pal, 0, 0.98);

  // 2. Back/left arm COMPLETE — resting comfortably at side/pocket
  drawOrganicLimb(ctx, {
    x0: cx - 68,
    y0: 388 + breathe,
    x1: cx - 98,
    y1: 508 + breathe,
    x2: cx - 82,
    y2: 626 + breathe,
    w0: 46,
    w1: 39,
    w2: 32,
    fill: tweedShade,
    shade: "#241D18",
    ink: pal.ink,
    inkWidth: 4.6,
    foldHint: true,
    shoulderOuter: "L",
  });
  drawEditorialHand(ctx, {
    x: cx - 80,
    y: 640 + breathe,
    angle: 1.5,
    scale: 0.78,
    pose: "relaxed",
    skin: pal.skinShade,
    skinShade: pal.skinDeep,
    ink: pal.ink,
  });

  // 3. Tailored 1949 herringbone tweed wool jacket (curved shoulders, lapels, buttons)
  const buildTweed = () => {
    ctx.beginPath();
    ctx.moveTo(cx - 78, 368 + breathe);
    ctx.quadraticCurveTo(cx - 42, 340 + breathe, cx + 4, 340 + breathe);
    ctx.quadraticCurveTo(cx + 48, 342 + breathe, cx + 78, 370 + breathe);
    ctx.quadraticCurveTo(cx + 88, 514, cx + 76, 676);
    ctx.quadraticCurveTo(cx, 688, cx - 78, 676);
    ctx.quadraticCurveTo(cx - 88, 514, cx - 78, 368 + breathe);
    ctx.closePath();
  };
  ctx.fillStyle = tweed;
  buildTweed();
  ctx.fill();

  ctx.save();
  buildTweed();
  ctx.clip();
  ctx.fillStyle = tweedShade;
  ctx.fillRect(cx - 95, 330, 88, 370);
  // Subtle herringbone vertical texture ticks
  ctx.strokeStyle = "rgba(18, 14, 10, 0.22)";
  ctx.lineWidth = 2;
  for (let x = cx - 78; x <= cx + 78; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 344 + breathe);
    ctx.lineTo(x - 4, 680);
    ctx.stroke();
  }
  // Directional moonlight rim along right front edge
  ctx.strokeStyle = pal.rim;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(cx + 50, 344 + breathe);
  ctx.quadraticCurveTo(cx + 80, 372 + breathe, cx + 82, 540);
  ctx.stroke();
  ctx.restore();

  setInk(ctx, pal.ink, 5);
  buildTweed();
  ctx.stroke();

  // Knit sweater vest + shirt collar inside jacket
  ctx.fillStyle = "#3E4A52";
  ctx.beginPath();
  ctx.moveTo(cx - 24, 346 + breathe);
  ctx.lineTo(cx + 18, 466 + breathe);
  ctx.lineTo(cx + 46, 350 + breathe);
  ctx.closePath();
  ctx.fill();
  setInk(ctx, pal.ink, 4);
  ctx.stroke();

  ctx.fillStyle = pal.shirt;
  ctx.beginPath();
  ctx.moveTo(cx - 12, 344 + breathe);
  ctx.lineTo(cx + 16, 392 + breathe);
  ctx.lineTo(cx + 36, 346 + breathe);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Jacket lapel + horn buttons
  ctx.fillStyle = tweedLight;
  ctx.beginPath();
  ctx.moveTo(cx + 42, 346 + breathe);
  ctx.lineTo(cx + 68, 396 + breathe);
  ctx.lineTo(cx + 48, 422 + breathe);
  ctx.lineTo(cx + 18, 474 + breathe);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#221C16";
  for (const by of [514, 574]) {
    ctx.beginPath();
    ctx.arc(cx + 22, by + breathe, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Front/right arm COMPLETE — organic bend extending the rare Rubaiyat book forward!
  const elX = cx + 92 + ext * 16;
  const elY = 486 + breathe - ext * 8;
  const wrX = cx + 158 + ext * 44;
  const wrY = 468 + breathe - ext * 14;

  drawOrganicLimb(ctx, {
    x0: cx + 60,
    y0: 386 + breathe,
    x1: elX,
    y1: elY,
    x2: wrX,
    y2: wrY,
    w0: 46,
    w1: 40,
    w2: 33,
    fill: tweed,
    shade: tweedShade,
    ink: pal.ink,
    inkWidth: 4.8,
    cuffShirtColor: pal.shirt,
    rimColor: pal.rim,
    rimSide: -1,
    foldHint: true,
    shoulderOuter: "R",
  });

  // The rare burgundy & gold-tooled Rubaiyat volume
  ctx.save();
  ctx.translate(wrX + 34, wrY - 18);
  ctx.rotate(-0.16);
  // Cream page thickness block
  ctx.fillStyle = "#E6DCC2";
  ctx.beginPath();
  ctx.roundRect(-24, -44, 62, 86, 4);
  ctx.fill();
  setInk(ctx, pal.ink, 4);
  ctx.stroke();
  // Burgundy hardcover
  ctx.fillStyle = "#76252B";
  ctx.beginPath();
  ctx.roundRect(-30, -40, 62, 84, 4);
  ctx.fill();
  ctx.stroke();
  // Gold embossed border & title bar
  ctx.strokeStyle = "#E9C878";
  ctx.lineWidth = 2.4;
  ctx.strokeRect(-22, -32, 46, 68);
  ctx.fillStyle = "#E9C878";
  ctx.fillRect(-15, -18, 32, 9);
  ctx.fillRect(-10, -4, 22, 4);
  ctx.restore();

  drawEditorialHand(ctx, {
    x: wrX + 8,
    y: wrY + 2,
    angle: -0.18,
    scale: 0.86,
    pose: "hold_book",
    skin: pal.skin,
    skinShade: pal.skinShade,
    ink: pal.ink,
  });

  // 5. Sculpted 3/4 face WITH COMPLETE EXPRESSIVE FEATURES (NO blank faceless egg!)
  const headX = cx + 4;
  const headY = 250 + breathe;
  drawEditorialNeckAndHead(ctx, {
    cx: headX,
    cy: headY,
    scale: 0.88,
    pal,
    rimSide: 1,
    facing: "three_quarter_right",
  });

  ctx.save();
  ctx.translate(headX, headY);
  ctx.scale(0.88, 0.88);

  // Sideburn / hair beneath flat cap
  ctx.fillStyle = "#3B312B";
  setInk(ctx, pal.ink, 4);
  ctx.beginPath();
  ctx.moveTo(-56, -24);
  ctx.lineTo(-34, -36);
  ctx.lineTo(-36, 4);
  ctx.lineTo(-56, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Earnest eyebrows + expressive 3/4 eyes + sculpted nose + natural speaking mouth
  const blink = computeBlink(opts.sec, 0.4);
  setInk(ctx, pal.ink, 4.4);
  ctx.beginPath();
  ctx.moveTo(4, -22);
  ctx.quadraticCurveTo(18, -26, 34, -22);
  ctx.moveTo(44, -22);
  ctx.lineTo(56, -18);
  ctx.stroke();

  // Calm earnest graphic-novel 3/4 eyes
  const eyeH = Math.max(1.4, 5.4 * (1 - blink));
  for (const [ex, rx] of [
    [16, 10.5],
    [47, 6.8],
  ] as const) {
    if (blink > 0.78) {
      setInk(ctx, pal.ink, 3.4);
      ctx.beginPath();
      ctx.moveTo(ex - rx, -6);
      ctx.lineTo(ex + rx, -6);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#E2DDD4";
      ctx.beginPath();
      ctx.ellipse(ex, -5, rx, eyeH, 0, 0, Math.PI * 2);
      ctx.fill();
      setInk(ctx, pal.ink, 2.8);
      ctx.stroke();
      ctx.fillStyle = "#12151C";
      ctx.beginPath();
      ctx.arc(ex + 2.4, -5, Math.min(3.6, eyeH * 0.88), 0, Math.PI * 2);
      ctx.fill();
      setInk(ctx, pal.ink, 3.6);
      ctx.beginPath();
      ctx.moveTo(ex - rx - 1, -7.5);
      ctx.quadraticCurveTo(ex, -10.5, ex + rx + 1, -7.5);
      ctx.stroke();
    }
  }

  // Nose
  ctx.fillStyle = pal.skinDeep;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.moveTo(36, 15);
  ctx.lineTo(50, 18);
  ctx.lineTo(34, 24);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  setInk(ctx, pal.ink, 3.6);
  ctx.beginPath();
  ctx.moveTo(38, -14);
  ctx.lineTo(48, 15);
  ctx.lineTo(34, 18);
  ctx.stroke();

  // Calm earnest mouth
  setInk(ctx, pal.ink, 3.8);
  ctx.beginPath();
  ctx.moveTo(14, 41);
  ctx.quadraticCurveTo(28, 44, 42, 40);
  ctx.stroke();

  // Structured 1940s tweed flat cap (curved crown + stitched brim peak!)
  setInk(ctx, pal.ink, 4.8);
  ctx.fillStyle = "#292624";
  // Visor peak projecting forward-right
  ctx.beginPath();
  ctx.moveTo(22, -46);
  ctx.quadraticCurveTo(64, -48, 86, -34);
  ctx.quadraticCurveTo(60, -28, 16, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rounded wool flat cap crown
  ctx.fillStyle = "#46403B";
  ctx.beginPath();
  ctx.moveTo(-68, -36);
  ctx.quadraticCurveTo(-76, -82, -14, -92);
  ctx.quadraticCurveTo(56, -96, 72, -52);
  ctx.quadraticCurveTo(10, -34, -68, -36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle cap seam & moonlight rim
  ctx.strokeStyle = pal.rim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-12, -90);
  ctx.quadraticCurveTo(48, -92, 68, -54);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 5. Cold War Espionage Archive Silhouette (S20 — replaces hat-on-rectangle!)
//    Organic full-body noir trench-coat & fedora figure striding behind glass.
// ---------------------------------------------------------------------------
export function drawColdWarSpySilhouette(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: { sec: number; walkPhase: number },
) {
  ctx.clearRect(0, 0, W, H);
  const cx = W * 0.5;
  const phase = opts.walkPhase;
  const stride = Math.sin(phase) * 44;
  const bob = -Math.abs(Math.cos(phase)) * 7;

  const sil = "#0A090F";
  const rim = "rgba(255, 118, 128, 0.55)";

  ctx.save();
  // Articulated walking legs
  drawOrganicLimb(ctx, {
    x0: cx - 18,
    y0: 660 + bob,
    x1: cx - 26 - stride * 0.5,
    y1: 806,
    x2: cx - 38 - stride,
    y2: 954,
    w0: 56,
    w1: 46,
    w2: 36,
    fill: sil,
    shade: sil,
    ink: sil,
    foldHint: false,
  });
  drawOrganicLimb(ctx, {
    x0: cx + 22,
    y0: 660 + bob,
    x1: cx + 30 + stride * 0.5,
    y1: 806,
    x2: cx + 28 + stride,
    y2: 954,
    w0: 58,
    w1: 48,
    w2: 36,
    fill: sil,
    shade: sil,
    ink: sil,
    foldHint: false,
  });

  // Shoes
  ctx.fillStyle = sil;
  for (const [sx, sy] of [
    [cx - 34 - stride, 958],
    [cx + 34 + stride, 958],
  ]) {
    ctx.beginPath();
    ctx.ellipse(sx + 12, sy, 32, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Back arm carrying slim Cold War leather dossier briefcase
  const armS = stride * 0.5;
  drawOrganicLimb(ctx, {
    x0: cx - 64,
    y0: 392 + bob,
    x1: cx - 98 - armS * 0.4,
    y1: 516 + bob,
    x2: cx - 88 - armS * 0.8,
    y2: 632 + bob,
    w0: 46,
    w1: 38,
    w2: 30,
    fill: sil,
    shade: sil,
    ink: sil,
    foldHint: false,
  });
  // Briefcase silhouette
  ctx.fillStyle = sil;
  ctx.beginPath();
  ctx.roundRect(cx - 126 - armS * 0.8, 636 + bob, 92, 68, 8);
  ctx.fill();

  // Flowing belted trench coat torso with natural curved shoulders & raised collar
  const buildSilCoat = () => {
    ctx.beginPath();
    ctx.moveTo(cx - 72, 378 + bob);
    ctx.quadraticCurveTo(cx - 42, 344 + bob, cx - 22, 314 + bob); // raised back collar
    ctx.lineTo(cx + 26, 318 + bob);
    ctx.quadraticCurveTo(cx + 58, 346 + bob, cx + 82, 378 + bob);
    ctx.quadraticCurveTo(cx + 88, 468 + bob, cx + 72, 540 + bob); // belted waist cinch
    ctx.quadraticCurveTo(cx + 106, 650 + bob, cx + 118, 766 + bob); // coat flare
    ctx.quadraticCurveTo(cx, 782 + bob, cx - 114, 760 + bob);
    ctx.quadraticCurveTo(cx - 96, 646 + bob, cx - 72, 540 + bob);
    ctx.quadraticCurveTo(cx - 88, 466 + bob, cx - 72, 378 + bob);
    ctx.closePath();
  };
  ctx.fillStyle = sil;
  buildSilCoat();
  ctx.fill();

  // Front arm bent naturally (hand tucked near coat pocket / lapel)
  drawOrganicLimb(ctx, {
    x0: cx + 62,
    y0: 388 + bob,
    x1: cx + 96 + armS * 0.35,
    y1: 512 + bob,
    x2: cx + 64 + armS * 0.5,
    y2: 598 + bob,
    w0: 46,
    w1: 38,
    w2: 30,
    fill: sil,
    shade: sil,
    ink: sil,
    foldHint: false,
  });

  // Organic 3/4 human head & neck silhouette (jaw, chin, nose profile — ZERO floating gap!)
  ctx.fillStyle = sil;
  ctx.beginPath();
  ctx.moveTo(cx - 28, 330 + bob);
  ctx.lineTo(cx - 24, 286 + bob);
  ctx.quadraticCurveTo(cx - 46, 266 + bob, cx - 44, 226 + bob);
  ctx.quadraticCurveTo(cx - 40, 178 + bob, cx + 8, 178 + bob);
  ctx.quadraticCurveTo(cx + 48, 182 + bob, cx + 48, 224 + bob);
  ctx.lineTo(cx + 56, 246 + bob); // nose profile silhouette
  ctx.lineTo(cx + 46, 254 + bob);
  ctx.lineTo(cx + 42, 286 + bob); // jaw & chin
  ctx.quadraticCurveTo(cx + 28, 304 + bob, cx + 22, 330 + bob);
  ctx.closePath();
  ctx.fill();

  // Swept classic noir fedora firmly seated on head
  ctx.beginPath();
  ctx.ellipse(cx + 6, 206 + bob, 96, 18, -0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - 56, 204 + bob);
  ctx.quadraticCurveTo(cx - 50, 148 + bob, cx - 34, 136 + bob);
  ctx.quadraticCurveTo(cx + 4, 150 + bob, cx + 40, 138 + bob);
  ctx.quadraticCurveTo(cx + 54, 152 + bob, cx + 56, 202 + bob);
  ctx.closePath();
  ctx.fill();

  // Subtle backlit crimson rim edge along silhouette for eerie frosted-glass depth
  ctx.strokeStyle = rim;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx + 40, 140 + bob);
  ctx.quadraticCurveTo(cx + 54, 156 + bob, cx + 56, 200 + bob);
  ctx.moveTo(cx + 48, 224 + bob);
  ctx.lineTo(cx + 56, 246 + bob);
  ctx.lineTo(cx + 42, 286 + bob);
  ctx.moveTo(cx + 58, 348 + bob);
  ctx.quadraticCurveTo(cx + 84, 378 + bob, cx + 96 + armS * 0.35, 512 + bob);
  ctx.stroke();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 6. S12 Over-The-Shoulder Forensics Composition (replaces floating cylinder & box!)
//    (A) Curved organic OTS silhouette of Prof. Cleland's shoulder/head in FG
//    (B) Detailed wool trouser fob pocket + anatomical hand & twin-pronged tweezers
// ---------------------------------------------------------------------------
export function drawClelandOtsSilhouette(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  // Darkened curved shoulder, coat lapel & side of silver head/spectacle rim on far-left FG
  const grad = ctx.createLinearGradient(0, H * 0.25, W * 0.72, H);
  grad.addColorStop(0, "#1D222B");
  grad.addColorStop(1, "#0B0E14");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-20, H + 20);
  ctx.lineTo(-20, H * 0.28);
  // Side of aged head & temple
  ctx.quadraticCurveTo(W * 0.14, H * 0.26, W * 0.24, H * 0.34);
  ctx.quadraticCurveTo(W * 0.32, H * 0.44, W * 0.28, H * 0.54);
  // Curved neck into broad sloped lab-coat shoulder
  ctx.quadraticCurveTo(W * 0.34, H * 0.58, W * 0.56, H * 0.66);
  ctx.quadraticCurveTo(W * 0.72, H * 0.74, W * 0.78, H + 20);
  ctx.closePath();
  ctx.fill();

  // Warm overhead lamp rim highlight strictly along top curve of head & shoulder
  ctx.strokeStyle = "rgba(245, 212, 138, 0.55)";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(W * 0.04, H * 0.27);
  ctx.quadraticCurveTo(W * 0.22, H * 0.30, W * 0.29, H * 0.44);
  ctx.moveTo(W * 0.31, H * 0.56);
  ctx.quadraticCurveTo(W * 0.54, H * 0.65, W * 0.72, H * 0.78);
  ctx.stroke();

  // Subtle gold spectacle arm peeking near temple
  ctx.strokeStyle = "rgba(220, 184, 96, 0.6)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(W * 0.16, H * 0.43);
  ctx.lineTo(W * 0.29, H * 0.44);
  ctx.stroke();
  ctx.restore();
}

export function drawFobPocketExtraction(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  lift01: number,
) {
  ctx.clearRect(0, 0, W, H);
  const pal = CHAR_PALETTES.lab_neutral;
  ctx.save();

  // 1. Richly woven 1948 charcoal wool trousers laid across examination table
  const clothGrad = ctx.createLinearGradient(0, H * 0.52, 0, H);
  clothGrad.addColorStop(0, "#3A404B");
  clothGrad.addColorStop(0.5, "#2B303A");
  clothGrad.addColorStop(1, "#1D2129");
  ctx.fillStyle = clothGrad;
  ctx.beginPath();
  ctx.moveTo(40, H * 0.58);
  ctx.quadraticCurveTo(W * 0.5, H * 0.52, W - 40, H * 0.58);
  ctx.lineTo(W - 18, H * 0.96);
  ctx.lineTo(18, H * 0.96);
  ctx.closePath();
  ctx.fill();
  setInk(ctx, pal.ink, 5.5);
  ctx.stroke();

  // Diagonal wool twill & tailored waistband seam
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
  ctx.lineWidth = 2.5;
  for (let x = 0; x < W + 240; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, H * 0.52);
    ctx.lineTo(x - 160, H);
    ctx.stroke();
  }
  // Waistband horizontal stitching & belt loops
  ctx.strokeStyle = "#181C24";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(40, H * 0.65);
  ctx.quadraticCurveTo(W * 0.5, H * 0.60, W - 40, H * 0.65);
  ctx.stroke();
  ctx.setLineDash([8, 7]);
  ctx.strokeStyle = "rgba(220, 212, 196, 0.32)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(50, H * 0.635);
  ctx.quadraticCurveTo(W * 0.5, H * 0.585, W - 50, H * 0.635);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Belt loop left & right of fob pocket
  for (const bx of [W * 0.24, W * 0.76]) {
    ctx.fillStyle = "#333944";
    ctx.beginPath();
    ctx.roundRect(bx - 16, H * 0.56, 32, 92, 5);
    ctx.fill();
    setInk(ctx, pal.ink, 4);
    ctx.stroke();
  }

  // 2. Hidden watch / fob pocket slit recessed cleanly along waistband seam (shifted slightly left so full hand fits inside frame!)
  const px = W * 0.42;
  const py = H * 0.68;
  ctx.fillStyle = "#12151C";
  ctx.beginPath();
  ctx.ellipse(px, py, 94, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  setInk(ctx, pal.ink, 4.5);
  ctx.stroke();

  // 3. Tightly rolled aged paper slip ("Tamám Shud") rising smoothly out of the hidden pocket
  const slipY = py - 24 - lift01 * 175;
  const slipRot = 0.08 - lift01 * 0.14;
  ctx.save();
  ctx.translate(px, slipY);
  ctx.rotate(slipRot);

  // Warm golden aura around newly discovered clue
  const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, 128);
  aura.addColorStop(0, `rgba(245, 212, 128, ${0.26 + lift01 * 0.28})`);
  aura.addColorStop(1, "rgba(245, 212, 128, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 128, 0, Math.PI * 2);
  ctx.fill();

  // Rolled paper tube with spiral end curl & jagged torn edge
  const pg = ctx.createLinearGradient(-28, 0, 28, 0);
  pg.addColorStop(0, "#C7B896");
  pg.addColorStop(0.42, "#F4EAD0");
  pg.addColorStop(0.75, "#E2D5B5");
  pg.addColorStop(1, "#A89978");
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.roundRect(-24, -66, 48, 132, 8);
  ctx.fill();
  setInk(ctx, "#2A2218", 4.2);
  ctx.stroke();
  // Spiral rolled top opening
  ctx.fillStyle = "#B0A080";
  ctx.beginPath();
  ctx.ellipse(0, -64, 22, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -64, 11, 4, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Faint glimpse of printed dark serif ink peeking along curl
  ctx.fillStyle = "rgba(32, 26, 20, 0.55)";
  ctx.font = "italic 700 18px 'Georgia', serif";
  ctx.textAlign = "center";
  ctx.fillText("Tam...", 0, 8);
  ctx.restore();

  // Front lip of hidden fob pocket overlapping bottom of paper when lift01 is low
  ctx.fillStyle = "#313742";
  ctx.beginPath();
  ctx.moveTo(px - 102, py);
  ctx.quadraticCurveTo(px, py + 24, px + 102, py);
  ctx.lineTo(px + 102, py + 44);
  ctx.quadraticCurveTo(px, py + 62, px - 102, py + 44);
  ctx.closePath();
  ctx.fill();
  setInk(ctx, pal.ink, 4.5);
  ctx.stroke();

  // 4. Precision twin-pronged stainless steel forensic tweezers + Prof. Cleland's anatomical hand (100% framed!)
  const tipX = px + 8;
  const tipY = slipY - 24;
  const handleX = tipX + 168;
  const handleY = tipY - 118;

  // Lower & upper steel tweezer blades meeting cleanly at the rolled paper
  ctx.save();
  setInk(ctx, pal.ink, 4.2);
  ctx.fillStyle = "#C6D3DF";
  // Upper prong
  ctx.beginPath();
  ctx.moveTo(tipX - 8, tipY - 4);
  ctx.lineTo(handleX - 8, handleY - 18);
  ctx.lineTo(handleX + 6, handleY - 6);
  ctx.lineTo(tipX + 2, tipY + 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Lower prong
  ctx.fillStyle = "#95A5B5";
  ctx.beginPath();
  ctx.moveTo(tipX + 6, tipY + 12);
  ctx.lineTo(handleX + 10, handleY + 6);
  ctx.lineTo(handleX + 22, handleY + 16);
  ctx.lineTo(tipX + 12, tipY + 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Cream lab-coat cuff & anatomical pathologist hand gripping the tweezers from top-right
  const wristX = handleX + 86;
  const wristY = handleY - 44;
  drawOrganicLimb(ctx, {
    x0: W + 30,
    y0: handleY - 125,
    x1: wristX + 45,
    y1: wristY - 30,
    x2: wristX,
    y2: wristY,
    w0: 96,
    w1: 86,
    w2: 74,
    fill: pal.coat,
    shade: pal.coatShade,
    ink: pal.ink,
    inkWidth: 5,
    cuffShirtColor: pal.shirt,
    foldHint: false,
  });

  // Sculpted hand gripping tweezers (palm + thumb + index & middle fingers)
  ctx.save();
  ctx.translate(handleX + 38, handleY - 16);
  ctx.rotate(-0.62);
  setInk(ctx, pal.ink, 4.4);
  ctx.fillStyle = pal.skin;
  ctx.beginPath();
  ctx.moveTo(52, -30);
  ctx.quadraticCurveTo(10, -40, -42, -16); // index finger pressing top prong
  ctx.quadraticCurveTo(-56, -8, -44, 4);
  ctx.lineTo(-10, 4);
  ctx.quadraticCurveTo(-24, 18, -10, 28); // curled middle/ring fingers
  ctx.quadraticCurveTo(18, 38, 56, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Thumb pressing neatly on front of tweezers
  ctx.fillStyle = pal.skin;
  ctx.beginPath();
  ctx.moveTo(22, -6);
  ctx.quadraticCurveTo(-6, -12, -32, 8);
  ctx.quadraticCurveTo(-36, 20, -16, 22);
  ctx.quadraticCurveTo(10, 18, 30, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 7. S22 Sculptural 1948 Police Plaster Cast Bust + Nitrile-Gloved Researcher Hand
//    Replaces snowman sphere + cone nose + stabbing black stick!
//    Matches the EXACT facial structure of the Somerton Man (S01/S02/S25).
// ---------------------------------------------------------------------------
export function drawPlasterCastBust(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.clearRect(0, 0, W, H);
  const cx = W * 0.5;
  const cy = H * 0.44;
  const ink = "#0D1A24";
  const plasterLit = "#DCEAEF";
  const plasterMid = "#B4CCD6";
  const plasterShade = "#6D8C9C";
  const plasterDeep = "#3B5564";
  const cyanRim = "#7CEEFF";

  ctx.save();
  // Grounded contact shadow on lab specimen mat
  ctx.fillStyle = "rgba(4, 12, 20, 0.55)";
  ctx.beginPath();
  ctx.ellipse(cx, 916, 215, 28, 0, 0, Math.PI * 2);
  ctx.fill();

  // 1. Broad sculptural plaster shoulders & museum cast plinth (anchored at y=910)
  const buildBustBase = () => {
    ctx.beginPath();
    ctx.moveTo(cx - 196, 908);
    ctx.lineTo(cx - 210, 796);
    ctx.quadraticCurveTo(cx - 208, 692, cx - 156, 650);
    ctx.quadraticCurveTo(cx - 102, 616, cx - 58, 600);
    ctx.lineTo(cx + 58, 600);
    ctx.quadraticCurveTo(cx + 102, 616, cx + 156, 650);
    ctx.quadraticCurveTo(cx + 208, 692, cx + 210, 796);
    ctx.lineTo(cx + 196, 908);
    ctx.quadraticCurveTo(cx, 926, cx - 196, 908);
    ctx.closePath();
  };
  const baseGrad = ctx.createLinearGradient(cx - 200, 620, cx + 200, 880);
  baseGrad.addColorStop(0, plasterShade);
  baseGrad.addColorStop(0.45, plasterMid);
  baseGrad.addColorStop(0.85, plasterLit);
  baseGrad.addColorStop(1, "#C6E2EC");
  ctx.fillStyle = baseGrad;
  buildBustBase();
  ctx.fill();

  ctx.save();
  buildBustBase();
  ctx.clip();
  // Sculpted clavicle / collar hollow shading
  ctx.fillStyle = plasterShade;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(cx - 220, 590);
  ctx.lineTo(cx - 14, 590);
  ctx.lineTo(cx - 38, 930);
  ctx.lineTo(cx - 220, 930);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  // Subtle archival plaster cast label plate safely raised above bench edge
  ctx.fillStyle = "#162A38";
  ctx.fillRect(cx - 108, 822, 216, 42);
  setInk(ctx, "#66E3FF", 2.5);
  ctx.strokeRect(cx - 108, 822, 216, 42);
  ctx.fillStyle = "#B8EEFA";
  ctx.font = "800 18px 'Bahnschrift', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("GIPS POLISI · SAPOL 1948", cx, 849);
  // Cool cyan rim along right shoulder
  ctx.strokeStyle = cyanRim;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx + 62, 604);
  ctx.quadraticCurveTo(cx + 154, 646, cx + 204, 720);
  ctx.stroke();
  ctx.restore();

  setInk(ctx, ink, 5.8);
  buildBustBase();
  ctx.stroke();

  // 2. Sculptural plaster neck with sternocleidomastoid ridges & under-chin shadow
  ctx.fillStyle = plasterMid;
  ctx.beginPath();
  ctx.moveTo(cx - 58, 496);
  ctx.quadraticCurveTo(cx - 54, 558, cx - 72, 616);
  ctx.quadraticCurveTo(cx, 636, cx + 72, 616);
  ctx.quadraticCurveTo(cx + 54, 558, cx + 58, 496);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = plasterDeep;
  ctx.beginPath();
  ctx.moveTo(cx - 58, 498);
  ctx.lineTo(cx + 58, 498);
  ctx.lineTo(cx + 30, 554);
  ctx.lineTo(cx - 36, 550);
  ctx.closePath();
  ctx.fill();

  // 3. Sculpted plaster ears (sleek anatomical proportion matching S25 closeup)
  for (const s of [-1, 1] as const) {
    ctx.fillStyle = s > 0 ? plasterLit : plasterShade;
    ctx.beginPath();
    ctx.ellipse(cx + s * 112, cy - 6, 15, 32, s * -0.1, 0, Math.PI * 2);
    ctx.fill();
    setInk(ctx, ink, 4.8);
    ctx.stroke();
  }

  // 4. Sculpted plaster head matching Somerton Man's exact facial anatomy!
  const buildCastHead = () => {
    ctx.beginPath();
    ctx.moveTo(cx - 112, cy - 78);
    ctx.quadraticCurveTo(cx - 116, cy - 182, cx, cy - 190);
    ctx.quadraticCurveTo(cx + 116, cy - 182, cx + 112, cy - 78);
    ctx.lineTo(cx + 102, cy + 16);
    ctx.lineTo(cx + 64, cy + 84);
    ctx.quadraticCurveTo(cx, cy + 112, cx - 64, cy + 84);
    ctx.lineTo(cx - 102, cy + 16);
    ctx.closePath();
  };
  const headGrad = ctx.createLinearGradient(cx - 110, cy - 120, cx + 110, cy + 80);
  headGrad.addColorStop(0, plasterShade);
  headGrad.addColorStop(0.45, plasterMid);
  headGrad.addColorStop(0.82, plasterLit);
  headGrad.addColorStop(1, "#E5F5FA");
  ctx.fillStyle = headGrad;
  buildCastHead();
  ctx.fill();

  ctx.save();
  buildCastHead();
  ctx.clip();
  // Sculpted classical plaster shadow planes (left brow, cheek, jaw)
  ctx.fillStyle = plasterShade;
  ctx.globalAlpha = 0.6;
  ctx.beginPath();
  ctx.moveTo(cx - 125, cy - 200);
  ctx.lineTo(cx - 12, cy - 200);
  ctx.lineTo(cx - 20, cy - 30);
  ctx.lineTo(cx - 8, cy + 28);
  ctx.lineTo(cx - 32, cy + 120);
  ctx.lineTo(cx - 125, cy + 120);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Sculpted eye-socket shadow hollows
  ctx.fillStyle = plasterDeep;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.ellipse(cx - 46, cy - 26, 28, 16, 0.08, 0, Math.PI * 2);
  ctx.ellipse(cx + 46, cy - 26, 28, 16, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Cyan laboratory rim highlight along right contour
  ctx.strokeStyle = cyanRim;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx + 108, cy - 82);
  ctx.lineTo(cx + 98, cy + 16);
  ctx.lineTo(cx + 60, cy + 80);
  ctx.stroke();
  ctx.restore();

  setInk(ctx, ink, 5.8);
  buildCastHead();
  ctx.stroke();

  // 5. Sculpted plaster hair waves (matching Somerton Man's 1948 side-part hair!)
  ctx.fillStyle = plasterMid;
  ctx.beginPath();
  ctx.moveTo(cx - 116, cy - 48);
  ctx.quadraticCurveTo(cx - 124, cy - 196, cx - 14, cy - 210);
  ctx.quadraticCurveTo(cx + 126, cy - 210, cx + 118, cy - 48);
  ctx.lineTo(cx + 102, cy - 88);
  ctx.quadraticCurveTo(cx + 62, cy - 142, cx - 22, cy - 138);
  ctx.lineTo(cx - 48, cy - 114);
  ctx.lineTo(cx - 56, cy - 134);
  ctx.quadraticCurveTo(cx - 90, cy - 122, cx - 104, cy - 84);
  ctx.closePath();
  ctx.fill();
  setInk(ctx, ink, 5.2);
  ctx.stroke();

  // Sculpted hair plaster ridges
  setInk(ctx, plasterDeep, 2.8);
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(cx - 50, cy - 166);
  ctx.quadraticCurveTo(cx + 12, cy - 182, cx + 76, cy - 148);
  ctx.moveTo(cx - 32, cy - 146);
  ctx.quadraticCurveTo(cx + 22, cy - 158, cx + 88, cy - 122);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // 6. Sculpted plaster facial anatomy (brow ridge, closed eyes, sculpted nose, quiet lips)
  setInk(ctx, plasterDeep, 4.4);
  ctx.beginPath();
  ctx.moveTo(cx - 74, cy - 46);
  ctx.quadraticCurveTo(cx - 46, cy - 52, cx - 20, cy - 44);
  ctx.moveTo(cx + 20, cy - 44);
  ctx.quadraticCurveTo(cx + 46, cy - 52, cx + 74, cy - 46);
  ctx.stroke();

  setInk(ctx, ink, 4);
  ctx.beginPath();
  ctx.moveTo(cx - 70, cy - 20);
  ctx.quadraticCurveTo(cx - 46, cy - 10, cx - 24, cy - 20);
  ctx.moveTo(cx + 24, cy - 20);
  ctx.quadraticCurveTo(cx + 46, cy - 10, cx + 70, cy - 20);
  ctx.stroke();

  // Sculpted classical nose bridge + cast shadow (NOT a pointed cone!)
  ctx.fillStyle = plasterDeep;
  ctx.globalAlpha = 0.48;
  ctx.beginPath();
  ctx.moveTo(cx - 4, cy - 38);
  ctx.lineTo(cx - 18, cy + 20);
  ctx.lineTo(cx - 4, cy + 28);
  ctx.lineTo(cx + 14, cy + 22);
  ctx.lineTo(cx + 2, cy - 36);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  setInk(ctx, ink, 4.2);
  ctx.beginPath();
  ctx.moveTo(cx + 2, cy - 40);
  ctx.lineTo(cx + 10, cy + 16);
  ctx.quadraticCurveTo(cx, cy + 24, cx - 12, cy + 18);
  ctx.stroke();

  // Sculpted plaster lips
  setInk(ctx, ink, 3.8);
  ctx.beginPath();
  ctx.moveTo(cx - 32, cy + 54);
  ctx.quadraticCurveTo(cx, cy + 59, cx + 32, cy + 54);
  ctx.stroke();
  setInk(ctx, plasterDeep, 2.6);
  ctx.beginPath();
  ctx.moveTo(cx - 18, cy + 68);
  ctx.quadraticCurveTo(cx, cy + 72, cx + 18, cy + 68);
  ctx.stroke();

  ctx.restore();
}

export function drawForensicHandForceps(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  lift01: number,
) {
  ctx.clearRect(0, 0, W, H);
  const ink = "#09121B";
  const glove = "#4FA6C4";
  const gloveShade = "#2E6D86";
  const gloveHighlight = "#90DEF2";

  ctx.save();
  // Hair tip starts directly on the sculpted upper-right hair temple of the plaster cast
  // (never touching the closed eye on frame 0!) and lifts cleanly upward below the title.
  const tipX = W * 0.30 + lift01 * 38;
  const tipY = H * 0.35 - lift01 * 48;
  const gripX = tipX + 168;
  const gripY = tipY - 52;

  // 1. Delicate shimmering extracted hair strand with soft cyan follicle glow
  const hairGlow = ctx.createRadialGradient(tipX - 6, tipY + 34, 4, tipX - 6, tipY + 34, 62);
  hairGlow.addColorStop(0, "rgba(102, 227, 255, 0.52)");
  hairGlow.addColorStop(1, "rgba(102, 227, 255, 0)");
  ctx.fillStyle = hairGlow;
  ctx.beginPath();
  ctx.arc(tipX - 6, tipY + 34, 62, 0, Math.PI * 2);
  ctx.fill();

  // Fine organic curved dark-gold/cyan-lit hair strand + root bulb cleanly lifted from temple hair
  ctx.strokeStyle = "#8DF2FF";
  ctx.lineWidth = 4.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.bezierCurveTo(tipX - 18, tipY + 36, tipX + 12, tipY + 76, tipX - 12, tipY + 118);
  ctx.stroke();
  ctx.strokeStyle = "#2A2420";
  ctx.lineWidth = 2.0;
  ctx.stroke();
  // Microscopic hair root follicle highlight
  ctx.fillStyle = "#CCF8FF";
  ctx.beginPath();
  ctx.ellipse(tipX - 12, tipY + 120, 4.5, 7, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // 2. Twin-pronged stainless steel laboratory forceps (NEVER a black stick!)
  setInk(ctx, ink, 3.8);
  ctx.fillStyle = "#D4E8F2";
  ctx.beginPath();
  ctx.moveTo(tipX - 3, tipY - 3);
  ctx.lineTo(gripX - 6, gripY - 14);
  ctx.lineTo(gripX + 8, gripY - 4);
  ctx.lineTo(tipX + 4, tipY + 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#95B3C4";
  ctx.beginPath();
  ctx.moveTo(tipX + 3, tipY + 6);
  ctx.lineTo(gripX + 10, gripY + 6);
  ctx.lineTo(gripX + 20, gripY + 16);
  ctx.lineTo(tipX + 8, tipY + 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 3. White modern lab coat cuff & blue nitrile-gloved Forensic Researcher hand (2022)
  drawOrganicLimb(ctx, {
    x0: W + 44,
    y0: gripY - 64,
    x1: gripX + 128,
    y1: gripY - 36,
    x2: gripX + 68,
    y2: gripY - 18,
    w0: 92,
    w1: 80,
    w2: 66,
    fill: "#D8EBF4",
    shade: "#98B9C8",
    ink,
    inkWidth: 4.8,
    foldHint: false,
  });

  // Nitrile-gloved wrist, palm, thumb & precision-pinching fingers
  ctx.save();
  ctx.translate(gripX + 36, gripY - 8);
  ctx.rotate(-0.36);
  setInk(ctx, ink, 4.2);
  ctx.fillStyle = glove;
  ctx.beginPath();
  ctx.moveTo(56, -28);
  ctx.quadraticCurveTo(10, -38, -42, -14);
  ctx.quadraticCurveTo(-56, -6, -42, 6);
  ctx.lineTo(-10, 6);
  ctx.quadraticCurveTo(-22, 18, -8, 28);
  ctx.quadraticCurveTo(22, 38, 58, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Shaded underside of glove
  ctx.fillStyle = gloveShade;
  ctx.beginPath();
  ctx.moveTo(-6, 12);
  ctx.quadraticCurveTo(20, 22, 54, 14);
  ctx.lineTo(54, 22);
  ctx.quadraticCurveTo(20, 34, -8, 26);
  ctx.closePath();
  ctx.fill();

  // Gloved thumb pinching front of forceps
  ctx.fillStyle = glove;
  ctx.beginPath();
  ctx.moveTo(22, -4);
  ctx.quadraticCurveTo(-4, -12, -32, 8);
  ctx.quadraticCurveTo(-36, 20, -14, 22);
  ctx.quadraticCurveTo(12, 18, 32, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Specular nitrile highlight
  ctx.strokeStyle = gloveHighlight;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(32, -22);
  ctx.quadraticCurveTo(2, -26, -28, -12);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}
