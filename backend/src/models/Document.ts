import mongoose, { Schema, type Document as MongoDocument } from 'mongoose';

export type DocumentStatus = 'uploading' | 'processing' | 'ready' | 'failed';

export interface ILastReplacementAttempt {
  version: number;
  status: 'processing' | 'failed';
  errorMessage?: string;
  attemptedAt: Date;
}

export interface IDocument extends MongoDocument {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  originalName: string;
  storedName: string;
  filePath: string;
  mimeType: string;
  fileSize: number;
  status: DocumentStatus;
  processingStage?: string;
  contentHash: string;
  version: number;
  versionGroupId: mongoose.Types.ObjectId;
  isActive: boolean;
  previousVersionId?: mongoose.Types.ObjectId | null;
  pageCount: number;
  chunkCount: number;
  errorMessage?: string | null;
  lastReplacementAttempt?: ILastReplacementAttempt | null;
  createdAt: Date;
  updatedAt: Date;
}

const lastReplacementSchema = new Schema<ILastReplacementAttempt>(
  {
    version: { type: Number, required: true },
    status: { type: String, enum: ['processing', 'failed'], required: true },
    errorMessage: { type: String },
    attemptedAt: { type: Date, required: true },
  },
  { _id: false },
);

const documentSchema = new Schema<IDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    storedName: {
      type: String,
      required: true,
      unique: true,
    },
    filePath: {
      type: String,
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
      default: 'application/pdf',
    },
    fileSize: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ['uploading', 'processing', 'ready', 'failed'],
      required: true,
      default: 'uploading',
    },
    processingStage: {
      type: String,
      default: 'queued',
    },
    contentHash: {
      type: String,
      required: true,
    },
    version: {
      type: Number,
      required: true,
      default: 1,
      min: 1,
    },
    versionGroupId: {
      type: Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    isActive: {
      type: Boolean,
      required: true,
      default: true,
      index: true,
    },
    previousVersionId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      default: null,
    },
    pageCount: {
      type: Number,
      required: true,
      default: 0,
    },
    chunkCount: {
      type: Number,
      required: true,
      default: 0,
    },
    errorMessage: {
      type: String,
      default: null,
    },
    lastReplacementAttempt: {
      type: lastReplacementSchema,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const obj = ret as Record<string, unknown>;
        delete obj.__v;
        delete obj.filePath;
        delete obj.storedName;
        return obj;
      },
    },
  },
);

documentSchema.index({ userId: 1, isActive: 1, createdAt: -1 });
documentSchema.index({ userId: 1, contentHash: 1, isActive: 1 });
documentSchema.index({ userId: 1, versionGroupId: 1, version: -1 });

export const DocumentModel = mongoose.model<IDocument>('Document', documentSchema);

