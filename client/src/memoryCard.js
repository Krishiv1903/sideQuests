import { day, fullDate } from './format.js';

const DISPLAY = '"Bricolage Grotesque Variable", system-ui, sans-serif';
const BODY = '"Instrument Sans Variable", system-ui, sans-serif';
const C = { paper: '#f4f0e6', sheet: '#fffdf8', ink: '#23262a', muted: '#625f57', line: '#dbd4c3', pine: '#1f6357' };

function wrap(ctx, value, maxWidth, maxLines = Infinity) {
  const lines = [];
  let line = '';
  for (const word of value.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const char of word) {
      if (line && ctx.measureText(line + char).width > maxWidth) {
        lines.push(line);
        line = '';
      }
      line += char;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let last = lines[maxLines - 1];
    while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    lines[maxLines - 1] = `${last}…`;
  }
  return lines;
}

function drawLines(ctx, lines, x, y, lineHeight) {
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * lineHeight));
  return y + lines.length * lineHeight;
}

// Fill the box with the photo, cropping the overflow from the centre.
function cover(ctx, image, x, y, w, h) {
  const scale = Math.max(w / image.width, h / image.height);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, x, y, w, h);
}

function stamp(ctx, x, y, radius, date) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.2);
  ctx.fillStyle = C.sheet;
  ctx.strokeStyle = C.pine;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = radius * 0.05;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.86, 0, Math.PI * 2);
  ctx.lineWidth = radius * 0.025;
  ctx.stroke();
  ctx.fillStyle = C.pine;
  ctx.textAlign = 'center';
  ctx.font = `800 ${radius * 0.4}px ${DISPLAY}`;
  ctx.fillText('Done', 0, radius * 0.02);
  ctx.font = `600 ${radius * 0.2}px ${BODY}`;
  ctx.fillText(fullDate(date), 0, radius * 0.36);
  ctx.restore();
}

// Draws as many places as fit in the box, shrinking the type before giving up.
function placeColumns(ctx, places, x, y, width, height, columns = places.length > 8 ? 2 : 1) {
  const perColumn = Math.ceil(places.length / columns);
  const row = Math.max(34, Math.min(76, height / perColumn));
  const size = Math.min(30, row * 0.48);
  const columnWidth = width / columns;
  const capacity = Math.floor(height / row) * columns;
  const overflow = places.length > capacity;
  const shown = overflow ? places.slice(0, capacity - 1) : places;
  const rows = Math.ceil((shown.length + (overflow ? 1 : 0)) / columns);
  const showDates = row >= 58;

  shown.forEach((place, i) => {
    const px = x + Math.floor(i / rows) * columnWidth;
    const py = y + (i % rows) * row + size;
    ctx.fillStyle = C.pine;
    ctx.fillRect(px, py - size * 0.6, size * 0.4, size * 0.4);
    ctx.fillStyle = C.ink;
    ctx.font = `600 ${size}px ${BODY}`;
    ctx.fillText(wrap(ctx, place.name, columnWidth - size - 30, 1)[0], px + size, py);
    if (showDates && place.travelDate) {
      ctx.fillStyle = C.muted;
      ctx.font = `400 ${size * 0.75}px ${BODY}`;
      ctx.fillText(day(place.travelDate), px + size, py + size);
    }
  });
  if (overflow) {
    const i = shown.length;
    ctx.fillStyle = C.muted;
    ctx.font = `600 ${size}px ${BODY}`;
    ctx.fillText(`and ${places.length - shown.length} more`, x + Math.floor(i / rows) * columnWidth, y + (i % rows) * row + size);
  }
}

function certificate(canvas, list, places, photo) {
  const W = 1754;
  const H = 1240;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = C.sheet;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = C.pine;
  ctx.lineWidth = 10;
  ctx.strokeRect(36, 36, W - 72, H - 72);
  ctx.lineWidth = 2;
  ctx.strokeRect(58, 58, W - 116, H - 116);

  ctx.textAlign = 'center';
  ctx.fillStyle = C.pine;
  ctx.font = `700 40px ${DISPLAY}`;
  ctx.fillText('Certificate of a completed trip', W / 2, 150);
  ctx.fillStyle = C.ink;
  ctx.font = `800 76px ${DISPLAY}`;
  let y = drawLines(ctx, wrap(ctx, list.name, W - 260, 2), W / 2, 250, 84);
  ctx.fillStyle = C.muted;
  ctx.font = `400 30px ${BODY}`;
  const people = [list.owner, ...list.editors].map((p) => p.name).join(', ');
  y = drawLines(ctx, wrap(ctx, `Travelled by ${people}`, W - 320, 2), W / 2, y + 4, 40) + 24;

  const bottom = H - 150;
  ctx.textAlign = 'left';
  const placesX = photo ? 940 : 130;
  if (photo) cover(ctx, photo, 130, y, 750, bottom - y);
  ctx.fillStyle = C.ink;
  ctx.font = `700 34px ${DISPLAY}`;
  ctx.fillText('Places travelled', placesX, y + 30);
  placeColumns(ctx, places, placesX, y + 66, W - 130 - placesX, bottom - y - 176);

  ctx.fillStyle = C.muted;
  ctx.font = `600 28px ${BODY}`;
  ctx.fillText('sideQuests', 130, H - 90);
  stamp(ctx, W - 215, H - 190, 105, list.completedAt);
}

function flashCard(canvas, list, places, photo) {
  const W = 1080;
  const pad = 70;
  const ctx = canvas.getContext('2d');
  ctx.font = `800 76px ${DISPLAY}`;
  const title = wrap(ctx, list.name, W - pad * 2, 3);
  const columns = places.length > 10 ? 2 : 1;
  const rows = Math.ceil(places.length / columns);
  const row = 76;
  const photoHeight = photo ? 760 : 0;
  const top = pad + photoHeight + (photo ? 100 : 70);
  const listTop = top + title.length * 84 + 50;
  const H = listTop + rows * row + 190;

  canvas.width = W;
  canvas.height = H; // resizing clears the canvas and resets the context
  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = C.sheet;
  ctx.fillRect(28, 28, W - 56, H - 56);
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, W - 56, H - 56);
  if (photo) cover(ctx, photo, pad, pad, W - pad * 2, photoHeight);

  ctx.fillStyle = C.ink;
  ctx.font = `800 76px ${DISPLAY}`;
  drawLines(ctx, title, pad, top, 84);
  ctx.fillStyle = C.pine;
  ctx.font = `700 34px ${DISPLAY}`;
  ctx.fillText('Places travelled', pad, listTop - 24);
  placeColumns(ctx, places, pad, listTop, W - pad * 2, rows * row, columns);

  ctx.fillStyle = C.muted;
  ctx.font = `600 30px ${BODY}`;
  ctx.fillText('sideQuests', pad, H - pad - 10);
  stamp(ctx, W - 190, H - 135, 90, list.completedAt);
}

export async function drawMemory(canvas, { list, style, photo }) {
  const sample = list.name + list.places.map((p) => p.name).join('');
  await Promise.all(
    [`800 40px ${DISPLAY}`, `700 40px ${DISPLAY}`, `600 30px ${BODY}`, `400 30px ${BODY}`].map((font) =>
      document.fonts.load(font, sample)
    )
  );
  const places = list.places
    .filter((p) => p.visited)
    .sort((a, b) => (a.travelDate || '9999').localeCompare(b.travelDate || '9999'));
  (style === 'certificate' ? certificate : flashCard)(canvas, list, places, photo);
}

// Shrink big phone photos in the browser before uploading.
export async function compressImage(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('This browser cannot read that image. Choose a JPG, PNG or WebP file.');
  }
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
}
