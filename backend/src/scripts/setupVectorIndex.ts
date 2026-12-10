import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { DocumentChunkModel } from '../models/DocumentChunk.js';

async function setupVectorIndex() {
  await connectDatabase(env.MONGODB_URI);

  const collection = DocumentChunkModel.collection;
  const indexDefinition = {
    name: env.VECTOR_INDEX_NAME,
    type: 'vectorSearch',
    definition: {
      fields: [
        {
          type: 'vector',
          path: 'embedding',
          numDimensions: env.EMBEDDING_DIMENSIONS,
          similarity: 'cosine',
        },
        {
          type: 'filter',
          path: 'userId',
        },
        {
          type: 'filter',
          path: 'isActive',
        },
        {
          type: 'filter',
          path: 'documentId',
        },
      ],
    },
  };

  try {
    // Ensure collection exists before creating search index
    const collections = await mongoose.connection.db
      ?.listCollections({ name: collection.collectionName })
      .toArray();
    if (!collections || collections.length === 0) {
      await mongoose.connection.db?.createCollection(collection.collectionName);
    }

    const existingIndexes = await collection.listSearchIndexes(env.VECTOR_INDEX_NAME).toArray();
    if (existingIndexes.length > 0) {
      console.log(`Atlas Vector Search index "${env.VECTOR_INDEX_NAME}" already exists.`);
      console.log(JSON.stringify(existingIndexes[0], null, 2));
    } else {
      await collection.createSearchIndex(indexDefinition);
      console.log(`Created Atlas Vector Search index "${env.VECTOR_INDEX_NAME}" successfully.`);
    }
  } catch (error) {
    console.error('Could not create Atlas Search index automatically:', (error as Error).message);
    console.log('\nCreate this index manually in MongoDB Atlas UI -> Atlas Search -> Create Search Index (JSON Editor):');
    console.log(JSON.stringify(indexDefinition, null, 2));
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}

setupVectorIndex();

