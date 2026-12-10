import mongoose, { Schema, type Document as MongoDocument } from 'mongoose';

export interface ICitation {
  documentId: mongoose.Types.ObjectId;
  documentName: string;
  pageNumber: number;
  chunkIndex: number;
  excerpt: string;
  score: number;
  version: number;
}

export interface IChatMessage {
  role: 'user' | 'assistant';
  content: string;
  citations: ICitation[];
  insufficientContext?: boolean;
  createdAt: Date;
}

export interface IChat extends MongoDocument {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  title: string;
  selectedDocumentIds: mongoose.Types.ObjectId[];
  messages: IChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

const citationSchema = new Schema<ICitation>(
  {
    documentId: { type: Schema.Types.ObjectId, ref: 'Document', required: true },
    documentName: { type: String, required: true },
    pageNumber: { type: Number, required: true, min: 1 },
    chunkIndex: { type: Number, required: true, min: 0 },
    excerpt: { type: String, required: true },
    score: { type: Number, required: true },
    version: { type: Number, required: true, default: 1 },
  },
  { _id: false },
);

const chatMessageSchema = new Schema<IChatMessage>(
  {
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    citations: { type: [citationSchema], default: [] },
    insufficientContext: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const chatSchema = new Schema<IChat>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
      default: 'New Chat',
    },
    selectedDocumentIds: {
      type: [{ type: Schema.Types.ObjectId, ref: 'Document' }],
      default: [],
    },
    messages: {
      type: [chatMessageSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const obj = ret as Record<string, unknown>;
        delete obj.__v;
        return obj;
      },
    },
  },
);

chatSchema.index({ userId: 1, updatedAt: -1 });

export const ChatModel = mongoose.model<IChat>('Chat', chatSchema);

