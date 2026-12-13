# PHASE 2.1 — Style Blueprint Reconciliation Report

> **Date:** `2026-12-06` *(updated during Final Verification for Point 8: Narration Pacing & Word Count)*  
> **Scope:** Documentation-only alignment prior to PHASE 3.  
> **Overall Visual Direction:** `"Moody Editorial 2D-on-3D"` — **ACCEPTED** by user as the preferred proposed visual direction.  
> **Modified Files (docs only):**
> - [STYLE_BLUEPRINT.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/STYLE_BLUEPRINT.md) *(updated)*
> - [CHANNEL_VISUAL_BIBLE.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/CHANNEL_VISUAL_BIBLE.md) *(updated)*
> - [PHASE2_1_RECONCILIATION_REPORT.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/PHASE2_1_RECONCILIATION_REPORT.md) *(updated)*
> - [PHASE2_1_FINAL_VERIFICATION.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/docs/PHASE2_1_FINAL_VERIFICATION.md) *(final verification log)*

---

## 1. Summary of Reconciled Items (8 Core Policy Points + Pending Brand Decisions)

| # | Topic | Previous State / Conflict | Reconciled Policy (Both Docs Aligned) | Where Updated |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Narrative POV Consistency** | `STYLE_BLUEPRINT.md` §11.1 listed second-person immersion (`"Bayangkan kamu..."`) as a default hook recommendation, conflicting with single-narrator third-person POV. | Second-person immersion is recorded strictly as a `Ref 01` observation, **not** a default channel recommendation. Default hooks prioritize **third-person observational**, **in-medias-res third-person**, **paradoxical third-person**, and **curiosity-driven factual/fictional statements**. Brief quoted character lines remain allowed via vocal performance variations by the **same single narrator**. | `STYLE_BLUEPRINT.md` §10, §11.1, §12, §13 (#12), §14 · `CHANNEL_VISUAL_BIBLE.md` §1 |
| **2** | **Character Proportion Conflict** | `CHANNEL_VISUAL_BIBLE.md` §4 listed `~3.5` head heights while `STYLE_BLUEPRINT.md` §2 & §12 recommended `~4.6–5.4` head heights. | Aligned both documents on an initial adult editorial design target of **`~4.6–5.4` head heights** (editable per archetype), explicitly tagged **`PROPOSED / PENDING VISUAL PROTOTYPE APPROVAL`**. Original character silhouette must remain clearly distinguishable from all 3 references. **`toon.ts` (`cartoon-short-kit/src/videos/bridge/toon.ts`) has NOT been modified.** | `STYLE_BLUEPRINT.md` §2, §12, §12.1 · `CHANNEL_VISUAL_BIBLE.md` §4, §8 |
| **3** | **Anti-Slideshow vs. Cinematic Stillness** | Both documents prohibited static holds `>= 12 frames`; `STYLE_BLUEPRINT.md` also set `< 5%` near-static frames as a universal target and implied continuous camera movement. | Removed both rigid cutoffs (`>= 12 frames` and universal `< 5%` near-static threshold) and removed any universal requirement that every shot must have camera movement. Explicitly separated **(A) unintentional frozen/broken animation** *(not allowed; QA defect)* from **(B) intentional cinematic stillness** *(allowed for suspense, horror, pauses, reveals, evidence inspection; optional subtle ambient motion)*. | `STYLE_BLUEPRINT.md` §6, §8, §12, §13 (#10) · `CHANNEL_VISUAL_BIBLE.md` §3 |
| **4** | **Audio Measurement Limitations** | `STYLE_BLUEPRINT.md` §10 table summarized spectral low-end % as "warm baritone storytelling voice" and implied a `120–135 Hz` register takeaway despite no stem separation. | Marked all LUFS, LRA, True Peak, and spectral band % measurements strictly as **complete combined audio-mix values** *(voice + BGM + ambience + SFX)*. Stated explicitly that isolated vocal EQ and exact reference BGM-to-voice ratios cannot be claimed without stem separation. Treated `~122.5–134.0 Hz` pitch solely as a heuristic observation; **future Indonesian narrator voice is NOT locked to `122–134 Hz`** and awaits actual Gemini TTS audition. | `STYLE_BLUEPRINT.md` §10, §12, §12.1, §14 · `CHANNEL_VISUAL_BIBLE.md` §1, §8 |
| **5** | **Audio Silence & Sound Design** | `STYLE_BLUEPRINT.md` prohibited cutting ambient audio to `-inf dB` (`"Always run continuous room tone"` / `"0 digital dead air"`). | Replaced unconditional ban with 4 clear states: **(1) accidental dead-air gaps** *(not allowed)*, **(2) low-level continuous ambience** *(default baseline)*, **(3) intentional musical drops** *(allowed)*, and **(4) intentional full silence** *(allowed briefly before major reveals when creatively justified)*. Preserved narration intelligibility & BGM `-18 to -22 dB` rule. | `STYLE_BLUEPRINT.md` §1, §10, §12, §13 (#7) · `CHANNEL_VISUAL_BIBLE.md` §7 |
| **6** | **Shot vs. Visual Beat** | Section 6 blurred visual setup estimates alongside cut counts without formal definitions or an anti-over-cutting rule. | Explicitly defined **Shot** *(continuous take)*, **Cut** *(transition between shots)*, and **Visual beat** *(meaningful action/expression/lighting/composition/story-state change inside a shot or across cuts)*. Marked `rea-video`, adaptive ~12 FPS detections, and setup estimates as **analytical estimates, not exact ground-truth EDLs**. Added rule: **do NOT generate a hard cut for every visual beat.** | `STYLE_BLUEPRINT.md` §6, §12, §13 (#13), §14 · `CHANNEL_VISUAL_BIBLE.md` §3 |
| **7** | **CTA & Ending Policy** | `STYLE_BLUEPRINT.md` framed endings as a strict `"ZERO CTA"` pattern (`"skip completely"`). | Kept "no CTA" strictly as a reference observation; removed any universal zero-CTA mandate. Adopted **payoff-first ending policy** protecting the final emotional beat: CTA may be **(a) omitted**, **(b) framed as a natural story-related question**, or **(c) placed in caption / pinned comment**. Generic mood-breaking engagement pleas remain discouraged. | `STYLE_BLUEPRINT.md` §1, §11.3, §12, §13 (#9) · `CHANNEL_VISUAL_BIBLE.md` §7 |
| **8** | **Narration Pacing & Word Count** | `STYLE_BLUEPRINT.md` §10 previously listed `~130–195 kata` (`~125–155 kata/menit`) without explicitly prohibiting forced rushed word counts; `CHANNEL_VISUAL_BIBLE.md` only stated duration (`60–80 s`, max `90 s`); this report omitted pacing/word count as an explicit row. | Aligned both documents: primary target **`60–80 s`** (hard max **`90 s`**); starting Indonesian pace **`~2–2,5 kata/detik`** (`~120–150 kata/menit`); rough estimate **`~120–200 kata`** (`60×2.0` to `80×2.5`). Marked strictly as an **initial guideline, not a mandatory limit or rigid formula** — final duration follows **actual Gemini TTS output, dramatic pauses, intonation, story clarity, and storytelling needs**. Never force word counts if rushed/unnatural; **never time-stretch or pitch-shift** original narration audio to match animation duration. | `STYLE_BLUEPRINT.md` §10, §12, §13 (#14) · `CHANNEL_VISUAL_BIBLE.md` §1 |

*(Companion check — **Pending Brand Identity Decisions**: tracked explicitly in Section 3 below, `STYLE_BLUEPRINT.md` header & §12.1, and `CHANNEL_VISUAL_BIBLE.md` header, §1, §4, §5, §6, §8; zero undecided brand items are treated as final.)*

---

## 2. Unchanged Files & Non-Modification Confirmation

The following components were **NOT** modified, queried, or executed during PHASE 2.1:
- **Engine / rendering code (`cartoon-short-kit/`):** Untouched (`Three.js`, `Remotion`, `R3F`, `toon.ts`, subtitle components, postprocessing, `package.json`).
- **TTS configuration & API:** `docs/narrator_voice_config.json` and `docs/NARRATOR_VOICE_BIBLE.md` untouched; zero Gemini API calls; `.env` unread and untouched.
- **Content registry:** [content_registry.json](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/production/content_registry.json) untouched (`SHA256[0:16]: 15A1FB1607F00823`, `items=0`, `daily_sessions=0`).
- **Source reference videos:**
  - `references/reference_01.mp4` (`SHA256[0:16]: 7B5F43B997501E13`) — untouched.
  - `references/reference_02.mp4` (`SHA256[0:16]: B8438C0A135CE52C`) — untouched.
  - `references/reference_03.mp4` (`SHA256[0:16]: EEEB0E60FAD9C19D`) — untouched.
- **Independent Phase 2 analysis reports & visual assets:**
  - [REFERENCE_01_ANALYSIS.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/REFERENCE_01_ANALYSIS.md), [REFERENCE_02_ANALYSIS.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/REFERENCE_02_ANALYSIS.md), [REFERENCE_03_ANALYSIS.md](file:///D:/PORTOFOLIO/CLAUDE%20EDITING%20VIDEO/references/REFERENCE_03_ANALYSIS.md), and `references/analysis/` — preserved unchanged.
- **Legacy archives:** Historical `DECISION_LOG.md` files were **not** searched or read.

---

## 3. Creative Decisions Still Awaiting User Approval

| Decision | Status | Concise Proposed Direction |
| :--- | :--- | :--- |
| **Channel name** | `TBD — PENDING USER APPROVAL` | Concise Indonesian brand name spanning horror, folklore, and mysterious true stories |
| **Final signature brand color tokens** | `PROPOSED — PENDING USER APPROVAL` | Deep slate-indigo shadow base (`~#0D131F` / `#232B42`), parchment neutral (`#F2EDE6`), controlled warm gold / muted crimson accents |
| **Original character silhouette** | `PROPOSED — PENDING VISUAL PROTOTYPE APPROVAL` | Adult editorial `~4.6–5.4` head-height target; visually distinct from all 3 references (`toon.ts` pending prototype) |
| **Licensed font family (brand / titles / plaques)** | `TBD — PENDING USER APPROVAL & LICENSE CHECK` | Clean geometric/humanist sans-serif with verified open commercial license (e.g., SIL OFL) |
| **Exact subtitle font selection** | `TBD — PENDING USER APPROVAL & LICENSE CHECK` | Bold/Extra-Bold geometric or softly rounded sans supporting thick `#000000` outer strokes cleanly |
| **Indonesian narrator voice identity** | `TBD — PENDING GEMINI TTS AUDITION` | Single consistent third-person voice chosen via live Gemini TTS audition (no pitch lock to `122–134 Hz`) |

> *Note:* Only the umbrella visual direction **`"Moody Editorial 2D-on-3D"`** is marked accepted as the preferred proposed direction.
