/**
 * Blue Whale Challenge – minimal comparison graphics as inline SVG strings.
 * All graphics are drawn to scale: bar lengths and timelines are linear,
 * circle AREAS are proportional to mass, grids count real units.
 * Styling comes from bwq.css (.bwq-g-*), so the SVGs carry no colours.
 */
import { formatNumber } from './bwq-core.js';


function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function niceStep(max) {
  const raw = max / 5;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
}

// whale silhouette in a unit box, tail at x=0, head at x=1
function whalePath(x, y, w, h) {
  const p = (px, py) => `${(x + px * w).toFixed(1)} ${(y + py * h).toFixed(1)}`;
  // tail flukes, then a body that is thickest at ~60 % and rounds into the head
  return `M ${p(0, 0.02)} L ${p(0.045, 0.5)} L ${p(0, 0.98)} L ${p(0.075, 0.6)} ` +
    `C ${p(0.3, 0.98)} ${p(0.72, 1.08)} ${p(0.96, 0.74)} ` +
    `C ${p(1.006, 0.64)} ${p(1.006, 0.4)} ${p(0.96, 0.3)} ` +
    `C ${p(0.72, -0.08)} ${p(0.3, 0.02)} ${p(0.075, 0.4)} Z`;
}

function shapeSvg(shape, x, y, w, h, parts, cls) {
  if (w <= 0) return '';
  if (shape === 'whale') return `<path class="${cls}" d="${whalePath(x, y, w, h)}"/>`;
  if (shape === 'bus') {
    const n = parts || 1;
    const gap = 3;
    const pw = (w - gap * (n - 1)) / n;
    let out = '';
    for (let i = 0; i < n; i++) {
      const px = x + i * (pw + gap);
      out += `<rect class="${cls}" x="${px.toFixed(1)}" y="${y + 1}" width="${pw.toFixed(1)}" height="${h - 2}" rx="2.5"/>` +
        `<rect class="bwq-g-window" x="${(px + 4).toFixed(1)}" y="${y + 4}" width="${Math.max(0, pw - 12).toFixed(1)}" height="4" rx="1"/>`;
    }
    return out;
  }
  if (shape === 'car') {
    return `<path class="${cls}" d="M ${x} ${y + h - 2} L ${x} ${y + h * 0.5} Q ${x} ${y + h * 0.42} ${x + w * 0.12} ${y + h * 0.4} ` +
      `L ${x + w * 0.28} ${y + h * 0.1} L ${x + w * 0.7} ${y + h * 0.1} L ${x + w * 0.84} ${y + h * 0.4} ` +
      `Q ${x + w} ${y + h * 0.44} ${x + w} ${y + h * 0.6} L ${x + w} ${y + h - 2} Z"/>`;
  }
  if (shape === 'human') {
    const r = Math.min(h * 0.28, w * 0.1);
    return `<circle class="${cls}" cx="${x + w - r}" cy="${y + h / 2}" r="${r}"/>` +
      `<rect class="${cls}" x="${x}" y="${y + h / 2 - r * 0.8}" width="${Math.max(0, w - 2 * r - 2)}" height="${r * 1.6}" rx="${r * 0.8}"/>`;
  }
  return `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="2"/>`;
}

function bars(g, ctx) {
  const { lang, labels, guess, unitShort, width: W } = ctx;
  const itemsMax = Math.max(...g.items.map((i) => (i.range ? i.range[1] : i.value)));
  const showGuess = g.showGuess && guess > 0;
  let scaleMax = itemsMax;
  if (showGuess) scaleMax = Math.max(itemsMax, Math.min(guess, itemsMax * 1.6));
  const step = niceStep(scaleMax);
  scaleMax = Math.ceil(scaleMax / step) * step;
  const left = 0;
  const usable = W - 8;
  const sx = (v) => left + (Math.min(v, scaleMax) / scaleMax) * usable;
  const rowH = 58;
  const top = showGuess ? 26 : 6;
  const shapeH = 22;
  let svg = '';
  g.items.forEach((it, i) => {
    const y = top + i * rowH;
    const cls = it.highlight ? 'bwq-g-hl' : 'bwq-g-mute';
    svg += `<text class="bwq-g-label${it.highlight ? ' is-hl' : ''}" x="${left}" y="${y + 14}">${esc(labels[it.key] || '')}</text>`;
    const sy = y + 24;
    if (it.range) {
      svg += `<rect class="bwq-g-range" x="${sx(it.range[0]).toFixed(1)}" y="${sy - 3}" width="${(sx(it.range[1]) - sx(it.range[0])).toFixed(1)}" height="${shapeH + 6}" rx="2"/>`;
    }
    svg += `<g class="bwq-g-grow" style="--d:${i * 120}ms">${shapeSvg(it.shape, left, sy, sx(it.value) - left, shapeH, it.parts, cls)}</g>`;
  });
  const axisY = top + g.items.length * rowH + 4;
  svg += `<line class="bwq-g-axis" x1="${left}" x2="${left + usable}" y1="${axisY}" y2="${axisY}"/>`;
  for (let v = 0; v <= scaleMax + 1e-9; v += step) {
    const x = sx(v);
    const anchor = v === 0 ? 'start' : v >= scaleMax - 1e-9 ? 'end' : 'middle';
    svg += `<line class="bwq-g-axis" x1="${x}" x2="${x}" y1="${axisY}" y2="${axisY + 5}"/>` +
      `<text class="bwq-g-tick" x="${x}" y="${axisY + 19}" text-anchor="${anchor}">${formatNumber(v, lang)}${v >= scaleMax - 1e-9 ? ' ' + esc(unitShort) : ''}</text>`;
  }
  if (showGuess) {
    const gx = sx(guess);
    const off = guess > scaleMax;
    svg += `<line class="bwq-g-guess" x1="${gx}" x2="${gx}" y1="16" y2="${axisY}"/>` +
      `<text class="bwq-g-guess-label" x="${gx}" y="11" text-anchor="${gx > W * 0.7 ? 'end' : gx < W * 0.2 ? 'start' : 'middle'}">${esc(ctx.guessLabel)}: ${formatNumber(guess, lang)} ${esc(unitShort)}${off ? ' →' : ''}</text>`;
  }
  return { svg, height: axisY + 26 };
}

function timeline(g, ctx) {
  const { lang, labels, guess, unitShort, width: W } = ctx;
  const showGuess = g.showGuess && guess > 0;
  let max = g.max;
  if (showGuess && guess > max) max = Math.min(Math.ceil(guess / g.step) * g.step, g.max * 2);
  const sx = (v) => 4 + (Math.min(v, max) / max) * (W - 8);
  const y = 54;
  let svg = `<rect class="bwq-g-track" x="4" y="${y - 3}" width="${W - 8}" height="6" rx="3"/>`;
  svg += `<g class="bwq-g-grow"><rect class="bwq-g-hl" x="${sx(g.range[0])}" y="${y - 7}" width="${sx(g.range[1]) - sx(g.range[0])}" height="14" rx="2"/></g>`;
  svg += `<text class="bwq-g-label is-hl" x="${(sx(g.range[0]) + sx(g.range[1])) / 2}" y="${y + 30}" text-anchor="middle">${esc(labels.range || '')}</text>`;
  const step = max > g.max ? g.step * 2 : g.step;
  for (let v = 0; v <= max + 1e-9; v += step) {
    svg += `<text class="bwq-g-tick" x="${sx(v)}" y="${y + 52}" text-anchor="${v === 0 ? 'start' : v >= max ? 'end' : 'middle'}">${formatNumber(v, lang)}</text>`;
  }
  svg += `<text class="bwq-g-tick" x="${W - 4}" y="${y + 68}" text-anchor="end">${esc(unitShort)}</text>`;
  if (showGuess) {
    const gx = sx(guess);
    svg += `<line class="bwq-g-guess" x1="${gx}" x2="${gx}" y1="20" y2="${y + 10}"/>` +
      `<text class="bwq-g-guess-label" x="${gx}" y="13" text-anchor="${gx > W * 0.7 ? 'end' : gx < W * 0.2 ? 'start' : 'middle'}">${esc(ctx.guessLabel)}: ${formatNumber(guess, lang)}${guess > max ? ' →' : ''}</text>`;
  }
  return { svg, height: y + 74 };
}

function grid(g, ctx) {
  const W = ctx.width;
  const per = W < 420 && g.perRow > 15 ? Math.round(g.perRow * 0.6) : g.perRow;
  const rows = Math.ceil(g.count / per);
  const cell = W / per;
  const size = cell * (g.shape === 'person' ? 0.62 : 0.72);
  const hl = g.highlight == null ? g.count : g.highlight;
  let svg = '';
  for (let i = 0; i < g.count; i++) {
    const cx = (i % per) * cell + cell / 2;
    const cy = Math.floor(i / per) * cell + cell / 2;
    const cls = i < hl ? 'bwq-g-hl' : 'bwq-g-mute';
    const delay = Math.round((i / g.count) * 900);
    if (g.shape === 'person') {
      svg += `<g class="bwq-g-pop ${cls}" style="--d:${delay}ms"><circle cx="${cx}" cy="${cy - size * 0.42}" r="${size * 0.2}"/>` +
        `<rect x="${cx - size * 0.24}" y="${cy - size * 0.16}" width="${size * 0.48}" height="${size * 0.62}" rx="${size * 0.2}"/></g>`;
    } else {
      svg += `<rect class="bwq-g-pop ${cls}" style="--d:${delay}ms" x="${(cx - size / 2).toFixed(1)}" y="${(cy - size / 2).toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" rx="1.5"/>`;
    }
  }
  return { svg, height: rows * cell };
}

function circles(g, ctx) {
  const W = ctx.width;
  const max = Math.max(...g.items.map((i) => i.value));
  const R = Math.min(92, W * 0.22);
  const gap = Math.max(24, W * 0.08);
  let x = 2;
  let svg = '';
  const baseY = 2 * R + 4;
  g.items.forEach((it, i) => {
    const r = R * Math.sqrt(it.value / max); // area proportional to mass
    svg += `<g class="bwq-g-grow" style="--d:${i * 160}ms"><circle class="${it.highlight ? 'bwq-g-hl' : 'bwq-g-mute'}" cx="${(x + r).toFixed(1)}" cy="${(baseY - r).toFixed(1)}" r="${r.toFixed(1)}"/></g>`;
    x += 2 * r + gap;
  });
  return { svg, height: baseY + 4 };
}

function legend(g, ctx) {
  if (g.type !== 'circles') return '';
  const items = g.items.map((it) =>
    `<li class="${it.highlight ? 'is-hl' : ''}"><span class="bwq-g-key" aria-hidden="true"></span>${esc(ctx.labels[it.key] || '')}` +
    (it.highlight ? ` · ${formatNumber(it.value, ctx.lang)} ${esc(ctx.unitShort)}` : '') + '</li>').join('');
  const note = ctx.labels.note ? `<li class="bwq-g-note">${esc(ctx.labels.note)}</li>` : '';
  return `<ul class="bwq-g-legend">${items}${note}</ul>`;
}

/**
 * Render the graphic of a question. Returns '' if the question has none.
 * ctx: { lang, labels, guess, unitShort, guessLabel, ariaLabel, width }
 */
export function renderGraphic(graphic, ctx) {
  if (!graphic) return '';
  const fn = { bars, timeline, grid, circles }[graphic.type];
  if (!fn) return '';
  const c = { ...ctx, width: Math.max(260, Math.min(680, Math.round(ctx.width || 640))) };
  const { svg, height } = fn(graphic, c);
  const caption = graphic.type === 'grid' ? c.labels[graphic.unitKey] : '';
  return `<figure class="bwq-graphic bwq-graphic--${graphic.type}">` +
    `<svg viewBox="0 0 ${c.width} ${Math.ceil(height)}" width="${c.width}" height="${Math.ceil(height)}" role="img" aria-label="${esc(c.ariaLabel || caption || '')}">${svg}</svg>` +
    legend(graphic, c) +
    (caption ? `<figcaption>${esc(caption)}</figcaption>` : '') +
    `</figure>`;
}