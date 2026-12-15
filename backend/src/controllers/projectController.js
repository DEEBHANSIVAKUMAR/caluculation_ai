import { Project } from '../models/Project.js';
import { MathEngine } from '../services/mathEngine.js';
import { pythonService } from '../services/pythonService.js';
import { v4 as uuidv4 } from 'uuid';
import sharp from 'sharp';

export const createProject = async (req, res) => {
  try {
    const { title, description, type, scaleReference, tags, isPublic } = req.body;

    const project = await Project.create({
      user: req.user._id,
      title,
      description,
      type,
      scaleReference,
      tags,
      isPublic,
    });

    res.status(201).json({
      success: true,
      message: 'Project created',
      project,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to create project',
      error: error.message,
    });
  }
};

export const getProjects = async (req, res) => {
  try {
    const { page = 1, limit = 10, sort = 'createdAt', order = 'desc' } = req.query;

    const query = { user: req.user._id };
    const sortOption = { [sort]: order === 'desc' ? -1 : 1 };

    const projects = await Project.find(query)
      .sort(sortOption)
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .select('-images.boundaryData');

    const total = await Project.countDocuments(query);

    res.json({
      success: true,
      projects,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch projects',
      error: error.message,
    });
  }
};

export const getProject = async (req, res) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, user: req.user._id });
    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found',
      });
    }

    res.json({
      success: true,
      project,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch project',
      error: error.message,
    });
  }
};

export const updateProject = async (req, res) => {
  try {
    const { title, description, tags, isPublic, notes } = req.body;

    const project = await Project.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { title, description, tags, isPublic, notes },
      { new: true, runValidators: true }
    );

    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found',
      });
    }

    res.json({
      success: true,
      message: 'Project updated',
      project,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update project',
      error: error.message,
    });
  }
};

export const deleteProject = async (req, res) => {
  try {
    const project = await Project.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found',
      });
    }

    res.json({
      success: true,
      message: 'Project deleted',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to delete project',
      error: error.message,
    });
  }
};

export const uploadImages = async (req, res) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, user: req.user._id });
    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found',
      });
    }

    const files = req.files;
    if (!files || files.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No images uploaded',
      });
    }

    const uploadedImages = await Promise.all(
      files.map(async (file) => {
        let outputBuffer = file.buffer;
        let outputMime = file.mimetype;
        let width;
        let height;

        try {
          const meta = await sharp(file.buffer).metadata();
          width = meta.width;
          height = meta.height;

          // Keep stored base64 compact for serverless/MongoDB (16MB doc limit)
          if (file.buffer.length > 1024 * 1024) {
            outputBuffer = await sharp(file.buffer)
              .rotate()
              .resize({ width: 1920, height: 1920, fit: 'inside', withoutEnlargement: true })
              .jpeg({ quality: 85 })
              .toBuffer();
            outputMime = 'image/jpeg';
            const outMeta = await sharp(outputBuffer).metadata();
            width = outMeta.width;
            height = outMeta.height;
          }
        } catch (sharpErr) {
          console.warn('Sharp processing fallback to raw buffer:', sharpErr.message);
        }

        const filename = `${Date.now()}-${Math.round(Math.random() * 1e9)}-${file.originalname}`;

        return {
          filename,
          originalName: file.originalname,
          mimeType: outputMime,
          size: outputBuffer.length,
          url: `data:${outputMime};base64,${outputBuffer.toString('base64')}`,
          width,
          height,
        };
      })
    );

    project.images.push(...uploadedImages);
    project.status = 'processing';
    await project.save();

    const savedImages = project.images.slice(-uploadedImages.length);

    res.json({
      success: true,
      message: 'Images uploaded',
      images: savedImages,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Image upload failed',
      error: error.message,
    });
  }
};

export const processImage = async (req, res) => {
  try {
    const { imageId, promptType, points, labels, box, boundary } = req.body;

    const project = await Project.findOne({ _id: req.params.id, user: req.user._id });
    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found',
      });
    }

    const image = project.images.id(imageId);
    if (!image) {
      return res.status(404).json({
        success: false,
        message: 'Image not found',
      });
    }

    let result;
    if (promptType === 'manual') {
      if (!Array.isArray(boundary) || boundary.length < 3) {
        return res.status(400).json({
          success: false,
          message: 'At least 3 border points are required',
        });
      }
      const cleanBoundary = boundary.map(pt => ({ x: Number(pt.x), y: Number(pt.y) }));
      result = {
        success: true,
        boundaries: [cleanBoundary],
        best_boundary: cleanBoundary,
        processing_time_ms: 0,
      };
    } else {
      result = await pythonService.detectBoundary(image.path || image.url, {
        promptType,
        points,
        labels,
        box,
      });
    }

    if (!result.success) {
      image.processingStatus = 'failed';
      await project.save();
      return res.status(400).json({
        success: false,
        message: 'Boundary detection failed',
        error: result.error,
      });
    }

    image.boundaryData = result;
    image.processingStatus = 'completed';
    await project.save();

    res.json({
      success: true,
      message: 'Boundary detected',
      boundaryData: result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Image processing failed',
      error: error.message,
    });
  }
};

export const calculateArea = async (req, res) => {
  try {
    const { imageId, method = 'greens-theorem', scaleReference } = req.body;

    const project = await Project.findOne({ _id: req.params.id, user: req.user._id });
    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found',
      });
    }

    const image = project.images.id(imageId);
    if (!image) {
      return res.status(404).json({
        success: false,
        message: 'Image not found',
      });
    }

    if (!image.boundaryData) {
      const detected = await pythonService.detectBoundary(image.path || image.url, {
        promptType: 'auto',
      });
      if (detected?.success && (detected.best_boundary?.length >= 3 || detected.boundaries?.[0]?.length >= 3)) {
        image.boundaryData = detected;
        image.processingStatus = 'completed';
      } else {
        const meta = await sharp(image.path).metadata();
        const w = meta.width || 1000;
        const h = meta.height || 1000;
        const rectBoundary = [
          { x: 0, y: 0 },
          { x: w, y: 0 },
          { x: w, y: h },
          { x: 0, y: h },
        ];
        image.boundaryData = {
          success: true,
          boundaries: [rectBoundary],
          best_boundary: rectBoundary,
          processing_time_ms: 0,
        };
        image.processingStatus = 'completed';
      }
    }

    const boundary = image.boundaryData.best_boundary || image.boundaryData.boundaries[0];
    if (!boundary || boundary.length < 3) {
      return res.status(400).json({
        success: false,
        message: 'Invalid boundary data',
      });
    }

    const scale = scaleReference || project.scaleReference;
    if (!scale) {
      return res.status(400).json({
        success: false,
        message: 'Scale reference required for area calculation',
      });
    }

    const { pixelsPerMeter } = MathEngine.calculateScaleFactor(
      scale.knownLength,
      scale.knownLengthUnit,
      scale.pixelLength
    );

    const vertices = boundary.map(v => ({ x: v.x, y: v.y }));
    const greensResult = MathEngine.greensTheoremArea(vertices);
    const areaSqMeters = greensResult.area * (1 / pixelsPerMeter) ** 2;

    const convertedValues = MathEngine.convertArea(areaSqMeters);
    const steps = MathEngine.generateCalculationSteps(
      'area',
      method,
      { vertices, scale, imageUrl: image.url, pixelsPerMeter },
      { area: areaSqMeters, pixelArea: greensResult.area, steps: greensResult.steps }
    );

    const result = {
      type: 'area',
      value: areaSqMeters,
      unit: 'm²',
      convertedValues,
      confidence: 90,
      method,
      parameters: { vertices, scale },
      steps,
      processingTimeMs: image.boundaryData.processing_time_ms || 0,
    };

    project.results.push(result);
    project.currentResult = project.results[project.results.length - 1]._id;
    project.status = 'completed';
    await project.save();

    res.json({
      success: true,
      message: 'Area calculated',
      result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Area calculation failed',
      error: error.message,
    });
  }
};

export const calculateVolume = async (req, res) => {
  try {
    const { imageIds, method = 'prismoidal', scaleReference, distances } = req.body;

    const project = await Project.findOne({ _id: req.params.id, user: req.user._id });
    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found',
      });
    }

    if (!imageIds || imageIds.length < 1) {
      return res.status(400).json({
        success: false,
        message: 'At least 1 cross-section image is required for volume calculation',
      });
    }

    const scale = scaleReference || project.scaleReference;
    if (!scale) {
      return res.status(400).json({
        success: false,
        message: 'Scale reference required for volume calculation',
      });
    }

    const { pixelsPerMeter } = MathEngine.calculateScaleFactor(
      scale.knownLength,
      scale.knownLengthUnit,
      scale.pixelLength
    );

    const areas = [];
    const boundaries = [];
    const sections = [];

    for (const imageId of imageIds) {
      const image = project.images.id(imageId);
      if (!image || !image.boundaryData) {
        return res.status(400).json({
          success: false,
          message: `Image ${imageId} not processed or boundary not detected`,
        });
      }

      const boundary = image.boundaryData.best_boundary || image.boundaryData.boundaries[0];
      if (!boundary || boundary.length < 3) {
        return res.status(400).json({
          success: false,
          message: `Invalid boundary data for image ${imageId}`,
        });
      }

      boundaries.push(boundary);
      const vertices = boundary.map(v => ({ x: v.x, y: v.y }));
      const greensResult = MathEngine.greensTheoremArea(vertices);
      const areaSqMeters = greensResult.area * (1 / pixelsPerMeter) ** 2;
      areas.push(areaSqMeters);
      sections.push({
        imageUrl: image.url,
        boundary: vertices,
        area: areaSqMeters,
      });
    }

    let volumeResult;
    if (areas.length === 1) {
      const depth = Number(distances?.[0]) > 0 ? Number(distances[0]) : 1;
      const V = areas[0] * depth;
      volumeResult = {
        volume: V,
        steps: [
          {
            section: 1,
            A1: areas[0],
            A2: areas[0],
            L: depth,
            V,
            formula: `V = A1 × L = ${areas[0].toFixed(4)} × ${depth} = ${V.toFixed(4)} m³`,
          },
        ],
      };
    } else if (method === 'prismoidal') {
      volumeResult = MathEngine.volumeByPrismoidalFormula(areas, distances);
    } else {
      volumeResult = MathEngine.volumeByTrapezoidalRule(areas, distances);
    }

    const volumeCuMeters = volumeResult.volume;
    const convertedValues = MathEngine.convertVolume(volumeCuMeters);

    const steps = MathEngine.generateCalculationSteps(
      'volume',
      method,
      { areas, distances, scale, sections, pixelsPerMeter },
      { volume: volumeCuMeters, steps: volumeResult.steps }
    );

    const result = {
      type: 'volume',
      value: volumeCuMeters,
      unit: 'm³',
      convertedValues,
      confidence: 85,
      method,
      parameters: { areas, distances, scale },
      steps,
      processingTimeMs: 0,
    };

    project.results.push(result);
    project.currentResult = project.results[project.results.length - 1]._id;
    project.status = 'completed';
    await project.save();

    res.json({
      success: true,
      message: 'Volume calculated',
      result,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Volume calculation failed',
      error: error.message,
    });
  }
};

export const getCalculationSteps = async (req, res) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, user: req.user._id });
    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found',
      });
    }

    const result = project.results.id(req.params.resultId);
    if (!result) {
      return res.status(404).json({
        success: false,
        message: 'Calculation result not found',
      });
    }

    res.json({
      success: true,
      steps: result.steps,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch calculation steps',
      error: error.message,
    });
  }
};

export const shareProject = async (req, res) => {
  try {
    const project = await Project.findOne({ _id: req.params.id, user: req.user._id });
    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Project not found',
      });
    }

    project.shareToken = uuidv4();
    project.isPublic = true;
    await project.save();

    res.json({
      success: true,
      message: 'Project shared',
      shareUrl: `${process.env.FRONTEND_URL}/shared/${project.shareToken}`,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to share project',
      error: error.message,
    });
  }
};

export const getSharedProject = async (req, res) => {
  try {
    const project = await Project.findOne({ shareToken: req.params.token });
    if (!project) {
      return res.status(404).json({
        success: false,
        message: 'Shared project not found',
      });
    }

    res.json({
      success: true,
      project: {
        title: project.title,
        description: project.description,
        type: project.type,
        images: project.images.map(img => ({ url: img.url, boundaryData: img.boundaryData })),
        results: project.results,
        createdAt: project.createdAt,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch shared project',
      error: error.message,
    });
  }
};