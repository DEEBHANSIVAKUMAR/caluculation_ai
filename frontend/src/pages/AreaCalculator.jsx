import { useState, useRef, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useProject } from '../context/ProjectContext';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import Dropzone from '../components/common/Dropzone';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import Card from '../components/common/Card';
import Badge from '../components/common/Badge';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { ArrowLeft, ArrowRight, Camera, Scale, Calculator as Calculate, Brain, ChevronDown, ChevronUp, CheckCircle, AlertCircle, Info } from 'lucide-react';
import clsx from 'clsx';
import ImageAnnotation from '../components/area/ImageAnnotation';
import CalculationSteps from '../components/education/CalculationSteps';
import ResultDisplay from '../components/common/ResultDisplay';
import CameraCapture from '../components/common/CameraCapture';
import { getImageUrl } from '../services/api';

function getErrorMessage(error, fallback) {
  const err = error?.response?.data?.error;
  if (typeof err === 'string' && err) return err;
  if (err && typeof err === 'object') return err.message || JSON.stringify(err);
  const msg = error?.response?.data?.message;
  if (typeof msg === 'string' && msg) return msg;
  return error?.message || fallback;
}

const projectSchema = z.object({
  title: z.string().min(1, 'Title is required').max(100),
  description: z.string().max(500).optional(),
  scaleReference: z.object({
    knownLength: z.number().positive('Known length must be positive'),
    knownLengthUnit: z.enum(['mm', 'cm', 'm', 'km', 'in', 'ft', 'yd']),
    pixelLength: z.number().positive('Pixel length must be positive'),
  }).optional(),
});

const STEPS = [
  { id: 'details', label: 'Project Details', icon: '📝' },
  { id: 'upload', label: 'Upload Image', icon: '📷' },
  { id: 'calibrate', label: 'Calibrate Scale', icon: '📏' },
  { id: 'detect', label: 'Mark Boundary', icon: '🔍' },
  { id: 'calculate', label: 'Calculate Area', icon: '🧮' },
];

export default function AreaCalculator() {
  const { createProject, uploadImages, processImage, calculateArea } = useProject();
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);
  const [projectId, setProjectId] = useState(null);
  const [uploadedImages, setUploadedImages] = useState([]);
  const [selectedImageId, setSelectedImageId] = useState(null);
  const [boundaryData, setBoundaryData] = useState(null);
  const [scaleReference, setScaleReference] = useState({
    knownLength: 1,
    knownLengthUnit: 'm',
    pixelLength: 100,
  });
  const [calibrationMode, setCalibrationMode] = useState(false);
  const [calculationResult, setCalculationResult] = useState(null);
  const [calculating, setCalculating] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [calculationSteps, setCalculationSteps] = useState([]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      title: '',
      description: '',
      scaleReference: scaleReference,
    },
  });

  const title = watch('title');

  const handleImageUpload = async (files) => {
    if (!projectId) return;
    try {
      setProcessing(true);
      const images = await uploadImages(projectId, files);
      setUploadedImages(prev => [...prev, ...images]);
      if (images.length > 0) {
        setSelectedImageId(images[0]._id);
        setCurrentStep(2); // Go to calibrate step
      }
      toast.success(`${images.length} image(s) uploaded`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to upload images'));
    } finally {
      setProcessing(false);
    }
  };

  const handleProcessImage = async (manualBoundary = null) => {
    if (!projectId || !selectedImageId) return;
    setProcessing(true);
    try {
      const options = manualBoundary
        ? { promptType: 'manual', boundary: manualBoundary }
        : { promptType: 'auto' };
      const result = await processImage(projectId, selectedImageId, options);
      setBoundaryData(result);
      toast.success(manualBoundary ? 'Border saved!' : 'Boundary detected! Review preview or click Next to calculate.');
      if (manualBoundary) {
        setCurrentStep(4);
      }
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to detect boundary'));
    } finally {
      setProcessing(false);
    }
  };

  const handleCalculate = async () => {
    if (!projectId || !selectedImageId) return;
    setCalculating(true);
    try {
      const result = await calculateArea(projectId, selectedImageId, 'greens-theorem', scaleReference);
      setCalculationResult(result);
      setCalculationSteps(result.steps || []);
      setShowSteps(true);
      toast.success('Area calculated successfully!');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to calculate area');
    } finally {
      setCalculating(false);
    }
  };

  const handleCreateProject = async (data) => {
    try {
      const project = await createProject({ ...data, type: 'area' });
      setProjectId(project._id);
      setCurrentStep(1);
      toast.success('Project created!');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create project');
    }
  };

  const nextStep = () => {
    if (currentStep === 0 && !projectId) {
      handleSubmit(handleCreateProject)();
      return;
    }
    if (currentStep < STEPS.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const canProceed = () => {
    switch (currentStep) {
      case 0: return title.trim().length > 0;
      case 1: return uploadedImages.length > 0;
      case 2: return scaleReference.knownLength > 0 && scaleReference.pixelLength > 0;
      case 3: return !!boundaryData;
      case 4: return !!selectedImageId;
      default: return false;
    }
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-6 flex items-center gap-4">
        <button onClick={() => navigate('/dashboard')} className="btn-ghost p-2" aria-label="Back to dashboard">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">New Area Estimation Project</h1>
          <p className="text-secondary-600">Capture, calibrate, and calculate area using Green's Theorem</p>
        </div>
      </div>

      <div className="mb-6 overflow-x-auto">
        <nav className="flex items-center" aria-label="Progress steps">
          <ol className="flex items-center" role="list">
            {STEPS.map((step, index) => (
              <li key={step.id} className="step-indicator">
                <button
                  onClick={() => index <= currentStep && setCurrentStep(index)}
                  disabled={index > currentStep}
                  className={clsx(
                    'step-circle',
                    index < currentStep ? 'step-circle-completed' : index === currentStep ? 'step-circle-active' : 'step-circle-pending'
                  )}
                  aria-current={index === currentStep ? 'step' : undefined}
                  aria-label={`${step.label} ${index < currentStep ? 'completed' : index === currentStep ? 'current' : 'pending'}`}
                >
                  {index < currentStep ? (
                    <CheckCircle className="w-5 h-5" />
                  ) : (
                    <span>{index + 1}</span>
                  )}
                </button>
                <span className={clsx('ml-2 text-sm font-medium hidden sm:block', index <= currentStep ? 'text-secondary-900' : 'text-secondary-400')}>
                  {step.label}
                </span>
              </li>
            ))}
          </ol>
        </nav>
      </div>

      <div className="card overflow-hidden">
        <div className="card-body p-0">
          <div className="p-6">
            {currentStep === 0 && (
              <ProjectDetailsForm
                onSubmit={handleCreateProject}
                register={register}
                errors={errors}
                handleSubmit={handleSubmit}
              />
            )}

            {currentStep === 1 && (
              <ImageUploadStep
                uploadedImages={uploadedImages}
                selectedImageId={selectedImageId}
                setSelectedImageId={setSelectedImageId}
                onFilesChange={handleImageUpload}
                processing={processing}
              />
            )}

            {currentStep === 2 && selectedImageId && (
              <CalibrationStep
                imageUrl={uploadedImages.find(img => img._id === selectedImageId)?.url}
                scaleReference={scaleReference}
                setScaleReference={setScaleReference}
                calibrationMode={calibrationMode}
                setCalibrationMode={setCalibrationMode}
              />
            )}

            {currentStep === 3 && selectedImageId && (
              <BoundaryDetectionStep
                imageUrl={uploadedImages.find(img => img._id === selectedImageId)?.url}
                boundaryData={boundaryData}
                onDetect={() => handleProcessImage()}
                onSaveManual={(points) => handleProcessImage(points)}
                onResetBoundary={() => setBoundaryData(null)}
                processing={processing}
              />
            )}

            {currentStep === 4 && (
              <CalculationStep
                boundaryData={boundaryData}
                scaleReference={scaleReference}
                result={calculationResult}
                steps={calculationSteps}
                showSteps={showSteps}
                setShowSteps={setShowSteps}
                onCalculate={handleCalculate}
                calculating={calculating}
              />
            )}
          </div>

          <div className="border-t border-secondary-200 px-6 py-4 flex items-center justify-between bg-secondary-50">
            <div className="flex items-center gap-2 text-sm text-secondary-500">
              Step {currentStep + 1} of {STEPS.length}
            </div>
            <div className="flex items-center gap-3">
              {currentStep > 0 && (
                <Button variant="ghost" onClick={prevStep} leftIcon={<ArrowLeft className="w-4 h-4" />}>
                  Back
                </Button>
              )}
              {currentStep < STEPS.length - 1 ? (
                <Button
                  onClick={nextStep}
                  disabled={!canProceed() || processing || calculating}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                >
                  Next
                </Button>
              ) : (
                <Button variant="success" onClick={() => navigate(`/projects/${projectId}`)} disabled={!calculationResult}>
                  View Project
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProjectDetailsForm({ onSubmit, register, errors, handleSubmit }) {
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-secondary-900 mb-4">Project Information</h2>
        <Input
          label="Project Title"
          placeholder="e.g., Backyard lawn area estimation"
          error={errors.title?.message}
          {...register('title')}
          autoFocus
        />
        <Input
          label="Description (optional)"
          placeholder="Describe the land or object..."
          {...register('description')}
          className="mt-4"
        />
      </div>
    </form>
  );
}

function ImageUploadStep({ uploadedImages, selectedImageId, setSelectedImageId, onFilesChange, processing }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-secondary-900 mb-4">Upload or Capture Photograph</h2>
        <p className="text-secondary-600 mb-4">
          Upload a clear photograph of the irregular land or object, or capture one in real time using your camera.
        </p>
        <div className="space-y-4">
          <Dropzone onFilesChange={onFilesChange} disabled={processing} />
          <CameraCapture onCapture={onFilesChange} disabled={processing} />
        </div>
      </div>

      {uploadedImages.length > 0 && (
        <div>
          <h3 className="text-md font-medium text-secondary-900 mb-3">Select image to process</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {uploadedImages.map((image) => (
              <button
                key={image._id}
                onClick={() => setSelectedImageId(image._id)}
                className={clsx(
                  'relative aspect-square rounded-lg overflow-hidden border-2 transition-all',
                  selectedImageId === image._id ? 'border-primary-500 ring-2 ring-primary-500/20' : 'border-secondary-200 hover:border-secondary-300'
                )}
                aria-pressed={selectedImageId === image._id}
              >
                <img src={getImageUrl(image.url)} alt="" className="w-full h-full object-cover" />
                {selectedImageId === image._id && (
                  <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                    <CheckCircle className="w-6 h-6 text-white" />
                  </div>
                )}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function CalibrationStep({ imageUrl, scaleReference, setScaleReference, calibrationMode, setCalibrationMode }) {
  const units = [
    { value: 'mm', label: 'Millimeters (mm)' },
    { value: 'cm', label: 'Centimeters (cm)' },
    { value: 'm', label: 'Meters (m)' },
    { value: 'km', label: 'Kilometers (km)' },
    { value: 'in', label: 'Inches (in)' },
    { value: 'ft', label: 'Feet (ft)' },
    { value: 'yd', label: 'Yards (yd)' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-secondary-900 mb-4">Calibrate Scale</h2>
        <p className="text-secondary-600 mb-4">
          Provide a known reference length in the image (e.g., a ruler, a person of known height, a standard object).
          This allows conversion from pixels to real-world units.
        </p>
      </div>

      <Card className="p-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Known Length"
            type="number"
            step="0.01"
            min="0.01"
            value={scaleReference.knownLength}
            onChange={(e) => setScaleReference({ ...scaleReference, knownLength: parseFloat(e.target.value) })}
          />
          <Input
            label="Unit"
            type="select"
            value={scaleReference.knownLengthUnit}
            onChange={(e) => setScaleReference({ ...scaleReference, knownLengthUnit: e.target.value })}
          >
            {units.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
          </Input>
          <Input
            label="Pixel Length (px)"
            type="number"
            min="1"
            step="1"
            value={scaleReference.pixelLength}
            onChange={(e) => setScaleReference({ ...scaleReference, pixelLength: parseInt(e.target.value) })}
            hint="Measure this on the image using the calibration tool"
          />
        </div>

        <div className="mt-4 flex items-center gap-3">
          <Button
            variant={calibrationMode ? 'primary' : 'outline'}
            leftIcon={<Scale className="w-4 h-4" />}
            onClick={() => setCalibrationMode(!calibrationMode)}
          >
            {calibrationMode ? 'Exit Calibration' : 'Measure on Image'}
          </Button>
          <span className="text-sm text-secondary-600">
            {calibrationMode ? 'Click two points on the image to measure pixel distance' : 'Enter known length and pixel measurement'}
          </span>
        </div>

        {calibrationMode && imageUrl && (
          <div className="mt-4 relative">
            <ImageAnnotation
              imageUrl={imageUrl}
              mode="calibrate"
              onMeasurement={(pixels) => setScaleReference({ ...scaleReference, pixelLength: pixels })}
            />
          </div>
        )}
      </Card>

      <Card className="p-4 bg-primary-50 border-primary-200">
        <div className="flex items-start gap-3">
          <Info className="w-5 h-5 text-primary-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-primary-800 space-y-1">
            <p><strong>Tip:</strong> For best accuracy, use a reference object that spans a significant portion of the image.</p>
            <p>Common reference objects: A4 paper (210mm × 297mm), standard brick (215mm × 102.5mm × 65mm), person (avg 1.7m height).</p>
          </div>
        </div>
      </Card>
    </div>
  );
}

function BoundaryDetectionStep({ imageUrl, boundaryData, onDetect, onSaveManual, onResetBoundary, processing }) {
  const [detectMode, setDetectMode] = useState('manual');
  const [drawPoints, setDrawPoints] = useState([]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-secondary-900 mb-2">Mark or Detect Land Boundary</h2>
        <p className="text-secondary-600 mb-4">
          Mark the corners of your land border manually (n points) or let AI detect the boundary automatically.
          Only the area inside this border will be calculated.
        </p>
      </div>

      <Card className="p-4">
        {boundaryData ? (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <Badge variant="success" className="flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" />
                  Boundary Ready
                </Badge>
                <span className="text-sm text-secondary-600">
                  {boundaryData.best_boundary?.length || 0} border point(s)
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const existing = boundaryData.best_boundary || boundaryData.boundaries?.[0] || [];
                    setDrawPoints(existing.map(pt => ({ x: Math.round(pt.x), y: Math.round(pt.y) })));
                    setDetectMode('manual');
                    onResetBoundary();
                  }}
                >
                  Edit Border Points
                </Button>
                <Button variant="ghost" size="sm" onClick={onResetBoundary}>
                  Re-detect / Clear
                </Button>
              </div>
            </div>
            <ImageAnnotation
              imageUrl={imageUrl}
              mode="view"
              boundaries={boundaryData.best_boundary ? [boundaryData.best_boundary] : boundaryData.boundaries}
            />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button
                variant={detectMode === 'manual' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setDetectMode('manual')}
              >
                Mark Border Manually (n points)
              </Button>
              <Button
                variant={detectMode === 'ai' ? 'primary' : 'outline'}
                size="sm"
                leftIcon={<Brain className="w-4 h-4" />}
                onClick={() => setDetectMode('ai')}
              >
                Auto Detect with AI
              </Button>
            </div>

            {detectMode === 'manual' ? (
              <div className="space-y-4">
                <ImageAnnotation
                  imageUrl={imageUrl}
                  mode="draw"
                  drawPoints={drawPoints}
                  onDrawPointsChange={setDrawPoints}
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDrawPoints(prev => prev.slice(0, -1))}
                      disabled={drawPoints.length === 0 || processing}
                    >
                      Undo Point
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDrawPoints([])}
                      disabled={drawPoints.length === 0 || processing}
                    >
                      Clear
                    </Button>
                  </div>
                  <Button
                    onClick={() => onSaveManual(drawPoints)}
                    disabled={drawPoints.length < 3 || processing}
                  >
                    {processing ? 'Saving...' : `Confirm Border (${drawPoints.length} pts)`}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="text-center py-8">
                <Brain className="w-12 h-12 text-secondary-300 mx-auto mb-4" />
                <p className="text-secondary-600 mb-4">Click the button below to detect the boundary automatically with SAM</p>
                <Button onClick={onDetect} disabled={processing} leftIcon={<Brain className="w-4 h-4" />} size="lg">
                  {processing ? 'Detecting...' : 'Detect Boundary with AI'}
                </Button>
              </div>
            )}
          </div>
        )}
      </Card>

      {boundaryData && (
        <Card className="p-4 bg-secondary-50 border-secondary-200">
          <h4 className="font-medium text-secondary-900 mb-2">Mathematical Concept: Green's Theorem</h4>
          <p className="text-sm text-secondary-700">
            The detected boundary vertices will be used to compute the area using Green's Theorem:
            <span className="math-formula block mt-2">A = ½ |Σ(xᵢyᵢ₊₁ - xᵢ₊₁yᵢ)|</span>
            This converts the boundary line integral into the enclosed area.
          </p>
        </Card>
      )}
    </div>
  );
}

function CalculationStep({ boundaryData, scaleReference, result, steps, showSteps, setShowSteps, onCalculate, calculating }) {
  const hasResult = !!result;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-secondary-900 mb-4">Calculate Area</h2>
        <p className="text-secondary-600 mb-4">
          Compute the area using Green's Theorem with the calibrated scale.
        </p>
      </div>

      <Card className="p-4">
        {hasResult ? (
          <ResultDisplay
            result={result}
            type="area"
            steps={steps}
            showSteps={showSteps}
            onToggleSteps={() => setShowSteps(prev => !prev)}
          />
        ) : (
          <div className="text-center py-8">
            <Calculate className="w-12 h-12 text-secondary-300 mx-auto mb-4" />
            <p className="text-secondary-600 mb-4">Ready to calculate the area using the detected boundary and calibrated scale</p>
            <Button onClick={onCalculate} disabled={calculating} leftIcon={<Calculate className="w-4 h-4" />} size="lg">
              {calculating ? 'Calculating...' : 'Calculate Area'}
            </Button>
          </div>
        )}
      </Card>

      {!hasResult && (
        <Card className="p-4 bg-primary-50 border-primary-200">
          <h4 className="font-medium text-primary-900 mb-2">What will happen:</h4>
          <ol className="text-sm text-primary-800 space-y-1 list-decimal list-inside">
            <li>Extract boundary vertices from AI detection</li>
            <li>Convert pixel coordinates to real-world coordinates using scale factor</li>
            <li>Apply Green's Theorem: A = ½ |Σ(xᵢyᵢ₊₁ - xᵢ₊₁yᵢ)|</li>
            <li>Convert result to multiple units (m², ft², acres, hectares)</li>
            <li>Display step-by-step mathematical explanation</li>
          </ol>
        </Card>
      )}
    </div>
  );
}