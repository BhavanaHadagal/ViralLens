import axios from 'axios';
import type {
  AskChatResponse,
  ChatDetail,
  ChatSummary,
  DocumentItem,
  User,
} from '@/types';

function resolveApiBaseUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
  return raw.endsWith('/api') ? raw : `${raw}/api`;
}

const API_BASE_URL = resolveApiBaseUrl();

const TOKEN_STORAGE_KEY = 'virallens_auth_token';

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) {
    window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

function messageFromApiPayload(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const message = (data as { error?: { message?: string } }).error?.message;
  return typeof message === 'string' && message.length > 0 ? message : null;
}

export function extractErrorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  if (axios.isAxiosError(error)) {
    const apiMsg = messageFromApiPayload(error.response?.data);
    if (apiMsg) return apiMsg;
    if (!error.response) {
      return `Cannot reach the API at ${API_BASE_URL}. Set NEXT_PUBLIC_API_URL to your Render URL ending with /api, set FRONTEND_URL on Render to this site, then redeploy.`;
    }
    if (error.message) return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export const authService = {
  async register(payload: { name: string; email: string; password: string }) {
    const res = await apiClient.post<{ success: true; data: { user: User; token: string } }>(
      '/auth/register',
      payload,
    );
    setStoredToken(res.data.data.token);
    return res.data.data;
  },

  async login(payload: { email: string; password: string }) {
    const res = await apiClient.post<{ success: true; data: { user: User; token: string } }>(
      '/auth/login',
      payload,
    );
    setStoredToken(res.data.data.token);
    return res.data.data;
  },

  async logout() {
    try {
      await apiClient.post('/auth/logout');
    } finally {
      setStoredToken(null);
    }
  },

  async me() {
    const res = await apiClient.get<{ success: true; data: { user: User } }>('/auth/me');
    return res.data.data.user;
  },
};

export const documentService = {
  async list(): Promise<DocumentItem[]> {
    const res = await apiClient.get<{ success: true; data: { documents: DocumentItem[] } }>(
      '/documents',
    );
    return res.data.data.documents;
  },

  async getById(id: string): Promise<DocumentItem> {
    const res = await apiClient.get<{ success: true; data: { document: DocumentItem } }>(
      `/documents/${id}`,
    );
    return res.data.data.document;
  },

  async upload(file: File, onProgress?: (percent: number) => void): Promise<DocumentItem> {
    const formData = new FormData();
    formData.append('file', file);

    const res = await apiClient.post<{ success: true; data: { document: DocumentItem } }>(
      '/documents/upload',
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (onProgress && evt.total) {
            onProgress(Math.round((evt.loaded * 100) / evt.total));
          }
        },
      },
    );
    return res.data.data.document;
  },

  async replace(
    id: string,
    file: File,
    onProgress?: (percent: number) => void,
  ): Promise<{ document: DocumentItem; replacementVersion: number; message: string }> {
    const formData = new FormData();
    formData.append('file', file);

    const res = await apiClient.post<{
      success: true;
      data: { document: DocumentItem; replacementVersion: number; message: string };
    }>(`/documents/${id}/replace`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (evt) => {
        if (onProgress && evt.total) {
          onProgress(Math.round((evt.loaded * 100) / evt.total));
        }
      },
    });
    return res.data.data;
  },

  async retry(id: string): Promise<DocumentItem> {
    const res = await apiClient.post<{ success: true; data: { document: DocumentItem } }>(
      `/documents/${id}/retry`,
    );
    return res.data.data.document;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/documents/${id}`);
  },

  async fetchPdfBlobUrl(id: string): Promise<string> {
    try {
      const res = await apiClient.get<Blob>(`/documents/${id}/file`, {
        responseType: 'blob',
        headers: { Accept: 'application/pdf' },
      });
      const pdfBlob = new Blob([res.data], { type: 'application/pdf' });
      return URL.createObjectURL(pdfBlob);
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
        const text = await error.response.data.text();
        try {
          const payload = JSON.parse(text) as { error?: { message?: string; code?: string } };
          if (payload.error?.code === 'FILE_NOT_FOUND') {
            throw new Error(
              'This PDF is no longer on the server. On Render, attach a persistent disk and set UPLOAD_DIR to that path, then upload the file again.',
            );
          }
          if (payload.error?.message) {
            throw new Error(payload.error.message);
          }
        } catch (parsed) {
          if (parsed instanceof Error && parsed.name !== 'SyntaxError') {
            throw parsed;
          }
        }
      }
      throw error;
    }
  },
};

export const chatService = {
  async ask(payload: {
    question: string;
    chatId?: string;
    documentIds?: string[];
  }): Promise<AskChatResponse> {
    const res = await apiClient.post<{ success: true; data: AskChatResponse }>('/chat', payload);
    return res.data.data;
  },

  async history(): Promise<ChatSummary[]> {
    const res = await apiClient.get<{ success: true; data: { chats: ChatSummary[] } }>(
      '/chat/history',
    );
    return res.data.data.chats;
  },

  async getById(id: string): Promise<ChatDetail> {
    const res = await apiClient.get<{ success: true; data: { chat: ChatDetail } }>(`/chat/${id}`);
    return res.data.data.chat;
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/chat/${id}`);
  },
};

