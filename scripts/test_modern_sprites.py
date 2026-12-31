import json
import tempfile
import unittest
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

from PIL import Image
from modern_sprites import build, VIEWS


class Conversion(unittest.TestCase):
    def test_round_trip(self):
        data = BytesIO()
        a = Image.new("RGBA", (8, 8))
        a.putpixel((1, 1), (255, 0, 0, 255))
        b = a.copy()
        b.putpixel((2, 2), (0, 255, 0, 255))
        a.save(data, "GIF", save_all=True, append_images=[b], duration=[60, 140])
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            out = folder / "modern"
            for kind in ("normal", "shiny"):
                with ZipFile(folder / f"modern-pokemon-sprites-{kind}.zip", "w") as z:
                    for view in VIEWS:
                        if ("shiny" in view) == (kind == "shiny"):
                            for name in ("bulbasaur", "charizard-megax", "raichu-alola", "pecharunt", "rotom-wash", "unknown"):
                                z.writestr(f"{view}/{name}.gif", data.getvalue())
                    z.writestr(f"ani/{kind}/ani/ivysaur.gif", b"invalid")
            result = build(folder, out)
            index = json.loads((out / "timings.json").read_text())
            self.assertEqual(index["patterns"], [[60, 140]])
            self.assertEqual(set(result), set(index["ids"]))
            for prefix in VIEWS.values():
                for key in ("1", "6-mega-x", "2026", "1025", "479-wash"):
                    self.assertEqual(result[prefix + key], [60, 140])
            png = out / "1.png"
            with Image.open(png) as sheet:
                self.assertEqual(sheet.getpixel((0, 0))[3], 0)
                self.assertEqual(sheet.getpixel((9, 2))[3], 0)
                self.assertEqual(sheet.getpixel((2, 2)), (255, 0, 0, 255))
                self.assertEqual(sheet.getpixel((13, 3)), (0, 255, 0, 255))
            report = json.loads((out / "report.json").read_text())
            self.assertIn("2", report["missing"])
            self.assertEqual(len(report["errors"]), 6)
            stamp = png.stat().st_mtime_ns
            self.assertEqual(result, build(folder, out))
            self.assertEqual(stamp, png.stat().st_mtime_ns)


if __name__ == "__main__":
    unittest.main()
