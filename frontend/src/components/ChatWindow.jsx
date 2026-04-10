import { useState, useRef, useEffect, useCallback } from 'react';
import { IoSend } from 'react-icons/io5';
import { RiRobot2Fill } from 'react-icons/ri';
import MessageBubble from './MessageBubble';
import FileUpload from './FileUpload';
import { sendChatMessage } from '../services/api';

export default function ChatWindow({ sessionId, initialMessages, onSessionCreated, onMessagesUpdate }) {
  const [messages, setMessages] = useState(initialMessages || []);
  const [input, setInput] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState(sessionId);
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    setCurrentSessionId(sessionId);
    if (initialMessages) {
      setMessages(initialMessages);
    } else if (!sessionId) {
      setMessages([]);
    }
  }, [sessionId, initialMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Notify parent of message changes for caching
  useEffect(() => {
    if (currentSessionId && messages.length > 0) {
      onMessagesUpdate?.(currentSessionId, messages);
    }
  }, [messages, currentSessionId, onMessagesUpdate]);

  const handleSend = async () => {
    const message = input.trim();
    if (!message && !selectedFile) return;
    if (loading) return;

    const userMsg = {
      id: Date.now(),
      role: 'user',
      content: selectedFile ? `${message || ''} [📎 ${selectedFile.name}]` : message,
    };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    const file = selectedFile;
    setSelectedFile(null);
    setLoading(true);

    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    try {
      const response = await sendChatMessage(message, file, currentSessionId);

      if (!currentSessionId && response.session_id) {
        setCurrentSessionId(response.session_id);
        const title = response.extracted_data?.full_name
          ? `Extraction: ${response.extracted_data.full_name}`
          : 'New Chat';
        onSessionCreated?.(response.session_id, title);
      }

      const botMsg = {
        id: Date.now() + 1,
        role: 'assistant',
        content: response.assistant_message,
        extractedData: response.extracted_data,
      };
      setMessages(prev => [...prev, botMsg]);
    } catch (err) {
      const errorMsg = {
        id: Date.now() + 1,
        role: 'assistant',
        content: `Sorry, something went wrong: ${err.response?.data?.error || err.message}`,
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleTextareaInput = () => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = Math.min(el.scrollHeight, 150) + 'px';
    }
  };

  const handleSuggestionClick = (text) => {
    setInput(text);
    setTimeout(() => {
      textareaRef.current?.focus();
      handleTextareaInput();
    }, 50);
  };

  const suggestions = [
    {
      emoji: '📝',
      title: 'Paste resume text',
      desc: 'Paste unstructured resume content and I\'ll extract the details.',
    },
    {
      emoji: '📄',
      title: 'Upload a file',
      desc: 'Upload PDF, DOCX, or TXT files for automatic parsing.',
    },
    {
      emoji: '💬',
      title: 'Describe a candidate',
      desc: '"Rahul, 28, Python developer at TCS..."',
    },
  ];

  return (
    <div className="chat-container">
      <div className="chat-messages">
        {messages.length === 0 && !loading ? (
          <div className="chat-empty">
            <div className="chat-empty-icon-wrapper">
              <div className="chat-empty-icon">
                <RiRobot2Fill />
              </div>
              <div className="chat-empty-icon-glow" />
            </div>
            <h2>Interview Data Extractor</h2>
            <p>
              Paste resume text, upload a file, or describe a candidate in natural
              language. I'll extract structured information for your interview pipeline.
            </p>
            <div className="chat-suggestions">
              {suggestions.map((s, i) => (
                <div
                  key={i}
                  className="suggestion-card"
                  onClick={() => {
                    if (i === 2) handleSuggestionClick('Rahul Sharma, age 28, born on 15th May 1997, email rahul@example.com, phone +91 98765 43210, B.Tech CS from VIT graduated in 2019, 5 years experience, currently Senior Developer at TCS, skills: Python, Django, React, AWS');
                  }}
                >
                  <span className="suggestion-card-emoji">{s.emoji}</span>
                  <h4>{s.title}</h4>
                  <p>{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              role={msg.role}
              content={msg.content}
              extractedData={msg.extractedData}
            />
          ))
        )}

        {loading && (
          <div className="message-row assistant">
            <div className="message-avatar bot-avatar">
              <RiRobot2Fill />
            </div>
            <div className="message-content bot-content">
              <div className="typing-indicator">
                <div className="typing-dot"></div>
                <div className="typing-dot"></div>
                <div className="typing-dot"></div>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className="chat-input-container">
        {selectedFile && (
          <FileUpload
            selectedFile={selectedFile}
            onFileSelect={setSelectedFile}
            onFileRemove={() => setSelectedFile(null)}
          />
        )}
        <div className="chat-input-wrapper">
          {!selectedFile && (
            <FileUpload
              selectedFile={null}
              onFileSelect={setSelectedFile}
              onFileRemove={() => setSelectedFile(null)}
            />
          )}
          <textarea
            ref={textareaRef}
            className="chat-input"
            placeholder="Paste resume text or describe a candidate..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onInput={handleTextareaInput}
            onKeyDown={handleKeyDown}
            rows={1}
          />
          <div className="input-actions">
            <button
              className="send-btn"
              onClick={handleSend}
              disabled={loading || (!input.trim() && !selectedFile)}
              title="Send message"
            >
              <IoSend />
            </button>
          </div>
        </div>
        <p className="chat-disclaimer">
          Powered by GPT-3.5 · Extracts candidate info from unstructured text
        </p>
      </div>
    </div>
  );
}
