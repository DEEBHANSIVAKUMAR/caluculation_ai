import { useState, useEffect } from 'react';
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
import { ArrowLeft, ArrowRight, Camera, Scale, Calculator as Calculate, Brain, ChevronDown, ChevronUp, CheckCircle, AlertCircle, Info, Layers, Minus, Plus, ArrowUpDown } from 'lucide-react';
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

const DISTANCE_UNITS = [
  { value: 'mm', label: 'Millimeters (mm)', factor: 0.001 },
  { value: 'cm', label: 'Centimeters (cm)', factor: 0.01 },
  { value: 'm', label: 'Meters (m)', factor: 1 },
  { value: 'km', label: 'Kilometers (km)', factor: 1000 },
  { value: 'in', label: 'Inches (in)', factor: 0.0254 },
  { value: 'ft', label: 'Feet (ft)', factor: 0.3048 },
  { value: 'yd', label: 'Yards (yd)', factor: 0.9144 },
];

const STEPS = [
  { id: 'details', label: 'Project Details', icon: '📝' },
  { id: 'upload', label: 'Upload Cross-Sections', icon: '📷' },
  { id: 'calibrate', label: 'Calibrate Scale', icon: '📏' },
  { id: 'detect', label: 'Detect Boundaries', icon: '🔍' },
  { id: 'distances', label: 'Section Distances', icon: '📐' },
  { id: 'calculate', label: 'Calculate Volume', icon: '🧮' },
];

export default function VolumeCalculator() {
  const { createProject, uploadImages, processImage, calculateVolume } = useProject();
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);
  const [projectId, setProjectId] = useState(null);
  const [uploadedImages, setUploadedImages] = useState([]);
  const [selectedImageIds, setSelectedImageIds] = useState([]);
  const [boundariesData, setBoundariesData] = useState({});
  const [scaleReference, setScaleReference] = useState({
    knownLength: 1,
    knownLengthUnit: 'm',
    pixelLength: 100,
  });
  const [calibrationMode, setCalibrationMode] = useState(false);
  const [distances, setDistances] = useState([]);
  const [distanceUnit, setDistanceUnit] = useState('m');
  const [calculationResult, setCalculationResult] = useState(null);
  const [calculating, setCalculating] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [showSteps, setShowSteps] = useState(false);
  const [calculationSteps, setCalculationSteps] = useState([]);
  const [method, setMethod] = useState('prismoidal');

  const {
    register,
    handleSubmit,
    watch,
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
        setSelectedImageIds(prev => [...prev, ...images.map(img => img._id)]);
      }
      toast.success(`${images.length} image(s) uploaded — click Next or add more`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to upload images'));
    } finally {
      setProcessing(false);
    }
  };

  const handleProcessSingleManual = async (imageId, manualBoundary) => {
    if (!projectId || !imageId) return;
    setProcessing(true);
    try {
      const result = await processImage(projectId, imageId, {
        promptType: 'manual',
        boundary: manualBoundary,
      });
      const updated = { ...boundariesData, [imageId]: result };
      setBoundariesData(updated);
      toast.success('Section border saved!');
      if (selectedImageIds.every(id => updated[id])) {
        setCurrentStep(4);
      }
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to save border'));
    } finally {
      setProcessing(false);
    }
  };

  const handleResetBoundary = (imageId) => {
    setBoundariesData(prev => {
      const copy = { ...prev };
      delete copy[imageId];
      return copy;
    });
  };

  const handleProcessAllImages = async () => {
    if (!projectId || selectedImageIds.length === 0) return;
    setProcessing(true);
    try {
      const newBoundaries = { ...boundariesData };
      for (const imageId of selectedImageIds) {
        const result = await processImage(projectId, imageId, { promptType: 'auto' });
        newBoundaries[imageId] = result;
      }
      setBoundariesData(newBoundaries);
      toast.success('Boundaries detected! Review preview or click Next to calculate.');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to detect boundaries'));
    } finally {
      setProcessing(false);
    }
  };

  const handleCalculate = async () => {
    if (!projectId || selectedImageIds.length < 2) return;
    setCalculating(true);
    try {
      const factor = DISTANCE_UNITS.find(u => u.value === distanceUnit)?.factor || 1;
      const distancesInMeters = distances.map(d => (parseFloat(d) || 0) * factor);
      const result = await calculateVolume(projectId, selectedImageIds, method, scaleReference, distancesInMeters);
      setCalculationResult(result);
      setCalculationSteps(result.steps || []);
      setShowSteps(true);
      toast.success('Volume calculated successfully!');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to calculate volume'));
    } finally {
      setCalculating(false);
    }
  };

  const handleCreateProject = async (data) => {
    try {
      const project = await createProject({ ...data, type: 'volume' });
      setProjectId(project._id);
      setCurrentStep(1);
      toast.success('Project created!');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to create project');
    }
  };

  const updateDistance = (index, value) => {
    const newDistances = [...distances];
    newDistances[index] = parseFloat(value) || 0;
    setDistances(newDistances);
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
      case 1: return uploadedImages.length >= 2 && selectedImageIds.length >= 2;
      case 2: return scaleReference.knownLength > 0 && scaleReference.pixelLength > 0;
      case 3: return selectedImageIds.length >= 2 && selectedImageIds.every(id => boundariesData[id]);
      case 4: {
        const required = Math.max(1, selectedImageIds.length - 1);
        return distances.length === required && distances.every(d => d > 0);
      }
      case 5: return selectedImageIds.length >= 2 && boundariesData[selectedImageIds[0]];
      default: return false;
    }
  };

  useEffect(() => {
    if (selectedImageIds.length >= 1 && currentStep === 4) {
      setDistances(prev => {
        const required = Math.max(1, selectedImageIds.length - 1);
        if (prev.length === required) return prev;
        const newDistances = [...prev];
        while (newDistances.length < required) newDistances.push(1);
        return newDistances.slice(0, required);
      });
    }
  }, [selectedImageIds, currentStep]);

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-6 flex items-center gap-4">
        <button onClick={() => navigate('/dashboard')} className="btn-ghost p-2" aria-label="Back to dashboard">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">New Volume Estimation Project</h1>
          <p className="text-secondary-600">Upload cross-section photographs to estimate earthwork volume</p>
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
                selectedImageIds={selectedImageIds}
                setSelectedImageIds={setSelectedImageIds}
                onFilesChange={handleImageUpload}
                processing={processing}
              />
            )}

            {currentStep === 2 && selectedImageIds.length > 0 && (
              <CalibrationStep
                imageUrl={uploadedImages.find(img => selectedImageIds.includes(img._id))?.url}
                scaleReference={scaleReference}
                setScaleReference={setScaleReference}
                calibrationMode={calibrationMode}
                setCalibrationMode={setCalibrationMode}
              />
            )}

            {currentStep === 3 && selectedImageIds.length > 0 && (
              <BoundaryDetectionStep
                images={uploadedImages.filter(img => selectedImageIds.includes(img._id))}
                boundariesData={boundariesData}
                onDetectAll={handleProcessAllImages}
                onSaveManual={handleProcessSingleManual}
                onResetBoundary={handleResetBoundary}
                processing={processing}
              />
            )}

            {currentStep === 4 && selectedImageIds.length >= 2 && (
              <DistancesStep
                images={uploadedImages.filter(img => selectedImageIds.includes(img._id))}
                boundariesData={boundariesData}
                distances={distances}
                setDistances={setDistances}
                updateDistance={updateDistance}
                distanceUnit={distanceUnit}
                setDistanceUnit={setDistanceUnit}
              />
            )}

            {currentStep === 5 && (
              <CalculationStep
                boundariesData={boundariesData}
                selectedImageIds={selectedImageIds}
                scaleReference={scaleReference}
                method={method}
                setMethod={setMethod}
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
          placeholder="e.g., Road embankment volume estimation"
          error={errors.title?.message}
          {...register('title')}
          autoFocus
        />
        <Input
          label="Description (optional)"
          placeholder="Describe the terrain or structure..."
          {...register('description')}
          className="mt-4"
        />
      </div>
      <Card className="p-4 bg-secondary-50 border-secondary-200">
        <h4 className="font-medium text-secondary-900 mb-2 flex items-center gap-2">
          <Layers className="w-5 h-5" />
          Volume Estimation Requirements
        </h4>
        <ul className="text-sm text-secondary-700 space-y-1 list-disc list-inside">
          <li>1 or more cross-section photographs (or live camera capture)</li>
          <li>Depth/height (for 1 image) or distances between sections (for 2+ images)</li>
          <li>Consistent scale reference across all images</li>
          <li>Clear visibility of cross-section boundaries</li>
        </ul>
      </Card>
    </form>
  );
}

function ImageUploadStep({ uploadedImages, selectedImageIds, setSelectedImageIds, onFilesChange, processing }) {
  const toggleImage = (imageId) => {
    setSelectedImageIds(prev =>
      prev.includes(imageId)
        ? prev.filter(id => id !== imageId)
        : [...prev, imageId]
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-secondary-900 mb-4">Upload or Capture Cross-Section Photographs</h2>
        <p className="text-secondary-600 mb-4">
          Upload at least 2 cross-section photos (or capture in real time using your camera). Each pair of sections needs a depth/distance value.
        </p>
        <div className="space-y-4">
          <Dropzone onFilesChange={onFilesChange} disabled={processing} multiple maxFiles={20} />
          <CameraCapture onCapture={onFilesChange} disabled={processing} />
        </div>
      </div>

      {uploadedImages.length > 0 && (
        <div>
          <h3 className="text-md font-medium text-secondary-900 mb-3">
            Select cross-sections ({selectedImageIds.length} selected, minimum 2)
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {uploadedImages.map((image, index) => (
              <button
                key={image._id}
                onClick={() => toggleImage(image._id)}
                className={clsx(
                  'relative aspect-square rounded-lg overflow-hidden border-2 transition-all',
                  selectedImageIds.includes(image._id) ? 'border-primary-500 ring-2 ring-primary-500/20' : 'border-secondary-200 hover:border-secondary-300'
                )}
                aria-pressed={selectedImageIds.includes(image._id)}
              >
                <img src={getImageUrl(image.url)} alt="" className="w-full h-full object-cover" />
                <div className="absolute top-2 left-2">
                  <span className={clsx(
                    'w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium',
                    selectedImageIds.includes(image._id)
                      ? 'bg-primary-600 text-white'
                      : 'bg-white/90 text-secondary-600'
                  )}>
                    {selectedImageIds.includes(image._id) ? (
                      <CheckCircle className="w-4 h-4" />
                    ) : (
                      selectedImageIds.indexOf(image._id) + 1
                    )}
                  </span>
                </div>
                {selectedImageIds.includes(image._id) && (
                  <div className="absolute bottom-2 right-2">
                    <Badge variant="primary" className="text-xs">
                      Section {selectedImageIds.indexOf(image._id) + 1}
                    </Badge>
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
          Provide a known reference length visible in the cross-section images.
          This scale will be applied to all selected images.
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
    </div>
  );
}

function BoundaryDetectionStep({ images, boundariesData, onDetectAll, onSaveManual, onResetBoundary, processing }) {
  const [detectMode, setDetectMode] = useState('manual');
  const [activeIndex, setActiveIndex] = useState(0);
  const [drawPointsByImage, setDrawPointsByImage] = useState({});

  const allDetected = images.every(img => boundariesData[img._id]);
  const activeImage = images[activeIndex] || images[0];
  const activePoints = activeImage ? (drawPointsByImage[activeImage._id] || []) : [];
  const activeSaved = activeImage ? boundariesData[activeImage._id] : null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-secondary-900 mb-2">Mark or Detect Cross-Section Boundaries</h2>
        <p className="text-secondary-600 mb-4">
          Mark the boundary for each cross-section manually (n points) or use AI to detect all boundaries automatically.
        </p>
      </div>

      <Card className="p-4">
        {allDetected ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
              <Badge variant="success" className="flex items-center gap-1">
                <CheckCircle className="w-3 h-3" />
                All Boundaries Ready
              </Badge>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {images.map((image, idx) => {
                const boundary = boundariesData[image._id];
                const pts = boundary?.best_boundary || boundary?.boundaries?.[0] || [];
                return (
                  <div key={image._id} className="border border-secondary-200 rounded-lg overflow-hidden">
                    <ImageAnnotation
                      imageUrl={image.url}
                      mode="view"
                      boundaries={pts.length >= 3 ? [pts] : []}
                    />
                    <div className="p-3 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium text-sm text-secondary-900">Section {idx + 1}</p>
                        <p className="text-xs text-secondary-500">
                          {pts.length} points
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setDrawPointsByImage(prev => ({
                            ...prev,
                            [image._id]: pts.map(pt => ({ x: Math.round(pt.x), y: Math.round(pt.y) })),
                          }));
                          setDetectMode('manual');
                          setActiveIndex(idx);
                          onResetBoundary(image._id);
                        }}
                      >
                        Edit Points
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button
                variant={detectMode === 'manual' ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setDetectMode('manual')}
              >
                Mark Borders Manually (n points)
              </Button>
              <Button
                variant={detectMode === 'ai' ? 'primary' : 'outline'}
                size="sm"
                leftIcon={<Brain className="w-4 h-4" />}
                onClick={() => setDetectMode('ai')}
              >
                Auto Detect All with AI
              </Button>
            </div>

            {detectMode === 'manual' && activeImage ? (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {images.map((img, idx) => {
                    const isDone = !!boundariesData[img._id];
                    return (
                      <Button
                        key={img._id}
                        variant={activeIndex === idx ? 'primary' : isDone ? 'secondary' : 'outline'}
                        size="sm"
                        onClick={() => setActiveIndex(idx)}
                      >
                        Section {idx + 1} {isDone ? '✓' : ''}
                      </Button>
                    );
                  })}
                </div>

                {activeSaved ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Badge variant="success">Section {activeIndex + 1} Border Saved ({activeSaved.best_boundary?.length || 0} pts)</Badge>
                      <Button variant="outline" size="sm" onClick={() => onResetBoundary(activeImage._id)}>
                        Re-mark Section {activeIndex + 1}
                      </Button>
                    </div>
                    <ImageAnnotation
                      key={`${activeImage._id}-view`}
                      imageUrl={activeImage.url}
                      mode="view"
                      boundaries={activeSaved.best_boundary ? [activeSaved.best_boundary] : activeSaved.boundaries}
                    />
                  </div>
                ) : (
                  <div className="space-y-4">
                    <ImageAnnotation
                      key={`${activeImage._id}-draw`}
                      imageUrl={activeImage.url}
                      mode="draw"
                      drawPoints={activePoints}
                      onDrawPointsChange={(pts) =>
                        setDrawPointsByImage(prev => ({ ...prev, [activeImage._id]: pts }))
                      }
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setDrawPointsByImage(prev => ({
                              ...prev,
                              [activeImage._id]: (prev[activeImage._id] || []).slice(0, -1),
                            }))
                          }
                          disabled={activePoints.length === 0 || processing}
                        >
                          Undo Point
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setDrawPointsByImage(prev => ({ ...prev, [activeImage._id]: [] }))
                          }
                          disabled={activePoints.length === 0 || processing}
                        >
                          Clear
                        </Button>
                      </div>
                      <Button
                        onClick={async () => {
                          await onSaveManual(activeImage._id, activePoints);
                          const nextUnmarked = images.findIndex((im, i) => i !== activeIndex && !boundariesData[im._id]);
                          if (nextUnmarked !== -1) setActiveIndex(nextUnmarked);
                        }}
                        disabled={activePoints.length < 3 || processing}
                      >
                        {processing ? 'Saving...' : `Save Section ${activeIndex + 1} Border (${activePoints.length} pts)`}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8">
                <Brain className="w-12 h-12 text-secondary-300 mx-auto mb-4" />
                <p className="text-secondary-600 mb-4">
                  {images.length} cross-section(s) ready for boundary detection
                </p>
                <Button onClick={onDetectAll} disabled={processing} leftIcon={<Brain className="w-4 h-4" />} size="lg">
                  {processing ? 'Detecting...' : 'Detect All Boundaries with AI'}
                </Button>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

function DistancesStep({ images, boundariesData, distances, updateDistance, distanceUnit, setDistanceUnit }) {
  const unitFactor = DISTANCE_UNITS.find(u => u.value === distanceUnit)?.factor || 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-secondary-900 mb-2">Enter Section Depths / Distances</h2>
          <p className="text-secondary-600">
            Loaded <strong>{images.length}</strong> cross-sections → enter <strong>{Math.max(1, images.length - 1)}</strong> depth/distance value(s) between consecutive sections.
          </p>
        </div>
        <div className="w-56">
          <Input
            label="Depth / Distance Unit"
            type="select"
            value={distanceUnit}
            onChange={(e) => setDistanceUnit(e.target.value)}
          >
            {DISTANCE_UNITS.map((u) => (
              <option key={u.value} value={u.value}>{u.label}</option>
            ))}
          </Input>
        </div>
      </div>

      <Card className="p-4">
        <div className="space-y-4">
          {images.slice(0, -1).map((image, index) => {
            const rawVal = distances[index] || 0;
            const metersVal = rawVal * unitFactor;
            return (
              <div key={index} className="flex flex-wrap items-center gap-4 p-4 bg-secondary-50 rounded-lg">
                <div className="w-16 h-16 rounded-lg overflow-hidden bg-secondary-100 flex-shrink-0">
                  <img src={getImageUrl(image.url)} alt="" className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-[180px]">
                  <p className="font-medium text-secondary-900">Section {index + 1} → Section {index + 2}</p>
                  <p className="text-sm text-secondary-500">
                    Depth / distance between Section {index + 1} and Section {index + 2}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      step="0.01"
                      min="0.0001"
                      value={distances[index] || ''}
                      onChange={(e) => updateDistance(index, e.target.value)}
                      className="w-32"
                    />
                    <select
                      value={distanceUnit}
                      onChange={(e) => setDistanceUnit(e.target.value)}
                      aria-label="Depth unit"
                      className="input w-24"
                    >
                      {DISTANCE_UNITS.map((u) => (
                        <option key={u.value} value={u.value}>{u.value}</option>
                      ))}
                    </select>
                  </div>
                  {distanceUnit !== 'm' && rawVal > 0 && (
                    <span className="text-xs text-secondary-500">= {metersVal.toFixed(4)} m</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 p-4 bg-primary-50 border border-primary-200 rounded-lg">
          <h4 className="font-medium text-primary-900 mb-2">Integration Methods Available</h4>
          <ul className="text-sm text-primary-800 space-y-1 list-disc list-inside">
            <li><strong>Prismoidal Formula (Recommended):</strong> V = Σ(L/6) × (A₁ + 4√(A₁A₂) + A₂) - Exact for quadratic area variation</li>
            <li><strong>Trapezoidal Rule:</strong> V = Σ L × (A₁ + A₂) / 2 - Simpler, linear interpolation</li>
          </ul>
        </div>
      </Card>
    </div>
  );
}

function CalculationStep({ boundariesData, selectedImageIds, scaleReference, method, setMethod, result, steps, showSteps, setShowSteps, onCalculate, calculating }) {
  const hasResult = !!result;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-secondary-900 mb-4">Calculate Volume</h2>
        <p className="text-secondary-600 mb-4">
          Compute the volume using numerical integration of cross-sectional areas.
        </p>
      </div>

      <Card className="p-4">
        <div className="mb-6">
          <label className="label">Integration Method</label>
          <div className="grid gap-3 sm:grid-cols-2">
            {['prismoidal', 'trapezoidal'].map((m) => (
              <label
                key={m}
                className={clsx(
                  'relative cursor-pointer rounded-lg border-2 p-4 transition-all',
                  method === m ? 'border-primary-500 bg-primary-50' : 'border-secondary-200 hover:border-secondary-300'
                )}
              >
                <input
                  type="radio"
                  value={m}
                  checked={method === m}
                  onChange={() => setMethod(m)}
                  className="sr-only"
                />
                <div className="font-medium text-secondary-900 capitalize">{m === 'prismoidal' ? 'Prismoidal Formula' : 'Trapezoidal Rule'}</div>
                <div className="text-sm text-secondary-600 mt-1">
                  {m === 'prismoidal'
                    ? 'Exact for quadratic area variation (recommended for earthwork)'
                    : 'Linear interpolation between sections'}
                </div>
              </label>
            ))}
          </div>
        </div>

        {hasResult ? (
          <ResultDisplay
            result={result}
            type="volume"
            steps={steps}
            showSteps={showSteps}
            onToggleSteps={() => setShowSteps(prev => !prev)}
          />
        ) : (
          <div className="text-center py-8">
            <Calculate className="w-12 h-12 text-secondary-300 mx-auto mb-4" />
            <p className="text-secondary-600 mb-4">Ready to calculate volume using {method === 'prismoidal' ? 'Prismoidal Formula' : 'Trapezoidal Rule'}</p>
            <Button onClick={onCalculate} disabled={calculating} leftIcon={<Calculate className="w-4 h-4" />} size="lg">
              {calculating ? 'Calculating...' : 'Calculate Volume'}
            </Button>
          </div>
        )}
      </Card>

      {!hasResult && (
        <Card className="p-4 bg-primary-50 border-primary-200">
          <h4 className="font-medium text-primary-900 mb-2">What will happen:</h4>
          <ol className="text-sm text-primary-800 space-y-1 list-decimal list-inside">
            <li>Compute area of each cross-section using Green's Theorem</li>
            <li>Convert pixel areas to real-world areas using scale factor</li>
            <li>Apply {method === 'prismoidal' ? 'Prismoidal Formula' : 'Trapezoidal Rule'} for volume integration</li>
            <li>Convert result to multiple units (m³, ft³, yd³, liters)</li>
            <li>Display step-by-step mathematical explanation</li>
          </ol>
        </Card>
      )}
    </div>
  );
}