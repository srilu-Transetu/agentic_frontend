// services/chatApi.js
import axios from 'axios';

// FastAPI Backend (Agentic System)
const CHAT_API_URL = process.env.NEXT_PUBLIC_CHAT_API_URL || 'http://localhost:8000';

const chatApi = axios.create({
  baseURL: CHAT_API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // Longer timeout for chat operations
});

// Request interceptor for chat API
chatApi.interceptors.request.use(
  (config) => {
    console.log(`📤 Chat API: ${config.method?.toUpperCase()} ${config.url}`);
    return config;
  },
  (error) => {
    console.error('❌ Chat API request error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor for chat API
chatApi.interceptors.response.use(
  (response) => {
    console.log(`✅ Chat API: ${response.status} ${response.config.url}`);
    return response.data;
  },
  (error) => {
    console.error('❌ Chat API response error:', error);
    return Promise.reject({
      success: false,
      message: error.response?.data?.detail || error.message || 'Chat API error',
      status: error.response?.status,
    });
  }
);

export const chatAPI = {
  // Check FastAPI status
  checkStatus: async () => {
    try {
      const response = await chatApi.get('/status');
      return {
        success: true,
        ...response,
      };
    } catch (error) {
      console.error('❌ Chat status check failed:', error);
      return {
        success: false,
        message: error.message,
      };
    }
  },

  // Upload file to FastAPI
  uploadFile: async (file) => {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await chatApi.post('/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      
      return {
        success: true,
        ...response,
      };
    } catch (error) {
      console.error('❌ File upload failed:', error);
      return {
        success: false,
        message: error.message,
      };
    }
  },

  // Send chat message
  sendChat: async (query, history = [], filePaths = {}) => {
    try {
      const response = await chatApi.post('/chat', {
        query,
        history,
        file_paths: filePaths,
      });
      
      return {
        success: true,
        ...response,
      };
    } catch (error) {
      console.error('❌ Chat request failed:', error);
      return {
        success: false,
        message: error.message,
      };
    }
  },

  // Simple health check
  healthCheck: async () => {
    try {
      const response = await chatApi.get('/');
      return {
        success: true,
        ...response,
      };
    } catch (error) {
      console.error('❌ Chat API health check failed:', error);
      return {
        success: false,
        message: error.message,
      };
    }
  },
};

export default chatApi;