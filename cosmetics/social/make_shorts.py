"""Turn a day's card-news slides into a vertical YouTube Short.

    python cosmetics/social/make_shorts.py                 # newest out/<date>/ folders
    python cosmetics/social/make_shorts.py out/2026-11-13/antiaging_retinol

Writes short.mp4 and short.txt (title + description) next to the slides.
The video is silent: the slides carry the content, and no music means no
copyright claim. The description repeats the slide caption (which already
states the formula and the price date) and adds the /check link.
"""
from __future__ import annotations

import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE / "out"
SECONDS_PER_SLIDE = 3.0
BG = "0xfdf6f3"
CHECK = "https://bangkokfillers.com/th/check"


def ffmpeg() -> str:
    import shutil
    found = shutil.which("ffmpeg")
    if found:
        return found
    pkgs = Path.home() / "AppData/Local/Microsoft/WinGet/Packages"
    for p in pkgs.glob("Gyan.FFmpeg*/**/bin/ffmpeg.exe"):
        return str(p)
    raise SystemExit("ffmpeg not found (winget install Gyan.FFmpeg)")


def make(folder: Path) -> Path | None:
    slides = sorted(folder.glob("[0-9][0-9].png"))
    if not slides:
        return None
    cmd = [ffmpeg(), "-y", "-loglevel", "error"]
    for s in slides:
        cmd += ["-loop", "1", "-t", str(SECONDS_PER_SLIDE), "-i", str(s)]
    chains = "".join(
        f"[{i}:v]scale=1080:-2,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color={BG},setsar=1,fps=30[v{i}];"
        for i in range(len(slides))
    )
    joined = "".join(f"[v{i}]" for i in range(len(slides)))
    flt = f"{chains}{joined}concat=n={len(slides)}:v=1:a=0,format=yuv420p[out]"
    video = folder / "short.mp4"
    cmd += ["-filter_complex", flt, "-map", "[out]", "-c:v", "libx264", "-preset", "medium", "-crf", "20", str(video)]
    subprocess.run(cmd, check=True)

    cap_file = folder / "caption.txt"
    caption = cap_file.read_text(encoding="utf-8").strip() if cap_file.exists() else ""
    first = caption.splitlines()[0] if caption else folder.name
    title = (first[:88] + " #Shorts").strip()
    desc = f"{caption}\n\nวางรายการส่วนผสมของสินค้าที่คุณใช้ แล้วดูคะแนนตามปัญหาผิวได้ฟรี: {CHECK}\n\n#Shorts"
    (folder / "short.txt").write_text(f"TITLE: {title}\n\nDESCRIPTION:\n{desc}\n", encoding="utf-8")
    return video


def newest_folders() -> list[Path]:
    days = sorted(d for d in OUT.iterdir() if d.is_dir() and d.name[:2] == "20")
    return [f for f in sorted(days[-1].iterdir()) if f.is_dir()] if days else []


def main() -> None:
    targets = [Path(a) for a in sys.argv[1:]] or newest_folders()
    for t in targets:
        v = make(t)
        print(v if v else f"no slides in {t}")


if __name__ == "__main__":
    main()
