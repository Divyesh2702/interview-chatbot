import { IoMenuOutline } from 'react-icons/io5';

export default function Navbar({ onToggleSidebar }) {
  return (
    <nav className="navbar">
      <div className="navbar-left">
        <button className="sidebar-toggle" onClick={onToggleSidebar}>
          <IoMenuOutline />
        </button>
        <span className="navbar-title">Interview Chatbot</span>
      </div>
      <div className="navbar-right">
        {/* Future: theme toggle, settings, etc. */}
      </div>
    </nav>
  );
}
