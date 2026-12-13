"""Reusable offline Audio Production Engine (original procedural DSP + License-Gated Voice B Mixer).

PROVENANCE GUARANTEE:
Zero network calls / downloaders. All procedural presets generate 100% original
deterministic numpy waveforms (`origin = "original_local_procedural_synthesis"`).
External audio files are ONLY accepted when verified `status == "approved"` in
`production/audio-library/manifests/asset_registry.json` and absent from blocked hash indexes.
"""

from .dsp import (
    DEFAULT_SR,
    PROCEDURAL_PRESETS,
    add_corridor_reverb,
    analyze_spectral_bands,
    apply_fade_in_out,
    apply_micro_fade,
    apply_peaking_eq_fft,
    apply_silence_drop,
    apply_volume_automation,
    compute_k_weighted_lufs_numpy,
    compute_sidechain_duck,
    fft_bandpass,
    list_presets,
    measure_lufs,
    mix_at,
    read_stereo_wav,
    resample_narration_immutable,
    select_bgm_preset_for_story,
    synthesize_asset,
    synthesize_preset,
    write_stereo_wav,
)
from .mixer import (
    BGM_DIAGNOSIS_CODES,
    AudioMixError,
    AudioProvenanceError,
    diagnose_bgm_mix,
    load_mixing_config,
    mix_episode_audio,
    validate_audio_cue_sheet,
)

__all__ = [
    "AudioMixError",
    "AudioProvenanceError",
    "BGM_DIAGNOSIS_CODES",
    "DEFAULT_SR",
    "PROCEDURAL_PRESETS",
    "add_corridor_reverb",
    "analyze_spectral_bands",
    "apply_fade_in_out",
    "apply_micro_fade",
    "apply_peaking_eq_fft",
    "apply_silence_drop",
    "apply_volume_automation",
    "compute_k_weighted_lufs_numpy",
    "compute_sidechain_duck",
    "diagnose_bgm_mix",
    "fft_bandpass",
    "list_presets",
    "load_mixing_config",
    "measure_lufs",
    "mix_at",
    "mix_episode_audio",
    "read_stereo_wav",
    "resample_narration_immutable",
    "select_bgm_preset_for_story",
    "synthesize_asset",
    "synthesize_preset",
    "validate_audio_cue_sheet",
    "write_stereo_wav",
]
