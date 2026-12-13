"""Isolated validation suite for Task 2 (Content Registry).

Runs all write/restart tests strictly on a temporary copy under the scratch path
so the real `production/content_registry.json` remains 100% untouched & empty.
"""
from __future__ import annotations

import hashlib
import json
import pathlib
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import content_registry as cr

REAL_REG = cr.DEFAULT_REGISTRY
REAL_SCHEMA = cr.DEFAULT_SCHEMA


def sha256_file(p: pathlib.Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def run_tests() -> int:
    before_hash = sha256_file(REAL_REG)
    real_data = cr.load_registry(REAL_REG)

    # 1. Validate real registry against Draft 2020-12 JSON Schema (do NOT mutate!)
    errs = cr.validate_registry_data(real_data, REAL_SCHEMA)
    assert errs == [], f"Real registry invalid: {errs}"
    print(
        f"  [PASS] 1. Real production/content_registry.json passes Draft 2020-12 schema "
        f"(items={len(real_data['items'])}, sessions={len(real_data.get('daily_sessions', []))})"
    )

    # 2. Validate schema rejects malformed records
    bad_data = json.loads(json.dumps(real_data))
    bad_data["items"].append({"content_id": "BAD ID!", "title": "", "status": "unknown_status"})
    bad_errs = cr.validate_registry_data(bad_data, REAL_SCHEMA)
    assert len(bad_errs) >= 3, f"Expected >= 3 schema errors, got {bad_errs}"
    print(f"  [PASS] 2. Schema rejects malformed record ({len(bad_errs)} violations caught)")

    with tempfile.TemporaryDirectory(prefix="agy_reg_test_") as td:
        tmp_reg = pathlib.Path(td) / "content_registry.test.json"
        clean_seed = json.loads(json.dumps(real_data))
        clean_seed["items"] = []
        clean_seed["daily_sessions"] = []
        clean_seed["series"] = []
        tmp_reg.write_text(json.dumps(clean_seed, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

        data = cr.load_registry(tmp_reg)

        # 3. Session creation & custom count validation (1..9 only)
        for bad_n in (0, -1, 10, 2.5, True):
            try:
                cr.start_session(data, session_id="s_bad", niche="Horor & Misteri Psikologis", requested_count=bad_n)  # type: ignore[arg-type]
                raise AssertionError(f"Should reject requested_count={bad_n!r}")
            except cr.RegistryError:
                pass
        sess = cr.start_session(data, session_id="sess_dry_01", niche="Horor & Misteri Psikologis", requested_count=3)
        assert sess["session_status"] == "in_progress" and sess["requested_count"] == 3
        print("  [PASS] 3. Session persistence record created & invalid counts (0, -1, 10, 2.5, bool) rejected")

        # 4. Propose + reject title -> must block exact, normalized, AND near-duplicate re-proposal
        cr.propose_item(
            data,
            content_id="test_rej_001",
            title="Lift Lantai 13: Rekaman Jam Tiga",
            premise="Seorang petugas keamanan malam menemukan rekaman CCTV lift yang berhenti di lantai 13 padahal gedung hanya memiliki 12 lantai.",
            niche="Horor & Misteri Psikologis",
            hook="Gedung ini cuma punya 12 lantai, tapi CCTV mencatat lift berhenti di lantai 13.",
            story_type="fiction",
            keywords=["lift", "lantai 13", "cctv", "keamanan"],
        )
        cr.reject_item(data, "test_rej_001", reason="User requested different idea (dry-run)")
        sess["rejected_ids"].append("test_rej_001")

        # 4a. Exact & normalized duplicate title check (case + punctuation altered)
        chk_exact = cr.check_candidate(
            data,
            "lift lantai 13 - rekaman jam tiga!",
            "Premis benar-benar baru tentang mercusuar tua di pantai selatan.",
        )
        assert not chk_exact["allowed"]
        assert "exact_normalized_title_duplicate" in chk_exact["matches"][0]["reasons"]

        # 4b. Lexical rephrased premise with DIFFERENT title
        chk_lex = cr.check_candidate(
            data,
            "Misteri Gedung Dua Belas Tingkat",
            "Petugas keamanan malam melihat rekaman CCTV lift berhenti pada lantai 13 meskipun gedung itu hanya punya 12 lantai.",
        )
        assert not chk_lex["allowed"], f"Expected lexical overlap block: {chk_lex}"
        lex_score = chk_lex["matches"][0]["metrics"]["composite_score"]
        print(f"  [PASS] 4. Rejected item blocks exact/normalized title & lexical premise overlap (score={lex_score})")

        # 4c. Honest probe: pure zero-overlap synonym paraphrase (semantic-only similarity gap)
        chk_syn = cr.check_candidate(
            data,
            "Pintu Tersembunyi Menara Sunyi",
            "Satpam begadang menonton video kamera pengawas kabin naik-turun menuju tingkat ganjil terlarang yang secara arsitektur tidak pernah dibangun.",
        )
        syn_score = cr.compute_lexical_similarity(
            "Pintu Tersembunyi Menara Sunyi",
            "Satpam begadang menonton video kamera pengawas kabin naik-turun menuju tingkat ganjil terlarang yang secara arsitektur tidak pernah dibangun.",
            data["items"][0]["title"],
            data["items"][0]["premise"],
        )["composite_score"]
        print(
            f"  [INFO] 4c. Zero-overlap synonym paraphrase probe: allowed={chk_syn['allowed']}, "
            f"lexical_score={syn_score} (confirms neural embedding similarity is NOT installed offline)"
        )

        # 4d. Attempting to approve or script a rejected item must fail
        for bad_target in ("approved", "scripted"):
            try:
                cr.update_status(data, "test_rej_001", bad_target)
                raise AssertionError(f"Rejected item must not transition to {bad_target}")
            except cr.RegistryError:
                pass

        # 5. Propose unapproved item -> cannot enter production BEFORE approval
        cr.propose_item(
            data,
            content_id="test_app_002",
            title="Stasiun Radio Gelombang Kosong",
            premise="Nelayan di laut utara menangkap siaran cuaca dari stasiun radio yang sudah ditutup sejak tahun 1984.",
            niche="Horor & Misteri Psikologis",
            hook="Siaran cuaca itu tepat ramalannya, padahal stasiunnya tutup 40 tahun lalu.",
            story_type="fiction",
            keywords=["radio", "nelayan", "siaran", "1984"],
        )
        try:
            cr.update_status(data, "test_app_002", "scripted")
            raise AssertionError("Unapproved item must NOT transition to scripted")
        except cr.RegistryError:
            pass

        # Approve -> full production status lifecycle
        cr.approve_item(data, "test_app_002")
        sess["approved_ids"].append("test_app_002")
        for st in ("scripted", "pending_quota", "tts_complete", "preview", "rendered", "published"):
            out = "out/test_app_002.mp4" if st == "rendered" else None
            cr.update_status(data, "test_app_002", st, output_path=out)
        sess["completed_ids"].append("test_app_002")
        sess["session_status"] = "completed"
        print("  [PASS] 5. Approval gate & full status lifecycle transitions verified")

        # 6. Atomic write + persistence across fresh Python subprocess ("restart")
        cr.save_registry_atomic(data, tmp_reg, REAL_SCHEMA)
        proc = subprocess.run(
            [
                sys.executable,
                str(pathlib.Path(__file__).resolve().parent / "content_registry.py"),
                "--registry",
                str(tmp_reg),
                "--schema",
                str(REAL_SCHEMA),
                "validate",
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        assert proc.returncode == 0, f"Subprocess validate failed: {proc.stdout}\n{proc.stderr}"

        proc2 = subprocess.run(
            [
                sys.executable,
                "-c",
                (
                    "import json, pathlib, sys; "
                    "d = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8')); "
                    "assert len(d['items']) == 2; "
                    "assert d['items'][0]['status'] == 'rejected'; "
                    "assert d['items'][1]['status'] == 'published' and d['items'][1]['date_approved']; "
                    "assert d['daily_sessions'][0]['niche'] == 'Horor & Misteri Psikologis'; "
                    "print('PERSIST_OK items=2 sessions=1')"
                ),
                str(tmp_reg),
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        assert proc2.returncode == 0 and "PERSIST_OK" in proc2.stdout, proc2.stderr
        print(f"  [PASS] 6. Cross-process restart persistence verified ({proc2.stdout.strip()})")

    after_hash = sha256_file(REAL_REG)
    assert before_hash == after_hash, "Real content_registry.json was modified!"
    print(f"  [PASS] 7. Real production/content_registry.json untouched (sha256={after_hash[:16]}...)")
    return 0


if __name__ == "__main__":
    print("=== Task 2 — Content Registry Isolated Validation Suite ===")
    sys.exit(run_tests())
