#!/usr/bin/env python3
"""새 WhereSunny 아이콘(딥 블루 배경 + 골드 해)을 원본 이미지에서 만들어 public/ 에 덮어쓴다.

원본: attachments/2026-12-16/1000040492-...jpg (2048x2048)
 - 우측 하단 별 워터마크는 주변 배경을 샘플링한 패치로 덮어 지운다(배경이 거의 단색이라 이음새 없음).
 - 배경·해의 JPEG 잡음을 대표색으로 평탄화해 축소 시 가장자리가 탁해지지 않게 한다.
 - 16/32/48 favicon.ico, 48/96/144/192 PNG, 180 apple-touch-icon.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT.parent / "attachments/2026-12-16/1000040492-437e92fc16a84899974000d14739f192.jpg"
OUT = ROOT / "public"
WORK = ROOT.parent / "tmp-favicon-1216"

# 우측 하단 워터마크(별) 영역 — 원본 좌표
WM_BOX = (1904, 1904, 1952, 1952)  # left, top, right, bottom
DONOR_SHIFT = (-256, -256)          # 순수 배경 패치 위치(8의 배수라 JPEG 블록 격자 유지)
PAD = 16

BG = np.array([0, 80, 201], np.float32)      # #0050C9 — 이미지 배경과 일치
GOLD = np.array([255, 183, 19], np.float32)  # #FFB713


def clean_source() -> np.ndarray:
    im = Image.open(SRC).convert("RGB")
    a = np.asarray(im).astype(np.float32)
    h, w, _ = a.shape

    x0, y0, x1, y1 = WM_BOX
    rx0, ry0, rx1, ry1 = x0 - PAD, y0 - PAD, x1 + PAD, y1 + PAD

    # 배경색 추정: 해가 닿지 않는 네 모서리 300x300 순수 배경
    corners = np.concatenate(
        [
            a[0:300, 0:300].reshape(-1, 3),
            a[0:300, w - 300 : w].reshape(-1, 3),
            a[h - 300 : h, 0:300].reshape(-1, 3),
            a[h - 300 : h, w - 300 : w].reshape(-1, 3),
        ]
    )
    bg_ref = corners.mean(axis=0)

    diff = np.abs(a - bg_ref).sum(axis=2)
    mask = np.zeros((h, w), bool)
    mask[ry0:ry1, rx0:rx1] = diff[ry0:ry1, rx0:rx1] > 6.0

    grown = mask.copy()
    for dy in range(-5, 6):
        for dx in range(-5, 6):
            grown |= np.roll(np.roll(mask, dy, axis=0), dx, axis=1)
    mask = grown

    donor = a[ry0 + DONOR_SHIFT[1] : ry1 + DONOR_SHIFT[1], rx0 + DONOR_SHIFT[0] : rx1 + DONOR_SHIFT[0]]
    target_ring = np.zeros((h, w), bool)
    target_ring[ry0 - 20 : ry1 + 20, rx0 - 20 : rx1 + 20] = True
    target_ring[ry0:ry1, rx0:rx1] = False
    tgt_mean = a[target_ring].mean(axis=0)
    fill = donor - donor.reshape(-1, 3).mean(axis=0) + tgt_mean

    out = a.copy()
    m = mask[ry0:ry1, rx0:rx1]
    out[ry0:ry1, rx0:rx1][m] = fill[m]
    print(f"bg_ref {bg_ref.round(1)}  target ring {tgt_mean.round(1)}  masked px {int(mask.sum())}")

    # 잡음 평탄화 — 배경/해 대표색에 가까운 픽셀은 대표색으로
    flat = out.copy()
    flat[np.abs(flat - BG).sum(axis=2) < 25] = BG
    flat[np.abs(flat - GOLD).sum(axis=2) < 25] = GOLD
    return np.clip(flat, 0, 255).astype(np.uint8)



def write_ico(path: Path, images: list[Image.Image]) -> None:
    """PNG 프레임으로 멀티 사이즈 ICO를 직접 쓴다(Pillow의 sizes 저장은 한 장만 남는다)."""
    import io
    import struct

    blobs = []
    for img in images:
        buf = io.BytesIO()
        img.convert("RGBA").save(buf, format="PNG", optimize=True)
        blobs.append(buf.getvalue())

    header = struct.pack("<HHH", 0, 1, len(images))
    dir_size = 6 + 16 * len(images)
    offset = dir_size
    entries = b""
    for img, blob in zip(images, blobs):
        w, h = img.size
        entries += struct.pack("<BBBBHHII", w % 256, h % 256, 0, 0, 1, 32, len(blob), offset)
        offset += len(blob)
    path.write_bytes(header + entries + b"".join(blobs))


def main() -> None:
    WORK.mkdir(exist_ok=True)
    flat = clean_source()
    master_img = Image.fromarray(flat)
    master_img.save(WORK / "source_clean_2048.png")
    Image.fromarray(flat).crop((1860, 1860, 2000, 2000)).resize((560, 560), Image.NEAREST).save(
        WORK / "wm_cleaned_zoom.png"
    )

    master = master_img.resize((512, 512), Image.LANCZOS)
    master.save(WORK / "master_512.png")

    # 큰 아이콘: 부드러운 LANCZOS
    for name, size in {
        "icon-48.png": 48,
        "icon-96.png": 96,
        "icon-144.png": 144,
        "icon-192.png": 192,
        "apple-touch-icon.png": 180,
    }.items():
        img = master.resize((size, size), Image.LANCZOS)
        img.save(OUT / name, optimize=True)
        print(f"wrote {name} {img.size}")

    # 탭 아이콘(16/32)은 영역 평균 축소 + 약한 샤프닝으로 또렷하게
    def tiny(size: int) -> Image.Image:
        img = master.resize((size, size), Image.BOX)
        return img.filter(ImageFilter.UnsharpMask(radius=1, percent=40))

    write_ico(OUT / "favicon.ico", [tiny(16), tiny(32), tiny(48)])
    print("wrote favicon.ico (16/32/48)")

    for size in (16, 32, 48, 192):
        tiny(size).save(WORK / f"preview-{size}.png")


if __name__ == "__main__":
    main()
