import { IoCopyOutline, IoDownloadOutline } from 'react-icons/io5';
import { useState } from 'react';

export default function CandidateCard({ data }) {
  const [copied, setCopied] = useState(false);

  if (!data) return null;

  const handleCopy = () => {
    const text = Object.entries(data)
      .filter(([, v]) => v !== null && v !== '' && !(Array.isArray(v) && v.length === 0))
      .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
      .join('\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.full_name || 'candidate'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const personalFields = [
    { label: 'Age', value: data.age },
    { label: 'Date of Birth', value: data.date_of_birth },
    { label: 'Email', value: data.email },
    { label: 'Phone', value: data.phone },
  ];

  const educationFields = [
    { label: 'Education', value: data.education },
    { label: 'Passed Out Year', value: data.passed_out_year },
  ];

  const professionalFields = [
    { label: 'Experience', value: data.years_of_experience ? `${data.years_of_experience} years` : null },
    { label: 'Company', value: data.current_company },
    { label: 'Job Title', value: data.current_job_title },
  ];

  const renderFields = (fields) =>
    fields
      .filter(f => f.value !== null && f.value !== '' && f.value !== undefined)
      .map((f, i) => (
        <div key={i} className="candidate-field">
          <span className="candidate-field-label">{f.label}</span>
          <span className="candidate-field-value">{f.value}</span>
        </div>
      ));

  const hasPersonal = personalFields.some(f => f.value !== null && f.value !== '' && f.value !== undefined);
  const hasEducation = educationFields.some(f => f.value !== null && f.value !== '' && f.value !== undefined);
  const hasProfessional = professionalFields.some(f => f.value !== null && f.value !== '' && f.value !== undefined);

  return (
    <div className="candidate-card">
      <div className="candidate-card-header">
        <span className="candidate-card-name">
          {data.full_name || 'Unknown Candidate'}
        </span>
        <div className="candidate-card-actions">
          <button className="card-action-btn" onClick={handleCopy} title="Copy to clipboard">
            <IoCopyOutline /> {copied ? 'Copied!' : 'Copy'}
          </button>
          <button className="card-action-btn" onClick={handleDownload} title="Download JSON">
            <IoDownloadOutline /> JSON
          </button>
        </div>
      </div>

      <div className="candidate-card-body">
        {hasPersonal && (
          <div className="candidate-card-section">
            <div className="section-title">Personal</div>
            {renderFields(personalFields)}
          </div>
        )}

        {hasEducation && (
          <div className="candidate-card-section">
            <div className="section-title">Education</div>
            {renderFields(educationFields)}
          </div>
        )}

        {hasProfessional && (
          <div className="candidate-card-section">
            <div className="section-title">Professional</div>
            {renderFields(professionalFields)}
          </div>
        )}

        {data.skills && data.skills.length > 0 && (
          <div className="candidate-card-section">
            <div className="section-title">Skills</div>
            <div className="skills-container">
              {data.skills.map((skill, i) => (
                <span key={i} className="skill-tag">{skill}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
