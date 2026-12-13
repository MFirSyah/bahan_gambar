# Independent Style Analysis — `reference_01.mp4`

> **Analysis Mode:** 100% local & offline (zero cloud upload, zero external model downloads).  
> **Source File:** [reference_01.mp4](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/reference_01.mp4) (`SHA256[0:16]: 7B5F43B997501E13`, untouched)  
> **Tools Used:** `ffprobe`, `ffmpeg` (`ebur128`, `volumedetect`, `silencedetect`), `rea-video 0.1.0` (`--no-vlm --no-stems --no-asr --no-speakers --no-ocr --no-moments`), `watch.py` (`--engine local --no-whisper`), OpenCV `4.14.0` (~12 fps dense adaptive analysis), cached local `faster-whisper-small` (`local_files_only=True`), and direct visual inspection.  
> **Ethical Note:** Technical study material only. Do **not** reproduce the creator's character designs, costumes, exact script, channel emblem/mark, or identical scene sequences.

---

## 1. Technical Container & Provenance (Observed)

| Property | Measured Value |
| :--- | :--- |
| Resolution / Aspect | `1080 × 1920` (`9:16` vertical) |
| Frame Rate | `23.976 fps` (`24000/1001`, constant) |
| Duration | `107.15 s` video / `107.25 s` container (`2,571` frames header) |
| File Size / Bitrate | `35.92 MB` (`37,661,694` bytes) · `2.81 Mbps` total (`2.68 Mbps` video) |
| Video Codec / Color | `H.264 High`, `yuv420p`, `bt709` |
| Audio Codec | `AAC LC`, `44,100 Hz`, stereo (`2 ch`), `128 kbps` |
| Container Provenance | `ISO Media file produced by Google Inc.` (`Lavf62.3.100`, YouTube transcode; `aigc=None`) |

> **Important provenance caveat:** YouTube re-encoding removes native camera/renderer sensor noise and creation metadata. No software tag or AIGC metadata is present.

---

## 2. Visual Deliverables & Links

- Dense 2-second overview sheet (`54` tiles, `1770×2202`, `796 KB`): [reference_01_dense_2s_sheet.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_01/reference_01_dense_2s_sheet.jpg)
- Adaptive candidate shots sheet (`23` tiles, `1302×1610`, `402 KB`): [reference_01_adaptive_shots_sheet.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_01/reference_01_adaptive_shots_sheet.jpg)
- `rea-video` storyboard (`19` tiles): [storyboard.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_01/rea/storyboard.jpg)
- `rea-video` audio/beat chart: [audio.png](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_01/rea/audio.png)
- `rea-video` compact pack: [VIDEO.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_01/rea/VIDEO.md) · [timeline.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_01/rea/video/timeline.md) · [sound.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_01/rea/video/sound.md)
- Watch local report: [watch_report.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_01/watch_report.md)
- Representative `540×960` frames inspected directly:
  - [rep_01_t002.14s.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_01/key_frames/rep_01_t002.14s.jpg) — garage entrance & 2D-on-3D staging (`t=2.14s`)
  - [rep_02_t017.16s.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_01/key_frames/rep_02_t017.16s.jpg) — close-up linework, stippled blush, shallow DOF background (`t=17.16s`)
  - [rep_04_t060.05s.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_01/key_frames/rep_04_t060.05s.jpg) — over-the-shoulder phone photo + crisp orange ground-bounce rim light (`t=60.05s`)
  - [rep_05_t083.64s.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_01/key_frames/rep_05_t083.64s.jpg) — symmetrical extreme close-up villain portrait (`t=83.64s`)
  - [rep_06_t100.80s.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_01/key_frames/rep_06_t100.80s.jpg) — concrete cell with window-bar gobo shadow & red CRT TV bounce (`t=100.80s`)

---

## 3. Observed vs. Inferred Production Method

- **Observed directly in frames:**
  - Editorial / graphic-novel **2D ink-outlined character art** (fine uniform dark outlines, flat cel fills, stippled cheek blush, tiny pen tick-marks on clothing/skin) integrated inside **perspective-consistent 3D architectural interiors & exteriors** (garage, suburban driveway, police station desk, concrete prison cell).
  - Consistent 3D light behavior: warm orange under-door floor spill produces matching crisp rim highlights along the character's jaw, neck, sleeve, and belt (`t=60.05s`); prison window bars cast angled gobo shadows across form-tie concrete walls (`t=100.80s`); a red CRT screen bounces red-orange glow onto the table top and prisoner's face (`t=100.80s`).
  - Readable foreground prop text (`"SK Confession"` on laptop screen at `t=88.3s`) coexists with small background/prop text distortion: phone nameplate slightly warped (`t=60.05s`) and a TV news lower-third ticker showing unreadable faux/garbled letters (`t=97.0–97.5s`, adaptive shot `#22`).
  - Subtle creator branding marks appear on wardrobe/props (`Z` crest on jacket/hoodie and a brand wordmark on the flip-phone) — **must NEVER be copied**.
- **Inferred (NOT certain):**
  - `rea-video` pixel heuristics (without VLM) labeled `93% cg_3d / 7% ai_video` at low confidence (`0.392`). Visual inspection strongly contradicts pure live action and supports a **hybrid 2D-illustration-in-3D-stage animation pipeline** (e.g., 2D character rigs/Grease Pencil/cutout plates placed inside lit 3D sets, potentially with limited stylized or AI-assisted motion/insert elements such as the TV news graphic at `t=97.0s`). The exact authoring software cannot be confirmed from the transcoded MP4.

---

## 4. Visual Breakdown Across All Criteria

### 4.1 Visual Style & Character Construction
- **Observed:** Stylized indie-comic / *Ligne Claire*-adjacent adult proportions (`~5.5–6.5` head heights on full-body shots like `t=2.14s`, vs chunky bean-head comedy cartoons). Distinct silhouette hierarchy per role: curly dark hair + oversized ochre jacket (survivor 1), slim build + round wire glasses + side-part undercut (victim 2), curly mustache + heavier frame (concerned friend), tall angular jawline + severe buzzcut + cool blue-tinted eyes (antagonist).
- **Surface detail:** Minimalist interior contour lines paired with sparse pen tick-marks (fabric grain, stubble, hair highlights in slate blue on pure black fills at `t=83.64s`) and soft stippled rosy blush (`t=17.16s`). Characters read as **serious, eerie, and human** rather than cheerful kids' cartoons — highly appropriate for true-crime & psychological mystery.

### 4.2 2D-on-3D Composition & Environment Geometry
- **Observed:** Architectural boxes use clean planar 3D geometry (garage walls, slatted roller door, driveway curb, desk/filing cabinets, concrete slabs with form-tie dots) dressed with painted grunge/drip stains (`t=2.14s`) rather than photorealistic PBR noise.
- Strong Z-layer staging: foreground props/shoulders frame the lens (`t=6.3s` gun barrel, `t=12.3s` taser, `t=60.05s` phone & back, `t=84.3s` blurred antagonist shoulder in OTS shot), midground hosts the primary character, and deep background carries atmospheric glow (streetlights, glowing doorway, prison high window).

### 4.3 Cel-Shading & Ink Outlines
- **Observed:** Measured dark/ink pixel share (`gray < 38`): median **`12.3%`** of frame area.
- **Characters:** Crisp fine dark monoline outline (`~#0E1212`, roughly `2–3 px` at `1080` wide in medium shots, thicker solid black shadow pockets strictly under the chin/jaw `t=17.16s`, `t=100.80s`). Predominantly **flat 1–2 tone cel fill** with hard-edged or subtle feathered rim light.
- **Environments:** Architectural ink lines are **lighter, thinner, or absent on far blurred planes**, keeping visual separation locked onto the foreground character.

### 4.4 Lighting & Color Palette (Measured)
- **Overall brightness:** Low-key moody twilight — median luma **`0.314`** (`p5 = 0.069`, `p95 = 0.620`), rich saturation (`median = 0.529`, `p90 = 0.614`). Note shadows are **deep navy-slate rather than pure flat black** (`p5 = 0.069`).
- **Dominant signature contrast:** **Warm amber/coral interior light vs. cool steel/indigo night shadows** (teal-orange / blue-amber complementary split).
- **8-cluster K-means dominant palette (`dense_metrics.json`):**

| Swatch | Role | Area % |
| :--- | :--- | :-: |
| `#273A62` | Deep twilight blue shadow base | `23.8%` |
| `#445480` | Mid slate-blue walls / night sky | `17.9%` |
| `#0E1212` | Ink outlines, dark hoodie, deep occlusion | `16.5%` |
| `#935539` | Warm brown/ochre jacket & wood midtones | `11.1%` |
| `#916882` | Mauve/dusk transition (warm spill meeting blue wall) | `10.4%` |
| `#E08270` | Warm coral/orange bounce light & skin highlights | `9.7%` |
| `#6684B6` | Lit cool blue sky / dress shirt | `8.1%` |
| `#C8C4CB` | Highlight speculars, plastic tarp, shirt accents | `2.5%` |

- **Lighting shifts by story beat:**
  - `0–40 s` (Ambush/Escape): Cold blue garage pierced by sharp diagonal warm floor lamp / taser electric-blue flash (`t=4.3s`).
  - `42–75 s` (Second Victim Trap): Sunset-dusk pink/blue exterior; glowing orange horizontal slit under garage door signals hidden danger (`t=58.7–61.0s`, `t=72.3–74.3s`).
  - `76–91 s` (Investigation): Cozy yellow desk lamp at police station (`t=78.3s`) contrasting cool police uniform blues; pale sickly CRT glow (`t=86.3s`).
  - `91.8–97.0 s` (Survivor Recall): Golden sunset window warmth (`t=92.3s`) as truth surfaces.
  - `97.5–107.1 s` (Prison Ending): Cold concrete cell blue (`#273A62`) punctuated by menacing **red CRT TV glow** (`t=100.8s`).

### 4.5 Depth of Field (Observed)
- **Selective shallow DOF is used deliberately** on close-ups and OTS shots — e.g., soft garage wall behind taped eyes (`t=17.16s`), blurred face behind foreground gun barrel (`t=6.3s`), blurred friend face behind focused flip-phone screen (`t=61.1–64.6s`), blurred antagonist shoulder in OTS (`t=84.3s`).
- Wide establishing shots (`t=2.14s`, `t=38.3s`, `t=80.3s`, `t=98.3s`) and critical readable props (laptop `"SK Confession"` `t=88.3s`) remain sharp.

### 4.6 Camera Framing, Movement & Optical Flow
- **Measured motion (`68×120` Farneback flow every 2 frames):** median **`1.053 px/2f`**, `p90 = 3.249 px/2f`, `max = 5.986 px/2f`, near-static frames (`<0.08 px`) only **`5.8%`** — confirming the camera/subject almost **never** freezes flat!
- **Shot-Director taxonomy observed:**
  - *Slow push-in / dolly in* for psychological pressure (taped face `t=10–16s`, antagonist frontal reveal `t=82–84s`, final prison smile `t=102–104s`).
  - *Slow pull-out* for isolation/irony (closing prison wide `t=104→106.3s`).
  - *High-angle overhead* for vulnerability (victim splayed on tarp `t=8.3s`).
  - *Low-angle POV* for threat (gun aimed directly into lens `t=6.3s`).
  - *Over-the-shoulder (OTS)* for suspicion & discovery (`t=44.3s`, `t=52–54s`, `t=60.05s`, `t=84.3s`).
  - *Whip-pan / blur / zoom transition* linking space quickly (`t=61.1s` blur, `t=64.6s` zoom-through flip-phone screen, `t=84.3s` whip-pan onto monitor).
  - *Restrained handheld micro-shake* during tense message/confrontation (`t=68.7–73.6s`).

### 4.7 Character Expressions & Idle Motion
- **Observed:** High emotional legibility through eyebrows, eyelid slant, mouth geometry, and minimal comic signifiers (single sweat drop at `t=17.16s`, hair standing on end under shock at `t=4.3s`).
- Restraint is key: the antagonist shifts from deadpan stone face (`t=48.3s`) to wide artificial polite smile (`t=50.3s`, `"Oh, hi."`) and ends with a subtle chilling smirk (`t=100.8–104.3s`).

### 4.8 Subtitle Typography, Placement & Animation
- **Observed directly on frames (`rep_01`, `rep_02`, `rep_04`, `rep_05`, `rep_06`):**
  - **Container:** **Strictly NO background box**, pill, or strip.
  - **Style:** Bold rounded/geometric sans-serif, sentence-case (not all-caps), single warm golden-yellow fill (`~#E8BD30`–`#F4C83A`), crisp thick `#000000` outer stroke (`stroke before fill`) + soft drop shadow.
  - **Chunk size:** Ultra-short **2–4 word phrases**, almost always **1 single line** (`dates garage,`, `He rips off`, `He snaps a`, `just like Dexter,`, `He wanted`).
  - **Placement:** Measured yellow caption band **`y = 76.5%–79.4%`** (`~1469–1524 px` at `1080×1920`, keeping `~396 px` bottom margin clear of YouTube Shorts UI!).
  - **Animation:** Soft opacity fade-in/fade-out per phrase (`adaptive_shots_sheet #10`, `#15` show partial alpha mid-transition); **no** word-by-word color karaoke highlight and **no** bouncy zoom per word.
  - **Observed defect to avoid:** Minor typo `"dates garage,"` (missing apostrophe at `t=2.14s`).

### 4.9 Audio, Loudness & Sound Design (Measured)
- **Loudness (`ffmpeg ebur128`):** Integrated **`-17.2 LUFS`**, LRA **`6.2 LU`**, True Peak **`-0.9 dBFS`**, mean **`-20.0 dB`**.
- **Spectral balance:** Sub (`20–120 Hz`) **`17.9%`**, Low (`120–350 Hz`) **`42.8%`**, Mid (`350–3500 Hz`) **`36.1%`**, High (`>3500 Hz`) **`3.2%`** — warm, weighty, non-fatiguing baritone profile (pitch est. `~122.5 Hz`).
- **Music & SFX (`rea-video` signal analysis — unconfirmed without stem separation):**
  - Music bed detected across `~26%` prominent sections (`~126 BPM` / half-time `63 BPM`, `F major`, section shifts around `21.5s, 38.5s, 55.5s, 79.0s`), running continuously across cuts (`4.5 dB` delta at cuts vs `3.8 dB` within shots).
  - **`0` hard digital silence gaps** (`-32 dB >= 0.25 s`): room tone / ambient bed bridges every vocal pause!
  - `28` unconfirmed transient SFX candidates (mostly `whoosh`, `pop`, `ding`, `hit`, with `3` aligned closely on cuts at `77.76s, 78.92s, 97.66s`).
- **Vocal pacing (`faster-whisper-small`, English):** `308` words in `107.2 s` = **`172.4 WPM` (`2.87 words/s`)**, with **`28` spoken pauses `>= 0.45 s`** (longest **`0.90 s`** at `50.48–51.38 s` right after `"Oh, hi."`!).

### 4.10 Story Pacing, Hook, Escalation, Twist & Payoff
- **0.0–6.4 s — Hook (Second-person visceral immersion):** Opens with `"Imagine walking into..."` and escalates straight into ambush + weapon within 6 seconds (zero intro/preamble).
- **6.8–35.3 s — Act 1 (Mini-arc: Capture → Fight → False Escape → Escape):** Includes a double-beat fake-out (`"He's out!"` @ `26.3s` → dragged back @ `28.1s` → escapes @ `34.8s`).
- **35.3–40.1 s — Mid-story Pivot:** Silence/embarrassment leaves the danger active (`"One week later..."`).
- **40.1–75.6 s — Act 2 (Dramatic Irony & Dread):** Victim 2 arrives early; killer's chilling friendly lie (`"Oh, hi."`, `0.90s` pause); clue planted (`phone photo to friend` @ `60.0s`); tragic return (`garage door closes` @ `74.3s`).
- **76.1–96.2 s — Act 3 (Investigation & Reveal):** Friend's photo solves the case; laptop confession script connects Victim 1 & Victim 2.
- **96.8–106.8 s — Payoff (Ironic Mic-Drop, ZERO CTA):** No "like/subscribe." Closes on poetic dark irony while the camera pulls back to a lonely wide of the cell.

---

## 5. Timestamped Shot Breakdown (Cross-Checked: `rea-video` 19 cuts vs. Adaptive 23 cuts)

> Note: Long shots marked `[continuous / multi-beat]` contain smooth 3D camera glides or subtle internal transitions seen in [reference_01_dense_2s_sheet.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_01/reference_01_dense_2s_sheet.jpg).

| Adaptive # | Time (s) | Dur (s) | Visual Action & Framing (Observed) | Transition / Camera Move | Story Beat |
| :-: | :--- | :-: | :--- | :--- | :--- |
| `01` | `0.0–12.2` | `12.2` | `[multi-beat]` Garage entry MS → ambush & electric zap (`4.3s`) → low POV gun barrel CU (`6.3s`) → overhead tarp (`8.3s`) → taped face CU (`10.3s`) | Smooth glides + rapid internal cuts/whips | Cold-open hook & capture |
| `02` | `12.2–14.4` | `2.3` | Behind attacker holding taser/gun over victim on tarp (high OTS) | Slow push-in | Helplessness |
| `03` | `14.4–16.7` | `2.3` | Tight CU duct-taped eyes, sweat bead, clenched jaw | Push-in | Inner resolve |
| `04` | `16.7–21.0` | `4.3` | Rips off tape (`17.2s`) → side two-shot grab plastic gun (`18.3s`) → front CU (`20.3s`) | Hard cut / dynamic follow | Discovery ("plastic") |
| `05` | `21.0–24.9` | `3.9` | Side brawl inside garage, punching attacker back | Dynamic glide | Fight back |
| `06` | `24.9–26.9` | `2.0` | Low ground-level front shot crawling under garage door slit | Low push-in | False victory ("He's out!") |
| `07` | `26.9–28.9` | `1.9` | Stands briefly smiling/exhausted outside before legs collapse | Quick cut / tilt | Reversal |
| `08` | `28.9–38.0` | `9.1` | `[multi-beat]` Dragged back (`30.3s`) → second fight (`32.3s`) → red car escape (`34.3s`) → driving away (`36.3s`) | Continuous + fast internal cuts | Escape & silence |
| `09` | `38.0–42.0` | `4.0` | Twilight garage wide (`38.3s`) → masked figure centered (`40.3s`) | Push-in | Pivot ("One week later") |
| `10` | `42.0–47.5` | `5.5` | Victim 2 smiling at phone (`42.3s`) → OTS garage doorway with killer unprepared (`44.3–46.3s`) | Smooth glide | New target arrives early |
| `11` | `47.5–58.7` | `11.3` | `[multi-beat]` Killer unmasked deadpan → fake smile `"Oh, hi."` (`50.3s`) → OTS conversation (`52–54s`) → Victim 2 walks to car (`56.3s`) → uneasy MS (`58.3s`) | Slow orbit + cuts | Chilling lie & suspicion |
| `12` | `58.7–61.0` | `2.3` | OTS behind Victim 2 snapping flash photo of glowing garage | Subtle push + flash | Clue planted |
| `13` | `61.0–64.5` | `3.5` | Rack-focus friend receiving photo on flip-phone (`62.3s`) → phone screen CU (`64.3s`) | Blur / zoom transition | Foreshadowing safety net |
| `14` | `64.5–75.7` | `11.3` | `[multi-beat]` Shakes head (`66.3s`) → phone buzzes (`68.3s`) → `"I'm here"` OTS (`70.3s`) → enters garage (`72.3s`) → closed door orange glow (`74.3s`) | Zoom + restrained handheld + wipe | Fatal return |
| `15` | `75.7–77.9` | `2.2` | Tight frontal CU worried friend looking at phone | Static / slight creep | Realization |
| `16` | `77.9–79.0` | `1.1` | Police desk two-shot under warm yellow lamp handing phone | Hard cut + SFX hit | Police report |
| `17` | `79.0–85.5` | `6.5` | `[multi-beat]` Police at open garage wide (`80.3s`) → antagonist arrested/frontal ECU (`82.3–83.6s`) → OTS blur (`84.3s`) | Smooth push → whip-pan (`1.2s`) | Villain reveal |
| `18` | `85.5–86.5` | `1.0` | Framed CRT monitor showing fictional killer portrait | Wipe (`0.2s`) | TV obsession motif |
| `19` | `86.5–87.7` | `1.2` | Police officer glancing toward screen | Smooth pan | Investigation link |
| `20` | `87.7–91.8` | `4.1` | Laptop open (`"SK Confession"`) (`88.3s`) → officer portrait (`90.3s`) | Smooth tilt/push | Evidence reveal |
| `21` | `91.8–97.0` | `5.3` | Survivor 1 at sunset window (`92.3s`) turns toward TV (`94.3s`) → holds phone (`96.3s`) | Smooth glide | Survivor callback |
| `22` | `97.0–97.5` | `0.5` | Tight insert of TV news broadcast (garbled ticker text) | Hard cut | Quick media flash |
| `23` | `97.5–107.2` | `9.7` | `[multi-beat]` Prison cell wide (`98.3s`) → side profile watching red TV (`100.8s`) → front ECU smirk (`102–104s`) → final lonely wide (`106.3s`) | Slow push → final pull-out | Ironic mic-drop payoff |

**Shot Count Summary:** `rea-video` detected **`19`** cuts (`avg 5.64 s`); dense 12-fps adaptive analysis detected **`23`** candidate shots (`median 3.92 s`, `mean 4.66 s`, `12.3 cuts/min`); counting seamless internal staging shifts seen in the 2-second sheet (`0–12.2s`, `28.9–38.0s`, `47.5–58.7s`, `64.5–75.7s`, `97.5–107.2s`), visually distinct camera setups total **`~36–40`** (`~2.7–3.0 s` per visual beat).
