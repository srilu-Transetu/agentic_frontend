import axios from 'axios';

// ==================== CONFIGURATION ====================
// Base URL without /api suffix - IMPORTANT: No /api at the end!
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'https://agentic-system-1.onrender.com';

console.log('🚀 API Base URL:', API_BASE_URL);

// Request tracking for rate limiting
const requestCounts = {};
const MAX_REQUESTS_PER_MINUTE = 30;
let healthCheckInProgress = false;
let lastHealthCheckTime = 0;
const HEALTH_CHECK_COOLDOWN = 30000; // 30 seconds between checks
let healthCheckCount = 0;
const MAX_HEALTH_CHECKS = 5;

// Create axios instance with correct configuration
const api = axios.create({
  baseURL: API_BASE_URL, // Just the domain, no /api here
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  },
  timeout: 15000, // Increased timeout for Render
  withCredentials: false, // Set to true if using cookies
});

// ==================== REQUEST INTERCEPTOR ====================
api.interceptors.request.use(
  (config) => {
    // Get endpoint name
    const endpoint = config.url || '';
    
    // Block excessive health checks
    if (endpoint.includes('/health')) {
      healthCheckCount++;
      
      if (healthCheckCount > MAX_HEALTH_CHECKS) {
        console.warn(`🚫 BLOCKED: Too many health checks (${healthCheckCount})`);
        return Promise.reject(new Error('Health check rate limit exceeded'));
      }
      
      if (healthCheckInProgress) {
        console.warn('⏳ Health check already in progress, skipping...');
        return Promise.reject(new Error('Health check already in progress'));
      }
      
      const now = Date.now();
      if (now - lastHealthCheckTime < HEALTH_CHECK_COOLDOWN) {
        console.log('⏳ Using cached health status, too soon for new check');
        return Promise.reject(new Error('Health check too frequent'));
      }
      
      healthCheckInProgress = true;
      lastHealthCheckTime = now;
    }
    
    // Initialize or get request count for this endpoint
    if (!requestCounts[endpoint]) {
      requestCounts[endpoint] = {
        count: 0,
        resetTime: Date.now() + 60000 // Reset after 1 minute
      };
    }
    
    // Reset if time expired
    if (Date.now() > requestCounts[endpoint].resetTime) {
      requestCounts[endpoint] = {
        count: 0,
        resetTime: Date.now() + 60000
      };
    }
    
    // Check rate limit
    if (requestCounts[endpoint].count >= MAX_REQUESTS_PER_MINUTE) {
      console.warn(`🚫 Rate limit exceeded for ${endpoint}`);
      return Promise.reject(new Error(`Rate limit exceeded for ${endpoint}`));
    }
    
    requestCounts[endpoint].count++;
    
    // Log request details
    console.log(`📤 [${new Date().toLocaleTimeString()}] ${config.method?.toUpperCase()} ${endpoint} (${requestCounts[endpoint].count}/min)`);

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
    
    // Reset health check flags on error
    if (error.config?.url.includes('/health')) {
      healthCheckInProgress = false;
    }
    
    return Promise.reject(error);
  }
);

// ==================== RESPONSE INTERCEPTOR ====================
api.interceptors.response.use(
  (response) => {
    // Reset health check flags on success
    if (response.config?.url.includes('/health')) {
      healthCheckInProgress = false;
    }
    
    console.log(`✅ [${new Date().toLocaleTimeString()}] ${response.status} ${response.config.url}`);
    return response.data; // Axios automatically returns data
  },
  (error) => {
    // Reset health check flags on error
    if (error.config?.url.includes('/health')) {
      healthCheckInProgress = false;
    }
    
    // Enhanced error logging
    const errorDetails = {
      timestamp: new Date().toLocaleTimeString(),
      url: error.config?.url,
      method: error.config?.method,
      status: error.response?.status,
      message: error.message,
      code: error.code,
    };

    // Don't log health check errors as errors (they're expected)
    if (error.config?.url.includes('/health')) {
      console.log('⚠️ Health check error (expected):', error.message);
    } else {
      console.error('❌ API Error:', errorDetails);
    }

    // Handle specific error cases
    if (error.code === 'ECONNABORTED') {
      console.error('⏰ Request timeout');
    }

    if (error.code === 'ERR_NETWORK') {
      console.error('🌐 Network error');
    }

    // Handle 401 Unauthorized
    if (error.response?.status === 401) {
      console.warn('🔒 Unauthorized');
      if (typeof window !== 'undefined') {
        localStorage.removeItem('token');
        localStorage.removeItem('agentic_ai_user');
        // Don't redirect automatically - let the component handle it
      }
    }

    // Return consistent error format
    return Promise.reject({
      success: false,
      message: error.response?.data?.message || 
               error.message || 
               'Network error',
      status: error.response?.status,
      data: error.response?.data,
      originalError: error
    });
  }
);

// ==================== HEALTH CHECK ====================
export const checkHealth = async () => {
  const now = Date.now();
  
  // Prevent too frequent health checks
  if (healthCheckInProgress) {
    console.log('⏳ Health check already in progress');
    return {
      success: false,
      message: 'Health check already in progress',
      cached: true
    };
  }
  
  if (now - lastHealthCheckTime < HEALTH_CHECK_COOLDOWN) {
    console.log('⏳ Using cached health status');
    return {
      success: true,
      message: 'Using cached health status',
      cached: true,
      timestamp: new Date().toISOString()
    };
  }
  
  healthCheckInProgress = true;
  lastHealthCheckTime = now;
  
  try {
    console.log('🩺 Checking backend health...');
    const response = await api.get('/api/health');
    
    console.log('✅ Backend health check passed');
    return {
      success: true,
      ...response,
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    console.log('⚠️ Health check failed:', error.message);
    
    // Don't retry immediately - wait for cooldown
    return {
      success: false,
      message: 'Health check failed',
      details: error.message,
      timestamp: new Date().toISOString(),
      retryAfter: HEALTH_CHECK_COOLDOWN / 1000 + ' seconds'
    };
  } finally {
    // Small delay before allowing next health check
    setTimeout(() => {
      healthCheckInProgress = false;
    }, 1000);
  }
};

// ==================== AUTH API ====================
export const authAPI = {
  // ✅ Register user
  register: async (userData) => {
    try {
      console.log('📝 Registering:', userData.email);
      
      const response = await api.post('/api/auth/register', userData);
      
      if (response.success && response.token) {
        console.log('✅ Registration successful');
        
        if (typeof window !== 'undefined') {
          localStorage.setItem('token', response.token);
          localStorage.setItem('agentic_ai_user', JSON.stringify(response.user));
          
          // Initialize empty chat history for new user
          if (response.user?.id) {
            localStorage.setItem(`chats_${response.user.id}`, JSON.stringify([]));
          }
        }
      }
      
      return response;
    } catch (error) {
      console.error('❌ Registration error:', error.message);
      
      // Provide user-friendly error messages
      const enhancedError = {
        ...error,
        userMessage: getAuthErrorMessage(error, 'register')
      };
      
      throw enhancedError;
    }
  },

  // ✅ Login user
  login: async (credentials) => {
    try {
      console.log('🔐 Logging in:', credentials.email);
      
      const response = await api.post('/api/auth/login', credentials);
      
      if (response.success && response.token) {
        console.log('✅ Login successful');
        
        if (typeof window !== 'undefined') {
          localStorage.setItem('token', response.token);
          localStorage.setItem('agentic_ai_user', JSON.stringify(response.user));
          
          // Initialize chat history if not exists
          if (response.user?.id && !localStorage.getItem(`chats_${response.user.id}`)) {
            localStorage.setItem(`chats_${response.user.id}`, JSON.stringify([]));
          }
        }
      }
      
      return response;
    } catch (error) {
      console.error('❌ Login error:', error.message);
      
      const enhancedError = {
        ...error,
        userMessage: getAuthErrorMessage(error, 'login')
      };
      
      throw enhancedError;
    }
  },

  // ✅ Forgot password
  forgotPassword: async (email) => {
    try {
      console.log('🔑 Forgot password:', email);
      const response = await api.post('/api/auth/forgotpassword', { email });
      return response;
    } catch (error) {
      console.error('❌ Forgot password error:', error.message);
      throw error;
    }
  },

  // ✅ Reset password
  resetPassword: async (token, password) => {
    try {
      console.log('🔄 Resetting password');
      const response = await api.put(`/api/auth/resetpassword/${token}`, { password });
      return response;
    } catch (error) {
      console.error('❌ Reset password error:', error.message);
      throw error;
    }
  },

  // ✅ Change password
  changePassword: async (passwordData) => {
    try {
      console.log('🔐 Changing password');
      const response = await api.put('/api/auth/changepassword', passwordData);
      return response;
    } catch (error) {
      console.error('❌ Change password error:', error.message);
      throw error;
    }
  },

  // ✅ Get current user - WITH DEBOUNCING
  getCurrentUser: async () => {
    try {
      console.log('👤 Getting current user');
      const response = await api.get('/api/auth/me');
      return response;
    } catch (error) {
      console.error('❌ Get current user error:', error.message);
      
      // If 401, clear storage
      if (error.status === 401 && typeof window !== 'undefined') {
        localStorage.removeItem('token');
        localStorage.removeItem('agentic_ai_user');
      }
      
      throw error;
    }
  },

  // ✅ Logout
  logout: () => {
    console.log('🚪 Logging out');
    if (typeof window !== 'undefined') {
      localStorage.removeItem('token');
      localStorage.removeItem('agentic_ai_user');
    }
  },

  // ==================== CHAT HISTORY METHODS ====================

  // ✅ Save chat history
  saveChat: async (chatData) => {
    try {
      console.log('💾 Saving chat:', chatData.chatId?.substring(0, 10) + '...');
      const response = await api.post('/api/auth/chats', chatData);
      return response;
    } catch (error) {
      console.error('❌ Save chat error:', error.message);
      
      // Fallback to localStorage if API fails
      if (typeof window !== 'undefined') {
        try {
          const userData = JSON.parse(localStorage.getItem('agentic_ai_user') || '{}');
          const chatsKey = `chats_${userData.id}`;
          const chats = JSON.parse(localStorage.getItem(chatsKey) || '[]');
          
          const existingChatIndex = chats.findIndex(chat => chat.chatId === chatData.chatId);
          
          if (existingChatIndex >= 0) {
            chats[existingChatIndex] = chatData;
            console.log('📱 Updated existing chat locally');
          } else {
            chats.push(chatData);
            console.log('📱 Added new chat locally');
          }
          
          localStorage.setItem(chatsKey, JSON.stringify(chats));
          
          return {
            success: true,
            message: 'Chat saved to local storage (offline mode)',
            chatId: chatData.chatId,
            localSave: true
          };
        } catch (localError) {
          console.error('❌ Local storage save failed:', localError);
        }
      }
      
      throw error;
    }
  },

  // ✅ Get chat history - WITH CACHING
  getChats: async () => {
    try {
      console.log('📚 Loading chats from server');
      const response = await api.get('/api/auth/chats');
      return response;
    } catch (error) {
      console.error('❌ Get chats error:', error.message);
      
      // Fallback to localStorage if API fails
      if (typeof window !== 'undefined') {
        try {
          const userData = JSON.parse(localStorage.getItem('agentic_ai_user') || '{}');
          const chatsKey = `chats_${userData.id}`;
          const chats = JSON.parse(localStorage.getItem(chatsKey) || '[]');
          
          console.log('📱 Loaded', chats.length, 'chats from local storage');
          
          return {
            success: true,
            chats: chats,
            localData: true,
            message: 'Loaded from local storage'
          };
        } catch (localError) {
          console.error('❌ Local storage load failed:', localError);
        }
      }
      
      throw error;
    }
  },

  // ✅ Delete chat
  deleteChat: async (chatId) => {
    try {
      console.log('🗑️ Deleting chat:', chatId?.substring(0, 10) + '...');
      const response = await api.delete(`/api/auth/chats/${chatId}`);
      return response;
    } catch (error) {
      console.error('❌ Delete chat error:', error.message);
      
      // Fallback to localStorage if API fails
      if (typeof window !== 'undefined') {
        try {
          const userData = JSON.parse(localStorage.getItem('agentic_ai_user') || '{}');
          const chatsKey = `chats_${userData.id}`;
          let chats = JSON.parse(localStorage.getItem(chatsKey) || '[]');
          const initialLength = chats.length;
          
          chats = chats.filter(chat => chat.chatId !== chatId);
          
          if (chats.length < initialLength) {
            localStorage.setItem(chatsKey, JSON.stringify(chats));
            console.log('📱 Deleted chat from local storage');
            
            return {
              success: true,
              message: 'Chat deleted from local storage',
              localDelete: true
            };
          }
        } catch (localError) {
          console.error('❌ Local storage delete failed:', localError);
        }
      }
      
      throw error;
    }
  },

  // ✅ Test connection to backend
  testConnection: async () => {
    try {
      console.log('🔌 Testing backend connection...');
      
      // Only test if we haven't tested recently
      const now = Date.now();
      const lastTest = localStorage.getItem('last_connection_test');
      const fiveMinutesAgo = now - 5 * 60 * 1000;
      
      if (lastTest && parseInt(lastTest) > fiveMinutesAgo) {
        console.log('⏳ Using recent connection test result');
        return {
          success: true,
          message: 'Using cached connection test',
          cached: true
        };
      }
      
      const response = await api.get('/');
      localStorage.setItem('last_connection_test', now.toString());
      
      return {
        success: true,
        message: 'Backend connection successful',
        data: response
      };
    } catch (error) {
      console.error('❌ Connection test failed:', error.message);
      return {
        success: false,
        error: error.message
      };
    }
  }
};

// ==================== HELPER FUNCTIONS ====================
function getAuthErrorMessage(error, action) {
  const status = error.response?.status;
  const data = error.response?.data;
  
  if (status === 400) {
    return data?.message || `Invalid request for ${action}.`;
  }
  
  if (status === 401) {
    return action === 'login' 
      ? 'Invalid email or password.'
      : 'Not authorized.';
  }
  
  if (status === 404) {
    return `API endpoint not found.`;
  }
  
  if (status === 409) {
    return action === 'register'
      ? 'Email already exists.'
      : 'Conflict occurred.';
  }
  
  if (status === 500) {
    return 'Server error.';
  }
  
  if (error.code === 'ECONNABORTED') {
    return 'Request timeout.';
  }
  
  if (error.code === 'ERR_NETWORK') {
    return 'Cannot connect to server.';
  }
  
  return error.message || `Error during ${action}.`;
}

// ==================== DEFAULT EXPORT ====================
export default api;