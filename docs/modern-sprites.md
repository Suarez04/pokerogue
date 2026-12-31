# Local battle sprites

This development preview needs the standard game assets and locales. Keep all artwork local.
Place modern-pokemon-sprites-normal.zip and modern-pokemon-sprites-shiny.zip in Downloads.
The converter reads GIFs directly under ani, ani-back, ani-shiny and ani-back-shiny inside the archives.
Run from the project root before starting Vite.

```sh
python3 -m venv .venv
.venv/bin/pip install Pillow
.venv/bin/python scripts/test_modern_sprites.py
.venv/bin/python scripts/modern_sprites.py
pnpm start:dev
```

Open http://localhost:8000/?sprites=modern for the preview. Reload without the query for classic graphics.
Restart Vite after conversion. The optional positional argument replaces Downloads with another folder.

The manifest maps game paths to matching PNG and JSON pairs under modern/ and stores per-frame delays.
The converter fits the full canvas within 96 pixels, keeps its aspect ratio and uses 100 ms for absent delays.
The game reads modern/timings.json, which shares identical delay arrays across sprites.
Check modern/report.json for unmapped names, conversion failures and missing views. Coverage uses
IDs 1–1025 and recognized forms seen in the input. Forms absent from every archive are outside this check.
Numbered variant paths and missing entries retain the existing loader. Palette-based variants can share a
base texture and need visual testing. Verify front and back alignment, shinies, Mega and regional forms,
fusions, doubles and transformations before relying on the preview. No save changes are required.

## Battle rendering

Modern mode applies linear filtering to matched sprite sheets. Rerun the converter after
upgrading to add a transparent pixel around each frame. This prevents color leaking
between adjacent frames when the camera scales the sheet.

Arena lighting, distant scenery and move effects are processed once when each texture loads.
Selected outdoor biomes have additional silhouettes and water reflections. Attack tiles use
a clipped glow. The original animation sequences, timing, target coordinates and audio remain
in place. Remove the sprites query parameter and reload to use the original rendering.
