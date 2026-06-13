from PIL import Image, ImageDraw, ImageFilter


SIZES = (16, 48, 128)
SCALE = 8


def rounded_mask(size, radius):
    mask = Image.new("L", size, 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle((0, 0, size[0] - 1, size[1] - 1), radius=radius, fill=255)
    return mask


def draw_crosshatch(layer, box, color_a, color_b, spacing, width):
    x0, y0, x1, y1 = box
    draw = ImageDraw.Draw(layer)
    span = (x1 - x0) + (y1 - y0)
    for offset in range(-span, span * 2, spacing):
      draw.line((x0 + offset, y1, x0 + offset + span, y1 - span), fill=color_a, width=width)
      draw.line((x0 + offset, y0, x0 + offset + span, y0 + span), fill=color_b, width=width)


def make_icon(size):
    canvas_size = size * SCALE
    img = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    pad = int(canvas_size * 0.09)
    radius = int(canvas_size * 0.22)
    base_box = (pad, pad, canvas_size - pad, canvas_size - pad)

    shadow = Image.new("RGBA", img.size, (0, 0, 0, 0))
    shadow_draw = ImageDraw.Draw(shadow)
    shadow_draw.rounded_rectangle(
        (base_box[0], base_box[1] + int(canvas_size * 0.025), base_box[2], base_box[3] + int(canvas_size * 0.025)),
        radius=radius,
        fill=(0, 0, 0, 78),
    )
    img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(int(canvas_size * 0.025))))

    draw.rounded_rectangle(base_box, radius=radius, fill=(17, 24, 39, 255))
    draw.rounded_rectangle(base_box, radius=radius, outline=(255, 255, 255, 34), width=max(1, int(canvas_size * 0.015)))

    bar_x0 = int(canvas_size * 0.18)
    bar_y0 = int(canvas_size * 0.42)
    bar_x1 = int(canvas_size * 0.82)
    bar_y1 = int(canvas_size * 0.62)
    bar_radius = int(canvas_size * 0.055)
    bar_box = (bar_x0, bar_y0, bar_x1, bar_y1)

    bar = Image.new("RGBA", img.size, (0, 0, 0, 0))
    bar_draw = ImageDraw.Draw(bar)
    bar_draw.rounded_rectangle(bar_box, radius=bar_radius, fill=(236, 242, 248, 222))
    draw_crosshatch(
        bar,
        bar_box,
        (15, 23, 42, 130),
        (15, 23, 42, 82),
        max(8, int(canvas_size * 0.075)),
        max(1, int(canvas_size * 0.012)),
    )
    mask = rounded_mask((bar_x1 - bar_x0 + 1, bar_y1 - bar_y0 + 1), bar_radius)
    clipped = Image.new("RGBA", img.size, (0, 0, 0, 0))
    clipped.paste(bar.crop((bar_x0, bar_y0, bar_x1 + 1, bar_y1 + 1)), (bar_x0, bar_y0), mask)
    img.alpha_composite(clipped)
    draw.rounded_rectangle(bar_box, radius=bar_radius, outline=(255, 255, 255, 190), width=max(1, int(canvas_size * 0.018)))

    plus_center = (int(canvas_size * 0.73), int(canvas_size * 0.28))
    plus_radius = int(canvas_size * 0.105)
    draw.ellipse(
        (
            plus_center[0] - plus_radius,
            plus_center[1] - plus_radius,
            plus_center[0] + plus_radius,
            plus_center[1] + plus_radius,
        ),
        fill=(29, 138, 114, 255),
        outline=(255, 255, 255, 210),
        width=max(1, int(canvas_size * 0.018)),
    )
    plus_len = int(canvas_size * 0.052)
    plus_width = max(1, int(canvas_size * 0.018))
    draw.line((plus_center[0] - plus_len, plus_center[1], plus_center[0] + plus_len, plus_center[1]), fill=(255, 255, 255, 255), width=plus_width)
    draw.line((plus_center[0], plus_center[1] - plus_len, plus_center[0], plus_center[1] + plus_len), fill=(255, 255, 255, 255), width=plus_width)

    return img.resize((size, size), Image.Resampling.LANCZOS)


if __name__ == "__main__":
    for icon_size in SIZES:
        make_icon(icon_size).save(f"icon{icon_size}.png")
