import React, { useEffect } from "react";
import * as THREE from "three";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { useThree } from "@react-three/fiber";
import {
  EditorialPostStack,
  MoodyEpisodeShell,
  computeCameraRigTransform,
  resolveEditorialTheme,
  type StandardEpisodeProps,
} from "../../../lib/editorial25d";
import { getActiveShot, getShotProgress } from "../../../lib/timeline";
import { EP_CLI_2_TIMELINE } from "./timeline";
import { EP_CLI_2_WORDS } from "./words";

const StageContent: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { camera, scene } = useThree();
  const sec = frame / fps;
  const shot = getActiveShot(EP_CLI_2_TIMELINE, frame);
  const u = shot ? getShotProgress(shot, frame) : 0;
  const theme = resolveEditorialTheme(shot?.lighting_preset ?? "dim_slate");

  useEffect(() => {
    scene.background = new THREE.Color(theme.bg);
    scene.fog = new THREE.FogExp2(theme.fog, 0.06);
    const pose = computeCameraRigTransform(shot?.camera_move ?? "slow_push_in", u, sec);
    camera.position.set(...pose.position);
    camera.lookAt(...pose.lookAt);
  }, [camera, scene, theme.bg, theme.fog, shot?.camera_move, u, sec]);

  return (
    <>
      <ambientLight color={theme.ambient} intensity={theme.ambientIntensity} />
      <directionalLight position={[3, 6, 4]} color={theme.keyColor} intensity={theme.keyIntensity} />
      <directionalLight position={[-4, 3, -3]} color={theme.rimColor} intensity={theme.rimIntensity} />
      {/* Replace/extend with story-specific 3D stage, props, and NOINK 2D character billboards */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[16, 24]} />
        <meshToonMaterial color="#1B2433" />
      </mesh>
      <mesh position={[0, 1.5, -2.5]}>
        <boxGeometry args={[1.6, 3.0, 0.25]} />
        <meshToonMaterial color="#2D2B2A" />
      </mesh>
      <EditorialPostStack inkColor={theme.ink} />
    </>
  );
};

export const EpCli2Scene: React.FC<StandardEpisodeProps> = (props) => (
  <MoodyEpisodeShell
    words={EP_CLI_2_WORDS}
    timeline={EP_CLI_2_TIMELINE}
    subtitlePreset={props.subtitlePreset ?? "PRESET_B"}
    themeGenre={props.themeGenre ?? "supernatural"}
    {...props}
  >
    <StageContent />
  </MoodyEpisodeShell>
);
