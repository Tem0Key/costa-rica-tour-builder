#!/usr/bin/env python3
"""Read-only, version-pinned structural audit of our application source.

The upstream v0.2.0 CLI has no multi-root exclusion option. A byte-identical
temporary workspace keeps src/ and tests/ together without analyzing supplied
widgets, handoff archives, dependencies, or generated output. No allow list is
used. Reports describe structural heuristics, not proof of bugs or AI authorship.
"""

import argparse
from collections import Counter
import hashlib
import json
import os
from pathlib import Path
import platform
import shutil
import subprocess
import tarfile
import tempfile
import urllib.request


VERSION = "0.2.0"
UPSTREAM_COMMIT = "deab9f15b9fb08e815b95a9c43c24220279a2cfe"
ARCHIVE_SHA256 = "af80470b3d7cccb7218e066f8d505d72492d00fc1736c5843955badbeef2ac0d"
ARCHIVE_URL = (
    "https://github.com/deterministic-machines/deslop-please/releases/download/"
    "v0.2.0/deslop-please-x86_64-unknown-linux-musl-v0.2.0.tar.gz"
)
MAX_DOWNLOAD_BYTES = 20 * 1024 * 1024
SOURCE_ROOTS = ("src", "tests")
CONTEXT_FILES = ("package.json", "tsconfig.json")


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def verified_tool(work):
    archive = work / "deslop.tar.gz"
    request = urllib.request.Request(ARCHIVE_URL, headers={"User-Agent": "costa-rica-deslop-audit"})
    with urllib.request.urlopen(request, timeout=30) as response:
        if not response.url.startswith("https://"):
            raise RuntimeError("Refused a non-HTTPS release redirect")
        data = response.read(MAX_DOWNLOAD_BYTES + 1)
    if len(data) > MAX_DOWNLOAD_BYTES or hashlib.sha256(data).hexdigest() != ARCHIVE_SHA256:
        raise RuntimeError("Pinned Deslop archive checksum/size verification failed")
    archive.write_bytes(data)
    executable = work / "deslop-please"
    with tarfile.open(archive, "r:gz") as bundle:
        member = bundle.getmember("deslop-please")
        if not member.isfile() or member.size > MAX_DOWNLOAD_BYTES:
            raise RuntimeError("Unexpected Deslop executable in release archive")
        stream = bundle.extractfile(member)
        if stream is None:
            raise RuntimeError("Missing Deslop executable")
        with stream:
            executable.write_bytes(stream.read(MAX_DOWNLOAD_BYTES + 1))
    executable.chmod(0o755)
    return executable


def copy_scope(project, destination):
    manifest = []
    for relative in SOURCE_ROOTS + CONTEXT_FILES:
        original = project / relative
        if not original.exists():
            raise RuntimeError(f"Required audit input is missing: {relative}")
        files = sorted(original.rglob("*")) if original.is_dir() else [original]
        for source in files:
            if source.is_symlink():
                raise RuntimeError(f"Audit input must not be a symbolic link: {source.relative_to(project)}")
            if not source.is_file():
                continue
            name = source.relative_to(project)
            target = destination / name
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, target)
            digest = hashlib.sha256(source.read_bytes()).hexdigest()
            if hashlib.sha256(target.read_bytes()).hexdigest() != digest:
                raise RuntimeError(f"Audit copy mismatch: {name}")
            manifest.append({"path": name.as_posix(), "sha256": digest})
    return manifest


def run_audit(project, output):
    if platform.system() != "Linux" or platform.machine() not in ("x86_64", "AMD64"):
        raise RuntimeError("This pinned audit runner requires Linux x86_64")
    with tempfile.TemporaryDirectory(prefix="deslop-audit-") as temporary:
        work = Path(temporary)
        workspace = work / "application"
        workspace.mkdir()
        manifest = copy_scope(project, workspace)
        write_json(output / "scope-manifest.json", manifest)
        executable = verified_tool(work)
        version = subprocess.run(
            [str(executable), "--version"], capture_output=True, text=True, check=True, timeout=10
        ).stdout.strip()
        if version != f"deslop-please {VERSION}":
            raise RuntimeError(f"Unexpected Deslop version: {version}")
        results = {}
        for format_name, filename in (("json", "deslop.json"), ("sarif", "deslop.sarif")):
            result = subprocess.run(
                [str(executable), "--lang", "ts", f"--{format_name}"],
                cwd=workspace,
                capture_output=True,
                text=True,
                timeout=180,
            )
            (output / filename).write_text(result.stdout, encoding="utf-8")
            (output / f"{format_name}-stderr.txt").write_text(result.stderr, encoding="utf-8")
            results[format_name] = result.returncode
            if result.returncode not in (0, 1):
                raise RuntimeError(f"Deslop {format_name} failed with exit code {result.returncode}")
        report = json.loads((output / "deslop.json").read_text(encoding="utf-8"))
        diagnostics = report["diagnostics"]
        if not isinstance(diagnostics, list) or report["count"] != len(diagnostics):
            raise RuntimeError("Unexpected Deslop JSON report schema")
        json.loads((output / "deslop.sarif").read_text(encoding="utf-8"))
        write_json(output / "metadata.json", {
            "tool": version,
            "upstream_commit": UPSTREAM_COMMIT,
            "archive_url": ARCHIVE_URL,
            "archive_sha256": ARCHIVE_SHA256,
            "application_commit": os.environ.get("GITHUB_SHA"),
            "commands": ["deslop-please --lang ts --json", "deslop-please --lang ts --sarif"],
            "source_roots": list(SOURCE_ROOTS),
            "context_files": list(CONTEXT_FILES),
            "scope": "Byte-identical temporary copy; no allow list or suppressed diagnostics",
            "excluded": ["public", "integration-handoff", "design-handoff", "node_modules", "dist", "scripts"],
            "exit_codes": results,
            "status": "completed-with-findings" if diagnostics else "completed-without-findings",
        })
        counts = Counter(item["lint"] for item in diagnostics)
        summary = (
            f"## Deslop structural audit\n\n"
            f"Tool: `{version}` (upstream `{UPSTREAM_COMMIT}`).\n\n"
            f"Application commit: `{os.environ.get('GITHUB_SHA', 'local')}`. "
            f"Scope: byte-identical `src/` and `tests/`, {len(manifest)} input files. "
            "Supplied widgets and generated/dependency files are outside this application audit.\n\n"
            f"Findings: **{len(diagnostics)}**. "
            "This job preserves findings for review and does not change source or suppress reports. "
            "An exit code of 1 means structural findings; a tool/infrastructure failure fails the job.\n\n"
        )
        for lint, count in sorted(counts.items()):
            summary += f"- `{lint}`: {count}\n"
        summary += "\nRaw JSON, SARIF, stderr, tool metadata, and input SHA-256 manifest are attached.\n"
        (output / "summary.md").write_text(summary, encoding="utf-8")
        if os.environ.get("GITHUB_STEP_SUMMARY"):
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as stream:
                stream.write(summary)
        print(summary)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    try:
        run_audit(Path(__file__).resolve().parents[1], output)
    except (OSError, ValueError, KeyError, RuntimeError, subprocess.SubprocessError, tarfile.TarError) as error:
        write_json(output / "error.json", {"status": "failed", "message": str(error)})
        print(f"Deslop audit failed: {error}")
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
