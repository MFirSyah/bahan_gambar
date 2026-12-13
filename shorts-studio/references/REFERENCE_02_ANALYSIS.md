# Independent Style Analysis — `reference_02.mp4`

> **Analysis Mode:** 100% local & offline (zero cloud upload, zero external model downloads).  
> **Source File:** [reference_02.mp4](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/reference_02.mp4) (`SHA256[0:16]: B8438C0A135CE52C`, untouched)  
> **Tools Used:** `ffprobe`, `ffmpeg` (`ebur128`, `volumedetect`, `silencedetect`), `rea-video 0.1.0` (`--no-vlm --no-stems --no-asr --no-speakers --no-ocr --no-moments`), `watch.py` (`--engine local --no-whisper`), OpenCV `4.14.0` (~12 fps dense adaptive analysis + stroke-gated subtitle detector), cached local `faster-whisper-small` (`local_files_only=True`), and direct visual inspection.  
> **Ethical Note:** Technical study material only. Do **not** reproduce the creator's character designs, unique costumes, exact script, or identical scene sequences.

---

## 1. Technical Container & Provenance (Observed)

| Property | Measured Value |
| :--- | :--- |
| Resolution / Aspect | `1080 × 1920` (`9:16` vertical) |
| Frame Rate | `23.976 fps` (`24000/1001`, constant) |
| Duration | `80.33 s` video / `80.43 s` container (`1,928` frames header) |
| File Size / Bitrate | `35.08 MB` (`36,786,108` bytes) · `3.66 Mbps` total (`3.53 Mbps` video — highest bitrate of the 3 refs) |
| Video Codec / Color | `H.264 High`, `yuv420p`, `bt709` |
| Audio Codec | `AAC LC`, `44,100 Hz`, stereo (`2 ch`), `128 kbps` |
| Container Provenance | `ISO Media file produced by Google Inc.` (`Lavf62.3.100`, YouTube transcode; `aigc=None`) |

> **Important provenance caveat:** YouTube transcoding strips original creation metadata and sensor/renderer noise signatures. No authoring software tag or AIGC metadata is present.

---

## 2. Visual Deliverables & Links

- Dense 2-second overview sheet (`41` tiles, `1574×2202`, `735.5 KB`): [reference_02_dense_2s_sheet.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_02/reference_02_dense_2s_sheet.jpg)
- Adaptive candidate shots sheet (`23` tiles, `1302×1610`, `479.8 KB`): [reference_02_adaptive_shots_sheet.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_02/reference_02_adaptive_shots_sheet.jpg)
- `rea-video` storyboard (`17` tiles): [storyboard.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_02/rea/storyboard.jpg)
- `rea-video` audio/beat chart: [audio.png](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_02/rea/audio.png)
- `rea-video` compact pack: [VIDEO.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_02/rea/VIDEO.md) · [timeline.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_02/rea/video/timeline.md) · [sound.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_02/rea/video/sound.md)
- Watch local report: [watch_report.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_02/watch_report.md)
- Representative `540×960` frames inspected directly:
  - [rep_01_t001.61s.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_02/key_frames/rep_01_t001.61s.jpg) — royal throne room high wide, checkered tile floor & arched-window foliage gobos (`t=1.61s`)
  - [rep_02_t012.87s.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_02/key_frames/rep_02_t012.87s.jpg) — foreground golden-coin bokeh vignette framing king & heiress (`t=12.87s`, inspected via comparative sheet)
  - [rep_03_t028.14s.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_02/key_frames/rep_03_t028.14s.jpg) — vaulted palace gallery, volumetric diagonal sunbeams & contrasting character linework (`t=28.14s`)
  - [rep_04_t045.03s.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_02/key_frames/rep_04_t045.03s.jpg) — throne canopy painted weave, bold black gown pleats & canceled-wedding reaction (`t=45.03s`)
  - [rep_05_t062.72s.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_02/key_frames/rep_05_t062.72s.jpg) — middle-period solemn heiress portrait (`t=62.72s`, inspected via comparative sheet)
  - [rep_06_t075.59s.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_02/key_frames/rep_06_t075.59s.jpg) — aged deathbed portrait, warm bedside candle vs cool carved headboard & foreground/background DOF (`t=75.59s`)

---

## 3. Observed vs. Inferred Production Method

- **Observed directly in frames:**
  - Richly stylized **2D hand-inked editorial characters** placed inside **perspective-consistent painted 3D historical interiors and exteriors** (17th-century royal palace throne room, vaulted mirror/window gallery, snow-covered alpine fortress, iron-barred dungeon cell, candlelit library, snowy chateau facade, carved crimson-canopy bedchamber).
  - Consistent 3D light transport & atmospheric staging: warm golden sunlight passes through arched windows projecting tree-branch leaf gobos across the diagonal marble tile floor (`t=1.61s`); misty volumetric diagonal shafts bisect the vaulted gallery (`t=28.14s`); a single foreground candle illuminates a soot-darkened figure under wooden floor rafters (`t=54.3s`); warm bedside lamp spill paints the left edge of the pillow while the deep indigo carved headboard stays cool (`t=75.59s`).
  - Characters show **deliberate aging continuity** across decades (golden hair acquiring grey roots, forehead creases, under-eye lines, nasolabial folds on the heiress `t=74.3–75.6s`; full white hair & heavier jowls on the schemer from `t=59.7s` to `t=80.3s`).
  - No creator `Z` / wordmark logo was clearly observed in the inspected frames of `reference_02` (unlike `reference_01` and `reference_03`), though its art direction unmistakably belongs to the exact same visual family.
- **Inferred (NOT certain):**
  - `rea-video` pixel heuristics (run with `--no-vlm`) classified the video as `73.9% ai_video / 18.7% live_action / 7.4% cg_3d` at low confidence (`0.441`). Direct visual inspection contradicts live-action footage entirely (the `live_action` score was triggered by subtle handheld-like camera drift across painted textured backgrounds). The visual evidence supports a **hybrid 2D-illustration-in-3D-stage animation pipeline** (2D inked character rigs/layers inside lit 3D sets with painted brushstroke textures and composited volumetric haze/DOF). Exact authoring software cannot be confirmed from the transcoded MP4.

---

## 4. Visual Breakdown Across All Criteria

### 4.1 Visual Style & Character Construction
- **Observed:** High-contrast **editorial caricature / picture-book-for-adults aesthetic** pairing delicate aristocratic elegance with grotesque/craggy foil silhouettes:
  - *Protagonist (heiress):* Elongated swan-like neck, porcelain-pink skin, clean flat oval coral cheek blush, delicate minimal eyes, tall royal silhouette (`~6.0` head heights standing), voluminous yellow coiffure, pearl tiara, blue gown with braided gold trim, spotted ermine cloak (`t=1.61s, 28.14s, 45.03s`).
  - *Antagonist (schemer):* Shorter, stockier, round-shouldered silhouette (`t=28.14s`), prominent hooked nose, stippled stubble, crow's feet, receding/scraggly blonde hair (later white), heavy dark-green coat with dense hand-drawn crease hatching, large dark tricorne hat.
  - *Secondary figures:* Instantly legible silhouettes — Sun King with billowing pure-black curled wig and gold-sun cloak (`t=43.0–44.1s`), plump red-cheeked king in green robe, tall-wigged aristocratic court ladies (`t=16.3–18.3s`).
- **Linework contrast as character coding:** Clean, sparse, smooth lines communicate refinement/naivety (heiress), while dense jagged ink hatching and stippled wrinkles communicate grit, cunning, and moral decay (schemer).

### 4.2 2D-on-3D Composition & Environment Geometry
- **Observed:** Architectural environments feature grand vertical proportions tailored for `9:16` framing — towering blue throne canopies, soaring vaulted gallery ceilings, tall double doorways (`t=68.3s`), high alpine castle masonry (`t=48.3s`), and deep dark corridors (`t=75.7–78.3s`).
- **Painterly textures on planar 3D geometry:** Checkerboard tiles (`t=1.61s`), velvet canopy folds (`t=45.03s`), stone arches (`t=28.14s`), and carved wood bedposts (`t=75.59s`) rely on **soft painted brushstrokes** rather than hyper-detailed photorealistic PBR maps, allowing 2D characters to sit naturally in depth.
- **Inventive foreground-layer framing (Z-depth sandwich):**
  - Blurred mounds of shimmering **gold coins** framing bottom corners & masking the schemer (`t=10.3–14.3s`, adaptive `#02`).
  - Thick diagonal **iron prison bars** placed right in front of the lens (`t=50.3–52.3s`, `#13`).
  - Flickering **foreground wax candle** anchoring bottom-right (`t=54.3s`, `#14`).
  - Blurred **folded hands & dress lace** framing the bottom of the deathbed close-up (`t=75.59s`).

### 4.3 Cel-Shading & Ink Outlines
- **Observed:** Highest dark/ink pixel share (`gray < 38`) of all three references: median **`19.2%`** (driven by heavy dark wool coat, pure-black royal wig, dungeon shadows, dark final corridor, and graphic ink spotting).
- **Signature ink spotting:**
  - **Solid pure-black triangular/band occlusion strictly beneath the jaw/chin** (`t=28.14s, 45.03s, 75.59s`) — identical visual motif to `reference_01`.
  - **Bold solid-black vertical crease streaks** inside the heiress's royal blue gown pleats (`t=28.14s, 45.03s`), adding comic-book weight without muddy gradients.
  - Fine dark monoline character edges (`~2–3 px` at `1080` wide) vs **soft or absent dark outlines on 3D architecture** (`t=1.61s, 28.14s, 75.59s`), ensuring unmistakable figure-ground separation.

### 4.4 Lighting & Color Palette (Measured)
- **Overall brightness:** Moody low-key court chiaroscuro with the **widest highlight peak** of all three references — median luma **`0.329`** (`p5 = 0.086`, **`p95 = 0.769`**), saturation `median = 0.494` (`p90 = 0.690`). Shadows remain lifted dark slate-indigo (`#0F181F`–`#384264`), never flat digital void.
- **Dominant signature contrast:** **Candlelight / sunlight amber-gold + rose skin tones vs. deep royal slate-indigo shadows.**
- **8-cluster K-means dominant palette (`dense_metrics.json`):**

| Swatch | Role | Area % |
| :--- | :--- | :-: |
| `#0F181F` | Deep blue-black corridors, coats, ink spotting | `24.3%` |
| `#384264` | Cool vaulted stone shadow base & night interiors | `23.9%` |
| `#DE9798` | Warm rose skin tones & sunlit peach reflections | `12.2%` |
| `#816B7B` | Dusty mauve/plum atmospheric haze transitions | `11.2%` |
| `#CE9E3F` | Royal gold trim, throne, coins & warm sunbeams | `8.7%` |
| `#734B2B` | Warm bronze, dark wood, library shelves & dungeon glow | `8.0%` |
| `#D5C4D6` | Ermine cape highlights, pearls, snow & bright mist | `6.7%` |
| `#3E60AF` | Royal cobalt velvet canopy & protagonist gown | `5.0%` |

- **Lighting shifts by story beat:**
  - `0–16 s` (Throne & Wealth): Cool checkered marble pierced by warm diagonal arched-window foliage gobos; glittering gold coin speculars (`t=10.3–14.3s`).
  - `20–38 s` (Courtship in Gallery): Soft romantic **peach-gold volumetric mist** cutting through blue arches (`t=28.14s`) + soft chandelier bokeh.
  - `38.6–46 s` (Rejection): Punchy saturated cobalt/crimson/gold throne-room confrontation (`t=43.0–45.0s`).
  - `46–54.7 s` (Imprisonment): Cold alpine twilight (`t=48.3s`) → icy blue prison cell (`t=50.3–52.3s`) → eerie **single-candle horror chiaroscuro** (`t=54.3s`).
  - `58.6–59.7 s` (Luminescence Shock — `1.08 s`): Sudden **stark bright white snow-covered chateau facade** (`#16`), acting as a sharp visual palate cleanser between dungeon darkness and the final act!
  - `68.3–80.3 s` (Expulsion & Deathbed): Tall backlit doorway (`t=68.3s`) → warm candle beside crimson canopy (`t=70.3s`) → near-black corridor knocking hand (`t=71.0–72.4s`) → quiet candle-kissed blue deathbed (`t=75.6s`) → cold, lonely dark corridor beam (`t=76.3–80.3s`).

### 4.5 Depth of Field (Observed)
- **Heavier, more theatrical shallow DOF** than `reference_01`, used on **both** foreground occlusion layers and deep backgrounds:
  - *Foreground blur:* gold coin mounds (`t=10.3–14.3s`), schemer's shoulder/hat (`t=20.4s`, `t=34.3s`), prison bars (`t=50.3s`), foreground wax candle flame (`t=54.3s`), heiress's folded hands (`t=75.59s`).
  - *Background blur:* vaulted gallery chandelier & far arch (`t=28.14s`), carved bed headboard (`t=75.59s`), blurry court spectators (`t=34.3s`).
  - *Sharp establishing frames:* throne room wide (`t=1.61s`), alpine cliff fortress (`t=48.3s`), snow chateau exterior (`t=58.6s`), expulsion hall wide (`t=66.3s`).

### 4.6 Camera Framing, Movement & Optical Flow
- **Measured motion (`68×120` Farneback flow every 2 frames):** **Highest continuous movement of all three references!** Median **`1.237 px/2f`**, `p90 = 3.850 px/2f`, `max = 5.913 px/2f`, near-static frames (`<0.08 px`) only **`0.5%`** — virtually zero frozen moments in the entire 80-second film.
- **Shot-Director taxonomy observed:**
  - *Gliding parallax tracking* through foreground coin piles (`t=10–15s`) and past tall palace columns/gallery windows (`t=24–32s`).
  - *High-angle diagonal wide* establishing social hierarchy & floor geometry (`t=1.61s`, `t=42.3s`).
  - *Symmetrical centered power portraits* for the Sun King (`t=43.0–44.1s`) and the heiress (`t=22.3s`, `t=62.7s`).
  - *Extreme radial zoom-blur shock hit* on the arrest beat (`t=46.3s`, `"A year later,"`).
  - *Over-the-shoulder (OTS) eavesdropping* (`t=20.4s`, `t=34.3s`, `t=38.6s`, `t=58.3s`, `t=71.5s` knocking hand).
  - *Blur & zoom micro-transitions* (`rea-video` flags `blur 0.2–0.3s` at `20.4s, 53.4s, 69.3s, 70.9s` and `zoom 0.2–0.5s` at `49.4s, 54.7s, 58.6s, 72.4s, 75.8s`).
  - *Slow restrained pull-back / static-corridor isolation* during expulsion crawl (`t=64.3→66.3s`) and closing lonely hallway (`t=76.3→78.3s`).

### 4.7 Character Expressions & Idle Motion
- **Observed:** Subtle, theatrical acting anchored by **eyes, mouth arcs, and posture** rather than frantic slapstick:
  - *Heiress emotional arc:* Proud aloof upturned chin (`t=1.61s`) → guarded curiosity (`t=22.3s`) → joyful laugh (`t=24.3s`) → blushing devotion (`t=30.3s, 38.3s`) → stunned blank stare (`t=45.0s`) → quiet determination over legal maps (`t=56.3s`) → hardened disillusionment (`t=62.7s`) → dignified peace with closed eyes, then calm final gaze (`t=74.3–75.6s`).
  - *Schemer arc:* Smug side-eye (`t=6.3s`) → feigned attentive warmth (`t=28.1s`) → cold indifference (`t=32.3s`) → wide grotesque radial-blur horror on arrest (`t=46.3s`) → eerie wide white grin in dark crawlspace (`t=54.3s`) → pathetic hunched crawling (`t=64.3–66.3s`) → hollowed, regretful heavy-lidded gaze (`t=80.3s`).

### 4.8 Subtitle Typography, Placement & Animation
- **Observed directly on frames (`rep_01`, `rep_03`, `rep_04`, `rep_06`):**
  - **Container:** **Strictly NO background box**, pill, panel, or strip.
  - **Style:** Identical template to `reference_01` — bold rounded/geometric sans-serif, sentence-case, single warm golden-yellow fill (measured stroke-gated median **`#DBAF0C`**, bright core `~#E8BD30–#F4C83A`), crisp thick `#000000` outer stroke (`stroke before fill`) + soft drop shadow.
  - **Chunk size:** **2–4 word phrases, 1 single line** (`princes and kings,`, `gave her advice`, `before the wedding.`, `He walked away`).
  - **Placement (corrected measurement):** Raw unmasked HSV yellow scan reported `y = 0.500–0.819` because the heiress's bright yellow hair & dress braid overlap the frame center. Restricting to `y ∈ [0.70, 0.86]` with adjacent dark-outline gating (`n=33` sampled frames) yields exact band **`y = 1498–1559 px` (`78.0%–81.2%`)**, glyph height **`61 px`**, bottom margin **`361 px`** (just above our studio's `>= 360 px` safe zone).
  - **Animation:** Soft opacity fade-in/fade-out per phrase (visible mid-fade in `adaptive #07 "front of her,"` and `#22 "never opened."`); **no** word-by-word karaoke color highlight.
  - **Readability note:** Even when golden-yellow captions cross golden hair or yellow gown braids (`rep_03`, `rep_04`), the **thick black outer stroke preserves instant legibility** — proving why `stroke before fill` is mandatory for no-box subtitles!

### 4.9 Audio, Loudness & Sound Design (Measured)
- **Loudness (`ffmpeg ebur128`):** Integrated **`-17.4 LUFS`**, LRA **`3.7 LU`** (very tight, polished cinematic compression), True Peak **`-1.1 dBFS`**, mean **`-20.0 dB`**.
- **Spectral balance:** Sub (`20–120 Hz`) **`18.3%`**, Low (`120–350 Hz`) **`47.0%`** (**65.3% total below 350 Hz — warmest, deepest baritone/score profile of the 3 references**), Mid (`350–3500 Hz`) **`32.2%`**, High (`>3500 Hz`) **`2.5%`**.
- **Music & SFX (`rea-video` signal analysis — unconfirmed without stem separation):**
  - Continuous background audio bed runs smoothly across cuts (`5.4 dB` change at cuts vs `4.0 dB` within shots).
  - **`0` hard digital silence gaps** (`-32 dB >= 0.25 s`) across the entire `80.4 s` runtime.
  - `28` unconfirmed transient SFX candidates (`whoosh`, `ding`, `pop`), with **`2` tightly synchronized to cuts** (`58.77 s` whoosh on the stark snow-chateau cut; `70.76 s` pop on the deathbed-to-knocking-door transition).
- **Vocal pacing (`faster-whisper-small`, English, `prob=0.998`):** **`210` words** in `80.39 s` = **`156.7 WPM` (`2.61 words/s` — slowest, most stately/theatrical cadence of all 3 refs!)**, with **`15` spoken pauses `>= 0.45 s`** (longest **`0.74 s`** around `69.34 s` right after `"then banned him forever."` before the deathbed coda). *(Note: ASR rendered the French surname "Lauzun" phonetically as `"Lozun"`.)*

### 4.10 Story Pacing, Hook, Escalation, Twist & Payoff
- **0.0–6.1 s — Hook (Paradoxical Irony):** Contrasts immense royal status (*turning down princes and kings*) against an inexplicable, reckless act (*handing a scrap of paper to a penniless manipulator*). Immediate curiosity gap with zero preamble.
- **6.4–12.5 s — Setup / Stakes:** Establishes age, wealth, and royal proximity (`"richest heiress and the king's cousin"`).
- **13.0–35.7 s — Antagonist Tactic (Psychological Manipulation Beat):** Explains *how* the trap works — push-pull cruelty, posing as an `"honest friend"`, ignoring her while charming rivals. (Strong template for psychological mystery storytelling!)
- **36.2–48.9 s — Proposal & Double Reversal:** Triumph (`king said yes`) → sudden loss (`canceled three days before wedding`) → shock escalation (`locked in alpine prison a year later`).
- **48.9–62.0 s — Dark Interlude & Sacrifice:** Quick rhetorical question hook (`"His crime?"` @ `~50 s`), haunting dungeon imagery, 10-year devotion trading royal lands to free him.
- **62.3–69.3 s — Betrayal & Cathartic Expulsion:** Immediate ingratitude (`gambled, cheated`) → sharp humiliation (`crawl the castle hall on his knees`) → permanent banishment, followed by a **`0.74 s` silence beat**.
- **70.1–79.8 s — Poetic Coda & Parallel Antithesis Payoff (ZERO CTA):** Deathbed knock → closed door → crisp mirror-structure closing line (`"He walked away with a castle. She walked away from him."`). No subscribe/like CTA.

---

## 5. Timestamped Shot Breakdown (Cross-Checked: `rea-video` 17 cuts vs. Adaptive 23 cuts)

> Note: Long adaptive shots marked `[multi-beat]` contain smooth 3D glides or seamless internal staging transitions visible in [reference_02_dense_2s_sheet.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_02/reference_02_dense_2s_sheet.jpg).

| Adaptive # | Time (s) | Dur (s) | Visual Action & Framing (Observed) | Transition / Camera Move | Story Beat |
| :-: | :--- | :-: | :--- | :--- | :--- |
| `01` | `0.0–6.7` | `6.67` | `[multi-beat]` Aloof heiress CU (`0.3s`) → high wide throne room passing kneeling suitors (`1.6–2.3s`) → ECU hand passing paper scrap (`4.3s`) → schemer smirk CU (`6.3s`) | Smooth gliding multi-beat hook | Paradoxical hook |
| `02` | `6.7–16.0` | `9.34` | `[multi-beat]` Heiress smiling ECU (`8.3s`) → king & heiress behind bokeh gold-coin mounds (`10.3–12.9s`) → schemer rising behind towering coin pile (`14.3s`) | Foreground parallax glide | Wealth & motive setup |
| `03` | `16.0–20.4` | `4.42` | Side two-shot schemer flirting with tall-wigged noblewoman (`16.3–18.3s`) → brooding schemer CU (`20.3s`) | Smooth push-in | "Cruel player" trait |
| `04` | `20.4–21.0` | `0.58` | Dark OTS behind schemer's tricorne looking down glowing vaulted gallery | Blur transition (`0.2s`) | Stalking pivot |
| `05` | `21.0–24.4` | `3.34` | Symmetrical MS heiress in tiara looking gently forward (`22.3s`) | Subtle handheld drift | Target framed |
| `06` | `24.4–32.4` | `8.01` | `[multi-beat]` Laughing together (`24.3s`) → talking from rear (`26.3s`) → vaulted gallery profile conversation (`28.1s`) → blushing heiress hand-to-face (`30.3s`) | Slow gallery glide / soft drift | "Honest friend" tactic |
| `07` | `32.4–38.6` | `6.26` | `[multi-beat]` Schemer coldly ignoring (`32.3s`) → blurred OTS charming rival court women (`34.3–36.3s`) → beaming heiress CU (`38.3s`) | Rack-focus parallax + cuts | Jealousy trap works |
| `08` | `38.6–41.5` | `2.84` | Low/mid OTS past kneeling couple toward Sun King seated on gold throne (`40.3s`) | Smooth push-in | Proposal & approval |
| `09` | `41.5–43.0` | `1.59` | High diagonal wide of court wedding gown & angry courtiers gesturing (`42.3s`) | Hard cut | Court revolt |
| `10` | `43.0–44.1` | `1.08` | Symmetrical tight CU frowning Sun King in black wig & gold-sun robe | Hard cut punch-in | Royal decree reversal |
| `11` | `44.1–46.0` | `1.92` | King descending steps (`44.3s`) → two-shot stunned heiress & schemer holding letter (`45.0s`) | Smooth move | Wedding canceled |
| `12` | `46.0–49.5` | `3.42` | `[multi-beat]` Grotesque horrified face with radial zoom blur (`46.3s`) → wide twilight alpine fortress with glowing gate (`48.3s`) | Radial zoom hit → cut | Arrest & exile |
| `13` | `49.5–53.4` | `3.92` | Blurred diagonal iron cell bars over seated prisoner (`50.3s`) → deeper barred cell angle w/ court figure (`52.3s`) | Zoom (`0.5s`) + handheld drift | "His crime?" dungeon |
| `14` | `53.4–54.7` | `1.33` | Soot-blackened figure with bright white grin emerging under rafters beside single foreground candle (`54.3s`) | Blur transition | Eerie prison tunnel beat |
| `15` | `54.7–58.6` | `3.92` | Heiress studying maps/deeds at candlelit library table (`56.3s`) → OTS shoulder (`58.3s`) | Zoom transition (`0.2s`) | 10-year fight |
| `16` | `58.6–59.7` | `1.08` | Stark bright **snow-covered royal chateau exterior** in crisp sunlight | Zoom (`0.5s`) + whoosh SFX (`58.77s`) | Luminance shock ("trading lands") |
| `17` | `59.7–63.6` | `3.92` | Aged white-haired schemer strolling flanked by two young women (`60.3s`) → solemn aging heiress portrait (`62.7s`) | Hard cut | Release & betrayal |
| `18` | `63.6–68.3` | `4.67` | Heiress pointing him out while aged schemer kneels begging (`64.3s`) → wider hall as he crawls (`66.3s`) | Slow pull-back | Expulsion & crawl |
| `19` | `68.3–69.3` | `1.00` | Tall backlit palace double doorway; heiress exits framed in gold light (`68.3s`) | Smooth glide | "Banned him forever" + `0.74s` pause |
| `20` | `69.3–71.0` | `1.67` | Wide moody crimson-canopy bedchamber lit by single warm bedside candle (`70.3s`) | Blur transition (`0.3s`) | Deathbed transition |
| `21` | `71.0–72.4` | `1.42` | Dark near-silhouette corridor OTS: aged schemer's fist knocking on closed wooden door (`71.5–72.3s`) | Blur (`0.3s`) + pop SFX (`70.76s`) | Knocking for fortune |
| `22` | `72.4–75.7` | `3.25` | Tight deathbed CU: aged heiress peaceful eyes closed (`74.3s`) → calm solemn eyes open (`75.6s`) | Zoom (`0.2s`) + subtle creep | "The door never opened." |
| `23` | `75.7–80.4` | `4.75` | `[multi-beat]` Lonely dark corridor tiny silhouette in diagonal blue light (`76.3–78.3s`) → final hollowed schemer CU (`80.3s`) | Zoom (`0.5s`) + slight drift | Antithesis mic-drop payoff |

**Shot Count Summary:** `rea-video` detected **`17`** cuts (`avg 4.73 s`); dense 12-fps adaptive analysis detected **`23`** candidate shots (`median 3.34 s`, `mean 3.50 s`, **`16.4 cuts/min`**); counting seamless internal staging transitions inside `#01, #02, #06, #07, #12, #23`, visually distinct camera setups total **`~38–41`** (`~2.0–2.1 s` per visual beat).
