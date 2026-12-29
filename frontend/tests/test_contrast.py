"""Every text colour is readable on every surface, in both themes. No browser needed."""

import re
from pathlib import Path

CSS = (Path(__file__).parent.parent / "src/app/globals.css").read_text(encoding="utf-8")
SURFACES = ["background", "surface", "surface-2", "surface-3"]
TEXT = ["foreground", "fg-muted", "fg-subtle", "primary", "ok", "warn", "bad", "info", "medal"]
PAIRS = [("on-action", "action"), ("on-action", "action-hover"), ("on-feature", "feature"),
         ("on-feature-muted", "feature"), ("on-solid", "bad"), ("on-solid", "primary")]


def tokens(selector):
    block = CSS[CSS.index(f"\n{selector} {{"):]
    return dict(re.findall(r"--([\w-]+): (#[0-9a-f]{6});", block[: block.index("\n}")]))


def luminance(color):
    channels = [int(color[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    r, g, b = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def ratio(a, b):
    high, low = sorted((luminance(a), luminance(b)), reverse=True)
    return (high + 0.05) / (low + 0.05)


def test_text_is_readable_in_both_themes():
    problems = []
    for theme, selector in (("light", ":root"), ("dark", ".dark")):
        t = tokens(selector)
        ranks = [name for name in t if name.startswith(("cf-", "lc-"))]
        assert len(ranks) == 10, f"{theme}: rank colours missing"
        hues = [name[4:] for name in t if name.startswith("hue-")]
        assert len(hues) == 7, f"{theme}: hues missing"
        pairs = [(text, surface) for text in TEXT + ranks for surface in SURFACES] + PAIRS
        for hue in hues:
            ground, panel = f"ground-{hue}", f"panel-{hue}"
            pairs += [(f"hue-{hue}", surface) for surface in SURFACES + [ground]] + [("on-solid", f"hue-{hue}")]
            pairs += [(text, ground) for text in ("foreground", "fg-muted", "fg-subtle", "medal")]
            pairs += [("on-feature", panel), ("on-feature-muted", panel)]
        for text, surface in pairs:
            found = ratio(t[text], t[surface])
            if found < 4.5:
                problems.append(f"{theme}: {text} on {surface} is {found:.2f}, needs 4.5")
    assert not problems, "\n".join(problems)
