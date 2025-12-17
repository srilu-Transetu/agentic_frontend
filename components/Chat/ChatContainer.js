// frontend/components/Chat/ChatContainer.js
'use client';

import { useState, useEffect, useRef } from 'react';
import ChatInput from './ChatInput';
import agenticAPI from '@/services/api';

export default function ChatContainer() {
  const [messages, setMessages] = useState([]);
  const [currentChatId, setCurrentChatId] = useState(null);
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  
  // Initialize a new chat
  const initializeChat = () => {
    const chatId = `chat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    setCurrentChatId(chatId);
    console.log('📝 New chat initialized:', chatId);
    return chatId;
  };
  
  // Handle sending messages
  const handleSendMessage = (message) => {
    setMessages(prev => [...prev, message]);
  };
  
  // Save chat to backend
  const saveChatToBackend = async (chatData) => {
    try {
      console.log('💾 Saving chat to backend:', chatData.chatId);
      const response = await agenticAPI.saveChat(chatData);
      console.log('✅ Chat saved:', response);
      return response;
    } catch (error) {
      console.error('❌ Failed to save chat:', error);
      return null;
    }
  };
  
  // Test API connection on component mount
  useEffect(() => {
    // Initialize a chat
    initializeChat();
    
    // Test API connection
    console.log('🔍 Testing API on component mount...');
    
    // Test 1: Health check
    agenticAPI.healthCheck().then(res => {
      console.log('✅ Backend health:', res.message);
    }).catch(err => {
      console.error('❌ Health check failed:', err);
    });
    
    // Test 2: Agentic AI status
    agenticAPI.getStatus().then(res => {
      console.log('✅ Agentic AI status:', res.model_name, res.model_initialized);
    }).catch(err => {
      console.error('❌ Agentic status failed:', err);
    });
  }, []);
  
  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);
  
  return (
    <div className="chat-container">
      <div className="chat-header">
        <h2>Agentic AI Chat</h2>
        <div className="chat-info">
          <span>Chat ID: {currentChatId?.substring(0, 15)}...</span>
          <span>Messages: {messages.length}</span>
        </div>
      </div>
      
      <div className="messages-container">
        {messages.length === 0 ? (
          <div className="empty-state">
            <p>🤖 Welcome to Agentic AI!</p>
            <p>Start chatting to see responses here.</p>
          </div>
        ) : (
          messages.map((msg, index) => (
            <div key={index} className={`message ${msg.type}`}>
              <div className="message-header">
                <span className="message-role">
                  {msg.type === 'user' ? '👤 You' : 
                   msg.type === 'ai' ? '🤖 Agentic AI' : 
                   '⚠️ System'}
                </span>
                <span className="message-time">
                  {new Date(msg.timestamp).toLocaleTimeString()}
                </span>
              </div>
              <div className="message-content">{msg.content}</div>
              {msg.data && (
                <div className="message-meta">
                  <small>Confidence: {msg.data.confidence}%</small>
                </div>
              )}
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>
      
      <ChatInput
        onSendMessage={handleSendMessage}
        currentChatId={currentChatId}
        onSaveChat={saveChatToBackend}
      />
      
      {/* Debug panel */}
      <div className="debug-panel">
        <details>
          <summary>🔧 Debug Information</summary>
          <pre>
            Current Chat ID: {currentChatId || 'None'}
            Messages: {messages.length}
            Backend URL: https://agentic-system-1.onrender.com
            API Status: <span id="api-status">Testing...</span>
          </pre>
          <button onClick={() => {
            // Test chat directly
            agenticAPI.chat("Test from debug panel").then(res => {
              console.log('Debug test:', res);
              alert('✅ API is working! Check console for details.');
            }).catch(err => {
              console.error('Debug test failed:', err);
              alert('❌ API failed: ' + err.message);
            });
          }}>
            Test Chat API
          </button>
        </details>
      </div>
    </div>
  );
}