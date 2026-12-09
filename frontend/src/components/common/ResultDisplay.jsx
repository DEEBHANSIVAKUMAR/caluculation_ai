import { useState } from 'react';
import { ChevronDown, ChevronUp, Download, Copy, Check, ExternalLink, Calculator, Box as Cube } from 'lucide-react';
import clsx from 'clsx';

export default function ResultDisplay({ result, type, steps, showSteps, onToggleSteps }) {
  const [copiedUnit, setCopiedUnit] = useState(null);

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

  const downloadReport = () => {
    const report = `
Area/Volume Estimation Report
=============================
Project Type: ${type === 'area' ? 'Area' : 'Volume'}
Method: ${result.method}
Date: ${new Date().toLocaleString()}

Primary Result: ${primaryValue.toFixed(4)} ${primaryUnit}
Confidence: ${result.confidence}%

All Units:
${units.map(u => `${u.label}: ${(convertedValues[u.key] ?? 0).toFixed(4)} ${u.symbol}`).join('\n')}

Parameters:
${JSON.stringify(result.parameters, null, 2)}

Steps:
${steps?.map((s, i) => `${i + 1}. ${s.title}: ${s.description}`).join('\n') || 'N/A'}
    `.trim();

    const blob = new Blob([report], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${type}-estimation-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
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
        <button onClick={downloadReport} className="btn-outline flex items-center gap-2">
          <Download className="w-4 h-4" />
          Download Report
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

      {showSteps && steps && (
        <div className="border-t border-secondary-200 pt-6 animate-in">
          <div className="flex items-center gap-2 mb-4">
            <Calculator className="w-5 h-5 text-primary-600" />
            <h3 className="font-semibold text-secondary-900">Step-by-Step Mathematical Explanation</h3>
          </div>
          <div className="space-y-4">
            {steps.map((step, index) => (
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
                      <div className="mt-2 math-formula">{step.formula}</div>
                    )}
                    {step.explanation && (
                      <p className="mt-2 text-sm text-secondary-600">{step.explanation}</p>
                    )}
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