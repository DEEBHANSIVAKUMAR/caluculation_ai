import turf from 'turf';
const { area: polygonArea, centroid: polygonCentroid } = turf;
import { create, all } from 'mathjs';
import { v4 as uuidv4 } from 'uuid';

const math = create(all);

export class MathEngine {
  static calculatePolygonArea(vertices, scale = 1) {
    if (!vertices || vertices.length < 3) {
      throw new Error('At least 3 vertices required for polygon area');
    }

    const coords = vertices.map(v => [v.x * scale, v.y * scale]);
    coords.push(coords[0]);

    const geojson = {
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: [coords],
      },
    };

    const area = polygonArea(geojson);
    const centroid = polygonCentroid(geojson);

    return {
      area: Math.abs(area),
      centroid: {
        x: centroid.geometry.coordinates[0] / scale,
        y: centroid.geometry.coordinates[1] / scale,
      },
      perimeter: this.calculatePerimeter(vertices, scale),
      vertexCount: vertices.length,
    };
  }

  static calculatePerimeter(vertices, scale = 1) {
    let perimeter = 0;
    for (let i = 0; i < vertices.length; i++) {
      const j = (i + 1) % vertices.length;
      const dx = (vertices[j].x - vertices[i].x) * scale;
      const dy = (vertices[j].y - vertices[i].y) * scale;
      perimeter += Math.sqrt(dx * dx + dy * dy);
    }
    return perimeter;
  }

  static greensTheoremArea(vertices) {
    if (!vertices || vertices.length < 3) {
      throw new Error('At least 3 vertices required for Green\'s Theorem');
    }

    let area = 0;
    const steps = [];

    for (let i = 0; i < vertices.length; i++) {
      const j = (i + 1) % vertices.length;
      const xi = vertices[i].x;
      const yi = vertices[i].y;
      const xj = vertices[j].x;
      const yj = vertices[j].y;

      const term = xi * yj - xj * yi;
      area += term;

      steps.push({
        step: i + 1,
        vertexI: { x: xi, y: yi },
        vertexJ: { x: xj, y: yj },
        term: term,
        formula: `x_i * y_j - x_j * y_i = ${xi} * ${yj} - ${xj} * ${yi} = ${term}`,
        runningSum: area,
      });
    }

    area = Math.abs(area) / 2;

    return {
      area,
      formula: 'A = 1/2 * |Σ(x_i * y_{i+1} - x_{i+1} * y_i)|',
      steps,
      description: 'Green\'s Theorem relates a line integral around a simple closed curve C to a double integral over the plane region D bounded by C. For area: ∮_C x dy = -∮_C y dx = ∬_D dA = Area(D)',
    };
  }

  static trapezoidalIntegration(xValues, yValues) {
    if (xValues.length !== yValues.length || xValues.length < 2) {
      throw new Error('Need at least 2 points with matching x and y arrays');
    }

    let integral = 0;
    const steps = [];

    for (let i = 0; i < xValues.length - 1; i++) {
      const x0 = xValues[i];
      const x1 = xValues[i + 1];
      const y0 = yValues[i];
      const y1 = yValues[i + 1];

      const h = x1 - x0;
      const area = (h * (y0 + y1)) / 2;
      integral += area;

      steps.push({
        interval: [x0, x1],
        h,
        y0,
        y1,
        area,
        formula: `∫[${x0},${x1}] f(x)dx ≈ (${h} * (${y0} + ${y1})) / 2 = ${area}`,
      });
    }

    return {
      integral,
      formula: '∫[a,b] f(x)dx ≈ Σ (x_{i+1} - x_i) * (f(x_i) + f(x_{i+1})) / 2',
      steps,
      description: 'The trapezoidal rule approximates the integral by dividing the area under the curve into trapezoids. It\'s exact for linear functions and has error O(h²).',
    };
  }

  static simpsonsRule(xValues, yValues) {
    if (xValues.length !== yValues.length || xValues.length < 3 || (xValues.length - 1) % 2 !== 0) {
      throw new Error('Simpson\'s rule requires odd number of points (even number of intervals)');
    }

    let integral = 0;
    const steps = [];
    const n = xValues.length - 1;
    const h = (xValues[n] - xValues[0]) / n;

    integral = yValues[0] + yValues[n];
    steps.push({
      type: 'endpoint',
      index: 0,
      value: yValues[0],
      coefficient: 1,
    });
    steps.push({
      type: 'endpoint',
      index: n,
      value: yValues[n],
      coefficient: 1,
    });

    for (let i = 1; i < n; i++) {
      const coeff = i % 2 === 0 ? 2 : 4;
      integral += coeff * yValues[i];
      steps.push({
        type: i % 2 === 0 ? 'even' : 'odd',
        index: i,
        value: yValues[i],
        coefficient: coeff,
        contribution: coeff * yValues[i],
      });
    }

    integral *= h / 3;

    return {
      integral,
      formula: '∫[a,b] f(x)dx ≈ (h/3) * [f(x₀) + 4Σf(x_odd) + 2Σf(x_even) + f(x_n)]',
      steps,
      h,
      description: 'Simpson\'s 1/3 rule uses quadratic polynomials to approximate the function. It\'s exact for polynomials up to degree 3 and has error O(h⁴).',
    };
  }

  static volumeByPrismoidalFormula(areas, distances) {
    if (areas.length !== distances.length + 1 || areas.length < 2) {
      throw new Error('Need n+1 areas for n distances');
    }

    let volume = 0;
    const steps = [];

    for (let i = 0; i < distances.length; i++) {
      const A1 = areas[i];
      const A2 = areas[i + 1];
      const L = distances[i];

      const V = (L / 6) * (A1 + 4 * Math.sqrt(A1 * A2) + A2);
      volume += V;

      steps.push({
        section: i + 1,
        A1,
        A2,
        L,
        V,
        formula: `V${i + 1} = (${L}/6) × (${A1.toFixed(4)} + 4√(${A1.toFixed(4)} × ${A2.toFixed(4)}) + ${A2.toFixed(4)}) = ${V.toFixed(4)} m³`,
      });
    }

    return {
      volume,
      formula: 'V = Σ (L/6) * (A₁ + 4√(A₁A₂) + A₂) (Prismoidal Formula)',
      steps,
      description: 'The prismoidal formula gives exact volume for prismoids (solids with parallel ends and linear interpolation of area). Used in earthwork calculations.',
    };
  }

  static volumeByTrapezoidalRule(areas, distances) {
    if (areas.length !== distances.length + 1 || areas.length < 2) {
      throw new Error('Need n+1 areas for n distances');
    }

    let volume = 0;
    const steps = [];

    for (let i = 0; i < distances.length; i++) {
      const A1 = areas[i];
      const A2 = areas[i + 1];
      const L = distances[i];

      const V = (L * (A1 + A2)) / 2;
      volume += V;

      steps.push({
        section: i + 1,
        A1,
        A2,
        L,
        V,
        formula: `V${i + 1} = ${L} × (${A1.toFixed(4)} + ${A2.toFixed(4)}) / 2 = ${V.toFixed(4)} m³`,
      });
    }

    return {
      volume,
      formula: 'V = Σ L * (A₁ + A₂) / 2 (Trapezoidal Rule for Volume)',
      steps,
      description: 'The trapezoidal rule for volume approximates each section as a prism with linearly varying cross-section. Less accurate than prismoidal but simpler.',
    };
  }

  static calculateScaleFactor(knownLength, knownLengthUnit, pixelLength) {
    const unitToMeters = {
      mm: 0.001,
      cm: 0.01,
      m: 1,
      km: 1000,
      in: 0.0254,
      ft: 0.3048,
      yd: 0.9144,
    };

    const meters = knownLength * unitToMeters[knownLengthUnit];
    const pixelsPerMeter = pixelLength / meters;

    return {
      pixelsPerMeter,
      metersPerPixel: 1 / pixelsPerMeter,
      scaleFactor: meters / pixelLength,
    };
  }

  static convertArea(areaSqMeters) {
    return {
      squareMeters: areaSqMeters,
      squareFeet: areaSqMeters * 10.7639,
      acres: areaSqMeters / 4046.86,
      hectares: areaSqMeters / 10000,
      squareYards: areaSqMeters * 1.19599,
      squareKilometers: areaSqMeters / 1000000,
    };
  }

  static convertVolume(volumeCuMeters) {
    return {
      cubicMeters: volumeCuMeters,
      cubicFeet: volumeCuMeters * 35.3147,
      cubicYards: volumeCuMeters * 1.30795,
      liters: volumeCuMeters * 1000,
      gallonsUS: volumeCuMeters * 264.172,
    };
  }

  static generateCalculationSteps(type, method, inputData, result) {
    const steps = [];
    let stepNumber = 1;
    const scale = inputData.scale || {};
    const pixelsPerMeter = inputData.pixelsPerMeter || 100;
    const metersPerPixel = 1 / pixelsPerMeter;
    const areaScaleFactor = metersPerPixel ** 2;

    if (type === 'area') {
      const vertices = inputData.vertices || [];
      const imageUrl = inputData.imageUrl || null;
      const pixelArea = result.pixelArea ?? (result.area / areaScaleFactor);
      const converted = this.convertArea(result.area);
      const edgeSteps = Array.isArray(result.steps) ? result.steps : [];
      const rawSignedSum = edgeSteps.length > 0
        ? edgeSteps[edgeSteps.length - 1].runningSum
        : pixelArea * 2;

      steps.push({
        stepNumber: stepNumber++,
        title: 'Step 1: Scale Calibration (Pixels → Meters)',
        description: `Convert your calibration reference (${scale.knownLength || 1} ${scale.knownLengthUnit || 'm'} = ${scale.pixelLength || 100} px) into a per-pixel scale factor.`,
        mathematicalConcept: 'Scale Calibration',
        formula: [
          `Pixels per meter = ${pixelsPerMeter.toFixed(4)} px/m`,
          `Meters per pixel = 1 / ${pixelsPerMeter.toFixed(4)} = ${metersPerPixel.toFixed(6)} m/px`,
          `Area per pixel²  = (${metersPerPixel.toFixed(6)})² = ${areaScaleFactor.toExponential(4)} m²/px²`,
        ].join('\n'),
        inputData: { scale },
        outputData: { pixelsPerMeter, metersPerPixel, areaScaleFactor },
        visualData: imageUrl ? {
          mode: 'scale',
          caption: `Reference scale applied to image: ${scale.knownLength || 1} ${scale.knownLengthUnit || 'm'} = ${scale.pixelLength || 100} px`,
          images: [{ url: imageUrl, label: 'Calibrated Input Image' }],
        } : null,
        explanation: 'Because the photo is measured in pixels, we first find how many real-world meters each pixel represents.',
      });

      steps.push({
        stepNumber: stepNumber++,
        title: `Step 2: Boundary Vertices Extraction (${vertices.length} Points)`,
        description: `Extracted ${vertices.length} ordered corner coordinates (xᵢ, yᵢ) around the boundary of the region.`,
        mathematicalConcept: 'Polygon Boundary Coordinates',
        formula: vertices
          .map((v, i) => `P${i + 1} = (${Math.round(v.x)}, ${Math.round(v.y)})`)
          .join('\n'),
        inputData: { vertexCount: vertices.length },
        outputData: { vertexCount: vertices.length },
        visualData: imageUrl ? {
          mode: 'boundary',
          caption: `Marked/detected polygon with ${vertices.length} boundary points`,
          images: [{
            url: imageUrl,
            boundary: vertices,
            showVertices: true,
            strokeColor: '#0ea5e9',
            fillColor: 'rgba(14, 165, 233, 0.12)',
            label: `${vertices.length} Boundary Corners`,
          }],
        } : null,
        explanation: 'Each vertex Pᵢ(xᵢ, yᵢ) marks a corner of the polygon in pixel coordinates.',
      });

      const sectorOrigin = vertices.reduce(
        (acc, v) => ({ x: acc.x + v.x / vertices.length, y: acc.y + v.y / vertices.length }),
        { x: 0, y: 0 }
      );

      const edgeLines = edgeSteps.map((s) => {
        return `Edge ${s.step} [P${s.step}→P${(s.step % vertices.length) + 1}]: (${Math.round(s.vertexI.x)}×${Math.round(s.vertexJ.y)}) − (${Math.round(s.vertexJ.x)}×${Math.round(s.vertexI.y)}) = ${Math.round(s.term)}   (Running Sum = ${Math.round(s.runningSum)})`;
      });

      const greensDerivationHeader = [
        'Green\'s Theorem Derivation:',
        '  ∬_D 1 dA = ½ ∮_C (x dy − y dx) ≈ ½ | Σᵢ₌₁ⁿ (xᵢ yᵢ₊₁ − xᵢ₊₁ yᵢ) |',
        '  Each term (xᵢyᵢ₊₁ − xᵢ₊₁yᵢ) = 2 × Signed Area of Triangle Sector (O → Pᵢ → Pᵢ₊₁)',
        '----------------------------------------------------------------------',
      ];

      steps.push({
        stepNumber: stepNumber++,
        title: 'Step 3: Green\'s Theorem — Line Integral & Triangular Sectors',
        description: `Apply Green's Theorem ∬_D 1 dA = ½ ∮_C (x dy − y dx) in discrete form across all ${vertices.length} boundary edges (equivalent to summing signed triangular sectors O→Pᵢ→Pᵢ₊₁).`,
        mathematicalConcept: 'Green\'s Theorem (Line Integral → Shoelace)',
        formula: [...greensDerivationHeader, ...(edgeLines.length ? edgeLines : [`Σ (xᵢyᵢ₊₁ − xᵢ₊₁yᵢ) = ${Math.round(rawSignedSum)}`])].join('\n'),
        inputData: { edgeCount: vertices.length },
        outputData: { signedSum: rawSignedSum },
        visualData: imageUrl ? {
          mode: 'boundary',
          caption: `Green's Theorem boundary loop & triangular sectors from internal origin O across ${vertices.length} vertices`,
          images: [{
            url: imageUrl,
            boundary: vertices,
            showVertices: true,
            showSectors: true,
            sectorOrigin,
            strokeColor: '#0284c7',
            fillColor: 'rgba(14, 165, 233, 0.20)',
            label: 'Green\'s Theorem Boundary & Sectors',
          }],
        } : null,
        explanation: 'Green\'s Theorem converts the 2D region integral ∬_D dA into a closed boundary line integral ½ ∮_C (x dy − y dx), which equals the sum of signed triangular sectors from origin O.',
      });

      steps.push({
        stepNumber: stepNumber++,
        title: 'Step 4: Total Enclosed Pixel Area (A_px = ½ |Sum|)',
        description: 'Take the absolute value of the Green\'s Theorem edge sum and divide by 2 to get the exact enclosed area in square pixels.',
        mathematicalConcept: 'Green\'s Theorem Area Formula',
        formula: [
          `∬_D 1 dA   = ½ ∮_C (x dy − y dx) = ½ | Σ (xᵢyᵢ₊₁ − xᵢ₊₁yᵢ) |`,
          `Signed Sum = ${Math.round(rawSignedSum)}`,
          `|Sum|      = ${Math.round(Math.abs(rawSignedSum))}`,
          `A_px       = ½ × ${Math.round(Math.abs(rawSignedSum))} = ${pixelArea.toFixed(2)} px²`,
        ].join('\n'),
        inputData: { signedSum: rawSignedSum },
        outputData: { pixelArea },
        visualData: imageUrl ? {
          mode: 'fill',
          caption: `Shaded region inside the boundary = ${pixelArea.toFixed(0)} px²`,
          images: [{
            url: imageUrl,
            boundary: vertices,
            showVertices: false,
            strokeColor: '#0284c7',
            fillColor: 'rgba(14, 165, 233, 0.34)',
            badge: `${pixelArea.toFixed(0)} px²`,
            label: 'Enclosed Pixel Area',
          }],
        } : null,
        explanation: 'Dividing |Sum| by 2 gives the exact pixel area inside your polygon.',
      });

      steps.push({
        stepNumber: stepNumber++,
        title: 'Step 5: Convert Pixel Area to Real-World Square Meters (m²)',
        description: 'Multiply the pixel area by (meters per pixel)² to convert from px² to m².',
        mathematicalConcept: 'Dimensional Scaling',
        formula: [
          `Area (m²) = A_px × (meters / pixel)²`,
          `Area (m²) = ${pixelArea.toFixed(2)} × (${metersPerPixel.toFixed(6)})²`,
          `Area (m²) = ${pixelArea.toFixed(2)} × ${areaScaleFactor.toExponential(4)} = ${converted.squareMeters.toFixed(4)} m²`,
        ].join('\n'),
        inputData: { pixelArea, metersPerPixel },
        outputData: { squareMeters: converted.squareMeters },
        visualData: imageUrl ? {
          mode: 'result',
          caption: `Final calculated region: ${converted.squareMeters.toFixed(4)} m²`,
          images: [{
            url: imageUrl,
            boundary: vertices,
            showVertices: false,
            strokeColor: '#16a34a',
            fillColor: 'rgba(34, 197, 94, 0.30)',
            badge: `${converted.squareMeters.toFixed(2)} m²`,
            label: 'Real-World Area (m²)',
          }],
        } : null,
        explanation: 'Now the pixel area is converted into real square meters using your scale.',
      });

      steps.push({
        stepNumber: stepNumber++,
        title: 'Step 6: Unit Conversions (ft², acres, hectares, yd², km²)',
        description: 'Convert square meters into all standard land measurement units.',
        mathematicalConcept: 'Unit Conversion',
        formula: [
          `Square Meters     = ${converted.squareMeters.toFixed(4)} m²`,
          `Square Feet       = ${converted.squareMeters.toFixed(4)} × 10.7639 = ${converted.squareFeet.toFixed(4)} ft²`,
          `Acres             = ${converted.squareMeters.toFixed(4)} ÷ 4046.86 = ${converted.acres.toFixed(4)} ac`,
          `Hectares          = ${converted.squareMeters.toFixed(4)} ÷ 10000   = ${converted.hectares.toFixed(4)} ha`,
          `Square Yards      = ${converted.squareMeters.toFixed(4)} × 1.19599 = ${converted.squareYards.toFixed(4)} yd²`,
          `Square Kilometers = ${converted.squareMeters.toFixed(4)} ÷ 1000000 = ${converted.squareKilometers.toFixed(6)} km²`,
        ].join('\n'),
        inputData: { squareMeters: converted.squareMeters },
        outputData: converted,
        visualData: imageUrl ? {
          mode: 'result',
          caption: `Final Result: ${converted.squareMeters.toFixed(2)} m² (${converted.acres.toFixed(4)} acres)`,
          images: [{
            url: imageUrl,
            boundary: vertices,
            showVertices: false,
            strokeColor: '#16a34a',
            fillColor: 'rgba(34, 197, 94, 0.28)',
            badge: `${converted.acres.toFixed(4)} ac | ${converted.squareFeet.toFixed(1)} ft²`,
            label: 'Final Converted Result',
          }],
        } : null,
        explanation: 'Standard conversion factors give the final measurement in all units.',
      });

      return steps;
    }

    // Volume steps
    const sections = inputData.sections || [];
    const areas = inputData.areas || [];
    const distances = inputData.distances || [];
    const converted = this.convertVolume(result.volume);

    steps.push({
      stepNumber: stepNumber++,
      title: 'Step 1: Scale Calibration & Cross-Section Setup',
      description: `Calibrated ${areas.length} cross-section photos using ${scale.knownLength || 1} ${scale.knownLengthUnit || 'm'} = ${scale.pixelLength || 100} px.`,
      mathematicalConcept: 'Scale Calibration & Inputs',
      formula: [
        `Pixels per meter = ${pixelsPerMeter.toFixed(4)} px/m`,
        `Meters per pixel = ${metersPerPixel.toFixed(6)} m/px`,
        `Section distances: ${distances.map((d, i) => `L${i + 1} = ${d} m`).join(', ')}`,
      ].join('\n'),
      inputData: { sectionCount: areas.length, distances, scale },
      outputData: { pixelsPerMeter, metersPerPixel },
      visualData: sections.length > 0 ? {
        mode: 'sections',
        caption: `${sections.length} cross-section photographs in order`,
        images: sections.map((sec, idx) => ({
          url: sec.imageUrl,
          label: `Section ${idx + 1}`,
        })),
      } : null,
      explanation: 'Each photo represents a cross-sectional slice along the length of the 3D object or earthwork.',
    });

    sections.forEach((sec, idx) => {
      const pxArea = sec.area / areaScaleFactor;
      const boundary = sec.boundary || [];
      let sectorOrigin = null;
      let highlightSector = null;
      let triangulationLines = [];
      let edgeLines = [];
      let rawSignedSum = 0;

      if (boundary.length >= 3) {
        const greens = this.greensTheoremArea(boundary);
        rawSignedSum = greens.steps.reduce((acc, s) => acc + s.term, 0);
        edgeLines = greens.steps.map((s) =>
          `Edge ${s.step} [P${s.step}→P${(s.step % boundary.length) + 1}]: (${Math.round(s.vertexI.x)}×${Math.round(s.vertexJ.y)}) − (${Math.round(s.vertexJ.x)}×${Math.round(s.vertexI.y)}) = ${Math.round(s.term)}   (Running Sum = ${Math.round(s.runningSum)})`
        );

        sectorOrigin = boundary.reduce(
          (acc, v) => ({ x: acc.x + v.x / boundary.length, y: acc.y + v.y / boundary.length }),
          { x: 0, y: 0 }
        );

        // Pick a consecutive pair (P_i, P_{i+1}) in the same quadrant from O so the bounding-box subtraction is exact with 3 outer triangles T1, T2, T3
        let chosenIdx = 0;
        let bestScore = -1;
        for (let i = 0; i < boundary.length; i++) {
          const a = boundary[i];
          const b = boundary[(i + 1) % boundary.length];
          const sameQuad = (a.x - sectorOrigin.x) * (b.x - sectorOrigin.x) >= 0 && (a.y - sectorOrigin.y) * (b.y - sectorOrigin.y) >= 0;
          const triArea = 0.5 * Math.abs((a.x - sectorOrigin.x) * (b.y - sectorOrigin.y) - (b.x - sectorOrigin.x) * (a.y - sectorOrigin.y));
          const score = (sameQuad ? 1e9 : 0) + triArea;
          if (score > bestScore && triArea > 1) {
            bestScore = score;
            chosenIdx = i;
          }
        }

        const p1 = boundary[chosenIdx];
        const p2 = boundary[(chosenIdx + 1) % boundary.length];
        const nextIdx = (chosenIdx + 1) % boundary.length;
        highlightSector = { origin: sectorOrigin, p1, p2, index: chosenIdx + 1 };

        const minX = Math.min(sectorOrigin.x, p1.x, p2.x);
        const maxX = Math.max(sectorOrigin.x, p1.x, p2.x);
        const minY = Math.min(sectorOrigin.y, p1.y, p2.y);
        const maxY = Math.max(sectorOrigin.y, p1.y, p2.y);
        const boxW = (maxX - minX) * metersPerPixel;
        const boxH = (maxY - minY) * metersPerPixel;
        const boxAreaM2 = boxW * boxH;
        const t1M2 = 0.5 * Math.abs(p2.x - sectorOrigin.x) * Math.abs(p2.y - sectorOrigin.y) * areaScaleFactor;
        const t2M2 = 0.5 * Math.abs(p1.x - sectorOrigin.x) * Math.abs(p1.y - sectorOrigin.y) * areaScaleFactor;
        const t3M2 = 0.5 * Math.abs(p2.x - p1.x) * Math.abs(p2.y - p1.y) * areaScaleFactor;
        const sectorAreaM2 = 0.5 * Math.abs((p1.x - sectorOrigin.x) * (p2.y - sectorOrigin.y) - (p2.x - sectorOrigin.x) * (p1.y - sectorOrigin.y)) * areaScaleFactor;
        const unwantedM2 = Math.max(0, boxAreaM2 - sectorAreaM2);

        triangulationLines = [
          ``,
          `Triangulation & Bounding Box Subtraction (Chosen Sector O → P${chosenIdx + 1} → P${nextIdx + 1}):`,
          `  1. Divide shape from internal origin O(${Math.round(sectorOrigin.x)}, ${Math.round(sectorOrigin.y)}) into ${boundary.length} triangular sectors.`,
          `  2. Bounding Box around O·P${chosenIdx + 1}·P${nextIdx + 1}: ${boxW.toFixed(3)} m × ${boxH.toFixed(3)} m = ${boxAreaM2.toFixed(4)} m²`,
          `  3. Outer Unwanted Regions: T₁ = ${t1M2.toFixed(4)} m², T₂ = ${t2M2.toFixed(4)} m², T₃ = ${t3M2.toFixed(4)} m² (Unwanted = ${unwantedM2.toFixed(4)} m²)`,
          `  4. Chosen Sector Area = ${boxAreaM2.toFixed(4)} − ${unwantedM2.toFixed(4)} = ${sectorAreaM2.toFixed(4)} m²`,
        ];
      }

      // Detailed Sub-step A: Vertex Coordinates for Section
      const vertexLines = boundary.map((v, vIdx) => `P${vIdx + 1} = (${Math.round(v.x)}, ${Math.round(v.y)})`);
      steps.push({
        stepNumber: stepNumber++,
        title: `Step ${stepNumber - 1}: Section ${idx + 1} Boundary Vertices (${boundary.length} Points)`,
        description: `Extracted all ${boundary.length} ordered corner coordinates (xᵢ, yᵢ) around Section ${idx + 1}.`,
        mathematicalConcept: 'Polygon Boundary Coordinates',
        formula: vertexLines.join('\n') || `${boundary.length} boundary points extracted`,
        inputData: { section: idx + 1, vertexCount: boundary.length },
        outputData: { verticesSample: boundary.slice(0, 6) },
        visualData: {
          mode: 'vertices',
          caption: `${boundary.length} boundary vertices marked around Section ${idx + 1}`,
          images: [{
            url: sec.imageUrl,
            boundary,
            showVertices: true,
            strokeColor: '#0284c7',
            fillColor: 'rgba(14, 165, 233, 0.14)',
            badge: `${boundary.length} vertices`,
            label: `Section ${idx + 1} Boundary Vertices`,
          }],
        },
        explanation: `Each vertex Pᵢ(xᵢ, yᵢ) defines a corner of Section ${idx + 1} in pixel coordinates.`,
      });

      // Detailed Sub-step B: Green's Theorem Edge-by-Edge + Triangulation Visual
      steps.push({
        stepNumber: stepNumber++,
        title: `Step ${stepNumber - 1}: Section ${idx + 1} Green's Theorem & Triangulation`,
        description: `Applied Green's Theorem ∬_D 1 dA = ½ ∮_C (x dy − y dx) across all ${boundary.length} edges and illustrated Bounding Box sector subtraction.`,
        mathematicalConcept: 'Green\'s Theorem & Triangulation',
        formula: [
          `Green's Theorem Derivation:`,
          `  ∬_D 1 dA = ½ ∮_C (x dy − y dx) ≈ ½ | Σᵢ₌₁ⁿ (xᵢ yᵢ₊₁ − xᵢ₊₁ yᵢ) |`,
          `  Each term (xᵢyᵢ₊₁ − xᵢ₊₁yᵢ) = 2 × Signed Area of Triangle Sector (O → Pᵢ → Pᵢ₊₁)`,
          `----------------------------------------------------------------------`,
          ...(edgeLines.length ? edgeLines : [`Σ (xᵢyᵢ₊₁ − xᵢ₊₁yᵢ) = ${Math.round(rawSignedSum)}`]),
          ...triangulationLines,
        ].join('\n'),
        inputData: { section: idx + 1, edgeCount: boundary.length },
        outputData: { signedSum: rawSignedSum },
        visualData: {
          mode: 'section-area',
          caption: `Triangular sectors from O & Bounding Box sector O·P·P+1 on Section ${idx + 1}`,
          images: [{
            url: sec.imageUrl,
            boundary,
            showVertices: boundary.length <= 25,
            showSectors: boundary.length >= 3,
            sectorOrigin,
            highlightSector,
            strokeColor: '#0ea5e9',
            fillColor: 'rgba(14, 165, 233, 0.22)',
            badge: `Sum = ${Math.round(Math.abs(rawSignedSum))}`,
            label: `Section ${idx + 1} Triangulation & Bounding Box`,
          }],
        },
        explanation: `Green's Theorem sums every edge cross product around Section ${idx + 1}, which is equivalent to summing all triangular sectors from internal origin O.`,
      });

      // Detailed Sub-step C: Pixel Area -> Real-World Cross-Section Area
      steps.push({
        stepNumber: stepNumber++,
        title: `Step ${stepNumber - 1}: Section ${idx + 1} Cross-Section Area (A${idx + 1})`,
        description: `Convert the Green's Theorem pixel sum into pixel area (A_px = ½ |Sum|) and scale to real-world square meters.`,
        mathematicalConcept: 'Cross-Section Area Conversion',
        formula: [
          `Signed Sum      = ${Math.round(rawSignedSum)}`,
          `|Sum|           = ${Math.round(Math.abs(rawSignedSum))}`,
          `A_px            = ½ × ${Math.round(Math.abs(rawSignedSum))} = ${pxArea.toFixed(2)} px²`,
          `Scale Factor    = (${metersPerPixel.toFixed(6)} m/px)² = ${areaScaleFactor.toExponential(4)} m²/px²`,
          `Real Area (A${idx + 1}) = ${pxArea.toFixed(2)} × ${areaScaleFactor.toExponential(4)} = ${sec.area.toFixed(4)} m²`,
        ].join('\n'),
        inputData: { section: idx + 1, pixelArea: pxArea, areaScaleFactor },
        outputData: { areaSqMeters: sec.area },
        visualData: {
          mode: 'fill',
          caption: `Final cross-section area A${idx + 1} = ${sec.area.toFixed(4)} m²`,
          images: [{
            url: sec.imageUrl,
            boundary,
            showVertices: false,
            strokeColor: '#0ea5e9',
            fillColor: 'rgba(14, 165, 233, 0.34)',
            badge: `A${idx + 1} = ${sec.area.toFixed(4)} m²`,
            label: `Section ${idx + 1} Area (A${idx + 1})`,
          }],
        },
        explanation: `Section ${idx + 1} has a real-world cross-sectional area of ${sec.area.toFixed(4)} m², ready for volume integration.`,
      });
    });

    if (Array.isArray(result.steps)) {
      result.steps.forEach((s, idx) => {
        const sec1 = sections[idx];
        const sec2 = sections[idx + 1];

        if (sections.length === 1) {
          steps.push({
            stepNumber: stepNumber++,
            title: `Step ${stepNumber - 1}: Extrusion Volume (V = A1 × Depth)`,
            description: `Multiply the cross-section area A1 = ${s.A1.toFixed(4)} m² by the depth/height L = ${s.L} m.`,
            mathematicalConcept: 'Uniform Cross-Section Volume (V = A × L)',
            formula: [
              `Given: A1 = ${s.A1.toFixed(4)} m²,  Depth/Height L = ${s.L} m`,
              `V = A1 × L = ${s.A1.toFixed(4)} × ${s.L} = ${s.V.toFixed(4)} m³`,
            ].join('\n'),
            inputData: { A1: s.A1, L: s.L },
            outputData: { V: s.V },
            visualData: sec1 ? {
              mode: 'result',
              caption: `Single cross-section A1 = ${s.A1.toFixed(4)} m² extruded by ${s.L} m  →  V = ${s.V.toFixed(4)} m³`,
              images: [{
                url: sec1.imageUrl,
                boundary: sec1.boundary,
                strokeColor: '#16a34a',
                fillColor: 'rgba(34, 197, 94, 0.28)',
                badge: `V = ${s.V.toFixed(4)} m³`,
                label: `Cross-Section (Depth = ${s.L} m)`,
              }],
            } : null,
            explanation: 'For a uniform shape captured in a single cross-section image, volume equals cross-sectional area multiplied by depth/thickness.',
          });
          return;
        }

        const pairImages = [];
        if (sec1) {
          pairImages.push({
            url: sec1.imageUrl,
            boundary: sec1.boundary,
            strokeColor: '#0ea5e9',
            fillColor: 'rgba(14, 165, 233, 0.28)',
            badge: `A${s.section} = ${s.A1.toFixed(4)} m²`,
            label: `Section ${s.section}`,
          });
        }
        if (sec2) {
          pairImages.push({
            url: sec2.imageUrl,
            boundary: sec2.boundary,
            strokeColor: '#8b5cf6',
            fillColor: 'rgba(139, 92, 246, 0.28)',
            badge: `A${s.section + 1} = ${s.A2.toFixed(4)} m²`,
            label: `Section ${s.section + 1}`,
          });
        }

        const detailedFormula = method === 'prismoidal'
          ? [
              `Given: A${s.section} = ${s.A1.toFixed(4)} m²,  A${s.section + 1} = ${s.A2.toFixed(4)} m²,  Distance L = ${s.L} m`,
              `Geometric Mean Term: 4√(A${s.section}×A${s.section + 1}) = 4 × √(${(s.A1 * s.A2).toFixed(4)}) = ${(4 * Math.sqrt(s.A1 * s.A2)).toFixed(4)}`,
              `V${s.section} = (${s.L} / 6) × (${s.A1.toFixed(4)} + ${(4 * Math.sqrt(s.A1 * s.A2)).toFixed(4)} + ${s.A2.toFixed(4)}) = ${s.V.toFixed(4)} m³`,
            ].join('\n')
          : [
              `Given: A${s.section} = ${s.A1.toFixed(4)} m²,  A${s.section + 1} = ${s.A2.toFixed(4)} m²,  Distance L = ${s.L} m`,
              `Average Area = (${s.A1.toFixed(4)} + ${s.A2.toFixed(4)}) / 2 = ${((s.A1 + s.A2) / 2).toFixed(4)} m²`,
              `V${s.section} = ${s.L} × ${((s.A1 + s.A2) / 2).toFixed(4)} = ${s.V.toFixed(4)} m³`,
            ].join('\n');

        steps.push({
          stepNumber: stepNumber++,
          title: `Step ${stepNumber - 1}: Interval ${s.section} Volume (Section ${s.section} → Section ${s.section + 1})`,
          description: `Integrate between Section ${s.section} and Section ${s.section + 1} separated by L = ${s.L} m using the ${method === 'prismoidal' ? 'Prismoidal Formula' : 'Trapezoidal Rule'}.`,
          mathematicalConcept: method === 'prismoidal' ? 'Prismoidal Formula' : 'Trapezoidal Rule',
          formula: detailedFormula,
          inputData: { A1: s.A1, A2: s.A2, L: s.L },
          outputData: { V: s.V },
          visualData: pairImages.length > 0 ? {
            mode: 'pair',
            caption: `Distance L${s.section} = ${s.L} m between Section ${s.section} and ${s.section + 1}  →  Interval Volume V${s.section} = ${s.V.toFixed(4)} m³`,
            images: pairImages,
          } : null,
          explanation: method === 'prismoidal'
            ? 'The Prismoidal Formula models curved transitions between two cross-sections using 4√(A₁A₂).'
            : 'The Trapezoidal Rule averages the two end areas and multiplies by the distance L.',
        });
      });
    }

    const intervalSumExpr = Array.isArray(result.steps) && result.steps.length > 0
      ? result.steps.map((s) => `${s.V.toFixed(4)}`).join(' + ') + ` = ${converted.cubicMeters.toFixed(4)} m³`
      : `${converted.cubicMeters.toFixed(4)} m³`;

    steps.push({
      stepNumber: stepNumber++,
      title: `Step ${stepNumber - 1}: Total Volume & Unit Conversions`,
      description: 'Sum all interval volumes and convert cubic meters into ft³, yd³, liters, and gallons.',
      mathematicalConcept: 'Summation & Unit Conversion',
      formula: [
        `Total Volume = ${intervalSumExpr}`,
        `Cubic Feet   = ${converted.cubicMeters.toFixed(4)} × 35.3147 = ${converted.cubicFeet.toFixed(4)} ft³`,
        `Cubic Yards  = ${converted.cubicMeters.toFixed(4)} × 1.30795 = ${converted.cubicYards.toFixed(4)} yd³`,
        `Liters       = ${converted.cubicMeters.toFixed(4)} × 1000    = ${converted.liters.toFixed(2)} L`,
        `US Gallons   = ${converted.cubicMeters.toFixed(4)} × 264.172 = ${converted.gallonsUS.toFixed(2)} gal`,
      ].join('\n'),
      inputData: { rawValue: result.volume },
      outputData: converted,
      visualData: sections.length > 0 ? {
        mode: 'result',
        caption: `Total integrated volume across ${sections.length} sections = ${converted.cubicMeters.toFixed(4)} m³`,
        images: sections.map((sec, idx) => ({
          url: sec.imageUrl,
          boundary: sec.boundary,
          strokeColor: '#16a34a',
          fillColor: 'rgba(34, 197, 94, 0.25)',
          badge: `A${idx + 1} = ${sec.area.toFixed(4)} m²`,
          label: `Section ${idx + 1}`,
        })),
      } : null,
      explanation: 'All section interval volumes are added together and converted to standard volume units.',
    });

    return steps;
  }
}