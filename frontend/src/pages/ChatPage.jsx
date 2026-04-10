import { useState, useEffect, useCallback } from 'react';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import ChatWindow from '../components/ChatWindow';
import LoginModal from '../components/LoginModal';
import { useAuth } from '../context/AuthContext';
import { getChatSessions, getChatSession } from '../services/api';

export default function ChatPage() {
  const { user } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [chatKey, setChatKey] = useState(0);
  const [loadedMessages, setLoadedMessages] = useState(null);

  // Local session tracking for anonymous users
  const [localSessions, setLocalSessions] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('chat_sessions') || '[]');
    } catch {
      return [];
    }
  });

  // Message history cache (session_id -> messages[])
  const [messageCache, setMessageCache] = useState({});

  useEffect(() => {
    if (user) {
      loadSessions();
    }
  }, [user]);

  // Save local sessions to localStorage
  useEffect(() => {
    localStorage.setItem('chat_sessions', JSON.stringify(localSessions));
  }, [localSessions]);

  const loadSessions = async () => {
    try {
      const data = await getChatSessions();
      setSessions(data.results || data);
    } catch (err) {
      console.error('Failed to load sessions:', err);
    }
  };

  const handleNewChat = () => {
    setActiveSession(null);
    setLoadedMessages(null);
    setChatKey(prev => prev + 1);
  };

  const handleSessionSelect = async (sessionId) => {
    setActiveSession(sessionId);
    
    // Try to load messages from cache first
    if (messageCache[sessionId]) {
      setLoadedMessages(messageCache[sessionId]);
    } else if (user) {
      // Load from API for logged-in users
      try {
        const session = await getChatSession(sessionId);
        const msgs = (session.messages || []).map((m, i) => ({
          id: m.id || Date.now() + i,
          role: m.role,
          content: m.content,
          extractedData: m.extracted_data,
        }));
        setLoadedMessages(msgs);
        setMessageCache(prev => ({ ...prev, [sessionId]: msgs }));
      } catch (err) {
        console.error('Failed to load session:', err);
        setLoadedMessages([]);
      }
    } else {
      // For anonymous: load from cache (already stored)
      setLoadedMessages(messageCache[sessionId] || []);
    }

    setChatKey(prev => prev + 1);
  };

  const handleSessionCreated = (sessionId, title) => {
    setActiveSession(sessionId);

    // Add to local sessions list
    const newSession = {
      id: sessionId,
      title: title || 'New Chat',
      created_at: new Date().toISOString(),
    };

    setLocalSessions(prev => {
      const exists = prev.find(s => s.id === sessionId);
      if (exists) return prev.map(s => s.id === sessionId ? { ...s, title: title || s.title } : s);
      return [newSession, ...prev];
    });

    if (user) {
      loadSessions(); // Refresh from API
    }
  };

  // Cache messages when they change in ChatWindow
  const handleMessagesUpdate = useCallback((sessionId, messages) => {
    if (sessionId) {
      setMessageCache(prev => ({ ...prev, [sessionId]: messages }));
      
      // Update local session title from first extraction
      const botMsg = messages.find(m => m.extractedData?.full_name);
      if (botMsg) {
        const title = `Extraction: ${botMsg.extractedData.full_name}`;
        setLocalSessions(prev =>
          prev.map(s => s.id === sessionId ? { ...s, title } : s)
        );
      }
    }
  }, []);

  // Determine which sessions to show in sidebar
  const displaySessions = user ? sessions : localSessions;

  return (
    <div className="app-layout">
      <Sidebar
        sessions={displaySessions}
        activeSession={activeSession}
        onSessionSelect={handleSessionSelect}
        onNewChat={handleNewChat}
        onShowLogin={() => setShowLogin(true)}
        collapsed={sidebarCollapsed}
      />

      <div className="app-main">
        <Navbar onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)} />
        <ChatWindow
          key={chatKey}
          sessionId={activeSession}
          initialMessages={loadedMessages}
          onSessionCreated={handleSessionCreated}
          onMessagesUpdate={handleMessagesUpdate}
        />
      </div>

      {showLogin && <LoginModal onClose={() => setShowLogin(false)} />}
    </div>
  );
}
