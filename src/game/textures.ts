import * as THREE from 'three';

export interface VillageTextures {
  terracottaTile: THREE.CanvasTexture;
  terracottaBump: THREE.CanvasTexture;
  palmThatch: THREE.CanvasTexture;
  thatchBump: THREE.CanvasTexture;
  templeStripes: THREE.CanvasTexture;
  stadiumStripes: THREE.CanvasTexture;
  earthGround: THREE.CanvasTexture;
  earthBump: THREE.CanvasTexture;
  sandArena: THREE.CanvasTexture;
  plasterCream: THREE.CanvasTexture;
  plasterOchre: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  graniteStone: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  paddyField: THREE.CanvasTexture;
  strawYard: THREE.CanvasTexture;
  gopuramTier: THREE.CanvasTexture;
  treeBark: THREE.CanvasTexture;
  cottonWeave: THREE.CanvasTexture;
  cottonBump: THREE.CanvasTexture;
  veshtiKasavu: THREE.CanvasTexture;
  leatherGrain: THREE.CanvasTexture;
  leatherBump: THREE.CanvasTexture;
  skinBump: THREE.CanvasTexture;
  plaidBlueLungi: THREE.CanvasTexture;
  plaidBrownLungi: THREE.CanvasTexture;
  plaidDarkLungi: THREE.CanvasTexture;
  plaidShirtWarm: THREE.CanvasTexture;
  plaidShirtBrown: THREE.CanvasTexture;
  plaidShirtBlue: THREE.CanvasTexture;
  sareeMustardPlaid: THREE.CanvasTexture;
  sareeMaroonPlaid: THREE.CanvasTexture;
  pavadaiMagentaBrocade: THREE.CanvasTexture;
  pavadaiGreenBrocade: THREE.CanvasTexture;
  silkYellowZari: THREE.CanvasTexture;
  kolamPatterns: THREE.CanvasTexture[];
  contactShadow: THREE.CanvasTexture;
  waterFoam: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finishTexture(
  canvas: HTMLCanvasElement,
  {
    srgb = true,
    repeatX = 1,
    repeatY = 1,
    anisotropy = 4,
    wrap = THREE.RepeatWrapping,
  }: {
    srgb?: boolean;
    repeatX?: number;
    repeatY?: number;
    anisotropy?: number;
    wrap?: THREE.Wrapping;
  } = {},
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeTerracotta(aniso: number): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#7e301b';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#303030';
  bctx.fillRect(0, 0, 512, 512);

  const cols = 10;
  const rows = 10;
  const cw = 512 / cols;
  const ch = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = col * cw;
      const y = r * ch;
      const jitter = ((r * 17 + col * 11) % 19) - 9;
      const moss = ((r * 7 + col * 13) % 23 === 0) ? 14 : 0;

      // Sculpted rounded Mangalore barrel tile shading
      const g = ctx.createLinearGradient(x, y, x + cw, y);
      g.addColorStop(0, `rgb(${112 + jitter}, ${44 + jitter * 0.4 + moss}, ${24})`);
      g.addColorStop(0.28, `rgb(${176 + jitter}, ${78 + jitter * 0.5}, ${39})`);
      g.addColorStop(0.55, `rgb(${210 + jitter}, ${98 + jitter * 0.5}, ${48})`);
      g.addColorStop(0.85, `rgb(${144 + jitter}, ${58 + jitter * 0.4}, ${30})`);
      g.addColorStop(1, `rgb(${94 + jitter}, ${34 + jitter * 0.3}, ${18})`);
      ctx.fillStyle = g;
      ctx.fillRect(x + 1, y + 1, cw - 2, ch - 3);

      // Subtle lip highlight & overlap shadow
      ctx.fillStyle = 'rgba(255,210,165,0.16)';
      ctx.fillRect(x + 3, y + ch - 8, cw - 6, 3);
      ctx.fillStyle = 'rgba(28,8,4,0.48)';
      ctx.fillRect(x, y + ch - 4, cw, 4);

      const bg = bctx.createLinearGradient(x, y, x + cw, y);
      bg.addColorStop(0, '#222');
      bg.addColorStop(0.5, '#f2f2f2');
      bg.addColorStop(1, '#1e1e1e');
      bctx.fillStyle = bg;
      bctx.fillRect(x + 1, y + 1, cw - 2, ch - 3);
      bctx.fillStyle = '#0c0c0c';
      bctx.fillRect(x, y + ch - 4, cw, 4);
    }
  }
  return {
    color: finishTexture(c, { repeatX: 2.5, repeatY: 2.5, anisotropy: aniso }),
    bump: finishTexture(bc, { srgb: false, repeatX: 2.5, repeatY: 2.5, anisotropy: aniso }),
  };
}

function makePalmThatch(aniso: number): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#8b6d3c';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#555';
  bctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const len = 28 + Math.random() * 54;
    const shade = Math.floor((Math.random() - 0.5) * 58);
    ctx.strokeStyle = `rgb(${168 + shade}, ${134 + shade}, ${72 + Math.floor(shade * 0.55)})`;
    ctx.lineWidth = 1.6 + Math.random() * 2.4;
    const dx = (Math.random() - 0.5) * 16;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + len);
    ctx.stroke();

    const bv = Math.max(20, Math.min(240, 128 + shade * 2));
    bctx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bctx.lineWidth = 2;
    bctx.beginPath();
    bctx.moveTo(x, y);
    bctx.lineTo(x + dx, y + len);
    bctx.stroke();
  }
  for (let y = 0; y < 512; y += 64) {
    ctx.fillStyle = 'rgba(54, 36, 16, 0.34)';
    ctx.fillRect(0, y, 512, 8);
    bctx.fillStyle = '#202020';
    bctx.fillRect(0, y, 512, 8);
  }
  return {
    color: finishTexture(c, { repeatX: 2.2, repeatY: 2.2, anisotropy: aniso }),
    bump: finishTexture(bc, { srgb: false, repeatX: 2.2, repeatY: 2.2, anisotropy: aniso }),
  };
}

function makeVerticalStripes(
  redColor: string,
  whiteColor: string,
  stripeCount: number,
  repeatX: number,
  aniso: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  const w = 512 / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? whiteColor : redColor;
    ctx.fillRect(i * w, 0, w, 512);
  }
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.032)' : 'rgba(255,250,235,0.04)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 4, 4);
  }
  const dirt = ctx.createLinearGradient(0, 390, 0, 512);
  dirt.addColorStop(0, 'rgba(80,54,32,0)');
  dirt.addColorStop(1, 'rgba(72,48,28,0.42)');
  ctx.fillStyle = dirt;
  ctx.fillRect(0, 390, 512, 122);
  return finishTexture(c, { repeatX, repeatY: 1, anisotropy: aniso });
}

function makePlaster(baseHex: string, aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3400; i++) {
    const a = 0.02 + Math.random() * 0.045;
    ctx.fillStyle = Math.random() > 0.48 ? `rgba(110,78,42,${a})` : `rgba(255,255,244,${a})`;
    ctx.beginPath();
    ctx.arc(Math.random() * 512, Math.random() * 512, 3 + Math.random() * 10, 0, Math.PI * 2);
    ctx.fill();
  }
  const baseWeather = ctx.createLinearGradient(0, 420, 0, 512);
  baseWeather.addColorStop(0, 'rgba(88,62,36,0)');
  baseWeather.addColorStop(1, 'rgba(78,52,28,0.22)');
  ctx.fillStyle = baseWeather;
  ctx.fillRect(0, 420, 512, 92);
  return finishTexture(c, { repeatX: 2, repeatY: 1, anisotropy: aniso });
}

function makePlasterBump(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const v = 96 + Math.floor(Math.random() * 64);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 4 + Math.random() * 6, 3 + Math.random() * 4);
  }
  return finishTexture(c, { srgb: false, repeatX: 2, repeatY: 2, anisotropy: aniso });
}

function makeEarthGround(
  base: string,
  dark: string,
  light: string,
  aniso: number,
  rep = 6,
): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1.5 + Math.random() * 6.5;
    const isLight = Math.random() > 0.5;
    ctx.fillStyle = isLight ? light : dark;
    ctx.globalAlpha = 0.12 + Math.random() * 0.2;
    ctx.fillRect(x, y, r, r * 0.8);

    const bv = isLight ? 168 : 88;
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    bctx.fillRect(x, y, r, r * 0.8);
  }
  ctx.globalAlpha = 1;
  return {
    color: finishTexture(c, { repeatX: rep, repeatY: rep, anisotropy: aniso }),
    bump: finishTexture(bc, { srgb: false, repeatX: rep, repeatY: rep, anisotropy: aniso }),
  };
}

function makeGranite(aniso: number): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#6f695f';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#262626';
  bctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 56;
    for (let col = -1; col < 5; col++) {
      const bx = col * 128 + offset;
      const by = r * rh;
      const shade = Math.floor((Math.random() - 0.5) * 32);
      ctx.fillStyle = `rgb(${152 + shade}, ${143 + shade}, ${128 + shade})`;
      ctx.fillRect(bx + 3, by + 3, 122, rh - 6);
      // Speckled granite mineral flecks
      for (let s = 0; s < 26; s++) {
        ctx.fillStyle = s % 2 === 0 ? 'rgba(60,55,48,0.22)' : 'rgba(240,235,220,0.2)';
        ctx.fillRect(bx + 6 + Math.random() * 114, by + 6 + Math.random() * (rh - 12), 4, 3);
      }
      bctx.fillStyle = `rgb(${190 + shade}, ${190 + shade}, ${190 + shade})`;
      bctx.fillRect(bx + 3, by + 3, 122, rh - 6);
    }
  }
  return {
    color: finishTexture(c, { repeatX: 2, repeatY: 1, anisotropy: aniso }),
    bump: finishTexture(bc, { srgb: false, repeatX: 2, repeatY: 1, anisotropy: aniso }),
  };
}

function makeWoodPlank(aniso: number): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(512, 512);
  const [bc, bctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#664023';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 64) {
    const shade = Math.floor((Math.random() - 0.5) * 28);
    ctx.fillStyle = `rgb(${118 + shade}, ${76 + Math.floor(shade * 0.7)}, ${42 + Math.floor(shade * 0.5)})`;
    ctx.fillRect(0, y, 512, 60);
    ctx.fillStyle = 'rgba(24,14,8,0.52)';
    ctx.fillRect(0, y + 60, 512, 4);
    bctx.fillStyle = '#c8c8c8';
    bctx.fillRect(0, y, 512, 60);
    bctx.fillStyle = '#181818';
    bctx.fillRect(0, y + 60, 512, 4);

    for (let s = 0; s < 28; s++) {
      const sy = y + Math.random() * 56;
      ctx.strokeStyle = 'rgba(42,24,10,0.26)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.bezierCurveTo(170, sy + (Math.random() - 0.5) * 8, 340, sy + (Math.random() - 0.5) * 8, 512, sy);
      ctx.stroke();

      bctx.strokeStyle = 'rgba(90,90,90,0.4)';
      bctx.beginPath();
      bctx.moveTo(0, sy);
      bctx.lineTo(512, sy);
      bctx.stroke();
    }
  }
  return {
    color: finishTexture(c, { repeatX: 1, repeatY: 1, anisotropy: aniso }),
    bump: finishTexture(bc, { srgb: false, repeatX: 1, repeatY: 1, anisotropy: aniso }),
  };
}

/** Fine cotton weave swatch matching protagonist character sheet */
function makeCottonWeave(aniso: number): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#ece2cf';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 256; i += 4) {
    ctx.fillStyle = i % 8 === 0 ? 'rgba(182,162,130,0.16)' : 'rgba(255,252,244,0.16)';
    ctx.fillRect(i, 0, 2, 256);
    ctx.fillRect(0, i, 256, 2);

    const v = i % 8 === 0 ? 156 : 104;
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(i, 0, 2, 256);
    bctx.fillRect(0, i, 256, 2);
  }
  return {
    color: finishTexture(c, { repeatX: 2, repeatY: 2, anisotropy: aniso }),
    bump: finishTexture(bc, { srgb: false, repeatX: 2, repeatY: 2, anisotropy: aniso }),
  };
}

/** Traditional Tamil ivory Veshti with crisp golden-ochre Kasavu border stripes */
function makeVeshtiKasavu(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#f6f1e4';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle vertical drape folds
  for (let x = 0; x < 256; x += 24) {
    const fg = ctx.createLinearGradient(x, 0, x + 24, 0);
    fg.addColorStop(0, 'rgba(125,102,72,0.12)');
    fg.addColorStop(0.5, 'rgba(255,253,248,0.18)');
    fg.addColorStop(1, 'rgba(125,102,72,0.08)');
    ctx.fillStyle = fg;
    ctx.fillRect(x, 0, 24, 256);
  }

  // Authentic golden-ochre kasavu bottom hem border matching the character sheet
  ctx.fillStyle = '#e0a532';
  ctx.fillRect(0, 212, 256, 24);
  ctx.fillStyle = '#b97a1e';
  ctx.fillRect(0, 204, 256, 5);
  ctx.fillStyle = '#f7f2e6';
  ctx.fillRect(0, 236, 256, 4);
  ctx.fillStyle = '#d98f29';
  ctx.fillRect(0, 240, 256, 8);

  return finishTexture(c, { repeatX: 1, repeatY: 1, anisotropy: aniso });
}

/** Pebbled dark saddle leather swatch matching bag & sandals on sheet */
function makeLeather(aniso: number): { color: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const [c, ctx] = makeCanvas(256, 256);
  const [bc, bctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#6f4222';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1.2 + Math.random() * 2.5;
    const d = Math.floor((Math.random() - 0.5) * 34);
    ctx.fillStyle = `rgb(${110 + d}, ${66 + Math.floor(d * 0.6)}, ${34 + Math.floor(d * 0.4)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bv = Math.max(40, Math.min(220, 128 + d * 2));
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.beginPath();
    bctx.arc(x, y, r, 0, Math.PI * 2);
    bctx.fill();
  }
  return {
    color: finishTexture(c, { repeatX: 1.5, repeatY: 1.5, anisotropy: aniso }),
    bump: finishTexture(bc, { srgb: false, repeatX: 1.5, repeatY: 1.5, anisotropy: aniso }),
  };
}

/** Subtle organic skin micro-relief bump texture to eliminate smooth plastic shading */
function makeSkinBump(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const v = 114 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  return finishTexture(c, { srgb: false, repeatX: 3, repeatY: 3, anisotropy: aniso });
}

/** Authentic South Indian woven plaid / checkered cotton fabric (lungis, shirts, sarees) */
function makePlaid(
  baseHex: string,
  stripeA: string,
  stripeB: string,
  accentHex: string,
  cellSize: number,
  aniso: number,
  borderHex?: string,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle woven drape shading
  for (let x = 0; x < 256; x += 24) {
    const g = ctx.createLinearGradient(x, 0, x + 24, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.08)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.07)');
    g.addColorStop(1, 'rgba(0,0,0,0.06)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 24, 256);
  }

  for (let pos = 0; pos < 256; pos += cellSize) {
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = stripeA;
    ctx.fillRect(pos, 0, cellSize * 0.28, 256);
    ctx.fillRect(0, pos, 256, cellSize * 0.28);

    ctx.globalAlpha = 0.34;
    ctx.fillStyle = stripeB;
    ctx.fillRect(pos + cellSize * 0.45, 0, cellSize * 0.16, 256);
    ctx.fillRect(0, pos + cellSize * 0.45, 256, cellSize * 0.16);

    ctx.globalAlpha = 0.55;
    ctx.fillStyle = accentHex;
    ctx.fillRect(pos + cellSize * 0.72, 0, 2.5, 256);
    ctx.fillRect(0, pos + cellSize * 0.72, 256, 2.5);
  }
  ctx.globalAlpha = 1;

  // Fine cotton warp/weft thread grain
  for (let i = 0; i < 256; i += 4) {
    ctx.fillStyle = i % 8 === 0 ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(i, 0, 1, 256);
    ctx.fillRect(0, i, 256, 1);
  }

  if (borderHex) {
    ctx.fillStyle = borderHex;
    ctx.fillRect(0, 224, 256, 24);
    ctx.fillStyle = '#e8b948';
    ctx.fillRect(0, 219, 256, 4);
    ctx.fillRect(0, 248, 256, 4);
  }

  return finishTexture(c, { repeatX: 1, repeatY: 1, anisotropy: aniso });
}

/** Traditional Pattu Pavadai silk brocade skirt with gold motifs & wide zari border */
function makePavadaiBrocade(
  baseHex: string,
  darkFoldHex: string,
  borderHex: string,
  goldHex: string,
  aniso: number,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Soft vertical skirt pleats
  for (let x = 0; x < 256; x += 22) {
    const g = ctx.createLinearGradient(x, 0, x + 22, 0);
    g.addColorStop(0, darkFoldHex);
    g.addColorStop(0.45, 'rgba(255,240,210,0.16)');
    g.addColorStop(1, darkFoldHex);
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 22, 256);
  }

  // Scattered gold diamond zari buttis
  ctx.fillStyle = goldHex;
  for (let y = 26; y < 185; y += 34) {
    const offset = (Math.floor(y / 34) % 2) * 16;
    for (let x = 12 + offset; x < 256; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x + 5, y);
      ctx.lineTo(x, y + 6);
      ctx.lineTo(x - 5, y);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Wide ornate traditional zari lower border
  ctx.fillStyle = borderHex;
  ctx.fillRect(0, 198, 256, 58);
  ctx.fillStyle = goldHex;
  ctx.fillRect(0, 194, 256, 6);
  ctx.fillRect(0, 212, 256, 4);
  ctx.fillRect(0, 240, 256, 7);
  for (let x = 8; x < 256; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, 218);
    ctx.lineTo(x + 6, 227);
    ctx.lineTo(x, 236);
    ctx.lineTo(x - 6, 227);
    ctx.closePath();
    ctx.fill();
  }

  return finishTexture(c, { repeatX: 1.5, repeatY: 1, anisotropy: aniso });
}

function makePaddyField(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#5e882b';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 12) {
    const g = ctx.createLinearGradient(x, 0, x + 12, 0);
    g.addColorStop(0, '#446822');
    g.addColorStop(0.5, '#a4c83e');
    g.addColorStop(1, '#4c7524');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 12, 256);
  }
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = Math.random() > 0.35 ? 'rgba(222, 230, 98, 0.25)' : 'rgba(42, 72, 20, 0.3)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 10);
  }
  return finishTexture(c, { repeatX: 3, repeatY: 3, anisotropy: aniso });
}

function makeGopuramTier(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  const bgColors = ['#b43c2f', '#2e5d8c', '#c98b2e', '#32765a'];
  ctx.fillStyle = '#f2e0bd';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#a32f28';
  ctx.fillRect(0, 0, 512, 22);
  ctx.fillStyle = '#e6b843';
  ctx.fillRect(0, 22, 512, 12);
  ctx.fillStyle = '#2d6c67';
  ctx.fillRect(0, 96, 512, 32);

  const count = 8;
  const sw = 512 / count;
  for (let i = 0; i < count; i++) {
    const x = i * sw;
    ctx.fillStyle = bgColors[i % bgColors.length];
    ctx.fillRect(x + 6, 36, sw - 12, 58);
    ctx.fillStyle = '#f4d9a6';
    ctx.beginPath();
    ctx.arc(x + sw / 2, 62, 14, Math.PI, 0);
    ctx.lineTo(x + sw / 2 + 14, 92);
    ctx.lineTo(x + sw / 2 - 14, 92);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = i % 2 === 0 ? '#d95d2b' : '#2a6b9e';
    ctx.fillRect(x + sw / 2 - 5, 62, 10, 26);
    ctx.beginPath();
    ctx.arc(x + sw / 2, 56, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3db';
    ctx.fillRect(x + 2, 34, 6, 62);
    ctx.fillRect(x + sw - 8, 34, 6, 62);
  }
  return finishTexture(c, { repeatX: 1, repeatY: 1, anisotropy: aniso });
}

function makeBark(aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 256);
  ctx.fillStyle = '#5c4430';
  ctx.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? '#473322' : '#73573d';
    ctx.fillRect(0, y, 128, 6);
    ctx.fillStyle = 'rgba(25,18,12,0.34)';
    ctx.fillRect(0, y + 12, 128, 2);
  }
  return finishTexture(c, { repeatX: 1, repeatY: 4, anisotropy: aniso });
}

function makeKolam(variant: number, aniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);
  ctx.translate(256, 256);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const petals = variant === 0 ? 8 : variant === 1 ? 12 : 6;
  const drawSym = (fn: () => void) => {
    for (let i = 0; i < petals; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI * 2) / petals);
      fn();
      ctx.restore();
    }
  };
  ctx.strokeStyle = 'rgba(255, 252, 242, 0.92)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.stroke();

  if (variant === 0) {
    drawSym(() => {
      ctx.strokeStyle = 'rgba(255, 250, 238, 0.95)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, -64);
      ctx.quadraticCurveTo(44, -120, 0, -210);
      ctx.quadraticCurveTo(-44, -120, 0, -64);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(206, 86, 52, 0.72)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, -142, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 252, 240, 0.96)';
      ctx.beginPath();
      ctx.arc(0, -226, 7, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (variant === 1) {
    ctx.strokeStyle = 'rgba(246, 200, 74, 0.85)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, 118, 0, Math.PI * 2);
    ctx.stroke();
    drawSym(() => {
      ctx.strokeStyle = 'rgba(255, 252, 242, 0.95)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, -70);
      ctx.lineTo(26, -155);
      ctx.lineTo(0, -228);
      ctx.lineTo(-26, -155);
      ctx.closePath();
      ctx.stroke();
    });
  } else {
    drawSym(() => {
      ctx.strokeStyle = 'rgba(255, 250, 240, 0.94)';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(0, -116, 58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 250, 240, 0.95)';
      ctx.beginPath();
      ctx.arc(0, -116, 12, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  ctx.strokeStyle = 'rgba(255, 252, 242, 0.95)';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(214, 92, 54, 0.8)';
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();

  return finishTexture(c, { anisotropy: aniso, wrap: THREE.ClampToEdgeWrapping });
}

function makeContactShadow(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, 'rgba(22, 16, 10, 0.58)');
  g.addColorStop(0.55, 'rgba(22, 16, 10, 0.24)');
  g.addColorStop(1, 'rgba(22, 16, 10, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return finishTexture(c, { srgb: false, wrap: THREE.ClampToEdgeWrapping });
}

function makeWaterFoam(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = `rgba(235, 250, 255, ${0.15 + Math.random() * 0.4})`;
    ctx.beginPath();
    ctx.arc(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 6, 0, Math.PI * 2);
    ctx.fill();
  }
  return finishTexture(c, { repeatX: 2, repeatY: 6 });
}

export function createVillageTextures(renderer: THREE.WebGLRenderer): VillageTextures {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const list: THREE.CanvasTexture[] = [];
  const reg = (t: THREE.CanvasTexture) => {
    list.push(t);
    return t;
  };

  const tc = makeTerracotta(aniso);
  const th = makePalmThatch(aniso);
  const earth = makeEarthGround('#c6a478', '#8d6c43', '#dfcaa5', aniso, 14);
  const sand = makeEarthGround('#d49e66', '#a8703f', '#e5bd89', aniso, 5);
  const straw = makeEarthGround('#bf9a62', '#896637', '#d9be83', aniso, 4);
  const stone = makeGranite(aniso);
  const wood = makeWoodPlank(aniso);
  const cotton = makeCottonWeave(aniso);
  const leather = makeLeather(aniso);

  return {
    terracottaTile: reg(tc.color),
    terracottaBump: reg(tc.bump),
    palmThatch: reg(th.color),
    thatchBump: reg(th.bump),
    templeStripes: reg(makeVerticalStripes('#b93228', '#f6efe0', 8, 5, aniso)),
    stadiumStripes: reg(makeVerticalStripes('#c13227', '#f7f1e3', 6, 18, aniso)),
    earthGround: reg(earth.color),
    earthBump: reg(earth.bump),
    sandArena: reg(sand.color),
    plasterCream: reg(makePlaster('#f2e8d5', aniso)),
    plasterOchre: reg(makePlaster('#e6c48a', aniso)),
    plasterBump: reg(makePlasterBump(aniso)),
    graniteStone: reg(stone.color),
    stoneBump: reg(stone.bump),
    woodPlank: reg(wood.color),
    woodBump: reg(wood.bump),
    paddyField: reg(makePaddyField(aniso)),
    strawYard: reg(straw.color),
    gopuramTier: reg(makeGopuramTier(aniso)),
    treeBark: reg(makeBark(aniso)),
    cottonWeave: reg(cotton.color),
    cottonBump: reg(cotton.bump),
    veshtiKasavu: reg(makeVeshtiKasavu(aniso)),
    leatherGrain: reg(leather.color),
    leatherBump: reg(leather.bump),
    skinBump: reg(makeSkinBump(aniso)),
    plaidBlueLungi: reg(makePlaid('#3c6896', '#7ba7cf', '#234266', '#eef4fa', 36, aniso)),
    plaidBrownLungi: reg(makePlaid('#7a5b44', '#a88a70', '#4d3524', '#ede1cf', 38, aniso)),
    plaidDarkLungi: reg(makePlaid('#42403c', '#706a60', '#2b2926', '#ded9cf', 32, aniso)),
    plaidShirtWarm: reg(makePlaid('#c89c68', '#a34a3a', '#35486b', '#f2e8d5', 32, aniso)),
    plaidShirtBrown: reg(makePlaid('#8f7558', '#5e4630', '#d8cdb8', '#3c2e22', 30, aniso)),
    plaidShirtBlue: reg(makePlaid('#5c7288', '#344759', '#9ab0bf', '#d9ceb8', 32, aniso)),
    sareeMustardPlaid: reg(makePlaid('#c99438', '#8c3530', '#5a7852', '#e8b94c', 36, aniso, '#7a2626')),
    sareeMaroonPlaid: reg(makePlaid('#7a322c', '#9c4e38', '#4f1e1a', '#d9a441', 34, aniso, '#541e1b')),
    pavadaiMagentaBrocade: reg(makePavadaiBrocade('#7f2c5b', 'rgba(42,10,30,0.28)', '#621d38', '#e8b646', aniso)),
    pavadaiGreenBrocade: reg(makePavadaiBrocade('#286442', 'rgba(12,38,24,0.3)', '#1e4a32', '#e8b84c', aniso)),
    silkYellowZari: reg(makePavadaiBrocade('#cf962e', 'rgba(110,64,12,0.22)', '#6b1d28', '#f2c95e', aniso)),
    kolamPatterns: [
      reg(makeKolam(0, aniso)),
      reg(makeKolam(1, aniso)),
      reg(makeKolam(2, aniso)),
    ],
    contactShadow: reg(makeContactShadow()),
    waterFoam: reg(makeWaterFoam()),
    dispose: () => list.forEach((t) => t.dispose()),
  };
}
