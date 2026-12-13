import re
import sys
from collections import defaultdict
from pathlib import Path


def main() -> int:
    directory = Path("app/migrations")
    if not directory.is_dir():
        print(f"Migration directory missing: {directory}", file=sys.stderr)
        return 1

    filenames_by_number: dict[int, list[str]] = defaultdict(list)
    for path in sorted(directory.glob("*.sql")):
        if prefix := re.match(r"[0-9]+", path.name):
            filenames_by_number[int(prefix[0])].append(path.name)

    duplicates = {
        number: filenames
        for number, filenames in filenames_by_number.items()
        if len(filenames) > 1
    }
    for number, filenames in duplicates.items():
        print(
            f"Duplicate migration number {number}: {', '.join(filenames)}",
            file=sys.stderr,
        )
    return int(bool(duplicates))


if __name__ == "__main__":
    sys.exit(main())
