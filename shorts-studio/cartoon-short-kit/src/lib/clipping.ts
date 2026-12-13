import * as THREE from "three";

export interface SafeZoneMargins {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * Conservative short-form baseline margins for 1080x1920 vertical video
 * (YouTube Shorts, TikTok, Instagram Reels — bahan.md 3.15.4).
 */
export const BASELINE_SAFE_ZONE_1080X1920: SafeZoneMargins = {
  left: 84,
  right: 84,
  top: 200,
  bottom: 360,
};

export const scaleSafeZone = (
  width: number,
  height: number,
  base: SafeZoneMargins = BASELINE_SAFE_ZONE_1080X1920,
): SafeZoneMargins => {
  const sx = width / 1080;
  const sy = height / 1920;
  return {
    left: Math.round(base.left * sx),
    right: Math.round(base.right * sx),
    top: Math.round(base.top * sy),
    bottom: Math.round(base.bottom * sy),
  };
};

export interface Rect2D {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type SubjectKind =
  | "character"
  | "face"
  | "prop"
  | "evidence"
  | "subtitle"
  | "diegetic_text";

export interface ClippingSubject {
  id: string;
  kind: SubjectKind;
  rect: Rect2D;
  requireSafeZone?: boolean;
  intentionalEdgeClipping?: boolean;
}

export interface ClippingViolation {
  type: "invalid_rect" | "viewport_edge_clip" | "safe_zone_breach" | "subject_overlap";
  severity: "error" | "warning";
  subjectId: string;
  otherSubjectId?: string;
  detail: string;
}

export interface ClippingAuditReport {
  ok: boolean;
  canvasWidth: number;
  canvasHeight: number;
  safeZone: SafeZoneMargins;
  violations: ClippingViolation[];
}

export const rectsOverlapArea = (a: Rect2D, b: Rect2D): number => {
  const ox = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const oy = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return ox * oy;
};

/**
 * Audits viewport clipping, platform safe-zone margins, and subtitle-vs-important-subject
 * overlap (bahan.md 3.15.4 & 3.15.5).
 */
export const auditVisualClipping = (
  subjects: readonly ClippingSubject[],
  canvasWidth: number = 1080,
  canvasHeight: number = 1920,
  safeZone: SafeZoneMargins = scaleSafeZone(canvasWidth, canvasHeight),
): ClippingAuditReport => {
  const violations: ClippingViolation[] = [];

  for (const s of subjects) {
    const { left, top, right, bottom } = s.rect;
    if (right <= left || bottom <= top) {
      violations.push({
        type: "invalid_rect",
        severity: "error",
        subjectId: s.id,
        detail: `Invalid bounding box [${left}, ${top}, ${right}, ${bottom}]`,
      });
      continue;
    }

    if (!s.intentionalEdgeClipping) {
      const clippedSides: string[] = [];
      if (left < 0) clippedSides.push(`left(${left.toFixed(1)}px)`);
      if (right > canvasWidth) clippedSides.push(`right(+${(right - canvasWidth).toFixed(1)}px)`);
      if (top < 0) clippedSides.push(`top(${top.toFixed(1)}px)`);
      if (bottom > canvasHeight) clippedSides.push(`bottom(+${(bottom - canvasHeight).toFixed(1)}px)`);
      if (clippedSides.length > 0) {
        violations.push({
          type: "viewport_edge_clip",
          severity: "error",
          subjectId: s.id,
          detail: `Clipped outside ${canvasWidth}x${canvasHeight} viewport on: ${clippedSides.join(", ")}`,
        });
      }
    }

    const checkSafe =
      s.requireSafeZone ??
      (s.kind === "subtitle" || s.kind === "diegetic_text" || s.kind === "face" || s.kind === "evidence");
    if (checkSafe && !s.intentionalEdgeClipping) {
      const breaches: string[] = [];
      if (left < safeZone.left) breaches.push(`left(${left.toFixed(1)} < ${safeZone.left})`);
      if (right > canvasWidth - safeZone.right) {
        breaches.push(`right(${right.toFixed(1)} > ${canvasWidth - safeZone.right})`);
      }
      if (top < safeZone.top) breaches.push(`top(${top.toFixed(1)} < ${safeZone.top})`);
      if (bottom > canvasHeight - safeZone.bottom) {
        breaches.push(`bottom(${bottom.toFixed(1)} > ${canvasHeight - safeZone.bottom})`);
      }
      if (breaches.length > 0) {
        violations.push({
          type: "safe_zone_breach",
          severity: s.kind === "subtitle" || s.kind === "diegetic_text" ? "error" : "warning",
          subjectId: s.id,
          detail: `Safe zone breached on: ${breaches.join(", ")}`,
        });
      }
    }
  }

  // Check subtitle overlaps against faces, evidence props, and diegetic text
  const subtitles = subjects.filter((s) => s.kind === "subtitle");
  const protectedSubjects = subjects.filter(
    (s) => s.kind === "face" || s.kind === "evidence" || s.kind === "diegetic_text",
  );
  for (const sub of subtitles) {
    for (const prot of protectedSubjects) {
      const area = rectsOverlapArea(sub.rect, prot.rect);
      if (area > 0) {
        violations.push({
          type: "subject_overlap",
          severity: "error",
          subjectId: sub.id,
          otherSubjectId: prot.id,
          detail: `Subtitle '${sub.id}' overlaps ${prot.kind} '${prot.id}' by ${Math.round(area)} px^2`,
        });
      }
    }
  }

  return {
    ok: violations.filter((v) => v.severity === "error").length === 0,
    canvasWidth,
    canvasHeight,
    safeZone,
    violations,
  };
};

/**
 * Projects a Three.js world-space Box3 onto 2D viewport pixel coordinates.
 */
export const projectBox3ToScreenRect = (
  box: THREE.Box3,
  camera: THREE.Camera,
  canvasWidth: number,
  canvasHeight: number,
): Rect2D => {
  const corners = [
    new THREE.Vector3(box.min.x, box.min.y, box.min.z),
    new THREE.Vector3(box.min.x, box.min.y, box.max.z),
    new THREE.Vector3(box.min.x, box.max.y, box.min.z),
    new THREE.Vector3(box.min.x, box.max.y, box.max.z),
    new THREE.Vector3(box.max.x, box.min.y, box.min.z),
    new THREE.Vector3(box.max.x, box.min.y, box.max.z),
    new THREE.Vector3(box.max.x, box.max.y, box.min.z),
    new THREE.Vector3(box.max.x, box.max.y, box.max.z),
  ];

  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;

  for (const c of corners) {
    c.project(camera);
    const sx = (c.x * 0.5 + 0.5) * canvasWidth;
    const sy = (-c.y * 0.5 + 0.5) * canvasHeight;
    if (sx < left) left = sx;
    if (sx > right) right = sx;
    if (sy < top) top = sy;
    if (sy > bottom) bottom = sy;
  }

  return { left, top, right, bottom };
};
