# Lisensi, Atribusi & Inventaris Repository Sumber

Dokumen ini mencatat hasil audit lisensi keenam repository upstream yang di-clone ke `skills-sources/` pada PHASE 1 (dipertahankan utuh tanpa modifikasi destruktif).

## 1. Repository Upstream

| # | Repository | URL | Commit | Lisensi | Kewajiban / Catatan | Status Pemasangan ke `.agents/skills/` |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `claude-animated-shorts` | https://github.com/mromidev/claude-animated-shorts | `e3b817b` | **MIT** (© 2026 Mr omi) | Sertakan copyright & permission notice pada salinan kode/template. *Catatan README:* reference frames/sheets disertakan hanya untuk studi gaya pribadi, jangan dipublikasikan atau disalin kontennya. | Dipasang sebagai `cartoon-3d-short` (`SKILL.md`, `README.md`, `LICENSE`, `references/STYLE_BIBLE.md`, `references/reports/`). Template engine di-scaffold ke `cartoon-short-kit/`. |
| 2 | `threejs-skills` | https://github.com/CloudAI-X/threejs-skills | `0e18186` | **MIT** (© 2026 CloudAI-X) | Sertakan copyright & permission notice. Menargetkan referensi `three@0.186` / R3F 9.8 — tetap ikuti versi dependency aktual di `cartoon-short-kit/package.json`. | **11 dari 13 skill** dipasang (termasuk `LICENSE`). Dilewati: `threejs-interaction` (kontrol interaktif browser, bukan video offline) & `threejs-asset-pipeline` (opsional gltf-transform). |
| 3 | `claude-video` (subfolder `skills/watch`) | https://github.com/bradautomates/claude-video | `03ceb42` | **MIT** (© 2026 Bradley Bonanno) | Sertakan copyright & permission notice. URL `tree/main/skills/watch` ditangani melalui clone repository induk. | Dipasang sebagai `watch` (termasuk `LICENSE`). |
| 4 | `rea-video` | https://github.com/JuneYaooo/rea-video | `93fd51c` | **Apache-2.0** (© 2026 JuneYaooo) | Pertahankan `LICENSE` dan `NOTICE` (`rea-video Copyright 2026 JuneYaooo`). | Dipasang sebagai `rea-video` (termasuk `LICENSE` dan `NOTICE`). CLI Python belum dipasang ke global Python untuk menjaga isolasi. |
| 5 | `cinematic-skills` | https://github.com/AustinZ21/cinematic-skills | `0e5b3fe` | **MIT** (© 2026 AustinZ21) + `NOTICE.md` | Pertahankan `LICENSE` dan `NOTICE.md` (atribusi struktur panduan gerakan kamera kepada `@AdrianPunk115`). | Dipasang: `shot-director` dan `still-to-film` (selektif). *Modifikasi minimal pada salinan `.agents/skills/`:* quoting `description: >-` agar lolos parser YAML ketat (upstream di `skills-sources/` tetap utuh). |
| 6 | `anthropics/skills` (subfolder `skills/webapp-testing`) | https://github.com/anthropics/skills | `c82f95b` | **Apache-2.0** (`skills/webapp-testing/LICENSE.txt`) | Pertahankan `LICENSE.txt` pada salinan `webapp-testing`. URL `tree/main/skills/webapp-testing` ditangani melalui clone repository induk. | **1 dari 18 skill** dipasang (`webapp-testing`). 17 skill lain (`docx`, `pdf`, `xlsx`, dll.) tidak dipasang karena di luar kebutuhan studio. |

## 2. Catatan Lisensi Aset Produksi (Fase Mendatang)
- **BGM & SFX:** Setiap track musik atau efek suara yang digunakan pada PHASE 3 wajib dicatat sumber, lisensi, dan teks atribusi (mis. CC BY 4.0) pada metadata episode dan deskripsi publikasi.
- **Font Subtitle:** Sebelum produksi publik, verifikasi lisensi font yang dipakai (mis. OFL / Google Fonts atau font berlisensi komersial). Smoke test PHASE 1 menggunakan font sistem lokal tanpa unduhan pihak ketiga.
- **Remotion:** Periksa ketentuan lisensi Remotion resmi (https://www.remotion.dev/license) sesuai skala penggunaan individu/tim/perusahaan sebelum penggunaan komersial.
