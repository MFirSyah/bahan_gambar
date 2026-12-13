/**
 * Safe-zone-locked 2D editorial top date/location stamp for Flannan episodes ONLY.
 *
 * Replaces world-space 3D stamp planes that previously clipped at the top or left/right
 * frame edges during camera push-ins on 9:16 (1080x1920).
 * No background box/pill — clean floating stroke-before-fill editorial typography
 * kept strictly inside the baseline safe zone (top >= 200px, left/right >= 84px).
 */
import React from "react";

export interface FlannanTopStampProps {
  topTag: string;
  mainLabel: string;
  accent?: string;
}

export const FlannanTopStamp: React.FC<FlannanTopStampProps> = ({
  topTag,
  mainLabel,
  accent = "#F2C94C",
}) => {
  return (
    <div
      style={{
        position: "absolute",
        top: 204,
        left: 88,
        right: 88,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        pointerEvents: "none",
        textAlign: "center",
        background: "none",
        zIndex: 15,
      }}
    >
      <div
        style={{
          fontFamily: "'Bahnschrift', 'Segoe UI', Arial, sans-serif",
          fontWeight: 800,
          fontSize: 27,
          letterSpacing: 1.6,
          lineHeight: 1.15,
          color: accent,
          WebkitTextStroke: "6px #080C12",
          paintOrder: "stroke fill",
          textShadow: "0 3px 10px rgba(4, 8, 14, 0.85)",
          maxWidth: "100%",
        }}
      >
        {topTag}
      </div>
      <div
        style={{
          width: 240,
          height: 3,
          marginTop: 7,
          marginBottom: 7,
          backgroundColor: accent,
          boxShadow: "0 1px 4px rgba(0, 0, 0, 0.85)",
          borderRadius: 2,
        }}
      />
      <div
        style={{
          fontFamily: "'Bahnschrift', 'Segoe UI', Arial, sans-serif",
          fontWeight: 800,
          fontSize: 40,
          letterSpacing: 1.0,
          lineHeight: 1.12,
          color: "#F5F2EA",
          WebkitTextStroke: "8px #080C12",
          paintOrder: "stroke fill",
          textShadow: "0 4px 14px rgba(4, 8, 14, 0.9)",
          maxWidth: "100%",
        }}
      >
        {mainLabel}
      </div>
    </div>
  );
};
