/* =====================================================================
   PixelForge Pro — Instant Client-Side Engine
   Image Resizer (KB/MB), Converter, PDF Studio & Bulk ZIP Creator
   ===================================================================== */

(() => {
  'use strict';

  /* -------------------- Session Stats & DOM Helpers -------------------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const sessionStats = { files: 0, savedBytes: 0, lastMs: 0 };

  function updateStats(filesDelta = 0, savedDelta = 0, elapsedMs = 0) {
    sessionStats.files += filesDelta;
    sessionStats.savedBytes += Math.max(0, savedDelta);
    if (elapsedMs > 0) sessionStats.lastMs = elapsedMs;
    $('#statFiles').textContent = String(sessionStats.files);
    $('#statSaved').textContent = formatBytes(sessionStats.savedBytes);
    $('#statSpeed').textContent = sessionStats.lastMs ? formatTime(sessionStats.lastMs) : '—';
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    const val = bytes / Math.pow(1024, i);
    return `${val < 10 && i > 0 ? val.toFixed(2) : val.toFixed(1)} ${units[i]}`;
  }

  function formatTime(ms) {
    return `${(ms / 1000).toFixed(2)}s`;
  }

  function mimeToExt(mime) {
    const map = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/bmp': 'bmp',
      'image/x-icon': 'ico',
      'image/svg+xml': 'svg',
      'image/avif': 'avif',
      'application/pdf': 'pdf',
    };
    return map[mime] || 'jpg';
  }

  function stripExt(name) {
    const idx = name.lastIndexOf('.');
    return idx > 0 ? name.slice(0, idx) : name;
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (m) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[m]));
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function toast(msg, type = 'info') {
    const container = $('#toastContainer');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(20px)';
      el.style.transition = '0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3400);
  }

  /* -------------------- Processing Overlay -------------------- */
  let timerRaf = null;
  let processStart = 0;

  function showProcessing(title = 'Processing instantly...', sub = 'Running locally in your browser') {
    $('#processingTitle').textContent = title;
    $('#processingSub').textContent = sub;
    $('#processingBar').style.width = '8%';
    $('#processingPercent').textContent = '8%';
    $('#processingTimer').textContent = '0.00s';
    $('#processingOverlay').classList.remove('hidden');
    processStart = performance.now();
    cancelAnimationFrame(timerRaf);
    const tick = () => {
      $('#processingTimer').textContent = formatTime(performance.now() - processStart);
      timerRaf = requestAnimationFrame(tick);
    };
    timerRaf = requestAnimationFrame(tick);
  }

  function setProgress(pct, sub) {
    const p = Math.max(0, Math.min(100, Math.round(pct)));
    $('#processingBar').style.width = `${p}%`;
    $('#processingPercent').textContent = `${p}%`;
    if (sub) $('#processingSub').textContent = sub;
  }

  function hideProcessing() {
    cancelAnimationFrame(timerRaf);
    const elapsed = performance.now() - processStart;
    $('#processingOverlay').classList.add('hidden');
    return elapsed;
  }

  function yieldFrame() {
    return new Promise((res) => setTimeout(res, 12));
  }

  /* -------------------- Dynamic Particle Canvas Background -------------------- */
  function initParticles() {
    const canvas = $('#bgCanvas');
    if (!canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0;
    const count = Math.min(55, Math.max(24, Math.floor(window.innerWidth / 28)));
    const dots = [];

    function resize() {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    for (let i = 0; i < count; i++) {
      dots.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 1.9 + 0.6,
        vx: (Math.random() - 0.5) * 0.36,
        vy: (Math.random() - 0.5) * 0.36,
        alpha: Math.random() * 0.5 + 0.25,
      });
    }

    function draw() {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        d.x += d.vx;
        d.y += d.vy;
        if (d.x < 0 || d.x > w) d.vx *= -1;
        if (d.y < 0 || d.y > h) d.vy *= -1;

        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(125, 211, 252, ${d.alpha})`;
        ctx.fill();

        for (let j = i + 1; j < dots.length; j++) {
          const o = dots[j];
          const dist = Math.hypot(d.x - o.x, d.y - o.y);
          if (dist < 130) {
            ctx.beginPath();
            ctx.moveTo(d.x, d.y);
            ctx.lineTo(o.x, o.y);
            ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - dist / 130) * 0.14})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }
      }
      requestAnimationFrame(draw);
    }
    draw();
  }
  initParticles();

  /* -------------------- Tabs & Subtabs -------------------- */
  function activateTab(tabName) {
    $$('.nav-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
    $$('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${tabName}`));
  }

  $$('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => activateTab(btn.dataset.tab));
  });

  function activateSubtab(subName) {
    $$('.subtab').forEach((b) => b.classList.toggle('active', b.dataset.subtab === subName));
    $$('.subtab-panel').forEach((p) => p.classList.toggle('active', p.id === `subtab-${subName}`));
  }

  $$('.subtab').forEach((btn) => {
    btn.addEventListener('click', () => activateSubtab(btn.dataset.subtab));
  });

  /* -------------------- Dropzone Binding Helper -------------------- */
  function bindDropzone(zoneId, inputId, onFiles) {
    const zone = $(zoneId);
    const input = $(inputId);
    if (!zone || !input) return;

    zone.addEventListener('click', () => input.click());
    zone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        input.click();
      }
    });
    input.addEventListener('change', () => {
      if (input.files?.length) onFiles(Array.from(input.files));
      input.value = '';
    });

    ['dragenter', 'dragover'].forEach((evt) => {
      zone.addEventListener(evt, (e) => {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.add('dragover');
      });
    });
    ['dragleave', 'drop'].forEach((evt) => {
      zone.addEventListener(evt, (e) => {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.remove('dragover');
      });
    });
    zone.addEventListener('drop', (e) => {
      const files = Array.from(e.dataTransfer?.files || []);
      if (files.length) onFiles(files);
    });
  }

  /* -------------------- Image Loading & Encoding Core -------------------- */
  function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        resolve({ img, url, width: img.naturalWidth, height: img.naturalHeight });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error(`Could not decode image: ${file.name}`));
      };
      img.src = url;
    });
  }

  function drawToCanvas(img, width, height, opts = {}) {
    const {
      fit = 'stretch',
      bgColor = null,
      rotate = 0,
      flipH = false,
      flipV = false,
      brightness = 100,
      contrast = 100,
      saturation = 100,
      grayscale = false,
      watermarkText = '',
      watermarkPos = 'bottom-right',
      watermarkOpacity = 0.55,
    } = opts;

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    const ctx = canvas.getContext('2d');

    if (bgColor) {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const filters = [
      `brightness(${brightness}%)`,
      `contrast(${contrast}%)`,
      `saturate(${saturation}%)`,
      grayscale ? 'grayscale(100%)' : '',
    ].filter(Boolean).join(' ');
    ctx.filter = filters || 'none';

    const rotNorm = ((rotate % 360) + 360) % 360;
    const isSwapped = rotNorm === 90 || rotNorm === 270;
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;

    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotNorm * Math.PI) / 180);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);

    const drawBoxW = isSwapped ? canvas.height : canvas.width;
    const drawBoxH = isSwapped ? canvas.width : canvas.height;

    if (fit === 'cover') {
      const scale = Math.max(drawBoxW / srcW, drawBoxH / srcH);
      const sw = drawBoxW / scale;
      const sh = drawBoxH / scale;
      const sx = (srcW - sw) / 2;
      const sy = (srcH - sh) / 2;
      ctx.drawImage(img, sx, sy, sw, sh, -drawBoxW / 2, -drawBoxH / 2, drawBoxW, drawBoxH);
    } else if (fit === 'contain') {
      const scale = Math.min(drawBoxW / srcW, drawBoxH / srcH);
      const dw = srcW * scale;
      const dh = srcH * scale;
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    } else {
      ctx.drawImage(img, -drawBoxW / 2, -drawBoxH / 2, drawBoxW, drawBoxH);
    }
    ctx.restore();
    ctx.filter = 'none';

    if (watermarkText && watermarkText.trim()) {
      const fontSize = Math.max(12, Math.round(Math.min(canvas.width, canvas.height) * 0.045));
      ctx.save();
      ctx.font = `700 ${fontSize}px "Outfit", sans-serif`;
      ctx.globalAlpha = watermarkOpacity;
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = Math.max(4, fontSize * 0.25);
      const pad = Math.max(12, Math.round(fontSize * 0.8));
      let x = canvas.width - pad;
      let y = canvas.height - pad;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';

      if (watermarkPos === 'bottom-left') {
        x = pad; ctx.textAlign = 'left';
      } else if (watermarkPos === 'top-right') {
        y = pad; ctx.textBaseline = 'top';
      } else if (watermarkPos === 'center') {
        x = canvas.width / 2;
        y = canvas.height / 2;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
      }
      ctx.fillText(watermarkText.trim(), x, y);
      ctx.restore();
    }

    return canvas;
  }

  function canvasToBlobStandard(canvas, mime, quality) {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else canvas.toBlob((fb) => resolve(fb), 'image/jpeg', quality);
      }, mime, quality);
    });
  }

  /* Real 24-bit Uncompressed BMP Encoder */
  function canvasToBmpBlob(canvas) {
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext('2d');
    const imgData = ctx.getImageData(0, 0, w, h).data;
    const rowSize = Math.floor((24 * w + 31) / 32) * 4;
    const pixelArraySize = rowSize * h;
    const fileSize = 54 + pixelArraySize;
    const buf = new ArrayBuffer(fileSize);
    const dv = new DataView(buf);

    // File header
    dv.setUint8(0, 0x42); dv.setUint8(1, 0x4D);
    dv.setUint32(2, fileSize, true);
    dv.setUint32(10, 54, true);
    // DIB header
    dv.setUint32(14, 40, true);
    dv.setInt32(18, w, true);
    dv.setInt32(22, h, true);
    dv.setUint16(26, 1, true);
    dv.setUint16(28, 24, true);
    dv.setUint32(34, pixelArraySize, true);

    const bytes = new Uint8Array(buf);
    for (let y = 0; y < h; y++) {
      const dstRow = 54 + (h - 1 - y) * rowSize;
      for (let x = 0; x < w; x++) {
        const src = (y * w + x) * 4;
        const a = imgData[src + 3] / 255;
        const r = Math.round(imgData[src] * a + 255 * (1 - a));
        const g = Math.round(imgData[src + 1] * a + 255 * (1 - a));
        const b = Math.round(imgData[src + 2] * a + 255 * (1 - a));
        const dst = dstRow + x * 3;
        bytes[dst] = b;
        bytes[dst + 1] = g;
        bytes[dst + 2] = r;
      }
    }
    return new Blob([buf], { type: 'image/bmp' });
  }

  /* Multi-Resolution PNG-based ICO Favicon Encoder */
  async function canvasToIcoBlob(img, opts = {}) {
    const sizes = [16, 32, 48, 64, 256];
    const pngBuffers = [];
    for (const s of sizes) {
      const c = drawToCanvas(img, s, s, { ...opts, fit: 'contain', bgColor: null });
      const b = await canvasToBlobStandard(c, 'image/png', 1);
      pngBuffers.push({ size: s, buf: new Uint8Array(await b.arrayBuffer()) });
    }

    const headerSize = 6 + 16 * sizes.length;
    const totalSize = headerSize + pngBuffers.reduce((acc, p) => acc + p.buf.length, 0);
    const out = new Uint8Array(totalSize);
    const dv = new DataView(out.buffer);
    dv.setUint16(0, 0, true);
    dv.setUint16(2, 1, true);
    dv.setUint16(4, sizes.length, true);

    let offset = headerSize;
    pngBuffers.forEach((item, idx) => {
      const entryOff = 6 + idx * 16;
      const dim = item.size >= 256 ? 0 : item.size;
      dv.setUint8(entryOff + 0, dim);
      dv.setUint8(entryOff + 1, dim);
      dv.setUint8(entryOff + 2, 0);
      dv.setUint8(entryOff + 3, 0);
      dv.setUint16(entryOff + 4, 1, true);
      dv.setUint16(entryOff + 6, 32, true);
      dv.setUint32(entryOff + 8, item.buf.length, true);
      dv.setUint32(entryOff + 12, offset, true);
      out.set(item.buf, offset);
      offset += item.buf.length;
    });
    return new Blob([out], { type: 'image/x-icon' });
  }

  /* SVG Wrapper Encoder */
  function canvasToSvgBlob(canvas, quality = 0.92) {
    const dataUrl = canvas.toDataURL('image/png', quality);
    const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${canvas.width} ${canvas.height}">\n  <image width="${canvas.width}" height="${canvas.height}" href="${dataUrl}" />\n</svg>`;
    return new Blob([svg], { type: 'image/svg+xml' });
  }

  async function encodeCanvas(canvas, img, mime, quality, opts = {}) {
    if (mime === 'image/bmp') return canvasToBmpBlob(canvas);
    if (mime === 'image/x-icon') return await canvasToIcoBlob(img, opts);
    if (mime === 'image/svg+xml') return canvasToSvgBlob(canvas, quality);
    return await canvasToBlobStandard(canvas, mime, quality);
  }

  /* Check browser AVIF encoding support */
  (function checkAvif() {
    try {
      const c = document.createElement('canvas');
      c.width = 4; c.height = 4;
      const supported = c.toDataURL('image/avif').startsWith('data:image/avif');
      if (!supported) {
        const opt = $('#avifOption');
        if (opt) opt.textContent = 'AVIF (.avif) — Browser fallback to WebP';
      }
    } catch (_) { /* ignore */ }
  })();

  /* Smart Binary-Search Target Size Compressor (with dimension auto-scale fallback) */
  async function compressToTarget(img, width, height, mime, targetBytes, opts = {}) {
    const needsBg = mime === 'image/jpeg' || mime === 'image/bmp';
    const renderOpts = { ...opts, bgColor: needsBg ? (opts.bgColor || '#ffffff') : null };
    const actualMime = mime === 'image/avif' && !document.createElement('canvas').toDataURL('image/avif').startsWith('data:image/avif')
      ? 'image/webp'
      : mime;

    let curW = Math.max(16, Math.round(width));
    let curH = Math.max(16, Math.round(height));

    // Lossless / special formats: scale down if over target
    if (actualMime === 'image/png' || actualMime === 'image/bmp' || actualMime === 'image/svg+xml') {
      let canvas = drawToCanvas(img, curW, curH, renderOpts);
      let blob = await encodeCanvas(canvas, img, actualMime, 1, renderOpts);
      let passes = 0;
      while (blob.size > targetBytes && passes < 10 && curW > 32 && curH > 32) {
        const ratio = Math.max(0.45, Math.min(0.9, Math.sqrt(targetBytes / blob.size) * 0.92));
        curW = Math.max(32, Math.round(curW * ratio));
        curH = Math.max(32, Math.round(curH * ratio));
        canvas = drawToCanvas(img, curW, curH, renderOpts);
        blob = await encodeCanvas(canvas, img, actualMime, 1, renderOpts);
        passes++;
      }
      return { blob, width: curW, height: curH, quality: 1, mime: actualMime };
    }

    if (actualMime === 'image/x-icon') {
      const blob = await canvasToIcoBlob(img, renderOpts);
      return { blob, width: 256, height: 256, quality: 1, mime: actualMime };
    }

    // Lossy formats (JPEG, WebP, AVIF): binary search quality + downscale fallback
    let bestResult = null;
    for (let scalePass = 0; scalePass < 9; scalePass++) {
      const canvas = drawToCanvas(img, curW, curH, renderOpts);

      // Fast check at high quality
      const highBlob = await canvasToBlobStandard(canvas, actualMime, 0.94);
      if (highBlob.size <= targetBytes) {
        const maxBlob = await canvasToBlobStandard(canvas, actualMime, 0.98);
        if (maxBlob.size <= targetBytes) {
          return { blob: maxBlob, width: curW, height: curH, quality: 0.98, mime: actualMime };
        }
        return { blob: highBlob, width: curW, height: curH, quality: 0.94, mime: actualMime };
      }

      // Binary search quality between 0.05 and 0.93
      let lo = 0.05;
      let hi = 0.93;
      let fitBlob = null;
      let fitQ = lo;
      let smallestBlob = highBlob;

      for (let i = 0; i < 9; i++) {
        const mid = (lo + hi) / 2;
        const b = await canvasToBlobStandard(canvas, actualMime, mid);
        if (b.size < smallestBlob.size) smallestBlob = b;
        if (b.size <= targetBytes) {
          fitBlob = b;
          fitQ = mid;
          lo = mid;
        } else {
          hi = mid;
        }
      }

      if (fitBlob) {
        return { blob: fitBlob, width: curW, height: curH, quality: fitQ, mime: actualMime };
      }

      bestResult = { blob: smallestBlob, width: curW, height: curH, quality: 0.05, mime: actualMime };
      if (curW <= 48 || curH <= 48) break;

      const factor = Math.max(0.5, Math.min(0.88, Math.sqrt(targetBytes / smallestBlob.size) * 0.92));
      curW = Math.max(48, Math.round(curW * factor));
      curH = Math.max(48, Math.round(curH * factor));
    }

    return bestResult;
  }

  /* =====================================================================
     TAB 1: IMAGE RESIZER & TARGET KB/MB COMPRESSOR
     ===================================================================== */
  const resizerState = {
    file: null,
    img: null,
    origUrl: null,
    resUrl: null,
    resBlob: null,
    resName: '',
    rotate: 0,
    flipH: false,
    flipV: false,
  };

  function getOrientedDims() {
    if (!resizerState.img) return { w: 0, h: 0 };
    const swapped = Math.abs(resizerState.rotate) % 180 === 90;
    return swapped
      ? { w: resizerState.img.naturalHeight, h: resizerState.img.naturalWidth }
      : { w: resizerState.img.naturalWidth, h: resizerState.img.naturalHeight };
  }

  function refreshResizerInputsFromImage() {
    const { w, h } = getOrientedDims();
    if (!w || !h) return;
    $('#resizeWidth').value = w;
    $('#resizeHeight').value = h;
    $('#resizePercent').value = 100;
  }

  function syncTargetUi() {
    const useTarget = $('#useTargetSize').checked;
    const fmt = $('#resizerFormat').value;
    $('#targetSizeControls').style.opacity = useTarget ? '1' : '0.45';
    $('#targetSizeVal').disabled = !useTarget;
    $('#targetSizeUnit').disabled = !useTarget;
    $('#qualityControl').style.display = useTarget ? 'none' : 'flex';

    if (fmt === 'image/png' && useTarget) {
      $('#targetHint').textContent = 'Tip: PNG is lossless; dimensions will auto-scale to hit target. Choose JPEG/WebP to preserve full size.';
    } else if (fmt === 'image/x-icon') {
      $('#targetHint').textContent = 'Creates a multi-size .ico favicon (16, 32, 48, 64 & 256 px).';
    } else {
      $('#targetHint').textContent = 'Uses smart binary-search quality + auto-scale fallback for exact KB/MB.';
    }
  }

  $('#useTargetSize').addEventListener('change', syncTargetUi);
  $('#resizerFormat').addEventListener('change', syncTargetUi);
  syncTargetUi();

  $('#resizerQuality').addEventListener('input', (e) => {
    $('#resizerQualityLabel').textContent = `${e.target.value}%`;
  });

  ['brightness', 'contrast', 'saturation'].forEach((k) => {
    const cap = k.charAt(0).toUpperCase() + k.slice(1);
    $(`#filter${cap}`).addEventListener('input', (e) => {
      $(`#${k}Val`).textContent = `${e.target.value}%`;
    });
  });

  $('#resizeWidth').addEventListener('input', () => {
    if (!$('#lockAspect').checked || !resizerState.img) return;
    const { w, h } = getOrientedDims();
    const nw = parseInt($('#resizeWidth').value, 10);
    if (nw > 0) {
      $('#resizeHeight').value = Math.max(1, Math.round((nw * h) / w));
      $('#resizePercent').value = Math.round((nw / w) * 100);
    }
  });

  $('#resizeHeight').addEventListener('input', () => {
    if (!$('#lockAspect').checked || !resizerState.img) return;
    const { w, h } = getOrientedDims();
    const nh = parseInt($('#resizeHeight').value, 10);
    if (nh > 0) {
      $('#resizeWidth').value = Math.max(1, Math.round((nh * w) / h));
      $('#resizePercent').value = Math.round((nh / h) * 100);
    }
  });

  $('#resizePercent').addEventListener('input', () => {
    if (!resizerState.img) return;
    const pct = parseFloat($('#resizePercent').value);
    const { w, h } = getOrientedDims();
    if (pct > 0) {
      $('#resizeWidth').value = Math.max(1, Math.round((w * pct) / 100));
      $('#resizeHeight').value = Math.max(1, Math.round((h * pct) / 100));
    }
  });

  // Transform controls
  $('#rotLeftBtn').addEventListener('click', () => {
    if (!resizerState.img) return;
    resizerState.rotate = (resizerState.rotate - 90) % 360;
    refreshResizerInputsFromImage();
    toast('Rotated -90°');
  });
  $('#rotRightBtn').addEventListener('click', () => {
    if (!resizerState.img) return;
    resizerState.rotate = (resizerState.rotate + 90) % 360;
    refreshResizerInputsFromImage();
    toast('Rotated +90°');
  });
  $('#flipHBtn').addEventListener('click', () => {
    resizerState.flipH = !resizerState.flipH;
    toast(`Flip Horizontal: ${resizerState.flipH ? 'ON' : 'OFF'}`);
  });
  $('#flipVBtn').addEventListener('click', () => {
    resizerState.flipV = !resizerState.flipV;
    toast(`Flip Vertical: ${resizerState.flipV ? 'ON' : 'OFF'}`);
  });

  // Quick KB/MB Chips
  $$('#quickKbChips button').forEach((btn) => {
    btn.addEventListener('click', () => {
      $('#useTargetSize').checked = true;
      $('#targetSizeVal').value = btn.dataset.val;
      $('#targetSizeUnit').value = btn.dataset.unit;
      syncTargetUi();
    });
  });

  // Purpose Presets
  $$('#resizerPresets .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      $$('#resizerPresets .chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      if (chip.dataset.fmt) $('#resizerFormat').value = chip.dataset.fmt;
      if (chip.dataset.w && chip.dataset.h) {
        $('#resizeWidth').value = chip.dataset.w;
        $('#resizeHeight').value = chip.dataset.h;
        $('#resizeFit').value = 'cover';
      } else {
        $('#resizeFit').value = 'stretch';
      }
      if (chip.dataset.kb) {
        $('#useTargetSize').checked = true;
        const kb = Number(chip.dataset.kb);
        if (kb >= 1024 && kb % 1024 === 0) {
          $('#targetSizeVal').value = kb / 1024;
          $('#targetSizeUnit').value = 'MB';
        } else {
          $('#targetSizeVal').value = kb;
          $('#targetSizeUnit').value = 'KB';
        }
      } else {
        $('#useTargetSize').checked = false;
      }
      syncTargetUi();
      toast(`Preset applied: ${chip.textContent}`);
    });
  });

  async function handleResizerFile(files) {
    const file = files.find((f) => f.type.startsWith('image/'));
    if (!file) return toast('Please choose a valid image file.', 'error');

    try {
      const loaded = await loadImageFromFile(file);
      if (resizerState.origUrl) URL.revokeObjectURL(resizerState.origUrl);
      resizerState.file = file;
      resizerState.img = loaded.img;
      resizerState.origUrl = loaded.url;
      resizerState.rotate = 0;
      resizerState.flipH = false;
      resizerState.flipV = false;

      $('#origPreviewImg').src = loaded.url;
      $('#origPreviewImg').classList.remove('hidden');
      $('#origFrame .empty-state').classList.add('hidden');
      $('#origMeta').innerHTML = `
        <span>Size: <b>${formatBytes(file.size)}</b></span>
        <span>Dim: <b>${loaded.width}×${loaded.height}</b></span>
        <span>Type: <b>${mimeToExt(file.type).toUpperCase()}</b></span>
      `;
      $('#resizerPreviewSubtitle').textContent = file.name;
      refreshResizerInputsFromImage();
      $('#processResizerBtn').disabled = false;
      toast(`Loaded ${file.name} (${formatBytes(file.size)})`, 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  bindDropzone('#resizerDropzone', '#resizerInput', handleResizerFile);

  $('#resizerResetBtn').addEventListener('click', () => {
    if (resizerState.origUrl) URL.revokeObjectURL(resizerState.origUrl);
    if (resizerState.resUrl) URL.revokeObjectURL(resizerState.resUrl);
    Object.assign(resizerState, { file: null, img: null, origUrl: null, resUrl: null, resBlob: null, rotate: 0, flipH: false, flipV: false });
    $('#origPreviewImg').classList.add('hidden');
    $('#origFrame .empty-state').classList.remove('hidden');
    $('#resPreviewImg').classList.add('hidden');
    $('#resFrame .empty-state').classList.remove('hidden');
    $('#origMeta').innerHTML = '<span>Size: <b>—</b></span><span>Dim: <b>—</b></span><span>Type: <b>—</b></span>';
    $('#resMeta').innerHTML = '<span>Size: <b>—</b></span><span>Dim: <b>—</b></span><span>Saved: <b>—</b></span>';
    $('#resizerResultBanner').classList.add('hidden');
    $('#resizerTimeBadge').classList.add('hidden');
    $('#processResizerBtn').disabled = true;
    $('#resizeWidth').value = '';
    $('#resizeHeight').value = '';
    $('#watermarkText').value = '';
    $('#filterBrightness').value = 100; $('#brightnessVal').textContent = '100%';
    $('#filterContrast').value = 100; $('#contrastVal').textContent = '100%';
    $('#filterSaturation').value = 100; $('#saturationVal').textContent = '100%';
    $('#filterGrayscale').checked = false;
    $$('#resizerPresets .chip').forEach((c) => c.classList.remove('active'));
  });

  $('#processResizerBtn').addEventListener('click', async () => {
    if (!resizerState.img) return;
    showProcessing('Optimizing your image...', 'Calculating optimal quality & dimensions');
    await yieldFrame();

    try {
      const oriented = getOrientedDims();
      const targetW = Math.max(1, parseInt($('#resizeWidth').value, 10) || oriented.w);
      const targetH = Math.max(1, parseInt($('#resizeHeight').value, 10) || oriented.h);
      const mime = $('#resizerFormat').value;
      const useTarget = $('#useTargetSize').checked;
      const opts = {
        fit: $('#resizeFit').value,
        bgColor: $('#resizerBg').value,
        rotate: resizerState.rotate,
        flipH: resizerState.flipH,
        flipV: resizerState.flipV,
        brightness: Number($('#filterBrightness').value),
        contrast: Number($('#filterContrast').value),
        saturation: Number($('#filterSaturation').value),
        grayscale: $('#filterGrayscale').checked,
        watermarkText: $('#watermarkText').value,
        watermarkPos: $('#watermarkPos').value,
        watermarkOpacity: Number($('#watermarkOpacity').value) / 100,
      };

      setProgress(45, 'Compressing & encoding...');
      await yieldFrame();

      let out;
      if (useTarget) {
        const val = Math.max(1, parseFloat($('#targetSizeVal').value) || 100);
        const unit = $('#targetSizeUnit').value;
        const targetBytes = unit === 'MB' ? val * 1024 * 1024 : val * 1024;
        out = await compressToTarget(resizerState.img, targetW, targetH, mime, targetBytes, opts);
      } else {
        const q = Number($('#resizerQuality').value) / 100;
        const needsBg = mime === 'image/jpeg' || mime === 'image/bmp';
        const canvas = drawToCanvas(resizerState.img, targetW, targetH, { ...opts, bgColor: needsBg ? opts.bgColor : null });
        const actualMime = mime === 'image/avif' && !document.createElement('canvas').toDataURL('image/avif').startsWith('data:image/avif')
          ? 'image/webp'
          : mime;
        const blob = await encodeCanvas(canvas, resizerState.img, actualMime, q, opts);
        out = { blob, width: targetW, height: targetH, quality: q, mime: actualMime };
      }

      setProgress(95, 'Preparing live preview...');
      const elapsed = hideProcessing();

      if (resizerState.resUrl) URL.revokeObjectURL(resizerState.resUrl);
      resizerState.resBlob = out.blob;
      resizerState.resUrl = URL.createObjectURL(out.blob);
      resizerState.resName = `${stripExt(resizerState.file.name)}_resized.${mimeToExt(out.mime)}`;

      $('#resPreviewImg').src = resizerState.resUrl;
      $('#resPreviewImg').classList.remove('hidden');
      $('#resFrame .empty-state').classList.add('hidden');

      const saved = resizerState.file.size - out.blob.size;
      const pct = resizerState.file.size > 0 ? Math.round((saved / resizerState.file.size) * 100) : 0;
      const savedText = saved >= 0 ? `-${pct}%` : `+${Math.abs(pct)}%`;

      $('#resMeta').innerHTML = `
        <span>Size: <b>${formatBytes(out.blob.size)}</b></span>
        <span>Dim: <b>${out.width}×${out.height}</b></span>
        <span>Saved: <b style="color:${saved >= 0 ? '#34d399' : '#fbbf24'}">${savedText}</b></span>
      `;
      $('#resizerTimeBadge').textContent = `⚡ ${formatTime(elapsed)}`;
      $('#resizerTimeBadge').classList.remove('hidden');
      $('#resultBannerTitle').textContent = `${formatBytes(out.blob.size)} ${mimeToExt(out.mime).toUpperCase()} ready!`;
      $('#resultBannerDetail').textContent = `Done in ${formatTime(elapsed)} • ${out.width}×${out.height} px • Q≈${Math.round(out.quality * 100)}%`;
      $('#resizerResultBanner').classList.remove('hidden');

      updateStats(1, Math.max(0, saved), elapsed);
      toast(`Ready in ${formatTime(elapsed)} (${formatBytes(out.blob.size)})`, 'success');
    } catch (err) {
      hideProcessing();
      toast(`Error: ${err.message}`, 'error');
    }
  });

  $('#downloadResizedBtn').addEventListener('click', () => {
    if (resizerState.resBlob) downloadBlob(resizerState.resBlob, resizerState.resName);
  });

  $('#sendToPdfBtn').addEventListener('click', () => {
    if (!resizerState.resBlob) return;
    const f = new File([resizerState.resBlob], resizerState.resName, { type: resizerState.resBlob.type });
    addImg2PdfFiles([f]);
    activateTab('pdf');
    activateSubtab('img2pdf');
    toast('Sent resized image to PDF Studio!', 'success');
  });

  /* =====================================================================
     TAB 2: BATCH MULTI-FORMAT CONVERTER
     ===================================================================== */
  let convItems = [];

  $('#convQuality').addEventListener('input', (e) => {
    $('#convQualityVal').textContent = `${e.target.value}%`;
  });

  function renderConvList() {
    const grid = $('#convList');
    if (!convItems.length) {
      grid.innerHTML = '';
      $('#runConvertBtn').disabled = true;
      $('#downloadConvZipBtn').classList.add('hidden');
      return;
    }
    $('#runConvertBtn').disabled = false;
    const allDone = convItems.some((it) => it.outBlob);
    $('#downloadConvZipBtn').classList.toggle('hidden', !allDone);

    grid.innerHTML = convItems.map((it, idx) => {
      const savedPct = it.outBlob && it.file.size > 0
        ? Math.round(((it.file.size - it.outBlob.size) / it.file.size) * 100)
        : null;
      return `
        <div class="file-card">
          <img class="file-thumb" src="${it.outUrl || it.previewUrl}" alt="${escapeHtml(it.file.name)}" />
          <div class="file-name" title="${escapeHtml(it.outName || it.file.name)}">${escapeHtml(it.outName || it.file.name)}</div>
          <div class="file-meta">
            <span>${formatBytes(it.file.size)}${it.outBlob ? ` → ${formatBytes(it.outBlob.size)}` : ''}</span>
            ${savedPct !== null ? `<span class="saved-badge">${savedPct >= 0 ? `-${savedPct}%` : `+${Math.abs(savedPct)}%`}</span>` : `<span>${mimeToExt(it.file.type).toUpperCase()}</span>`}
          </div>
          <div class="card-actions">
            ${it.outBlob ? `<button class="btn-mini" data-conv-dl="${idx}" type="button">Download</button>` : `<span class="note-muted" style="flex:1;">Pending</span>`}
            <button class="btn-icon danger" data-conv-rm="${idx}" type="button" title="Remove">✕</button>
          </div>
        </div>
      `;
    }).join('');
  }

  $('#convList').addEventListener('click', (e) => {
    const dl = e.target.closest('[data-conv-dl]');
    const rm = e.target.closest('[data-conv-rm]');
    if (dl) {
      const it = convItems[Number(dl.dataset.convDl)];
      if (it?.outBlob) downloadBlob(it.outBlob, it.outName);
    }
    if (rm) {
      const idx = Number(rm.dataset.convRm);
      const [removed] = convItems.splice(idx, 1);
      if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl);
      if (removed?.outUrl) URL.revokeObjectURL(removed.outUrl);
      renderConvList();
    }
  });

  bindDropzone('#convDropzone', '#convInput', (files) => {
    const imgs = files.filter((f) => f.type.startsWith('image/'));
    if (!imgs.length) return toast('No valid images selected.', 'error');
    imgs.forEach((file) => {
      convItems.push({ file, previewUrl: URL.createObjectURL(file), outBlob: null, outUrl: null, outName: null });
    });
    renderConvList();
    toast(`Added ${imgs.length} image(s)`);
  });

  $('#clearConverterBtn').addEventListener('click', () => {
    convItems.forEach((it) => {
      URL.revokeObjectURL(it.previewUrl);
      if (it.outUrl) URL.revokeObjectURL(it.outUrl);
    });
    convItems = [];
    renderConvList();
  });

  $('#runConvertBtn').addEventListener('click', async () => {
    if (!convItems.length) return;
    const fmt = $('#convFormat').value;
    const quality = Number($('#convQuality').value) / 100;
    const maxW = parseInt($('#convMaxWidth').value, 10) || 0;
    const targetKb = parseFloat($('#convTargetKb').value) || 0;
    const bgColor = $('#convBgColor').value;

    showProcessing('Converting images...', `0 / ${convItems.length} complete`);
    let savedTotal = 0;

    try {
      for (let i = 0; i < convItems.length; i++) {
        const it = convItems[i];
        setProgress(((i + 0.3) / convItems.length) * 100, `Converting ${it.file.name} (${i + 1}/${convItems.length})`);
        await yieldFrame();

        const loaded = await loadImageFromFile(it.file);
        let w = loaded.width;
        let h = loaded.height;
        if (maxW > 0 && w > maxW) {
          h = Math.max(1, Math.round((h * maxW) / w));
          w = maxW;
        }

        let res;
        if (targetKb > 0) {
          res = await compressToTarget(loaded.img, w, h, fmt, targetKb * 1024, { bgColor });
        } else {
          const needsBg = fmt === 'image/jpeg' || fmt === 'image/bmp';
          const c = drawToCanvas(loaded.img, w, h, { bgColor: needsBg ? bgColor : null });
          const actualMime = fmt === 'image/avif' && !document.createElement('canvas').toDataURL('image/avif').startsWith('data:image/avif')
            ? 'image/webp'
            : fmt;
          const blob = await encodeCanvas(c, loaded.img, actualMime, quality, { bgColor });
          res = { blob, mime: actualMime };
        }
        URL.revokeObjectURL(loaded.url);
        if (it.outUrl) URL.revokeObjectURL(it.outUrl);
        it.outBlob = res.blob;
        it.outUrl = URL.createObjectURL(res.blob);
        it.outName = `${stripExt(it.file.name)}.${mimeToExt(res.mime)}`;
        savedTotal += Math.max(0, it.file.size - res.blob.size);
      }
      const elapsed = hideProcessing();
      renderConvList();
      updateStats(convItems.length, savedTotal, elapsed);
      toast(`Converted ${convItems.length} image(s) in ${formatTime(elapsed)}!`, 'success');
    } catch (err) {
      hideProcessing();
      toast(`Conversion failed: ${err.message}`, 'error');
    }
  });

  $('#downloadConvZipBtn').addEventListener('click', async () => {
    if (!window.JSZip) return toast('JSZip library not loaded. Please check internet connection.', 'error');
    showProcessing('Packaging ZIP...', 'Bundling converted images');
    await yieldFrame();
    try {
      const zip = new JSZip();
      const used = new Set();
      convItems.forEach((it) => {
        if (!it.outBlob) return;
        let name = it.outName;
        let c = 1;
        while (used.has(name)) {
          name = `${stripExt(it.outName)}_${c++}.${mimeToExt(it.outBlob.type)}`;
        }
        used.add(name);
        zip.file(name, it.outBlob);
      });
      const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
      const elapsed = hideProcessing();
      downloadBlob(blob, 'Converted_Images.zip');
      toast(`ZIP ready in ${formatTime(elapsed)}!`, 'success');
    } catch (err) {
      hideProcessing();
      toast(err.message, 'error');
    }
  });

  /* =====================================================================
     TAB 3A: IMAGES -> PDF
     ===================================================================== */
  let img2pdfItems = [];

  $('#img2pdfQuality').addEventListener('input', (e) => {
    $('#img2pdfQualVal').textContent = `${e.target.value}%`;
  });

  function renderImg2PdfList() {
    const grid = $('#img2pdfList');
    $('#buildPdfBtn').disabled = img2pdfItems.length === 0;
    grid.innerHTML = img2pdfItems.map((it, idx) => `
      <div class="file-card">
        <img class="file-thumb" src="${it.previewUrl}" alt="${escapeHtml(it.file.name)}" />
        <div class="file-name">${idx + 1}. ${escapeHtml(it.file.name)}</div>
        <div class="file-meta"><span>${formatBytes(it.file.size)}</span><span>Page ${idx + 1}</span></div>
        <div class="card-actions">
          <button class="btn-icon" data-p-up="${idx}" type="button" title="Move Up" ${idx === 0 ? 'disabled' : ''}>↑</button>
          <button class="btn-icon" data-p-dn="${idx}" type="button" title="Move Down" ${idx === img2pdfItems.length - 1 ? 'disabled' : ''}>↓</button>
          <button class="btn-icon danger" data-p-rm="${idx}" type="button" title="Remove" style="margin-left:auto;">✕</button>
        </div>
      </div>
    `).join('');
  }

  function addImg2PdfFiles(files) {
    const imgs = files.filter((f) => f.type.startsWith('image/'));
    if (!imgs.length) return toast('Please select valid image files.', 'error');
    imgs.forEach((file) => img2pdfItems.push({ file, previewUrl: URL.createObjectURL(file) }));
    renderImg2PdfList();
  }

  bindDropzone('#img2pdfDrop', '#img2pdfInput', addImg2PdfFiles);

  $('#img2pdfList').addEventListener('click', (e) => {
    const up = e.target.closest('[data-p-up]');
    const dn = e.target.closest('[data-p-dn]');
    const rm = e.target.closest('[data-p-rm]');
    if (up) {
      const i = Number(up.dataset.pUp);
      if (i > 0) [img2pdfItems[i - 1], img2pdfItems[i]] = [img2pdfItems[i], img2pdfItems[i - 1]];
      renderImg2PdfList();
    } else if (dn) {
      const i = Number(dn.dataset.pDn);
      if (i < img2pdfItems.length - 1) [img2pdfItems[i], img2pdfItems[i + 1]] = [img2pdfItems[i + 1], img2pdfItems[i]];
      renderImg2PdfList();
    } else if (rm) {
      const [item] = img2pdfItems.splice(Number(rm.dataset.pRm), 1);
      if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
      renderImg2PdfList();
    }
  });

  $('#clearImg2PdfBtn').addEventListener('click', () => {
    img2pdfItems.forEach((it) => URL.revokeObjectURL(it.previewUrl));
    img2pdfItems = [];
    renderImg2PdfList();
  });

  $('#buildPdfBtn').addEventListener('click', async () => {
    if (!window.jspdf?.jsPDF) return toast('jsPDF library failed to load. Check internet connection.', 'error');
    if (!img2pdfItems.length) return;

    const { jsPDF } = window.jspdf;
    const pageSize = $('#pdfPageSize').value;
    const orientPref = $('#pdfOrient').value;
    const margin = Number($('#pdfMargin').value) || 0;
    const quality = Number($('#img2pdfQuality').value) / 100;
    const addNums = $('#pdfPageNumbers').checked;
    let outName = ($('#img2pdfName').value || 'PixelForge_Document.pdf').trim();
    if (!outName.toLowerCase().endsWith('.pdf')) outName += '.pdf';

    showProcessing('Building PDF document...', 'Compiling pages...');
    try {
      let pdf = null;
      const origTotal = img2pdfItems.reduce((a, b) => a + b.file.size, 0);

      for (let i = 0; i < img2pdfItems.length; i++) {
        setProgress(((i + 0.3) / img2pdfItems.length) * 100, `Adding page ${i + 1} of ${img2pdfItems.length}`);
        await yieldFrame();
        const loaded = await loadImageFromFile(img2pdfItems[i].file);
        const canvas = drawToCanvas(loaded.img, loaded.width, loaded.height, { bgColor: '#ffffff' });
        const imgData = canvas.toDataURL('image/jpeg', quality);
        URL.revokeObjectURL(loaded.url);

        if (pageSize === 'fit') {
          const pxToMm = 0.264583;
          const pw = Math.max(20, loaded.width * pxToMm);
          const ph = Math.max(20, loaded.height * pxToMm);
          const ori = pw > ph ? 'landscape' : 'portrait';
          if (!pdf) pdf = new jsPDF({ orientation: ori, unit: 'mm', format: [pw, ph], compress: true });
          else pdf.addPage([pw, ph], ori);
          pdf.addImage(imgData, 'JPEG', 0, 0, pw, ph, undefined, 'FAST');
        } else {
          const ori = orientPref === 'auto'
            ? (loaded.width > loaded.height ? 'landscape' : 'portrait')
            : orientPref;
          if (!pdf) pdf = new jsPDF({ orientation: ori, unit: 'mm', format: pageSize, compress: true });
          else pdf.addPage(pageSize, ori);

          const pw = pdf.internal.pageSize.getWidth();
          const ph = pdf.internal.pageSize.getHeight();
          const availW = pw - margin * 2;
          const availH = ph - margin * 2 - (addNums ? 6 : 0);
          const scale = Math.min(availW / loaded.width, availH / loaded.height);
          const dw = loaded.width * scale;
          const dh = loaded.height * scale;
          const dx = (pw - dw) / 2;
          const dy = margin + (availH - dh) / 2;
          pdf.addImage(imgData, 'JPEG', dx, dy, dw, dh, undefined, 'FAST');
        }

        if (addNums) {
          const pw = pdf.internal.pageSize.getWidth();
          const ph = pdf.internal.pageSize.getHeight();
          pdf.setFontSize(9);
          pdf.setTextColor(120, 130, 145);
          pdf.text(`${i + 1} / ${img2pdfItems.length}`, pw / 2, ph - 4, { align: 'center' });
        }
      }

      const blob = pdf.output('blob');
      const elapsed = hideProcessing();
      downloadBlob(blob, outName);
      updateStats(1, Math.max(0, origTotal - blob.size), elapsed);
      toast(`PDF (${formatBytes(blob.size)}) created in ${formatTime(elapsed)}!`, 'success');
    } catch (err) {
      hideProcessing();
      toast(`PDF error: ${err.message}`, 'error');
    }
  });

  /* Helper: Safely open PDF with PDF.js (supports local file:// worker fallback) */
  async function loadPdfJsDoc(arrayBuffer) {
    if (!window.pdfjsLib) throw new Error('PDF.js library failed to load. Check internet connection.');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    try {
      return await window.pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise;
    } catch (_) {
      return await window.pdfjsLib.getDocument({ data: arrayBuffer.slice(0), disableWorker: true }).promise;
    }
  }

  /* =====================================================================
     TAB 3B: PDF COMPRESSOR
     ===================================================================== */
  let compPdfFile = null;
  let compPdfOutBlob = null;

  $('#compPdfMode').addEventListener('change', (e) => {
    $('#compPdfTargetWrap').style.display = e.target.value === 'target' ? 'flex' : 'none';
  });

  bindDropzone('#compPdfDrop', '#compPdfInput', (files) => {
    const f = files.find((x) => x.type === 'application/pdf' || x.name.toLowerCase().endsWith('.pdf'));
    if (!f) return toast('Please choose a valid PDF file.', 'error');
    compPdfFile = f;
    compPdfOutBlob = null;
    $('#compPdfFileName').textContent = f.name;
    $('#compPdfFileInfo').textContent = `Original Size: ${formatBytes(f.size)}`;
    $('#runCompPdfBtn').disabled = false;
    $('#dlCompPdfBtn').classList.add('hidden');
    $('#compPdfResult').classList.add('hidden');
  });

  $('#runCompPdfBtn').addEventListener('click', async () => {
    if (!compPdfFile) return;
    if (!window.jspdf?.jsPDF) return toast('jsPDF failed to load. Check internet connection.', 'error');

    const mode = $('#compPdfMode').value;
    const isGray = $('#compPdfColor').value === 'gray';
    const targetVal = parseFloat($('#compPdfTargetVal').value) || 300;
    const targetUnit = $('#compPdfTargetUnit').value;
    const targetBytes = targetUnit === 'MB' ? targetVal * 1024 * 1024 : targetVal * 1024;

    const presets = {
      extreme: { scale: 1.0, quality: 0.42 },
      balanced: { scale: 1.35, quality: 0.62 },
      light: { scale: 1.75, quality: 0.80 },
      target: { scale: 1.25, quality: 0.65 },
    };
    const cfg = presets[mode] || presets.balanced;

    showProcessing('Compressing PDF...', 'Reading PDF pages...');
    try {
      const ab = await compPdfFile.arrayBuffer();
      const doc = await loadPdfJsDoc(ab);
      const { jsPDF } = window.jspdf;
      const numPages = doc.numPages;
      const perPageTarget = mode === 'target' ? Math.max(8 * 1024, (targetBytes * 0.88) / numPages) : 0;

      let outPdf = null;
      for (let p = 1; p <= numPages; p++) {
        setProgress(((p - 0.3) / numPages) * 100, `Compressing page ${p} / ${numPages}`);
        await yieldFrame();

        const page = await doc.getPage(p);
        const baseVp = page.getViewport({ scale: 1 });
        const vp = page.getViewport({ scale: cfg.scale });

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(vp.width));
        canvas.height = Math.max(1, Math.round(vp.height));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: vp }).promise;

        let workCanvas = canvas;
        if (isGray) {
          const g = document.createElement('canvas');
          g.width = canvas.width; g.height = canvas.height;
          const gctx = g.getContext('2d');
          gctx.filter = 'grayscale(100%) contrast(108%)';
          gctx.drawImage(canvas, 0, 0);
          workCanvas = g;
        }

        let jpegDataUrl;
        if (mode === 'target' && perPageTarget > 0) {
          let lo = 0.08, hi = 0.88, fit = null;
          let curCanvas = workCanvas;
          for (let attempt = 0; attempt < 3 && !fit; attempt++) {
            for (let i = 0; i < 6; i++) {
              const mid = (lo + hi) / 2;
              const blob = await canvasToBlobStandard(curCanvas, 'image/jpeg', mid);
              if (blob.size <= perPageTarget) {
                fit = blob;
                lo = mid;
              } else {
                hi = mid;
              }
            }
            if (!fit) {
              const sc = document.createElement('canvas');
              sc.width = Math.max(200, Math.round(curCanvas.width * 0.72));
              sc.height = Math.max(200, Math.round(curCanvas.height * 0.72));
              const sctx = sc.getContext('2d');
              sctx.fillStyle = '#ffffff';
              sctx.fillRect(0, 0, sc.width, sc.height);
              sctx.drawImage(curCanvas, 0, 0, sc.width, sc.height);
              curCanvas = sc;
              lo = 0.08; hi = 0.72;
            }
          }
          const finalBlob = fit || await canvasToBlobStandard(curCanvas, 'image/jpeg', 0.14);
          jpegDataUrl = await blobToDataUrl(finalBlob);
        } else {
          jpegDataUrl = workCanvas.toDataURL('image/jpeg', cfg.quality);
        }

        const ori = baseVp.width > baseVp.height ? 'landscape' : 'portrait';
        if (!outPdf) {
          outPdf = new jsPDF({ orientation: ori, unit: 'pt', format: [baseVp.width, baseVp.height], compress: true });
        } else {
          outPdf.addPage([baseVp.width, baseVp.height], ori);
        }
        outPdf.addImage(jpegDataUrl, 'JPEG', 0, 0, baseVp.width, baseVp.height, undefined, 'FAST');
      }

      compPdfOutBlob = outPdf.output('blob');
      const elapsed = hideProcessing();
      const saved = compPdfFile.size - compPdfOutBlob.size;
      const pct = Math.round((saved / compPdfFile.size) * 100);

      $('#dlCompPdfBtn').classList.remove('hidden');
      const banner = $('#compPdfResult');
      banner.classList.remove('hidden');
      banner.innerHTML = `
        <div class="result-banner-info">
          <strong>${formatBytes(compPdfFile.size)} → ${formatBytes(compPdfOutBlob.size)} (${saved >= 0 ? `Saved ${pct}%` : 'Already compact'})</strong>
          <span>${numPages} page(s) compressed in ${formatTime(elapsed)}</span>
        </div>
      `;
      updateStats(1, Math.max(0, saved), elapsed);
      toast(`PDF compressed in ${formatTime(elapsed)}!`, 'success');
    } catch (err) {
      hideProcessing();
      toast(`PDF compression error: ${err.message}`, 'error');
    }
  });

  function blobToDataUrl(blob) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = rej;
      r.readAsDataURL(blob);
    });
  }

  $('#dlCompPdfBtn').addEventListener('click', () => {
    if (compPdfOutBlob && compPdfFile) {
      downloadBlob(compPdfOutBlob, `${stripExt(compPdfFile.name)}_compressed.pdf`);
    }
  });

  /* =====================================================================
     TAB 3C: MERGE PDFs (Lossless via pdf-lib)
     ===================================================================== */
  let mergePdfFiles = [];

  function renderMergePdfList() {
    $('#runMergePdfBtn').disabled = mergePdfFiles.length < 2;
    $('#mergePdfList').innerHTML = mergePdfFiles.map((f, i) => `
      <div class="list-item">
        <div class="list-item-info">
          <span class="file-badge">PDF ${i + 1}</span>
          <strong>${escapeHtml(f.name)}</strong>
          <span>${formatBytes(f.size)}</span>
        </div>
        <div class="card-actions">
          <button class="btn-icon" data-m-up="${i}" type="button" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button class="btn-icon" data-m-dn="${i}" type="button" ${i === mergePdfFiles.length - 1 ? 'disabled' : ''}>↓</button>
          <button class="btn-icon danger" data-m-rm="${i}" type="button">✕</button>
        </div>
      </div>
    `).join('');
  }

  bindDropzone('#mergePdfDrop', '#mergePdfInput', (files) => {
    const pdfs = files.filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
    if (!pdfs.length) return toast('Please choose PDF files.', 'error');
    mergePdfFiles.push(...pdfs);
    renderMergePdfList();
  });

  $('#mergePdfList').addEventListener('click', (e) => {
    const up = e.target.closest('[data-m-up]');
    const dn = e.target.closest('[data-m-dn]');
    const rm = e.target.closest('[data-m-rm]');
    if (up) {
      const i = Number(up.dataset.mUp);
      if (i > 0) [mergePdfFiles[i - 1], mergePdfFiles[i]] = [mergePdfFiles[i], mergePdfFiles[i - 1]];
      renderMergePdfList();
    } else if (dn) {
      const i = Number(dn.dataset.mDn);
      if (i < mergePdfFiles.length - 1) [mergePdfFiles[i], mergePdfFiles[i + 1]] = [mergePdfFiles[i + 1], mergePdfFiles[i]];
      renderMergePdfList();
    } else if (rm) {
      mergePdfFiles.splice(Number(rm.dataset.mRm), 1);
      renderMergePdfList();
    }
  });

  $('#clearMergePdfBtn').addEventListener('click', () => {
    mergePdfFiles = [];
    renderMergePdfList();
  });

  $('#runMergePdfBtn').addEventListener('click', async () => {
    if (!window.PDFLib) return toast('pdf-lib failed to load. Check internet connection.', 'error');
    showProcessing('Merging PDFs losslessly...', 'Combining pages without losing text quality');
    try {
      const merged = await PDFLib.PDFDocument.create();
      for (let i = 0; i < mergePdfFiles.length; i++) {
        setProgress(((i + 0.3) / mergePdfFiles.length) * 100, `Reading ${mergePdfFiles[i].name}`);
        await yieldFrame();
        const bytes = await mergePdfFiles[i].arrayBuffer();
        const src = await PDFLib.PDFDocument.load(bytes);
        const copied = await merged.copyPages(src, src.getPageIndices());
        copied.forEach((p) => merged.addPage(p));
      }
      const outBytes = await merged.save();
      const elapsed = hideProcessing();
      let outName = ($('#mergePdfName').value || 'Merged_Document.pdf').trim();
      if (!outName.toLowerCase().endsWith('.pdf')) outName += '.pdf';
      downloadBlob(new Blob([outBytes], { type: 'application/pdf' }), outName);
      updateStats(1, 0, elapsed);
      toast(`Merged ${mergePdfFiles.length} PDFs in ${formatTime(elapsed)}!`, 'success');
    } catch (err) {
      hideProcessing();
      toast(`Merge failed: ${err.message}`, 'error');
    }
  });

  /* =====================================================================
     TAB 3D: SPLIT / EXTRACT / ROTATE PDF
     ===================================================================== */
  let splitPdfFile = null;
  let splitPdfPages = 0;

  bindDropzone('#splitPdfDrop', '#splitPdfInput', async (files) => {
    const f = files.find((x) => x.type === 'application/pdf' || x.name.toLowerCase().endsWith('.pdf'));
    if (!f) return toast('Please choose a PDF file.', 'error');
    if (!window.PDFLib) return toast('pdf-lib failed to load. Check internet connection.', 'error');
    try {
      const doc = await PDFLib.PDFDocument.load(await f.arrayBuffer());
      splitPdfFile = f;
      splitPdfPages = doc.getPageCount();
      $('#splitPdfName').textContent = f.name;
      $('#splitPdfInfo').textContent = `${splitPdfPages} page(s) • ${formatBytes(f.size)}`;
      $('#splitRangeInput').value = `1-${splitPdfPages}`;
      $('#runSplitPdfBtn').disabled = false;
    } catch (err) {
      toast(`Could not read PDF: ${err.message}`, 'error');
    }
  });

  function parsePageRanges(str, maxPages) {
    const pages = new Set();
    const parts = str.split(',').map((s) => s.trim()).filter(Boolean);
    for (const part of parts) {
      const m = part.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
      if (!m) throw new Error(`Invalid range "${part}". Use e.g. 1-3, 5`);
      let start = parseInt(m[1], 10);
      let end = m[2] ? parseInt(m[2], 10) : start;
      if (start > end) [start, end] = [end, start];
      for (let p = Math.max(1, start); p <= Math.min(maxPages, end); p++) pages.add(p - 1);
    }
    return Array.from(pages).sort((a, b) => a - b);
  }

  $('#runSplitPdfBtn').addEventListener('click', async () => {
    if (!splitPdfFile || !window.PDFLib) return;
    try {
      const indices = parsePageRanges($('#splitRangeInput').value, splitPdfPages);
      if (!indices.length) return toast('No valid pages found in range.', 'error');
      const rotDeg = parseInt($('#splitRotateSelect').value, 10) || 0;

      showProcessing('Extracting pages...', `Processing ${indices.length} page(s)`);
      await yieldFrame();
      const src = await PDFLib.PDFDocument.load(await splitPdfFile.arrayBuffer());
      const out = await PDFLib.PDFDocument.create();
      const copied = await out.copyPages(src, indices);
      copied.forEach((page) => {
        if (rotDeg !== 0) {
          const cur = page.getRotation().angle;
          page.setRotation(PDFLib.degrees((cur + rotDeg) % 360));
        }
        out.addPage(page);
      });
      const bytes = await out.save();
      const elapsed = hideProcessing();
      let name = ($('#splitOutName').value || 'Extracted_Pages.pdf').trim();
      if (!name.toLowerCase().endsWith('.pdf')) name += '.pdf';
      downloadBlob(new Blob([bytes], { type: 'application/pdf' }), name);
      updateStats(1, 0, elapsed);
      toast(`Extracted ${indices.length} page(s) in ${formatTime(elapsed)}!`, 'success');
    } catch (err) {
      hideProcessing();
      toast(err.message, 'error');
    }
  });

  /* =====================================================================
     TAB 3E: PDF -> IMAGES
     ===================================================================== */
  let pdf2imgFile = null;
  let pdf2imgOutputs = [];

  $('#pdf2imgQual').addEventListener('input', (e) => {
    $('#pdf2imgQualVal').textContent = `${e.target.value}%`;
  });

  bindDropzone('#pdf2imgDrop', '#pdf2imgInput', (files) => {
    const f = files.find((x) => x.type === 'application/pdf' || x.name.toLowerCase().endsWith('.pdf'));
    if (!f) return toast('Please choose a valid PDF file.', 'error');
    pdf2imgFile = f;
    $('#pdf2imgFileName').textContent = f.name;
    $('#pdf2imgFileInfo').textContent = `Size: ${formatBytes(f.size)}`;
    $('#runPdf2ImgBtn').disabled = false;
  });

  $('#runPdf2ImgBtn').addEventListener('click', async () => {
    if (!pdf2imgFile) return;
    pdf2imgOutputs.forEach((o) => URL.revokeObjectURL(o.url));
    pdf2imgOutputs = [];
    $('#pdf2imgGrid').innerHTML = '';
    $('#dlPdf2ImgZipBtn').classList.add('hidden');

    const fmt = $('#pdf2imgFormat').value;
    const scale = parseFloat($('#pdf2imgScale').value) || 1.5;
    const quality = Number($('#pdf2imgQual').value) / 100;

    showProcessing('Rendering PDF pages...', 'Converting to crisp images');
    try {
      const doc = await loadPdfJsDoc(await pdf2imgFile.arrayBuffer());
      for (let p = 1; p <= doc.numPages; p++) {
        setProgress(((p - 0.3) / doc.numPages) * 100, `Rendering page ${p} / ${doc.numPages}`);
        await yieldFrame();
        const page = await doc.getPage(p);
        const vp = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(vp.width);
        canvas.height = Math.round(vp.height);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport: vp }).promise;

        const blob = await canvasToBlobStandard(canvas, fmt, quality);
        const url = URL.createObjectURL(blob);
        const name = `${stripExt(pdf2imgFile.name)}_page${p}.${mimeToExt(fmt)}`;
        pdf2imgOutputs.push({ blob, url, name, page: p });
      }
      const elapsed = hideProcessing();
      $('#pdf2imgGrid').innerHTML = pdf2imgOutputs.map((o, i) => `
        <div class="file-card">
          <img class="file-thumb" src="${o.url}" alt="Page ${o.page}" />
          <div class="file-name">${escapeHtml(o.name)}</div>
          <div class="file-meta"><span>Page ${o.page}</span><span>${formatBytes(o.blob.size)}</span></div>
          <div class="card-actions"><button class="btn-mini" data-p2i-dl="${i}" type="button">Download</button></div>
        </div>
      `).join('');
      $('#dlPdf2ImgZipBtn').classList.remove('hidden');
      updateStats(pdf2imgOutputs.length, 0, elapsed);
      toast(`Rendered ${pdf2imgOutputs.length} page(s) in ${formatTime(elapsed)}!`, 'success');
    } catch (err) {
      hideProcessing();
      toast(`Render error: ${err.message}`, 'error');
    }
  });

  $('#pdf2imgGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-p2i-dl]');
    if (!btn) return;
    const o = pdf2imgOutputs[Number(btn.dataset.p2iDl)];
    if (o) downloadBlob(o.blob, o.name);
  });

  $('#dlPdf2ImgZipBtn').addEventListener('click', async () => {
    if (!window.JSZip) return toast('JSZip not loaded. Check internet connection.', 'error');
    const zip = new JSZip();
    pdf2imgOutputs.forEach((o) => zip.file(o.name, o.blob));
    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    downloadBlob(blob, `${stripExt(pdf2imgFile.name)}_pages.zip`);
  });

  /* =====================================================================
     TAB 4: BULK ZIP CREATOR
     ===================================================================== */
  let zipFiles = [];

  $('#zipOptMode').addEventListener('change', (e) => {
    $('#zipImgOptions').style.display = e.target.value === 'optimize' ? 'grid' : 'none';
  });

  $('#zipQuality').addEventListener('input', (e) => {
    $('#zipQualVal').textContent = `${e.target.value}%`;
  });

  function renderZipFiles() {
    $('#createZipBtn').disabled = zipFiles.length === 0;
    const total = zipFiles.reduce((a, b) => a + b.size, 0);
    $('#zipSummaryText').textContent = zipFiles.length
      ? `${zipFiles.length} file(s) • Total ${formatBytes(total)}`
      : 'No files added yet';

    $('#zipFileList').innerHTML = zipFiles.map((f, i) => `
      <div class="list-item">
        <div class="list-item-info">
          <span class="file-badge">${escapeHtml((f.name.split('.').pop() || 'FILE').slice(0, 5))}</span>
          <strong>${escapeHtml(f.name)}</strong>
          <span>${formatBytes(f.size)}</span>
        </div>
        <div class="card-actions">
          <button class="btn-icon danger" data-z-rm="${i}" type="button">✕</button>
        </div>
      </div>
    `).join('');
  }

  bindDropzone('#zipDropzone', '#zipInput', (files) => {
    zipFiles.push(...files);
    renderZipFiles();
    toast(`Added ${files.length} file(s) to ZIP queue`);
  });

  $('#zipFileList').addEventListener('click', (e) => {
    const rm = e.target.closest('[data-z-rm]');
    if (rm) {
      zipFiles.splice(Number(rm.dataset.zRm), 1);
      renderZipFiles();
    }
  });

  $('#clearZipBtn').addEventListener('click', () => {
    zipFiles = [];
    renderZipFiles();
  });

  $('#createZipBtn').addEventListener('click', async () => {
    if (!window.JSZip) return toast('JSZip library not loaded. Check internet connection.', 'error');
    if (!zipFiles.length) return;

    const optMode = $('#zipOptMode').value;
    const targetFmt = $('#zipImgFormat').value;
    const maxW = parseInt($('#zipMaxWidth').value, 10) || 0;
    const targetKb = parseFloat($('#zipTargetKb').value) || 0;
    const quality = Number($('#zipQuality').value) / 100;
    const level = parseInt($('#zipLevel').value, 10) || 6;
    let outName = ($('#zipFileName').value || 'PixelForge_Bundle.zip').trim();
    if (!outName.toLowerCase().endsWith('.zip')) outName += '.zip';

    showProcessing('Creating ZIP archive...', 'Optimizing & compressing files');
    try {
      const zip = new JSZip();
      const usedNames = new Set();
      const origTotal = zipFiles.reduce((a, b) => a + b.size, 0);

      for (let i = 0; i < zipFiles.length; i++) {
        const f = zipFiles[i];
        setProgress(((i + 0.2) / zipFiles.length) * 80, `Adding ${f.name} (${i + 1}/${zipFiles.length})`);
        await yieldFrame();

        let finalBlob = f;
        let finalName = f.name;

        if (optMode === 'optimize' && f.type.startsWith('image/') && f.type !== 'image/svg+xml' && f.type !== 'image/gif') {
          const loaded = await loadImageFromFile(f);
          let w = loaded.width;
          let h = loaded.height;
          if (maxW > 0 && w > maxW) {
            h = Math.max(1, Math.round((h * maxW) / w));
            w = maxW;
          }
          const mime = targetFmt === 'keep' ? (f.type || 'image/jpeg') : targetFmt;
          if (targetKb > 0) {
            const res = await compressToTarget(loaded.img, w, h, mime, targetKb * 1024, { bgColor: '#ffffff' });
            finalBlob = res.blob;
            finalName = `${stripExt(f.name)}.${mimeToExt(res.mime)}`;
          } else {
            const needsBg = mime === 'image/jpeg' || mime === 'image/bmp';
            const canvas = drawToCanvas(loaded.img, w, h, { bgColor: needsBg ? '#ffffff' : null });
            finalBlob = await encodeCanvas(canvas, loaded.img, mime, quality, { bgColor: '#ffffff' });
            finalName = `${stripExt(f.name)}.${mimeToExt(mime)}`;
          }
          URL.revokeObjectURL(loaded.url);
        }

        let unique = finalName;
        let counter = 1;
        while (usedNames.has(unique)) {
          const ext = unique.includes('.') ? '.' + unique.split('.').pop() : '';
          unique = `${stripExt(finalName)}_${counter++}${ext}`;
        }
        usedNames.add(unique);
        zip.file(unique, finalBlob);
      }

      setProgress(88, 'Finalizing DEFLATE archive...');
      const zipBlob = await zip.generateAsync(
        { type: 'blob', compression: level === 0 ? 'STORE' : 'DEFLATE', compressionOptions: { level } },
        (meta) => setProgress(88 + meta.percent * 0.12, `Compressing ZIP: ${Math.round(meta.percent)}%`)
      );

      const elapsed = hideProcessing();
      downloadBlob(zipBlob, outName);
      const saved = Math.max(0, origTotal - zipBlob.size);
      updateStats(zipFiles.length, saved, elapsed);
      toast(`ZIP ready: ${formatBytes(zipBlob.size)} in ${formatTime(elapsed)}!`, 'success');
    } catch (err) {
      hideProcessing();
      toast(`ZIP error: ${err.message}`, 'error');
    }
  });
})();
