// frontend/services/api.js - FINAL CORRECTED VERSION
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

// Request interceptor - FIXED TO ADD TOKEN PROPERLY
api.interceptors.request.use(
  (config) => {
    // Add authorization token if exists
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('token');
      if (token) {
        console.log('🔑 Adding token to request:', config.url);
        config.headers.Authorization = `Bearer ${token}`;
      } else {
        console.log('⚠️ No token found for request:', config.url);
      }
    }
    
    return config;
  },
  (error) => {
    console.error('❌ Request interceptor error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => {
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
      console.log('🔒 401 Unauthorized - clearing storage');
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

  // ========== CHAT HISTORY ENDPOINTS (USING CHATROUTES.JS) ==========
saveChat: async (chatData) => {
  try {
    console.log('💾 Saving chat:', chatData.chatId);
    
    // REQUIRED: Ensure chatId is provided
    if (!chatData.chatId) {
      console.error('❌ chatId is required but not provided');
      return {
        success: false,
        message: 'chatId is required',
        status: 400
      };
    }
    
    // Format data for backend
    const formattedData = {
      chatId: chatData.chatId,
      title: chatData.title || 'New Chat',
      messages: Array.isArray(chatData.messages) ? chatData.messages : [],
      files: Array.isArray(chatData.files) ? chatData.files : [],
      date: chatData.date || new Date().toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric' 
      }),
      time: chatData.time || new Date().toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit' 
      })
    };
    
    console.log('📤 Sending chat data:', formattedData);
    
    const response = await api.post('/api/auth/chats', formattedData);
    console.log('✅ Save chat response:', response.data);
    return response.data;
  } catch (error) {
    console.error('❌ Save chat error:', error);
    
    // Don't throw - return failure instead
    return {
      success: false,
      message: error.message || 'Failed to save chat',
      status: error.status || 500,
      data: error.data
    };
  }
},

  getChats: async () => {
    try {
      console.log('📚 Loading chats');
      const response = await api.get('/api/auth/chats');
      return response.data;
    } catch (error) {
      console.error('❌ Get chats error:', error.message);
      
      // Return empty chats on error instead of throwing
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
      const response = await api.delete(`/api/auth/chats/${chatId}`);
      return response.data;
    } catch (error) {
      console.error('❌ Delete chat error:', error.message);
      throw error;
    }
  },

  // ========== AGENTIC AI ENDPOINTS ==========
  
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

  // Chat with Agentic AI - UPDATED
  chat: async (message, history = [], file_paths = {}) => {
    try {
      console.log('💬 Sending chat to Agentic AI:', message.substring(0, 50));
      
      // Use message (not query) for your Express backend
      const response = await api.post('/api/agentic/chat', {
        message, // Your Express backend expects "message"
        history,
        file_paths
      });
      
      return response.data;
    } catch (error) {
      console.error('❌ Agentic chat error:', error.message);
      
      // Return a user-friendly error response
      return {
        success: false,
        response: "Sorry, I'm having trouble connecting to the AI service. Please try again.",
        data: null,
        file_outputs: [],
        message: error.message
      };
    }
  },

// In api.js - Update uploadFile function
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
    
    console.log('📤 Upload response:', response.data);
    return response.data;
  } catch (error) {
    console.error('❌ File upload error:', error);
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
  }
};

// For backward compatibility
export const authAPI = agenticAPI;

// Default export
export default agenticAPI;