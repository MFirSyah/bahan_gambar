# Voice B — Cinematic Mystery Narrator: Audio Library Integration

- **Versi:** `1.0.0` (`2026-12-06`)
- **Arah Artistik Terpilih:** **Voice B — Cinematic Mystery Narrator**
- **Default Narrator Voice:** **`Charon`** *(single narrator, POV orang ketiga, Bahasa Indonesia)*
- **Modul Implementasi:** [planner.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/audio_library/planner.py), [registry.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/audio_library/registry.py), [pipeline.py](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/audio_library/pipeline.py)

> **Pernyataan Batasan Penting:** Dokumen ini **HANYA** menjelaskan bagaimana *reusable audio asset library* Phase 3E mendukung karakter **Voice B — Cinematic Mystery Narrator**. Dokumen ini **TIDAK** menggantikan atau mengubah [NARRATOR_VOICE_BIBLE.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/NARRATOR_VOICE_BIBLE.md), [narrator_voice_config.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/narrator_voice_config.json), konfigurasi Gemini TTS (`tts/*`), *speech performance prompting*, *inline vocal tags*, *word-level alignment*, maupun preset mixing ([audio_mixing_config.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio_mixing_config.json)). Penyempurnaan performa vokal TTS tetap berada pada jalur pekerjaan terpisah.

---

## 1. Karakter Dasar Narator yang Didukung Library

Pengguna telah menyatakan suara dasar **`Charon`** sesuai: pria dewasa, matang, tenang, berwibawa, artikulasi Bahasa Indonesia jelas, misterius, tidak monoton, tidak mengantuk, tidak terus-menerus berbisik, dan tidak berakting berlebihan. Tugas *audio library* adalah **menyediakan lapisan BGM, SFX, ambience, foley, dan ruang keheningan yang menopang pembawaan `Charon` — bukan menenggelamkannya.**

---

## 2. Pemetaan 5 Tahap Emosi Voice B pada `audio_library`

| Tahap Voice B (`emotional_beat`) | Karakter Narasi | Pemetaan ke 7 Beat Phase 3D *(interoperabilitas)* | Karakter BGM / Ambience / SFX yang Dicari di Library |
|---|---|---|---|
| **`hook`** | Menarik perhatian, mendesak, penuh rasa penasaran, tegas & jelas | `hook` | Atmosfer misterius halus atau satu SFX kontekstual; **hindari** musik ramai di kalimat pembuka. |
| **`mystery`** | Terkendali, ingin tahu, misterius, tidak terburu-buru pada detail | `mystery_investigation`, `unease_foreboding` | `dark ambient`, room tone, field recording halus (`BigSoundBank`), ruang spektral lega bagi detail fakta. |
| **`escalation`** | Intensitas & tekanan meningkat, delivery lebih tajam/tegang | `escalation` | `evolving tension`, `subtle tension pulses`, `footsteps` / *mechanical* / *riser* bertahap (`Sonniss` / `ZapSplat`). |
| **`climax`** | Tegas, dramatis tapi natural, penekanan info penting tanpa harus berteriak | `shock_discovery` | Satu aksen puncak (`cinematic impact`, `metallic hit`, pintu menutup) — tidak menumpuk banyak efek sekaligus. |
| **`reveal_payoff`** | Lebih terkendali, misterius, memberi ruang cerna pada twist | `final_reveal`, `resolution` | Pertimbangkan **`SILENCE` / *audio drop*** tepat sebelum reveal, diikuti ambience tipis & ekor tenang. |

*(Tidak ada paksaan bahwa semua cerita harus memakai durasi segmen yang sama atau memiliki kelima tahap dengan BGM/SFX di setiap adegan.)*

---

## 3. Taksonomi Tag Pencarian Metadata

Semua pencarian di `audio_library.search_assets()` dan `planner.py` bersifat **deterministik berbasis tag & atribut lokal** (tanpa mengirim file audio ke provider *embedding*/AI eksternal — melindungi kepatuhan lisensi Sonniss!):

- **`mood`:** mis. `intriguing`, `mysterious`, `curious`, `ominous`, `eerie`, `tense`, `uneasy`, `dramatic`, `chilling`, `lonely`, `somber`.
- **`intensity`:** `very_low` | `low` | `medium` | `high` | `peak` | `unknown`.
- **`atmosphere`:** mis. `abandoned_building`, `rainy_night`, `dark_hallway`, `old_house`, `forest_night`, `quiet_room`, `urban_night`.
- **`sound_character`:** mis. `dry`, `hollow`, `dark`, `sub_heavy`, `minimal`, `organic`, `metallic`, `mechanical`, `distant`, `airy`.
- **`cinematic_function`:** mis. `attention_hook`, `atmosphere_setup`, `investigation_bed`, `tension_building`, `rising_pressure`, `climax_accent`, `reveal_support`, `scene_transition`, `aftermath_space`, `strategic_silence`.
- **`horror_subcategory`:** mis. `psychological`, `supernatural`, `folklore`, `true_mystery`, `environmental`.
- **`scene_context`:** mis. `footsteps_in_dark_hallway`, `old_wooden_door_opening`, `midnight_clock_room`, `distant_thunder_ending`.

Contoh tag lengkap:
```text
mood: ominous | intensity: medium | atmosphere: abandoned_building
cinematic_function: tension_building | scene_context: footsteps_in_dark_hallway
```

---

## 4. Prinsip BGM, SFX, Interaksi & *Silence*

1. **BGM (*ZapSplat* prioritas utama; jangan anggap seluruh bundle *Sonniss* sebagai BGM):** pilih *dark ambient*, *cinematic suspense*, *psychological tension*, *atmospheric drone*, *minimal cinematic underscore*, *subtle tension pulses*. Musik berkembang mengikuti cerita (mulai menarik → naik bertahap → turun saat narator butuh ruang → boleh berhenti sebelum reveal → berakhir sesuai payoff).
2. **SFX & Foley (*Sonniss* & *BigSoundBank* & *ZapSplat*):** setiap efek wajib punya alasan naratif (aksi visual, pergantian adegan, suasana, petunjuk cerita, ketegangan, atau penguatan reveal). Jangan menambahkan SFX hanya karena ada di library.
3. **Aturan *no-forced-audio* di `planner.py`:** scene tanpa flag `needs_bgm` / `needs_sfx` / `needs_ambience` menghasilkan **`0` cue tambahan** (*narration-only*). Untuk `SFX`/`FOLEY`, *matcher* mewajibkan minimal **1 *semantic anchor* nyata** (`scene_context`, `atmosphere`, `sound_character`, atau kecocokan kata kunci termasuk terjemahan Indonesia → Inggris) agar suara tidak relevan tidak dipasangkan hanya karena mood default beat sama.
4. **Strategic Silence:** direpresentasikan dengan `audio_role: "SILENCE"`, `selected_asset_id: null`, dan `affected_layers` default `["bgm", "ambience", "sfx"]` (**narasi `Charon` tidak pernah dimatikan**).
5. **Mixing non-kaku:** tidak menetapkan angka dB mati tanpa pengukuran dan audition; seluruh preset mixing eksisting di [audio_mixing_config.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/audio_mixing_config.json) dipertahankan utuh.
