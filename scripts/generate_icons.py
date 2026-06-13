from PIL import Image, ImageDraw, ImageFilter


SIZES = (16, 48, 128)
SCALE = 8


def rounded_rect(draw, box, radius, fill, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def draw_crosshatch(draw, box, color_a, color_b, spacing, width):
    x0, y0, x1, y1 = box
    span = (x1 - x0) + (y1 - y0)
    for offset in range(-span, span * 2, spacing):
        draw.line((x0 + offset, y1, x0 + offset + span, y1 - span), fill=color_a, width=width)
        draw.line((x0 + offset, y0, x0 + offset + span, y0 + span), fill=color_b, width=width)


def make_icon(size):
    c = size * SCALE
    img = Image.new("RGBA", (c, c), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    pad = int(c * 0.09)
    outer = (pad, pad, c - pad, c - pad)
    radius = int(c * 0.18)

    shadow = Image.new("RGBA", img.size, (0, 0, 0, 0))
    shadow_draw = ImageDraw.Draw(shadow)
    rounded_rect(
        shadow_draw,
        (outer[0], outer[1] + int(c * 0.025), outer[2], outer[3] + int(c * 0.025)),
        radius,
        (0, 0, 0, 70),
    )
    img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(max(1, int(c * 0.025)))))

    rounded_rect(draw, outer, radius, (12, 17, 29, 255))
    rounded_rect(draw, outer, radius, None, (255, 255, 255, 38), max(1, int(c * 0.012)))

    glow = Image.new("RGBA", img.size, (0, 0, 0, 0))
    glow_draw = ImageDraw.Draw(glow)
    glow_draw.ellipse((int(c * 0.08), int(c * 0.08), int(c * 0.78), int(c * 0.72)), fill=(29, 138, 114, 48))
    img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(max(1, int(c * 0.06)))))

    # Subtitle text lines, partially hidden by the blocker.
    line_h = max(1, int(c * 0.045))
    text_left = int(c * 0.25)
    text_right = int(c * 0.75)
    text_y1 = int(c * 0.43)
    text_y2 = int(c * 0.54)
    rounded_rect(draw, (text_left, text_y1, text_right, text_y1 + line_h), int(line_h / 2), (245, 248, 250, 210))
    rounded_rect(draw, (int(c * 0.31), text_y2, int(c * 0.69), text_y2 + line_h), int(line_h / 2), (245, 248, 250, 170))

    # Main blocker strip.
    strip_box = (int(c * 0.15), int(c * 0.52), int(c * 0.85), int(c * 0.72))
    strip_radius = int(c * 0.06)
    strip = Image.new("RGBA", img.size, (0, 0, 0, 0))
    strip_draw = ImageDraw.Draw(strip)
    rounded_rect(strip_draw, strip_box, strip_radius, (233, 239, 244, 226))
    draw_crosshatch(
        strip_draw,
        strip_box,
        (10, 16, 28, 140),
        (10, 16, 28, 88),
        max(7, int(c * 0.07)),
        max(1, int(c * 0.013)),
    )

    mask = Image.new("L", img.size, 0)
    mask_draw = ImageDraw.Draw(mask)
    rounded_rect(mask_draw, strip_box, strip_radius, 255)
    clipped_strip = Image.new("RGBA", img.size, (0, 0, 0, 0))
    clipped_strip.paste(strip, (0, 0), mask)
    img.alpha_composite(clipped_strip)
    rounded_rect(draw, strip_box, strip_radius, None, (255, 255, 255, 205), max(1, int(c * 0.014)))

    # Small drag handle cue, not a plus button.
    handle_x = int(c * 0.73)
    handle_y = int(c * 0.62)
    dot_r = max(1, int(c * 0.012))
    for row in range(2):
        for col in range(3):
            cx = handle_x + col * int(c * 0.04)
            cy = handle_y + row * int(c * 0.04)
            draw.ellipse((cx - dot_r, cy - dot_r, cx + dot_r, cy + dot_r), fill=(29, 138, 114, 190))

    return img.resize((size, size), Image.Resampling.LANCZOS)


if __name__ == "__main__":
    for icon_size in SIZES:
        make_icon(icon_size).save(f"icon{icon_size}.png")
