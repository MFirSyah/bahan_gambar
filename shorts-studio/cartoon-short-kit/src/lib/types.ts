export type AlignmentStatus =
  | "verified"
  | "auto_aligned"
  | "needs_review"
  | "dummy_fixture";

export type DeliveryStyle =
  | "conversational"
  | "whispering"
  | "restrained"
  | "urgent"
  | "emphatic"
  | "calm"
  | "documentary";

export interface WordTiming {
  index: number;
  word: string;
  narrator_id: string;
  block_id?: string;
  start_time: number;
  end_time: number;
  start_frame: number;
  end_frame: number;
  confidence?: number;
  alignment_status: AlignmentStatus;
  delivery?: DeliveryStyle;
  emphasis?: boolean;
  is_foreign?: boolean;
}

export interface WordsManifest {
  schema_version: string;
  content_id: string;
  fps: number;
  rounding_policy: string;
  narrator_id: string;
  language: string;
  audio_source: string;
  duration_seconds: number;
  duration_frames: number;
  alignment_method: string;
  alignment_note?: string;
  words: WordTiming[];
}

export interface ShotSpec {
  shot_id: string;
  label: string;
  start_time: number;
  end_time: number;
  start_frame: number;
  end_frame: number;
  visual_offset_frames: number;
  transition_in: string;
  lighting_preset: string;
  dof_enabled: boolean;
  camera_move: string;
  intentional_edge_clipping?: boolean;
  subtitle_position_override?: string | null;
  notes?: string;
}

export interface ShotsManifest {
  schema_version: string;
  content_id: string;
  fps: number;
  rounding_policy: string;
  width: number;
  height: number;
  duration_seconds: number;
  duration_frames: number;
  shots: ShotSpec[];
}
