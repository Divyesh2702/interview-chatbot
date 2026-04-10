import CandidateCard from './CandidateCard';
import { IoPersonCircle } from 'react-icons/io5';
import { RiRobot2Fill } from 'react-icons/ri';

export default function MessageBubble({ role, content, extractedData }) {
  const isUser = role === 'user';

  // Parse markdown-like bold text
  const renderContent = (text) => {
    if (!text) return null;
    const parts = text.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={i}>{part.slice(2, -2)}</strong>;
      }
      // Split by newlines
      return part.split('\n').map((line, j) => (
        <span key={`${i}-${j}`}>
          {j > 0 && <br />}
          {line}
        </span>
      ));
    });
  };

  return (
    <div className={`message-row ${isUser ? 'user' : 'assistant'}`}>
      {!isUser && (
        <div className="message-avatar bot-avatar">
          <RiRobot2Fill />
        </div>
      )}
      <div className={`message-content ${isUser ? 'user-content' : 'bot-content'}`}>
        {renderContent(content)}
        {!isUser && extractedData && <CandidateCard data={extractedData} />}
      </div>
      {isUser && (
        <div className="message-avatar user-avatar">
          <IoPersonCircle />
        </div>
      )}
    </div>
  );
}
