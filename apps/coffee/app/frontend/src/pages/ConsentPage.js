import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStudy } from '../context/StudyContext';

const INFO_SECTIONS = [
  {
    icon: '🙋',
    title: 'Participation',
    text: 'Your participation is entirely voluntary. You may decline or withdraw at any point without giving a reason. There are no academic, professional, or social consequences for not participating or ending early. Note: Compensation is only provided upon full completion of the study.',
  },
  {
    icon: '🛡️',
    title: 'Potential Risks',
    text: 'This study involves no physical, psychological, or social risks beyond those encountered in daily life. If you experience any distress, you may take a break or withdraw at any time.',
  },
  {
    icon: '🔐',
    title: 'Confidentiality',
    text: 'All responses are collected anonymously. No personally identifiable information is recorded. Your data will not be shared with third parties and will be deleted after the project is completed. Results are reported in aggregate form only.',
  },
  {
    icon: '💳',
    title: 'Compensation',
    text: 'Participants who fully complete all steps, pass the attention check, and submit the survey within a reasonable time frame will receive compensation. Compensation is not provided to participants who withdraw before completing the study, fail the attention check, or whose completion time is unusually fast or slow, as this may indicate inattentive or invalid responses.',
  },
  {
    icon: '🔒',
    title: 'Data Privacy — GDPR · Art. 13',
    text: 'In accordance with Art. 13 GDPR, data collected in this study will be used solely for research purposes, stored securely, and deleted after the project is completed.',
  },
  {
    icon: '📧',
    title: 'Contact',
    text: 'If you have questions about the study or your rights as a participant, contact: Haya Halimeh, Paderborn University — haya.halimeh@uni-paderborn.de',
  },
];

const CONSENTS = [
  { key: 'c1', text: 'I have read and understood the information above and consent to participate in this study.' },
  { key: 'c2', text: 'I understand that my participation is voluntary and that I may withdraw at any time.' },
  { key: 'c3', text: 'I have read the data privacy notice and consent to the processing of my data for research purposes.' },
  { key: 'c4', text: 'I confirm that I am 18 years of age or older.' },
];

function ConsentPage() {
  const navigate = useNavigate();
  const { updateConsent } = useStudy();
  const [consents, setConsents] = useState({ c1: false, c2: false, c3: false, c4: false });
  const allChecked = Object.values(consents).every(Boolean);
  const toggle = (key) => setConsents(prev => ({ ...prev, [key]: !prev[key] }));

  const handleStart = () => {
    updateConsent({ ...consents, consentedAt: new Date().toISOString() });
    navigate('/preferences');
  };

  return (
    <div className="page">
      <div className="progress-container">
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: '17%' }} />
        </div>
        <div className="progress-text">Step 1 of 6</div>
      </div>

      {/* Information sheet */}
      <div className="intro-info-panel">
        <p className="intro-info-panel-title">Study Information Sheet</p>
        <div className="intro-info-grid">
          {INFO_SECTIONS.map(({ icon, title, text }) => (
            <div key={title} className="intro-info-section">
              <div className="intro-info-section-header">
                <span className="intro-info-icon">{icon}</span>
                <span className="intro-info-title">{title}</span>
              </div>
              <p className="intro-info-text">{text}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Consent */}
      <div className="intro-consent-box">
        <p className="intro-consent-heading">Informed Consent</p>
        <p className="intro-consent-subheading">
          Please confirm each of the following before starting: <span className="required-mark">*</span>
        </p>
        {CONSENTS.map(({ key, text }) => (
          <label key={key} className={`intro-consent-item ${consents[key] ? 'checked' : ''}`}>
            <input
              type="checkbox"
              checked={consents[key]}
              onChange={() => toggle(key)}
              className="intro-consent-checkbox"
            />
            <span>{text} <span className="required-mark">*</span></span>
          </label>
        ))}
      </div>

      {/* CTA */}
      <div className="nav-buttons center" style={{ flexDirection: 'column', gap: '8px' }}>
        <button
          className="btn btn-primary"
          onClick={handleStart}
          disabled={!allChecked}
        >
          Start Study →
        </button>
        {!allChecked && (
          <p className="intro-consent-hint">Please confirm all statements above to continue.</p>
        )}
      </div>
    </div>
  );
}

export default ConsentPage;
