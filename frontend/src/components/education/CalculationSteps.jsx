import { useState } from 'react';
import { ChevronRight, ChevronDown, CheckCircle, BookOpen, Calculator, Activity as Integral, Sigma } from 'lucide-react';
import clsx from 'clsx';

export default function CalculationSteps({ steps, initiallyOpen = false }) {
  const [openSteps, setOpenSteps] = useState(initiallyOpen ? steps.map((_, i) => i) : []);

  const toggleStep = (index) => {
    setOpenSteps(prev => prev.includes(index) ? prev.filter(i => i !== index) : [...prev, index]);
  };

  const getConceptIcon = (concept) => {
    const lower = concept.toLowerCase();
    if (lower.includes('green') || lower.includes('theorem')) return <Sigma className="w-5 h-5" />;
    if (lower.includes('integral') || lower.includes('integration')) return <Integral className="w-5 h-5" />;
    if (lower.includes('coordinate') || lower.includes('geometry')) return <Calculator className="w-5 h-5" />;
    if (lower.includes('learning') || lower.includes('explanation')) return <BookOpen className="w-5 h-5" />;
    return <Calculator className="w-5 h-5" />;
  };

  if (!steps || steps.length === 0) {
    return (
      <div className="text-center py-8 text-secondary-500">
        <Calculator className="w-12 h-12 mx-auto mb-4 text-secondary-300" />
        <p>No calculation steps available</p>
      </div>
    );
  }

  return (
    <div className="space-y-4" role="list" aria-label="Calculation steps">
      {steps.map((step, index) => {
        const isOpen = openSteps.includes(index);
        const Icon = getConceptIcon(step.mathematicalConcept);

        return (
          <article
            key={step.stepNumber || index}
            className={clsx(
              'math-step',
              isOpen && 'math-step-active'
            )}
            role="listitem"
          >
            <button
              onClick={() => toggleStep(index)}
              className="w-full flex items-start gap-4 p-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 rounded-lg"
              aria-expanded={isOpen}
            >
              <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center text-primary-600">
                {Icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-secondary-900">
                    Step {step.stepNumber || index + 1}: {step.title}
                  </span>
                  <span className="text-xs px-2 py-0.5 bg-secondary-100 text-secondary-600 rounded-full">
                    {step.mathematicalConcept}
                  </span>
                </div>
                <p className="text-sm text-secondary-600 mt-1">{step.description}</p>
              </div>
              <div className="flex-shrink-0">
                {isOpen ? (
                  <ChevronDown className="w-5 h-5 text-secondary-400" />
                ) : (
                  <ChevronRight className="w-5 h-5 text-secondary-400" />
                )}
              </div>
            </button>

            {isOpen && (
              <div className="px-4 pb-4 border-l-2 border-primary-200 ml-14 space-y-4 animate-in">
                {step.formula && (
                  <div className="space-y-2">
                    <h5 className="text-sm font-medium text-secondary-700 flex items-center gap-2">
                      <span className="w-5 h-5 text-primary-500">📐</span>
                      Formula
                    </h5>
                    <div className="math-formula">{step.formula}</div>
                  </div>
                )}

                {step.explanation && (
                  <div className="space-y-2">
                    <h5 className="text-sm font-medium text-secondary-700 flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-primary-500" />
                      Why this concept?
                    </h5>
                    <p className="text-sm text-secondary-600 leading-relaxed">{step.explanation}</p>
                  </div>
                )}

                {(step.inputData || step.outputData) && (
                  <div className="space-y-2">
                    <h5 className="text-sm font-medium text-secondary-700 flex items-center gap-2">
                      <Calculator className="w-4 h-4 text-primary-500" />
                      Data Flow
                    </h5>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {step.inputData && (
                        <div className="p-3 bg-secondary-50 rounded-lg">
                          <p className="text-xs font-medium text-secondary-500 uppercase tracking-wider mb-1">Input</p>
                          <pre className="text-xs text-secondary-700 font-mono overflow-x-auto max-h-40 overflow-y-auto">
                            {JSON.stringify(step.inputData, null, 2)}
                          </pre>
                        </div>
                      )}
                      {step.outputData && (
                        <div className="p-3 bg-success-50 rounded-lg">
                          <p className="text-xs font-medium text-success-700 uppercase tracking-wider mb-1">Output</p>
                          <pre className="text-xs text-success-800 font-mono overflow-x-auto max-h-40 overflow-y-auto">
                            {JSON.stringify(step.outputData, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {step.learningNotes && step.learningNotes.length > 0 && (
                  <div className="space-y-2">
                    <h5 className="text-sm font-medium text-secondary-700 flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-primary-500" />
                      Key Learning Points
                    </h5>
                    <ul className="list-disc list-inside space-y-1 text-sm text-secondary-600">
                      {step.learningNotes.map((note, i) => (
                        <li key={i}>{note}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {step.visualData && (
                  <div className="space-y-2">
                    <h5 className="text-sm font-medium text-secondary-700 flex items-center gap-2">
                      <span className="w-5 h-5 text-primary-500">👁️</span>
                      Visual Representation
                    </h5>
                    <div className="p-3 bg-secondary-50 rounded-lg text-center text-sm text-secondary-600">
                      Visual data available: {Object.keys(step.visualData).join(', ')}
                    </div>
                  </div>
                )}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}