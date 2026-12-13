# Independent Style Analysis — `reference_03.mp4`

> **Analysis Mode:** 100% local & offline (zero cloud upload, zero external model downloads).  
> **Source File:** [reference_03.mp4](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/reference_03.mp4) (`SHA256[0:16]: EEEB0E60FAD9C19D`, untouched)  
> **Tools Used:** `ffprobe`, `ffmpeg` (`ebur128`, `volumedetect`, `silencedetect`), `rea-video 0.1.0` (`--no-vlm --no-stems --no-asr --no-speakers --no-ocr --no-moments`), `watch.py` (`--engine local --no-whisper`), OpenCV `4.14.0` (~12 fps dense adaptive analysis + stroke-gated subtitle detector), cached local `faster-whisper-small` (`local_files_only=True`), and direct visual inspection.  
> **Ethical Note:** Technical study material only. Do **not** reproduce the creator's character designs, unique costumes, `"Zelva"` wordmark, exact script, or identical scene sequences.

---

## 1. Technical Container & Provenance (Observed)

| Property | Measured Value |
| :--- | :--- |
| Resolution / Aspect | `1080 × 1920` (`9:16` vertical) |
| Frame Rate | `24.000 fps` (`24/1`, exact integer — vs `23.976` in Refs 01 & 02) |
| Duration | `82.04 s` video / `82.15 s` container (`1,972` frames header) |
| File Size / Bitrate | `27.91 MB` (`29,268,710` bytes) · `2.85 Mbps` total (`2.72 Mbps` video) |
| Video Codec / Color | `H.264 High`, `yuv420p`, `bt709` |
| Audio Codec | `AAC LC`, `44,100 Hz`, stereo (`2 ch`), `128 kbps` |
| Container Provenance | `ISO Media file produced by Google Inc.` (`Lavf62.3.100`, YouTube transcode; `aigc=None`) |

> **Decode & provenance note:** OpenCV emitted benign `[h264] mmco: unref short failure` messages during random-access B-frame seeks; direct visual inspection of all sheets and extracted frames confirmed **zero corrupted tiles**. YouTube re-encoding strips authoring metadata and noise fingerprints; no software or AIGC tag is present.

---

## 2. Visual Deliverables & Links

- Dense 2-second overview sheet (`41` tiles, `1574×2202`, `715.6 KB`): [reference_03_dense_2s_sheet.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_03/reference_03_dense_2s_sheet.jpg)
- Adaptive candidate shots sheet (`36` tiles, `1518×2412`, `749.1 KB`): [reference_03_adaptive_shots_sheet.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_03/reference_03_adaptive_shots_sheet.jpg)
- `rea-video` storyboard (`29` tiles): [storyboard.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_03/rea/storyboard.jpg)
- `rea-video` audio/beat chart: [audio.png](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_03/rea/audio.png)
- `rea-video` compact pack: [VIDEO.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_03/rea/VIDEO.md) · [timeline.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_03/rea/video/timeline.md) · [sound.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_03/rea/video/sound.md)
- Watch local report: [watch_report.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_03/watch_report.md)
- All six representative `540×960` frames inspected directly:
  - [rep_01_t001.64s.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_03/key_frames/rep_01_t001.64s.jpg) — train-window leap cold open, glass-shard depth layers, handcuffs & warm orange hair-rim bloom (`t=1.64s`)
  - [rep_02_t013.15s.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_03/key_frames/rep_02_t013.15s.jpg) — 2D inked handshake insert over shallow-DOF checkered lobby & chandelier bokeh (`t=13.15s`)
  - [rep_03_t028.76s.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_03/key_frames/rep_03_t028.76s.jpg) — mid-whip-pan directional motion-blur transition + `"Now Frank"` subtitle caught mid-fade (`t=28.76s`)
  - [rep_04_t046.01s.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_03/key_frames/rep_04_t046.01s.jpg) — high-angle 3D Florida cafe diorama, octagonal tile floor & glowing diagonal sunlit doorway spill (`t=46.01s`)
  - [rep_05_t064.09s.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_03/key_frames/rep_05_t064.09s.jpg) — high-angle hillside tackle, low-poly faceted cool/warm cel-shaded rocks & flying dirt debris (`t=64.09s`)
  - [rep_06_t077.24s.jpg](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/analysis/reference_03/key_frames/rep_06_t077.24s.jpg) — tight red `"WANTED"` poster push-in revealing unreadable faux/garbled fine-print text (`t=77.24s`)

---

## 3. Observed vs. Inferred Production Method

- **Observed directly in frames:**
  - Bold **2D caricature-illustrated characters** (clean monoline ink outlines, flat cel fills, playful comic hair textures & minimal tick-mark shading) composited inside **painted 3D architectural and outdoor sets** (passenger train car, vaulted 1919 bank lobby, brick police station, desert mesa, indigo night street, Florida cafe interior/exterior, dusty Texas rail embankment, detective mugshot wall, barred prison cell).
  - Consistent 3D light behavior: glowing doorway sunlight streaks diagonally across blue-white cafe floor tiles casting matching dark shadows under chairs and characters (`t=46.01s`); low-poly hillside rocks show crisp dual-tone warm-peach lit planes vs cool slate-blue shaded planes (`t=64.09s`); warm orange backlight blooms across the edge of the thief's black curly hair (`t=1.64s`); horizontal sunset shafts stripe the blue mugshot wall (`t=72.3–76.3s`).
  - **Prop text quality contrast:** Large hero graphics are sharp and readable (`"Dallas Texas / 1919"` title card `t=4.2–6.0s`, `"POLICE"` plaque `t=26.3s`, `"WELCOME TO TEXAS"` sign `t=68.3s`, `"WANTED"` header `t=76.3s`, `"C. R. B."` train lettering `t=0.3–1.64s`). By contrast, tight close-up fine print on the red wanted poster (`rep_06_t077.24s.jpg`) displays **unreadable faux/garbled pseudo-letters** — echoing `reference_01`'s TV ticker (`t=97.0s`).
  - **Creator brand mark observed (MUST NEVER BE COPIED):** `"Zelva"` wordmark printed prominently on the cowboy's orange leather vest pocket (`t=8.3s, 24.3s, 34.3s, 36.3s, 70.3s, 76.3s`).
- **Inferred (NOT certain):**
  - `rea-video` pixel heuristics (run with `--no-vlm`) labeled `53.9% ai_video / 37.4% cg_3d / 8.6% live_action` at low confidence (`0.391`). Direct visual inspection proves zero live-action footage; evidence strongly supports a **hybrid 2D-illustration-in-3D-stage animation pipeline** (possibly with stylized placeholder texture art or selective AI-assisted plate elements such as the wanted-poster fine print). Exact authoring software cannot be confirmed from the transcoded MP4.

---

## 4. Visual Breakdown Across All Criteria

### 4.1 Visual Style & Character Construction
- **Observed:** The **broadest, boldest, most graphic shape-language** of all three references — pushing closer to *editorial adventure-comic caricature* while remaining firmly in the same studio family:
  - *Protagonist (cowboy):* Huge rectangular broad-shouldered torso, thick hairy forearms (short vertical pen ticks, `rep_02`, `rep_04`), tiny legs and miniature hat perched on a tall sculpted blonde pompadour, bright red bandana, orange vest over denim shirt, warm rosy nose/cheeks.
  - *Antagonist (con man):* Tall, narrow, pinched vertical silhouette — crisp grey pinstripe suit with gold cufflink (`rep_02`), oversized curled handlebar mustache with white spiral detail lines, giant billowing black curly hair cloud speckled with tiny white/grey star-like ink/texture dots (`rep_01`, `rep_04`).
  - *Visual storytelling through proportion (`rep_02_t013.15s.jpg`):* A single close-up handshake contrasts a giant sunburned hairy farmer hand against a slim manicured pinstriped wrist — communicating gullible honesty vs. slick deception instantaneously.
  - *Secondary figures:* Heavy-set red-faced dismissive police officer (`t=28.3s`), diverse cafe patrons with rounded silhouettes (`t=46.01s, 48.3s`), slim cowboy son in wide-brim hat (`t=54.3–56.3s`).

### 4.2 2D-on-3D Composition & Environment Geometry
- **Observed:** Clean, playful, low-poly painted 3D stages with strong **geometric floor patterns** (`diagonal checkered bank lobby`, `blue-white octagonal Florida cafe tiles`) that give immediate perspective depth cues in `9:16` framing.
- Outdoor environments (`rep_05_t064.09s.jpg`) combine large painterly brushed ground slopes with **low-poly faceted 3D rocks**, flat-cardboard wooden signposts, and 3D-scattered orange dirt/glass-shard triangle particles (`rep_01`, `rep_05`) — highly transferable to Three.js / React Three Fiber!
- **Standout architectural staging:** High-angle diorama framing inside the Florida cafe (`rep_04_t046.01s.jpg`) and a bold **90° top-down bird's-eye overhead shot** (`adaptive #25`, `48.4–49.7s`) flatten the room into a graphic checkerboard stage.

### 4.3 Cel-Shading & Ink Outlines
- **Observed:** **Lowest dark/ink pixel share (`gray < 38`) of all three references: median `4.8%`** (nearly 4× lower than `reference_02`'s `19.2%` and 2.5× lower than `reference_01`'s `12.3%`).
- Fine, clean dark-brown/charcoal monoline outlines (`~2–3 px` @ `1080` wide, softer `#1D1E20` ink tone rather than heavy black shadows) surround 2D characters and hero foreground inserts (`rep_02`).
- **World geometry carries almost ZERO dark ink outlines** (`rep_04` cafe walls, `rep_05` painted grass & faceted rocks), letting soft warm/cool cel-plane color shifts separate walls, ceilings, and props while keeping characters popping sharply forward.
- Crisp warm top-edge rim highlights wrap thumbs, hair silhouettes, and shoulders (`rep_01`, `rep_02`, `rep_04`).

### 4.4 Lighting & Color Palette (Measured)
- **Overall brightness:** **Brightest, warmest, airiest** of all three references — median luma **`0.388`**, lifted soft shadow floor **`p5 = 0.153`** (more than double `ref01`'s `0.069`!), highlight `p95 = 0.694`, moderated saturation `median = 0.455` (`p90 = 0.631`).
- **Still uses the shared channel anchor:** Even in a sunny Western adventure, **`38.5%`** of the palette remains **cool slate-indigo blue (`#5A648A` + `#2D4876`)**, balanced against **`43.2%`** **warm terracotta / coral / peach / cream**!
- **8-cluster K-means dominant palette (`dense_metrics.json`):**

| Swatch | Role | Area % |
| :--- | :--- | :-: |
| `#5A648A` | Cool mid slate-blue interior walls & shade | `19.3%` |
| `#2D4876` | Deep denim/indigo cafe, police & prison blues | `19.2%` |
| `#BF6A50` | Warm terracotta leather vest, brick & dusty earth | `14.0%` |
| `#794941` | Warm mahogany/umbrage shadows & suitcase wood | `11.4%` |
| `#1D1E20` | Soft charcoal ink outlines & con man's hair | `11.3%` |
| `#E19175` | Warm coral/peach skin, sunlit grass & sky | `10.6%` |
| `#EBCEBA` | Bright warm cream sunlight pools, shirts & window glare | `7.2%` |
| `#9B90A8` | Muted lavender-grey pinstripe suit & dusty haze | `6.9%` |

- **Environment-matched character grading during travel montage (`33.7–38.8 s`):** When the background snaps from sunny desert (`#18`) to indigo night town (`#19`), the cowboy's skin, vest, and denim shirt **re-tint dark & cool** to stay unified with the night ambient light!
- **Color punch beat (`t=77.24s`):** Deep monochrome crimson push-in on the `"WANTED"` poster (`rep_06`) punctuates the transition from sunset detective office to cold blue prison bars (`t=78.3–80.3s`).

### 4.5 Depth of Field (Observed)
- **Selective shallow DOF** concentrated on tight foreground inserts and action beats:
  - *Heavy background bokeh:* Handshake close-up over blurred checkered marble & circular chandelier bokeh (`rep_02_t013.15s.jpg`); flying train window leap (`rep_01_t001.64s.jpg`); cash sacks (`t=16.3s`); cocking revolver (`t=32.3s`).
  - *Sharp diorama/action wides:* Cafe brawl (`rep_04_t046.01s.jpg`), bird's-eye tackle (`adaptive #25`), hillside landing (`rep_05_t064.09s.jpg`), mugshot office wall (`t=76.3s`), exterior street gun standoff (`t=56.3s`).

### 4.6 Camera Framing, Movement & Optical Flow
- **Measured motion (`68×120` Farneback flow every 2 frames):** Median **`0.949 px/2f`** (lowest continuous drift), `p90 = 3.471 px/2f`, `max = 5.512 px/2f`, near-static frames (`<0.08 px`) **`10.0%`** (highest of the 3).
  - **Key analytical insight:** `reference_03` feels **faster** than `reference_01` and `reference_02` *despite* having slightly lower continuous optical flow — because it replaces long gliding holds with **rapid punchy hard cuts (`25.6 cuts/min`, median `1.83 s`!)** and snappy transition hits!
- **Standout cinematography devices (`shot-director` taxonomy):**
  - *Center-locked match-cut travel montage (`33.7–38.8 s`, adaptive `#18–20`):* Character stays anchored to the identical center vertical column while backgrounds snap hard-cut across sunny red-rock desert (`33.7–34.6s`) → indigo night street (`34.6–35.3s`) → brief wipe (`35.3–35.7s`) → Florida palm road (`36.3s`) → striped cafe storefront (`~37.5s`). Conveys *"18 states and two years"* in **5 seconds flat**.
  - *Directional motion-blur whip-pan (`rep_03_t028.76s.jpg`):* Fast horizontal blur slamming from the indifferent cop into the furious cowboy.
  - *90° bird's-eye overhead (`adaptive #25`, `48.4–49.7s`):* Extreme vertical angle over checkered floor during the cafe pile-on.
  - *Cross-dissolve + location title bridge (`adaptive #02–03`, `4.2–6.0s`):* `"Dallas Texas / 1919"` white overlay floating over a soft dissolve from hillside train to sunlit vaulted bank hall.
  - *Zoom (`0.9s` at `58.2s`), slide (`0.5s` at `7.4s`), wipe (`0.5s` at `35.3s`), and camera shake (`0.4s` at `68.5s`)* transitions (`rea-video` `timeline.md`).

### 4.7 Character Expressions & Idle Motion
- **Observed:** Noticeably **broader, snappier comic expression vocabulary** than `ref01`/`ref02`, tailored for adventure/irony:
  - Exploding wide-eyed panic with outstretched cuffed hands (`rep_01_t001.64s.jpg`).
  - Sparkling starry-eyed grin (`"big dreams"`, `t=14.3s`).
  - **Munch-"Scream" shock pose** — hands clutching cheeks, wide vertical black mouth with stark white teeth bars (`adaptive #14`, `24.1–25.5s`).
  - Furious clenched teeth & pointing finger (`t=30.3s`).
  - **Classic coffee spit-take spray** right toward camera (`t=40.3s`).
  - Squished sideways pancake cheek pressed on cafe floor (`t=48.3s`).
  - Downcast, deflated gripping of iron bars (`t=80.3s`).

### 4.8 Subtitle Typography, Placement & Animation
- **Observed directly on frames (`rep_01`–`rep_06`):**
  - **Container:** **Strictly NO background box**, pill, panel, or strip.
  - **Style:** Identical house preset to Refs 01 & 02 — bold rounded/geometric sans-serif, sentence-case, single warm golden-yellow fill (stroke-gated median **`#D2AB0C`**, bright core `~#E8BD30–#F4C83A`), crisp thick `#000000` outer stroke (`stroke before fill`) + subtle drop shadow.
  - **Chunk size:** **1–4 word punchy phrases, 1 single line** (`a moving train`, `market.`, `Now Frank`, `He's robbing me!`, `jumps with him.`, `He stops over`).
  - **Placement:** Measured stroke-gated band (`n=32` samples): **`y = 1480–1541 px` (`77.1%–80.3%`)**, glyph height **`60 px`**, bottom margin **`379 px`** (matching raw unmasked `0.771–0.802` cleanly, inside our studio's `>= 360 px` safe zone).
  - **Animation:** Soft opacity fade-in/out directly proven by `rep_03_t028.76s.jpg` (`"Now Frank"` caught at `~40%` opacity during whip-pan!) and `dense_2s_sheet t=80.3s` (`"He never walks out."` fading out). **No** word-by-word karaoke highlight.
  - **Additional non-subtitle graphic overlay:** Clean bold white centered sans-serif location/year stamp **`"Dallas Texas / 1919"`** (`t=4.2–6.0s`, upper-mid frame, no box).

### 4.9 Audio, Loudness & Sound Design (Measured)
- **Loudness (`ffmpeg ebur128`):** **Loudest and most tightly leveled** of the 3 references — Integrated **`-16.1 LUFS`**, LRA **`3.4 LU`**, True Peak **`-0.5 dBFS`**, mean **`-18.9 dB`**.
- **Spectral balance:** Sub (`20–120 Hz`) **`17.7%`**, Low (`120–350 Hz`) **`41.5%`** (`59.2%` below 350 Hz), Mid (`350–3500 Hz`) **`38.1%`** (**brightest vocal clarity/presence of all 3**), High (`>3500 Hz`) **`2.7%`**.
- **Music & SFX (`rea-video` signal analysis — unconfirmed without stem separation):**
  - Continuous post-production bed bridges all cuts (`4.7 dB` change at cuts vs `4.1 dB` within shots).
  - **`0` hard digital silence gaps** (`-32 dB >= 0.25 s`).
  - `17` unconfirmed transient SFX candidates (`whoosh`, `ding`, `pop`, `hit`), fewest flagged of the 3 (likely because punchy cuts & higher speech density `49%` occupy the envelope), with `1` aligned right on a cut (`60.84 s` whoosh on the train leap callback).
- **Vocal pacing (`faster-whisper-small`, English, `prob=0.997`):** **`217` words** in `82.11 s` = **`158.6 WPM` (`2.64 words/s`)**, **`15` spoken pauses `>= 0.45 s`** (longest **`0.78 s`** around `22.98 s` right after `"The man takes the money and disappears."` before `"Frank panics."`!). Notably includes a brief **quoted exclamation** (`"Help! He's robbing me!"`, `44.44–46.30 s`) embedded inside third-person narration.

### 4.10 Story Pacing, Hook, Escalation, Twist & Payoff
- **0.0–4.4 s — In-Medias-Res Cold Open:** Launches right at the climax (`leaping out of a moving train`, shattering glass!). Instant kinetic hook with zero setup waste.
- **4.8–20.4 s — Flashback Setup (`"Two years earlier"`):** Meets slick stranger, borrows `\$45,000` cash on dreams of stock riches.
- **20.9–28.4 s — Betrayal & Institution Fails:** Con man vanishes (`0.78 s` dramatic pause); police `"do nothing"` — creating classic justice-gap empathy.
- **28.4–39.1 s — Vow & Compressed Manhunt Montage:** Furious cowboy grabs gun → **5-second 18-state match-cut montage** lands in a Florida cafe.
- **39.8–50.9 s — Confrontation & False-Loss Twist:** Coffee spit-take → collar grab → thief yells `"Help! He's robbing me!"` → whole cafe tackles *the victim*! Thief slips away again.
- **51.5–55.8 s — Instant Reversal (`"Or so he thinks."`):** Hero's son is waiting right outside the cafe door with a gun — crowd-pleasing micro-twist!
- **55.8–68.4 s — Circular Callback to Cold Open:** Train ride home → thief jumps out → **revisits the exact opening train jump with full context!** Drags him back across `"WELCOME TO TEXAS"` sign.
- **69.0–81.8 s — Bittersweet Poetic Justice Payoff (ZERO CTA):** Never recovers the money → becomes a relentless bounty/thief-catcher (`100+ criminals`) → thief `"never walks out."` Ends cleanly without a subscribe CTA.

---

## 5. Timestamped Shot Breakdown (Cross-Checked: `rea-video` 29 cuts vs. Adaptive 36 cuts)

| Adaptive # | Time (s) | Dur (s) | Visual Action & Framing (Observed) | Transition / Camera Move | Story Beat |
| :-: | :--- | :-: | :--- | :--- | :--- |
| `01` | `0.0–4.2` | `4.25` | Shattering train window MS → cuffed thief diving into lens w/ glass shards (`1.64s`) | Smooth dynamic push | Cold open (in medias res) |
| `02` | `4.2–5.5` | `1.25` | Wide moving train across peach sunset hillside; white `"Dallas Texas / 1919"` stamp | Hard cut → hold | Time/place anchor |
| `03` | `5.5–6.0` | `0.50` | Soft cross-dissolve bridge into vaulted sunlit bank/hall lobby w/ lingering `"Dallas Texas"` | Cross-dissolve (`0.5s`) | Flashback transition |
| `04` | `6.0–7.4` | `1.42` | Medium frontal portrait of cowboy in sunlit arched hall (`6.3s`) | Smooth push-in | Introduce hero |
| `05` | `7.4–8.8` | `1.33` | Side two-shot: cowboy listening to tall pinstriped stranger (`8.3s`) | Slide (`0.5s`) | Introduce con man |
| `06` | `8.8–10.1` | `1.33` | Frontal MS of beaming tall con man in pinstripe suit | Hard cut | Pitching secret |
| `07` | `10.1–11.3` | `1.25` | OTS behind cowboy: con man whispering behind hand (`10.3s`) | Hard cut | "Secret stock tip" |
| `08` | `11.3–12.2` | `0.92` | Wide two-shot across checkered lobby extending hands | Static / subject move | Deal offered |
| `09` | `12.2–13.6` | `1.33` | Tight ECU handshake over blurred checkered floor & bokeh (`13.15s`) | Static insert | Deal sealed |
| `10` | `13.6–14.8` | `1.17` | Tight beaming cowboy CU with starry excited grin (`14.3s`) | Hard cut | "Big dreams" |
| `11` | `14.8–17.7` | `2.92` | Two foreground cash sacks labeled in spirit; blurred cowboy & con man (`16.3s`) | Rack focus / static | Borrows `\$45,000` |
| `12` | `17.7–23.6` | `5.92` | `[multi-beat]` Passing sacks side shot (`18.3s`) → frontal con man clutching bills (`20.3s`) → bright open doorway as he walks out (`22.3s`) | Smooth + handheld drift | Vanishes (`0.78s` pause) |
| `13` | `23.6–24.1` | `0.50` | Wide empty blue bank hall; lonely cowboy tiny behind counter | Hard cut | Empty room beat |
| `14` | `24.1–25.5` | `1.42` | Extreme comic Munch-"Scream" shock mouth CU (`24.3s`) | Punch-in cut | "Frank panics." |
| `15` | `25.5–28.8` | `3.25` | `[multi-beat]` Running up `"POLICE"` stairs (`26.3s`) → dismissive cop wagging finger (`28.3s`) | Smooth follow → whip | Police do nothing |
| `16` | `28.8–30.6` | `1.83` | Whip-pan (`28.76s`) into furious barred-window cowboy CU pointing finger (`30.3s`) | Whip-pan blur | "Now Frank is furious." |
| `17` | `30.6–33.7` | `3.08` | MS cowboy cocking metallic revolver in foreground (`32.3s`) | Zoom + handheld | Grabs gun / vow |
| `18` | `33.7–34.6` | `0.92` | **Match-cut 1:** Center-locked cowboy on sunny red-rock desert mesa (`34.3s`) | Hard match cut | "18 states..." |
| `19` | `34.6–35.3` | `0.75` | **Match-cut 2:** Center-locked cowboy on indigo **night** street (re-tinted cool!) | Hard match cut | "...and two years" |
| `20` | `35.3–38.8` | `3.50` | `[multi-beat]` **Match-cut 3–4:** Wipe (`35.3–35.7s`) → Florida palm road (`36.3s`) → striped cafe awning → rear entering cafe (`38.3s`) | Wipe + match cut + push | Arrives in Florida |
| `21` | `38.8–41.1` | `2.25` | Con man startled CU → explosive coffee spit-take spray toward lens (`40.3s`) | Hard cut | Target spotted |
| `22` | `41.1–45.6` | `4.50` | `[multi-beat]` Lunging hand → grabbing collar side two-shot (`42.3s`) → thief yelling `"Help!"` (`44.3s`) | Dynamic glide | Confrontation |
| `23` | `45.6–47.5` | `1.92` | High-angle 3D Florida cafe diorama; patrons rush through sunlit doorway (`46.01s`) | Hard cut | `"He's robbing me!"` |
| `24` | `47.5–48.4` | `0.92` | Tight floor-level CU: cowboy cheek squished sideways under patron (`48.3s`) | Hard cut | Crowd tackles hero |
| `25` | `48.4–49.7` | `1.25` | **90° bird's-eye overhead** checkered tile cafe pile-on (`49.0s`) | Overhead pull | Chaos & escape |
| `26` | `49.7–51.2` | `1.58` | Rear silhouette of con man casually striding out sunny street (`50.3s`) | Smooth follow | "Gets away again." |
| `27` | `51.2–53.9` | `2.67` | Frontal smug con man adjusting pinstripe lapels (`52.3s`) | Slow glide | "Or so he thinks." |
| `28` | `53.9–55.8` | `1.83` | OTS behind con man raising hands; cowboy's son aiming pistol under palms (`54.3s`) | Hard cut | Reversal twist! |
| `29` | `55.8–58.1` | `2.33` | Side exterior 3-shot under cafe awning: son holding gun, Frank arresting thief (`56.3s`) | Hard cut | Capture |
| `30` | `58.1–60.7` | `2.58` | Sunbeam-striped passenger train aisle; cuffed thief opposite cowboy (`58.3–60.3s`) | Zoom (`0.9s`) | Train ride home |
| `31` | `60.7–66.3` | `5.67` | `[multi-beat]` Rear dash (`62.3s`) → headfirst dive downward → hillside tackle (`64.09s`) | Whoosh cut (`60.84s`) + shake | Cold-open callback! |
| `32` | `66.3–68.6` | `2.25` | `[multi-beat]` Hauling thief past moving train (`66.3s`) → `"WELCOME TO TEXAS"` sign (`68.3s`) | Smooth glide | Back to Texas |
| `33` | `68.6–73.2` | `4.67` | Blue/sunset mugshot wall MS (`70.3s`) → pinning new poster up (`72.3s`) | Shake (`0.4s`) → push | New life mission |
| `34` | `73.2–74.8` | `1.58` | Bold proud grinning cowboy CU against warm sunset-striped wall (`74.3s`) | Hard cut | "Take down every thief" |
| `35` | `74.8–77.4` | `2.58` | `[multi-beat]` Wide mugshot wall w/ red poster (`76.3s`) → tight red `"WANTED"` ECU (`77.24s`, garbled fine text) | Fast push-in | "100+ criminals" |
| `36` | `77.4–82.2` | `4.75` | `[multi-beat]` Wide backlit prison door (`78.3s`) → slow push to sad con man gripping blue bars (`80.3s`) | Smooth push + sub fade | Poetic justice ending |

**Shot Count Summary:** `rea-video` detected **`29`** cuts (`avg 2.83 s`); dense 12-fps adaptive analysis detected **`36`** candidate shots (**`median 1.83 s`**, `mean 2.28 s`, **`25.6 cuts/min`** — fastest of all 3 references); counting internal multi-beat setups (`#12, #15, #20, #22, #31, #32, #35, #36`), visually distinct camera setups total **`~45–48`** (`~1.7–1.8 s` per visual beat).
