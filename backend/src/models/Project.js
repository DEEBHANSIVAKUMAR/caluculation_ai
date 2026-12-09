import mongoose from 'mongoose';

const imageSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
    path: { type: String, required: true },
    url: { type: String, required: true },
    width: { type: Number },
    height: { type: Number },
    metadata: {
      exif: mongoose.Schema.Types.Mixed,
      gps: {
        latitude: Number,
        longitude: Number,
        altitude: Number,
      },
      scaleReference: {
        knownLength: Number,
        knownLengthUnit: String,
        pixelLength: Number,
      },
    },
    processingStatus: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed'],
      default: 'pending',
    },
    boundaryData: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  { _id: true, timestamps: true }
);

const calculationStepSchema = new mongoose.Schema(
  {
    stepNumber: { type: Number, required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    mathematicalConcept: { type: String, required: true },
    formula: { type: String },
    inputData: mongoose.Schema.Types.Mixed,
    outputData: mongoose.Schema.Types.Mixed,
    visualData: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    explanation: { type: String },
    learningNotes: [String],
  },
  { _id: true, timestamps: true }
);

const calculationResultSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['area', 'volume'],
      required: true,
    },
    value: { type: Number, required: true },
    unit: { type: String, required: true },
    convertedValues: {
      squareMeters: Number,
      squareFeet: Number,
      acres: Number,
      hectares: Number,
      squareYards: Number,
      squareKilometers: Number,
      cubicMeters: Number,
      cubicFeet: Number,
      cubicYards: Number,
      liters: Number,
      gallonsUS: Number,
    },
    confidence: { type: Number, min: 0, max: 100 },
    method: { type: String },
    parameters: mongoose.Schema.Types.Mixed,
    steps: [calculationStepSchema],
    processingTimeMs: { type: Number },
  },
  { _id: true, timestamps: true }
);

const projectSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Project title is required'],
      trim: true,
      maxlength: [100, 'Title cannot exceed 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    type: {
      type: String,
      enum: ['area', 'volume'],
      required: true,
    },
    status: {
      type: String,
      enum: ['draft', 'processing', 'completed', 'failed', 'archived'],
      default: 'draft',
    },
    images: [imageSchema],
    scaleReference: {
      knownLength: Number,
      knownLengthUnit: {
        type: String,
        enum: ['mm', 'cm', 'm', 'km', 'in', 'ft', 'yd'],
      },
      pixelLength: Number,
      calibrationImage: String,
      pixelsPerUnit: Number,
    },
    results: [calculationResultSchema],
    currentResult: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CalculationResult',
    },
    tags: [String],
    isPublic: {
      type: Boolean,
      default: false,
    },
    shareToken: String,
    notes: String,
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

projectSchema.index({ user: 1, createdAt: -1 });
projectSchema.index({ status: 1 });
projectSchema.index({ type: 1 });

projectSchema.virtual('latestResult').get(function () {
  if (this.results && this.results.length > 0) {
    return this.results[this.results.length - 1];
  }
  return null;
});

export const Project = mongoose.model('Project', projectSchema);