import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Link } from 'react-router-dom';
import api, { getImageUrl } from '../services/api';
import toast from 'react-hot-toast';
import Card, { CardHeader, CardBody } from '../components/common/Card';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import LoadingSpinner from '../components/common/LoadingSpinner';
import ResultDisplay from '../components/common/ResultDisplay';
import ImageAnnotation from '../components/area/ImageAnnotation';
import CalculationSteps from '../components/education/CalculationSteps';
import { ArrowLeft, Calculator, Box as Cube, Share2, ExternalLink, Clock, Image as ImageIcon } from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';
import clsx from 'clsx';

export default function SharedProject() {
  const { token } = useParams();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeResultIndex, setActiveResultIndex] = useState(0);
  const [showSteps, setShowSteps] = useState(false);
  const [calculationSteps, setCalculationSteps] = useState([]);

  useEffect(() => {
    const loadProject = async () => {
      setLoading(true);
      try {
        const response = await api.get(`/projects/shared/${token}`);
        setProject(response.data.project);
        if (response.data.project.results && response.data.project.results.length > 0) {
          setActiveResultIndex(response.data.project.results.length - 1);
        }
      } catch (error) {
        toast.error('Shared project not found or has expired');
      } finally {
        setLoading(false);
      }
    };
    loadProject();
  }, [token]);

  const handleLoadSteps = async (resultId) => {
    try {
      const response = await api.get(`/projects/shared/${token}/results/${resultId}/steps`);
      setCalculationSteps(response.data.steps);
      setShowSteps(true);
    } catch {
      toast.error('Failed to load calculation steps');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-secondary-50">
        <LoadingSpinner size="lg" label="Loading shared project..." />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-secondary-50 px-4">
        <Card className="max-w-md text-center p-8">
          <div className="w-16 h-16 rounded-full bg-danger-100 flex items-center justify-center mx-auto mb-4">
            <ExternalLink className="w-8 h-8 text-danger-600" />
          </div>
          <h2 className="text-xl font-semibold text-secondary-900 mb-2">Project Not Found</h2>
          <p className="text-secondary-600 mb-6">This shared project link may have expired or been revoked.</p>
          <Link to="/login">
            <Button variant="primary">Go to Login</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const currentResult = project.results?.[activeResultIndex];

  return (
    <div className="min-h-screen bg-secondary-50 py-12 px-4">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <Link to="/login" className="btn-ghost p-2">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-secondary-900">{project.title}</h1>
              <Badge variant={project.type === 'area' ? 'primary' : 'success'}>
                {project.type === 'area' ? <Calculator className="w-4 h-4" /> : <Cube className="w-4 h-4" />}
                <span className="ml-1 capitalize">{project.type}</span>
              </Badge>
              <Badge variant="secondary">
                <Share2 className="w-3 h-3" />
                <span className="ml-1">Shared View</span>
              </Badge>
            </div>
            <p className="text-secondary-600 mt-1">{project.description || 'No description provided'}</p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            {project.images && project.images.length > 0 && (
              <Card>
                <CardHeader>
                  <h3 className="font-semibold text-secondary-900">Images & Boundaries</h3>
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
                          <p className="text-sm font-medium text-secondary-900 truncate">{image.originalName || 'Image'}</p>
                          {image.boundaryData && (
                            <p className="text-xs text-primary-600 mt-1 flex items-center gap-1">
                              <ImageIcon className="w-3 h-3" />
                              {image.boundaryData.boundaries?.length || 0} boundary(s)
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
                  <Button variant="ghost" size="sm" onClick={() => handleLoadSteps(currentResult._id)}>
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
                <div className="flex items-center gap-3 p-3 bg-secondary-50 rounded-lg">
                  <div className="w-10 h-10 rounded-lg bg-success-100 flex items-center justify-center">
                    <ImageIcon className="w-5 h-5 text-success-600" />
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

            <Card className="bg-primary-50 border-primary-200">
              <CardBody className="text-center">
                <p className="text-sm text-primary-800 mb-4">
                  Want to create your own projects and save calculations?
                </p>
                <Link to="/register">
                  <Button variant="primary" className="w-full">
                    Sign Up for Free
                  </Button>
                </Link>
              </CardBody>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}