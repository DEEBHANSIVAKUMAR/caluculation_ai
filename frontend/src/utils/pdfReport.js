import { getImageUrl } from '../services/api';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function loadImageDimensions(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve({ w: img.naturalWidth || 1000, h: img.naturalHeight || 750 });
    img.onerror = () => resolve({ w: 1000, h: 750 });
    img.src = url;
  });
}

function renderVisualItemHtml(item, dims) {
  const fullUrl = escapeHtml(getImageUrl(item.url));
  const boundary = item.boundary || [];
  const strokeColor = escapeHtml(item.strokeColor || '#0ea5e9');
  const fillColor = escapeHtml(item.fillColor || 'rgba(14, 165, 233, 0.25)');
  const maxDim = Math.max(dims.w, dims.h);

  let svgOverlay = '';
  if (boundary.length >= 3) {
    const pts = boundary.map((v) => `${v.x},${v.y}`).join(' ');
    const verticesHtml = item.showVertices
      ? boundary.map((v, idx) => {
          const r = maxDim * 0.007;
          const sw = maxDim * 0.002;
          const label = boundary.length <= 25
            ? `<text x="${v.x}" y="${v.y - maxDim * 0.012}" text-anchor="middle" fill="#ffffff" stroke="#0f172a" stroke-width="${maxDim * 0.003}" paint-order="stroke" font-size="${maxDim * 0.022}" font-weight="bold">${idx + 1}</text>`
            : '';
          return `<circle cx="${v.x}" cy="${v.y}" r="${r}" fill="${strokeColor}" stroke="#ffffff" stroke-width="${sw}" />${label}`;
        }).join('')
      : '';

    let sectorsHtml = '';
    if (item.showSectors && boundary.length >= 3) {
      const origin = item.sectorOrigin || boundary.reduce(
        (acc, v) => ({ x: acc.x + v.x / boundary.length, y: acc.y + v.y / boundary.length }),
        { x: 0, y: 0 }
      );
      const lines = boundary.map((v) =>
        `<line x1="${origin.x}" y1="${origin.y}" x2="${v.x}" y2="${v.y}" stroke="#f59e0b" stroke-width="${maxDim * 0.0025}" stroke-dasharray="${maxDim * 0.01},${maxDim * 0.007}" opacity="0.9" />`
      ).join('');
      let highlightHtml = '';
      if (item.highlightSector) {
        const { origin: o, p1, p2 } = item.highlightSector;
        const minX = Math.min(o.x, p1.x, p2.x);
        const maxX = Math.max(o.x, p1.x, p2.x);
        const minY = Math.min(o.y, p1.y, p2.y);
        const maxY = Math.max(o.y, p1.y, p2.y);
        highlightHtml = `
          <rect x="${minX}" y="${minY}" width="${maxX - minX}" height="${maxY - minY}" fill="rgba(249, 115, 22, 0.22)" stroke="#1e3a8a" stroke-width="${maxDim * 0.0035}" />
          <polygon points="${o.x},${o.y} ${p1.x},${p1.y} ${p2.x},${p2.y}" fill="rgba(20, 184, 166, 0.60)" stroke="#0f766e" stroke-width="${maxDim * 0.004}" />
        `;
      }
      sectorsHtml = `
        ${lines}
        ${highlightHtml}
        <circle cx="${origin.x}" cy="${origin.y}" r="${maxDim * 0.009}" fill="#f59e0b" stroke="#ffffff" stroke-width="${maxDim * 0.0025}" />
        <text x="${origin.x}" y="${origin.y - maxDim * 0.015}" text-anchor="middle" fill="#ffffff" stroke="#92400e" stroke-width="${maxDim * 0.003}" paint-order="stroke" font-size="${maxDim * 0.024}" font-weight="bold">O</text>
      `;
    }

    svgOverlay = `
      <svg class="overlay-svg" viewBox="0 0 ${dims.w} ${dims.h}" preserveAspectRatio="xMidYMid meet">
        <polygon points="${pts}" fill="${fillColor}" stroke="${strokeColor}" stroke-width="${maxDim * 0.004}" />
        ${sectorsHtml}
        ${verticesHtml}
      </svg>
    `;
  }

  const badgeHtml = item.badge
    ? `<span class="img-badge">${escapeHtml(item.badge)}</span>`
    : '';

  const labelHtml = item.label
    ? `<div class="img-label">${escapeHtml(item.label)}</div>`
    : '';

  return `
    <div class="img-card">
      <div class="img-wrap">
        <img src="${fullUrl}" alt="${escapeHtml(item.label || 'Step Visual')}" />
        ${svgOverlay}
        ${badgeHtml}
      </div>
      ${labelHtml}
    </div>
  `;
}

export async function downloadPdfReport({
  type,
  result,
  units,
  convertedValues,
  primaryValue,
  primaryUnit,
  steps,
}) {
  // Preload image dimensions so SVG overlays align accurately in print/PDF
  const dimCache = new Map();
  for (const step of steps) {
    const images = step.visualData?.images || [];
    for (const item of images) {
      const fullUrl = getImageUrl(item.url);
      if (fullUrl && !dimCache.has(fullUrl)) {
        dimCache.set(fullUrl, await loadImageDimensions(fullUrl));
      }
    }
  }

  const title = type === 'area' ? 'Area Estimation Report' : 'Volume Estimation Report';
  const methodLabel = result.method ? result.method.replace(/-/g, ' ').toUpperCase() : 'STANDARD';
  const generatedAt = new Date().toLocaleString();

  const unitRowsHtml = units.map((u) => {
    const val = convertedValues[u.key] ?? 0;
    return `
      <tr>
        <td>${escapeHtml(u.label)}</td>
        <td class="mono">${val.toLocaleString(undefined, { maximumFractionDigits: 6 })}</td>
        <td>${escapeHtml(u.symbol)}</td>
      </tr>
    `;
  }).join('');

  const scale = result.parameters?.scale;
  const scaleHtml = scale
    ? `${scale.knownLength} ${escapeHtml(scale.knownLengthUnit)} = ${scale.pixelLength} px`
    : 'Default (1 m = 100 px)';

  const volumeExtraHtml = type === 'volume' && Array.isArray(result.parameters?.distances)
    ? `<div class="param-row"><strong>Section Distances (L):</strong> ${result.parameters.distances.map((d, i) => `L${i + 1} = ${d} m`).join(', ')}</div>`
    : '';

  const definitionsHtml = type === 'area'
    ? `
      <div class="def-item">
        <h4>1. AI Boundary Segmentation (SAM ViT-B) &amp; Polygon Extraction</h4>
        <p>Meta AI's Segment Anything Model (SAM) isolates the target region in the image. OpenCV contour extraction (<code>findContours</code> and Douglas–Peucker polygon approximation <code>approxPolyDP</code>) converts the region border into ordered 2D vertices <code>P₁(x₁, y₁), P₂(x₂, y₂), …, Pₙ(xₙ, yₙ)</code>.</p>
      </div>
      <div class="def-item">
        <h4>2. Scale Calibration (Pixels to Meters)</h4>
        <p>Given a known physical length <code>L_real</code> spanning <code>L_px</code> pixels, the linear scale factor is <code>metersPerPixel = L_real / L_px</code>. Because area is two-dimensional, pixel area scales by the square of the linear factor: <code>Area (m²) = Area (px²) × (metersPerPixel)²</code>.</p>
      </div>
      <div class="def-item">
        <h4>3. Green's Theorem (Line Integral &amp; Discrete Shoelace Derivation)</h4>
        <p>Green's Theorem relates a double integral over a closed planar region <code>D</code> to a line integral around its positively oriented boundary curve <code>C</code>:</p>
        <div class="math-box">∬_D 1 dA = ½ ∮_C (x dy − y dx) ≈ ½ | Σᵢ₌₁ⁿ (xᵢ yᵢ₊₁ − xᵢ₊₁ yᵢ) |</div>
        <p>For a discrete polygon with <code>n</code> vertices <code>(xᵢ, yᵢ)</code> (where <code>Pₙ₊₁ = P₁</code>), each term <code>½ (xᵢ yᵢ₊₁ − xᵢ₊₁ yᵢ)</code> equals the signed area of triangular sector <code>Δ(O, Pᵢ, Pᵢ₊₁)</code> from origin <code>O</code>.</p>
      </div>
    `
    : `
      <div class="def-item">
        <h4>1. Cross-Sectional Area via SAM + Green's Theorem</h4>
        <p>Each cross-section photograph is segmented using SAM (or marked boundary) into polygon vertices <code>(xᵢ, yᵢ)</code>, scaled via <code>(metersPerPixel)²</code>, and integrated into cross-sectional area <code>Aᵢ</code> using Green's Theorem: <code>A = ½ |Σ (xᵢ yᵢ₊₁ − xᵢ₊₁ yᵢ)|</code>.</p>
      </div>
      <div class="def-item">
        <h4>2. Prismoidal Formula (Numerical Integration)</h4>
        <p>For consecutive cross-sections with areas <code>A₁</code> and <code>A₂</code> separated by distance <code>L</code>, the Prismoidal Formula models quadratic area variation (standard in earthwork &amp; civil engineering):</p>
        <div class="math-box">V = Σ (L / 6) × (A₁ + 4√(A₁ · A₂) + A₂)</div>
      </div>
      <div class="def-item">
        <h4>3. Trapezoidal Rule (Linear Interpolation)</h4>
        <p>Approximates each interval between consecutive cross-sections as a prismoid with linearly varying cross-sectional area:</p>
        <div class="math-box">V = Σ L × (A₁ + A₂) / 2</div>
      </div>
    `;

  const stepsHtml = steps.map((step, index) => {
    const images = step.visualData?.images || [];
    const visualHtml = images.length > 0
      ? `
        <div class="step-visual">
          <div class="img-grid ${images.length === 1 ? 'single' : 'multi'}">
            ${images.map((item) => {
              const dims = dimCache.get(getImageUrl(item.url)) || { w: 1000, h: 750 };
              return renderVisualItemHtml(item, dims);
            }).join('')}
          </div>
          ${step.visualData?.caption ? `<div class="visual-caption">${escapeHtml(step.visualData.caption)}</div>` : ''}
        </div>
      `
      : '';

    const notesHtml = step.learningNotes?.length
      ? `<ul class="notes">${step.learningNotes.map((n) => `<li>${escapeHtml(n)}</li>`).join('')}</ul>`
      : '';

    return `
      <div class="step-card">
        <div class="step-header">
          <div class="step-num">${step.stepNumber || index + 1}</div>
          <div class="step-head-text">
            <h3>${escapeHtml(step.title)}</h3>
            ${step.mathematicalConcept ? `<span class="concept-pill">${escapeHtml(step.mathematicalConcept)}</span>` : ''}
          </div>
        </div>
        <p class="step-desc">${escapeHtml(step.description)}</p>
        ${step.formula ? `<pre class="formula-block">${escapeHtml(step.formula)}</pre>` : ''}
        ${step.explanation ? `<p class="step-exp">${escapeHtml(step.explanation)}</p>` : ''}
        ${visualHtml}
        ${notesHtml}
      </div>
    `;
  }).join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 24px;
      line-height: 1.5;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .toolbar {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      margin-bottom: 16px;
    }
    .print-btn {
      background: #0284c7;
      color: #fff;
      border: none;
      padding: 10px 18px;
      border-radius: 8px;
      font-weight: 600;
      cursor: pointer;
      font-size: 14px;
    }
    .print-btn:hover { background: #0369a1; }
    @media print {
      body { padding: 0; }
      .toolbar { display: none; }
    }
    .hero {
      background: linear-gradient(135deg, #0284c7, #0369a1);
      color: #ffffff;
      padding: 22px 24px;
      border-radius: 12px;
      margin-bottom: 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;
    }
    .hero h1 { margin: 0 0 6px; font-size: 22px; }
    .hero-meta { font-size: 12px; opacity: 0.9; }
    .hero-result {
      text-align: right;
      background: rgba(255,255,255,0.15);
      padding: 12px 16px;
      border-radius: 10px;
    }
    .hero-result .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; opacity: 0.9; }
    .hero-result .value { font-size: 26px; font-weight: 800; }
    .section {
      margin-bottom: 22px;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 16px 18px;
      background: #ffffff;
    }
    .section-title {
      margin: 0 0 12px;
      font-size: 16px;
      font-weight: 700;
      color: #0f172a;
      border-bottom: 2px solid #e2e8f0;
      padding-bottom: 6px;
    }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: left; }
    th { background: #f8fafc; font-weight: 600; color: #334155; }
    .mono { font-family: "Consolas", "Courier New", monospace; font-weight: 600; }
    .param-row { font-size: 13px; margin-bottom: 6px; color: #334155; }
    .def-item { margin-bottom: 12px; }
    .def-item:last-child { margin-bottom: 0; }
    .def-item h4 { margin: 0 0 4px; font-size: 14px; color: #0369a1; }
    .def-item p { margin: 0 0 6px; font-size: 13px; color: #334155; }
    code { background: #f1f5f9; padding: 1px 5px; border-radius: 4px; font-size: 12px; }
    .math-box {
      background: #f8fafc;
      border-left: 3px solid #0284c7;
      padding: 8px 12px;
      font-family: "Consolas", "Courier New", monospace;
      font-size: 13px;
      font-weight: 600;
      margin: 6px 0;
      color: #0f172a;
    }
    .step-card {
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 14px 16px;
      margin-bottom: 14px;
      background: #ffffff;
      break-inside: avoid;
    }
    .step-header { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 8px; }
    .step-num {
      width: 26px;
      height: 26px;
      border-radius: 999px;
      background: #e0f2fe;
      color: #0369a1;
      font-weight: 700;
      font-size: 13px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .step-head-text h3 { margin: 0 0 4px; font-size: 14px; color: #0f172a; }
    .concept-pill {
      display: inline-block;
      background: #f1f5f9;
      color: #475569;
      font-size: 11px;
      padding: 2px 8px;
      border-radius: 999px;
      font-weight: 600;
    }
    .step-desc { margin: 4px 0 8px; font-size: 13px; color: #334155; }
    .step-exp { margin: 6px 0 0; font-size: 12px; color: #475569; }
    .formula-block {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 10px 12px;
      font-family: "Consolas", "Courier New", monospace;
      font-size: 11.5px;
      line-height: 1.5;
      white-space: pre-wrap;
      word-break: break-word;
      margin: 6px 0;
      color: #0f172a;
    }
    .step-visual {
      margin-top: 10px;
      padding: 10px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
    }
    .img-grid { display: grid; gap: 10px; }
    .img-grid.single { grid-template-columns: 1fr; max-width: 420px; }
    .img-grid.multi { grid-template-columns: repeat(2, 1fr); }
    .img-card { border: 1px solid #cbd5e1; border-radius: 6px; overflow: hidden; background: #fff; }
    .img-wrap { position: relative; background: #f1f5f9; display: flex; align-items: center; justify-content: center; }
    .img-wrap img { width: 100%; max-height: 220px; object-fit: contain; display: block; }
    .overlay-svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
    .img-badge {
      position: absolute;
      bottom: 6px;
      right: 6px;
      background: rgba(15, 23, 42, 0.88);
      color: #fff;
      font-size: 11px;
      font-weight: 600;
      padding: 3px 8px;
      border-radius: 4px;
    }
    .img-label {
      padding: 5px 8px;
      font-size: 11px;
      font-weight: 600;
      color: #334155;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
    }
    .visual-caption { margin-top: 6px; font-size: 11.5px; color: #475569; font-weight: 500; }
    .notes { margin: 8px 0 0; padding-left: 18px; font-size: 12px; color: #475569; }
    .footer { text-align: center; font-size: 11px; color: #64748b; margin-top: 20px; }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="print-btn" onclick="window.print()">Save / Download as PDF</button>
  </div>

  <div class="hero">
    <div>
      <h1>${escapeHtml(title)}</h1>
      <div class="hero-meta">Method: ${escapeHtml(methodLabel)} &bull; Generated: ${escapeHtml(generatedAt)} &bull; Confidence: ${result.confidence ?? 90}%</div>
    </div>
    <div class="hero-result">
      <div class="label">Primary Result</div>
      <div class="value">${primaryValue.toLocaleString(undefined, { maximumFractionDigits: 4 })} ${escapeHtml(primaryUnit)}</div>
    </div>
  </div>

  <div class="section">
    <h2 class="section-title">Unit Conversions</h2>
    <table>
      <thead>
        <tr><th>Unit</th><th>Value</th><th>Symbol</th></tr>
      </thead>
      <tbody>${unitRowsHtml}</tbody>
    </table>
  </div>

  <div class="section">
    <h2 class="section-title">Calibration &amp; Parameters</h2>
    <div class="param-row"><strong>Project Type:</strong> ${type === 'area' ? '2D Area Estimation' : '3D Volume Estimation'}</div>
    <div class="param-row"><strong>Method:</strong> ${escapeHtml(methodLabel)}</div>
    <div class="param-row"><strong>Scale Reference:</strong> ${scaleHtml}</div>
    ${volumeExtraHtml}
  </div>

  <div class="section">
    <h2 class="section-title">Mathematical Definitions &amp; Theorems</h2>
    ${definitionsHtml}
  </div>

  <div class="section">
    <h2 class="section-title">Complete Step-by-Step Calculation (${steps.length} Steps)</h2>
    ${stepsHtml || '<p>No steps recorded.</p>'}
  </div>

  <div class="footer">
    Area &amp; Volume Estimator &bull; AI-Powered Mathematical Analysis (SAM + Green's Theorem / Numerical Integration)
  </div>

  <script>
    window.addEventListener('load', () => {
      const imgs = Array.from(document.images);
      Promise.all(imgs.map((img) => img.complete ? Promise.resolve() : new Promise((r) => { img.onload = r; img.onerror = r; })))
        .then(() => setTimeout(() => window.print(), 250));
    });
  </script>
</body>
</html>`;

  const reportWin = window.open('', '_blank', 'width=960,height=800');
  if (!reportWin) {
    throw new Error('Popup blocked. Please allow popups for this site to download the PDF report.');
  }
  reportWin.document.open();
  reportWin.document.write(html);
  reportWin.document.close();
}
