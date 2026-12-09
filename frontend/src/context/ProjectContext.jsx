import { createContext, useContext, useState, useCallback } from 'react';
import api from '../services/api';

const ProjectContext = createContext(null);

export function ProjectProvider({ children }) {
  const [projects, setProjects] = useState([]);
  const [currentProject, setCurrentProject] = useState(null);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, pages: 0 });

  const fetchProjects = useCallback(async (page = 1, limit = 10) => {
    setLoading(true);
    try {
      const response = await api.get('/projects', { params: { page, limit } });
      setProjects(response.data.projects);
      setPagination(response.data.pagination);
    } catch (error) {
      console.error('Failed to fetch projects:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchProject = useCallback(async (id) => {
    setLoading(true);
    try {
      const response = await api.get(`/projects/${id}`);
      setCurrentProject(response.data.project);
      return response.data.project;
    } catch (error) {
      console.error('Failed to fetch project:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  }, []);

  const createProject = useCallback(async (data) => {
    const response = await api.post('/projects', data);
    setProjects(prev => [response.data.project, ...prev]);
    return response.data.project;
  }, []);

  const updateProject = useCallback(async (id, data) => {
    const response = await api.put(`/projects/${id}`, data);
    setProjects(prev => prev.map(p => p._id === id ? response.data.project : p));
    if (currentProject?._id === id) {
      setCurrentProject(response.data.project);
    }
    return response.data.project;
  }, [currentProject]);

  const deleteProject = useCallback(async (id) => {
    await api.delete(`/projects/${id}`);
    setProjects(prev => prev.filter(p => p._id !== id));
    if (currentProject?._id === id) {
      setCurrentProject(null);
    }
  }, [currentProject]);

  const uploadImages = useCallback(async (projectId, files) => {
    const formData = new FormData();
    files.forEach(file => formData.append('images', file));
    const response = await api.post(`/projects/${projectId}/images`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.images;
  }, []);

  const processImage = useCallback(async (projectId, imageId, options) => {
    const response = await api.post(`/projects/${projectId}/process`, { imageId, ...options });
    return response.data.boundaryData;
  }, []);

  const calculateArea = useCallback(async (projectId, imageId, method, scaleReference) => {
    const response = await api.post(`/projects/${projectId}/calculate-area`, {
      imageId,
      method,
      scaleReference,
    });
    return response.data.result;
  }, []);

  const calculateVolume = useCallback(async (projectId, imageIds, method, scaleReference, distances) => {
    const response = await api.post(`/projects/${projectId}/calculate-volume`, {
      imageIds,
      method,
      scaleReference,
      distances,
    });
    return response.data.result;
  }, []);

  const getCalculationSteps = useCallback(async (projectId, resultId) => {
    const response = await api.get(`/projects/${projectId}/results/${resultId}/steps`);
    return response.data.steps;
  }, []);

  const shareProject = useCallback(async (projectId) => {
    const response = await api.post(`/projects/${projectId}/share`);
    return response.data.shareUrl;
  }, []);

  const value = {
    projects,
    currentProject,
    loading,
    pagination,
    fetchProjects,
    fetchProject,
    createProject,
    updateProject,
    deleteProject,
    uploadImages,
    processImage,
    calculateArea,
    calculateVolume,
    getCalculationSteps,
    shareProject,
    setCurrentProject,
  };

  return (
    <ProjectContext.Provider value={value}>
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject() {
  const context = useContext(ProjectContext);
  if (!context) {
    throw new Error('useProject must be used within a ProjectProvider');
  }
  return context;
}