import QRCode from 'qrcode';
import type { RestaurantSettings } from '../types/menu';

/**
 * Generates a crisp high-resolution QR code PNG data URL for the permanent menu URL.
 */
export async function generateQrCodeDataUrl(url: string, size: number = 1024): Promise<string> {
  return QRCode.toDataURL(url, {
    width: size,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#181512',
      light: '#FFFFFF',
    },
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذر تحميل الصورة'));
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Renders a print-ready PNG poster (1200x1680) featuring the restaurant logo,
 * restaurant name, permanent QR code, and "امسح الكود للاطلاع على المنيو".
 */
export async function generatePrintablePosterPng(
  url: string,
  restaurant: RestaurantSettings,
): Promise<string> {
  const width = 1200;
  const height = 1680;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذر إنشاء لوحة الطباعة.');
  }

  // Wait for custom Arabic fonts when available
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  // Warm alabaster background
  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural outer frame
  ctx.strokeStyle = '#E5DEC9';
  ctx.lineWidth = 4;
  drawRoundedRect(ctx, 48, 48, width - 96, height - 96, 40);
  ctx.stroke();

  // Inner espresso header band
  ctx.fillStyle = '#181512';
  drawRoundedRect(ctx, 88, 88, width - 176, 330, 28);
  ctx.fill();

  let titleY = 230;

  // Restaurant logo if present
  if (restaurant.logo_url) {
    try {
      const logoImg = await loadImage(restaurant.logo_url);
      const logoSize = 112;
      const logoX = (width - logoSize) / 2;
      const logoY = 122;
      ctx.save();
      drawRoundedRect(ctx, logoX, logoY, logoSize, logoSize, 24);
      ctx.clip();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(logoX, logoY, logoSize, logoSize);
      ctx.drawImage(logoImg, logoX, logoY, logoSize, logoSize);
      ctx.restore();
      titleY = 296;
    } catch {
      // Fallback to text-only header if cross-origin logo fails
    }
  }

  // Restaurant Name
  ctx.fillStyle = '#FAF8F5';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 54px "Cairo", sans-serif';
  const displayName = restaurant.name.trim() || 'قائمة المطعم';
  ctx.fillText(displayName, width / 2, titleY, width - 240);

  if (restaurant.address.trim()) {
    ctx.fillStyle = '#D6CFC5';
    ctx.font = '500 28px "Tajawal", sans-serif';
    ctx.fillText(restaurant.address.trim(), width / 2, titleY + 58, width - 260);
  }

  // White QR container card
  const cardX = 180;
  const cardY = 480;
  const cardW = width - 360;
  const cardH = 840;
  ctx.fillStyle = '#FFFFFF';
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 36);
  ctx.fill();
  ctx.strokeStyle = '#E7E0D6';
  ctx.lineWidth = 3;
  ctx.stroke();

  // QR Code Image
  const qrDataUrl = await generateQrCodeDataUrl(url, 760);
  const qrImg = await loadImage(qrDataUrl);
  const qrSize = 680;
  ctx.drawImage(qrImg, (width - qrSize) / 2, cardY + 80, qrSize, qrSize);

  // Primary Call-to-Action Phrase
  ctx.fillStyle = '#B45309';
  ctx.font = '700 44px "Cairo", sans-serif';
  ctx.fillText('امسح الكود للاطلاع على المنيو', width / 2, 1410, width - 160);

  // Subtle decorative divider
  ctx.strokeStyle = '#E5DEC9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(360, 1472);
  ctx.lineTo(width - 360, 1472);
  ctx.stroke();

  // Clean static URL caption
  ctx.fillStyle = '#78716C';
  ctx.font = '500 24px "Tajawal", sans-serif';
  ctx.fillText(url.replace(/^https?:\/\//, ''), width / 2, 1525, width - 200);

  return canvas.toDataURL('image/png');
}
