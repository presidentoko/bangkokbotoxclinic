import json
import subprocess
from pathlib import Path
from unittest.mock import MagicMock

import pytest

import scripts.deploy_hair_data as dhd
from scripts.deploy_hair_data import data_digest, validate_source_csv, run_node_build


def test_validate_source_csv_missing(tmp_path):
    with pytest.raises(FileNotFoundError):
        validate_source_csv(tmp_path / "nonexistent.csv")


def test_validate_source_csv_header_only(tmp_path):
    csv = tmp_path / "master.csv"
    csv.write_text("name,place_id\n", encoding="utf-8")
    with pytest.raises(ValueError, match="0 data rows"):
        validate_source_csv(csv)


def test_validate_source_csv_valid(tmp_path):
    csv = tmp_path / "master.csv"
    csv.write_text("name,place_id\nClinic A,ChIJ123\nClinic B,ChIJ456\n", encoding="utf-8")
    count = validate_source_csv(csv)
    assert count == 2


def test_run_node_build_success(tmp_path, monkeypatch):
    clinics_json = tmp_path / "clinics.json"
    clinics_json.write_text(
        json.dumps({"total": 214, "clinics": [{"id": "x"}]}),
        encoding="utf-8",
    )

    def fake_run(cmd, **kwargs):
        result = MagicMock()
        result.returncode = 0
        result.stdout = "[build-data] wrote 214 clinics"
        result.stderr = ""
        return result

    monkeypatch.setattr("scripts.deploy_hair_data.subprocess.run", fake_run)
    count = run_node_build(project_root=tmp_path, out_file=clinics_json)
    assert count == 214


def test_run_node_build_node_failure(tmp_path, monkeypatch):
    def fake_run(cmd, **kwargs):
        result = MagicMock()
        result.returncode = 1
        result.stdout = ""
        result.stderr = "Cannot find module 'csv-parse'"
        return result

    monkeypatch.setattr("scripts.deploy_hair_data.subprocess.run", fake_run)
    with pytest.raises(RuntimeError, match="node build failed"):
        run_node_build(project_root=tmp_path, out_file=tmp_path / "clinics.json")


def test_data_digest_ignores_generated_at():
    a = json.dumps({"generated_at": "2026-12-01", "total": 1, "clinics": [{"id": "x"}]})
    b = json.dumps({"generated_at": "2026-12-02", "total": 1, "clinics": [{"id": "x"}]})
    c = json.dumps({"generated_at": "2026-12-02", "total": 1, "clinics": [{"id": "y"}]})
    assert data_digest(a) == data_digest(b)
    assert data_digest(a) != data_digest(c)


@pytest.fixture
def pipeline(tmp_path, monkeypatch):
    """main() with build/git/deploy replaced; records which steps ran."""
    clinics = tmp_path / "clinics.json"
    clinics.write_text(json.dumps({"total": 1, "clinics": [{"id": "x"}]}), encoding="utf-8")
    calls = []
    monkeypatch.setattr(dhd, "CLINICS_JSON", clinics)
    monkeypatch.setattr(dhd, "DEPLOYED_STATE", tmp_path / "deployed")
    monkeypatch.setattr(dhd, "log", lambda msg: None)
    monkeypatch.setattr(dhd, "validate_source_csv", lambda p: 1)
    monkeypatch.setattr(dhd, "run_node_build", lambda *a: 1)
    monkeypatch.setattr(dhd, "git", lambda *a, **k: None)
    monkeypatch.setattr(dhd, "commit_and_push", lambda n: calls.append("commit") or True)
    monkeypatch.setattr(dhd, "deploy_blocker", lambda: None)
    monkeypatch.setattr(dhd, "deploy_cloudflare", lambda: calls.append("deploy"))
    return calls


def test_changed_data_commits_then_deploys_once(pipeline, monkeypatch):
    monkeypatch.setattr(dhd, "differs_from_main", lambda d: True)
    assert dhd.main() == 0
    assert pipeline == ["commit", "deploy"]
    monkeypatch.setattr(dhd, "differs_from_main", lambda d: False)
    assert dhd.main() == 0
    assert pipeline == ["commit", "deploy"]


def test_failed_deploy_is_retried_without_new_commit(pipeline, monkeypatch):
    def boom():
        raise RuntimeError("x")

    monkeypatch.setattr(dhd, "differs_from_main", lambda d: False)
    monkeypatch.setattr(dhd, "deploy_cloudflare", boom)
    assert dhd.main() == 1
    monkeypatch.setattr(dhd, "deploy_cloudflare", lambda: pipeline.append("deploy"))
    assert dhd.main() == 0
    assert pipeline == ["deploy"]


def test_blocked_tree_is_not_deployed(pipeline, monkeypatch):
    monkeypatch.setattr(dhd, "differs_from_main", lambda d: False)
    monkeypatch.setattr(dhd, "deploy_blocker", lambda: "dirty")
    assert dhd.main() == 1
    assert pipeline == []
