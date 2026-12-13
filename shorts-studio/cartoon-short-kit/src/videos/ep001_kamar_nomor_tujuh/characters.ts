/**
 * Original adult editorial 2D character art for EP001 — "Kamar Nomor Tujuh".
 *
 * Style: Moody Editorial 2D-on-3D (~5.1 head heights, crisp monoline ink #11131C,
 * two-tone cel shading, solid dark under-chin occlusion wedge, angular cheekbone
 * shading, lighting-reactive rim highlights).
 *
 * Originality guarantee: 100% original Indonesian boarding-house caretaker design;
 * zero copied faces, blush ovals, dot-speckled hair, outfits, or emblems from any
 * reference video or upstream bean-head template.
 */

export type LightTheme = "amber_hall" | "cyan_room" | "crimson_twist" | "dim_slate";

export type CaretakerExpr =
  | "calm"
  | "listening"
  | "uneasy"
  | "tremble"
  | "dread"
  | "shock"
  | "hollow";

interface ThemePalette {
  skinBase: string;
  skinShadow: string;
  skinDeep: string;
  jacketBase: string;
  jacketShadow: string;
  shirtBase: string;
  shirtShadow: string;
  pantsBase: string;
  pantsShadow: string;
  hairBase: string;
  hairGrey: string;
  rimColor: string;
  ink: string;
  chinOcclusion: string;
}

const PALETTES: Record<LightTheme, ThemePalette> = {
  amber_hall: {
    skinBase: "#C9936D",
    skinShadow: "#8E6046",
    skinDeep: "#5D3B2C",
    jacketBase: "#3A494B",
    jacketShadow: "#212B2F",
    shirtBase: "#C8BBA8",
    shirtShadow: "#8D8070",
    pantsBase: "#212734",
    pantsShadow: "#131721",
    hairBase: "#1B1E28",
    hairGrey: "#788092",
    rimColor: "#F5B567",
    ink: "#10121B",
    chinOcclusion: "#0B0D14",
  },
  cyan_room: {
    skinBase: "#8EAAB6",
    skinShadow: "#526B7B",
    skinDeep: "#2D3F4D",
    jacketBase: "#2B3E4A",
    jacketShadow: "#16232D",
    shirtBase: "#9CBAC7",
    shirtShadow: "#5D7A8A",
    pantsBase: "#1A2431",
    pantsShadow: "#0F1620",
    hairBase: "#121A24",
    hairGrey: "#648394",
    rimColor: "#7AE4FF",
    ink: "#090E16",
    chinOcclusion: "#070B12",
  },
  crimson_twist: {
    skinBase: "#A87C75",
    skinShadow: "#684445",
    skinDeep: "#3D2327",
    jacketBase: "#2F353F",
    jacketShadow: "#191C26",
    shirtBase: "#ACA19B",
    shirtShadow: "#6D6260",
    pantsBase: "#1B1E2A",
    pantsShadow: "#10121B",
    hairBase: "#14151F",
    hairGrey: "#6B6B7A",
    rimColor: "#E85B68",
    ink: "#0B0B12",
    chinOcclusion: "#08080D",
  },
  dim_slate: {
    skinBase: "#A38371",
    skinShadow: "#685147",
    skinDeep: "#3F302C",
    jacketBase: "#2C3942",
    jacketShadow: "#19222A",
    shirtBase: "#A3A09A",
    shirtShadow: "#6C6A68",
    pantsBase: "#1B2230",
    pantsShadow: "#101520",
    hairBase: "#161A24",
    hairGrey: "#667082",
    rimColor: "#8DB4D9",
    ink: "#0C0F17",
    chinOcclusion: "#080B12",
  },
};

const setupInk = (ctx: CanvasRenderingContext2D, color: string, width: number) => {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
};

/** Full-body 3/4 rear silhouette walking down corridor (600x1000, foot y = 968). */
export const drawCaretakerBackWalk = (
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: {
    walkPhase: number;
    theme: LightTheme;
    holdingKeys?: boolean;
    headLook?: number; // -1 left .. +1 right
  },
): void => {
  ctx.clearRect(0, 0, W, H);
  const p = PALETTES[opts.theme];
  const stride = Math.sin(opts.walkPhase);
  const bob = Math.abs(Math.sin(opts.walkPhase)) * -10;
  const cx = W * 0.5;
  const look = opts.headLook ?? 0;

  ctx.save();
  ctx.translate(cx, bob);
  setupInk(ctx, p.ink, 6.5);

  // Back/left leg
  const lOff = stride * 26;
  ctx.fillStyle = p.pantsShadow;
  ctx.beginPath();
  ctx.moveTo(-58, 560);
  ctx.lineTo(-10, 560);
  ctx.lineTo(-22 - lOff * 0.4, 935 + lOff * 0.35);
  ctx.lineTo(-76 - lOff * 0.4, 935 + lOff * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Left shoe
  ctx.fillStyle = "#12151E";
  ctx.beginPath();
  ctx.roundRect(-84 - lOff * 0.4, 926 + lOff * 0.35, 68, 34, 10);
  ctx.fill();
  ctx.stroke();

  // Right leg (slightly closer to camera)
  const rOff = -stride * 26;
  ctx.fillStyle = p.pantsBase;
  ctx.beginPath();
  ctx.moveTo(4, 560);
  ctx.lineTo(66, 560);
  ctx.lineTo(74 - rOff * 0.4, 940 + rOff * 0.35);
  ctx.lineTo(14 - rOff * 0.4, 940 + rOff * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Right trouser crease shadow
  ctx.fillStyle = p.pantsShadow;
  ctx.beginPath();
  ctx.moveTo(4, 565);
  ctx.lineTo(30, 565);
  ctx.lineTo(32 - rOff * 0.4, 936 + rOff * 0.35);
  ctx.lineTo(14 - rOff * 0.4, 936 + rOff * 0.35);
  ctx.closePath();
  ctx.fill();

  // Right shoe
  ctx.fillStyle = "#141822";
  ctx.beginPath();
  ctx.roundRect(10 - rOff * 0.4, 930 + rOff * 0.35, 72, 35, 10);
  ctx.fill();
  ctx.stroke();

  // Left arm swinging gently
  ctx.save();
  ctx.translate(-92, 310);
  ctx.rotate(-stride * 0.1 + 0.08);
  ctx.fillStyle = p.jacketShadow;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-32, 22);
  ctx.lineTo(-42, 232);
  ctx.lineTo(-4, 236);
  ctx.lineTo(16, 48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Hand
  ctx.fillStyle = p.skinShadow;
  ctx.beginPath();
  ctx.ellipse(-22, 254, 15, 22, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Right arm holding brass spare key ring
  ctx.save();
  ctx.translate(94, 308);
  ctx.rotate(stride * 0.08 - (opts.holdingKeys ? 0.18 : 0.05));
  ctx.fillStyle = p.jacketBase;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(36, 20);
  ctx.lineTo(44, 212);
  ctx.lineTo(4, 216);
  ctx.lineTo(-14, 52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Warm rim highlight along outer right sleeve
  ctx.strokeStyle = p.rimColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(31, 24);
  ctx.lineTo(39, 206);
  ctx.stroke();
  setupInk(ctx, p.ink, 5.5);
  // Hand
  ctx.fillStyle = p.skinBase;
  ctx.beginPath();
  ctx.ellipse(24, 234, 16, 21, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (opts.holdingKeys) {
    // Glinting brass key ring & wooden "7" tag
    ctx.strokeStyle = "#E6BD63";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(36, 250, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#D8AB4E";
    ctx.fillRect(34, 260, 6, 30);
    ctx.fillRect(39, 280, 7, 5);
    ctx.fillStyle = "#B89563";
    ctx.fillRect(19, 259, 13, 24);
  }
  ctx.restore();

  // Olive-slate utility jacket torso (broad adult editorial silhouette, ~5.1 heads)
  const hemSway = stride * 5;
  ctx.fillStyle = p.jacketBase;
  ctx.beginPath();
  ctx.moveTo(-98, 302);
  ctx.quadraticCurveTo(-50, 266, 0, 264);
  ctx.quadraticCurveTo(56, 266, 102, 300);
  ctx.lineTo(88 + hemSway, 594);
  ctx.quadraticCurveTo(0, 608, -86 + hemSway, 592);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Left back shadow plane + vertical yoke & crease ticks
  ctx.fillStyle = p.jacketShadow;
  ctx.beginPath();
  ctx.moveTo(-98, 302);
  ctx.quadraticCurveTo(-50, 268, -8, 266);
  ctx.lineTo(-18 + hemSway, 598);
  ctx.lineTo(-86 + hemSway, 592);
  ctx.closePath();
  ctx.fill();

  // Subtle jacket shoulder yoke line & fold ticks
  setupInk(ctx, p.ink, 3.5);
  ctx.beginPath();
  ctx.moveTo(-84, 344);
  ctx.quadraticCurveTo(0, 354, 86, 344);
  ctx.moveTo(-42, 435);
  ctx.lineTo(-32, 498);
  ctx.moveTo(40, 442);
  ctx.lineTo(32, 512);
  ctx.stroke();

  // Overhead warm corridor rim highlight on jacket shoulders & collar
  ctx.strokeStyle = p.rimColor;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-88, 298);
  ctx.quadraticCurveTo(-46, 272, -16, 268);
  ctx.moveTo(20, 268);
  ctx.quadraticCurveTo(58, 272, 94, 297);
  ctx.stroke();

  // Folded jacket collar
  setupInk(ctx, p.ink, 5.5);
  ctx.fillStyle = p.jacketShadow;
  ctx.beginPath();
  ctx.moveTo(-44, 268);
  ctx.lineTo(44, 268);
  ctx.lineTo(36, 238);
  ctx.lineTo(-36, 238);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Neck
  ctx.fillStyle = p.skinShadow;
  ctx.beginPath();
  ctx.rect(-25, 200, 50, 46);
  ctx.fill();
  ctx.stroke();

  // Head (rear 3/4 view with silver temple streaks & optional cheek peek when turning)
  ctx.save();
  ctx.translate(look * 8, 146);
  ctx.rotate(look * 0.08);
  // Ears
  ctx.fillStyle = p.skinShadow;
  ctx.beginPath();
  ctx.ellipse(-52, 8, 10, 19, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = p.skinBase;
  ctx.beginPath();
  ctx.ellipse(52, 8, 10, 19, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Jaw peek on side if looking slightly sideways
  if (Math.abs(look) > 0.15) {
    const side = Math.sign(look);
    ctx.fillStyle = p.skinBase;
    ctx.beginPath();
    ctx.moveTo(side * 30, 8);
    ctx.lineTo(side * 58, 18);
    ctx.lineTo(side * 46, 62);
    ctx.lineTo(side * 12, 68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Cranium / short combed-back dark hair
  ctx.fillStyle = p.hairBase;
  ctx.beginPath();
  ctx.moveTo(-54, 12);
  ctx.bezierCurveTo(-58, -58, -32, -88, 2, -88);
  ctx.bezierCurveTo(38, -88, 58, -56, 54, 12);
  ctx.lineTo(42, 62);
  ctx.quadraticCurveTo(0, 74, -42, 62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle silver-grey temple streaks (clean editorial lines, NO dot speckles)
  ctx.strokeStyle = p.hairGrey;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-48, 0);
  ctx.lineTo(-42, 34);
  ctx.moveTo(46, -2);
  ctx.lineTo(40, 32);
  ctx.moveTo(37, -10);
  ctx.lineTo(31, 24);
  ctx.stroke();

  // Crisp overhead light rim on top of hair
  ctx.strokeStyle = p.rimColor;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(0, -14, 62, -Math.PI * 0.78, -Math.PI * 0.22);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
};

/** 3/4 side profile pausing beside Room 7 door, listening closely (600x1000, foot y = 968). */
export const drawCaretakerSideListen = (
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: {
    breath: number;
    flinch: number; // 0..1 recoil when knock strikes
    theme: LightTheme;
    facing?: 1 | -1; // 1 = facing right (toward door), -1 = facing left
    blink?: boolean;
    expr?: CaretakerExpr;
  },
): void => {
  ctx.clearRect(0, 0, W, H);
  const p = PALETTES[opts.theme];
  const facing = opts.facing ?? 1;
  const breathY = Math.sin(opts.breath) * -3.5;
  const recoilX = -opts.flinch * 16;

  ctx.save();
  ctx.translate(W * 0.5 + recoilX * facing, 0);
  ctx.scale(facing, 1);
  setupInk(ctx, p.ink, 6.2);

  // Legs (planted cautious stance)
  ctx.fillStyle = p.pantsShadow;
  ctx.beginPath();
  ctx.moveTo(-36, 565);
  ctx.lineTo(14, 565);
  ctx.lineTo(-22, 936);
  ctx.lineTo(-68, 936);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#11151E";
  ctx.beginPath();
  ctx.roundRect(-72, 926, 78, 34, 10);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.pantsBase;
  ctx.beginPath();
  ctx.moveTo(-6, 565);
  ctx.lineTo(54, 565);
  ctx.lineTo(66, 940);
  ctx.lineTo(14, 940);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#141822";
  ctx.beginPath();
  ctx.roundRect(10, 930, 88, 35, 11);
  ctx.fill();
  ctx.stroke();

  // Upper body with subtle breathing lean toward door
  ctx.save();
  ctx.translate(0, breathY);
  ctx.rotate(0.05 - opts.flinch * 0.06);

  // Cream henley undershirt peek in front
  ctx.fillStyle = p.shirtBase;
  ctx.beginPath();
  ctx.moveTo(14, 282);
  ctx.lineTo(68, 306);
  ctx.lineTo(58, 566);
  ctx.lineTo(6, 566);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Olive-slate jacket side silhouette
  ctx.fillStyle = p.jacketBase;
  ctx.beginPath();
  ctx.moveTo(-78, 308);
  ctx.quadraticCurveTo(-24, 266, 40, 276);
  ctx.lineTo(34, 588);
  ctx.lineTo(-76, 584);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Back shadow wedge
  ctx.fillStyle = p.jacketShadow;
  ctx.beginPath();
  ctx.moveTo(-78, 308);
  ctx.lineTo(-22, 282);
  ctx.lineTo(-28, 584);
  ctx.lineTo(-76, 584);
  ctx.closePath();
  ctx.fill();

  // Front bent arm holding brass key ring near chest
  ctx.fillStyle = p.jacketBase;
  ctx.beginPath();
  ctx.moveTo(-26, 316);
  ctx.lineTo(22, 324);
  ctx.lineTo(28, 434);
  ctx.lineTo(108, 424);
  ctx.lineTo(110, 464);
  ctx.lineTo(0, 480);
  ctx.lineTo(-34, 446);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hand gripping spare key
  ctx.fillStyle = p.skinBase;
  ctx.beginPath();
  ctx.roundRect(104, 420, 44, 36, 12);
  ctx.fill();
  ctx.stroke();
  // Brass key & tag
  ctx.strokeStyle = "#E9C168";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(146, 442, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#D8AA4C";
  ctx.fillRect(150, 438, 28, 7);
  ctx.fillRect(168, 444, 6, 8);
  ctx.fillStyle = "#C19B64";
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 2.5;
  ctx.fillRect(136, 456, 16, 26);
  ctx.strokeRect(136, 456, 16, 26);

  // Jacket collar
  setupInk(ctx, p.ink, 5.5);
  ctx.fillStyle = p.jacketShadow;
  ctx.beginPath();
  ctx.moveTo(-36, 276);
  ctx.lineTo(26, 276);
  ctx.lineTo(14, 240);
  ctx.lineTo(-30, 244);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Neck + solid dark under-chin shadow wedge
  ctx.fillStyle = p.skinShadow;
  ctx.beginPath();
  ctx.rect(-18, 200, 46, 52);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = p.chinOcclusion;
  ctx.beginPath();
  ctx.moveTo(-8, 200);
  ctx.lineTo(30, 200);
  ctx.lineTo(26, 232);
  ctx.closePath();
  ctx.fill();

  // Adult editorial profile head
  ctx.save();
  ctx.translate(16, 142);
  ctx.rotate(0.04 - opts.flinch * 0.08);
  ctx.fillStyle = p.skinBase;
  ctx.beginPath();
  ctx.moveTo(-38, -56);
  ctx.lineTo(36, -54);
  ctx.lineTo(46, -12);
  ctx.lineTo(64, 14); // strong straight nose bridge
  ctx.lineTo(48, 22);
  ctx.lineTo(50, 38);
  ctx.lineTo(42, 56);
  ctx.lineTo(32, 70); // squared angular chin
  ctx.lineTo(-22, 66);
  ctx.lineTo(-42, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Angular cheekbone shadow wedge (original signature)
  ctx.fillStyle = p.skinShadow;
  ctx.beginPath();
  ctx.moveTo(-34, 4);
  ctx.lineTo(14, 12);
  ctx.lineTo(2, 46);
  ctx.lineTo(26, 66);
  ctx.lineTo(-22, 66);
  ctx.lineTo(-40, 24);
  ctx.closePath();
  ctx.fill();

  // Crisp front rim light along forehead, nose, chin
  ctx.strokeStyle = p.rimColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(35, -50);
  ctx.lineTo(44, -12);
  ctx.lineTo(60, 14);
  ctx.moveTo(46, 40);
  ctx.lineTo(34, 67);
  ctx.stroke();

  // Eye & tense eyebrow
  setupInk(ctx, p.ink, 4);
  const tense = opts.expr === "shock" || opts.flinch > 0.3;
  if (opts.blink) {
    ctx.beginPath();
    ctx.moveTo(22, -4);
    ctx.lineTo(38, -4);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#EAE4DA";
    ctx.beginPath();
    ctx.ellipse(30, -5, 9, tense ? 7 : 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#101218";
    ctx.beginPath();
    ctx.arc(34, -5, tense ? 2.6 : 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Tired under-eye hollow tick
  ctx.strokeStyle = p.skinDeep;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(20, 6);
  ctx.quadraticCurveTo(30, 10, 39, 6);
  ctx.stroke();

  // Eyebrow
  setupInk(ctx, p.hairBase, 6);
  ctx.beginPath();
  ctx.moveTo(16, tense ? -21 : -16);
  ctx.lineTo(42, tense ? -16 : -19);
  ctx.stroke();

  // Short neat trimmed mustache + mouth
  ctx.fillStyle = p.hairBase;
  ctx.beginPath();
  ctx.moveTo(28, 30);
  ctx.lineTo(50, 28);
  ctx.lineTo(48, 36);
  ctx.lineTo(26, 35);
  ctx.closePath();
  ctx.fill();
  setupInk(ctx, p.ink, 3.2);
  ctx.beginPath();
  ctx.moveTo(31, 44);
  ctx.lineTo(46, tense ? 46 : 43);
  ctx.stroke();

  // Hair cap (short combed-back with silver temple streak)
  setupInk(ctx, p.ink, 5.5);
  ctx.fillStyle = p.hairBase;
  ctx.beginPath();
  ctx.moveTo(-48, 12);
  ctx.bezierCurveTo(-56, -56, -24, -84, 16, -82);
  ctx.bezierCurveTo(44, -80, 48, -62, 42, -48);
  ctx.lineTo(8, -50);
  ctx.lineTo(-10, -24);
  ctx.lineTo(-14, 12);
  ctx.lineTo(-34, 42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = p.hairGrey;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-16, -22);
  ctx.lineTo(-22, 8);
  ctx.moveTo(-26, -16);
  ctx.lineTo(-30, 14);
  ctx.stroke();

  // Ear
  setupInk(ctx, p.ink, 4.5);
  ctx.fillStyle = p.skinShadow;
  ctx.beginPath();
  ctx.ellipse(-20, 10, 11, 18, -0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
  ctx.restore();
  ctx.restore();
};

/** High-resolution expressive 3/4 front editorial portrait (720x1080) for close-up reactions & head turns. */
export const drawCaretakerPortrait = (
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: {
    theme: LightTheme;
    expr: CaretakerExpr;
    blink: boolean;
    lookX: number; // -1..1
    lookY: number; // -1..1
    headTurn: number; // -1 (left) .. 0 (front) .. +1 (right)
    breath: number;
    rimSide?: "left" | "right" | "bottom" | "top";
    tremble?: number; // 0..1
    sweat?: boolean;
  },
): void => {
  ctx.clearRect(0, 0, W, H);
  const p = PALETTES[opts.theme];
  const rimSide = opts.rimSide ?? "left";
  const breathY = Math.sin(opts.breath) * -5;
  const tx = (opts.tremble ?? 0) * Math.sin(opts.breath * 19.0) * 3.5;
  const cx = W * 0.5 + tx;

  ctx.save();
  ctx.translate(cx, breathY);
  setupInk(ctx, p.ink, 7.5);

  // Broad adult shoulders & unbuttoned olive-slate jacket (lower half of portrait)
  ctx.fillStyle = p.jacketBase;
  ctx.beginPath();
  ctx.moveTo(-305, H + 20);
  ctx.lineTo(-278, 742);
  ctx.quadraticCurveTo(-185, 650, -96, 628);
  ctx.lineTo(96, 628);
  ctx.quadraticCurveTo(185, 650, 278, 742);
  ctx.lineTo(305, H + 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Opposite shadow side on jacket
  ctx.fillStyle = p.jacketShadow;
  ctx.beginPath();
  if (rimSide === "left") {
    ctx.moveTo(45, 628);
    ctx.lineTo(96, 628);
    ctx.quadraticCurveTo(185, 650, 278, 742);
    ctx.lineTo(305, H + 20);
    ctx.lineTo(52, H + 20);
  } else {
    ctx.moveTo(-45, 628);
    ctx.lineTo(-96, 628);
    ctx.quadraticCurveTo(-185, 650, -278, 742);
    ctx.lineTo(-305, H + 20);
    ctx.lineTo(-52, H + 20);
  }
  ctx.closePath();
  ctx.fill();

  // Cream henley undershirt center V-opening
  ctx.fillStyle = p.shirtBase;
  ctx.beginPath();
  ctx.moveTo(-88, 634);
  ctx.lineTo(88, 634);
  ctx.lineTo(66, H + 20);
  ctx.lineTo(-66, H + 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Henley shadow side + placket & 2 matte buttons
  ctx.fillStyle = p.shirtShadow;
  ctx.beginPath();
  ctx.moveTo(6, 634);
  ctx.lineTo(88, 634);
  ctx.lineTo(66, H + 20);
  ctx.lineTo(12, H + 20);
  ctx.closePath();
  ctx.fill();

  setupInk(ctx, p.ink, 4.2);
  ctx.beginPath();
  ctx.moveTo(0, 695);
  ctx.lineTo(0, 865);
  ctx.stroke();
  for (const by of [746, 808]) {
    ctx.fillStyle = "#3E3934";
    ctx.beginPath();
    ctx.arc(0, by, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Jacket lapels with crisp fold ticks
  setupInk(ctx, p.ink, 6.5);
  for (const s of [-1, 1]) {
    ctx.fillStyle = s === -1 && rimSide === "left" ? p.jacketBase : p.jacketShadow;
    ctx.beginPath();
    ctx.moveTo(s * 76, 616);
    ctx.lineTo(s * 144, 668);
    ctx.lineTo(s * 98, 796);
    ctx.lineTo(s * 122, 818);
    ctx.lineTo(s * 66, H + 20);
    ctx.lineTo(s * 54, 672);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Shoulder rim light line
  ctx.strokeStyle = p.rimColor;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  if (rimSide === "left" || rimSide === "top") {
    ctx.moveTo(-270, 748);
    ctx.quadraticCurveTo(-182, 658, -94, 636);
  }
  if (rimSide === "right" || rimSide === "top") {
    ctx.moveTo(270, 748);
    ctx.quadraticCurveTo(182, 658, 94, 636);
  }
  if (rimSide === "bottom") {
    ctx.moveTo(-132, 674);
    ctx.lineTo(-92, 792);
    ctx.moveTo(132, 674);
    ctx.lineTo(92, 792);
  }
  ctx.stroke();

  // Neck + collarbones
  setupInk(ctx, p.ink, 7);
  ctx.fillStyle = p.skinShadow;
  ctx.beginPath();
  ctx.moveTo(-66, 515);
  ctx.lineTo(66, 515);
  ctx.lineTo(76, 656);
  ctx.quadraticCurveTo(0, 706, -76, 656);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Solid dark under-chin occlusion triangle (signature moody editorial anchor!)
  ctx.fillStyle = p.chinOcclusion;
  ctx.beginPath();
  ctx.moveTo(-74, 520);
  ctx.lineTo(74, 520);
  ctx.lineTo(18 + opts.headTurn * 18, 636);
  ctx.lineTo(-22 + opts.headTurn * 18, 632);
  ctx.closePath();
  ctx.fill();

  // HEAD GROUP
  const ht = Math.max(-0.85, Math.min(0.85, opts.headTurn));
  ctx.save();
  ctx.translate(ht * 16, 368);
  ctx.rotate(ht * 0.06);

  // Ears (shifted by headTurn perspective)
  const leftEarScale = Math.max(0.35, 1 - ht * 0.7);
  const rightEarScale = Math.max(0.35, 1 + ht * 0.7);
  for (const [side, sc] of [
    [-1, leftEarScale],
    [1, rightEarScale],
  ] as const) {
    ctx.fillStyle = side === -1 && rimSide === "left" ? p.skinBase : p.skinShadow;
    ctx.beginPath();
    ctx.ellipse(side * 144 - ht * 16, 22, 22 * sc, 46, side * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Angular squared-tapered adult face silhouette (NOT round/bean-head!)
  ctx.fillStyle = p.skinBase;
  ctx.beginPath();
  ctx.moveTo(-138, -88);
  ctx.bezierCurveTo(-144, -182, -82, -222, 0, -222);
  ctx.bezierCurveTo(82, -222, 144, -182, 138, -88);
  ctx.lineTo(140, 34);
  ctx.lineTo(116, 128); // squared angular jaw corner
  ctx.lineTo(42, 198); // tapered strong chin
  ctx.lineTo(-42, 198);
  ctx.lineTo(-116, 128);
  ctx.lineTo(-140, 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Directional two-tone face shadow plane + angular cheekbone wedge
  ctx.save();
  ctx.clip();
  ctx.fillStyle = p.skinShadow;
  if (rimSide === "bottom") {
    // Stark under-lit phone glow: top half of face & brow ridges drop into deep shadow!
    ctx.beginPath();
    ctx.rect(-180, -240, 360, 210);
    ctx.fill();
    ctx.fillStyle = "rgba(122, 228, 255, 0.22)";
    ctx.beginPath();
    ctx.ellipse(0, 140, 130, 95, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const sDir = rimSide === "left" ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(sDir * 12 + ht * 24, -230);
    ctx.lineTo(sDir * 190, -230);
    ctx.lineTo(sDir * 190, 230);
    ctx.lineTo(sDir * -10 + ht * 20, 230);
    ctx.lineTo(sDir * 24 + ht * 22, 126);
    ctx.lineTo(sDir * 58 + ht * 22, 54);
    ctx.lineTo(sDir * 18 + ht * 22, 4);
    ctx.closePath();
    ctx.fill();

    // Subtle angular cheekbone hollow on lit side too (editorial maturity)
    ctx.fillStyle = "rgba(20, 16, 24, 0.16)";
    ctx.beginPath();
    ctx.moveTo(-sDir * 134, 48);
    ctx.lineTo(-sDir * 72, 68);
    ctx.lineTo(-sDir * 98, 126);
    ctx.lineTo(-sDir * 134, 110);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Re-stroke crisp face outer ink after clip
  setupInk(ctx, p.ink, 7.5);
  ctx.beginPath();
  ctx.moveTo(-138, -88);
  ctx.bezierCurveTo(-144, -182, -82, -222, 0, -222);
  ctx.bezierCurveTo(82, -222, 144, -182, 138, -88);
  ctx.lineTo(140, 34);
  ctx.lineTo(116, 128);
  ctx.lineTo(42, 198);
  ctx.lineTo(-42, 198);
  ctx.lineTo(-116, 128);
  ctx.lineTo(-140, 34);
  ctx.closePath();
  ctx.stroke();

  // Subtle forehead worry lines (when uneasy/dread/shock/hollow)
  const fx = ht * 34;
  if (opts.expr !== "calm") {
    ctx.strokeStyle = p.skinDeep;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(fx - 54, -92);
    ctx.quadraticCurveTo(fx, -99, fx + 54, -92);
    ctx.moveTo(fx - 38, -76);
    ctx.quadraticCurveTo(fx, -81, fx + 38, -76);
    ctx.stroke();
  }

  // Facial features shifted horizontally by headTurn
  const eyeY = -12;
  const eyeSep = 58;
  const isWide = opts.expr === "shock" || opts.expr === "dread";
  const isHollow = opts.expr === "hollow";
  const eyeRx = 23;
  const eyeRy = isWide ? 17 : isHollow ? 15 : 12;

  for (const s of [-1, 1]) {
    const ex = fx + s * eyeSep * (1 - Math.abs(ht) * 0.14);

    // Subtle dark eye-socket shadow
    ctx.fillStyle = "rgba(12, 16, 26, 0.24)";
    ctx.beginPath();
    ctx.ellipse(ex, eyeY + 2, eyeRx + 9, eyeRy + 11, 0, 0, Math.PI * 2);
    ctx.fill();

    if (opts.blink) {
      setupInk(ctx, p.ink, 5.5);
      ctx.beginPath();
      ctx.moveTo(ex - eyeRx, eyeY + 2);
      ctx.quadraticCurveTo(ex, eyeY + 10, ex + eyeRx, eyeY + 2);
      ctx.stroke();
    } else {
      // Sclera (muted warm off-white, tinted cool in cyan room)
      ctx.fillStyle = opts.theme === "cyan_room" ? "#D5F2FA" : "#EDE6DA";
      setupInk(ctx, p.ink, 4.8);
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, eyeRx, eyeRy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Iris + pupil (smaller constricted pupil on shock/hollow dread!)
      const px = ex + opts.lookX * 9;
      const py = eyeY + opts.lookY * 4.5;
      const pupilR = isWide ? 4.8 : isHollow ? 3.9 : 6.4;
      ctx.fillStyle = "#12151E";
      ctx.beginPath();
      ctx.arc(px, py, pupilR + 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#06080D";
      ctx.beginPath();
      ctx.arc(px, py, pupilR, 0, Math.PI * 2);
      ctx.fill();

      // Tiny sharp specular catchlight reflecting environment key light
      ctx.fillStyle = opts.theme === "cyan_room" ? "#B8F4FF" : "#FFF3DE";
      ctx.beginPath();
      ctx.arc(px - 2.4, py - 2.4, isHollow ? 1.4 : 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Heavy upper eyelid crease
      setupInk(ctx, p.ink, 5.8);
      ctx.beginPath();
      ctx.moveTo(ex - eyeRx - 3, eyeY - 2);
      ctx.quadraticCurveTo(ex, eyeY - eyeRy - 6, ex + eyeRx + 3, eyeY - 2);
      ctx.stroke();
    }

    // Tired under-eye hollow arcs
    ctx.strokeStyle = p.skinDeep;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(ex - 19, eyeY + eyeRy + 9);
    ctx.quadraticCurveTo(ex, eyeY + eyeRy + 16, ex + 19, eyeY + eyeRy + 8);
    ctx.stroke();

    // Expressive thick dark eyebrows
    let innerY = -44;
    let outerY = -40;
    if (opts.expr === "uneasy" || opts.expr === "tremble") {
      innerY = -52;
      outerY = -36;
    } else if (opts.expr === "listening") {
      innerY = -40;
      outerY = -44;
    } else if (opts.expr === "dread") {
      innerY = -56;
      outerY = -38;
    } else if (opts.expr === "shock") {
      innerY = -64;
      outerY = -50;
    } else if (opts.expr === "hollow") {
      innerY = -50;
      outerY = -42;
    }
    ctx.fillStyle = p.hairBase;
    setupInk(ctx, p.ink, 3);
    ctx.beginPath();
    ctx.moveTo(ex - s * 28, innerY);
    ctx.lineTo(ex + s * 30, outerY);
    ctx.lineTo(ex + s * 28, outerY + 11);
    ctx.lineTo(ex - s * 26, innerY + 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Straight angular editorial nose + cast shadow wedge
  const nx = fx + ht * 10;
  ctx.fillStyle = p.skinDeep;
  ctx.beginPath();
  ctx.moveTo(nx, -22);
  ctx.lineTo(nx + (rimSide === "left" ? 18 : -18), 58);
  ctx.lineTo(nx, 68);
  ctx.closePath();
  ctx.fill();
  setupInk(ctx, p.ink, 4.8);
  ctx.beginPath();
  ctx.moveTo(nx - 2, -16);
  ctx.lineTo(nx + ht * 8, 56);
  ctx.lineTo(nx - 14, 64);
  ctx.moveTo(nx + 4, 64);
  ctx.lineTo(nx + 16, 61);
  ctx.stroke();

  // Subtle nasolabial age lines (grounded adult character)
  ctx.strokeStyle = p.skinDeep;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(nx - 28, 66);
  ctx.quadraticCurveTo(nx - 48, 98, nx - 44, 126);
  ctx.moveTo(nx + 28, 66);
  ctx.quadraticCurveTo(nx + 48, 98, nx + 44, 126);
  ctx.stroke();

  // Neat short Indonesian caretaker mustache (salt-and-pepper ticks)
  ctx.fillStyle = p.hairBase;
  ctx.beginPath();
  ctx.moveTo(nx - 36, 102);
  ctx.quadraticCurveTo(nx, 92, nx + 36, 102);
  ctx.lineTo(nx + 32, 114);
  ctx.quadraticCurveTo(nx, 106, nx - 32, 114);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = p.hairGrey;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(nx - 18, 100);
  ctx.lineTo(nx - 19, 109);
  ctx.moveTo(nx + 16, 100);
  ctx.lineTo(nx + 17, 109);
  ctx.stroke();

  // Mouth (restrained — never slapstick cartoon scream!)
  setupInk(ctx, p.ink, 5);
  if (opts.expr === "shock" || opts.expr === "hollow") {
    ctx.fillStyle = "#1B1115";
    ctx.beginPath();
    ctx.ellipse(nx, 132, opts.expr === "shock" ? 20 : 15, opts.expr === "shock" ? 11 : 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (opts.expr === "tremble" || opts.expr === "dread") {
    ctx.beginPath();
    ctx.moveTo(nx - 26, 132);
    ctx.quadraticCurveTo(nx, 125, nx + 26, 133);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(nx - 28, 128);
    ctx.quadraticCurveTo(nx, 131, nx + 28, 128);
    ctx.stroke();
  }
  // Subtle lower-lip shadow tick
  ctx.strokeStyle = p.skinDeep;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(nx - 12, 148);
  ctx.lineTo(nx + 12, 148);
  ctx.stroke();

  // Subtle realistic sweat glint on temple if stressed
  if (opts.sweat) {
    ctx.fillStyle = opts.theme === "cyan_room" ? "rgba(180, 244, 255, 0.72)" : "rgba(255, 240, 215, 0.65)";
    ctx.beginPath();
    ctx.moveTo(fx - 96, -54);
    ctx.quadraticCurveTo(fx - 104, -36, fx - 96, -30);
    ctx.quadraticCurveTo(fx - 88, -36, fx - 96, -54);
    ctx.fill();
  }

  // Short wavy combed-back dark hair with silver-grey temple streaks
  setupInk(ctx, p.ink, 7);
  ctx.fillStyle = p.hairBase;
  ctx.beginPath();
  ctx.moveTo(-142, -26);
  ctx.bezierCurveTo(-156, -158, -110, -242, 4, -246);
  ctx.bezierCurveTo(114, -242, 156, -154, 142, -24);
  ctx.lineTo(130, -86);
  ctx.quadraticCurveTo(84, -142, 32, -138);
  ctx.lineTo(12, -116); // natural subtle combed parting wave
  ctx.lineTo(-8, -140);
  ctx.quadraticCurveTo(-76, -144, -130, -86);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crisp silver-grey temple streaks (clean graphic lines)
  ctx.strokeStyle = p.hairGrey;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-136, -68);
  ctx.lineTo(-132, -18);
  ctx.moveTo(-124, -82);
  ctx.lineTo(-122, -46);
  ctx.moveTo(134, -66);
  ctx.lineTo(130, -18);
  ctx.moveTo(122, -80);
  ctx.lineTo(120, -44);
  ctx.stroke();

  // Directional face & hair rim highlight
  ctx.strokeStyle = p.rimColor;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  if (rimSide === "left") {
    ctx.moveTo(-132, -82);
    ctx.lineTo(-134, 34);
    ctx.lineTo(-110, 124);
    ctx.lineTo(-42, 190);
    ctx.moveTo(-118, -186);
    ctx.quadraticCurveTo(-60, -236, 4, -238);
  } else if (rimSide === "right") {
    ctx.moveTo(132, -82);
    ctx.lineTo(134, 34);
    ctx.lineTo(110, 124);
    ctx.lineTo(42, 190);
    ctx.moveTo(118, -186);
    ctx.quadraticCurveTo(60, -236, -4, -238);
  } else if (rimSide === "bottom") {
    ctx.moveTo(-108, 126);
    ctx.lineTo(-40, 190);
    ctx.lineTo(40, 190);
    ctx.lineTo(108, 126);
  } else {
    ctx.moveTo(-98, -202);
    ctx.quadraticCurveTo(0, -246, 98, -202);
  }
  ctx.stroke();

  ctx.restore();
  ctx.restore();
};

/** Tight close-up insert of weathered trembling right hand gripping brass spare key tagged "7". */
export const drawHandWithKey = (
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: {
    trembleX: number;
    trembleY: number;
    theme: LightTheme;
    insertT: number; // 0..1 key moving closer to lock
  },
): void => {
  ctx.clearRect(0, 0, W, H);
  const p = PALETTES[opts.theme];

  ctx.save();
  ctx.translate(opts.trembleX, opts.trembleY);
  setupInk(ctx, p.ink, 7);

  // Secondary blurred-back spare keys dangling from brass split ring
  const ringX = 365;
  const ringY = 472;
  ctx.save();
  ctx.translate(ringX, ringY);
  ctx.rotate(0.28 + Math.sin(opts.insertT * 8) * 0.04);
  ctx.fillStyle = "#8C7447";
  ctx.beginPath();
  ctx.roundRect(-14, 18, 28, 118, 6);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Wooden tag labeled "7" hanging from ring
  ctx.save();
  ctx.translate(ringX - 6, ringY + 12);
  ctx.rotate(-0.18 + Math.cos(opts.insertT * 7) * 0.05);
  ctx.fillStyle = "#BD9862";
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(-42, 16, 84, 134, 14);
  ctx.fill();
  ctx.stroke();
  // Burned inner border & rivet hole
  ctx.strokeStyle = "#5F4526";
  ctx.lineWidth = 3;
  ctx.strokeRect(-32, 28, 64, 110);
  ctx.fillStyle = "#2A1F14";
  ctx.beginPath();
  ctx.arc(0, 42, 8, 0, Math.PI * 2);
  ctx.fill();
  // Bold numeral "7"
  ctx.fillStyle = "#1D150E";
  ctx.font = "900 72px 'Bahnschrift', 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("7", 0, 100);
  ctx.restore();

  // Brass split ring
  ctx.strokeStyle = "#E6BD65";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(ringX, ringY, 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(ringX, ringY, 39, 0, Math.PI * 2);
  ctx.stroke();

  // Hero brass spare key blade pointing right-up toward lock
  const kg = ctx.createLinearGradient(360, 410, 740, 390);
  kg.addColorStop(0, "#E4BC66");
  kg.addColorStop(0.55, "#C79B42");
  kg.addColorStop(1, "#F3D487");
  ctx.fillStyle = kg;
  setupInk(ctx, p.ink, 6.5);
  ctx.beginPath();
  ctx.moveTo(470, 386);
  ctx.lineTo(726, 376);
  ctx.lineTo(744, 396);
  ctx.lineTo(724, 424);
  ctx.lineTo(698, 424);
  ctx.lineTo(686, 408);
  ctx.lineTo(668, 426);
  ctx.lineTo(646, 426);
  ctx.lineTo(634, 412);
  ctx.lineTo(612, 428);
  ctx.lineTo(586, 424);
  ctx.lineTo(470, 430);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Groove line along key blade
  ctx.strokeStyle = "#6F521D";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(490, 398);
  ctx.lineTo(718, 390);
  ctx.stroke();

  // Ornate brass key bow
  setupInk(ctx, p.ink, 6.5);
  ctx.fillStyle = "#D4A84E";
  ctx.beginPath();
  ctx.roundRect(356, 358, 124, 108, 28);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#2A2018";
  ctx.beginPath();
  ctx.arc(386, 412, 14, 0, Math.PI * 2);
  ctx.fill();

  // Curled lower fingers underneath hand
  ctx.fillStyle = p.skinShadow;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.roundRect(310 - i * 18, 456 + i * 44, 146 - i * 12, 50, 22);
    ctx.fill();
    ctx.stroke();
  }

  // Forearm & rolled faded olive-slate jacket cuff entering from bottom-left
  ctx.fillStyle = p.skinBase;
  ctx.beginPath();
  ctx.moveTo(-40, 620);
  ctx.lineTo(240, 442);
  ctx.lineTo(405, 422);
  ctx.lineTo(426, 560);
  ctx.lineTo(250, 646);
  ctx.lineTo(40, 820);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lower palm shadow wedge
  ctx.fillStyle = p.skinShadow;
  ctx.beginPath();
  ctx.moveTo(40, 740);
  ctx.lineTo(260, 562);
  ctx.lineTo(420, 520);
  ctx.lineTo(424, 562);
  ctx.lineTo(250, 646);
  ctx.lineTo(40, 820);
  ctx.closePath();
  ctx.fill();

  // Index finger gripping top edge of key
  ctx.fillStyle = p.skinBase;
  ctx.beginPath();
  ctx.moveTo(270, 396);
  ctx.quadraticCurveTo(382, 344, 520, 358);
  ctx.quadraticCurveTo(552, 372, 540, 404);
  ctx.lineTo(418, 414);
  ctx.lineTo(310, 434);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Thumb pressing key bow firmly (weathered knuckle ticks + fingernail)
  ctx.fillStyle = p.skinBase;
  ctx.beginPath();
  ctx.moveTo(212, 462);
  ctx.quadraticCurveTo(324, 398, 466, 396);
  ctx.quadraticCurveTo(506, 408, 496, 450);
  ctx.quadraticCurveTo(406, 488, 286, 514);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Thumb fingernail & weathered crease lines
  ctx.fillStyle = "#D8B49A";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.roundRect(450, 408, 34, 24, 8);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = p.skinDeep;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(378, 416);
  ctx.quadraticCurveTo(384, 434, 376, 450);
  ctx.moveTo(392, 420);
  ctx.quadraticCurveTo(396, 434, 390, 446);
  ctx.moveTo(298, 522);
  ctx.lineTo(218, 574);
  ctx.stroke();

  // Rolled olive-slate jacket cuff entering from lower-left
  setupInk(ctx, p.ink, 7.5);
  ctx.fillStyle = p.jacketBase;
  ctx.beginPath();
  ctx.moveTo(-60, 610);
  ctx.lineTo(136, 476);
  ctx.lineTo(252, 658);
  ctx.lineTo(52, 870);
  ctx.lineTo(-60, 870);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cuff fold strip
  ctx.fillStyle = p.jacketShadow;
  ctx.beginPath();
  ctx.moveTo(92, 506);
  ctx.lineTo(148, 468);
  ctx.lineTo(264, 650);
  ctx.lineTo(208, 692);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Warm rim highlight along upper thumb, index, and key edge
  ctx.strokeStyle = p.rimColor;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(286, 386);
  ctx.quadraticCurveTo(392, 344, 512, 358);
  ctx.moveTo(548, 382);
  ctx.lineTo(722, 376);
  ctx.stroke();

  ctx.restore();
};

/** Foreground dark over-the-shoulder card for dramatic corridor look-back framing (600x900). */
export const drawCaretakerOTS = (
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  opts: {
    theme: LightTheme;
    breath: number;
  },
): void => {
  ctx.clearRect(0, 0, W, H);
  const p = PALETTES[opts.theme];
  const by = Math.sin(opts.breath) * -4;

  ctx.save();
  ctx.translate(0, by);
  setupInk(ctx, p.ink, 8);

  // Dark foreground left shoulder & sleeve edge
  ctx.fillStyle = p.jacketShadow;
  ctx.beginPath();
  ctx.moveTo(-30, H + 20);
  ctx.lineTo(-30, 510);
  ctx.quadraticCurveTo(180, 495, 345, 595);
  ctx.lineTo(410, H + 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Neck
  ctx.fillStyle = p.chinOcclusion;
  ctx.fillRect(60, 390, 118, 130);

  // Turned jaw & back of head silhouette in upper-left foreground
  ctx.fillStyle = p.hairBase;
  ctx.beginPath();
  ctx.moveTo(10, 420);
  ctx.bezierCurveTo(-18, 220, 42, 112, 165, 116);
  ctx.bezierCurveTo(260, 120, 304, 198, 294, 302);
  ctx.lineTo(256, 405);
  ctx.lineTo(80, 435);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Side cheek & nose profile edge facing down the empty corridor
  ctx.fillStyle = p.skinShadow;
  ctx.beginPath();
  ctx.moveTo(268, 222);
  ctx.lineTo(312, 268);
  ctx.lineTo(294, 292);
  ctx.lineTo(296, 336);
  ctx.lineTo(266, 392);
  ctx.lineTo(212, 376);
  ctx.lineTo(234, 240);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sharp rim light separating OTS silhouette from deep hallway
  ctx.strokeStyle = p.rimColor;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(205, 122);
  ctx.quadraticCurveTo(286, 154, 294, 244);
  ctx.lineTo(310, 268);
  ctx.moveTo(222, 524);
  ctx.quadraticCurveTo(298, 554, 344, 598);
  ctx.stroke();

  ctx.restore();
};
