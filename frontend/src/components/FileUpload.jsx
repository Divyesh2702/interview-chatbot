import { useRef } from 'react';
import { IoDocumentTextOutline, IoCloseCircle } from 'react-icons/io5';

export default function FileUpload({ selectedFile, onFileSelect, onFileRemove }) {
  const fileInputRef = useRef(null);

  const handleFileInput = (e) => {
    const file = e.target.files[0];
    if (file) validateAndSelect(file);
    e.target.value = ''; // Reset so same file can be re-selected
  };

  const validateAndSelect = (file) => {
    const allowed = ['.pdf', '.docx', '.txt'];
    const ext = '.' + file.name.split('.').pop().toLowerCase();
    if (!allowed.includes(ext)) {
      alert(`Unsupported file type. Allowed: ${allowed.join(', ')}`);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      alert('File size must be under 10 MB.');
      return;
    }
    onFileSelect(file);
  };

  const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  if (selectedFile) {
    return (
      <div className="file-badge">
        <IoDocumentTextOutline className="file-badge-icon" />
        <span className="file-badge-name">{selectedFile.name}</span>
        <span className="file-badge-size">{formatSize(selectedFile.size)}</span>
        <button className="file-badge-remove" onClick={onFileRemove}>
          <IoCloseCircle />
        </button>
      </div>
    );
  }

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.txt"
        onChange={handleFileInput}
        style={{ display: 'none' }}
      />
      <button
        className="input-action-btn"
        onClick={() => fileInputRef.current?.click()}
        title="Upload file (PDF, DOCX, TXT)"
      >
        <IoDocumentTextOutline />
      </button>
    </>
  );
}
