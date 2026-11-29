#!/usr/bin/env python3
from __future__ import annotations

import argparse
import os
import stat
import sys
import tempfile
from pathlib import Path

SKILL_NAME = "workspace-operator"
REPARSE_POINT = getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0x400)


class UnsafeDestinationError(OSError):
    pass


def source_skill() -> Path:
    return Path(__file__).resolve().parents[2] / SKILL_NAME


def _lstat(path: Path) -> os.stat_result | None:
    try:
        return path.lstat()
    except FileNotFoundError:
        return None


def _is_link_or_reparse(member: os.stat_result) -> bool:
    return stat.S_ISLNK(member.st_mode) or bool(
        getattr(member, "st_file_attributes", 0) & REPARSE_POINT
    )


def _same_member(before: os.stat_result, after: os.stat_result) -> bool:
    if before.st_ino and after.st_ino:
        return before.st_dev == after.st_dev and before.st_ino == after.st_ino
    return stat.S_IFMT(before.st_mode) == stat.S_IFMT(after.st_mode)


def _require_real_directory(root: Path, path: Path) -> None:
    try:
        path.relative_to(root)
    except ValueError as exc:
        raise UnsafeDestinationError(f"destination escapes plugin root: {path}") from exc

    member = _lstat(path)
    if member is None:
        raise UnsafeDestinationError(f"destination directory is missing: {path}")
    if _is_link_or_reparse(member):
        raise UnsafeDestinationError(
            f"refusing linked or reparse-point destination: {path}"
        )
    if not stat.S_ISDIR(member.st_mode):
        raise UnsafeDestinationError(f"destination is not a directory: {path}")

    resolved = path.resolve(strict=True)
    try:
        resolved.relative_to(root)
    except ValueError as exc:
        raise UnsafeDestinationError(f"destination escapes plugin root: {path}") from exc


def _require_directory_chain(root: Path, path: Path) -> None:
    try:
        relative = path.relative_to(root)
    except ValueError as exc:
        raise UnsafeDestinationError(f"destination escapes plugin root: {path}") from exc

    current = root
    for part in relative.parts:
        current /= part
        _require_real_directory(root, current)


def _read_regular_file(path: Path, before: os.stat_result) -> bytes:
    flags = (
        os.O_RDONLY
        | getattr(os, "O_BINARY", 0)
        | getattr(os, "O_CLOEXEC", 0)
        | getattr(os, "O_NOFOLLOW", 0)
    )
    descriptor = os.open(path, flags)
    try:
        after = os.fstat(descriptor)
        if not stat.S_ISREG(after.st_mode) or not _same_member(before, after):
            raise UnsafeDestinationError(f"file changed while reading: {path}")
        with os.fdopen(descriptor, "rb", closefd=True) as handle:
            descriptor = -1
            return handle.read()
    finally:
        if descriptor >= 0:
            os.close(descriptor)


def files_under(root: Path, label: str) -> dict[str, bytes]:
    root_member = _lstat(root)
    if (
        root_member is None
        or _is_link_or_reparse(root_member)
        or not stat.S_ISDIR(root_member.st_mode)
    ):
        raise UnsafeDestinationError(f"{label} must be a real directory: {root}")

    result: dict[str, bytes] = {}

    def visit(directory: Path) -> None:
        for path in sorted(directory.iterdir(), key=lambda item: item.name.lower()):
            member = path.lstat()
            if _is_link_or_reparse(member):
                raise UnsafeDestinationError(
                    f"{label} contains a link or reparse point: {path}"
                )
            if stat.S_ISDIR(member.st_mode):
                visit(path)
            elif stat.S_ISREG(member.st_mode):
                result[path.relative_to(root).as_posix()] = _read_regular_file(
                    path, member
                )
            else:
                raise UnsafeDestinationError(
                    f"{label} contains an unsupported member: {path}"
                )

    visit(root)
    return result


def _write_exclusive(root: Path, destination: Path, data: bytes) -> None:
    _require_directory_chain(root, destination.parent)
    flags = (
        os.O_WRONLY
        | os.O_CREAT
        | os.O_EXCL
        | getattr(os, "O_BINARY", 0)
        | getattr(os, "O_CLOEXEC", 0)
        | getattr(os, "O_NOFOLLOW", 0)
    )
    descriptor = os.open(destination, flags, 0o644)
    try:
        with os.fdopen(descriptor, "wb", closefd=True) as handle:
            descriptor = -1
            if handle.write(data) != len(data):
                raise OSError(f"short write while publishing: {destination}")
            published = os.fstat(handle.fileno())
            if not stat.S_ISREG(published.st_mode):
                raise UnsafeDestinationError(
                    f"published destination is not a regular file: {destination}"
                )
    finally:
        if descriptor >= 0:
            os.close(descriptor)


def _publish_files(root: Path, target: Path, files: dict[str, bytes]) -> None:
    # Reserve every public path and file exclusively; never merge into an
    # attacker-prepared tree.
    target.mkdir()
    _require_directory_chain(root, target)

    for relative, data in files.items():
        parts = Path(relative).parts
        parent = target
        for part in parts[:-1]:
            parent /= part
            if _lstat(parent) is None:
                parent.mkdir()
            _require_directory_chain(root, parent)
        _write_exclusive(root, parent / parts[-1], data)


def _stage_files(files: dict[str, bytes], staging_root: Path) -> dict[str, bytes]:
    staged_skill = staging_root / SKILL_NAME
    staged_skill.mkdir()
    for relative, data in files.items():
        destination = staged_skill / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(data)
    return files_under(staged_skill, "private staging tree")


def install(plugin_root: Path) -> tuple[bool, str]:
    root = plugin_root.expanduser().resolve()
    if not root.is_dir():
        return False, f"target plugin root is not a directory: {root}"

    source = source_skill()
    try:
        source_files = files_under(source, "bundled source Skill")
    except (OSError, ValueError) as exc:
        return False, str(exc)
    if "SKILL.md" not in source_files:
        return False, f"bundled source Skill is missing: {source}"

    skills_root = root / "skills"
    try:
        if _lstat(skills_root) is None:
            try:
                skills_root.mkdir()
            except FileExistsError:
                pass
        _require_directory_chain(root, skills_root)
        target = skills_root / SKILL_NAME
        target_member = _lstat(target)

        if target_member is not None:
            if _is_link_or_reparse(target_member):
                raise UnsafeDestinationError(
                    f"refusing linked or reparse-point destination: {target}"
                )
            if not stat.S_ISDIR(target_member.st_mode):
                return False, f"refusing to overwrite non-directory target: {target}"
            _require_directory_chain(root, target)
            if files_under(target, "existing workspace-operator Skill") == source_files:
                return True, f"{SKILL_NAME} already current"
            return False, f"refusing to overwrite customized Skill: {target}"

        # TemporaryDirectory is private to the current user and lives outside
        # the target-controlled plugin tree.
        with tempfile.TemporaryDirectory(prefix="workspace-operator-stage-") as temporary:
            staged_files = _stage_files(source_files, Path(temporary))
            _publish_files(root, target, staged_files)
    except (OSError, ValueError) as exc:
        return False, str(exc)

    return True, f"installed {SKILL_NAME} into {target}"


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Install Plugin Autopilot's host-native workspace operations Skill into a target Plugin."
    )
    parser.add_argument("plugin_root")
    args = parser.parse_args()

    ok, message = install(Path(args.plugin_root))
    stream = sys.stdout if ok else sys.stderr
    print(message, file=stream)
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
