/**
 * Organic Editorial Adult 2D Characters (600x1000 procedural canvases, NOINK layer)
 * Series: "Legenda Orang Bunian: Kampung di Balik Kabut" (Part 1 & Part 2)
 *
 * Style: Moody Editorial 2D-on-3D (~5.1 head heights, foot y = 975, crisp dark ink #10121C,
 * two-tone sculpted cel shading, solid dark under-chin occlusion wedge, complete bilateral
 * arms & hands, natural deterministic blinking/breathing/gait, zero Math.random()).
 */

export type FolkloreCharTheme =
  | "twilight_mist"
  | "lantern_warm"
  | "crimson_reveal"
  | "fog_slate"
  | "morning_cool";

interface Palette {
  skin: string;
  skinShade: string;
  jacket: string;
  jacketShade: string;
  shirt: string;
  pants: string;
  pantsShade: string;
  hostRobe: string;
  hostRobeShade: string;
  songket: string;
  songketGold: string;
  hair: string;
  rim: string;
  ink: string;
  chin: string;
  brass: string;
}

const PALETTES: Record<FolkloreCharTheme, Palette> = {
  twilight_mist: {
    skin: "#C9A188",
    skinShade: "#8F6A58",
    jacket: "#2C3B3D",
    jacketShade: "#192325",
    shirt: "#DDD4C4",
    pants: "#2E2B2A",
    pantsShade: "#1B1919",
    hostRobe: "#3E232C",
    hostRobeShade: "#221218",
    songket: "#2D2130",
    songketGold: "#C89F4C",
    hair: "#1B1A22",
    rim: "#B595E0",
    ink: "#0E1019",
    chin: "#07080F",
    brass: "#DFB154",
  },
  lantern_warm: {
    skin: "#D9B08C",
    skinShade: "#9C7152",
    jacket: "#34423E",
    jacketShade: "#1E2725",
    shirt: "#EBE0CC",
    pants: "#332D28",
    pantsShade: "#1E1A17",
    hostRobe: "#4B2630",
    hostRobeShade: "#29141A",
    songket: "#362328",
    songketGold: "#E8BA5A",
    hair: "#1A1619",
    rim: "#F8C86B",
    ink: "#100D0F",
    chin: "#080608",
    brass: "#F2C462",
  },
  crimson_reveal: {
    skin: "#DBA88A",
    skinShade: "#945B4D",
    jacket: "#2D3639",
    jacketShade: "#191E21",
    shirt: "#E5D8CA",
    pants: "#2C2629",
    pantsShade: "#181417",
    hostRobe: "#4D202A",
    hostRobeShade: "#270E15",
    songket: "#341B25",
    songketGold: "#E0A552",
    hair: "#171219",
    rim: "#FF7B82",
    ink: "#0F0A10",
    chin: "#070408",
    brass: "#F0B85A",
  },
  fog_slate: {
    skin: "#BEA08E",
    skinShade: "#7E675D",
    jacket: "#29373B",
    jacketShade: "#172023",
    shirt: "#CFD3D8",
    pants: "#292B32",
    pantsShade: "#17191E",
    hostRobe: "#33212B",
    hostRobeShade: "#1B1117",
    songket: "#26202C",
    songketGold: "#B08D4E",
    hair: "#1A1B23",
    rim: "#89C2E6",
    ink: "#0D111A",
    chin: "#060910",
    brass: "#C8A04E",
  },
  morning_cool: {
    skin: "#D4B39D",
    skinShade: "#967765",
    jacket: "#394D50",
    jacketShade: "#233134",
    shirt: "#EAE7E0",
    pants: "#38383C",
    pantsShade: "#232327",
    hostRobe: "#3B2830",
    hostRobeShade: "#21161B",
    songket: "#2E2630",
    songketGold: "#C9A55A",
    hair: "#202229",
    rim: "#A8D5F2",
    ink: "#101620",
    chin: "#080C12",
    brass: "#D8B462",
  },
};

function isBlinking(sec: number, offset = 0): boolean {
  const cyc = (sec + offset) % 4.3;
  return cyc > 4.14 && cyc < 4.28;
}

function drawBrassLanternProp(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  sec: number,
  litIntensity = 1.0,
) {
  g.save();
  g.translate(x, y);
  const sway = Math.sin(sec * 2.4) * 0.06;
  g.rotate(sway);

  // Outer warm halo when lit
  if (litIntensity > 0.05) {
    const halo = g.createRadialGradient(0, 40, 4, 0, 40, 74 * litIntensity);
    halo.addColorStop(0, `rgba(255, 214, 118, ${0.72 * litIntensity})`);
    halo.addColorStop(0.55, `rgba(240, 152, 58, ${0.28 * litIntensity})`);
    halo.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = halo;
    g.beginPath();
    g.arc(0, 40, 74 * litIntensity, 0, Math.PI * 2);
    g.fill();
  }

  // Handle ring
  g.strokeStyle = "#C89B44";
  g.lineWidth = 4;
  g.beginPath();
  g.arc(0, 0, 14, Math.PI, 0);
  g.stroke();

  // Top dome
  g.fillStyle = "#4A341C";
  g.strokeStyle = "#0F0C0B";
  g.lineWidth = 3.5;
  g.beginPath();
  g.moveTo(-24, 16);
  g.quadraticCurveTo(0, -6, 24, 16);
  g.closePath();
  g.fill();
  g.stroke();

  // Glass chamber
  g.fillStyle = litIntensity > 0.35 ? "#F8C868" : "#5A4738";
  g.beginPath();
  g.roundRect(-19, 16, 38, 46, 8);
  g.fill();
  g.stroke();

  if (litIntensity > 0.15) {
    g.fillStyle = "#FFF7DC";
    g.beginPath();
    g.ellipse(0, 42, 6 * litIntensity, (12 + Math.sin(sec * 9) * 1.5) * litIntensity, 0, 0, Math.PI * 2);
    g.fill();
  }

  // Base
  g.fillStyle = "#3F2B16";
  g.beginPath();
  g.roundRect(-24, 62, 48, 12, 4);
  g.fill();
  g.stroke();
  g.restore();
}

export interface DamarDrawOpts {
  theme: FolkloreCharTheme;
  sec: number;
  pose: "walk" | "halt_alert" | "seated_porch" | "retreat" | "run" | "morning_stunned";
  facingRight?: boolean;
  expression?: "waspada" | "heran" | "beku" | "terhenyak";
  walkPhase?: number;
}

/** Organic adult editorial portrait of Damar (foot baseline y = 975, ~5.1 head heights). */
export function drawDamar(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: DamarDrawOpts,
) {
  const p = PALETTES[opts.theme];
  g.clearRect(0, 0, w, h);
  g.save();
  if (opts.facingRight === false) {
    g.translate(w, 0);
    g.scale(-1, 1);
  }

  const cx = w * 0.5;
  const breath = Math.sin(opts.sec * 2.1) * 3.5;
  const blink = isBlinking(opts.sec, 0.7);
  const seated = opts.pose === "seated_porch";
  const running = opts.pose === "run";
  const walking = opts.pose === "walk" || opts.pose === "retreat";
  const stride = walking || running ? Math.sin(opts.walkPhase ?? opts.sec * (running ? 8.2 : 4.2)) : 0;
  const lean = running ? 0.12 : opts.pose === "retreat" ? -0.07 : 0;

  // Ground contact shadow
  g.fillStyle = "rgba(6, 8, 14, 0.42)";
  g.beginPath();
  g.ellipse(cx, 972, seated ? 128 : 96, 18, 0, 0, Math.PI * 2);
  g.fill();

  const bodyShiftY = seated ? 185 : running ? Math.abs(stride) * -12 : Math.abs(stride) * -5;
  g.translate(cx, bodyShiftY);
  g.rotate(lean);

  // Legs (bilateral organic trousers & dark leather boots)
  g.lineWidth = 5;
  g.strokeStyle = p.ink;
  if (seated) {
    // Cross-legged seated silhouette on pandan mat
    g.fillStyle = p.pantsShade;
    g.beginPath();
    g.ellipse(-52, 745, 78, 34, 0.18, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = p.pants;
    g.beginPath();
    g.ellipse(48, 750, 82, 34, -0.15, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  } else {
    const legSwing = stride * (running ? 48 : 26);
    // Back leg
    g.fillStyle = p.pantsShade;
    g.beginPath();
    g.moveTo(-42, 600);
    g.quadraticCurveTo(-56 - legSwing * 0.5, 770, -48 - legSwing, 938);
    g.lineTo(-4 - legSwing, 938);
    g.quadraticCurveTo(-6 - legSwing * 0.4, 770, 4, 600);
    g.closePath();
    g.fill();
    g.stroke();
    // Back boot
    g.fillStyle = "#181515";
    g.beginPath();
    g.roundRect(-56 - legSwing, 926, 68, 44, 14);
    g.fill();
    g.stroke();

    // Front leg
    g.fillStyle = p.pants;
    g.beginPath();
    g.moveTo(-4, 600);
    g.quadraticCurveTo(10 + legSwing * 0.45, 770, 8 + legSwing, 940);
    g.lineTo(54 + legSwing, 940);
    g.quadraticCurveTo(56 + legSwing * 0.5, 770, 44, 600);
    g.closePath();
    g.fill();
    g.stroke();
    // Front boot
    g.fillStyle = "#241E1C";
    g.beginPath();
    g.roundRect(2 + legSwing, 928, 72, 44, 14);
    g.fill();
    g.stroke();
  }

  // Leather backpack visible behind shoulders
  g.fillStyle = "#4A3122";
  g.beginPath();
  g.roundRect(-108, 326 + breath, 70, 210, 24);
  g.fill();
  g.stroke();

  // Back arm (complete bilateral anatomy)
  const armSwing = stride * (running ? 46 : 22);
  g.fillStyle = p.jacketShade;
  g.beginPath();
  g.moveTo(64, 336 + breath);
  g.quadraticCurveTo(116 + armSwing * 0.4, 440 + breath, 96 + armSwing, 558 + breath);
  g.lineTo(62 + armSwing, 566 + breath);
  g.quadraticCurveTo(72 + armSwing * 0.3, 450 + breath, 36, 360 + breath);
  g.closePath();
  g.fill();
  g.stroke();
  // Back hand
  g.fillStyle = p.skinShade;
  g.beginPath();
  g.ellipse(80 + armSwing, 578 + breath, 18, 22, 0.15, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Torso: dark canvas slate-green field jacket + cream shirt V
  g.fillStyle = p.jacket;
  g.beginPath();
  g.moveTo(-78, 324 + breath);
  g.quadraticCurveTo(0, 294 + breath, 78, 324 + breath);
  g.bezierCurveTo(88, 430 + breath, 76, 540 + breath, 68, 624 + breath);
  g.lineTo(-68, 624 + breath);
  g.bezierCurveTo(-76, 540 + breath, -88, 430 + breath, -78, 324 + breath);
  g.closePath();
  g.fill();
  g.stroke();

  // Cel shadow side on jacket
  g.fillStyle = p.jacketShade;
  g.beginPath();
  g.moveTo(-78, 324 + breath);
  g.lineTo(-18, 312 + breath);
  g.lineTo(-22, 624 + breath);
  g.lineTo(-68, 624 + breath);
  g.closePath();
  g.fill();

  // Cream undershirt V & folded canvas collar
  g.fillStyle = p.shirt;
  g.beginPath();
  g.moveTo(-26, 306 + breath);
  g.lineTo(28, 306 + breath);
  g.lineTo(14, 428 + breath);
  g.lineTo(-10, 428 + breath);
  g.closePath();
  g.fill();
  g.stroke();

  // Leather backpack shoulder straps (iconic continuity detail)
  g.fillStyle = "#5B3D2A";
  g.fillRect(-58, 312 + breath, 20, 210);
  g.strokeRect(-58, 312 + breath, 20, 210);
  g.fillRect(38, 312 + breath, 20, 210);
  g.strokeRect(38, 312 + breath, 20, 210);

  // Front arm (with brass 17:58 wristwatch on cuff!)
  const frontHandX = opts.pose === "halt_alert" ? 42 : opts.pose === "seated_porch" ? 68 : -64 - armSwing;
  const frontHandY = opts.pose === "halt_alert" ? 470 : opts.pose === "seated_porch" ? 556 : 566;
  g.fillStyle = p.jacket;
  g.beginPath();
  g.moveTo(-76, 336 + breath);
  g.quadraticCurveTo(-114, 448 + breath, frontHandX - 16, frontHandY + breath);
  g.lineTo(frontHandX + 20, frontHandY - 10 + breath);
  g.quadraticCurveTo(-68, 442 + breath, -44, 362 + breath);
  g.closePath();
  g.fill();
  g.stroke();

  // Brass wristwatch on wrist
  g.fillStyle = p.brass;
  g.beginPath();
  g.ellipse(frontHandX + 2, frontHandY - 6 + breath, 16, 10, 0.25, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Front hand
  g.fillStyle = p.skin;
  g.beginPath();
  g.ellipse(frontHandX + 6, frontHandY + 14 + breath, 18, 22, -0.2, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Neck + solid dark under-chin occlusion wedge
  g.fillStyle = p.skinShade;
  g.fillRect(-22, 250 + breath, 44, 62);
  g.strokeRect(-22, 250 + breath, 44, 62);
  g.fillStyle = p.chin;
  g.beginPath();
  g.moveTo(-26, 260 + breath);
  g.quadraticCurveTo(0, 294 + breath, 26, 260 + breath);
  g.lineTo(18, 298 + breath);
  g.lineTo(-18, 298 + breath);
  g.closePath();
  g.fill();

  // Editorial adult head (~5.1 head heights)
  const hy = 186 + breath;
  g.fillStyle = p.skin;
  g.beginPath();
  g.moveTo(-56, hy - 34);
  g.bezierCurveTo(-58, hy + 34, -36, hy + 78, 4, hy + 84);
  g.bezierCurveTo(44, hy + 78, 60, hy + 34, 58, hy - 34);
  g.bezierCurveTo(54, hy - 96, -52, hy - 96, -56, hy - 34);
  g.closePath();
  g.fill();
  g.stroke();

  // Subtle cheekbone shadow wedge
  g.fillStyle = p.skinShade;
  g.beginPath();
  g.moveTo(-55, hy - 22);
  g.quadraticCurveTo(-48, hy + 58, -4, hy + 82);
  g.quadraticCurveTo(-24, hy + 42, -26, hy - 22);
  g.closePath();
  g.fill();

  // Hair (short wavy Indonesian adult haircut)
  g.fillStyle = p.hair;
  g.beginPath();
  g.moveTo(-60, hy - 14);
  g.bezierCurveTo(-70, hy - 92, -24, hy - 118, 12, hy - 114);
  g.bezierCurveTo(56, hy - 112, 72, hy - 74, 60, hy - 24);
  g.quadraticCurveTo(40, hy - 56, 8, hy - 54);
  g.quadraticCurveTo(-28, hy - 62, -46, hy - 20);
  g.closePath();
  g.fill();
  g.stroke();

  // Directional rim highlight on right face & shoulder edge
  g.save();
  g.strokeStyle = p.rim;
  g.lineWidth = 4;
  g.globalAlpha = 0.72;
  g.beginPath();
  g.moveTo(54, hy - 30);
  g.quadraticCurveTo(60, hy + 26, 32, hy + 68);
  g.stroke();
  g.restore();

  // Eyebrows & expressive eyes
  const shocked = opts.expression === "beku" || opts.expression === "terhenyak";
  g.strokeStyle = p.ink;
  g.lineWidth = 4.5;
  g.lineCap = "round";
  const browTilt = shocked ? -8 : opts.expression === "waspada" ? 5 : 0;
  g.beginPath();
  g.moveTo(-26, hy - 24 + browTilt);
  g.lineTo(-4, hy - 22 - browTilt * 0.5);
  g.moveTo(16, hy - 22 - browTilt * 0.5);
  g.lineTo(40, hy - 24 + browTilt);
  g.stroke();

  if (blink) {
    g.lineWidth = 3.5;
    g.beginPath();
    g.moveTo(-24, hy - 6);
    g.lineTo(-4, hy - 6);
    g.moveTo(18, hy - 6);
    g.lineTo(38, hy - 6);
    g.stroke();
  } else {
    [-14, 28].forEach((ex) => {
      g.fillStyle = "#F0ECE6";
      g.beginPath();
      g.ellipse(ex, hy - 6, 10, shocked ? 7.5 : 5.5, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = "#16141B";
      g.beginPath();
      g.arc(ex + 2, hy - 6, shocked ? 3.5 : 4.2, 0, Math.PI * 2);
      g.fill();
    });
  }

  // Nose & mouth (human philtrum subtle tick!)
  g.lineWidth = 3.2;
  g.beginPath();
  g.moveTo(10, hy - 8);
  g.lineTo(15, hy + 18);
  g.lineTo(5, hy + 22);
  g.stroke();

  g.lineWidth = 3.5;
  g.beginPath();
  if (shocked) {
    g.ellipse(8, hy + 44, 10, 7, 0, 0, Math.PI * 2);
  } else {
    g.moveTo(-8, hy + 42);
    g.quadraticCurveTo(8, hy + 40, 24, hy + 43);
  }
  g.stroke();

  g.restore();
}

export interface BunianHostDrawOpts {
  theme: FolkloreCharTheme;
  sec: number;
  pose: "welcome_lantern" | "seated_offer" | "lift_lantern" | "shadow_still";
  lanternLift01?: number;
  lanternLit?: number;
  revealFace?: boolean;
}

/** Organic adult editorial Tuan Rumah Bunian (baju kurung marun-indigo, songket sarong, brass lantern, NO philtrum). */
export function drawBunianHost(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: BunianHostDrawOpts,
) {
  const p = PALETTES[opts.theme];
  g.clearRect(0, 0, w, h);
  g.save();
  const cx = w * 0.5;
  const breath = Math.sin(opts.sec * 1.65) * 2.5;
  const seated = opts.pose === "seated_offer";
  const lift = opts.lanternLift01 ?? (opts.pose === "lift_lantern" ? 0.85 : 0.0);
  const lit = opts.lanternLit ?? 1.0;

  // Ground shadow
  g.fillStyle = "rgba(6, 5, 10, 0.44)";
  g.beginPath();
  g.ellipse(cx, 972, seated ? 128 : 98, 18, 0, 0, Math.PI * 2);
  g.fill();

  const shiftY = seated ? 182 : 0;
  g.translate(cx, shiftY);
  g.lineWidth = 5;
  g.strokeStyle = p.ink;

  // Songket traditional sarong / lower attire
  if (seated) {
    g.fillStyle = p.songket;
    g.beginPath();
    g.ellipse(0, 745, 128, 42, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.strokeStyle = p.songketGold;
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(0, 745, 104, 28, 0, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = p.ink;
    g.lineWidth = 5;
  } else {
    // Graceful upright sarong + dark trousers hem
    g.fillStyle = p.songket;
    g.beginPath();
    g.moveTo(-64, 580);
    g.lineTo(64, 580);
    g.lineTo(74, 888);
    g.lineTo(-74, 888);
    g.closePath();
    g.fill();
    g.stroke();
    // Gold woven songket border bands
    g.fillStyle = p.songketGold;
    g.fillRect(-70, 842, 140, 12);
    g.fillRect(-68, 864, 136, 6);
    // Feet / sandals
    g.fillStyle = "#1B1618";
    g.beginPath();
    g.roundRect(-56, 932, 48, 38, 12);
    g.roundRect(10, 932, 48, 38, 12);
    g.fill();
    g.stroke();
  }

  // Left arm (offering gesture or resting calmly)
  g.fillStyle = p.hostRobeShade;
  g.beginPath();
  g.moveTo(-78, 326 + breath);
  g.quadraticCurveTo(-124, 438 + breath, -94, 548 + breath);
  g.lineTo(-58, 554 + breath);
  g.quadraticCurveTo(-76, 444 + breath, -46, 356 + breath);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = p.skinShade;
  g.beginPath();
  g.ellipse(-74, 566 + breath, 18, 22, 0.2, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Torso: refined maroon-indigo Baju Kurung / Teluk Belanga
  g.fillStyle = p.hostRobe;
  g.beginPath();
  g.moveTo(-82, 318 + breath);
  g.quadraticCurveTo(0, 290 + breath, 82, 318 + breath);
  g.bezierCurveTo(92, 435 + breath, 80, 545 + breath, 72, 622 + breath);
  g.lineTo(-72, 622 + breath);
  g.bezierCurveTo(-80, 545 + breath, -92, 435 + breath, -82, 318 + breath);
  g.closePath();
  g.fill();
  g.stroke();

  // Cel shadow side
  g.fillStyle = p.hostRobeShade;
  g.beginPath();
  g.moveTo(-82, 318 + breath);
  g.lineTo(-22, 304 + breath);
  g.lineTo(-26, 622 + breath);
  g.lineTo(-72, 622 + breath);
  g.closePath();
  g.fill();

  // Traditional stand collar & 3 gleaming brass buttons
  g.fillStyle = p.hostRobeShade;
  g.beginPath();
  g.roundRect(-30, 294 + breath, 60, 34, 8);
  g.fill();
  g.stroke();
  g.fillStyle = p.brass;
  [342, 376, 410].forEach((by) => {
    g.beginPath();
    g.arc(0, by + breath, 5.5, 0, Math.PI * 2);
    g.fill();
  });

  // Right arm holding brass oil lantern (smoothly raises with lanternLift01!)
  const handX = opts.pose === "lift_lantern" ? 86 : 112;
  const handY = opts.pose === "shadow_still" ? 548 : 498 - lift * 218;
  g.fillStyle = p.hostRobe;
  g.beginPath();
  g.moveTo(78, 326 + breath);
  g.quadraticCurveTo(136, 416 + breath, handX + 14, handY + breath);
  g.lineTo(handX - 20, handY + 14 + breath);
  g.quadraticCurveTo(84, 412 + breath, 48, 356 + breath);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = p.skin;
  g.beginPath();
  g.ellipse(handX - 2, handY + 6 + breath, 18, 20, -0.2, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Neck + solid dark under-chin wedge
  g.fillStyle = p.skinShade;
  g.fillRect(-22, 246 + breath, 44, 58);
  g.strokeRect(-22, 246 + breath, 44, 58);
  g.fillStyle = p.chin;
  g.beginPath();
  g.moveTo(-28, 256 + breath);
  g.quadraticCurveTo(0, 292 + breath, 28, 256 + breath);
  g.lineTo(18, 294 + breath);
  g.lineTo(-18, 294 + breath);
  g.closePath();
  g.fill();

  // Head
  const hy = 182 + breath;
  g.fillStyle = opts.pose === "shadow_still" ? "#3A2C34" : p.skin;
  g.beginPath();
  g.moveTo(-56, hy - 34);
  g.bezierCurveTo(-58, hy + 34, -36, hy + 78, 0, hy + 84);
  g.bezierCurveTo(36, hy + 78, 58, hy + 34, 56, hy - 34);
  g.bezierCurveTo(54, hy - 96, -54, hy - 96, -56, hy - 34);
  g.closePath();
  g.fill();
  g.stroke();

  // Neat combed-back hair with faint silver temple accent
  g.fillStyle = p.hair;
  g.beginPath();
  g.moveTo(-58, hy - 20);
  g.bezierCurveTo(-64, hy - 96, -24, hy - 114, 0, hy - 112);
  g.bezierCurveTo(28, hy - 114, 64, hy - 96, 58, hy - 20);
  g.quadraticCurveTo(32, hy - 62, 0, hy - 62);
  g.quadraticCurveTo(-32, hy - 62, -58, hy - 20);
  g.closePath();
  g.fill();
  g.stroke();

  // Facial features (shaded in Part 1 greeting, crisp lantern-lit smooth upper lip in reveal!)
  if (opts.pose !== "shadow_still") {
    g.strokeStyle = p.ink;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-36, hy - 22);
    g.quadraticCurveTo(-20, hy - 28, -8, hy - 22);
    g.moveTo(8, hy - 22);
    g.quadraticCurveTo(20, hy - 28, 36, hy - 22);
    g.stroke();

    [-22, 22].forEach((ex) => {
      g.fillStyle = "#ECE4D8";
      g.beginPath();
      g.ellipse(ex, hy - 6, 10, 5, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = "#16121A";
      g.beginPath();
      g.arc(ex, hy - 6, 4, 0, Math.PI * 2);
      g.fill();
    });

    // Sculpted nose
    g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(0, hy - 8);
    g.lineTo(4, hy + 18);
    g.quadraticCurveTo(0, hy + 24, -8, hy + 19);
    g.stroke();

    // Smooth upper lip (ZERO philtrum) + calm symmetrical smile
    g.lineWidth = 3.6;
    g.beginPath();
    g.moveTo(-22, hy + 44);
    g.quadraticCurveTo(0, hy + 52, 22, hy + 44);
    g.stroke();

    // In Part 1 welcome, veil upper face subtly in warm top-shadow until lantern rises
    if (!opts.revealFace && lift < 0.4) {
      g.fillStyle = "rgba(18, 12, 20, 0.34)";
      g.beginPath();
      g.ellipse(0, hy + 24, 48, 42, 0, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Brass oil lantern prop held in right hand
  if (opts.pose !== "shadow_still") {
    drawBrassLanternProp(g, handX - 2, handY + 18 + breath, opts.sec, lit);
  }

  g.restore();
}

/** Villager searcher holding bamboo torch and striking gleaming brass talam / periuk (Part 2 S12). */
export function drawVillagerSearcher(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  sec: number,
  variant: 0 | 1 | 2,
) {
  g.clearRect(0, 0, w, h);
  const cx = w * 0.5;
  const strike = Math.sin(sec * 7.5 + variant * 1.4);
  const p = PALETTES.lantern_warm;

  g.save();
  g.fillStyle = "rgba(8, 6, 12, 0.45)";
  g.beginPath();
  g.ellipse(cx, 972, 92, 18, 0, 0, Math.PI * 2);
  g.fill();

  g.strokeStyle = p.ink;
  g.lineWidth = 5;

  // Legs
  g.fillStyle = "#242228";
  g.beginPath();
  g.roundRect(cx - 48, 600, 38, 342, 14);
  g.roundRect(cx + 10, 600, 38, 342, 14);
  g.fill();
  g.stroke();

  // Sarong sash & dark traditional shirt
  g.fillStyle = variant === 1 ? "#3C3128" : "#2D313B";
  g.beginPath();
  g.roundRect(cx - 76, 326, 152, 294, 28);
  g.fill();
  g.stroke();

  // Diagonal woven sarong sash
  g.fillStyle = variant === 0 ? "#6C342C" : variant === 1 ? "#3F543D" : "#5A3F2B";
  g.beginPath();
  g.moveTo(cx - 64, 336);
  g.lineTo(cx - 26, 332);
  g.lineTo(cx + 68, 594);
  g.lineTo(cx + 28, 600);
  g.closePath();
  g.fill();
  g.stroke();

  // Left arm holding bamboo torch aloft
  g.fillStyle = "#2A2B33";
  g.beginPath();
  g.moveTo(cx - 72, 344);
  g.lineTo(cx - 148, 250);
  g.lineTo(cx - 122, 232);
  g.lineTo(cx - 48, 334);
  g.closePath();
  g.fill();
  g.stroke();

  // Bamboo torch + bright flame
  g.fillStyle = "#6B4E2B";
  g.fillRect(cx - 166, 145, 22, 195);
  g.strokeRect(cx - 166, 145, 22, 195);
  const flameGlow = g.createRadialGradient(cx - 155, 118, 6, cx - 155, 118, 86);
  flameGlow.addColorStop(0, "rgba(255, 232, 145, 0.92)");
  flameGlow.addColorStop(0.5, "rgba(240, 128, 42, 0.42)");
  flameGlow.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = flameGlow;
  g.beginPath();
  g.arc(cx - 155, 118, 86, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#FFE694";
  g.beginPath();
  g.ellipse(cx - 155, 118, 20, 36 + Math.sin(sec * 12 + variant) * 5, 0, 0, Math.PI * 2);
  g.fill();

  // Brass talam / periuk held in center-right + striking mallet
  const talamX = cx + 62;
  const talamY = 472;
  const brass = g.createRadialGradient(talamX - 16, talamY - 16, 4, talamX, talamY, 74);
  brass.addColorStop(0, "#FFE28E");
  brass.addColorStop(0.6, "#D39A38");
  brass.addColorStop(1, "#7B5319");
  g.fillStyle = brass;
  g.beginPath();
  g.arc(talamX, talamY, 68, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Right striking arm & wooden beater
  const swingY = strike * 34;
  g.fillStyle = "#34323B";
  g.beginPath();
  g.moveTo(cx + 72, 344);
  g.lineTo(cx + 158, 420 + swingY);
  g.lineTo(cx + 132, 444 + swingY);
  g.lineTo(cx + 52, 368);
  g.closePath();
  g.fill();
  g.stroke();
  g.strokeStyle = "#8C5D32";
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(cx + 148, 430 + swingY);
  g.lineTo(talamX + 18, talamY + swingY * 0.4);
  g.stroke();

  // Neck connecting head seamlessly to torso
  g.strokeStyle = p.ink;
  g.lineWidth = 5;
  g.fillStyle = p.skinShade;
  g.fillRect(cx - 20, 256, 40, 76);
  g.strokeRect(cx - 20, 256, 40, 76);
  g.fillStyle = p.chin;
  g.beginPath();
  g.moveTo(cx - 24, 266);
  g.quadraticCurveTo(cx, 294, cx + 24, 266);
  g.lineTo(cx + 16, 296);
  g.lineTo(cx - 16, 296);
  g.closePath();
  g.fill();

  // Head + traditional destar / headcloth
  g.fillStyle = p.skin;
  g.beginPath();
  g.ellipse(cx, 206, 54, 66, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = variant === 2 ? "#4C3328" : "#262834";
  g.beginPath();
  g.roundRect(cx - 58, 134, 116, 54, 18);
  g.fill();
  g.stroke();

  // Determined eyes looking into forest
  g.fillStyle = "#16141A";
  g.beginPath();
  g.arc(cx - 18, 206, 5, 0, Math.PI * 2);
  g.arc(cx + 18, 206, 5, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** Stunned grey-haired Sumatra village elder in cool morning haze (Part 2 S17). */
export function drawMorningElder(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  sec: number,
) {
  const p = PALETTES.morning_cool;
  g.clearRect(0, 0, w, h);
  const cx = w * 0.5;
  const breath = Math.sin(sec * 1.9) * 2.5;
  g.save();
  g.fillStyle = "rgba(14, 24, 34, 0.36)";
  g.beginPath();
  g.ellipse(cx, 972, 92, 18, 0, 0, Math.PI * 2);
  g.fill();

  g.strokeStyle = p.ink;
  g.lineWidth = 5;

  // Traditional dark sarong
  g.fillStyle = "#36404A";
  g.beginPath();
  g.moveTo(cx - 64, 588);
  g.lineTo(cx + 64, 588);
  g.lineTo(cx + 72, 916);
  g.lineTo(cx - 72, 916);
  g.closePath();
  g.fill();
  g.stroke();

  // Modest muted batik/collar shirt
  g.fillStyle = "#5B6A74";
  g.beginPath();
  g.roundRect(cx - 76, 326 + breath, 152, 278, 26);
  g.fill();
  g.stroke();

  // Bilateral arms hanging still in astonishment
  g.fillStyle = "#485660";
  g.beginPath();
  g.roundRect(cx - 106, 346 + breath, 36, 226, 16);
  g.roundRect(cx + 70, 346 + breath, 36, 226, 16);
  g.fill();
  g.stroke();

  // Neck connecting elder head seamlessly to collar
  g.fillStyle = p.skinShade;
  g.fillRect(cx - 20, 252 + breath, 40, 80);
  g.strokeRect(cx - 20, 252 + breath, 40, 80);
  g.fillStyle = p.chin;
  g.beginPath();
  g.moveTo(cx - 24, 260 + breath);
  g.quadraticCurveTo(cx, 290 + breath, cx + 24, 260 + breath);
  g.lineTo(cx + 16, 292 + breath);
  g.lineTo(cx - 16, 292 + breath);
  g.closePath();
  g.fill();

  // Head + grey hair + stunned gaze
  g.fillStyle = p.skin;
  g.beginPath();
  g.ellipse(cx, 198 + breath, 54, 68, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  g.fillStyle = "#C6CDD4";
  g.beginPath();
  g.arc(cx, 174 + breath, 58, Math.PI, 0);
  g.closePath();
  g.fill();
  g.stroke();

  // Stunned wide eyes & parted lips
  [-18, 18].forEach((ox) => {
    g.fillStyle = "#F4F6F8";
    g.beginPath();
    g.ellipse(cx + ox, 198 + breath, 9.5, 7, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = "#182028";
    g.beginPath();
    g.arc(cx + ox - 1, 198 + breath, 3.6, 0, Math.PI * 2);
    g.fill();
  });
  g.beginPath();
  g.ellipse(cx, 236 + breath, 8, 6, 0, 0, Math.PI * 2);
  g.stroke();
  g.restore();
}

/** Foreground OTS shoulder silhouette of Damar for Z-layer depth framing. */
export function drawDamarOtsSilhouette(g: CanvasRenderingContext2D, w: number, h: number) {
  g.clearRect(0, 0, w, h);
  g.fillStyle = "#11171A";
  g.strokeStyle = "#080B0F";
  g.lineWidth = 6;
  // Left OTS head & canvas jacket shoulder with subtle warm/violet rim
  g.beginPath();
  g.moveTo(-20, h);
  g.lineTo(-20, h * 0.42);
  g.quadraticCurveTo(w * 0.28, h * 0.36, w * 0.44, h * 0.58);
  g.lineTo(w * 0.56, h);
  g.closePath();
  g.fill();
  g.stroke();

  // Back of head
  g.beginPath();
  g.ellipse(w * 0.16, h * 0.28, w * 0.17, h * 0.14, 0.12, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  // Warm rim highlight on shoulder silhouette edge
  g.strokeStyle = "rgba(242, 190, 96, 0.42)";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(w * 0.31, h * 0.24);
  g.quadraticCurveTo(w * 0.38, h * 0.44, w * 0.50, h * 0.88);
  g.stroke();
}
