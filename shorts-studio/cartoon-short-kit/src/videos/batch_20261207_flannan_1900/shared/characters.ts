/**
 * Original Adult Editorial 2D Character Art (600x1000 procedural canvases, NOINK layer)
 * Series: "Misteri Mercusuar Pulau Flannan (1900)" (batch_20261207_flannan_1900)
 *
 * Style: Moody Editorial 2D-on-3D (~5.0 head heights, dark-tinted monoline ink #11141E,
 *        two-tone cel shading, solid dark under-chin occlusion wedge, angular cheekbone
 *        shading, dynamic rim light reactive to scene lighting theme).
 *
 * Targeted visual repair (ONLY batch_20261207_flannan_1900):
 * - Articulated full-body legs (hip -> thigh -> knee -> shin -> rim-lit leather sea boots
 *   with distinct soles/heels) for standing, flat walking, climbing stairs, and running gaits.
 * - Joseph Moore: adds `pose` ("standing" | "walking_flat" | "climbing_stairs" | "pushing_door")
 *   and `lookY` for natural head/eye direction when inspecting beds or pushing the kitchen door.
 * - Robert Muirhead: adds full articulated legs/walking gait AND proper coat sleeves connecting
 *   shoulders -> elbows -> cuffs -> hands gripping his inspection notebook (no detached hands!).
 * - Captain Jim Harvie: adds full lower trousers/boots below coat hem, natural resting arms,
 *   and anatomically correct bent forearms/elbows holding dual brass binoculars up to his eyes.
 * - Three Keepers card: syncs gold silhouette highlights to exact spoken timestamps in Part 1 S02.
 * - Reconstruction Keepers (Part 3 S08): replaces crude stick/trapezoid figures with full
 *   articulated ~5.0 head-height silhouettes (braced rope-pulling Ducat, crouched Marshall,
 *   and dynamically running coatless McArthur with realistic pumping arms & knee-drive gait).
 * - Weeping Keeper myth silhouette (Part 3 S02): seated hunched figure at table for 1912 legend.
 */

export type FlannanLightTheme =
  | "atlantic_night"
  | "amber_lantern"
  | "cold_interior"
  | "doc_warm"
  | "storm_slate";

interface MaritimePalette {
  skin: string;
  skinShade: string;
  skinDeep: string;
  coat: string;
  coatShade: string;
  scarf: string;
  pants: string;
  pantsShade: string;
  boot: string;
  bootHighlight: string;
  hair: string;
  rim: string;
  brass: string;
  ink: string;
  chin: string;
}

const PALETTES: Record<FlannanLightTheme, MaritimePalette> = {
  atlantic_night: {
    skin: "#BD9F8C",
    skinShade: "#7B655C",
    skinDeep: "#483A37",
    coat: "#2C3E54",
    coatShade: "#1A2635",
    scarf: "#627488",
    pants: "#2C3848",
    pantsShade: "#1B2430",
    boot: "#362C27",
    bootHighlight: "#6E5D52",
    hair: "#21232C",
    rim: "#94CAF0",
    brass: "#D4AE54",
    ink: "#0D1119",
    chin: "#070A10",
  },
  amber_lantern: {
    skin: "#DBAE88",
    skinShade: "#966D50",
    skinDeep: "#5A3D2C",
    coat: "#314254",
    coatShade: "#1C2835",
    scarf: "#7D7364",
    pants: "#2F3A47",
    pantsShade: "#1E2630",
    boot: "#413228",
    bootHighlight: "#86684E",
    hair: "#251F1D",
    rim: "#F7C46E",
    brass: "#ECC564",
    ink: "#101219",
    chin: "#08090E",
  },
  cold_interior: {
    skin: "#B6A094",
    skinShade: "#746360",
    skinDeep: "#453A3D",
    coat: "#2E3E4F",
    coatShade: "#1B2632",
    scarf: "#667483",
    pants: "#2B3746",
    pantsShade: "#1A222D",
    boot: "#342C28",
    bootHighlight: "#6B6059",
    hair: "#1E222B",
    rim: "#A0D2F0",
    brass: "#CCAA56",
    ink: "#0B1018",
    chin: "#06090F",
  },
  doc_warm: {
    skin: "#D0A98A",
    skinShade: "#8F6C55",
    skinDeep: "#574032",
    coat: "#463E37",
    coatShade: "#2A2520",
    scarf: "#756C60",
    pants: "#34312C",
    pantsShade: "#211F1C",
    boot: "#3E3026",
    bootHighlight: "#7D6450",
    hair: "#393635",
    rim: "#F5CD6B",
    brass: "#E3BC5C",
    ink: "#12110E",
    chin: "#090806",
  },
  storm_slate: {
    skin: "#B29A8C",
    skinShade: "#6E5F5C",
    skinDeep: "#423739",
    coat: "#2C3A4A",
    coatShade: "#1A2430",
    scarf: "#596878",
    pants: "#2B3644",
    pantsShade: "#1A222C",
    boot: "#342D29",
    bootHighlight: "#6A625B",
    hair: "#1D2229",
    rim: "#AAD6F0",
    brass: "#C09F50",
    ink: "#0B0F16",
    chin: "#06080D",
  },
};

const setInk = (ctx: CanvasRenderingContext2D, col: string, w: number) => {
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
};

function isBlinking(sec: number, offset = 0): boolean {
  const cyc = (sec + offset) % 4.3;
  return cyc > 4.14;
}

/**
 * Draw an articulated leg (hip -> knee -> ankle -> leather sea boot with sole & rim highlight).
 * Keeps proportions coherent and both boots clearly legible against dark floors/stairs.
 */
function drawArticulatedLeg(
  ctx: CanvasRenderingContext2D,
  opts: {
    hipX: number;
    hipY: number;
    kneeX: number;
    kneeY: number;
    ankleX: number;
    ankleY: number;
    thighW: number;
    calfW: number;
    toeDir: 1 | -1; // +1 foot points right, -1 left
    pantsColor: string;
    bootColor: string;
    bootHighlight: string;
    ink: string;
    rimColor?: string;
    footTilt?: number;
  },
) {
  const {
    hipX,
    hipY,
    kneeX,
    kneeY,
    ankleX,
    ankleY,
    thighW,
    calfW,
    toeDir,
    pantsColor,
    bootColor,
    bootHighlight,
    ink,
    rimColor,
    footTilt = 0,
  } = opts;

  setInk(ctx, ink, 5.2);

  // Thigh segment
  const thAngle = Math.atan2(kneeY - hipY, kneeX - hipX);
  const thNx = -Math.sin(thAngle);
  const thNy = Math.cos(thAngle);
  ctx.fillStyle = pantsColor;
  ctx.beginPath();
  ctx.moveTo(hipX + thNx * (thighW * 0.52), hipY + thNy * (thighW * 0.52));
  ctx.lineTo(hipX - thNx * (thighW * 0.52), hipY - thNy * (thighW * 0.52));
  ctx.lineTo(kneeX - thNx * (calfW * 0.52), kneeY - thNy * (calfW * 0.52));
  ctx.lineTo(kneeX + thNx * (calfW * 0.52), kneeY + thNy * (calfW * 0.52));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Upper shin trouser segment (ends at top of sea boot)
  const shinAngle = Math.atan2(ankleY - kneeY, ankleX - kneeX);
  const shNx = -Math.sin(shinAngle);
  const shNy = Math.cos(shinAngle);
  const bootTopX = kneeX + (ankleX - kneeX) * 0.36;
  const bootTopY = kneeY + (ankleY - kneeY) * 0.36;

  ctx.fillStyle = pantsColor;
  ctx.beginPath();
  ctx.moveTo(kneeX + shNx * (calfW * 0.54), kneeY + shNy * (calfW * 0.54));
  ctx.lineTo(kneeX - shNx * (calfW * 0.54), kneeY - shNy * (calfW * 0.54));
  ctx.lineTo(bootTopX - shNx * (calfW * 0.48), bootTopY - shNy * (calfW * 0.48));
  ctx.lineTo(bootTopX + shNx * (calfW * 0.48), bootTopY + shNy * (calfW * 0.48));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tall leather sea boot shaft (bootTop -> ankle)
  ctx.fillStyle = bootColor;
  ctx.beginPath();
  ctx.moveTo(bootTopX + shNx * (calfW * 0.52), bootTopY + shNy * (calfW * 0.52));
  ctx.lineTo(bootTopX - shNx * (calfW * 0.52), bootTopY - shNy * (calfW * 0.52));
  ctx.lineTo(ankleX - shNx * (calfW * 0.44), ankleY - shNy * (calfW * 0.44));
  ctx.lineTo(ankleX + shNx * (calfW * 0.44), ankleY + shNy * (calfW * 0.44));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle vertical sheen stripe on boot leather so boots never crush into black floor
  ctx.strokeStyle = bootHighlight;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(bootTopX + toeDir * 7, bootTopY + 8);
  ctx.lineTo(ankleX + toeDir * 6, ankleY - 6);
  ctx.stroke();

  // Foot / boot vamp, rounded toe cap & thick rubberized sole
  ctx.save();
  ctx.translate(ankleX, ankleY);
  ctx.rotate(footTilt);
  setInk(ctx, ink, 4.8);
  ctx.fillStyle = bootColor;
  ctx.beginPath();
  ctx.moveTo(-toeDir * 24, -10);
  ctx.lineTo(toeDir * 22, -10);
  ctx.quadraticCurveTo(toeDir * 52, -2, toeDir * 54, 18);
  ctx.lineTo(toeDir * 52, 26);
  ctx.lineTo(-toeDir * 26, 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Contrast cuff band & sole edge for crisp ground contact readability
  ctx.fillStyle = "#141212";
  ctx.fillRect(toeDir > 0 ? -26 : -52, 19, 78, 9);
  ctx.strokeStyle = bootHighlight;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(toeDir * 10, -3);
  ctx.quadraticCurveTo(toeDir * 36, 1, toeDir * 44, 12);
  ctx.stroke();
  ctx.restore();

  if (rimColor) {
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(hipX + toeDir * (thighW * 0.42), hipY + 12);
    ctx.lineTo(kneeX + toeDir * (calfW * 0.42), kneeY);
    ctx.lineTo(ankleX + toeDir * (calfW * 0.36), ankleY);
    ctx.stroke();
  }
}

/** Draw an articulated two-segment coat sleeve (shoulder -> elbow -> cuff -> hand). */
function drawArticulatedArm(
  ctx: CanvasRenderingContext2D,
  opts: {
    shX: number;
    shY: number;
    elX: number;
    elY: number;
    wrX: number;
    wrY: number;
    upperW: number;
    lowerW: number;
    sleeveColor: string;
    cuffColor?: string;
    handColor: string;
    ink: string;
    drawHand?: boolean;
    handRadius?: number;
  },
) {
  const {
    shX,
    shY,
    elX,
    elY,
    wrX,
    wrY,
    upperW,
    lowerW,
    sleeveColor,
    cuffColor,
    handColor,
    ink,
    drawHand = true,
    handRadius = 18,
  } = opts;
  setInk(ctx, ink, 5);

  const drawSeg = (x1: number, y1: number, x2: number, y2: number, w1: number, w2: number) => {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    ctx.fillStyle = sleeveColor;
    ctx.beginPath();
    ctx.moveTo(x1 + nx * (w1 / 2), y1 + ny * (w1 / 2));
    ctx.lineTo(x1 - nx * (w1 / 2), y1 - ny * (w1 / 2));
    ctx.lineTo(x2 - nx * (w2 / 2), y2 - ny * (w2 / 2));
    ctx.lineTo(x2 + nx * (w2 / 2), y2 + ny * (w2 / 2));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  drawSeg(shX, shY, elX, elY, upperW, lowerW * 1.06);
  // Soft rounded elbow joint filler
  ctx.fillStyle = sleeveColor;
  ctx.beginPath();
  ctx.arc(elX, elY, lowerW * 0.5, 0, Math.PI * 2);
  ctx.fill();
  drawSeg(elX, elY, wrX, wrY, lowerW * 1.02, lowerW * 0.84);

  if (cuffColor) {
    const a = Math.atan2(wrY - elY, wrX - elX);
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    ctx.strokeStyle = cuffColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(wrX + nx * (lowerW * 0.38), wrY + ny * (lowerW * 0.38));
    ctx.lineTo(wrX - nx * (lowerW * 0.38), wrY - ny * (lowerW * 0.38));
    ctx.stroke();
  }

  if (drawHand) {
    setInk(ctx, ink, 4.2);
    ctx.fillStyle = handColor;
    ctx.beginPath();
    ctx.arc(wrX, wrY, handRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawBrassLantern(ctx: CanvasRenderingContext2D, x: number, y: number, sec: number, lit: boolean) {
  ctx.save();
  ctx.translate(x, y);
  if (lit) {
    const fl = 0.88 + 0.12 * Math.sin(sec * 6.8 + 0.4);
    const g = ctx.createRadialGradient(0, 12, 4, 0, 12, 122 * fl);
    g.addColorStop(0, "rgba(255, 224, 148, 0.86)");
    g.addColorStop(0.35, "rgba(245, 180, 76, 0.35)");
    g.addColorStop(1, "rgba(245, 180, 76, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 12, 122 * fl, 0, Math.PI * 2);
    ctx.fill();
  }
  setInk(ctx, "#14120E", 5);
  ctx.beginPath();
  ctx.arc(0, -28, 20, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = "#C49B3E";
  ctx.beginPath();
  ctx.moveTo(-26, -18);
  ctx.lineTo(26, -18);
  ctx.lineTo(14, -36);
  ctx.lineTo(-14, -36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = lit ? "#FFE5A0" : "#4A5969";
  ctx.fillRect(-20, -18, 40, 56);
  ctx.strokeRect(-20, -18, 40, 56);
  if (lit) {
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.ellipse(0, 14, 8, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-8, -18);
  ctx.lineTo(-8, 38);
  ctx.moveTo(8, -18);
  ctx.lineTo(8, 38);
  ctx.stroke();
  ctx.fillStyle = "#A47F30";
  ctx.lineWidth = 5;
  ctx.fillRect(-28, 38, 56, 20);
  ctx.strokeRect(-28, 38, 56, 20);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 1. Joseph Moore — Relief Lighthouse Keeper (early 30s, peacoat & NLB cap)
// ---------------------------------------------------------------------------
export interface MooreOptions {
  theme: FlannanLightTheme;
  expr: "alert_climb" | "uneasy_knock" | "somber_inspect" | "shock_oilskin";
  sec: number;
  holdingLantern?: boolean;
  lookX?: number;
  lookY?: number;
  rimSide?: 1 | -1;
  pose?: "standing" | "walking_flat" | "climbing_stairs" | "pushing_door";
  pushAmount?: number; // 0..1 door push extension
  walkSpeed?: number;
}

export function drawJosephMoore(ctx: CanvasRenderingContext2D, w: number, h: number, opts: MooreOptions) {
  ctx.clearRect(0, 0, w, h);
  const p = PALETTES[opts.theme];
  const rimSide = opts.rimSide ?? 1;
  const lookX = opts.lookX ?? 0;
  const lookY = opts.lookY ?? 0;
  const pose = opts.pose ?? "standing";
  const walkSpeed = opts.walkSpeed ?? (pose === "climbing_stairs" ? 4.4 : 3.2);
  const phase = opts.sec * walkSpeed;

  const isWalking = pose === "walking_flat" || pose === "climbing_stairs";
  const bodyBob =
    pose === "climbing_stairs"
      ? -Math.abs(Math.sin(phase)) * 18
      : pose === "walking_flat"
        ? -Math.abs(Math.sin(phase)) * 10
        : Math.sin(opts.sec * 1.9) * 2.8;
  const lean =
    pose === "climbing_stairs"
      ? 0.055 + Math.sin(phase * 2) * 0.012
      : pose === "pushing_door"
        ? 0.065 * (opts.pushAmount ?? 1)
        : pose === "walking_flat"
          ? 0.03
          : 0;

  ctx.save();
  ctx.translate(w / 2, bodyBob);

  // Subtle grounded contact shadow beneath both boots (only for flat standing/walking)
  if (pose !== "climbing_stairs") {
    ctx.fillStyle = "rgba(6, 10, 16, 0.42)";
    ctx.beginPath();
    ctx.ellipse(0, 976, 108, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- Articulated legs & rim-lit sea boots (feet anchored near y = 965) ----
  if (pose === "climbing_stairs") {
    // Coherent alternating stair-climbing gait: one knee clearly lifts to upper riser while rear leg extends!
    const s = Math.sin(phase);
    const leftLift = Math.max(0, s);
    const rightLift = Math.max(0, -s);
    const leftStepX = -52 + s * 30;
    const rightStepX = 48 - s * 30;

    // Back/supporting leg first for clean depth ordering
    const drawLeft = () =>
      drawArticulatedLeg(ctx, {
        hipX: -36,
        hipY: 668,
        kneeX: -54 + s * 42 + leftLift * 18,
        kneeY: 806 - leftLift * 62,
        ankleX: leftStepX,
        ankleY: 944 - leftLift * 68,
        thighW: 54,
        calfW: 46,
        toeDir: 1,
        pantsColor: p.pantsShade,
        bootColor: p.boot,
        bootHighlight: p.bootHighlight,
        ink: p.ink,
        footTilt: -leftLift * 0.22,
      });
    const drawRight = () =>
      drawArticulatedLeg(ctx, {
        hipX: 36,
        hipY: 668,
        kneeX: 46 - s * 42 + rightLift * 24,
        kneeY: 806 - rightLift * 62,
        ankleX: rightStepX,
        ankleY: 944 - rightLift * 68,
        thighW: 54,
        calfW: 46,
        toeDir: 1,
        pantsColor: p.pants,
        bootColor: p.boot,
        bootHighlight: p.bootHighlight,
        ink: p.ink,
        rimColor: p.rim,
        footTilt: -rightLift * 0.22,
      });

    if (leftLift > rightLift) {
      drawRight();
      drawLeft();
    } else {
      drawLeft();
      drawRight();
    }
  } else if (pose === "walking_flat") {
    const s = Math.sin(phase);
    const leftSwing = Math.max(0, s);
    const rightSwing = Math.max(0, -s);
    drawArticulatedLeg(ctx, {
      hipX: -34,
      hipY: 668,
      kneeX: -40 + s * 46,
      kneeY: 814 - leftSwing * 26,
      ankleX: -48 + s * 68,
      ankleY: 944 - leftSwing * 22,
      thighW: 54,
      calfW: 46,
      toeDir: 1,
      pantsColor: p.pantsShade,
      bootColor: p.boot,
      bootHighlight: p.bootHighlight,
      ink: p.ink,
      footTilt: s > 0 ? -0.14 * leftSwing : 0.12 * rightSwing,
    });
    drawArticulatedLeg(ctx, {
      hipX: 34,
      hipY: 668,
      kneeX: 36 - s * 46,
      kneeY: 814 - rightSwing * 26,
      ankleX: 42 - s * 68,
      ankleY: 944 - rightSwing * 22,
      thighW: 54,
      calfW: 46,
      toeDir: 1,
      pantsColor: p.pants,
      bootColor: p.boot,
      bootHighlight: p.bootHighlight,
      ink: p.ink,
      rimColor: p.rim,
      footTilt: s < 0 ? -0.14 * rightSwing : 0.12 * leftSwing,
    });
  } else if (pose === "pushing_door") {
    const pt = opts.pushAmount ?? 0.6;
    // Planted staggered stance leaning forward into the door
    drawArticulatedLeg(ctx, {
      hipX: -36,
      hipY: 668,
      kneeX: -62 - pt * 8,
      kneeY: 816,
      ankleX: -76 - pt * 12,
      ankleY: 944,
      thighW: 54,
      calfW: 46,
      toeDir: 1,
      pantsColor: p.pantsShade,
      bootColor: p.boot,
      bootHighlight: p.bootHighlight,
      ink: p.ink,
      footTilt: 0.08 * pt,
    });
    drawArticulatedLeg(ctx, {
      hipX: 34,
      hipY: 668,
      kneeX: 54 + pt * 14,
      kneeY: 812,
      ankleX: 52 + pt * 10,
      ankleY: 944,
      thighW: 54,
      calfW: 46,
      toeDir: 1,
      pantsColor: p.pants,
      bootColor: p.boot,
      bootHighlight: p.bootHighlight,
      ink: p.ink,
      rimColor: p.rim,
    });
  } else {
    // Natural grounded standing stance (slightly asymmetric, both boots clear)
    drawArticulatedLeg(ctx, {
      hipX: -38,
      hipY: 668,
      kneeX: -48,
      kneeY: 812,
      ankleX: -52,
      ankleY: 944,
      thighW: 54,
      calfW: 46,
      toeDir: -1,
      pantsColor: p.pantsShade,
      bootColor: p.boot,
      bootHighlight: p.bootHighlight,
      ink: p.ink,
    });
    drawArticulatedLeg(ctx, {
      hipX: 38,
      hipY: 668,
      kneeX: 46,
      kneeY: 812,
      ankleX: 50,
      ankleY: 944,
      thighW: 54,
      calfW: 46,
      toeDir: 1,
      pantsColor: p.pants,
      bootColor: p.boot,
      bootHighlight: p.bootHighlight,
      ink: p.ink,
      rimColor: p.rim,
    });
  }

  // Apply gentle torso lean around hips (y = 668) so feet stay rooted on ground!
  ctx.translate(0, 668);
  ctx.rotate(lean);
  ctx.translate(0, -668);

  setInk(ctx, p.ink, 5.5);

  // Back arm when walking or climbing
  const armSwing = isWalking ? Math.sin(phase) * 34 : 0;
  drawArticulatedArm(ctx, {
    shX: -118,
    shY: 368,
    elX: -156 - armSwing * 0.45,
    elY: 504 - Math.abs(armSwing) * 0.15,
    wrX: -146 - armSwing * 0.95,
    wrY: 632 - Math.max(0, armSwing) * 0.45,
    upperW: 48,
    lowerW: 40,
    sleeveColor: rimSide > 0 ? p.coatShade : p.coat,
    cuffColor: p.brass,
    handColor: p.skinShade,
    ink: p.ink,
    handRadius: 17,
  });

  // Double-breasted navy wool peacoat
  setInk(ctx, p.ink, 5.5);
  ctx.fillStyle = p.coat;
  ctx.beginPath();
  ctx.moveTo(-120, 342);
  ctx.quadraticCurveTo(-136, 372, -132, 434);
  ctx.lineTo(-108, 704);
  ctx.lineTo(108, 704);
  ctx.lineTo(132, 434);
  ctx.quadraticCurveTo(136, 372, 120, 342);
  ctx.lineTo(52, 316);
  ctx.lineTo(-52, 316);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Two-tone cel shadow half of coat
  ctx.fillStyle = p.coatShade;
  ctx.beginPath();
  if (rimSide > 0) {
    ctx.moveTo(-120, 342);
    ctx.lineTo(-10, 326);
    ctx.lineTo(-22, 700);
    ctx.lineTo(-106, 700);
    ctx.lineTo(-130, 434);
  } else {
    ctx.moveTo(120, 342);
    ctx.lineTo(10, 326);
    ctx.lineTo(22, 700);
    ctx.lineTo(106, 700);
    ctx.lineTo(130, 434);
  }
  ctx.closePath();
  ctx.fill();

  // Subtle coat hem border highlight separating coat from trousers
  ctx.strokeStyle = "rgba(180, 204, 224, 0.22)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-104, 697);
  ctx.lineTo(104, 697);
  ctx.stroke();

  // Wide upturned collar & lapels
  setInk(ctx, p.ink, 5.2);
  ctx.fillStyle = p.coat;
  ctx.beginPath();
  ctx.moveTo(-62, 312);
  ctx.lineTo(-88, 392);
  ctx.lineTo(-18, 434);
  ctx.lineTo(-16, 336);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(62, 312);
  ctx.lineTo(88, 392);
  ctx.lineTo(18, 434);
  ctx.lineTo(16, 336);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Knit wool scarf tucked under collar
  ctx.fillStyle = p.scarf;
  ctx.beginPath();
  ctx.moveTo(-46, 304);
  ctx.lineTo(46, 304);
  ctx.lineTo(38, 374);
  ctx.lineTo(-38, 374);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Double-breasted brass buttons
  ctx.fillStyle = p.brass;
  for (const rY of [456, 522, 588]) {
    for (const rX of [-34, 34]) {
      ctx.beginPath();
      ctx.arc(rX, rY, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  // Front arm: pushing door OR raised holding storm lantern OR swinging while walking
  if (pose === "pushing_door") {
    const pt = opts.pushAmount ?? 0.6;
    // Left arm reaches across forward-right to physically PUSH the oak door!
    drawArticulatedArm(ctx, {
      shX: 108,
      shY: 368,
      elX: 174 + pt * 18,
      elY: 430 - pt * 10,
      wrX: 238 + pt * 30,
      wrY: 412 - pt * 18,
      upperW: 48,
      lowerW: 40,
      sleeveColor: p.coat,
      cuffColor: p.brass,
      handColor: p.skin,
      ink: p.ink,
      handRadius: 20,
    });
    // Hold lantern in lower-left hand clearly visible beside hip!
    if (opts.holdingLantern) {
      drawBrassLantern(ctx, -152, 686 + Math.sin(opts.sec * 2.1) * 3, opts.sec, true);
    }
  } else if (opts.holdingLantern) {
    const lSwing = isWalking ? -Math.sin(phase) * 14 : Math.sin(opts.sec * 2.2) * 4;
    const wx = 178 + lSwing * 0.4;
    const wy = 406 + Math.abs(lSwing) * 0.25;
    drawArticulatedArm(ctx, {
      shX: 112,
      shY: 368,
      elX: 168,
      elY: 486,
      wrX: wx,
      wrY: wy,
      upperW: 48,
      lowerW: 40,
      sleeveColor: p.coat,
      cuffColor: p.brass,
      handColor: p.skin,
      ink: p.ink,
      handRadius: 19,
    });
    drawBrassLantern(ctx, wx + 4, wy + 52, opts.sec, true);
  } else {
    drawArticulatedArm(ctx, {
      shX: 118,
      shY: 368,
      elX: 156 + armSwing * 0.45,
      elY: 504,
      wrX: 146 + armSwing * 0.95,
      wrY: 632,
      upperW: 48,
      lowerW: 40,
      sleeveColor: p.coat,
      cuffColor: p.brass,
      handColor: p.skin,
      ink: p.ink,
      handRadius: 17,
    });
  }

  // Rim light along shoulder edge
  ctx.strokeStyle = p.rim;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(rimSide * 54, 318);
  ctx.lineTo(rimSide * 120, 344);
  ctx.lineTo(rimSide * 130, 436);
  ctx.stroke();

  // Neck + solid dark under-chin occlusion wedge
  setInk(ctx, p.ink, 5);
  ctx.fillStyle = p.skinShade;
  ctx.fillRect(-30, 260, 60, 56);
  ctx.strokeRect(-30, 260, 60, 56);
  ctx.fillStyle = p.chin;
  ctx.beginPath();
  ctx.moveTo(-36, 268);
  ctx.lineTo(36, 268);
  ctx.lineTo(4, 304);
  ctx.closePath();
  ctx.fill();

  // Head (slight tilt if looking down at bed)
  ctx.save();
  ctx.translate(0, 262);
  ctx.rotate(lookY * 0.14 * (lookX >= 0 ? 1 : -1));
  ctx.translate(0, -262 + lookY * 10);

  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.moveTo(-58, 152);
  ctx.lineTo(58, 152);
  ctx.lineTo(56, 224);
  ctx.lineTo(32, 268);
  ctx.lineTo(0, 278);
  ctx.lineTo(-32, 268);
  ctx.lineTo(-56, 224);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Angular cheekbone shadow wedge
  ctx.fillStyle = p.skinShade;
  ctx.beginPath();
  if (rimSide > 0) {
    ctx.moveTo(-56, 154);
    ctx.lineTo(-10, 154);
    ctx.lineTo(-24, 212);
    ctx.lineTo(-4, 276);
    ctx.lineTo(-32, 268);
    ctx.lineTo(-55, 224);
  } else {
    ctx.moveTo(56, 154);
    ctx.lineTo(10, 154);
    ctx.lineTo(24, 212);
    ctx.lineTo(4, 276);
    ctx.lineTo(32, 268);
    ctx.lineTo(55, 224);
  }
  ctx.closePath();
  ctx.fill();

  // Rim highlight on jaw/cheek
  ctx.strokeStyle = p.rim;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(rimSide * 55, 162);
  ctx.lineTo(rimSide * 53, 222);
  ctx.lineTo(rimSide * 31, 264);
  ctx.stroke();

  // Ears
  setInk(ctx, p.ink, 4);
  ctx.fillStyle = p.skinShade;
  ctx.beginPath();
  ctx.ellipse(-60, 196, 10, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.ellipse(60, 196, 10, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair sideburns beneath cap
  ctx.fillStyle = p.hair;
  ctx.fillRect(-58, 146, 16, 40);
  ctx.fillRect(42, 146, 16, 40);

  // NLB Peaked Keeper's Cap
  setInk(ctx, p.ink, 5);
  ctx.fillStyle = "#1D2836";
  ctx.beginPath();
  ctx.moveTo(-68, 142);
  ctx.lineTo(-76, 98);
  ctx.quadraticCurveTo(0, 68, 76, 98);
  ctx.lineTo(68, 142);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#121822";
  ctx.fillRect(-66, 128, 132, 18);
  ctx.fillStyle = p.brass;
  ctx.beginPath();
  ctx.ellipse(0, 114, 12, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0F131B";
  ctx.beginPath();
  ctx.moveTo(-66, 142);
  ctx.quadraticCurveTo(0, 162, 66, 142);
  ctx.quadraticCurveTo(0, 152, -66, 142);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(8, 12, 18, 0.34)";
  ctx.fillRect(-54, 150, 108, 16);

  // Facial features
  const blink = isBlinking(opts.sec, 0.7);
  const lx = lookX * 5.5;
  const ly = lookY * 4.5;
  const eyeY = 192 + lookY * 6;
  const shock = opts.expr === "shock_oilskin";
  const uneasy = opts.expr === "uneasy_knock";

  setInk(ctx, p.ink, 5.5);
  ctx.beginPath();
  if (shock) {
    ctx.moveTo(-40, eyeY - 19);
    ctx.lineTo(-14, eyeY - 24);
    ctx.moveTo(14, eyeY - 24);
    ctx.lineTo(40, eyeY - 19);
  } else if (uneasy) {
    ctx.moveTo(-40, eyeY - 15);
    ctx.lineTo(-13, eyeY - 21);
    ctx.moveTo(13, eyeY - 21);
    ctx.lineTo(40, eyeY - 15);
  } else {
    ctx.moveTo(-40, eyeY - 17);
    ctx.lineTo(-13, eyeY - 14);
    ctx.moveTo(13, eyeY - 14);
    ctx.lineTo(40, eyeY - 17);
  }
  ctx.stroke();

  for (const ex of [-26, 26]) {
    if (blink) {
      setInk(ctx, p.ink, 4);
      ctx.beginPath();
      ctx.moveTo(ex - 10, eyeY);
      ctx.lineTo(ex + 10, eyeY);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#E8E4DA";
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 10, shock ? 7.5 : 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      setInk(ctx, p.ink, 3);
      ctx.stroke();
      ctx.fillStyle = "#12151E";
      ctx.beginPath();
      ctx.arc(ex + lx, eyeY + ly * 0.4, shock ? 3.5 : 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = p.skinDeep;
  ctx.beginPath();
  ctx.moveTo(0, 190 + ly * 0.5);
  ctx.lineTo(-8, 224 + ly * 0.5);
  ctx.lineTo(5, 226 + ly * 0.5);
  ctx.closePath();
  ctx.fill();
  setInk(ctx, p.ink, 3.5);
  ctx.beginPath();
  ctx.moveTo(1, 192 + ly * 0.5);
  ctx.lineTo(5, 224 + ly * 0.5);
  ctx.lineTo(-6, 226 + ly * 0.5);
  ctx.stroke();

  setInk(ctx, p.ink, 4);
  ctx.beginPath();
  if (shock) {
    ctx.fillStyle = "#1B1214";
    ctx.ellipse(0, 248 + ly * 0.4, 12, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (uneasy || opts.expr === "somber_inspect") {
    ctx.moveTo(-18, 249 + ly * 0.4);
    ctx.quadraticCurveTo(0, 243 + ly * 0.4, 18, 249 + ly * 0.4);
    ctx.stroke();
  } else {
    ctx.moveTo(-19, 247 + ly * 0.4);
    ctx.lineTo(19, 246 + ly * 0.4);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 2. Robert Muirhead — NLB Superintendent (mature ~50s, mustache, bowler hat)
// ---------------------------------------------------------------------------
export interface MuirheadOptions {
  theme: FlannanLightTheme;
  expr: "grave_inspector" | "focused_audit" | "reflective_report";
  sec: number;
  holdingNotebook?: boolean;
  lookX?: number;
  lookY?: number;
  rimSide?: 1 | -1;
  walking?: boolean;
}

export function drawRobertMuirhead(ctx: CanvasRenderingContext2D, w: number, h: number, opts: MuirheadOptions) {
  ctx.clearRect(0, 0, w, h);
  const p = PALETTES[opts.theme];
  const rimSide = opts.rimSide ?? 1;
  const lookX = opts.lookX ?? 0;
  const lookY = opts.lookY ?? 0;
  const walking = Boolean(opts.walking);
  const phase = opts.sec * 2.8;
  const bob = walking ? -Math.abs(Math.sin(phase)) * 9 : Math.sin(opts.sec * 1.6 + 1.2) * 2.4;

  const coatMain = opts.theme === "doc_warm" ? "#4A4037" : "#343944";
  const coatDark = opts.theme === "doc_warm" ? "#2E2822" : "#21252E";

  ctx.save();
  ctx.translate(w / 2, bob);

  // Ground contact shadow
  ctx.fillStyle = "rgba(6, 10, 16, 0.44)";
  ctx.beginPath();
  ctx.ellipse(0, 976, 104, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Articulated legs & clearly visible Edwardian leather boots
  if (walking) {
    const s = Math.sin(phase);
    const lSw = Math.max(0, s);
    const rSw = Math.max(0, -s);
    drawArticulatedLeg(ctx, {
      hipX: -34,
      hipY: 710,
      kneeX: -38 + s * 38,
      kneeY: 828 - lSw * 20,
      ankleX: -46 + s * 56,
      ankleY: 944 - lSw * 18,
      thighW: 50,
      calfW: 44,
      toeDir: 1,
      pantsColor: p.pantsShade,
      bootColor: p.boot,
      bootHighlight: p.bootHighlight,
      ink: p.ink,
      footTilt: s > 0 ? -0.12 * lSw : 0.1 * rSw,
    });
    drawArticulatedLeg(ctx, {
      hipX: 34,
      hipY: 710,
      kneeX: 36 - s * 38,
      kneeY: 828 - rSw * 20,
      ankleX: 44 - s * 56,
      ankleY: 944 - rSw * 18,
      thighW: 50,
      calfW: 44,
      toeDir: 1,
      pantsColor: p.pants,
      bootColor: p.boot,
      bootHighlight: p.bootHighlight,
      ink: p.ink,
      rimColor: p.rim,
      footTilt: s < 0 ? -0.12 * rSw : 0.1 * lSw,
    });
  } else {
    drawArticulatedLeg(ctx, {
      hipX: -36,
      hipY: 710,
      kneeX: -44,
      kneeY: 826,
      ankleX: -48,
      ankleY: 944,
      thighW: 50,
      calfW: 44,
      toeDir: -1,
      pantsColor: p.pantsShade,
      bootColor: p.boot,
      bootHighlight: p.bootHighlight,
      ink: p.ink,
    });
    drawArticulatedLeg(ctx, {
      hipX: 36,
      hipY: 710,
      kneeX: 44,
      kneeY: 826,
      ankleX: 48,
      ankleY: 944,
      thighW: 50,
      calfW: 44,
      toeDir: 1,
      pantsColor: p.pants,
      bootColor: p.boot,
      bootHighlight: p.bootHighlight,
      ink: p.ink,
      rimColor: p.rim,
    });
  }

  // Long Edwardian charcoal-brown greatcoat (ends above boots so knees/boots read cleanly)
  setInk(ctx, p.ink, 5.5);
  ctx.fillStyle = coatMain;
  ctx.beginPath();
  ctx.moveTo(-124, 344);
  ctx.lineTo(-134, 444);
  ctx.lineTo(-116, 778);
  ctx.lineTo(116, 778);
  ctx.lineTo(134, 444);
  ctx.lineTo(124, 344);
  ctx.lineTo(54, 314);
  ctx.lineTo(-54, 314);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Shadow side
  ctx.fillStyle = coatDark;
  ctx.beginPath();
  ctx.moveTo(rimSide > 0 ? -124 : 124, 344);
  ctx.lineTo(0, 326);
  ctx.lineTo(0, 774);
  ctx.lineTo(rimSide > 0 ? -114 : 114, 774);
  ctx.closePath();
  ctx.fill();

  // Coat center seam & horn buttons
  setInk(ctx, p.ink, 3);
  ctx.beginPath();
  ctx.moveTo(0, 440);
  ctx.lineTo(0, 776);
  ctx.stroke();
  ctx.fillStyle = "#1E1B18";
  for (const by of [474, 536, 634, 696]) {
    ctx.beginPath();
    ctx.arc(-20, by, 7, 0, Math.PI * 2);
    ctx.arc(20, by, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shirt & dark tie V
  setInk(ctx, p.ink, 4.5);
  ctx.fillStyle = "#DFD9CC";
  ctx.beginPath();
  ctx.moveTo(-26, 318);
  ctx.lineTo(26, 318);
  ctx.lineTo(0, 412);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#1B1E26";
  ctx.beginPath();
  ctx.moveTo(-8, 328);
  ctx.lineTo(8, 328);
  ctx.lineTo(11, 392);
  ctx.lineTo(0, 412);
  ctx.lineTo(-11, 392);
  ctx.closePath();
  ctx.fill();

  // Wide greatcoat lapels
  ctx.fillStyle = opts.theme === "doc_warm" ? "#564A40" : "#414654";
  ctx.beginPath();
  ctx.moveTo(-58, 314);
  ctx.lineTo(-94, 404);
  ctx.lineTo(-4, 456);
  ctx.lineTo(-22, 328);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(58, 314);
  ctx.lineTo(94, 404);
  ctx.lineTo(4, 456);
  ctx.lineTo(22, 328);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Proper connected bent coat sleeves & optional leather inspection notebook + pencil!
  if (opts.holdingNotebook) {
    // Left & right coat sleeves sweeping naturally from shoulders -> elbows -> notebook hands
    drawArticulatedArm(ctx, {
      shX: -116,
      shY: 368,
      elX: -158,
      elY: 506,
      wrX: -72,
      wrY: 562,
      upperW: 48,
      lowerW: 40,
      sleeveColor: coatDark,
      handColor: p.skinShade,
      ink: p.ink,
      drawHand: false,
    });
    drawArticulatedArm(ctx, {
      shX: 116,
      shY: 368,
      elX: 158,
      elY: 504,
      wrX: 54,
      wrY: 556,
      upperW: 48,
      lowerW: 40,
      sleeveColor: coatMain,
      handColor: p.skin,
      ink: p.ink,
      drawHand: false,
    });

    // Open leather NLB inspection notebook with ruled ink lines
    setInk(ctx, p.ink, 4.5);
    ctx.fillStyle = "#332419";
    ctx.fillRect(-78, 504, 138, 96);
    ctx.strokeRect(-78, 504, 138, 96);
    ctx.fillStyle = "#EAE0C8";
    ctx.fillRect(-68, 514, 55, 76);
    ctx.fillRect(-5, 514, 55, 76);
    ctx.strokeStyle = "rgba(42, 34, 24, 0.45)";
    ctx.lineWidth = 2;
    for (let ly = 528; ly <= 578; ly += 12) {
      ctx.beginPath();
      ctx.moveTo(-62, ly);
      ctx.lineTo(-18, ly);
      ctx.moveTo(1, ly);
      ctx.lineTo(44, ly);
      ctx.stroke();
    }
    // Connected hands gripping left edge & writing with pencil on right page
    setInk(ctx, p.ink, 4);
    ctx.fillStyle = p.skinShade;
    ctx.beginPath();
    ctx.ellipse(-70, 560, 17, 19, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.ellipse(52, 554, 17, 18, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Wooden pencil nib
    ctx.strokeStyle = "#C9A14A";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(56, 548);
    ctx.lineTo(18, 540);
    ctx.stroke();
  } else {
    drawArticulatedArm(ctx, {
      shX: -118,
      shY: 368,
      elX: -154,
      elY: 506,
      wrX: -142,
      wrY: 642,
      upperW: 48,
      lowerW: 40,
      sleeveColor: coatDark,
      handColor: p.skinShade,
      ink: p.ink,
    });
    drawArticulatedArm(ctx, {
      shX: 118,
      shY: 368,
      elX: 154,
      elY: 506,
      wrX: 142,
      wrY: 642,
      upperW: 48,
      lowerW: 40,
      sleeveColor: coatMain,
      handColor: p.skin,
      ink: p.ink,
    });
  }

  // Rim line
  ctx.strokeStyle = p.rim;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(rimSide * 58, 316);
  ctx.lineTo(rimSide * 124, 346);
  ctx.lineTo(rimSide * 132, 460);
  ctx.stroke();

  // Neck + solid dark under-chin wedge
  setInk(ctx, p.ink, 5);
  ctx.fillStyle = p.skinShade;
  ctx.fillRect(-32, 260, 64, 58);
  ctx.strokeRect(-32, 260, 64, 58);
  ctx.fillStyle = p.chin;
  ctx.beginPath();
  ctx.moveTo(-38, 268);
  ctx.lineTo(38, 268);
  ctx.lineTo(0, 306);
  ctx.closePath();
  ctx.fill();

  // Mature square head
  ctx.save();
  ctx.translate(0, lookY * 8);
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.moveTo(-60, 148);
  ctx.lineTo(60, 148);
  ctx.lineTo(58, 232);
  ctx.lineTo(38, 270);
  ctx.lineTo(0, 279);
  ctx.lineTo(-38, 270);
  ctx.lineTo(-58, 232);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.skinShade;
  ctx.beginPath();
  ctx.moveTo(rimSide > 0 ? -59 : 59, 150);
  ctx.lineTo(rimSide > 0 ? -8 : 8, 150);
  ctx.lineTo(rimSide > 0 ? -18 : 18, 275);
  ctx.lineTo(rimSide > 0 ? -38 : 38, 269);
  ctx.lineTo(rimSide > 0 ? -57 : 57, 230);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#5B606B";
  ctx.fillRect(-60, 148, 14, 38);
  ctx.fillRect(46, 148, 14, 38);

  // Dark bowler hat
  setInk(ctx, p.ink, 5.5);
  ctx.fillStyle = "#1D2028";
  ctx.beginPath();
  ctx.arc(0, 134, 64, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#11141B";
  ctx.beginPath();
  ctx.ellipse(0, 138, 86, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Subtle bowler crown rim highlight
  ctx.strokeStyle = p.rim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 134, 60, rimSide > 0 ? -Math.PI * 0.42 : -Math.PI * 0.88, rimSide > 0 ? -Math.PI * 0.1 : -Math.PI * 0.56);
  ctx.stroke();

  // Editorial age lines
  setInk(ctx, p.skinDeep, 2.2);
  ctx.beginPath();
  ctx.moveTo(-26, 164);
  ctx.lineTo(26, 164);
  ctx.moveTo(-34, 212);
  ctx.lineTo(-26, 236);
  ctx.moveTo(34, 212);
  ctx.lineTo(26, 236);
  ctx.stroke();

  // Brows & eyes
  const blink = isBlinking(opts.sec, 2.1);
  const eyeY = 191 + lookY * 4;
  setInk(ctx, "#32353D", 6);
  ctx.beginPath();
  ctx.moveTo(-42, eyeY - 14);
  ctx.lineTo(-12, eyeY - 11);
  ctx.moveTo(12, eyeY - 11);
  ctx.lineTo(42, eyeY - 14);
  ctx.stroke();
  for (const ex of [-26, 26]) {
    if (blink) {
      setInk(ctx, p.ink, 3.5);
      ctx.beginPath();
      ctx.moveTo(ex - 9, eyeY);
      ctx.lineTo(ex + 9, eyeY);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#E6E1D5";
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 9.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      setInk(ctx, p.ink, 3);
      ctx.stroke();
      ctx.fillStyle = "#12151E";
      ctx.beginPath();
      ctx.arc(ex + lookX * 4.5, eyeY + lookY * 1.8, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Nose
  setInk(ctx, p.ink, 3.5);
  ctx.beginPath();
  ctx.moveTo(0, 189);
  ctx.lineTo(6, 222);
  ctx.lineTo(-6, 224);
  ctx.stroke();

  // Edwardian graying mustache
  ctx.fillStyle = "#525660";
  setInk(ctx, p.ink, 3.5);
  ctx.beginPath();
  ctx.moveTo(-34, 246);
  ctx.quadraticCurveTo(-18, 228, 0, 236);
  ctx.quadraticCurveTo(18, 228, 34, 246);
  ctx.quadraticCurveTo(16, 248, 0, 243);
  ctx.quadraticCurveTo(-16, 248, -34, 246);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-14, 255);
  ctx.lineTo(14, 255);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 3. Captain Jim Harvie — Master of SS Hesperus (broad beard, gold-band cap)
//    Complete trousers/boots + natural resting arms + proper binocular grip!
// ---------------------------------------------------------------------------
export function drawCaptainHarvie(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sec: number,
  theme: FlannanLightTheme,
  raisingBinoculars = false,
) {
  ctx.clearRect(0, 0, w, h);
  const p = PALETTES[theme];
  const breath = Math.sin(sec * 1.7 + 0.3) * 2.8;
  ctx.save();
  ctx.translate(w / 2, breath);
  setInk(ctx, p.ink, 5.5);

  // Full coherent trousers & sea boots below the storm coat (so Harvie is NEVER legless!)
  drawArticulatedLeg(ctx, {
    hipX: -46,
    hipY: 740,
    kneeX: -54,
    kneeY: 840,
    ankleX: -58,
    ankleY: 946,
    thighW: 58,
    calfW: 50,
    toeDir: -1,
    pantsColor: p.pantsShade,
    bootColor: p.boot,
    bootHighlight: p.bootHighlight,
    ink: p.ink,
  });
  drawArticulatedLeg(ctx, {
    hipX: 46,
    hipY: 740,
    kneeX: 54,
    kneeY: 840,
    ankleX: 58,
    ankleY: 946,
    thighW: 58,
    calfW: 50,
    toeDir: 1,
    pantsColor: p.pants,
    bootColor: p.boot,
    bootHighlight: p.bootHighlight,
    ink: p.ink,
    rimColor: p.rim,
  });

  // Broad oil-treated storm coat
  setInk(ctx, p.ink, 5.5);
  ctx.fillStyle = "#24364A";
  ctx.beginPath();
  ctx.moveTo(-140, 344);
  ctx.lineTo(-150, 460);
  ctx.lineTo(-126, 796);
  ctx.lineTo(126, 796);
  ctx.lineTo(150, 460);
  ctx.lineTo(140, 344);
  ctx.lineTo(60, 312);
  ctx.lineTo(-60, 312);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cel-shading shadow half + lapels + scarf + epaulettes + brass buttons
  ctx.fillStyle = "#162230";
  ctx.beginPath();
  ctx.moveTo(-140, 344);
  ctx.lineTo(-6, 326);
  ctx.lineTo(-14, 792);
  ctx.lineTo(-124, 792);
  ctx.lineTo(-148, 460);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#30455B";
  ctx.beginPath();
  ctx.moveTo(-62, 314);
  ctx.lineTo(-96, 404);
  ctx.lineTo(-8, 444);
  ctx.lineTo(-18, 326);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(62, 314);
  ctx.lineTo(96, 404);
  ctx.lineTo(8, 444);
  ctx.lineTo(18, 326);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#627385";
  ctx.fillRect(-38, 304, 76, 56);
  ctx.strokeRect(-38, 304, 76, 56);

  ctx.fillStyle = p.brass;
  ctx.fillRect(-124, 330, 42, 12);
  ctx.fillRect(82, 330, 42, 12);
  for (const ry of [468, 536, 604]) {
    ctx.beginPath();
    ctx.arc(-40, ry, 9, 0, Math.PI * 2);
    ctx.arc(40, ry, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head + short trimmed graying beard (drawn BEFORE raised binocular arms so arms sit naturally in front!)
  setInk(ctx, p.ink, 5.2);
  ctx.fillStyle = p.chin;
  ctx.fillRect(-36, 268, 72, 48);
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.moveTo(-62, 150);
  ctx.lineTo(62, 150);
  ctx.lineTo(58, 240);
  ctx.lineTo(0, 284);
  ctx.lineTo(-58, 240);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cheekbone shade
  ctx.fillStyle = p.skinShade;
  ctx.beginPath();
  ctx.moveTo(-60, 152);
  ctx.lineTo(-12, 152);
  ctx.lineTo(-22, 232);
  ctx.lineTo(-56, 236);
  ctx.closePath();
  ctx.fill();

  // Short rugged graying beard
  ctx.fillStyle = "#525864";
  ctx.beginPath();
  ctx.moveTo(-58, 210);
  ctx.lineTo(-40, 234);
  ctx.lineTo(0, 228);
  ctx.lineTo(40, 234);
  ctx.lineTo(58, 210);
  ctx.lineTo(52, 256);
  ctx.lineTo(0, 294);
  ctx.lineTo(-52, 256);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Captain's cap with muted gold band
  ctx.fillStyle = "#192536";
  ctx.beginPath();
  ctx.moveTo(-72, 144);
  ctx.lineTo(-84, 94);
  ctx.quadraticCurveTo(0, 62, 84, 94);
  ctx.lineTo(72, 144);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = p.brass;
  ctx.fillRect(-70, 128, 140, 10);
  ctx.beginPath();
  ctx.ellipse(0, 108, 14, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0E131B";
  ctx.beginPath();
  ctx.ellipse(0, 144, 74, 11, 0, 0, Math.PI);
  ctx.fill();
  ctx.stroke();

  if (raisingBinoculars) {
    // Anatomically coherent bent elbows & thick wool sleeves rising IN FRONT of shoulders to binoculars!
    drawArticulatedArm(ctx, {
      shX: -124,
      shY: 368,
      elX: -176,
      elY: 364,
      wrX: -72,
      wrY: 210,
      upperW: 54,
      lowerW: 44,
      sleeveColor: "#1A2838",
      cuffColor: p.brass,
      handColor: p.skinShade,
      ink: p.ink,
      drawHand: false,
    });
    drawArticulatedArm(ctx, {
      shX: 124,
      shY: 368,
      elX: 176,
      elY: 364,
      wrX: 72,
      wrY: 210,
      upperW: 54,
      lowerW: 44,
      sleeveColor: "#283C52",
      cuffColor: p.brass,
      handColor: p.skin,
      ink: p.ink,
      drawHand: false,
    });

    // Dual brass maritime binoculars with center bridge & reflective blue lenses
    setInk(ctx, p.ink, 4.8);
    ctx.fillStyle = "#8C6D24";
    ctx.fillRect(-26, 186, 52, 18);
    ctx.strokeRect(-26, 186, 52, 18);
    for (const bx of [-30, 30]) {
      ctx.fillStyle = "#C8A042";
      ctx.beginPath();
      ctx.arc(bx, 196, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#3E6B8C";
      ctx.beginPath();
      ctx.arc(bx, 196, 15, 0, Math.PI * 2);
      ctx.fill();
      // Lens specular glint
      ctx.fillStyle = "rgba(220, 244, 255, 0.7)";
      ctx.beginPath();
      ctx.arc(bx - 5, 190, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Weathered gloved/bare hands wrapping around outer barrels
    ctx.fillStyle = p.skinShade;
    ctx.beginPath();
    ctx.roundRect(-78, 178, 30, 38, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.roundRect(48, 178, 30, 38, 10);
    ctx.fill();
    ctx.stroke();
  } else {
    // Natural lowered eyes & resting arms braced down toward the bridge oak railing
    const blink = isBlinking(sec, 1.3);
    setInk(ctx, "#2B303A", 6);
    ctx.beginPath();
    ctx.moveTo(-42, 178);
    ctx.lineTo(-14, 182);
    ctx.moveTo(14, 182);
    ctx.lineTo(42, 178);
    ctx.stroke();
    for (const ex of [-27, 27]) {
      if (!blink) {
        ctx.fillStyle = "#E6E2D6";
        ctx.beginPath();
        ctx.ellipse(ex, 194, 9, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#12161E";
        ctx.beginPath();
        ctx.arc(ex + 2, 194, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Binoculars hanging on leather strap across chest!
    setInk(ctx, "#1B1612", 4);
    ctx.beginPath();
    ctx.moveTo(-36, 326);
    ctx.lineTo(-18, 434);
    ctx.moveTo(36, 326);
    ctx.lineTo(18, 434);
    ctx.stroke();
    ctx.fillStyle = "#B89038";
    ctx.fillRect(-26, 430, 20, 34);
    ctx.strokeRect(-26, 430, 20, 34);
    ctx.fillRect(6, 430, 20, 34);
    ctx.strokeRect(6, 430, 20, 34);

    // Arms angled slightly forward resting naturally toward bridge rail
    drawArticulatedArm(ctx, {
      shX: -128,
      shY: 368,
      elX: -166,
      elY: 500,
      wrX: -138,
      wrY: 608,
      upperW: 54,
      lowerW: 44,
      sleeveColor: "#1A2838",
      cuffColor: p.brass,
      handColor: p.skinShade,
      ink: p.ink,
      handRadius: 20,
    });
    drawArticulatedArm(ctx, {
      shX: 128,
      shY: 368,
      elX: 166,
      elY: 500,
      wrX: 138,
      wrY: 608,
      upperW: 54,
      lowerW: 44,
      sleeveColor: "#283C52",
      cuffColor: p.brass,
      handColor: p.skin,
      ink: p.ink,
      handRadius: 20,
    });
  }

  // Rim highlight
  ctx.strokeStyle = p.rim;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(60, 314);
  ctx.lineTo(140, 346);
  ctx.lineTo(148, 456);
  ctx.stroke();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 4. Dignified Silhouette Trio — James Ducat, Thomas Marshall, Donald McArthur
//    Highlight timing synced to exact spoken VO timestamps in Part 1 S02:
//    Ducat (19.90s -> u=0.517), Marshall (21.26s -> u=0.674), McArthur (22.80s -> u=0.851)
// ---------------------------------------------------------------------------
export function drawThreeKeepersCard(ctx: CanvasRenderingContext2D, w: number, h: number, sec: number, u: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#142030");
  g.addColorStop(1, "#0C141F");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = "#D9B45A";
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, w - 52, h - 52);

  ctx.fillStyle = "#E6BF5C";
  ctx.fillRect(w / 2 - 205, 42, 410, 40);
  ctx.fillStyle = "#0D131C";
  ctx.font = "800 21px 'Bahnschrift', 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("REKONSTRUKSI VISUAL · DES 1900", w / 2, 63);

  const lg = ctx.createRadialGradient(w / 2, 285, 20, w / 2, 285, 290);
  lg.addColorStop(0, `rgba(245, 198, 102, ${0.42 + 0.06 * Math.sin(sec * 2.1)})`);
  lg.addColorStop(0.55, "rgba(182, 138, 62, 0.14)");
  lg.addColorStop(1, "rgba(12, 20, 31, 0)");
  ctx.fillStyle = lg;
  ctx.fillRect(30, 90, w - 60, h - 180);

  // Ordered left-to-right matching spoken narration ("James Ducat, Thomas Marshall, dan Donald McArthur")
  const men = [
    { x: 175, scale: 1.0, name: "JAMES DUCAT", role: "Principal Keeper", cap: true, revealAt: 0.44 },
    { x: 384, scale: 0.96, name: "THOMAS MARSHALL", role: "Assistant Keeper", cap: true, revealAt: 0.62 },
    { x: 593, scale: 0.93, name: "DONALD McARTHUR", role: "Occasional Keeper", cap: false, revealAt: 0.79 },
  ];

  men.forEach((m) => {
    const lit = u >= m.revealAt ? 1 : 0.42;
    ctx.save();
    ctx.translate(m.x, 466);
    ctx.scale(m.scale, m.scale);
    ctx.globalAlpha = 0.72 + lit * 0.28;

    ctx.fillStyle = "#16202C";
    ctx.strokeStyle = lit > 0.8 ? "#F2C94C" : "#6F8BA6";
    ctx.lineWidth = lit > 0.8 ? 4.5 : 3.2;
    ctx.beginPath();
    ctx.moveTo(-78, 92);
    ctx.lineTo(-68, -62);
    ctx.lineTo(-26, -86);
    ctx.lineTo(26, -86);
    ctx.lineTo(68, -62);
    ctx.lineTo(78, 92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#C9A14A";
    for (const by of [-34, 8, 50]) {
      ctx.beginPath();
      ctx.arc(-18, by, 4, 0, Math.PI * 2);
      ctx.arc(18, by, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#1A2533";
    ctx.fillRect(-16, -112, 32, 32);
    ctx.beginPath();
    ctx.ellipse(0, -148, 36, 44, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (m.cap) {
      ctx.fillStyle = "#101720";
      ctx.beginPath();
      ctx.moveTo(-42, -166);
      ctx.lineTo(-46, -194);
      ctx.quadraticCurveTo(0, -210, 46, -194);
      ctx.lineTo(42, -166);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = "#1C2735";
      ctx.beginPath();
      ctx.arc(0, -168, 37, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = lit > 0.8 ? "#FFF3CE" : "#9BB2C7";
    ctx.font = "800 20px 'Bahnschrift', 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(m.name, m.x, 594);
    ctx.fillStyle = lit > 0.8 ? "#F2C94C" : "#B8A678";
    ctx.font = "600 16px 'Segoe UI', sans-serif";
    ctx.fillText(m.role, m.x, 619);
  });

  ctx.fillStyle = "#091018";
  ctx.fillRect(42, h - 118, w - 84, 74);
  ctx.strokeStyle = "#D9B45A";
  ctx.lineWidth = 2;
  ctx.strokeRect(42, h - 118, w - 84, 74);
  ctx.fillStyle = "#D6E3EE";
  ctx.font = "700 22px 'Bahnschrift', sans-serif";
  ctx.fillText("TIGA PENJAGA BERPENGALAMAN · EILEAN MÒR", w / 2, h - 80);
}

// ---------------------------------------------------------------------------
// 5. Articulated Editorial Keeper Reconstruction (Part 3 S08 — Rogue Wave!)
//    Proper ~5.0 head-height anatomy, profile heads, articulated knees & boots,
//    yellow-ochre oilskin (Ducat & Marshall) vs coatless rolled-sleeve McArthur
// ---------------------------------------------------------------------------
export interface KeeperReconOptions {
  hasOilskin: boolean;
  role: "bracing_rope" | "securing_crate" | "running_rescue";
  sec: number;
  flipX?: boolean;
  oilskinTone?: "gold" | "amber_dark";
}

export function drawKeeperSilhouette(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: KeeperReconOptions,
) {
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, 0);
  if (opts.flipX) ctx.scale(-1, 1);

  const isRun = opts.role === "running_rescue";
  const isCrouch = opts.role === "securing_crate";
  const phase = opts.sec * (isRun ? 8.2 : 3.0);
  const bob = isRun ? -Math.abs(Math.sin(phase)) * 24 : isCrouch ? 34 + Math.sin(phase) * 4 : Math.sin(phase) * 5;
  const lean = isRun ? 0.22 : isCrouch ? 0.24 : -0.14; // bracing_rope leans slightly back pulling rope!

  const ink = "#0A0E15";
  const rim = opts.hasOilskin ? "#F7D06B" : "#AEE0FA";
  const coatCol = opts.hasOilskin
    ? opts.oilskinTone === "amber_dark"
      ? "#B27F22"
      : "#CFA036"
    : "#2B3949";
  const coatShade = opts.hasOilskin
    ? opts.oilskinTone === "amber_dark"
      ? "#7B5514"
      : "#8F6A1D"
    : "#1B2531";
  const skinCol = "#A48B7B";
  const skinShade = "#68564D";
  const pantsCol = opts.hasOilskin ? "#363329" : "#283340";
  const pantsShade = "#1A2029";
  const bootCol = "#2B2420";
  const bootHi = "#6E6056";

  ctx.translate(0, bob);

  // Subtle wet-stone contact shadow
  ctx.fillStyle = "rgba(4, 9, 16, 0.45)";
  ctx.beginPath();
  ctx.ellipse(0, 968 - bob * 0.4, isRun ? 118 : 108, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // ---- Articulated legs with genuine knee flexion & boot-ground dynamics ----
  if (isRun) {
    const s = Math.sin(phase);
    const frontLift = Math.max(0, s);
    const backLift = Math.max(0, -s);

    // Back leg
    drawArticulatedLeg(ctx, {
      hipX: -12,
      hipY: 646,
      kneeX: -24 - s * 86 + backLift * 28,
      kneeY: 794 - backLift * 44,
      ankleX: -54 - s * 134,
      ankleY: 938 - backLift * 62,
      thighW: 54,
      calfW: 44,
      toeDir: 1,
      pantsColor: pantsShade,
      bootColor: bootCol,
      bootHighlight: bootHi,
      ink,
      footTilt: s > 0 ? 0.36 : -0.24,
    });
    // Front driving leg
    drawArticulatedLeg(ctx, {
      hipX: 16,
      hipY: 646,
      kneeX: 28 + s * 96 + frontLift * 34,
      kneeY: 788 - frontLift * 54,
      ankleX: 48 + s * 124,
      ankleY: 938 - frontLift * 54,
      thighW: 54,
      calfW: 44,
      toeDir: 1,
      pantsColor: pantsCol,
      bootColor: bootCol,
      bootHighlight: bootHi,
      ink,
      rimColor: rim,
      footTilt: s > 0 ? -0.26 : 0.34,
    });
  } else if (isCrouch) {
    // Wide low crouched stance securing supply box
    drawArticulatedLeg(ctx, {
      hipX: -26,
      hipY: 654,
      kneeX: -72,
      kneeY: 786,
      ankleX: -94,
      ankleY: 916,
      thighW: 56,
      calfW: 46,
      toeDir: 1,
      pantsColor: pantsShade,
      bootColor: bootCol,
      bootHighlight: bootHi,
      ink,
    });
    drawArticulatedLeg(ctx, {
      hipX: 24,
      hipY: 654,
      kneeX: 98,
      kneeY: 774,
      ankleX: 82,
      ankleY: 916,
      thighW: 56,
      calfW: 46,
      toeDir: 1,
      pantsColor: pantsCol,
      bootColor: bootCol,
      bootHighlight: bootHi,
      ink,
      rimColor: rim,
    });
  } else {
    // Wide braced stance leaning back against a straining mooring rope
    const pull = Math.sin(phase) * 10;
    drawArticulatedLeg(ctx, {
      hipX: -32,
      hipY: 652,
      kneeX: -86 - pull * 0.4,
      kneeY: 798,
      ankleX: -112,
      ankleY: 942,
      thighW: 56,
      calfW: 46,
      toeDir: 1,
      pantsColor: pantsShade,
      bootColor: bootCol,
      bootHighlight: bootHi,
      ink,
    });
    drawArticulatedLeg(ctx, {
      hipX: 28,
      hipY: 652,
      kneeX: 78,
      kneeY: 804,
      ankleX: 108,
      ankleY: 942,
      thighW: 56,
      calfW: 46,
      toeDir: 1,
      pantsColor: pantsCol,
      bootColor: bootCol,
      bootHighlight: bootHi,
      ink,
      rimColor: rim,
      footTilt: -0.08,
    });
  }

  // Rotate upper body around hips
  ctx.translate(0, 646);
  ctx.rotate(lean);
  ctx.translate(0, -646);

  // Back pumping/reaching arm
  const armS = isRun ? Math.sin(phase) : Math.sin(phase) * 0.25;
  const sleeveCol = opts.hasOilskin ? coatCol : "#DCE5EC"; // Crisp pale shirt sleeves when NO oilskin!
  const sleeveShade = opts.hasOilskin ? coatShade : "#A8B8C6";
  if (isRun) {
    drawArticulatedArm(ctx, {
      shX: -36,
      shY: 374,
      elX: -102 - armS * 44,
      elY: 468 + armS * 20,
      wrX: -48 - armS * 76,
      wrY: 504 - armS * 38,
      upperW: 44,
      lowerW: 36,
      sleeveColor: sleeveShade,
      handColor: skinShade,
      ink,
      handRadius: 17,
    });
  } else {
    drawArticulatedArm(ctx, {
      shX: -24,
      shY: 376,
      elX: 54,
      elY: isCrouch ? 488 : 448,
      wrX: 138,
      wrY: isCrouch ? 536 : 458,
      upperW: 44,
      lowerW: 36,
      sleeveColor: sleeveShade,
      handColor: skinShade,
      ink,
      handRadius: 17,
    });
  }

  // Torso (long yellow oilskin storm coat vs dark wool waistcoat over white shirt!)
  setInk(ctx, ink, 5.5);
  ctx.fillStyle = coatCol;
  ctx.beginPath();
  ctx.moveTo(-74, 336);
  ctx.lineTo(74, 336);
  ctx.lineTo(opts.hasOilskin ? 104 : 68, opts.hasOilskin ? 738 : 656);
  ctx.lineTo(opts.hasOilskin ? -102 : -68, opts.hasOilskin ? 738 : 656);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Two-tone cel shadow panel on back of torso
  ctx.fillStyle = coatShade;
  ctx.beginPath();
  ctx.moveTo(-74, 336);
  ctx.lineTo(-4, 336);
  ctx.lineTo(-14, opts.hasOilskin ? 734 : 652);
  ctx.lineTo(opts.hasOilskin ? -100 : -66, opts.hasOilskin ? 734 : 652);
  ctx.closePath();
  ctx.fill();

  if (opts.hasOilskin) {
    // Metal storm coat clasps + rain shoulder capelet
    ctx.fillStyle = "#2A241A";
    for (let k = 0; k < 4; k++) {
      ctx.fillRect(18, 412 + k * 66, 26, 9);
    }
    ctx.fillStyle = coatCol;
    ctx.beginPath();
    ctx.moveTo(-78, 338);
    ctx.lineTo(78, 338);
    ctx.lineTo(94, 412);
    ctx.lineTo(-92, 412);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // White shirt collar peeking above waistcoat (unmistakably NO oilskin coat!)
    ctx.fillStyle = "#DCE5EC";
    ctx.beginPath();
    ctx.moveTo(-36, 326);
    ctx.lineTo(38, 326);
    ctx.lineTo(28, 396);
    ctx.lineTo(-16, 368);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Waistcoat buttons & leather belt
    ctx.fillStyle = "#C9A14A";
    for (const by of [442, 496, 550, 604]) {
      ctx.beginPath();
      ctx.arc(28, by, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#1C1510";
    ctx.fillRect(-68, 632, 136, 22);
    ctx.strokeRect(-68, 632, 136, 22);
  }

  // Front pumping/reaching arm
  if (isRun) {
    drawArticulatedArm(ctx, {
      shX: 32,
      shY: 374,
      elX: 98 + armS * 38,
      elY: 462 - armS * 24,
      wrX: 168 + armS * 54,
      wrY: 416 - armS * 44,
      upperW: 46,
      lowerW: 36,
      sleeveColor: sleeveCol,
      handColor: skinCol,
      ink,
      handRadius: 18,
    });
  } else {
    const pull = Math.sin(phase) * 14;
    drawArticulatedArm(ctx, {
      shX: 30,
      shY: 374,
      elX: 108 - pull * 0.4,
      elY: isCrouch ? 506 : 464,
      wrX: 188 - pull * 0.6,
      wrY: isCrouch ? 556 : 446,
      upperW: 48,
      lowerW: 38,
      sleeveColor: sleeveCol,
      handColor: skinCol,
      ink,
      handRadius: 18,
    });
  }

  // Neck + 3/4 editorial shaded head (dignified profile, NO blank floating oval!)
  setInk(ctx, ink, 5);
  ctx.fillStyle = skinShade;
  ctx.fillRect(-24, 286, 48, 48);
  ctx.strokeRect(-24, 286, 48, 48);

  ctx.fillStyle = skinCol;
  ctx.beginPath();
  ctx.moveTo(-46, 200);
  ctx.lineTo(44, 200);
  ctx.lineTo(52, 240);
  ctx.lineTo(60, 252); // clean nose bridge in profile
  ctx.lineTo(48, 260);
  ctx.lineTo(42, 292);
  ctx.lineTo(8, 304);
  ctx.lineTo(-34, 294);
  ctx.lineTo(-48, 254);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Deep moody editorial face shadow preserving dignified reconstruction feel
  ctx.fillStyle = skinShade;
  ctx.beginPath();
  ctx.moveTo(-46, 200);
  ctx.lineTo(14, 200);
  ctx.lineTo(4, 298);
  ctx.lineTo(-34, 294);
  ctx.lineTo(-48, 254);
  ctx.closePath();
  ctx.fill();

  // Brow & dark hair edge
  ctx.fillStyle = "#1E222A";
  ctx.fillRect(-48, 198, 26, 46);
  setInk(ctx, ink, 4.5);
  ctx.beginPath();
  ctx.moveTo(22, 232);
  ctx.lineTo(44, 234);
  ctx.stroke();

  if (opts.hasOilskin) {
    // Classic yellow-ochre Sou'wester storm hat with extended rain flap behind neck!
    setInk(ctx, ink, 5);
    ctx.fillStyle = coatCol;
    ctx.beginPath();
    ctx.moveTo(-88, 224);
    ctx.quadraticCurveTo(-56, 248, -22, 222);
    ctx.lineTo(74, 204);
    ctx.quadraticCurveTo(0, 184, -88, 224);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 204, 48, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // McArthur's dark ribbed knit sea cap (windswept coatless keeper)
    setInk(ctx, ink, 5);
    ctx.fillStyle = "#202A36";
    ctx.beginPath();
    ctx.arc(-2, 204, 48, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#2F3D4E";
    ctx.fillRect(-50, 194, 96, 18);
    ctx.strokeRect(-50, 194, 96, 18);
  }

  // Subtle segmented rim-light accents strictly along hat crown & coat shoulder (no floating diagonal wire)
  ctx.strokeStyle = rim;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(opts.hasOilskin ? 0 : -2, 204, 46, -Math.PI * 0.42, -0.06);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(46, 212);
  ctx.lineTo(54, 244);
  ctx.stroke();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 6. Seated Weeping Keeper Myth Silhouette (Part 3 S02 — 1912 Poem Legend!)
// ---------------------------------------------------------------------------
export function drawWeepingKeeperMyth(ctx: CanvasRenderingContext2D, w: number, h: number, sec: number) {
  ctx.clearRect(0, 0, w, h);
  const sob = Math.sin(sec * 3.4) * 5;
  ctx.save();
  ctx.translate(w / 2, sob);
  setInk(ctx, "#10080B", 5.5);

  // Hunched shoulders & wool sweater leaning forward over kitchen table
  ctx.fillStyle = "#2C2026";
  ctx.beginPath();
  ctx.moveTo(-140, 680);
  ctx.quadraticCurveTo(-132, 410, -42, 340);
  ctx.quadraticCurveTo(56, 308, 128, 396);
  ctx.lineTo(148, 680);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Warm crimson rim light along hunched back
  ctx.strokeStyle = "#F07A74";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-120, 520);
  ctx.quadraticCurveTo(-96, 386, -12, 336);
  ctx.quadraticCurveTo(60, 326, 112, 382);
  ctx.stroke();

  // Bowed head buried downward into raised hands
  setInk(ctx, "#10080B", 5.5);
  ctx.fillStyle = "#24191E";
  ctx.beginPath();
  ctx.ellipse(66, 356, 56, 62, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Forearms angled up supporting head, palms covering eyes/face
  drawArticulatedArm(ctx, {
    shX: 16,
    shY: 430,
    elX: 126,
    elY: 576,
    wrX: 98,
    wrY: 386,
    upperW: 54,
    lowerW: 44,
    sleeveColor: "#3A2A32",
    handColor: "#B38A7B",
    ink: "#10080B",
    handRadius: 24,
  });

  ctx.restore();
}
