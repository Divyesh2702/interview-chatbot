import { IoAddOutline, IoLogInOutline, IoLogOutOutline, IoChatbubbleEllipsesOutline } from 'react-icons/io5';
import { useAuth } from '../context/AuthContext';

export default function Sidebar({ 
  sessions, 
  activeSession, 
  onSessionSelect, 
  onNewChat, 
  onShowLogin, 
  collapsed 
}) {
  const { user, logout } = useAuth();

  return (
    <div className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        <button className="new-chat-btn" onClick={onNewChat}>
          <IoAddOutline /> <span>New Chat</span>
        </button>
      </div>

      <div className="sidebar-sessions">
        {sessions.length > 0 && (
          <div className="sidebar-section-label">Recent</div>
        )}
        
        {sessions.length === 0 && (
          <p className="no-sessions-text">
            {user
              ? 'No chats yet. Start a new conversation!'
              : 'Your chats will appear here.\nLog in to save them permanently.'}
          </p>
        )}

        {sessions.map((session) => (
          <div
            key={session.id}
            className={`session-item ${activeSession === session.id ? 'active' : ''}`}
            onClick={() => onSessionSelect(session.id)}
            title={session.title || 'New Chat'}
          >
            <IoChatbubbleEllipsesOutline style={{ 
              display: 'inline', 
              marginRight: '8px', 
              verticalAlign: 'middle',
              opacity: 0.5,
              fontSize: '0.85em'
            }} />
            {session.title || 'New Chat'}
          </div>
        ))}
      </div>

      <div className="sidebar-footer">
        {user ? (
          <div className="sidebar-user" onClick={logout}>
            <div className="sidebar-avatar">
              {user.username[0].toUpperCase()}
            </div>
            <span className="sidebar-user-name">{user.username}</span>
            <IoLogOutOutline style={{ marginLeft: 'auto', color: 'var(--text-tertiary)' }} />
          </div>
        ) : (
          <button className="login-btn-sidebar" onClick={onShowLogin}>
            <IoLogInOutline /> Log in to save chats
          </button>
        )}
      </div>
    </div>
  );
}
