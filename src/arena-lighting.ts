type Context = CanvasRenderingContext2D;

// Use the existing 320-unit arena coordinate system. The floor begins at y=49.
function ridge(ctx: Context, base: number, height: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 49);
  for (let x = 0; x <= 320; x += 2) {
    const slope = Math.sin(x / 33 + base) + 0.45 * Math.cos(x / 14) + 0.13 * Math.sin(x / 4);
    ctx.lineTo(x, base + height * slope);
  }
  ctx.lineTo(320, 49);
  ctx.fill();
}

function trees(ctx: Context, dense: boolean): void {
  const count = dense ? 64 : 26;
  for (let i = 0; i < count; i++) {
    const x = (i * 320) / count;
    const radius = 3 + Math.cos(i * 4) * 1.6;
    const y = 47 - (dense ? 12 : 3) * (1 + Math.sin(i * 2.4));
    ctx.fillStyle = "rgba(22,53,58,.68)";
    ctx.fillRect(x - 0.7, y, 1.4, 49 - y);
    ctx.beginPath();
    ctx.ellipse(x, y, radius, radius * 1.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(170,208,118,.31)";
    ctx.beginPath();
    ctx.arc(x + radius / 3, y - radius * 0.7, radius * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function skyline(ctx: Context, town: boolean): void {
  for (let i = 0; i < 30; i++) {
    const x = i * 11 - 2;
    const h = (town ? 4 : 9) + ((i * 17) % (town ? 6 : 24));
    const y = 49 - h;
    ctx.fillStyle = town ? "#cfb89a" : "#303451";
    ctx.fillRect(x, y, 10, h);
    ctx.fillStyle = "rgba(28,35,65,.38)";
    ctx.fillRect(x, y, 3, h);
    if (town) {
      ctx.fillStyle = i % 3 === 0 ? "#536582" : "#a8574c";
      ctx.beginPath();
      ctx.moveTo(x - 1, y);
      ctx.lineTo(x + 5, y - 4);
      ctx.lineTo(x + 11, y);
      ctx.fill();
    }
    ctx.fillStyle = "#ffdf9a";
    for (let j = 2; j < h - 1; j += 4) {
      ctx.fillRect(x + 4 + ((j + i) % 3), y + j, 1.5, 1.5);
    }
  }
}

function reflections(ctx: Context, water: boolean): void {
  for (let i = 1; i <= 110; i++) {
    const x = (i * 137) % 320;
    const y = 50 + ((i * i * 11) % 80);
    ctx.fillStyle = i % 3 === 0 ? "#fff2b240" : "#172c4826";
    ctx.fillRect(x, y, water ? 3 + (i % 13) : 1 + (i % 3), 0.65);
  }
}

/** Add distant silhouettes behind the playable area without moving the platforms. */
export function shadeHorizon(ctx: Context, key: string): void {
  const biome = key.replace(/_bg$/, "");
  const forest = ["forest", "snowy_forest", "jungle", "swamp"].includes(biome);
  const field = ["town", "grass", "tall_grass", "meadow", "plains", "graveyard", "ruins"].includes(biome);
  const water = ["lake", "sea", "island", "beach", "rockycoast"].includes(biome);
  ctx.save();
  ctx.globalAlpha = 0.78;
  if (field || forest || water) {
    ridge(ctx, 36, 6, "#6985a28c");
    ridge(ctx, 42, 4, "#376666a8");
    if (biome === "town") {
      skyline(ctx, true);
    }
    if (!water) {
      trees(ctx, forest);
    }
    reflections(ctx, water);
  } else if (["metropolis", "slum", "factory", "construction_site", "power_plant"].includes(biome)) {
    skyline(ctx, false);
  } else if (["desert", "badlands", "wasteland", "mountain", "volcano"].includes(biome)) {
    ridge(ctx, 29, 11, "#803d484d");
    ridge(ctx, 39, 7, "#56364c7a");
    ridge(ctx, 45, 3, "#49253891");
  } else if (biome.includes("cave") || biome === "abyss" || biome === "well") {
    ctx.translate(0, 49);
    ctx.scale(1, -1);
    ridge(ctx, 28, 12, "#16132d73");
    ridge(ctx, 36, 8, "#14142c99");
  }
  ctx.restore();
}
