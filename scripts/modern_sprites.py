"""Build local Phaser atlases from supplied GIFs."""
import argparse
import hashlib
import io
import json
import math
import re
import zipfile
from pathlib import Path

from PIL import Image, ImageSequence

ROOT = Path(__file__).resolve().parents[1]
VIEWS = {"ani": "", "ani-back": "back/", "ani-shiny": "shiny/", "ani-back-shiny": "back/shiny/"}


def species():
    names = {}
    number = 0
    for name, value in re.findall(r"^  ([A-Z0-9_]+)(?: = (\d+))?,", (ROOT / "src/enums/species-id.ts").read_text(), re.M):
        number = int(value) if value else number + 1
        parts = name.lower().split("_")
        if parts[0] in ("alola", "galar", "hisui", "paldea"):
            parts.append(parts.pop(0))
        slug = "".join(parts)
        names[slug] = str(number)
        if number <= 1025:
            for form in ("mega", "mega-x", "mega-y", "primal", "gigantamax"):
                names[slug + form.replace("-", "").replace("gigantamax", "gmax")] = f"{number}-{form}"
    # Match alternate forms only when the registry specifies the sprite suffix.
    keys = dict(re.findall(r'([A-Z_0-9]+) = "([a-z0-9-]+)"', (ROOT / "src/enums/species-form-key.ts").read_text()))
    for source in (ROOT / "src/data/balance/species").glob("generation-*.ts"):
        for block in source.read_text().split("SpeciesData[SpeciesId.")[1:]:
            base = block.split("]", 1)[0].lower().replace("_", "")
            if base not in names:
                continue
            for part in block.split("new PokemonForm({")[1:]:
                fields = dict(re.findall(r'(formKey|formSpriteKey): ([^,]+),', part.split("})", 1)[0]))
                token = fields.get("formSpriteKey", "null")
                if token == "null":
                    token = fields.get("formKey", "")
                suffix = keys.get(token.removeprefix("SpeciesFormKey."), token.strip('"'))
                if not re.fullmatch("[a-z0-9-]+", suffix):
                    continue
                label = suffix.replace("-", "")
                if suffix in ("mega-original", "mega-curly", "mega-droopy", "mega-stretchy"):
                    label = suffix[5:] + "mega"
                names.setdefault(base + label, f"{names[base]}-{suffix}")
    return names


def atlas(data, target):
    digest = hashlib.sha256(data).hexdigest()
    png, meta = target.with_suffix(".png"), target.with_suffix(".json")
    if png.exists() and meta.exists():
        old = json.loads(meta.read_text())
        if old["meta"]["sha256"] == digest and old["meta"].get("padding") == 1:
            return [f["duration"] for f in old["frames"].values()]
    with Image.open(io.BytesIO(data)) as gif:
        if gif.format != "GIF" or max(gif.size) > 1024 or gif.n_frames > 1024:
            raise ValueError("unsupported GIF size, format or frame count")
        size = tuple(max(1, round(x * min(1, 96 / max(gif.size)))) for x in gif.size)
        w, h = size
        cols = math.ceil(math.sqrt(gif.n_frames))
        sheet = Image.new("RGBA", (cols*(w+2), math.ceil(gif.n_frames/cols)*(h+2)))
        frames = {}
        for i, frame in enumerate(ImageSequence.Iterator(gif)):
            x, y = i % cols * (w+2) + 1, i // cols * (h+2) + 1
            sheet.paste(frame.convert("RGBA").resize(size, Image.Resampling.LANCZOS), (x, y))
            frames[f"{i+1:04}.png"] = dict(frame=dict(x=x, y=y, w=w, h=h), rotated=False,
                trimmed=False, sourceSize=dict(w=w, h=h), spriteSourceSize=dict(x=0, y=0, w=w, h=h),
                duration=frame.info.get("duration") or 100)
    target.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(png)
    meta.write_text(json.dumps(dict(frames=frames, meta=dict(image=png.name, sha256=digest, padding=1,
        size=dict(w=sheet.width, h=sheet.height)))))
    return [f["duration"] for f in frames.values()]


def timing_index(manifest):
    """Share identical animation schedules across sprite views."""
    patterns = {}
    ids = {}
    for key, delays in manifest.items():
        ids[key] = patterns.setdefault(tuple(delays), len(patterns))
    return dict(ids=ids, patterns=list(patterns))


def build(folder, out):
    names, manifest, errors = species(), {}, {}
    expected = {str(i) for i in range(1, 1026)}
    for kind in ("normal", "shiny"):
        path = folder / f"modern-pokemon-sprites-{kind}.zip"
        with zipfile.ZipFile(path) as archive:
            for entry in sorted(archive.infolist(), key=lambda item: Path(item.filename).stem.count("-")):
                p = Path(entry.filename)
                if p.parent.name not in VIEWS or p.suffix.lower() != ".gif" or p.name.startswith("."):
                    continue
                slug = re.sub("[^a-z0-9]", "", p.stem.lower())
                female = p.stem.endswith("-f") and slug not in names
                ident = names.get(slug[:-1] if female else slug)
                if not ident:
                    errors[entry.filename] = "unmapped form"
                    continue
                ident = ("female/" if female else "") + ident
                expected.add(ident)
                key = VIEWS[p.parent.name] + ident
                try:
                    if key in manifest or entry.file_size > 32000000:
                        raise ValueError("duplicate or oversized entry")
                    manifest[key] = atlas(archive.read(entry), out / key)
                except Exception as exc:
                    errors[entry.filename] = str(exc)
    missing = sorted(prefix + name for prefix in VIEWS.values() for name in expected if prefix + name not in manifest)
    out.mkdir(exist_ok=True, parents=True)
    (out / "report.json").write_text(json.dumps(dict(errors=errors, missing=missing), indent=2))
    (out / "manifest.json").write_text(json.dumps(manifest))
    (out / "timings.json").write_text(json.dumps(timing_index(manifest), separators=(",", ":")))
    print(len(manifest), "atlases,", len(errors), "errors,", len(missing), "missing")
    return manifest


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path, nargs="?", default=Path.home() / "Downloads")
    build(parser.parse_args().folder, ROOT / "modern")
