import { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useProject } from '../context/ProjectContext';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import Card, { CardHeader, CardBody } from '../components/common/Card';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import LoadingSpinner from '../components/common/LoadingSpinner';
import ResultDisplay from '../components/common/ResultDisplay';
import ImageAnnotation from '../components/area/ImageAnnotation';
import CalculationSteps from '../components/education/CalculationSteps';
import { getImageUrl } from '../services/api';
import { ArrowLeft, Edit, Trash2, Share2, Download, Calculator, Box as Cube, Image as ImageIcon, Clock, Eye, ChevronDown, ChevronUp, Scale } from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';
import clsx from 'clsx';
import { useState } from 'react';

export default function ProjectDetail() {
  const { id: projectId } = useParams();
  const { fetchProject, deleteProject, shareProject, getCalculationSteps } = useProject();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [activeResultIndex, setActiveResultIndex] = useState(0);
  const [showSteps, setShowSteps] = useState(false);
  const [calculationSteps, setCalculationSteps] = useState([]);

  useEffect(() => {
    const loadProject = async () => {
      setLoading(true);
      try {
        const data = await fetchProject(projectId);
        setProject(data);
        if (data.results && data.results.length > 0) {
          setActiveResultIndex(data.results.length - 1);
        }
      } catch (error) {
        toast.error('Failed to load project');
        navigate('/dashboard');
      } finally {
        setLoading(false);
      }
    };
    loadProject();
  }, [fetchProject, projectId, navigate]);

  const handleDelete = async () => {
    if (!window.confirm(`Are you sure you want to delete "${project?.title}"? This action cannot be undone.`)) return;
    setDeleting(true);
    try {
      await deleteProject(projectId);
      toast.success('Project deleted');
      navigate('/dashboard');
    } catch {
      toast.error('Failed to delete project');
    } finally {
      setDeleting(false);
    }
  };

  const handleShare = async () => {
    setSharing(true);
    try {
      const url = await shareProject(projectId);
      await navigator.clipboard.writeText(url);
      toast.success('Share link copied to clipboard!');
    } catch {
      toast.error('Failed to share project');
    } finally {
      setSharing(false);
    }
  };

  const handleLoadSteps = async (resultId) => {
    try {
      const steps = await getCalculationSteps(projectId, resultId);
      setCalculationSteps(steps);
      setShowSteps(true);
    } catch {
      toast.error('Failed to load calculation steps');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="text-center py-12">
        <p className="text-secondary-600">Project not found</p>
        <Button variant="outline" onClick={() => navigate('/dashboard')} className="mt-4">
          Back to Dashboard
        </Button>
      </div>
    );
  }

  const currentResult = project.results?.[activeResultIndex];
  const isOwner = project.user?._id === user?._id;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/dashboard')} className="btn-ghost p-2" aria-label="Back to dashboard">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-secondary-900">{project.title}</h1>
              <Badge variant={project.type === 'area' ? 'primary' : 'success'}>
                {project.type === 'area' ? <Calculator className="w-4 h-4" /> : <Cube className="w-4 h-4" />}
                <span className="ml-1 capitalize">{project.type}</span>
              </Badge>
              {project.isPublic && (
                <Badge variant="secondary">
                  <Share2 className="w-3 h-3" />
                  <span className="ml-1">Public</span>
                </Badge>
              )}
            </div>
            <p className="text-secondary-600 mt-1">{project.description || 'No description'}</p>
          </div>
        </div>

        {isOwner && (
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={handleShare} disabled={sharing} leftIcon={<Share2 className="w-4 h-4" />}>
              {sharing ? 'Sharing...' : 'Share'}
            </Button>
            <Button variant="outline" onClick={handleDelete} disabled={deleting} leftIcon={<Trash2 className="w-4 h-4" />} className="text-danger-600 border-danger-200 hover:bg-danger-50">
              {deleting ? 'Deleting...' : 'Delete'}
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {project.images && project.images.length > 0 && (
            <Card>
              <CardHeader className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-semibold text-secondary-900">Images & Boundaries</h3>
                  <p className="text-sm text-secondary-500">{project.images.length} image(s) uploaded</p>
                </div>
              </CardHeader>
              <CardBody className="p-0">
                <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
                  {project.images.map((image) => (
                    <div key={image._id} className="border-r border-b border-secondary-200 last:border-r-0 lg:last:border-b-0">
                      <div className="relative aspect-square overflow-hidden">
                        <img
                          src={getImageUrl(image.url)}
                          alt=""
                          className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                          loading="lazy"
                        />
                        {image.boundaryData?.best_boundary && (
                          <svg className="absolute inset-0" viewBox="0 0 1 1" preserveAspectRatio="none">
                            <polygon
                              points={image.boundaryData.best_boundary.map(v => `${v.x},${v.y}`).join(' ')}
                              fill="rgba(14, 165, 233, 0.15)"
                              stroke="#0ea5e9"
                              strokeWidth="0.003"
                            />
                          </svg>
                        )}
                      </div>
                      <div className="p-3">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium text-secondary-900 truncate">{image.originalName}</p>
                          <Badge variant={image.processingStatus === 'completed' ? 'success' : image.processingStatus === 'failed' ? 'danger' : 'warning'}>
                            {image.processingStatus}
                          </Badge>
                        </div>
                        <p className="text-xs text-secondary-500 mt-1">
                          {image.width}×{image.height} • {(image.size / 1024).toFixed(1)} KB
                        </p>
                        {image.boundaryData && (
                          <p className="text-xs text-primary-600 mt-1 flex items-center gap-1">
                            <ImageIcon className="w-3 h-3" />
                            {image.boundaryData.boundaries?.length || 0} boundary(s) detected
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardBody>
            </Card>
          )}

          {currentResult && (
            <Card>
              <CardHeader className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-semibold text-secondary-900">Calculation Result</h3>
                  <p className="text-sm text-secondary-500">
                    {formatDistanceToNow(new Date(currentResult.createdAt), { addSuffix: true })}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => handleLoadSteps(currentResult._id)} leftIcon={<Eye className="w-4 h-4" />}>
                  View Steps
                </Button>
              </CardHeader>
              <CardBody>
                <ResultDisplay
                  result={currentResult}
                  type={project.type}
                  steps={calculationSteps}
                  showSteps={showSteps}
                  onToggleSteps={() => setShowSteps(prev => !prev)}
                />
              </CardBody>
            </Card>
          )}

          {project.results && project.results.length > 1 && (
            <Card>
              <CardHeader>
                <h3 className="font-semibold text-secondary-900">All Results</h3>
              </CardHeader>
              <CardBody className="p-0">
                <div className="divide-y divide-secondary-200">
                  {project.results.map((result, index) => (
                    <button
                      key={result._id}
                      onClick={() => {
                        setActiveResultIndex(index);
                        setShowSteps(false);
                      }}
                      className={clsx(
                        'w-full px-6 py-4 text-left transition-colors',
                        activeResultIndex === index ? 'bg-primary-50' : 'hover:bg-secondary-50'
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className={clsx('w-8 h-8 rounded-lg flex items-center justify-center', project.type === 'area' ? 'bg-primary-100' : 'bg-success-100')}>
                            {project.type === 'area' ? (
                              <Calculator className="w-5 h-5 text-primary-600" />
                            ) : (
                              <Cube className="w-5 h-5 text-success-600" />
                            )}
                          </div>
                          <div>
                            <p className="font-medium text-secondary-900">
                              Result {index + 1} • {result.method?.replace('-', ' ')}
                            </p>
                            <p className="text-sm text-secondary-500">
                              {format(new Date(result.createdAt), 'MMM d, yyyy HH:mm')}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-secondary-900">
                            {project.type === 'area'
                              ? `${result.convertedValues?.squareMeters?.toFixed(2) || 0} m²`
                              : `${result.convertedValues?.cubicMeters?.toFixed(2) || 0} m³`}
                          </p>
                          <p className="text-xs text-secondary-500">{result.confidence}% confidence</p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </CardBody>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <h3 className="font-semibold text-secondary-900">Project Info</h3>
            </CardHeader>
            <CardBody className="space-y-4">
              <div className="flex items-center gap-3 p-3 bg-secondary-50 rounded-lg">
                <div className="w-10 h-10 rounded-lg bg-primary-100 flex items-center justify-center">
                  <Clock className="w-5 h-5 text-primary-600" />
                </div>
                <div>
                  <p className="text-sm text-secondary-500">Created</p>
                  <p className="font-medium text-secondary-900">{format(new Date(project.createdAt), 'MMM d, yyyy')}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 bg-secondary-50 rounded-lg">
                <div className="w-10 h-10 rounded-lg bg-secondary-100 flex items-center justify-center">
                  <Calculator className="w-5 h-5 text-secondary-600" />
                </div>
                <div>
                  <p className="text-sm text-secondary-500">Type</p>
                  <p className="font-medium text-secondary-900 capitalize">{project.type}</p>
                </div>
              </div>
              {project.scaleReference && (
                <div className="flex items-center gap-3 p-3 bg-secondary-50 rounded-lg">
                  <div className="w-10 h-10 rounded-lg bg-success-100 flex items-center justify-center">
                    <Scale className="w-5 h-5 text-success-600" />
                  </div>
                  <div>
                    <p className="text-sm text-secondary-500">Scale Reference</p>
                    <p className="font-medium text-secondary-900">
                      {project.scaleReference.knownLength} {project.scaleReference.knownLengthUnit} = {project.scaleReference.pixelLength} px
                    </p>
                  </div>
                </div>
              )}
              <div className="flex items-center gap-3 p-3 bg-secondary-50 rounded-lg">
                <div className="w-10 h-10 rounded-lg bg-warning-100 flex items-center justify-center">
                  <ImageIcon className="w-5 h-5 text-warning-600" />
                </div>
                <div>
                  <p className="text-sm text-secondary-500">Images</p>
                  <p className="font-medium text-secondary-900">{project.images?.length || 0}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 bg-secondary-50 rounded-lg">
                <div className="w-10 h-10 rounded-lg bg-danger-100 flex items-center justify-center">
                  <Cube className="w-5 h-5 text-danger-600" />
                </div>
                <div>
                  <p className="text-sm text-secondary-500">Results</p>
                  <p className="font-medium text-secondary-900">{project.results?.length || 0}</p>
                </div>
              </div>
            </CardBody>
          </Card>

          {project.notes && (
            <Card>
              <CardHeader>
                <h3 className="font-semibold text-secondary-900">Notes</h3>
              </CardHeader>
              <CardBody>
                <p className="text-secondary-700 whitespace-pre-wrap">{project.notes}</p>
              </CardBody>
            </Card>
          )}

          {project.tags && project.tags.length > 0 && (
            <Card>
              <CardHeader>
                <h3 className="font-semibold text-secondary-900">Tags</h3>
              </CardHeader>
              <CardBody>
                <div className="flex flex-wrap gap-2">
                  {project.tags.map((tag) => (
                    <Badge key={tag} variant="secondary">{tag}</Badge>
                  ))}
                </div>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}