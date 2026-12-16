import { useState } from 'react';
import { ChevronDown, ChevronUp, Download, Copy, Check, ExternalLink, Calculator, Box as Cube } from 'lucide-react';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import { getImageUrl } from '../../services/api';
import { downloadPdfReport } from '../../utils/pdfReport';

function StepImageCard({ item }) {
  const [dims, setDims] = useState(null);
  const boundary = item.boundary || [];

  return (
    <div className="rounded-lg border border-secondary-200 bg-white overflow-hidden">
      <div className="relative bg-secondary-100 flex items-center justify-center">
        <img
          src={getImageUrl(item.url)}
          alt={item.label || 'Calculation step visual'}
          className="w-full max-h-56 object-contain block"
          onLoad={(e) => {
            setDims({ w: e.target.naturalWidth, h: e.target.naturalHeight });
          }}
        />
        {dims && boundary.length >= 3 && (
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none"
            viewBox={`0 0 ${dims.w} ${dims.h}`}
            preserveAspectRatio="xMidYMid meet"
          >
            <polygon
              points={boundary.map((v) => `${v.x},${v.y}`).join(' ')}
              fill={item.fillColor || 'rgba(14, 165, 233, 0.25)'}
              stroke={item.strokeColor || '#0ea5e9'}
              strokeWidth={Math.max(dims.w, dims.h) * 0.004}
            />
            {item.showSectors && boundary.length >= 3 && (() => {
              const origin = item.sectorOrigin || boundary.reduce(
                (acc, v) => ({ x: acc.x + v.x / boundary.length, y: acc.y + v.y / boundary.length }),
                { x: 0, y: 0 }
              );
              const maxDim = Math.max(dims.w, dims.h);
              return (
                <g>
                  {boundary.map((v, idx) => (
                    <line
                      key={`sec-${idx}`}
                      x1={origin.x}
                      y1={origin.y}
                      x2={v.x}
                      y2={v.y}
                      stroke="#f59e0b"
                      strokeWidth={maxDim * 0.0025}
                      strokeDasharray={`${maxDim * 0.01},${maxDim * 0.007}`}
                      opacity={0.9}
                    />
                  ))}
                  <circle
                    cx={origin.x}
                    cy={origin.y}
                    r={maxDim * 0.009}
                    fill="#f59e0b"
                    stroke="#ffffff"
                    strokeWidth={maxDim * 0.0025}
                  />
                  <text
                    x={origin.x}
                    y={origin.y - maxDim * 0.015}
                    textAnchor="middle"
                    fill="#ffffff"
                    stroke="#92400e"
                    strokeWidth={maxDim * 0.003}
                    paintOrder="stroke"
                    fontSize={maxDim * 0.024}
                    fontWeight="bold"
                  >
                    O
                  </text>
                  {item.highlightSector && (() => {
                    const { origin: o, p1, p2 } = item.highlightSector;
                    const minX = Math.min(o.x, p1.x, p2.x);
                    const maxX = Math.max(o.x, p1.x, p2.x);
                    const minY = Math.min(o.y, p1.y, p2.y);
                    const maxY = Math.max(o.y, p1.y, p2.y);
                    return (
                      <g>
                        <rect
                          x={minX}
                          y={minY}
                          width={maxX - minX}
                          height={maxY - minY}
                          fill="rgba(249, 115, 22, 0.22)"
                          stroke="#1e3a8a"
                          strokeWidth={maxDim * 0.0035}
                        />
                        <polygon
                          points={`${o.x},${o.y} ${p1.x},${p1.y} ${p2.x},${p2.y}`}
                          fill="rgba(20, 184, 166, 0.60)"
                          stroke="#0f766e"
                          strokeWidth={maxDim * 0.004}
                        />
                      </g>
                    );
                  })()}
                </g>
              );
            })()}
            {item.showVertices && boundary.map((v, idx) => (
              <g key={idx}>
                <circle
                  cx={v.x}
                  cy={v.y}
                  r={Math.max(dims.w, dims.h) * 0.007}
                  fill={item.strokeColor || '#0ea5e9'}
                  stroke="#ffffff"
                  strokeWidth={Math.max(dims.w, dims.h) * 0.002}
                />
                {boundary.length <= 25 && (
                  <text
                    x={v.x}
                    y={v.y - Math.max(dims.w, dims.h) * 0.012}
                    textAnchor="middle"
                    fill="#ffffff"
                    stroke="#0f172a"
                    strokeWidth={Math.max(dims.w, dims.h) * 0.003}
                    paintOrder="stroke"
                    fontSize={Math.max(dims.w, dims.h) * 0.022}
                    fontWeight="bold"
                  >
                    {idx + 1}
                  </text>
                )}
              </g>
            ))}
          </svg>
        )}
        {item.badge && (
          <span className="absolute bottom-2 right-2 bg-secondary-900/85 text-white text-xs font-medium px-2.5 py-1 rounded-md shadow">
            {item.badge}
          </span>
        )}
      </div>
      {item.label && (
        <div className="px-3 py-1.5 text-xs font-medium text-secondary-700 bg-secondary-50 border-t border-secondary-200">
          {item.label}
        </div>
      )}
    </div>
  );
}

function StepVisual({ visualData }) {
  if (!visualData?.images?.length) return null;

  return (
    <div className="mt-3 p-3 bg-secondary-50 rounded-lg border border-secondary-200">
      <div className={clsx('grid gap-3', visualData.images.length === 1 ? 'grid-cols-1 max-w-md' : 'grid-cols-1 sm:grid-cols-2')}>
        {visualData.images.map((item, idx) => (
          <StepImageCard key={idx} item={item} />
        ))}
      </div>
      {visualData.caption && (
        <p className="mt-2 text-xs text-secondary-600 font-medium">{visualData.caption}</p>
      )}
    </div>
  );
}

export default function ResultDisplay({ result, type, steps, showSteps, onToggleSteps }) {
  const [copiedUnit, setCopiedUnit] = useState(null);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const displaySteps = steps?.length ? steps : (result?.steps || []);

  const units = type === 'area'
    ? [
        { key: 'squareMeters', label: 'Square Meters', symbol: 'm²' },
        { key: 'squareFeet', label: 'Square Feet', symbol: 'ft²' },
        { key: 'acres', label: 'Acres', symbol: 'ac' },
        { key: 'hectares', label: 'Hectares', symbol: 'ha' },
        { key: 'squareYards', label: 'Square Yards', symbol: 'yd²' },
        { key: 'squareKilometers', label: 'Square Kilometers', symbol: 'km²' },
      ]
    : [
        { key: 'cubicMeters', label: 'Cubic Meters', symbol: 'm³' },
        { key: 'cubicFeet', label: 'Cubic Feet', symbol: 'ft³' },
        { key: 'cubicYards', label: 'Cubic Yards', symbol: 'yd³' },
        { key: 'liters', label: 'Liters', symbol: 'L' },
        { key: 'gallonsUS', label: 'US Gallons', symbol: 'gal' },
      ];

  const primaryValue = result.convertedValues?.[units[0].key] ?? result.value ?? 0;
  const primaryUnit = units[0].symbol;
  const convertedValues = type === 'area'
    ? {
        squareMeters: primaryValue,
        squareFeet: result.convertedValues?.squareFeet ?? primaryValue * 10.7639,
        acres: result.convertedValues?.acres ?? primaryValue / 4046.86,
        hectares: result.convertedValues?.hectares ?? primaryValue / 10000,
        squareYards: result.convertedValues?.squareYards ?? primaryValue * 1.19599,
        squareKilometers: result.convertedValues?.squareKilometers ?? primaryValue / 1000000,
      }
    : {
        cubicMeters: primaryValue,
        cubicFeet: result.convertedValues?.cubicFeet ?? primaryValue * 35.3147,
        cubicYards: result.convertedValues?.cubicYards ?? primaryValue * 1.30795,
        liters: result.convertedValues?.liters ?? primaryValue * 1000,
        gallonsUS: result.convertedValues?.gallonsUS ?? primaryValue * 264.172,
      };

  const copyToClipboard = (value, unit) => {
    navigator.clipboard.writeText(`${value.toFixed(4)} ${unit}`);
    setCopiedUnit(unit);
    setTimeout(() => setCopiedUnit(null), 2000);
  };

  const downloadReport = async () => {
    setGeneratingPdf(true);
    try {
      await downloadPdfReport({
        type,
        result,
        units,
        convertedValues,
        primaryValue,
        primaryUnit,
        steps: displaySteps,
      });
    } catch (error) {
      toast.error(error.message || 'Failed to generate PDF report');
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-primary-600 to-primary-700 rounded-xl p-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-primary-100 text-sm font-medium">Estimated {type === 'area' ? 'Area' : 'Volume'}</p>
            <div className="flex items-baseline gap-3 mt-1">
              <span className="text-4xl font-bold">{primaryValue.toLocaleString(undefined, { maximumFractionDigits: 4 })}</span>
              <span className="text-xl font-medium opacity-90">{primaryUnit}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 bg-white/20 px-3 py-1.5 rounded-full">
              <span className="text-xs font-medium">Confidence</span>
              <span className="text-sm font-bold">{result.confidence}%</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {units.slice(1).map((unit) => (
          <div
            key={unit.key}
            className="bg-white border border-secondary-200 rounded-lg p-4 hover:border-primary-300 hover:shadow-sm transition-all"
          >
            <p className="text-sm text-secondary-500">{unit.label}</p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold text-secondary-900">
                {(convertedValues[unit.key] ?? 0).toLocaleString(undefined, { maximumFractionDigits: 4 })}
              </span>
              <span className="text-lg text-secondary-500">{unit.symbol}</span>
            </div>
            <button
              onClick={() => copyToClipboard(convertedValues[unit.key] ?? 0, unit.symbol)}
              className="mt-2 w-full text-xs text-primary-600 hover:text-primary-700 flex items-center justify-center gap-1"
            >
              {copiedUnit === unit.symbol ? (
                <>
                  <Check className="w-3 h-3" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  Copy
                </>
              )}
            </button>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <button onClick={downloadReport} disabled={generatingPdf} className="btn-outline flex items-center gap-2">
          <Download className="w-4 h-4" />
          {generatingPdf ? 'Preparing PDF...' : 'Download PDF Report'}
        </button>
        <button onClick={() => copyToClipboard(primaryValue, primaryUnit)} className="btn-ghost flex items-center gap-2">
          <Copy className="w-4 h-4" />
          Copy Primary Value
        </button>
        <button onClick={onToggleSteps} className="btn-secondary flex items-center gap-2">
          {showSteps ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          {showSteps ? 'Hide Steps' : 'Show Mathematical Steps'}
        </button>
      </div>

      {showSteps && displaySteps.length > 0 && (
        <div className="border-t border-secondary-200 pt-6 animate-in">
          <div className="flex items-center gap-2 mb-4">
            <Calculator className="w-5 h-5 text-primary-600" />
            <h3 className="font-semibold text-secondary-900">Step-by-Step Mathematical Explanation</h3>
          </div>
          <div className="space-y-4">
            {displaySteps.map((step, index) => (
              <div key={step.stepNumber || index} className="math-step p-4">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-medium text-sm">
                    {step.stepNumber || index + 1}
                  </div>
                  <div className="flex-1">
                    <h4 className="font-medium text-secondary-900">{step.title}</h4>
                    <p className="text-sm text-secondary-600 mt-1">{step.description}</p>
                    {step.mathematicalConcept && (
                      <span className="inline-block mt-2 text-xs px-2 py-0.5 bg-secondary-100 text-secondary-600 rounded">
                        {step.mathematicalConcept}
                      </span>
                    )}
                    {step.formula && (
                      <div className="mt-2 math-formula whitespace-pre-line overflow-x-auto text-xs sm:text-sm leading-relaxed">{step.formula}</div>
                    )}
                    {step.explanation && (
                      <p className="mt-2 text-sm text-secondary-600">{step.explanation}</p>
                    )}
                    <StepVisual visualData={step.visualData} />
                    {step.learningNotes && step.learningNotes.length > 0 && (
                      <ul className="mt-2 list-disc list-inside space-y-1 text-sm text-secondary-600">
                        {step.learningNotes.map((note, i) => (
                          <li key={i}>{note}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {result.parameters && (
        <details className="group">
          <summary className="flex items-center gap-2 cursor-pointer text-sm text-secondary-600 hover:text-secondary-900">
            <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" />
            Show Parameters
          </summary>
          <pre className="mt-3 p-3 bg-secondary-50 rounded-lg text-xs text-secondary-700 overflow-x-auto max-h-60">
            {JSON.stringify(result.parameters, null, 2)}
          </pre>
        </details>
      )}
    </div>
  );
}