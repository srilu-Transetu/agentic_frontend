// frontend/components/Chat/ChatInput.js
'use client';

import { useState } from 'react';
import agenticAPI from '@/services/api'; // ✅ Import the API service

export default function ChatInput({ onSendMessage, currentChatId, onSaveChat }) {
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  
  // ✅ THIS IS THE KEY FUNCTION THAT SENDS TO AI
  const handleSendMessage = async () => {
    if (!message.trim()) return;
    
    setLoading(true);
    console.log('📤 Sending message to AI:', message);
    
    try {
      // 1. First send to Agentic AI
      const aiResponse = await agenticAPI.chat(message);
      
      console.log('🤖 AI Response received:', aiResponse);
      
      // 2. Show the AI response
      if (aiResponse.success && onSendMessage) {
        onSendMessage({
          type: 'user',
          content: message,
          timestamp: new Date().toISOString()
        });
        
        onSendMessage({
          type: 'ai',
          content: aiResponse.response,
          timestamp: new Date().toISOString(),
          data: aiResponse.data
        });
      }
      
      // 3. Save chat to backend
      if (currentChatId && onSaveChat) {
        const chatData = {
          chatId: currentChatId,
          title: message.substring(0, 30) + '...',
          messages: [
            { role: 'user', content: message, timestamp: new Date().toISOString() },
            { role: 'assistant', content: aiResponse.response, timestamp: new Date().toISOString() }
          ],
          lastUpdated: new Date()
        };
        
        await onSaveChat(chatData);
      }
      
    } catch (error) {
      console.error('❌ Chat error:', error);
      
      // Show error to user
      if (onSendMessage) {
        onSendMessage({
          type: 'error',
          content: 'Failed to send message. Please try again.',
          timestamp: new Date().toISOString()
        });
      }
    } finally {
      setLoading(false);
      setMessage('');
    }
  };
  
  return (
    <div className="chat-input-container">
      <div className="input-group">
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Type your message..."
          onKeyPress={(e) => e.key === 'Enter' && !loading && handleSendMessage()}
          className="chat-input"
          disabled={loading}
        />
        <button
          onClick={handleSendMessage}
          disabled={loading || !message.trim()}
          className="send-button"
        >
          {loading ? (
            <>
              <span className="loading-spinner"></span>
              Sending...
            </>
          ) : 'Send'}
        </button>
      </div>
      
      {/* Test button - temporarily add this */}
      <button
        onClick={() => {
          console.log('🧪 Testing API connection...');
          agenticAPI.chat("Test message").then(res => {
            console.log('✅ Test successful:', res);
          }).catch(err => {
            console.error('❌ Test failed:', err);
          });
        }}
        style={{
          marginTop: '10px',
          padding: '5px 10px',
          background: '#f0f0f0',
          border: '1px solid #ccc',
          borderRadius: '4px',
          cursor: 'pointer'
        }}
      >
        🧪 Test API Connection
      </button>
    </div>
  );
}