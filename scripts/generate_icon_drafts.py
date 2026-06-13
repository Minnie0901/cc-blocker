from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter


SIZES = (16, 48, 128)
SCALE = 8
OUT_DIR = Path("icon-drafts")


LETTER_PATTERNS = {
    "B": ["1110", "1001", "1110", "1001", "1110"],
    "L": ["1000", "1000", "1000", "1000", "1111"],
    "O": ["1110", "1001", "1001", "1001", "1110"],
    "C": ["1111", "1000", "1000", "1000", "1111"],
    "K": ["1001", "1010", "1100", "1010", "1001"],
    "E": ["1111", "1000", "1110", "1000", "1111"],
    "R": ["1110", "1001", "1110", "1010", "1001"],
}


DRAFTS = [
    {
        "name": "draft-1",
        "text_alpha": 82,
        "blocker": (18, 22, 30, 238),
        "blocker_y": 0.46,
        "blocker_h": 0.23,
        "radius": 0.07,
        "border": (36, 44, 56, 235),
        "shadow": 42,
    },
    {
        "name": "draft-2",
        "text_alpha": 96,
        "blocker": (8, 10, 14, 246),
        "blocker_y": 0.39,
        "blocker_h": 0.28,
        "radius": 0.12,
        "border": (8, 10, 14, 245),
        "shadow": 34,
    },
    {
        "name": "draft-3",
        "text_alpha": 76,
        "blocker": (27, 31, 38, 232),
        "blocker_y": 0.53,
        "blocker_h": 0.20,
        "radius": 0.035,
        "border": (20, 24, 31, 230),
        "shadow": 24,
    },
    {
        "name": "draft-4",
        "text_alpha": 88,
        "blocker": (0, 0, 0, 236),
        "blocker_y": 0.43,
        "blocker_h": 0.24,
        "radius": 0.04,
        "border": (0, 0, 0, 245),
        "shadow": 20,
    },
    {
        "name": "draft-5",
        "text_alpha": 70,
        "blocker": (21, 29, 38, 242),
        "blocker_y": 0.48,
        "blocker_h": 0.26,
        "radius": 0.09,
        "border": (21, 29, 38, 248),
        "shadow": 46,
    },
]


def rounded(draw, box, radius, fill, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def draw_word(draw, c, alpha):
    word = "BLOCKER"
    cols = sum(len(LETTER_PATTERNS[ch][0]) for ch in word) + (len(word) - 1)
    cell = int(c * 0.032)
    width = cols * cell
    height = 5 * cell
    x = int((c - width) / 2)
    y = int(c * 0.32)
    color = (25, 29, 34, alpha)

    for ch in word:
        pattern = LETTER_PATTERNS[ch]
        for row, line in enumerate(pattern):
            for col, value in enumerate(line):
                if value != "1":
                    continue
                x0 = x + col * cell
                y0 = y + row * cell
                draw.rounded_rectangle(
                    (x0, y0, x0 + int(cell * 0.78), y0 + int(cell * 0.78)),
                    radius=max(1, int(cell * 0.12)),
                    fill=color,
                )
        x += (len(pattern[0]) + 1) * cell


def draw_focus_blocker(img, spec):
    c = img.width
    blocker = Image.new("RGBA", img.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(blocker)

    x0 = int(c * 0.12)
    x1 = int(c * 0.88)
    y0 = int(c * spec["blocker_y"])
    y1 = int(y0 + c * spec["blocker_h"])
    radius = int(c * spec["radius"])
    box = (x0, y0, x1, y1)

    if spec["shadow"]:
        shadow = Image.new("RGBA", img.size, (0, 0, 0, 0))
        shadow_draw = ImageDraw.Draw(shadow)
        rounded(
            shadow_draw,
            (x0, y0 + int(c * 0.025), x1, y1 + int(c * 0.025)),
            radius,
            (0, 0, 0, spec["shadow"]),
        )
        img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(max(1, int(c * 0.025)))))

    rounded(draw, box, radius, spec["blocker"])

    # Focus style: solid dark cover with a very restrained glass edge.
    highlight_h = max(1, int(c * 0.018))
    rounded(
        draw,
        (x0 + int(c * 0.035), y0 + int(c * 0.045), x1 - int(c * 0.035), y0 + int(c * 0.045) + highlight_h),
        int(highlight_h / 2),
        (255, 255, 255, 72),
    )
    rounded(draw, box, radius, None, spec["border"], max(1, int(c * 0.012)))
    img.alpha_composite(blocker)


def make_icon(size, spec):
    c = size * SCALE
    img = Image.new("RGBA", (c, c), (255, 255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw_word(draw, c, spec["text_alpha"])
    draw_focus_blocker(img, spec)
    return img.resize((size, size), Image.Resampling.LANCZOS)


def make_preview():
    previews = []
    for spec in DRAFTS:
        imgs = {
            128: Image.open(OUT_DIR / spec["name"] / "icon128.png").convert("RGBA"),
            48: Image.open(OUT_DIR / spec["name"] / "icon48.png").convert("RGBA"),
            16: Image.open(OUT_DIR / spec["name"] / "icon16.png").convert("RGBA"),
        }
        previews.append((spec["name"], imgs))

    tile_w = 168
    tile_h = 206
    sheet = Image.new("RGBA", (tile_w * len(previews), tile_h), (247, 244, 238, 255))
    draw = ImageDraw.Draw(sheet)
    for idx, (name, imgs) in enumerate(previews):
        x = idx * tile_w
        sheet.alpha_composite(imgs[128], (x + 20, 8))
        sheet.alpha_composite(imgs[48], (x + 46, 142))
        visible_16 = imgs[16].resize((32, 32), Image.Resampling.NEAREST)
        sheet.alpha_composite(visible_16, (x + 98, 150))
        draw.text((x + 52, 184), name, fill=(28, 32, 38, 255))
    sheet.save(OUT_DIR / "all-drafts-preview.png")


def main():
    OUT_DIR.mkdir(exist_ok=True)
    for spec in DRAFTS:
        draft_dir = OUT_DIR / spec["name"]
        draft_dir.mkdir(exist_ok=True)
        for size in SIZES:
            make_icon(size, spec).save(draft_dir / f"icon{size}.png")
    make_preview()


if __name__ == "__main__":
    main()
