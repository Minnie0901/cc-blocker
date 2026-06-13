from pathlib import Path

from PIL import Image, ImageDraw

from generate_icon_drafts import DRAFTS, SIZES, make_icon


ROOT = Path(__file__).resolve().parent.parent
OFFICIAL_SPEC = next(spec for spec in DRAFTS if spec["name"] == "draft-3")


def make_preview():
    icons = {
        128: Image.open(ROOT / "icon128.png").convert("RGBA"),
        48: Image.open(ROOT / "icon48.png").convert("RGBA"),
        16: Image.open(ROOT / "icon16.png").convert("RGBA"),
    }
    sheet = Image.new("RGBA", (420, 220), (247, 244, 238, 255))
    draw = ImageDraw.Draw(sheet)

    sheet.alpha_composite(icons[128], (28, 28))
    sheet.alpha_composite(icons[48], (212, 62))
    sheet.alpha_composite(icons[16].resize((48, 48), Image.Resampling.NEAREST), (312, 62))

    draw.text((54, 168), "128px", fill=(28, 32, 38, 255))
    draw.text((214, 122), "48px", fill=(28, 32, 38, 255))
    draw.text((306, 122), "16px preview", fill=(28, 32, 38, 255))
    sheet.save(ROOT / "icon-preview.png")


def main():
    for icon_size in SIZES:
        make_icon(icon_size, OFFICIAL_SPEC).save(ROOT / f"icon{icon_size}.png")
    make_preview()


if __name__ == "__main__":
    main()
