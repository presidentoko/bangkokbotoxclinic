"""
Hair-site daily data deploy — mirrors deploy_data_to_main.py for dental.

Flow:
  1. Validate dbd-scraper/hair/thaihairguide_master.csv exists + non-empty
  2. Run `node scripts/build-data.mjs` in thaifacialclinic-portable/ → regenerates clinics.json
  3. Only if the clinic data differs from origin/main (generated_at ignored):
     commit clinics.json to origin/main via isolated worktree and push
  4. Only if the data differs from the last successful deploy:
     OpenNext build + deploy to Cloudflare Worker thaifacialclinic-cf (account yunmincandoit)
     from this working tree. Skipped unless on branch cf-workers with no other
     uncommitted change in thaifacialclinic-portable/. A failed deploy is retried next run.

Run manually:  .venv/Scripts/python.exe scripts/deploy_hair_data.py
Scheduled:     Windows Task Scheduler "DeployHairData" (daily 10:00)
"""
from __future__ import annotations

import hashlib
import json
import shutil
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
SOURCE_CSV = REPO / "dbd-scraper" / "hair" / "thaihairguide_master.csv"
PROJECT = REPO / "thaifacialclinic-portable"
CLINICS_JSON = PROJECT / "public" / "data" / "clinics.json"
REL_CLINICS = "thaifacialclinic-portable/public/data/clinics.json"
WT = REPO.parent.parent / ".deploy-hair-wt"
LOG = REPO / "logs" / "deploy_hair_data.log"

REL_SLUGS = "thaifacialclinic-portable/data/slug_history.json"
DEPLOY_BRANCH = "cf-workers"  # branch that holds wrangler.jsonc routes + current site code
DEPLOYED_STATE = REPO / "run" / "deploy_hair_data.deployed"  # digest of the data now live
CF_SCRIPT = Path.home() / ".cf-tokens" / "cf.ps1"
CF_ACCOUNT = "yunmincandoit"
CF_LOG = REPO / "logs" / "deploy_hair_data.cf.log"
DEPLOY_TIMEOUT = 1500  # seconds

GIT_NAME = "presidentoko"
GIT_EMAIL = "chillanel22@gmail.com"


def log(msg: str) -> None:
    line = f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] {msg}"
    print(line, flush=True)
    try:
        LOG.parent.mkdir(parents=True, exist_ok=True)
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(line + "\n")
    except OSError:
        pass


def git(args, cwd, check=True, stdin=None):
    return subprocess.run(
        ["git", *args], cwd=str(cwd), text=True, encoding="utf-8",
        capture_output=True, input=stdin, check=check,
    )


def validate_source_csv(path: Path) -> int:
    """Returns data row count or raises FileNotFoundError / ValueError."""
    if not path.exists():
        raise FileNotFoundError(f"CSV not found: {path}")
    lines = path.read_text(encoding="utf-8-sig").strip().splitlines()
    data_rows = len(lines) - 1  # subtract header row
    if data_rows <= 0:
        raise ValueError(f"CSV has 0 data rows: {path}")
    return data_rows


def run_node_build(project_root: Path, out_file: Path) -> int:
    """Runs build-data.mjs, returns clinic count from generated JSON. Raises RuntimeError on failure."""
    result = subprocess.run(
        ["node", "scripts/build-data.mjs"],
        cwd=str(project_root),
        text=True,
        encoding="utf-8",
        capture_output=True,
    )
    if result.returncode != 0:
        raise RuntimeError(
            f"node build failed (exit {result.returncode}): {result.stderr.strip()[:300]}"
        )
    try:
        data = json.loads(out_file.read_text(encoding="utf-8"))
        return data.get("total", 0)
    except (json.JSONDecodeError, OSError) as e:
        raise RuntimeError(f"node build output unreadable: {e}") from e


def data_digest(text: str) -> str:
    """Hash of clinics.json without generated_at, which changes on every build."""
    data = json.loads(text)
    data.pop("generated_at", None)
    canonical = json.dumps(data, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def differs_from_main(digest: str) -> bool:
    p = git(["show", f"origin/main:{REL_CLINICS}"], REPO, check=False)
    if p.returncode != 0:
        return True
    try:
        return data_digest(p.stdout) != digest
    except json.JSONDecodeError:
        return True


def read_deployed_digest() -> str:
    try:
        return DEPLOYED_STATE.read_text(encoding="utf-8").strip()
    except OSError:
        return ""


def deploy_blocker() -> str | None:
    """Reason the working tree must not be deployed, or None."""
    branch = git(["branch", "--show-current"], REPO).stdout.strip()
    if branch != DEPLOY_BRANCH:
        return f"현재 브랜치 {branch or '(detached)'} != {DEPLOY_BRANCH}"
    status = git(["status", "--porcelain", "--untracked-files=all", "--", PROJECT.name], REPO).stdout
    generated = {REL_CLINICS, REL_SLUGS}
    others = [line[3:] for line in status.splitlines() if line[3:] not in generated]
    if others:
        return f"커밋 안 된 다른 변경 {len(others)}개: {', '.join(others[:5])}"
    if not CF_SCRIPT.exists():
        return f"배포 스크립트 없음: {CF_SCRIPT}"
    return None


def deploy_cloudflare() -> None:
    """OpenNext build + deploy through cf.ps1 (it loads the token itself). Raises RuntimeError."""
    cmd = [
        "powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", str(CF_SCRIPT),
        "-Account", CF_ACCOUNT, "-Path", str(PROJECT), "-Npm", "cf:deploy",
    ]
    CF_LOG.parent.mkdir(parents=True, exist_ok=True)
    # Output goes to a file: with pipes, a timeout would hang on the surviving grandchildren.
    with open(CF_LOG, "wb") as out:
        proc = subprocess.Popen(cmd, stdout=out, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL)
        try:
            code = proc.wait(timeout=DEPLOY_TIMEOUT)
        except subprocess.TimeoutExpired:
            subprocess.run(["taskkill", "/T", "/F", "/PID", str(proc.pid)], capture_output=True)
            raise RuntimeError(f"배포 {DEPLOY_TIMEOUT}s 초과 — 로그: {CF_LOG}") from None
    if code != 0:
        raise RuntimeError(f"배포 실패 (exit {code}) — 로그: {CF_LOG}")


def commit_and_push(clinic_count: int) -> bool:
    """Commits clinics.json on top of origin/main and pushes. False on failure."""
    # (Re)create isolated detached worktree at origin/main
    git(["worktree", "remove", "--force", str(WT)], REPO, check=False)
    if WT.exists():
        shutil.rmtree(WT, ignore_errors=True)
    try:
        git(["worktree", "add", "--detach", str(WT), "origin/main"], REPO)
    except subprocess.CalledProcessError as e:
        log(f"worktree 생성 실패 — 종료: {e.stderr.strip()[:200]}")
        return False

    try:
        # Copy clinics.json into worktree and stage
        dst = WT / REL_CLINICS
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(CLINICS_JSON, dst)
        git(["add", REL_CLINICS], WT)

        if git(["diff", "--cached", "--quiet"], WT, check=False).returncode == 0:
            return True

        # Commit
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        msg = (
            f"chore(data): auto-update hair clinics.json → {clinic_count} clinics @ {today}\n\n"
            "Automated hair data commit (isolated origin/main worktree).\n\n"
            "Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
        )
        git(
            ["-c", f"user.name={GIT_NAME}", "-c", f"user.email={GIT_EMAIL}",
             "commit", "-F", "-"],
            WT,
            stdin=msg,
        )

        # Push with retries
        pushed = False
        for i in range(1, 5):
            p = git(["push", "origin", "HEAD:main"], WT, check=False)
            if p.returncode == 0:
                pushed = True
                break
            log(f"push 재시도 {i}/4 실패: {(p.stderr or '').strip().splitlines()[-1:]}")
            time.sleep(3)

        if not pushed:
            log("push 4회 실패 — 종료 (다음 주기 재시도)")
            return False

        log(f"✅ push 완료 ({clinic_count} clinics)")
        return True
    finally:
        git(["worktree", "remove", "--force", str(WT)], REPO, check=False)
        if WT.exists():
            shutil.rmtree(WT, ignore_errors=True)


def main() -> int:
    # 1. Validate source CSV
    try:
        csv_rows = validate_source_csv(SOURCE_CSV)
    except (FileNotFoundError, ValueError) as e:
        log(f"source CSV invalid — 종료: {e}")
        return 1

    log(f"source CSV OK: {csv_rows} rows")

    # 2. Run Node.js build → regenerate clinics.json
    try:
        clinic_count = run_node_build(PROJECT, CLINICS_JSON)
    except RuntimeError as e:
        log(f"build 실패 — 종료: {e}")
        return 1

    log(f"build 완료: {clinic_count} clinics → {CLINICS_JSON}")

    if clinic_count == 0:
        log("build returned 0 clinics — 중단 (빈 데이터 배포 방지)")
        return 1

    digest = data_digest(CLINICS_JSON.read_text(encoding="utf-8"))

    # 3. Commit + push only when the data differs from origin/main
    git(["fetch", "origin", "main"], REPO, check=False)
    if differs_from_main(digest):
        if not commit_and_push(clinic_count):
            return 1
    else:
        log(f"데이터 변경 없음 (origin/main과 동일, {clinic_count} clinics) — 커밋 스킵")

    # 4. Deploy only when the data differs from what is live
    if digest == read_deployed_digest():
        log("마지막 배포와 동일 — 배포 스킵")
        return 0

    blocker = deploy_blocker()
    if blocker:
        log(f"배포 보류: {blocker}")
        return 1

    log("Cloudflare 빌드·배포 시작 (thaifacialclinic-cf)")
    try:
        deploy_cloudflare()
    except RuntimeError as e:
        log(f"{e} — 다음 주기 재시도")
        return 1

    # The build regenerates clinics.json (prebuild), so record what was actually bundled.
    DEPLOYED_STATE.parent.mkdir(parents=True, exist_ok=True)
    DEPLOYED_STATE.write_text(data_digest(CLINICS_JSON.read_text(encoding="utf-8")), encoding="utf-8")
    log(f"✅ Cloudflare 배포 완료 ({clinic_count} clinics)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
