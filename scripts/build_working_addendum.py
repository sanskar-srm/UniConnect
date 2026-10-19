"""
The measured house style of Working.pdf: page geometry, fonts, palette, table rules, and a
small block renderer that flows a document across pages.

Driven by `append_addendum.py`; the words of any one addendum live in their own content module
(`working_addendum_c.py` and so on).

Why this exists: Working.pdf was produced by a ReportLab build that was never committed,
so each earlier addendum had to re-derive the style by measuring the PDF. The measurements are
now recorded here - page geometry, the four fonts, the palette, the table rules - so the next
addendum is an edit to SPEC at the bottom of this file rather than an archaeology exercise.

How it works: pages 1 to N of Working.pdf are left exactly as they are (that is what every
addendum has promised in its own first paragraph), the new pages are appended, and the two
value lines on the cover - REVISION and COVERS - are painted over and rewritten, which is the
same patch the 15 October edition used.

Fonts come from C:\\Windows\\Fonts (Calibri and Consolas); the document embeds subsets of both.
"""

from __future__ import annotations

import os
import sys
from dataclasses import dataclass, field

from reportlab.lib.colors import Color, HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

# --------------------------------------------------------------------------- measured style

PAGE_W, PAGE_H = 595.2756, 841.8898

MARGIN_L = 59.5          # table / rule left edge
MARGIN_R = 535.7         # table / rule right edge
TEXT_L = 65.5            # body text left edge (6pt inside the rules)
TEXT_R = 529.7           # body text right edge
TEXT_W = TEXT_R - TEXT_L

HEADER_BASELINE = 37.5
HEADER_RULE_Y = 42.5
FOOTER_RULE_Y = 802.2
FOOTER_BASELINE = 815.5

CONTENT_TOP = 62.0       # first thing on a continuation page
CONTENT_BOTTOM = 790.0   # nothing may cross this

INK = HexColor("#1e293b")
MUTED = HexColor("#64748b")
RULE = HexColor("#cbd5e1")
TABLE_HEAD_BG = HexColor("#475569")
ZEBRA = HexColor("#f8fafc")
WHITE = Color(1, 1, 1)

TITLE_SIZE, TITLE_LEAD = 19.0, 26.0
H2_SIZE, H2_LEAD = 14.0, 20.0
BODY_SIZE, BODY_LEAD = 10.5, 14.0
CELL_SIZE, CELL_LEAD = 9.2, 11.5
META_SIZE = 8.5

CELL_PAD_X = 5.0
CELL_BASELINE = 14.2   # row top -> first baseline, measured
ROW_MIN_H = 22.5

REGULAR, BOLD, ITALIC, MONO = "Calibri", "Calibri-Bold", "Calibri-Italic", "Consolas"

FONT_FILES = {
    REGULAR: "calibri.ttf",
    BOLD: "calibrib.ttf",
    ITALIC: "calibrii.ttf",
    MONO: "consola.ttf",
}

HEADER_LEFT = "UniConnect - Technical Working Document"
FOOTER_LEFT = "UniLife / UniLearn academic social network"


def register_fonts() -> None:
    font_dir = os.environ.get("WINDIR", r"C:\Windows") + r"\Fonts"
    for name, filename in FONT_FILES.items():
        path = os.path.join(font_dir, filename)
        if not os.path.exists(path):
            sys.exit(f"Missing font {path}. This document is set in Calibri and Consolas.")
        pdfmetrics.registerFont(TTFont(name, path))


# --------------------------------------------------------------------------- inline runs

@dataclass
class Run:
    text: str
    font: str
    size: float


def parse_runs(text: str, size: float, base: str = REGULAR) -> list[Run]:
    """`backticks` set Consolas, **stars** bold and *one star* italic - the document's inline styles.

    Scanned in one pass rather than split on one marker and then the other, so that bold
    spanning a code span (**a `b` c**) stays bold the whole way across instead of reopening
    on the far side.
    """
    runs: list[Run] = []
    buf: list[str] = []
    bold = base == BOLD
    italic = False
    mono = False

    def flush() -> None:
        if not buf:
            return
        if mono:
            font = MONO
        elif bold:
            font = BOLD
        elif italic:
            font = ITALIC
        else:
            font = base
        runs.append(Run("".join(buf), font, size))
        buf.clear()

    index = 0
    while index < len(text):
        if not mono and text.startswith("**", index):
            flush()
            bold = not bold
            index += 2
            continue
        if not mono and text[index] == "*":
            flush()
            italic = not italic
            index += 1
            continue
        if text[index] == "`":
            flush()
            mono = not mono
            index += 1
            continue
        buf.append(text[index])
        index += 1
    flush()
    return runs


def wrap_runs(runs: list[Run], width: float) -> list[list[Run]]:
    """Greedy word wrap that keeps each word's own font - a line may mix Calibri and Consolas."""
    words: list[Run] = []
    for run in runs:
        parts = run.text.split(" ")
        for i, part in enumerate(parts):
            # Keep the space that followed a word, so "a `b` c" does not lose its gaps.
            tail = " " if i < len(parts) - 1 else ""
            if part or tail:
                words.append(Run(part + tail, run.font, run.size))

    # A single token wider than the column - a long path, an identifier - cannot be broken at
    # a space, so it is broken between characters instead. Without this it runs straight over
    # the next column.
    split: list[Run] = []
    for word in words:
        if pdfmetrics.stringWidth(word.text, word.font, word.size) <= width:
            split.append(word)
            continue
        piece = ""
        for char in word.text:
            if piece and pdfmetrics.stringWidth(piece + char, word.font, word.size) > width:
                split.append(Run(piece, word.font, word.size))
                piece = ""
            piece += char
        if piece:
            split.append(Run(piece, word.font, word.size))
    words = split

    lines: list[list[Run]] = []
    current: list[Run] = []
    used = 0.0
    for word in words:
        w = pdfmetrics.stringWidth(word.text, word.font, word.size)
        if current and used + w > width:
            while current and current[-1].text.endswith(" "):
                current[-1] = Run(current[-1].text.rstrip(), current[-1].font, current[-1].size)
            lines.append(current)
            current, used = [], 0.0
            if not word.text.strip():
                continue
        current.append(word)
        used += w
    if current:
        lines.append(current)
    return lines or [[]]


# --------------------------------------------------------------------------- blocks

@dataclass
class Para:
    text: str
    space_before: float = 0.0
    space_after: float = 8.0


@dataclass
class Heading:
    text: str
    space_before: float = 4.0
    space_after: float = 1.0


@dataclass
class Title:
    text: str


@dataclass
class Bullets:
    items: list[str]
    space_before: float = 2.0
    space_after: float = 8.0


@dataclass
class Table:
    head: list[str]
    rows: list[list[str]]
    widths: list[float]           # fractions of the full rule-to-rule width
    bold_first: bool = True
    space_before: float = 4.0
    space_after: float = 8.0
    _col_x: list[float] = field(default_factory=list)


# --------------------------------------------------------------------------- renderer

class Renderer:
    def __init__(self, path: str, first_page_number: int, date_label: str):
        self.c = canvas.Canvas(path, pagesize=(PAGE_W, PAGE_H))
        self.c.setTitle("UniConnect - Technical Working Document")
        self.c.setAuthor("UniConnect documentation build")
        self.page_number = first_page_number
        self.date_label = date_label
        self.y = CONTENT_TOP
        self.pages = 0
        self._chrome()

    # y is measured from the TOP of the page, like the measurements above; reportlab wants
    # it from the bottom, so every draw converts at the last moment.
    def _at(self, y_top: float) -> float:
        return PAGE_H - y_top

    def _chrome(self) -> None:
        c = self.c
        c.setFont(REGULAR, META_SIZE)
        c.setFillColor(MUTED)
        c.drawString(MARGIN_L, self._at(HEADER_BASELINE), HEADER_LEFT)
        c.drawRightString(MARGIN_R, self._at(HEADER_BASELINE), self.date_label)
        c.drawString(MARGIN_L, self._at(FOOTER_BASELINE), FOOTER_LEFT)
        c.drawRightString(MARGIN_R, self._at(FOOTER_BASELINE), f"Page {self.page_number}")
        c.setStrokeColor(RULE)
        c.setLineWidth(0.5)
        c.line(MARGIN_L, self._at(HEADER_RULE_Y), MARGIN_R, self._at(HEADER_RULE_Y))
        c.line(MARGIN_L, self._at(FOOTER_RULE_Y), MARGIN_R, self._at(FOOTER_RULE_Y))

    def new_page(self) -> None:
        self.c.showPage()
        self.pages += 1
        self.page_number += 1
        self.y = CONTENT_TOP
        self._chrome()

    def space_for(self, height: float) -> None:
        if self.y + height > CONTENT_BOTTOM:
            self.new_page()

    def _draw_line(self, line: list[Run], x: float, baseline: float,
                   force_font: str | None = None) -> None:
        for run in line:
            font = force_font or run.font
            self.c.setFont(font, run.size)
            self.c.drawString(x, self._at(baseline), run.text)
            x += pdfmetrics.stringWidth(run.text, font, run.size)

    # ------------------------------------------------------------------ block renderers

    def title(self, block: Title) -> None:
        self.y += 19.0
        self.c.setFillColor(INK)
        self.c.setFont(BOLD, TITLE_SIZE)
        self.c.drawString(TEXT_L, self._at(self.y), block.text)
        self.y += 9.5

    def heading(self, block: Heading) -> None:
        lines = wrap_runs(parse_runs(block.text, H2_SIZE, BOLD), TEXT_W)
        # A heading alone at the foot of a page is worse than a short page.
        self.space_for(block.space_before + len(lines) * H2_LEAD + 30)
        self.y += block.space_before
        self.c.setFillColor(INK)
        for line in lines:
            self.y += H2_LEAD - 6
            self._draw_line(line, TEXT_L, self.y, force_font=BOLD)
            self.y += 6
        self.y += block.space_after

    def para(self, block: Para) -> None:
        lines = wrap_runs(parse_runs(block.text, BODY_SIZE), TEXT_W)
        self.y += block.space_before
        for line in lines:
            self.space_for(BODY_LEAD)
            self.c.setFillColor(INK)
            self.y += BODY_LEAD
            self._draw_line(line, TEXT_L, self.y)
        self.y += block.space_after

    def bullets(self, block: Bullets) -> None:
        self.y += block.space_before
        for item in block.items:
            lines = wrap_runs(parse_runs(item, BODY_SIZE), TEXT_W - 14)
            for index, line in enumerate(lines):
                self.space_for(BODY_LEAD)
                self.c.setFillColor(INK)
                self.y += BODY_LEAD
                if index == 0:
                    self.c.setFont(REGULAR, 10.0)
                    self.c.drawString(TEXT_L, self._at(self.y), "•")
                self._draw_line(line, TEXT_L + 14, self.y)
        self.y += block.space_after

    def _row_height(self, cells: list[str], col_w: list[float],
                    bold_first: bool) -> tuple[float, list[list[list[Run]]]]:
        wrapped: list[list[list[Run]]] = []
        most = 1
        for index, cell in enumerate(cells):
            base = BOLD if (bold_first and index == 0) else REGULAR
            lines = wrap_runs(parse_runs(cell, CELL_SIZE, base), col_w[index] - 2 * CELL_PAD_X)
            wrapped.append(lines)
            most = max(most, len(lines))
        return ROW_MIN_H + (most - 1) * CELL_LEAD, wrapped

    def _draw_row(self, wrapped: list[list[list[Run]]], col_x: list[float],
                  top: float, head: bool) -> None:
        self.c.setFillColor(WHITE if head else INK)
        first_baseline = top + CELL_BASELINE
        for index, lines in enumerate(wrapped):
            baseline = first_baseline
            for line in lines:
                self._draw_line(line, col_x[index] + CELL_PAD_X, baseline,
                                force_font=BOLD if head else None)
                baseline += CELL_LEAD

    def _table_lead(self, block: Table) -> float:
        """What a table needs before it has shown anything useful - measured, not guessed."""
        full = MARGIN_R - MARGIN_L
        col_w = [fraction * full for fraction in block.widths]
        head_h, _ = self._row_height(block.head, col_w, False)
        first_h = self._row_height(block.rows[0], col_w, block.bold_first)[0] if block.rows else 0.0
        return block.space_before + head_h + first_h

    def table(self, block: Table) -> None:
        full = MARGIN_R - MARGIN_L
        col_w = [fraction * full for fraction in block.widths]
        col_x, running = [], MARGIN_L
        for w in col_w:
            col_x.append(running)
            running += w

        head_h, head_wrapped = self._row_height(block.head, col_w, False)
        body = [self._row_height(row, col_w, block.bold_first) for row in block.rows]

        self.y += block.space_before
        # Never strand a header: it needs its own height plus at least one row under it.
        self.space_for(head_h + (body[0][0] if body else 0))

        # Break points are decided before anything is drawn, so a tail of one row can be
        # avoided by pulling a row down with it - a lone row under a repeated header on an
        # otherwise empty page looks like a mistake.
        chunks: list[list[int]] = []
        current: list[int] = []
        y = self.y + head_h
        for index, (height, _) in enumerate(body):
            if current and y + height > CONTENT_BOTTOM:
                chunks.append(current)
                current = []
                y = CONTENT_TOP + head_h
            current.append(index)
            y += height
        if current:
            chunks.append(current)
        if len(chunks) > 1 and len(chunks[-1]) == 1 and len(chunks[-2]) >= 3:
            chunks[-1].insert(0, chunks[-2].pop())

        for chunk_number, chunk in enumerate(chunks):
            if chunk_number > 0:
                self.new_page()
            top = self.y
            self.c.setFillColor(TABLE_HEAD_BG)
            self.c.rect(MARGIN_L, self._at(top + head_h), full, head_h, stroke=0, fill=1)
            self._draw_row(head_wrapped, col_x, top, head=True)
            self.y += head_h

            for drawn, index in enumerate(chunk):
                height, wrapped = body[index]
                if drawn % 2 == 0:
                    self.c.setFillColor(ZEBRA)
                    self.c.rect(MARGIN_L, self._at(self.y + height), full, height, stroke=0, fill=1)
                self._draw_row(wrapped, col_x, self.y, head=False)
                self.y += height
                self.c.setStrokeColor(RULE)
                self.c.setLineWidth(0.5)
                self.c.line(MARGIN_L, self._at(self.y), MARGIN_R, self._at(self.y))

            # The frame around what this page holds.
            self.c.setStrokeColor(RULE)
            self.c.setLineWidth(0.5)
            self.c.line(MARGIN_L, self._at(top), MARGIN_R, self._at(top))
            self.c.line(MARGIN_L, self._at(top + head_h), MARGIN_R, self._at(top + head_h))
            self.c.line(MARGIN_L, self._at(top), MARGIN_L, self._at(self.y))
            self.c.line(MARGIN_R, self._at(top), MARGIN_R, self._at(self.y))

        self.y += block.space_after

    def render(self, blocks) -> None:
        for position, block in enumerate(blocks):
            # Keep a heading with the start of whatever follows it: a heading alone at the
            # bottom of a page reads as the end of a section rather than the start of one.
            if isinstance(block, Heading):
                following = blocks[position + 1] if position + 1 < len(blocks) else None
                need = block.space_before + H2_LEAD + block.space_after
                if isinstance(following, Table):
                    need += self._table_lead(following)
                else:
                    need += 3 * BODY_LEAD
                self.space_for(need)

            if isinstance(block, Title):
                self.title(block)
            elif isinstance(block, Heading):
                self.heading(block)
            elif isinstance(block, Para):
                self.para(block)
            elif isinstance(block, Bullets):
                self.bullets(block)
            elif isinstance(block, Table):
                self.table(block)
            else:
                raise TypeError(f"unknown block {block!r}")

    def save(self) -> int:
        self.c.showPage()
        self.pages += 1
        self.c.save()
        return self.pages
