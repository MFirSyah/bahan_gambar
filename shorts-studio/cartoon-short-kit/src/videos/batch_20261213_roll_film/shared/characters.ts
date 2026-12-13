/**
 * Organic Editorial Adult 2D Characters (600x1000 procedural canvases, NOINK layer)
 * Series: "Roll Film Tanpa Pemilik" (Part 1 - Part 3)
 *
 * Style: Moody Editorial 2D-on-3D (~5.1 head heights, foot baseline y = 975,
 * crisp dark ink #111019, sculpted two-tone cel shading, solid dark under-chin
 * occlusion wedge, dynamic darkroom crimson / lightbox white / amber street re-tint,
 * natural deterministic blink & breath, zero Math.random()).
 */

export type DarkroomCharTheme =
  | "amber_rain"
  | "crimson_darkroom"
  | "lightbox_white"
  | "cold_slate"
  | "flash_shock";

interface CharPalette {
  skin: string;
  skinShade: string;
  flannel: string;
  flannelShade: string;
  flannelLine: string;
  apron: string;
  apronShade: string;
  pants: string;
  pantsShade: string;
  hair: string;
  glassesRim: string;
  glassesGlint: string;
  rim: string;
  ink: string;
  chin: string;
}

const PALETTES: Record<DarkroomCharTheme, CharPalette> = {
  amber_rain: {
    skin: "#D7AC8C",
    skinShade: "#996E54",
    flannel: "#2D3D4E",
    flannelShade: "#1A2532",
    flannelLine: "#43586E",
    apron: "#22242B",
    apronShade: "#121318",
    pants: "#2C2E35",
    pantsShade: "#191B20",
    hair: "#171821",
    glassesRim: "#C9A86A",
    glassesGlint: "rgba(255, 206, 126, 0.55)",
    rim: "#F5B863",
    ink: "#0F1119",
    chin: "#07080E",
  },
  crimson_darkroom: {
    skin: "#D89A8E",
    skinShade: "#8F4A4A",
    flannel: "#342733",
    flannelShade: "#1D141E",
    flannelLine: "#543B4A",
    apron: "#241920",
    apronShade: "#130C12",
    pants: "#281E27",
    pantsShade: "#161017",
    hair: "#161018",
    glassesRim: "#D9757D",
    glassesGlint: "rgba(255, 96, 110, 0.65)",
    rim: "#FF5E6C",
    ink: "#100910",
    chin: "#070408",
  },
  lightbox_white: {
    skin: "#DEC1AE",
    skinShade: "#967B72",
    flannel: "#364A5E",
    flannelShade: "#1F2C3B",
    flannelLine: "#526D87",
    apron: "#262B35",
    apronShade: "#14171E",
    pants: "#2D323C",
    pantsShade: "#1A1E26",
    hair: "#191C26",
    glassesRim: "#D8E4F2",
    glassesGlint: "rgba(235, 246, 255, 0.78)",
    rim: "#CFE8FF",
    ink: "#0E121B",
    chin: "#060910",
  },
  cold_slate: {
    skin: "#C2A392",
    skinShade: "#80665B",
    flannel: "#2A3A4A",
    flannelShade: "#17222D",
    flannelLine: "#3F5368",
    apron: "#20232C",
    apronShade: "#111319",
    pants: "#272A33",
    pantsShade: "#16181F",
    hair: "#151720",
    glassesRim: "#9BB3C9",
    glassesGlint: "rgba(155, 210, 245, 0.50)",
    rim: "#7CC2E8",
    ink: "#0D1018",
    chin: "#06080E",
  },
  flash_shock: {
    skin: "#ECD4C6",
    skinShade: "#9A807C",
    flannel: "#445A70",
    flannelShade: "#243242",
    flannelLine: "#66829E",
    apron: "#2E3340",
    apronShade: "#161922",
    pants: "#323742",
    pantsShade: "#1C1F27",
    hair: "#1A1E28",
    glassesRim: "#F2F7FF",
    glassesGlint: "rgba(255, 255, 255, 0.92)",
    rim: "#F5FAFF",
    ink: "#10141E",
    chin: "#080B12",
  },
};

function isBlinking(sec: number, offset = 0): boolean {
  const cyc = (sec + offset) % 4.5;
  return cyc > 4.35 && cyc < 4.48;
}

export interface BimaDrawOpts {
  theme: DarkroomCharTheme;
  sec: number;
  pose:
    | "standing_counter"
    | "holding_envelope"
    | "developing_tray"
    | "frozen_tongs"
    | "lock_door"
    | "lightbox_loupe"
    | "open_box"
    | "holding_key"
    | "kneel_safe"
    | "hold_negative"
    | "flash_squint";
  facingRight?: boolean;
  expression?: "tenang" | "curiga" | "tegang" | "syok" | "silau";
}

/** Organic adult editorial portrait of Bima (foot baseline y = 975, ~5.1 head heights). */
export function drawBima(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: BimaDrawOpts,
) {
  const p = PALETTES[opts.theme];
  g.clearRect(0, 0, w, h);
  g.save();
  if (opts.facingRight === false) {
    g.translate(w, 0);
    g.scale(-1, 1);
  }

  const cx = w * 0.5;
  const breath = Math.sin(opts.sec * 2.2) * 3.0;
  const tremor =
    opts.pose === "frozen_tongs" || opts.pose === "kneel_safe" || opts.pose === "hold_negative"
      ? Math.sin(opts.sec * 14.0) * 1.6
      : 0;
  const blink = opts.expression === "silau" ? true : isBlinking(opts.sec, 0.9);
  const kneeling = opts.pose === "kneel_safe";
  const leaningForward =
    opts.pose === "developing_tray" || opts.pose === "lightbox_loupe" || opts.pose === "open_box";

  // Ground contact shadow
  g.fillStyle = "rgba(5, 6, 11, 0.45)";
  g.beginPath();
  g.ellipse(cx, 972, kneeling ? 124 : 96, 18, 0, 0, Math.PI * 2);
  g.fill();

  const shiftY = kneeling ? 148 : 0;
  g.translate(cx, shiftY);
  if (leaningForward) {
    g.rotate(0.055);
  }

  g.lineWidth = 4.6;
  g.strokeStyle = p.ink;
  g.lineJoin = "round";
  g.lineCap = "round";

  // --- LEGS ---
  if (kneeling) {
    // Back kneeling thigh & bent shin
    g.fillStyle = p.pantsShade;
    g.beginPath();
    g.roundRect(-84, 650, 74, 150, 22);
    g.fill();
    g.stroke();
    // Front bent knee
    g.fillStyle = p.pants;
    g.beginPath();
    g.roundRect(2, 628, 76, 176, 22);
    g.fill();
    g.stroke();
    // Work shoes
    g.fillStyle = "#14151C";
    g.beginPath();
    g.ellipse(-52, 808, 44, 18, 0.08, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.ellipse(54, 808, 48, 19, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  } else {
    // Left leg (back shade)
    g.fillStyle = p.pantsShade;
    g.beginPath();
    g.moveTo(-62, 640);
    g.lineTo(-10, 640);
    g.lineTo(-16, 940);
    g.lineTo(-68, 940);
    g.closePath();
    g.fill();
    g.stroke();
    // Right leg (key side)
    g.fillStyle = p.pants;
    g.beginPath();
    g.moveTo(4, 640);
    g.lineTo(62, 640);
    g.lineTo(68, 940);
    g.lineTo(12, 940);
    g.closePath();
    g.fill();
    g.stroke();
    // Rim highlight on right trouser seam
    g.strokeStyle = p.rim;
    g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(60, 665);
    g.lineTo(64, 922);
    g.stroke();

    // Shoes
    g.strokeStyle = p.ink;
    g.lineWidth = 4.6;
    g.fillStyle = "#14151C";
    g.beginPath();
    g.ellipse(-40, 954, 42, 18, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.ellipse(46, 954, 46, 18, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }

  // --- TORSO (Dark Slate Flannel + Black Rubber Darkroom Apron) ---
  const ty = 340 + breath;

  // Back shoulder & flannel torso
  g.fillStyle = p.flannel;
  g.beginPath();
  g.moveTo(-92, ty + 20);
  g.quadraticCurveTo(0, ty - 14, 92, ty + 20);
  g.lineTo(80, ty + 315);
  g.lineTo(-80, ty + 315);
  g.closePath();
  g.fill();
  g.stroke();

  // Subtle flannel grid lines (editorial texture)
  g.save();
  g.beginPath();
  g.moveTo(-90, ty + 22);
  g.quadraticCurveTo(0, ty - 10, 90, ty + 22);
  g.lineTo(78, ty + 312);
  g.lineTo(-78, ty + 312);
  g.closePath();
  g.clip();
  g.fillStyle = p.flannelShade;
  g.fillRect(-100, ty - 20, 88, 350);
  g.strokeStyle = p.flannelLine;
  g.lineWidth = 2.2;
  for (let gx = -72; gx <= 72; gx += 36) {
    g.beginPath();
    g.moveTo(gx, ty);
    g.lineTo(gx, ty + 320);
    g.stroke();
  }
  for (let gy = ty + 38; gy <= ty + 290; gy += 38) {
    g.beginPath();
    g.moveTo(-95, gy);
    g.lineTo(95, gy);
    g.stroke();
  }
  g.restore();

  // Collar V-neck
  g.fillStyle = p.flannelShade;
  g.beginPath();
  g.moveTo(-34, ty + 2);
  g.lineTo(0, ty + 52);
  g.lineTo(34, ty + 2);
  g.closePath();
  g.fill();
  g.stroke();

  // Darkroom rubber apron bib & skirt
  g.fillStyle = p.apron;
  g.beginPath();
  g.moveTo(-54, ty + 78);
  g.lineTo(54, ty + 78);
  g.lineTo(66, ty + 205);
  g.lineTo(76, ty + 390);
  g.lineTo(-76, ty + 390);
  g.lineTo(-66, ty + 205);
  g.closePath();
  g.fill();
  g.stroke();

  // Apron shadow side + crease wedge
  g.fillStyle = p.apronShade;
  g.beginPath();
  g.moveTo(-52, ty + 80);
  g.lineTo(-10, ty + 80);
  g.lineTo(-14, ty + 388);
  g.lineTo(-74, ty + 388);
  g.lineTo(-64, ty + 205);
  g.closePath();
  g.fill();

  // Apron shoulder straps & chest pocket
  g.strokeStyle = p.ink;
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(-48, ty + 80);
  g.lineTo(-42, ty + 6);
  g.moveTo(48, ty + 80);
  g.lineTo(42, ty + 6);
  g.stroke();
  g.strokeStyle = "#484D5C";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-48, ty + 80);
  g.lineTo(-42, ty + 6);
  g.moveTo(48, ty + 80);
  g.lineTo(42, ty + 6);
  g.stroke();

  // Apron chest pocket + metal brass clips
  g.lineWidth = 3.5;
  g.strokeStyle = p.ink;
  g.fillStyle = p.apronShade;
  g.beginPath();
  g.roundRect(-30, ty + 118, 60, 48, 6);
  g.fill();
  g.stroke();
  // Rim highlight on right edge of apron & shoulder
  g.strokeStyle = p.rim;
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(86, ty + 26);
  g.lineTo(74, ty + 380);
  g.stroke();

  // --- NECK & UNDER-CHIN SOLID OCCLUSION WEDGE (tucked cleanly under jaw, zero gap!) ---
  g.strokeStyle = p.ink;
  g.lineWidth = 4.5;
  g.fillStyle = p.skinShade;
  g.beginPath();
  g.roundRect(-24, ty - 70, 48, 86, 12);
  g.fill();
  g.stroke();

  g.fillStyle = p.chin;
  g.beginPath();
  g.moveTo(-24, ty - 62);
  g.lineTo(24, ty - 62);
  g.lineTo(0, ty - 8);
  g.closePath();
  g.fill();

  // --- HEAD (~168 px height => ~5.1 head heights on 860 px stature) ---
  const hy = ty - 118;
  g.save();
  g.translate(0, hy);

  // Ears
  g.fillStyle = p.skinShade;
  g.beginPath();
  g.ellipse(-62, 6, 12, 22, -0.1, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = p.skin;
  g.beginPath();
  g.ellipse(62, 6, 12, 22, 0.1, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Sculpted angular adult jaw & cranium
  g.fillStyle = p.skin;
  g.beginPath();
  g.moveTo(-58, -42);
  g.quadraticCurveTo(0, -88, 58, -42);
  g.lineTo(56, 26);
  g.lineTo(34, 68);
  g.quadraticCurveTo(0, 82, -34, 68);
  g.lineTo(-56, 26);
  g.closePath();
  g.fill();

  // Cheekbone shadow wedge on left half of face
  g.save();
  g.clip();
  g.fillStyle = p.skinShade;
  g.beginPath();
  g.moveTo(-64, -90);
  g.lineTo(-6, -90);
  g.lineTo(-14, 10);
  g.lineTo(-2, 46);
  g.lineTo(-18, 90);
  g.lineTo(-64, 90);
  g.closePath();
  g.fill();
  // Crisp directional rim light along right cheek
  g.strokeStyle = p.rim;
  g.lineWidth = 4.5;
  g.beginPath();
  g.moveTo(54, -36);
  g.lineTo(53, 24);
  g.lineTo(31, 65);
  g.stroke();
  g.restore();

  // Face outline
  g.strokeStyle = p.ink;
  g.lineWidth = 4.6;
  g.beginPath();
  g.moveTo(-58, -42);
  g.quadraticCurveTo(0, -88, 58, -42);
  g.lineTo(56, 26);
  g.lineTo(34, 68);
  g.quadraticCurveTo(0, 82, -34, 68);
  g.lineTo(-56, 26);
  g.closePath();
  g.stroke();

  // Hair (short editorial side-part, distinct silhouette)
  g.fillStyle = p.hair;
  g.beginPath();
  g.moveTo(-64, -18);
  g.quadraticCurveTo(-70, -86, -12, -96);
  g.quadraticCurveTo(46, -100, 65, -48);
  g.lineTo(62, -14);
  g.lineTo(52, -36);
  g.quadraticCurveTo(22, -52, -16, -42);
  g.lineTo(-34, -56);
  g.lineTo(-48, -34);
  g.closePath();
  g.fill();
  g.stroke();

  // Hair rim highlight
  g.strokeStyle = p.rim;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(16, -86);
  g.quadraticCurveTo(52, -78, 60, -44);
  g.stroke();

  // Facial features & expression
  const expr = opts.expression ?? "tenang";
  const browTilt =
    expr === "curiga" ? 5 : expr === "tegang" ? 8 : expr === "syok" ? -6 : expr === "silau" ? 10 : 1;

  // Eyebrows
  g.strokeStyle = p.ink;
  g.lineWidth = 4.5;
  g.beginPath();
  g.moveTo(-40, -14 - browTilt * 0.5);
  g.lineTo(-12, -12 + browTilt * 0.7);
  g.moveTo(12, -12 + browTilt * 0.7);
  g.lineTo(42, -14 - browTilt * 0.5);
  g.stroke();

  // Eyes
  if (blink) {
    g.lineWidth = 3.8;
    g.beginPath();
    g.moveTo(-36, 4);
    g.lineTo(-14, 4);
    g.moveTo(14, 4);
    g.lineTo(36, 4);
    g.stroke();
  } else {
    const eyeH = expr === "syok" ? 10.5 : expr === "tegang" ? 8.0 : 7.2;
    g.fillStyle = "#F4F1EC";
    g.beginPath();
    g.ellipse(-25, 4, 11.5, eyeH, 0, 0, Math.PI * 2);
    g.ellipse(25, 4, 11.5, eyeH, 0, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 3;
    g.stroke();

    const pupilR = expr === "syok" ? 3.8 : 4.8;
    g.fillStyle = p.ink;
    g.beginPath();
    g.arc(-23, 4.5, pupilR, 0, Math.PI * 2);
    g.arc(27, 4.5, pupilR, 0, Math.PI * 2);
    g.fill();
  }

  // Thin rectangular glasses (iconic Bima trait)
  g.strokeStyle = p.glassesRim;
  g.lineWidth = 3.2;
  g.fillStyle = p.glassesGlint;
  g.beginPath();
  g.roundRect(-45, -10, 38, 26, 5);
  g.roundRect(7, -10, 38, 26, 5);
  g.fill();
  g.stroke();
  // Bridge & temples
  g.beginPath();
  g.moveTo(-7, 2);
  g.lineTo(7, 2);
  g.moveTo(-58, 0);
  g.lineTo(-45, 0);
  g.moveTo(45, 0);
  g.lineTo(58, 0);
  g.stroke();
  // Diagonal glass reflection streak
  g.strokeStyle = "rgba(255,255,255,0.45)";
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(-38, 12);
  g.lineTo(-22, -6);
  g.moveTo(14, 12);
  g.lineTo(30, -6);
  g.stroke();

  // Nose bridge & tip
  g.strokeStyle = p.ink;
  g.lineWidth = 3.2;
  g.beginPath();
  g.moveTo(2, 6);
  g.lineTo(6, 26);
  g.lineTo(-3, 29);
  g.stroke();

  // Mouth
  g.lineWidth = 3.6;
  g.beginPath();
  if (expr === "syok") {
    g.fillStyle = "#2A1218";
    g.ellipse(0, 49, 13, 8, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  } else if (expr === "tegang" || expr === "silau") {
    g.moveTo(-16, 48);
    g.quadraticCurveTo(0, 44, 16, 48);
    g.stroke();
  } else if (expr === "curiga") {
    g.moveTo(-15, 47);
    g.lineTo(13, 45);
    g.stroke();
  } else {
    g.moveTo(-14, 47);
    g.quadraticCurveTo(0, 50, 14, 46);
    g.stroke();
  }

  g.restore(); // end head

  // --- BILATERAL ARMS & STORY PROPS ---
  g.strokeStyle = p.ink;
  g.lineWidth = 4.6;

  // Left arm (supporting side)
  const leftUp =
    opts.pose === "hold_negative" ||
    opts.pose === "flash_squint" ||
    opts.pose === "holding_envelope";
  g.fillStyle = p.flannelShade;
  g.beginPath();
  if (leftUp) {
    g.moveTo(-88, ty + 28);
    g.lineTo(-132, ty + 148);
    g.lineTo(-92, ty + 162);
    g.lineTo(-64, ty + 68);
  } else {
    g.moveTo(-88, ty + 28);
    g.lineTo(-116, ty + 185);
    g.lineTo(-76, ty + 190);
    g.lineTo(-64, ty + 76);
  }
  g.closePath();
  g.fill();
  g.stroke();

  // Left rolled sleeve forearm & hand
  g.fillStyle = p.skinShade;
  g.beginPath();
  if (opts.pose === "flash_squint") {
    // Arm shielding face from blinding camera flash
    g.roundRect(-124, ty - 75, 118, 34, 14);
  } else if (opts.pose === "hold_negative") {
    g.roundRect(-122, ty + 32, 86, 32, 12);
  } else if (opts.pose === "holding_envelope") {
    g.roundRect(-114, ty + 132, 92, 30, 12);
  } else {
    g.roundRect(-112, ty + 178, 36, 92, 14);
  }
  g.fill();
  g.stroke();

  // Right arm (hero action arm with rolled flannel sleeve)
  g.fillStyle = p.flannel;
  g.beginPath();
  g.moveTo(86, ty + 28);
  g.lineTo(132, ty + 150);
  g.lineTo(90, ty + 166);
  g.lineTo(62, ty + 72);
  g.closePath();
  g.fill();
  g.stroke();

  // Right forearm & pose-specific prop
  g.fillStyle = p.skin;
  if (opts.pose === "holding_envelope") {
    g.beginPath();
    g.roundRect(18, ty + 130, 108, 32, 12);
    g.fill();
    g.stroke();
    // Brown unmarked envelope held cleanly between both hands
    g.fillStyle = "#B88A5A";
    g.beginPath();
    g.roundRect(-58, ty + 96, 118, 82, 5);
    g.fill();
    g.stroke();
    g.strokeStyle = "#7D5836";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-56, ty + 98);
    g.lineTo(1, ty + 142);
    g.lineTo(58, ty + 98);
    g.stroke();
  } else if (opts.pose === "developing_tray" || opts.pose === "frozen_tongs") {
    g.beginPath();
    g.roundRect(44 + tremor, ty + 148, 96, 32, 12);
    g.fill();
    g.stroke();
    // Bamboo darkroom print tongs holding wet B&W print
    g.strokeStyle = "#C9A568";
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(56 + tremor, ty + 168);
    g.lineTo(8 + tremor, ty + 236);
    g.moveTo(64 + tremor, ty + 172);
    g.lineTo(24 + tremor, ty + 238);
    g.stroke();
    // Glossy developing print dangling from tongs
    g.strokeStyle = p.ink;
    g.lineWidth = 3.5;
    g.fillStyle = "#E8DCE0";
    g.beginPath();
    g.roundRect(-18 + tremor, ty + 228, 72, 56, 3);
    g.fill();
    g.stroke();
    g.fillStyle = "#4A222A";
    g.fillRect(-10 + tremor, ty + 236, 56, 40);
  } else if (opts.pose === "lightbox_loupe") {
    g.beginPath();
    g.roundRect(22, ty + 110, 104, 30, 12);
    g.fill();
    g.stroke();
    // Brass magnifying loupe held up
    g.fillStyle = "#323742";
    g.beginPath();
    g.roundRect(-2, ty + 90, 38, 48, 8);
    g.fill();
    g.stroke();
    g.fillStyle = "#D6EEFF";
    g.beginPath();
    g.arc(17, ty + 114, 13, 0, Math.PI * 2);
    g.fill();
  } else if (opts.pose === "holding_key") {
    g.beginPath();
    g.roundRect(38 + tremor, ty + 105, 92, 32, 12);
    g.fill();
    g.stroke();
    // Vintage spare key + faded yellow tag "1984"
    g.strokeStyle = "#D8B362";
    g.lineWidth = 5;
    g.beginPath();
    g.arc(36 + tremor, ty + 148, 12, 0, Math.PI * 2);
    g.moveTo(36 + tremor, ty + 160);
    g.lineTo(36 + tremor, ty + 206);
    g.moveTo(36 + tremor, ty + 190);
    g.lineTo(48 + tremor, ty + 190);
    g.moveTo(36 + tremor, ty + 202);
    g.lineTo(46 + tremor, ty + 202);
    g.stroke();
    g.fillStyle = "#E6C775";
    g.strokeStyle = p.ink;
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(54 + tremor, ty + 150, 44, 24, 4);
    g.fill();
    g.stroke();
  } else if (opts.pose === "hold_negative") {
    g.beginPath();
    g.roundRect(34 + tremor, ty + 32, 92, 32, 12);
    g.fill();
    g.stroke();
    // Negative sleeve held up to white light
    g.fillStyle = "#2A3240";
    g.strokeStyle = "#E8F4FF";
    g.lineWidth = 3.5;
    g.beginPath();
    g.roundRect(-48 + tremor, ty + 12, 96, 62, 4);
    g.fill();
    g.stroke();
    g.fillStyle = "#DCEBFF";
    g.fillRect(-34 + tremor, ty + 24, 68, 38);
  } else if (opts.pose === "lock_door" || opts.pose === "open_box" || opts.pose === "kneel_safe") {
    g.beginPath();
    g.roundRect(62 + tremor, ty + 132, 96, 32, 12);
    g.fill();
    g.stroke();
  } else {
    g.beginPath();
    g.roundRect(86, ty + 156, 36, 108, 14);
    g.fill();
    g.stroke();
  }

  g.restore();
}

/** Darkened foreground OTS shoulder silhouette for strong 3D parallax framing. */
export function drawBimaOtsSilhouette(g: CanvasRenderingContext2D, w: number, h: number) {
  g.clearRect(0, 0, w, h);
  g.save();
  g.fillStyle = "#0C0E16";
  g.strokeStyle = "#1E2538";
  g.lineWidth = 4;
  // Left OTS head & shoulder curve
  g.beginPath();
  g.moveTo(0, h);
  g.lineTo(0, h * 0.25);
  g.quadraticCurveTo(w * 0.14, h * 0.14, w * 0.34, h * 0.22);
  g.quadraticCurveTo(w * 0.48, h * 0.30, w * 0.44, h * 0.48);
  g.quadraticCurveTo(w * 0.72, h * 0.56, w * 0.84, h);
  g.closePath();
  g.fill();
  g.stroke();
  // Subtle crimson/amber rim edge on OTS shoulder
  g.strokeStyle = "rgba(235, 112, 118, 0.42)";
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(w * 0.34, h * 0.22);
  g.quadraticCurveTo(w * 0.48, h * 0.30, w * 0.44, h * 0.48);
  g.quadraticCurveTo(w * 0.72, h * 0.56, w * 0.83, h * 0.96);
  g.stroke();
  g.restore();
}

/** Mysterious raincoat photographer silhouette across the wet alley with 35mm SLR & flash. */
export function drawRaincoatPhotographer(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  sec: number,
  flashIntensity = 0,
) {
  g.clearRect(0, 0, w, h);
  g.save();
  const cx = w * 0.5;
  const breath = Math.sin(sec * 1.9) * 2.5;

  // Wet alley reflection shadow
  g.fillStyle = "rgba(4, 6, 12, 0.55)";
  g.beginPath();
  g.ellipse(cx, 970, 108, 20, 0, 0, Math.PI * 2);
  g.fill();

  // Long dark charcoal raincoat silhouette
  g.fillStyle = "#141822";
  g.strokeStyle = "#090B10";
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(cx - 88, 338 + breath);
  g.quadraticCurveTo(cx, 310 + breath, cx + 88, 338 + breath);
  g.lineTo(cx + 124, 882);
  g.lineTo(cx - 124, 882);
  g.closePath();
  g.fill();
  g.stroke();

  // Boots beneath coat
  g.fillStyle = "#0D0F16";
  g.fillRect(cx - 64, 880, 42, 82);
  g.fillRect(cx + 22, 880, 42, 82);

  // Turned-up raincoat collar & shadowed head
  g.fillStyle = "#1B2130";
  g.beginPath();
  g.moveTo(cx - 56, 335 + breath);
  g.lineTo(cx - 46, 265 + breath);
  g.lineTo(cx + 46, 265 + breath);
  g.lineTo(cx + 56, 335 + breath);
  g.closePath();
  g.fill();
  g.stroke();

  // Hooded / dark cap head silhouette
  g.fillStyle = "#121620";
  g.beginPath();
  g.arc(cx, 224 + breath, 56, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Streetlamp rim light on shoulder & hood
  g.strokeStyle = flashIntensity > 0.15 ? "#F2F8FF" : "#E8A64E";
  g.lineWidth = 4;
  g.beginPath();
  g.arc(cx, 224 + breath, 54, -0.9, 0.5);
  g.stroke();
  g.beginPath();
  g.moveTo(cx + 84, 342 + breath);
  g.lineTo(cx + 118, 868);
  g.stroke();

  // Vintage 35mm SLR camera held up to face
  g.fillStyle = "#242A36";
  g.strokeStyle = "#090B10";
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(cx - 52, 214 + breath, 104, 62, 8);
  g.fill();
  g.stroke();

  // Camera lens barrel
  g.fillStyle = "#11141C";
  g.beginPath();
  g.arc(cx, 246 + breath, 24, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = "#486C8C";
  g.beginPath();
  g.arc(cx, 246 + breath, 14, 0, Math.PI * 2);
  g.fill();

  // Top flash unit
  g.fillStyle = flashIntensity > 0.1 ? "#FFFDF5" : "#8FA3B8";
  g.beginPath();
  g.roundRect(cx - 26, 186 + breath, 52, 24, 4);
  g.fill();
  g.stroke();

  // Dramatic controlled radial camera flash flare (never clips whole screen white)
  if (flashIntensity > 0.04) {
    const r = 110 + 185 * flashIntensity;
    const grd = g.createRadialGradient(cx, 198 + breath, 6, cx, 198 + breath, r);
    grd.addColorStop(0, `rgba(255, 255, 255, ${Math.min(0.95, flashIntensity)})`);
    grd.addColorStop(0.35, `rgba(225, 240, 255, ${0.65 * flashIntensity})`);
    grd.addColorStop(1, "rgba(180, 215, 255, 0)");
    g.fillStyle = grd;
    g.beginPath();
    g.arc(cx, 198 + breath, r, 0, Math.PI * 2);
    g.fill();
  }

  g.restore();
}
