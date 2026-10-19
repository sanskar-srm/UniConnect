"""
Appends an addendum to Working.pdf, in the document's own house style.

    python scripts/append_addendum.py --check      # render the addendum alone, touch nothing
    python scripts/append_addendum.py              # append it to Working.pdf, patching the cover

Pages 1 to N of Working.pdf are left byte-for-byte as they are - which is what every addendum
promises in its own first paragraph - except for the two value lines on the cover, REVISION and
COVERS, which are painted over and rewritten. That is the same patch the 15 October edition used
(its white cover rectangles are still in the file).

The measured house style lives in `build_working_addendum.py`; the words live in a content module
such as `working_addendum_c.py`. A future addendum copies that content module, rewrites it, and
passes `--content working_addendum_d`.
"""

from __future__ import annotations

import argparse
import importlib
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)

import fitz  # noqa: E402  (after sys.path, so the sibling modules import)

from build_working_addendum import Renderer, register_fonts  # noqa: E402

CALIBRI = os.path.join(os.environ.get("WINDIR", r"C:\Windows"), "Fonts", "calibri.ttf")
COVER_INK = (0.1176, 0.1608, 0.2314)

# Measured off the cover: the two value columns sit at x=150.2, with baselines at 683.6 and
# 706.3. The boxes are the white rectangles the previous patch left behind.
# The boxes start just right of the REVISION / COVERS labels and run to the page edge, so a
# previous value longer than the new one cannot peep out from under it.
COVER_FIELDS = (
    (fitz.Rect(150.0, 673.5, 590.0, 687.6), 683.6),
    (fitz.Rect(150.0, 696.2, 590.0, 710.6), 706.3),
)


def patch_cover(page, revision: str, covers: str) -> None:
    for box, _ in COVER_FIELDS:
        page.add_redact_annot(box, fill=(1, 1, 1))
    # Remove the superseded text itself. Without this the old revision stays in the file and
    # comes back out of any text extraction - which is how the 15 October patch left it.
    page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE,
                          graphics=fitz.PDF_REDACT_LINE_ART_NONE)

    for (_, baseline), text in zip(COVER_FIELDS, (revision, covers)):
        page.insert_text((150.2, baseline), text, fontname="cali", fontfile=CALIBRI,
                         fontsize=11.0, color=COVER_INK)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pdf", default=os.path.join(ROOT, "Working.pdf"))
    parser.add_argument("--content", default="working_addendum_c",
                        help="the content module to render (default: working_addendum_c)")
    parser.add_argument("--check", action="store_true",
                        help="render the addendum on its own and leave Working.pdf alone")
    args = parser.parse_args()

    register_fonts()
    content = importlib.import_module(args.content)

    existing = fitz.open(args.pdf)
    first_page = existing.page_count + 1

    out = os.path.join(ROOT, "_addendum_preview.pdf") if args.check else os.path.join(
        os.environ.get("TEMP", ROOT), "uniconnect_addendum.pdf")

    renderer = Renderer(out, first_page, content.DATE_LABEL)
    renderer.render(content.BLOCKS)
    pages = renderer.save()
    print(f"Rendered {pages} pages, numbered {first_page}-{first_page + pages - 1}")

    if args.check:
        print(f"--check: wrote {out}; {os.path.basename(args.pdf)} untouched")
        return

    patch_cover(existing[0], content.REVISION_LINE, content.COVERS_LINE)
    existing.insert_pdf(fitz.open(out))

    # PyMuPDF refuses a non-incremental save over the file it has open, and an incremental one
    # would only grow a 5 MB document, so it is written beside it and moved into place.
    staged = args.pdf + ".new"
    existing.save(staged, garbage=3, deflate=True)
    pages = existing.page_count
    existing.close()
    os.replace(staged, args.pdf)
    print(f"{os.path.basename(args.pdf)}: now {pages} pages")


if __name__ == "__main__":
    main()
