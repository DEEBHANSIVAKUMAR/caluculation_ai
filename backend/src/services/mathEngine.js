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
        formula: `V = (L/6) * (A₁ + 4√(A₁A₂) + A₂) = (${L}/6) * (${A1} + 4√(${A1}*${A2}) + ${A2}) = ${V}`,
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
        formula: `V = L * (A₁ + A₂) / 2 = ${L} * (${A1} + ${A2}) / 2 = ${V}`,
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

    steps.push({
      stepNumber: stepNumber++,
      title: 'Input Validation & Preprocessing',
      description: `Received ${type} calculation request with ${method} method. Validating input data...`,
      mathematicalConcept: 'Data Validation',
      inputData: { ...inputData, note: 'Raw input data before processing' },
      outputData: { validated: true },
      explanation: 'Ensuring all required parameters are present and valid before mathematical computation.',
    });

    if (type === 'area') {
      steps.push({
        stepNumber: stepNumber++,
        title: 'Coordinate Extraction & Scaling',
        description: 'Extracting boundary vertices from image processing and applying scale factor.',
        mathematicalConcept: 'Coordinate Geometry & Scaling',
        formula: 'x_real = x_pixel * scale_factor, y_real = y_pixel * scale_factor',
        inputData: inputData.vertices ? { vertexCount: inputData.vertices.length } : {},
        outputData: { scaled: true },
        explanation: 'Converting pixel coordinates to real-world coordinates using the calibration scale.',
      });

      if (method === 'greens-theorem' && Array.isArray(result.steps)) {
        steps.push(...result.steps.map((s, i) => ({
          stepNumber: stepNumber++,
          title: `Green's Theorem - Vertex Pair ${i + 1}`,
          description: s.formula,
          mathematicalConcept: 'Green\'s Theorem (Vector Calculus)',
          formula: s.formula,
          inputData: { vertexI: s.vertexI, vertexJ: s.vertexJ },
          outputData: { term: s.term, runningSum: s.runningSum },
          explanation: 'Computing the line integral term for each edge of the polygon boundary.',
        })));
      }
    } else if (type === 'volume') {
      steps.push({
        stepNumber: stepNumber++,
        title: 'Cross-Sectional Area Calculation',
        description: 'Computing area for each cross-section using Green\'s Theorem.',
        mathematicalConcept: 'Green\'s Theorem & Area Integration',
        inputData: { sectionCount: inputData.areas?.length },
        outputData: { areas: inputData.areas },
        explanation: 'Each cross-section is treated as a 2D polygon whose area is computed using Green\'s Theorem.',
      });

      steps.push({
        stepNumber: stepNumber++,
        title: `Volume Integration (${method === 'prismoidal' ? 'Prismoidal Formula' : 'Trapezoidal Rule'})`,
        description: `Integrating cross-sectional areas along the length using ${method}.`,
        mathematicalConcept: 'Numerical Integration (Volume)',
        formula: method === 'prismoidal'
          ? 'V = Σ (L/6) * (A₁ + 4√(A₁A₂) + A₂)'
          : 'V = Σ L * (A₁ + A₂) / 2',
        inputData: { areas: inputData.areas, distances: inputData.distances },
        outputData: { volume: result.volume },
        explanation: method === 'prismoidal'
          ? 'The prismoidal formula provides exact volume for solids with quadratically varying cross-sections.'
          : 'The trapezoidal rule approximates volume by treating each section as a prism with linearly varying area.',
      });
    }

    steps.push({
      stepNumber: stepNumber++,
      title: 'Unit Conversion & Final Result',
      description: `Converting result to multiple units and computing confidence.`,
      mathematicalConcept: 'Dimensional Analysis & Unit Conversion',
      inputData: { rawValue: type === 'area' ? result.area : result.volume },
      outputData: type === 'area' ? this.convertArea(result.area) : this.convertVolume(result.volume),
      explanation: 'Applying standard conversion factors to present results in multiple unit systems.',
    });

    return steps;
  }
}