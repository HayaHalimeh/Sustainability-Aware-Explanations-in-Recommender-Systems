import React from 'react';
import { useNavigate } from 'react-router-dom';

const STEPS = [
  { number: 1, label: 'Provide informed consent' },
  { number: 2, label: 'Choose your instant coffee preferences' },
  { number: 3, label: 'View personalized instant coffee recommendations and select your preferred product' },
  { number: 4, label: 'Complete a short survey about your experience' },
  { number: 5, label: 'Complete a short survey about yourself' },
  { number: 6, label: 'End the study and provide feedback' },
];

function IntroPage() {
  const navigate = useNavigate();

  return (
    <div className="page">
      {/* Header */}
      <div className="intro-header">
        <h1 className="intro-main-title">☕ Instant Coffee Recommendations</h1>
        <p className="intro-subtitle">Study · ~6 minutes</p>
        <p className="intro-welcome">
          Welcome! This study is about instant coffee recommendations. It investigates how people interact with personalised
          product recommendations, with the goal of improving future recommendation systems.
          <br />
          The study consists of the following steps:
        </p>
      </div>

      {/* Study steps */}
      <div className="intro-steps">
        {STEPS.map(({ number, label }) => (
          <div key={number} className="intro-step-card">
            <div className="intro-step-number">{number}</div>
            <p className="intro-step-label">{label}</p>
          </div>
        ))}
      </div>

      {/* CTA */}
      <div className="nav-buttons center">
        <button className="btn btn-primary" onClick={() => navigate('/consent')}>
          Next →
        </button>
      </div>
    </div>
  );
}

export default IntroPage;
