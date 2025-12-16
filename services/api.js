// services/api.js
import axios from 'axios';

// ==================== SINGLE BACKEND URL ====================
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'https://agentic-system-1.onrender.com';

console.log('🚀 API Base URL:', API_BASE_URL);

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
  withCredentials: false,
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    // Add authorization token if exists
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    
    return config;
  },
  (error) => {
    console.error('❌ Request interceptor error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor - Modified to handle response properly
api.interceptors.response.use(
  (response) => {
    // Return the full response, not just response.data
    // This preserves status codes and headers
    return response;
  },
  (error) => {
    console.error('❌ API Error:', {
      url: error.config?.url,
      status: error.response?.status,
      message: error.message,
      responseData: error.response?.data
    });

    // Handle 401 Unauthorized
    if (error.response?.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('token');
        localStorage.removeItem('agentic_ai_user');
      }
    }

    // Return a consistent error format
    return Promise.reject({
      success: false,
      message: error.response?.data?.message || error.response?.data?.error || error.message || 'Network error',
      status: error.response?.status,
      data: error.response?.data
    });
  }
);

// ==================== HEALTH CHECK ====================
export const checkHealth = async () => {
  try {
    console.log('🩺 Checking backend health...');
    const response = await api.get('/api/health');
    
    console.log('✅ Backend health check passed');
    return {
      success: true,
      ...response.data,
      status: response.status,
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    console.log('⚠️ Health check failed:', error.message);
    return {
      success: false,
      message: 'Health check failed',
      details: error.message,
      timestamp: new Date().toISOString()
    };
  }
};

// ==================== UNIFIED API ====================
export const agenticAPI = {
  // ========== HEALTH CHECK ==========
  healthCheck: async () => {
    try {
      console.log('🩺 Checking system health...');
      const response = await api.get('/api/health');
      return {
        success: true,
        ...response.data,
        status: response.status
      };
    } catch (error) {
      console.error('❌ Health check error:', error.message);
      throw error;
    }
  },

  // ========== AUTH ENDPOINTS ==========
  register: async (userData) => {
    try {
      console.log('📝 Registering:', userData.email);
      const response = await api.post('/api/auth/register', userData);
      
      if (response.data.success && response.data.token) {
        console.log('✅ Registration successful');
        if (typeof window !== 'undefined') {
          localStorage.setItem('token', response.data.token);
          localStorage.setItem('agentic_ai_user', JSON.stringify(response.data.user));
        }
      }
      
      return response.data;
    } catch (error) {
      console.error('❌ Registration error:', error.message);
      throw error;
    }
  },

  login: async (credentials) => {
    try {
      console.log('🔐 Logging in:', credentials.email);
      const response = await api.post('/api/auth/login', credentials);
      
      if (response.data.success && response.data.token) {
        console.log('✅ Login successful');
        if (typeof window !== 'undefined') {
          localStorage.setItem('token', response.data.token);
          localStorage.setItem('agentic_ai_user', JSON.stringify(response.data.user));
        }
      }
      
      return response.data;
    } catch (error) {
      console.error('❌ Login error:', error.message);
      throw error;
    }
  },

  getCurrentUser: async () => {
    try {
      console.log('👤 Getting current user');
      const response = await api.get('/api/auth/me');
      return response.data;
    } catch (error) {
      console.error('❌ Get current user error:', error.message);
      
      // If 401, clear storage and redirect to login
      if (error.status === 401) {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('token');
          localStorage.removeItem('agentic_ai_user');
        }
      }
      
      throw error;
    }
  },

  logout: () => {
    console.log('🚪 Logging out');
    if (typeof window !== 'undefined') {
      localStorage.removeItem('token');
      localStorage.removeItem('agentic_ai_user');
    }
    return Promise.resolve({ success: true });
  },

  changePassword: async (passwordData) => {
    try {
      console.log('🔐 Changing password');
      const response = await api.put('/api/auth/changepassword', passwordData);
      return response.data;
    } catch (error) {
      console.error('❌ Change password error:', error.message);
      throw error;
    }
  },

  // ========== CHAT HISTORY ENDPOINTS ==========
  saveChat: async (chatData) => {
    try {
      console.log('💾 Saving chat:', chatData.chatId);
      const response = await api.post('/api/chats', chatData);
      return response.data;
    } catch (error) {
      console.error('❌ Save chat error:', error.message);
      throw error;
    }
  },

  getChats: async () => {
    try {
      console.log('📚 Loading chats');
      const response = await api.get('/api/chats');
      return response.data;
    } catch (error) {
      console.error('❌ Get chats error:', error.message);
      // Return empty array if error
      return {
        success: false,
        chats: [],
        message: error.message
      };
    }
  },

  deleteChat: async (chatId) => {
    try {
      console.log('🗑️ Deleting chat:', chatId);
      const response = await api.delete(`/api/chats/${chatId}`);
      return response.data;
    } catch (error) {
      console.error('❌ Delete chat error:', error.message);
      throw error;
    }
  },

  // ========== AGENTIC AI ENDPOINTS ==========
  
  // Check Agentic status
  getStatus: async () => {
    try {
      console.log('🤖 Checking Agentic AI status');
      const response = await api.get('/api/agentic/status');
      return response.data;
    } catch (error) {
      console.error('❌ Agentic status error:', error.message);
      return {
        success: false,
        model_initialized: false,
        model_name: "Not connected",
        systems_count: 0,
        available_systems: [],
        message: error.message
      };
    }
  },

  // Chat with Agentic AI
  chat: async (message, history = [], file_paths = {}) => {
    try {
      console.log('💬 Sending chat to Agentic AI');
      const response = await api.post('/api/agentic/chat', {
        message,
        history,
        file_paths
      });
      return response.data;
    } catch (error) {
      console.error('❌ Agentic chat error:', error.message);
      
      // Return a fallback response
      return {
        success: false,
        response: "Sorry, I'm having trouble connecting to the AI service. Please try again.",
        data: null,
        file_outputs: [],
        message: error.message
      };
    }
  },

  // Upload file to Agentic AI
  uploadFile: async (file) => {
    try {
      console.log('📤 Uploading file:', file.name);
      
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await api.post('/api/agentic/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      
      return response.data;
    } catch (error) {
      console.error('❌ File upload error:', error.message);
      throw error;
    }
  },

  // Process files with Agentic AI
  processFiles: async (files, query = "Process these files") => {
    try {
      console.log('⚙️ Processing files:', files.length);
      
      const formData = new FormData();
      files.forEach((file, index) => {
        formData.append(`file${index}`, file);
      });
      formData.append('query', query);
      
      const response = await api.post('/api/agentic/process', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      
      return response.data;
    } catch (error) {
      console.error('❌ Process files error:', error.message);
      throw error;
    }
  },

  // Test chat endpoint
  testChat: async () => {
    try {
      console.log('🧪 Testing chat endpoint');
      const response = await api.get('/api/agentic/test');
      return response.data;
    } catch (error) {
      console.error('❌ Test chat error:', error.message);
      throw error;
    }
  },

  // Get available agent systems
  getAvailableSystems: async () => {
    try {
      console.log('🤖 Getting available agent systems');
      const response = await api.get('/api/agentic/systems');
      return response.data;
    } catch (error) {
      console.error('❌ Get systems error:', error.message);
      return {
        success: false,
        systems: [],
        message: error.message
      };
    }
  },

  // Clear chat history
  clearChats: async () => {
    try {
      console.log('🧹 Clearing all chats');
      const response = await api.delete('/api/chats');
      return response.data;
    } catch (error) {
      console.error('❌ Clear chats error:', error.message);
      throw error;
    }
  },

  // Update user profile
  updateProfile: async (profileData) => {
    try {
      console.log('👤 Updating profile');
      const response = await api.put('/api/auth/profile', profileData);
      
      // Update localStorage if successful
      if (response.data.success && response.data.user) {
        if (typeof window !== 'undefined') {
          localStorage.setItem('agentic_ai_user', JSON.stringify(response.data.user));
        }
      }
      
      return response.data;
    } catch (error) {
      console.error('❌ Update profile error:', error.message);
      throw error;
    }
  },

  // Forgot password
  forgotPassword: async (email) => {
    try {
      console.log('📧 Sending password reset to:', email);
      const response = await api.post('/api/auth/forgot-password', { email });
      return response.data;
    } catch (error) {
      console.error('❌ Forgot password error:', error.message);
      throw error;
    }
  },

  // Reset password
  resetPassword: async (token, newPassword) => {
    try {
      console.log('🔄 Resetting password');
      const response = await api.post('/api/auth/reset-password', { token, newPassword });
      return response.data;
    } catch (error) {
      console.error('❌ Reset password error:', error.message);
      throw error;
    }
  },

  // Verify email
  verifyEmail: async (token) => {
    try {
      console.log('✅ Verifying email');
      const response = await api.post('/api/auth/verify-email', { token });
      return response.data;
    } catch (error) {
      console.error('❌ Verify email error:', error.message);
      throw error;
    }
  },

  // Resend verification email
  resendVerification: async (email) => {
    try {
      console.log('📧 Resending verification email to:', email);
      const response = await api.post('/api/auth/resend-verification', { email });
      return response.data;
    } catch (error) {
      console.error('❌ Resend verification error:', error.message);
      throw error;
    }
  },

  // Get system statistics
  getStats: async () => {
    try {
      console.log('📊 Getting system statistics');
      const response = await api.get('/api/stats');
      return response.data;
    } catch (error) {
      console.error('❌ Get stats error:', error.message);
      return {
        success: false,
        stats: {},
        message: error.message
      };
    }
  }
};

// For backward compatibility - Export authAPI as an alias
export const authAPI = agenticAPI;

// Default export
export default agenticAPI;