# Flannan Three-Episode Targeted Visual Repair Report

**Date:** 2026-12-08  
**Batch ID:** `batch_20261207_flannan_1900`  
**Series:** `Misteri Mercusuar Pulau Flannan` (`true_story`, 3 Parts)  
**Art Direction Preserved:** Moody Editorial 2D-on-3D (`1080 × 1920 @ 30 FPS`, H.264 `yuv420p`, AAC `48 kHz` stereo, no-box `PRESET_D` karaoke subtitles, zero DOF blur on hero subjects/cards/subtitles)  
**Scope Isolation:** Edits were restricted **strictly** to `cartoon-short-kit/src/videos/batch_20261207_flannan_1900/`. Shared engine `src/lib/editorial25d.tsx`, `batch_20261207_siaran_0112` (6 published Shorts), `ep001`, and `ep002` were **not** modified.

---

## 1. Final Visual & Technical QA Status

| Part | Episode ID | Title | Duration | Frames | Technical QA | Visual QA Status | Sampled Final MP4 Frames Inspected |
| :-: | :--- | :--- | ---: | ---: | :---: | :---: | :---: |
| 1 | `ep009_mercusuar_flannan_p01` | Lampu Padam dan Peluit Sunyi | 71.20 s | 2,136 | `QA_PASSED` | **`VISUAL_QA_PASSED`** | 17 (2/shot across S01–S08 + `6.20 s` S01 blackout) |
| 2 | `ep010_mercusuar_flannan_p02` | Satu Jas Hujan dan Jejak 33 Meter | 71.20 s | 2,136 | `QA_PASSED` | **`VISUAL_QA_PASSED`** | 18 (2/shot across S01–S09) |
| 3 | `ep011_mercusuar_flannan_p03` | Logbook Palsu dan Gelombang Terakhir | 74.40 s | 2,232 | `QA_PASSED` | **`VISUAL_QA_PASSED`** | 18 (2/shot across S01–S09) |

> **Honest Inspection Note:** Visual QA was performed on **53 sampled actual rendered frames** extracted from the final muxed 1080×1920 `FINAL.mp4` files (plus 45 pre-render half-scale look-check stills during two iteration passes), **not** every individual frame of the 6,504 total frames. Automated FFmpeg black/frozen/corrupt frame scans in `pipeline/qa_runner.py` passed across all 3 full MP4 files with zero failures.

---

## 2. Strict Voice Over & Asset Preservation Verification (ZERO TTS Requests)

**Confirmed:** **0** Gemini TTS calls, **0** GeraiKita TTS calls, **0** ElevenLabs TTS calls. Every narration WAV, stereo mix WAV, `words.json`, `shots.json`, `timeline.json`, `voice_direction.json`, and TTS cache file remained **100% byte-for-byte identical** before and after repair:

| Episode | Artifact | Size (B) | Original & Final SHA-256 (Identical) |
| :--- | :--- | ---: | :--- |
| Part 1 (`ep009`) | `narration_raw.wav` (24kHz 1ch 69.79s) | 3,357,680 | `5174b335cbe9b981d91ef5ea13a3b2839d43e1a6d4f1cd94be0445a5ccd74981` |
| Part 1 (`ep009`) | `narration_master.wav` (48kHz 2ch 69.79s) | 13,399,758 | `3fc0978be6328cdcc6699fb709cd7908017cf40b38f4951b3287e80a3dbf41fa` |
| Part 1 (`ep009`) | `final_mix.wav` (48kHz 2ch 71.20s) | 13,670,478 | `6a81ac13bbc60242d084c29e0497b45422416dcf0045ba9872c958401bdce950` |
| Part 1 (`ep009`) | `words.json` | — | `ef7718296de30bdd5e6565a1e122eecde229b8b8cd2e30c940e9f1c9d0ed14af` |
| Part 2 (`ep010`) | `narration_raw.wav` (24kHz 1ch 69.72s) | 3,354,320 | `c2ec7f6da36abc4738fba0eaa31076806d70ab2890ef1d57195010b632fc1461` |
| Part 2 (`ep010`) | `narration_master.wav` (48kHz 2ch 69.72s) | 13,386,318 | `4abcb1c9176c88fe9865769b82d8bf33e854a91334a219839d091d50bccf2a91` |
| Part 2 (`ep010`) | `final_mix.wav` (48kHz 2ch 71.20s) | 13,670,478 | `3c8bf795b4709ab0353b14151755bca83500b36c893707b9d62d7cf67caf3260` |
| Part 2 (`ep010`) | `words.json` | — | `0c98480513e7f073f1c52f19a150f1ce6643b6279f9baf621a7bbe0b30995a18` |
| Part 3 (`ep011`) | `narration_raw.wav` (24kHz 1ch 72.33s) | 3,479,600 | `a0b27215c1f9ddc8759353b5d39d28f50e2952fe8e72e1307797cc0f2d052718` |
| Part 3 (`ep011`) | `narration_master.wav` (48kHz 2ch 72.33s) | 13,887,438 | `fc63ef5cfd5148ef2899751c0a3cd8eabbd0ec4150e52b41da4adae6b39a0007` |
| Part 3 (`ep011`) | `final_mix.wav` (48kHz 2ch 74.40s) | 14,284,878 | `55dbbf7ed2ada0445cdbc27457558b43b5d4add47b9b24d7cadd9b670795fabf` |
| Part 3 (`ep011`) | `words.json` | — | `ddff02dce68b25ba1c5c12a34bece7de8174156a8f6a5270c7914b496417194a` |
| Shared cache | `production/.tts-cache/vo.cache.json` | — | `3a00ae394813d906339bb4ed875012456002e26c5f0989998b8645f1bbe1ff20` |
| Shared quota | `production/.tts-cache/.tts-quota-log.json` | — | `a872ae29dddee822d3682d9c8d6a7786e883d4268c9c98be838690b8eaa1983a` |

*(All three episodes' `shots.json`, `timeline.json`, and `voice_direction.json` also verified byte-identical to Phase 1 baseline.)*

### Final Video Output Comparison (`out/FINAL.mp4`)

| Episode | Previous Pre-Repair SHA-256 (Size) | New Repaired SHA-256 (Size) |
| :--- | :--- | :--- |
| `ep009` (Part 1) | `8b7e10c958e1dad2da05c57d197d0a388a032fd76fa65dd95a3682a25aa7f77c` (15,932,913 B) | `1b4e1013a671a7964c2f7e827d778166ce1d933df50a59e5aa641b9f74c2a7a8` (18,224,079 B) |
| `ep010` (Part 2) | `5a6a1ae0275b53e41744b2ba3911b27772faa91e8d2716d1840ad120194696b6` (17,419,179 B) | `70b129b90da09f13af881aec48adb2eedb83eccd8d331991c96ed8cf34234657` (16,603,641 B) |
| `ep011` (Part 3) | `241827d15d376f86c2874ff1f1105449d285f954ddc08d8c221a7458276500c6` (18,426,260 B) | `5f1b7b6363b2a2fc6d654547a34188d29de612ba25ada4d0d8be94a904e01061` (20,966,361 B) |

---

## 3. Observed Visual Defect & Repair Inventory

| Episode | Scene | Narration Reference (Approx. Timestamp) | Observed Pre-Repair Defect | Severity | Applied Visual Repair | Post-Render Status |
| :--- | :---: | :--- | :--- | :---: | :--- | :---: |
| Part 1 | `S01` | `"mendadak gelap gulita"` (5.84–6.84 s) | 3D top stamp clipped off top during push-in; lantern blackout finished too late (`u=0.52` ≈ 8.0 s) | Moderate | Replaced 3D stamp with safe-zone-locked `<FlannanTopStamp>` (`top: 204px`, no box); pulled camera back so cupola sits below stamp; synced blackout to `smoothstep(0.30, 0.39, u)` (dark at `6.20 s`) | Fixed & verified |
| Part 1 | `S02` | `Ducat` (19.9 s), `Marshall` (21.26 s), `McArthur` (22.8 s) | Gold silhouette highlights fired too early (`0.05/0.35/0.62`) | Minor | Synced `revealAt` thresholds (`0.44 / 0.62 / 0.79`) in `drawThreeKeepersCard` | Fixed & verified |
| Part 1 | `S03` | `"SS Archtor ... lampu padam total"` (24.1–35.9 s) | Ship rendered as indistinct tiny pale block + brown chimney sunk off bottom edge; cliff crushed dark; top stamp clipped | **Critical** | Built detailed 1024×512 `drawSteamshipArchtorTex` (iron sheer hull, flared bow `SS ARCHTOR`, red boot-top, portholes, 2-tier cream wheelhouse, lifeboats, masts/rigging/derricks, ochre/black funnel + animated coal smoke, foaming wake) framed cleanly above subtitles with unlit tower behind & heavier angled rain | Fixed & verified |
| Part 1 | `S05` | `"Kapten Jim Harvie ... tidak ada bendera"` (43.25–53.05 s) | Capt. Harvie floated legless above flat water (bridge rail below frustum); wire-like binocular arms; empty flagstaff barely visible | **Critical** | Raised solid oak bridge rail (`y=1.50`), painted steel dodger bulkhead, stanchions, mounted red/white lifebuoy, & brass engine telegraph so Harvie is intentionally waist-up behind real ship structure; rebuilt bent articulated arms gripping dual brass binoculars; added prominent empty white flagstaff + bare halyard + empty dock shelf on island | Fixed & verified |
| Part 1 | `S06` | `"Peluit kapal dan suar"` (53.05–56.7 s) | Same floating legless Harvie; static red dot for flare; no steam whistle cue | **Critical** | Same grounded bridge rail; added billowing funnel steam whistle puff (`whistleT`) and parabolic ascending red distress flare rocket with luminous smoke trail & sparks (`flareT`) | Fixed & verified |
| Part 1 | `S07` | `"mendayung ke darat, lalu mendaki tebing"` (56.7–61.5 s) | Static front-facing Moore with invisible/cropped legs, bare handrail sticks, dark building-like side blocks | **Major** | Added articulated `climbing_stairs` gait with boots anchored to beveled wet-granite treads (`0.465 * h`), rugged dodecahedron basalt cliff outcrops, continuous double diagonal iron handrail bars, warm tracking lantern light, and moored wooden rowboat cue | Fixed & verified |
| Part 1 | `S08` | `"Gerbang luar tertutup ... mendorong pintu dapur ... tidak terkunci"` (61.5–71.2 s) | Opened with wooden door instead of outer gate; Moore stood passive while door opened itself; boots cropped/crushed | **Major** | Split into `gateMode` (`u < 0.34`, closed wrought-iron double arched gate `makeWroughtIronGateTex` showing dark tower through bars) → unlocked oak kitchen door (`u >= 0.34`) with full-body Moore in `pushing_door` pose physically pressing door open into luminous cold interior | Fixed & verified |
| Part 2 | `S01` | `"ruangan dingin dan kosong"` (0.0–12.95 s) | Top stamp clipped (`MENARA`); Moore cropped off left edge; wall clock blank white disc; dark hearth/table | **Major** | Safe-zone `<FlannanTopStamp>`; pulled camera to `z = 7.35→6.65` keeping full-body walking Moore unclipped inside frustum; added `makeWallClockFaceTex()` Roman-numeral dial; lifted warm lantern key light revealing cold hearth, tidy oak table, stacked plates, copper kettle, & oilskin rack | Fixed & verified |
| Part 2 | `S02` | `"Perapian mati berhari-hari. Jam dinding berhenti."` (12.95–18.28 s) | Only clock card shown during hearth narration | Moderate | Added illustrated `drawColdHearthCard` (dead grey ash mound, unlit coal, hanging cold kettle, cold blue draft) for `u < 0.56`, cutting to `drawStoppedClockCard` at `u >= 0.56` | Fixed & verified |
| Part 2 | `S03` | `"dapur rapi ... lampu utama bersih siap"` (18.28–23.0 s) | Fresnel lens read as indistinct grey cylinder + 3 brown stripes; top stamp clipped; no tidy kitchen visual | **Critical** | Split into close tidy kitchen shot (`u < 0.38`) + high-detail `drawFresnelLensTex` (first-order catadioptric optic, concentric bullseye flash panels, stepped prisms, brass hoops, unlit multi-wick oil burner & glass chimney, pedestal) inside `LanternRoomStage` (`u >= 0.38`); lowered wall clock `y` so top stamp never touches clock rim | Fixed & verified |
| Part 2 | `S04` | `"Ranjang penjaga kosong tanpa dirapikan"` (23.0–26.4 s) | Top stamp clipped right; bunk bed unrecognizable dark block clipped at bottom; Moore looked straight ahead | **Critical** | Built dedicated unobstructed wooden keeper bunk centered-right above subtitles (4 posts, headboard/footboard, cream mattress, askew pillow, rumpled navy wool blanket mounds, draped white sheet); full-body Moore on left with `lookX=0.52, lookY=0.36` inspecting bunk | Fixed & verified |
| Part 2 | `S06` | Telegram card (42.0–50.0 s) | Red postmark slightly touched `"pulau."` | Minor | Shifted postmark to `(634, 684)`, `r=44` | Fixed & verified |
| Part 2 | `S07` | `"Dermaga timur utuh"` (50.0–57.8 s) | Muirhead cropped left, detached oval hands; dark pier hid rails/crate | **Major** | Added full connected coat sleeves gripping notebook (`drawRobertMuirhead`), articulated walking gait, wider safe framing; lifted East Landing granite + straight rails, timber sleepers, riveted oak crate, derrick crane, & hanging lifebuoy | Fixed & verified |
| Part 2 | `S08` | 33 m elevation card (57.8–64.0 s) | Elevation label near cliff edge; 1 red callout box clipped text slightly | Minor | Moved vertical ruler to `x=186`, text to `x=108` (`38px`), widened callout boxes to `326px` (`18px` font) | Fixed & verified |
| Part 2 | `S09` | `"Rel bengkok, pelampung terlepas, batu satu ton"` (64.0–71.2 s) | Muirhead cropped left; lifebuoy read as flat red torus; boulder & bent rails too dark | **Major** | Added `makeLifebuoyTex()` 4-quarter red/cream banded maritime lifebuoy with grab ropes & snapped line; brightened rim-lit twisted S-bent iron rails, splintered crate planks, drag-gouge furrow, & cool rim-lit faceted ~1-ton boulder | Fixed & verified |
| Part 3 | `S01` | Opening logbook legend hook (0.0–7.15 s) | Reused identical quote card as `S03` & `S04` | Moderate | Added distinct leather-bound `drawMythLogbookCoverCard` (crimson leather, brass corners, `?` wax seal, red ribbon bookmark) | Fixed & verified |
| Part 3 | `S02` | `"penjaga menangis, kursi terguling, makanan separuh habis"` (7.15–15.15 s) | Clipped stamp; pitch-dark crimson room with blank clock & flat red blobs; no visible overturned chair or weeping keeper | **Critical** | Added `drawWeepingKeeperMyth` hunched behind table, lifted crimson-amber pool light, flickering candle, 2 plates of half-eaten bread/meat + cutlery, tipped tin mug + spilled tea puddle, unmistakable sideways **4-leg overturned wooden chair**, & lowered Roman-numeral clock cleanly below top stamp | Fixed & verified |
| Part 3 | `S08` | `"Ducat dan Marshall ... gelombang raksasa ... McArthur berlari tanpa jas hujan"` (55.95–67.85 s) | Only 2 crude stick/trapezoid figures (missing 2nd oilskin keeper!); no curling wave crest or rope | **Critical** | Rebuilt articulated `drawKeeperSilhouette` with all **3** keepers (Ducat in yellow oilskin bracing taut rope to diagonal-braced oak crate, Marshall in dark-amber oilskin crouched securing crate, coatless McArthur rushing in from right starting `u=0.26`), removed stray diagonal rim stroke & flat wave backing box, added backlit curving `drawRogueWaveTex` crest with organic scalloped foam lip & feathered mist spray | Fixed & verified |
| Part 3 | `S09` | Closing beacon pull-out (67.85–74.4 s) | Top stamp clipped off top at shot start | Moderate | Safe-zone `<FlannanTopStamp>` + adjusted pull-out `cam.z = 9.4→11.0`, `lookAt.y = 4.12` keeping cupola cleanly below stamp | Fixed & verified |

*(Unchanged shots verified clean: Part 1 `S04` map card; Part 2 `S05` oilskin rack card; Part 3 `S03`–`S07` archival cards.)*

---

## 4. Modified Visual Files (Strictly Inside Flannan Batch Folder)

- [FlannanTopStamp.tsx](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/videos/batch_20261207_flannan_1900/shared/FlannanTopStamp.tsx) (new)
- [characters.ts](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/videos/batch_20261207_flannan_1900/shared/characters.ts)
- [textures.ts](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/videos/batch_20261207_flannan_1900/shared/textures.ts)
- [stages.tsx](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/videos/batch_20261207_flannan_1900/shared/stages.tsx)
- [Ep009MercusuarFlannanP01Scene.tsx](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/videos/batch_20261207_flannan_1900/part_01/Ep009MercusuarFlannanP01Scene.tsx)
- [Ep010MercusuarFlannanP02Scene.tsx](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/videos/batch_20261207_flannan_1900/part_02/Ep010MercusuarFlannanP02Scene.tsx)
- [Ep011MercusuarFlannanP03Scene.tsx](file:///d:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/cartoon-short-kit/src/videos/batch_20261207_flannan_1900/part_03/Ep011MercusuarFlannanP03Scene.tsx)
