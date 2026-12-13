/**
 * Safe-zone-locked boxless 2D editorial top chapter/location stamp for
 * "Roll Film Tanpa Pemilik" (Part 1 - Part 3).
 *
 * Strictly ZERO background box/pill/panel — floating stroke-before-fill
 * typography anchored inside safe zone (top >= 200px, left/right >= 84px).
 */
import React from "react";

export interface MysteryTopStampProps {
  topTag: string;
  mainLabel: string;
  accent?: string;
}

export const MysteryTopStamp: React.FC<MysteryTopStampProps> = ({
  topTag,
  mainLabel,
  accent = "#E53946",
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
          fontSize: 25,
          letterSpacing: 1.9,
          lineHeight: 1.15,
          color: accent,
          WebkitTextStroke: "6px #07080D",
          paintOrder: "stroke fill",
          textShadow: "0 3px 10px rgba(4, 6, 12, 0.88)",
          maxWidth: "100%",
        }}
      >
        {topTag}
      </div>
      <div
        style={{
          width: 210,
          height: 3,
          marginTop: 7,
          marginBottom: 7,
          backgroundColor: accent,
          boxShadow: "0 1px 6px rgba(0, 0, 0, 0.85)",
          borderRadius: 2,
        }}
      />
      <div
        style={{
          fontFamily: "'Bahnschrift', 'Segoe UI', Arial, sans-serif",
          fontWeight: 800,
          fontSize: 36,
          letterSpacing: 0.9,
          lineHeight: 1.12,
          color: "#F4EFE7",
          WebkitTextStroke: "8px #07080D",
          paintOrder: "stroke fill",
          textShadow: "0 4px 14px rgba(4, 6, 12, 0.92)",
          maxWidth: "100%",
        }}
      >
        {mainLabel}
      </div>
    </div>
  );
};
