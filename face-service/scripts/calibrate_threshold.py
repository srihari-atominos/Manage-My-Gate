"""
Pilot Threshold Calibration Script for NAHOM Face Recognition (YuNet + SFace).

Usage (inside face-service container or local Python env with models loaded):
  python scripts/calibrate_threshold.py --dataset /path/to/pilot_dataset

Expected dataset folder layout:
  pilot_dataset/
    enroll/
      staff_001/
        img1.jpg
        img2.jpg
      staff_002/
        img1.jpg
    probes/
      staff_001/        # Known staff probes (genuine attempts)
        gate_outdoor.jpg
        gate_glasses.jpg
      unknown/          # Non-enrolled visitors (impostor attempts)
        stranger1.jpg
"""

import argparse
import sys
import time
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.detector import FaceProcessingError, face_engine  # noqa: E402


def cosine_sim(a: np.ndarray, b: np.ndarray) -> float:
    return float(np.dot(a, b))


def load_embeddings_for_dir(folder: Path) -> Tuple[List[np.ndarray], List[float], int]:
    vectors: List[np.ndarray] = []
    latencies_ms: List[float] = []
    rejected = 0
    for img_path in sorted(folder.iterdir()):
        if img_path.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp"}:
            continue
        raw = img_path.read_bytes()
        t0 = time.perf_counter()
        try:
            res = face_engine.extract_embedding(raw)
            latencies_ms.append((time.perf_counter() - t0) * 1000.0)
            vectors.append(np.asarray(res.embedding, dtype=np.float32))
        except FaceProcessingError as exc:
            rejected += 1
            print(f"  [REJECTED] {img_path.name}: {exc.code} ({exc.message})")
    return vectors, latencies_ms, rejected


def main() -> None:
    parser = argparse.ArgumentParser(description="Calibrate SFace cosine threshold & margin on pilot dataset.")
    parser.add_argument("--dataset", required=True, help="Path to pilot dataset directory")
    parser.add_argument("--margin", type=float, default=0.06, help="Top-1 minus Top-2 ambiguity margin")
    args = parser.parse_args()

    dataset = Path(args.dataset)
    enroll_dir = dataset / "enroll"
    probes_dir = dataset / "probes"
    if not enroll_dir.is_dir() or not probes_dir.is_dir():
        raise SystemExit("Dataset must contain 'enroll/' and 'probes/' subdirectories.")

    face_engine.load()
    gallery: Dict[str, List[np.ndarray]] = {}
    all_latencies: List[float] = []

    print("1. Enrolling pilot volunteers...")
    for staff_dir in sorted(enroll_dir.iterdir()):
        if not staff_dir.is_dir():
            continue
        vecs, lats, _ = load_embeddings_for_dir(staff_dir)
        all_latencies.extend(lats)
        if vecs:
            gallery[staff_dir.name] = vecs[:3]
            print(f"  Enrolled {staff_dir.name}: {len(gallery[staff_dir.name])} sample(s)")

    if len(gallery) < 2:
        raise SystemExit("Need at least 2 enrolled volunteers to calibrate FAR/FRR.")

    genuine_scores: List[Tuple[str, float, float]] = []
    impostor_scores: List[Tuple[float, float]] = []

    print("\n2. Evaluating gate probes...")
    for group_dir in sorted(probes_dir.iterdir()):
        if not group_dir.is_dir():
            continue
        vecs, lats, _ = load_embeddings_for_dir(group_dir)
        all_latencies.extend(lats)
        is_unknown = group_dir.name.lower() == "unknown"

        for vec in vecs:
            scored = []
            for staff_id, ref_vecs in gallery.items():
                best = max(cosine_sim(vec, ref) for ref in ref_vecs)
                scored.append((staff_id, best))
            scored.sort(key=lambda x: x[1], reverse=True)
            top1_id, top1_score = scored[0]
            top2_score = scored[1][1] if len(scored) > 1 else -1.0

            if is_unknown:
                impostor_scores.append((top1_score, top1_score - top2_score))
            else:
                genuine_scores.append((group_dir.name, top1_score if top1_id == group_dir.name else -1.0, top1_score - top2_score))

    print("\n3. Threshold Sweep (margin=%.2f):" % args.margin)
    print(f"{'Threshold':>10} | {'FAR':>8} | {'FRR':>8} | {'Genuine':>8} | {'Impostor':>8}")
    print("-" * 55)
    for thresh in [round(0.28 + i * 0.04, 2) for i in range(9)]:
        false_accepts = sum(1 for s, m in impostor_scores if s >= thresh and m >= args.margin)
        false_rejects = sum(1 for _id, s, m in genuine_scores if s < thresh or m < args.margin)
        far = (false_accepts / len(impostor_scores)) if impostor_scores else 0.0
        frr = (false_rejects / len(genuine_scores)) if genuine_scores else 0.0
        print(f"{thresh:>10.2f} | {far:>7.2%} | {frr:>7.2%} | {len(genuine_scores):>8} | {len(impostor_scores):>8}")

    if all_latencies:
        print(
            f"\nAvg CPU Latency: {np.mean(all_latencies):.1f} ms "
            f"(p95: {np.percentile(all_latencies, 95):.1f} ms)"
        )


if __name__ == "__main__":
    main()
