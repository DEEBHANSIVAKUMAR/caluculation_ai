import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useProject } from '../context/ProjectContext';
import { formatDistanceToNow } from 'date-fns';
import Card from '../components/common/Card';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { Plus, Search, Filter, MoreVertical, Edit, Trash2, Share2, Eye, FolderOpen, Calculator, Box as Cube } from 'lucide-react';
import { useState } from 'react';
import clsx from 'clsx';
import toast from 'react-hot-toast';

export default function Dashboard() {
  const { projects, loading, pagination, fetchProjects, deleteProject, shareProject } = useProject();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [deletingId, setDeletingId] = useState(null);
  const [sharingId, setSharingId] = useState(null);

  useEffect(() => {
    fetchProjects(pagination.page, pagination.limit);
  }, [fetchProjects, pagination.page, pagination.limit]);

  const filteredProjects = projects.filter((project) => {
    const matchesSearch = project.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      project.description?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === 'all' || project.type === filterType;
    return matchesSearch && matchesType;
  });

  const handleDelete = async (id, title) => {
    if (!window.confirm(`Are you sure you want to delete "${title}"? This action cannot be undone.`)) return;
    setDeletingId(id);
    try {
      await deleteProject(id);
      toast.success('Project deleted');
    } catch {
      toast.error('Failed to delete project');
    } finally {
      setDeletingId(null);
    }
  };

  const handleShare = async (id) => {
    setSharingId(id);
    try {
      const url = await shareProject(id);
      await navigator.clipboard.writeText(url);
      toast.success('Share link copied to clipboard!');
    } catch {
      toast.error('Failed to share project');
    } finally {
      setSharingId(null);
    }
  };

  const getTypeIcon = (type) => type === 'area' ? <Calculator className="w-4 h-4" /> : <Cube className="w-4 h-4" />;

  if (loading && projects.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-secondary-900">Projects</h1>
          <p className="text-secondary-600 mt-1">Manage your area and volume estimation projects</p>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/projects/new/area">
            <Button leftIcon={<Plus className="w-4 h-4" />}>
              New Area Project
            </Button>
          </Link>
          <Link to="/projects/new/volume">
            <Button variant="outline" leftIcon={<Plus className="w-4 h-4" />}>
              New Volume Project
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-secondary-400" />
          <input
            type="text"
            placeholder="Search projects..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input pl-10"
          />
        </div>
        <div className="flex items-center gap-3">
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="input w-auto"
          >
            <option value="all">All Types</option>
            <option value="area">Area</option>
            <option value="volume">Volume</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="input w-auto"
          >
            <option value="createdAt">Newest</option>
            <option value="title">Title</option>
            <option value="type">Type</option>
          </select>
          <button
            onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
            className="btn-secondary p-2"
            aria-label={sortOrder === 'asc' ? 'Sort descending' : 'Sort ascending'}
          >
            <svg className={`w-5 h-5 transition-transform ${sortOrder === 'desc' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
            </svg>
          </button>
        </div>
      </div>

      {filteredProjects.length === 0 ? (
        <Card className="text-center py-12">
          <div className="w-16 h-16 rounded-full bg-secondary-100 flex items-center justify-center mx-auto mb-4">
            <FolderOpen className="w-8 h-8 text-secondary-400" />
          </div>
          <h3 className="text-lg font-medium text-secondary-900">No projects found</h3>
          <p className="text-secondary-500 mt-1">{searchTerm || filterType !== 'all' ? 'Try adjusting your search or filters' : 'Get started by creating your first project'}</p>
          <div className="mt-4 flex justify-center gap-3">
            <Link to="/projects/new/area">
              <Button leftIcon={<Plus className="w-4 h-4" />} size="sm">
                New Area Project
              </Button>
            </Link>
            <Link to="/projects/new/volume">
              <Button variant="outline" leftIcon={<Plus className="w-4 h-4" />} size="sm">
                New Volume Project
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredProjects.map((project) => (
              <Card key={project._id} hover className="group">
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-secondary-900 truncate">{project.title}</h3>
                      <p className="text-sm text-secondary-500 truncate mt-0.5">{project.description || 'No description'}</p>
                    </div>
                    <Badge variant={project.type === 'area' ? 'primary' : 'success'} className="flex-shrink-0">
                      {getTypeIcon(project.type)}
                      <span className="ml-1 capitalize">{project.type}</span>
                    </Badge>
                  </div>

                  {project.scaleReference && (
                    <div className="flex items-center gap-2 text-xs text-secondary-500 mb-3">
                      <span className="flex items-center gap-1 px-2 py-0.5 bg-secondary-100 rounded">
                        Scale: {project.scaleReference.knownLength}{project.scaleReference.knownLengthUnit}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs text-secondary-500 mb-4">
                    <span>{project.images?.length || 0} image(s)</span>
                    <span>{formatDistanceToNow(new Date(project.updatedAt), { addSuffix: true })}</span>
                  </div>

                  {project.results && project.results.length > 0 && (
                    <div className="p-3 bg-secondary-50 rounded-lg mb-4">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-secondary-600">Latest Result:</span>
                        <span className="font-medium text-secondary-900">
                          {project.type === 'area'
                            ? `${project.results[project.results.length - 1].convertedValues?.squareMeters?.toFixed(2) || 0} m²`
                            : `${project.results[project.results.length - 1].convertedValues?.cubicMeters?.toFixed(2) || 0} m³`}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <Link
                      to={`/projects/${project._id}`}
                      className="btn-secondary flex-1 justify-center text-sm py-2"
                    >
                      <Eye className="w-4 h-4" />
                      View
                    </Link>
                    <button
                      onClick={() => handleShare(project._id)}
                      disabled={sharingId === project._id}
                      className="btn-secondary p-2"
                      aria-label="Share project"
                    >
                      {sharingId === project._id ? (
                        <LoadingSpinner size="sm" label="" />
                      ) : (
                        <Share2 className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      onClick={() => handleDelete(project._id, project.title)}
                      disabled={deletingId === project._id}
                      className="btn-ghost p-2 text-danger-600 hover:bg-danger-50"
                      aria-label="Delete project"
                    >
                      {deletingId === project._id ? (
                        <LoadingSpinner size="sm" label="" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {pagination.pages > 1 && (
            <div className="flex items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchProjects(pagination.page - 1, pagination.limit)}
                disabled={pagination.page === 1 || loading}
              >
                Previous
              </Button>
              <span className="text-sm text-secondary-600">
                Page {pagination.page} of {pagination.pages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => fetchProjects(pagination.page + 1, pagination.limit)}
                disabled={pagination.page === pagination.pages || loading}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}