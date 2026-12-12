export interface PinSpriteOptions {
  color: string;
  iconClass: string;
  selected?: boolean;
}

export interface PinSpriteImageData {
  width: number;
  height: number;
  data: Uint8ClampedArray;
  pixelRatio: number;
}

interface ResolvedGlyph {
  char: string;
  fontFamily: string;
  fontWeight: string;
}

const DEFAULT_PIN_COLOR = '#0f766e';
const DEFAULT_ICON_CLASS = 'fa-solid fa-location-dot';
const glyphCache = new Map<string, ResolvedGlyph>();

/** Reads the computed Font Awesome ::before glyph and font metadata for an icon class. */
export function resolveFontAwesomeGlyph(iconClass: string): ResolvedGlyph {
  const key = iconClass.trim() || DEFAULT_ICON_CLASS;
  const cached = glyphCache.get(key);
  if (cached) {
    return cached;
  }

  const probe = document.createElement('i');
  probe.className = key;
  probe.style.position = 'fixed';
  probe.style.visibility = 'hidden';
  probe.style.pointerEvents = 'none';
  probe.style.left = '-9999px';
  document.body.appendChild(probe);

  const beforeStyle = window.getComputedStyle(probe, '::before');
  const rawContent = beforeStyle.content;
  const fontFamily = beforeStyle.fontFamily || '"Font Awesome 7 Free"';
  const fontWeight = beforeStyle.fontWeight || '900';
  probe.remove();

  let char = '';
  if (rawContent && rawContent !== 'none' && rawContent !== 'normal') {
    // Font Awesome 7 outputs CSS alt-text syntax like `"\uf7b6" / ""` — take only the first quoted glyph.
    const match = rawContent.match(/^["'](.+?)["']/);
    if (match?.[1]) {
      char = match[1];
    }
  }

  const resolved: ResolvedGlyph = { char, fontFamily, fontWeight };
  if (char) {
    glyphCache.set(key, resolved);
  }
  return resolved;
}

/** Forces the browser to load the Font Awesome webfont face before canvas rasterization. */
export async function ensureIconFontLoaded(iconClass = DEFAULT_ICON_CLASS): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) {
    return;
  }

  const glyph = resolveFontAwesomeGlyph(iconClass);
  const sample = glyph.char || '\uf3c5';
  try {
    await Promise.all([
      document.fonts.load(`${glyph.fontWeight} 16px ${glyph.fontFamily}`, sample),
      document.fonts.load(`400 16px ${glyph.fontFamily}`, sample),
    ]);
  } catch {
    // Fallback to document.fonts.ready if specific font load fails
  }
  await document.fonts.ready;
}

/** Draws a crisp DPI-matched double-ring circular map pin with optically centered category icon. */
export function createPinSpriteImageData(options: PinSpriteOptions): PinSpriteImageData {
  const pixelRatio = Math.min(Math.max(Math.round(window.devicePixelRatio || 2), 2), 3);
  // Generous canvas padding so soft shadows and selection halos never clip
  const logicalSize = options.selected ? 78 : 66;

  const canvas = document.createElement('canvas');
  canvas.width = logicalSize * pixelRatio;
  canvas.height = logicalSize * pixelRatio;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      width: canvas.width,
      height: canvas.height,
      data: new Uint8ClampedArray(canvas.width * canvas.height * 4),
      pixelRatio,
    };
  }

  ctx.scale(pixelRatio, pixelRatio);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const cx = logicalSize / 2;
  const cy = logicalSize / 2;
  const outerRadius = options.selected ? 24 : 20;
  const innerRadius = options.selected ? 20 : 16.5;
  const accentColor = options.color?.trim() || DEFAULT_PIN_COLOR;

  // Selection halo ring
  if (options.selected) {
    ctx.beginPath();
    ctx.arc(cx, cy, outerRadius + 7, 0, Math.PI * 2);
    ctx.fillStyle = `${accentColor}38`;
    ctx.fill();
  }

  // Outer white badge with modern soft elevation shadow
  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
  ctx.shadowBlur = options.selected ? 12 : 9;
  ctx.shadowOffsetY = options.selected ? 4 : 3;

  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  // Crisp outer border so white frame stays sharp on light tiles
  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
  ctx.stroke();

  // Inner category-colored disc
  ctx.beginPath();
  ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2);
  ctx.fillStyle = accentColor;
  ctx.fill();

  // Subtle top highlight sheen for a modern tactile feel
  const sheen = ctx.createLinearGradient(cx, cy - innerRadius, cx, cy + innerRadius);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.08)');
  ctx.beginPath();
  ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2);
  ctx.fillStyle = sheen;
  ctx.fill();

  // Optically centered white category icon using actual glyph ink bounds
  const glyph = resolveFontAwesomeGlyph(options.iconClass);
  const fallback = glyph.char ? glyph : resolveFontAwesomeGlyph(DEFAULT_ICON_CLASS);
  if (fallback.char) {
    const fontSize = options.selected ? 19 : 16;
    ctx.font = `${fallback.fontWeight} ${fontSize}px ${fallback.fontFamily}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    const metrics = ctx.measureText(fallback.char);
    const ascent = metrics.actualBoundingBoxAscent || fontSize * 0.72;
    const descent = metrics.actualBoundingBoxDescent || fontSize * 0.14;
    const opticalY = Math.round((cy + (ascent - descent) / 2) * 2) / 2;

    ctx.fillText(fallback.char, cx, opticalY);
  }

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return {
    width: canvas.width,
    height: canvas.height,
    data: new Uint8ClampedArray(imageData.data),
    pixelRatio,
  };
}
