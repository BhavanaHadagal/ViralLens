import mongoose, { Schema, type Document as MongoDocument } from 'mongoose';

export interface IChunkMetadata {
  documentName: string;
  version: number;
  hasTable: boolean;
  charCount: number;
}

export interface IDocumentChunk extends MongoDocument {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  documentId: mongoose.Types.ObjectId;
  isActive: boolean;
  content: string;
  pageNumber: number;
  chunkIndex: number;
  embedding: number[];
  metadata: IChunkMetadata;
  createdAt: Date;
  updatedAt: Date;
}

const chunkMetadataSchema = new Schema<IChunkMetadata>(
  {
    documentName: { type: String, required: true },
    version: { type: Number, required: true, min: 1 },
    hasTable: { type: Boolean, required: true, default: false },
    charCount: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const documentChunkSchema = new Schema<IDocumentChunk>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      required: true,
      index: true,
    },
    isActive: {
      type: Boolean,
      required: true,
      default: true,
      index: true,
    },
    content: {
      type: String,
      required: true,
    },
    pageNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    chunkIndex: {
      type: Number,
      required: true,
      min: 0,
    },
    embedding: {
      type: [Number],
      required: true,
    },
    metadata: {
      type: chunkMetadataSchema,
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const obj = ret as Record<string, unknown>;
        delete obj.__v;
        delete obj.embedding;
        return obj;
      },
    },
  },
);

documentChunkSchema.index({ userId: 1, documentId: 1, chunkIndex: 1 });
documentChunkSchema.index({ userId: 1, isActive: 1, documentId: 1 });

export const DocumentChunkModel = mongoose.model<IDocumentChunk>(
  'DocumentChunk',
  documentChunkSchema,
);

