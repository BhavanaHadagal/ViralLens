export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'ViralLens – Chat With Your Documents API',
    version: '1.0.0',
    description:
      'REST API for ViralLens: authenticated PDF management, atomic document versioning, MongoDB Atlas Vector Search retrieval, and Gemini-powered RAG chat with page-level citations.',
  },
  servers: [
    {
      url: '/api',
      description: 'API Base Path',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'virallens_token',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'VALIDATION_ERROR' },
              message: { type: 'string', example: 'Validation failed.' },
            },
          },
        },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          email: { type: 'string', format: 'email' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      Document: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          originalName: { type: 'string' },
          mimeType: { type: 'string', example: 'application/pdf' },
          fileSize: { type: 'integer' },
          status: { type: 'string', enum: ['uploading', 'processing', 'ready', 'failed'] },
          processingStage: { type: 'string' },
          contentHash: { type: 'string' },
          version: { type: 'integer', example: 1 },
          versionGroupId: { type: 'string' },
          isActive: { type: 'boolean' },
          pageCount: { type: 'integer' },
          chunkCount: { type: 'integer' },
          errorMessage: { type: 'string', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      Citation: {
        type: 'object',
        properties: {
          documentId: { type: 'string' },
          documentName: { type: 'string' },
          pageNumber: { type: 'integer' },
          chunkIndex: { type: 'integer' },
          excerpt: { type: 'string' },
          score: { type: 'number' },
          version: { type: 'integer' },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'Health check',
        responses: {
          '200': { description: 'Service is healthy' },
        },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Register a new user',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string', minLength: 2 },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 8 },
                },
              },
            },
          },
        },
        responses: {
          '201': { description: 'Registered successfully' },
          '400': { description: 'Validation error' },
          '409': { description: 'Email already exists' },
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Log in and obtain JWT cookie & token',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Authenticated successfully' },
          '401': { description: 'Invalid credentials' },
        },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Authentication'],
        summary: 'Clear session cookie',
        responses: {
          '200': { description: 'Logged out' },
        },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Get authenticated user profile',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          '200': { description: 'Current user profile' },
          '401': { description: 'Unauthorized' },
        },
      },
    },
    '/documents/upload': {
      post: {
        tags: ['Documents'],
        summary: 'Upload a PDF document for extraction, chunking, and embedding',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['file'],
                properties: {
                  file: { type: 'string', format: 'binary' },
                },
              },
            },
          },
        },
        responses: {
          '201': { description: 'Document accepted for processing' },
          '400': { description: 'Invalid file type or content' },
          '409': { description: 'Duplicate document' },
        },
      },
    },
    '/documents': {
      get: {
        tags: ['Documents'],
        summary: 'List authenticated user active documents',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          '200': { description: 'Array of user documents' },
        },
      },
    },
    '/documents/{id}': {
      get: {
        tags: ['Documents'],
        summary: 'Get single document metadata',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Document details' },
          '404': { description: 'Document not found' },
        },
      },
      delete: {
        tags: ['Documents'],
        summary: 'Delete document, stored PDF, chunks, and embeddings',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Deleted successfully' },
          '404': { description: 'Document not found' },
        },
      },
    },
    '/documents/{id}/file': {
      get: {
        tags: ['Documents'],
        summary: 'Stream stored PDF file for authorized preview',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'PDF binary stream' },
          '404': { description: 'Document not found' },
        },
      },
    },
    '/documents/{id}/replace': {
      post: {
        tags: ['Documents'],
        summary: 'Atomically upload a new version of an existing document',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: {
                type: 'object',
                required: ['file'],
                properties: {
                  file: { type: 'string', format: 'binary' },
                },
              },
            },
          },
        },
        responses: {
          '202': { description: 'Replacement version queued for atomic cutover' },
          '404': { description: 'Document not found' },
          '409': { description: 'Duplicate version or processing conflict' },
        },
      },
    },
    '/chat': {
      post: {
        tags: ['Chat'],
        summary: 'Ask a question against uploaded documents using RAG',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['question'],
                properties: {
                  question: { type: 'string' },
                  chatId: { type: 'string' },
                  documentIds: { type: 'array', items: { type: 'string' } },
                },
              },
            },
          },
        },
        responses: {
          '200': { description: 'Grounded AI answer with source citations' },
        },
      },
    },
    '/chat/history': {
      get: {
        tags: ['Chat'],
        summary: 'List chat conversations for authenticated user',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          '200': { description: 'List of chat summaries' },
        },
      },
    },
    '/chat/{id}': {
      get: {
        tags: ['Chat'],
        summary: 'Get full chat conversation with citations',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Chat detail' },
          '404': { description: 'Chat not found' },
        },
      },
      delete: {
        tags: ['Chat'],
        summary: 'Delete a chat conversation',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Deleted successfully' },
          '404': { description: 'Chat not found' },
        },
      },
    },
  },
};

