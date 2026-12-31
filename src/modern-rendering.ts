import { shadeHorizon } from "#app/arena-lighting";
import Phaser from "phaser";

export const modernEnabled =
  import.meta.env.DEV && new URLSearchParams(globalThis.location?.search).get("sprites") === "modern";

type Layer = "sprite" | "arena" | "sky" | "attack" | "overlay";
const layers = new Map<string, Layer>();

/** The Phaser loader may replace the original URL with a blob before texture creation. */
export function registerLayer(key: string, folder: string, tile = false): void {
  if (!modernEnabled) {
    return;
  }
  if (folder === "arenas") {
    layers.set(key, key.endsWith("_bg") ? "sky" : "arena");
  } else if (folder === "battle_anims") {
    layers.set(key, tile ? "attack" : "overlay");
  } else if (folder === "modern") {
    layers.set(key, "sprite");
  }
}

/** Clip each bloom to its original tile so neighboring animation frames stay isolated. */
function lightAttack(ctx: CanvasRenderingContext2D, image: HTMLImageElement): void {
  const size = 96;
  for (let y = 0; y < image.height; y += size) {
    for (let x = 0; x < image.width; x += size) {
      const w = Math.min(size, image.width - x);
      const h = Math.min(size, image.height - y);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.globalAlpha = 0.55;
      ctx.filter = "blur(3px) saturate(145%) brightness(135%)";
      ctx.drawImage(image, x, y, w, h, x, y, w, h);
      ctx.restore();
    }
  }
  ctx.filter = "saturate(120%) brightness(108%)";
  ctx.drawImage(image, 0, 0);
}

/** Preserve transparency on platforms, props and full-screen move overlays. */
function lightScene(ctx: CanvasRenderingContext2D, image: HTMLImageElement, layer: Layer, key: string): void {
  const { width, height } = image;
  ctx.filter = layer === "sky" ? "blur(0.7px) saturate(115%)" : "saturate(112%) contrast(104%)";
  ctx.drawImage(image, 0, 0);
  ctx.filter = "none";
  if (layer === "overlay") {
    return;
  }
  ctx.globalCompositeOperation = "source-atop";
  const shade = ctx.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, "rgba(28,42,104,0.12)");
  shade.addColorStop(0.48, "rgba(255,214,146,0.09)");
  shade.addColorStop(1, "rgba(21,25,62,0.27)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
  if (layer === "sky") {
    shadeHorizon(ctx, key);
    const light = ctx.createRadialGradient(width * 0.68, height * 0.32, 0, width * 0.68, height * 0.32, width * 0.65);
    light.addColorStop(0, "rgba(255,239,194,0.22)");
    light.addColorStop(0.55, "rgba(255,235,200,0)");
    light.addColorStop(1, "rgba(18,24,54,0.20)");
    ctx.fillStyle = light;
    ctx.fillRect(0, 0, width, height);
  }
}

/** Process textures once on load. Keep the original frame rectangles, anchors and event clock. */
export function installModernRendering(game: Phaser.Game): void {
  if (!modernEnabled) {
    return;
  }
  game.textures.on(Phaser.Textures.Events.ADD, (key: string, texture: Phaser.Textures.Texture) => {
    const layer = layers.get(key);
    if (!layer) {
      return;
    }
    if (layer === "attack") {
      // Clamp linear sampling to the outer texel centers on tightly packed sheets.
      for (const name of texture.getFrameNames()) {
        const frame = texture.get(name);
        frame.u0 += 0.5 / frame.source.width;
        frame.u1 -= 0.5 / frame.source.width;
        frame.v0 += 0.5 / frame.source.height;
        frame.v1 -= 0.5 / frame.source.height;
      }
    }
    for (const source of texture.source) {
      renderSource(source, layer, key);
    }
  });
}

function renderSource(source: Phaser.Textures.TextureSource, layer: Layer, key: string): void {
  const image = source.image;
  if (layer !== "sprite" && image instanceof HTMLImageElement) {
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      if (layer === "attack") {
        lightAttack(ctx, image);
      } else {
        lightScene(ctx, image, layer, key);
      }
      source.updateSource(canvas);
    }
  }
  source.setFilter(Phaser.Textures.FilterMode.LINEAR);
}
