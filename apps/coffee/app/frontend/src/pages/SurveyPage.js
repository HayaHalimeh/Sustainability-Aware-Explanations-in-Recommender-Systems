import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStudy, SURVEY_Page1_LIKERT_QUESTIONS } from '../context/StudyContext';

const LIKERT_SCALE = [
  { value: 1, label: 'Strongly Disagree' },
  { value: 2, label: 'Disagree' },
  { value: 3, label: 'Somewhat Disagree' },
  { value: 4, label: 'Neutral' },
  { value: 5, label: 'Somewhat Agree' },
  { value: 6, label: 'Agree' },
  { value: 7, label: 'Strongly Agree' },
];

function SurveyPage() {
  const navigate = useNavigate();
  const { studyData, updateSurveyResponses } = useStudy();

  const [likertResponses, setLikertResponses] = useState(studyData.surveyResponses);

  // ✅ Find selected recommendation (image + explanation)
  const selectedRec = useMemo(() => {
    const { recommendations = [], selectedRecommendation } = studyData;
    if (selectedRecommendation === null || selectedRecommendation === undefined) return null;

    // Robust to number/string mismatch
    return (
      recommendations.find((r) => Number(r.id) === Number(selectedRecommendation)) || null
    );
  }, [studyData]);

  const handleLikertChange = (questionId, value) => {
    setLikertResponses((prev) => ({ ...prev, [questionId]: value }));
  };

  const isLikertComplete = SURVEY_Page1_LIKERT_QUESTIONS.every(
    (q) => likertResponses[q.id] !== undefined
  );

  const handleContinue = () => {
    updateSurveyResponses(likertResponses);
    navigate('/survey2', { replace: true });
  };

  return (
    <div className="page">
      <div className="progress-container">
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: '67%' }} />
        </div>
        <div className="progress-text">Step 4.1 of 6</div>
      </div>

      <h1 className="page-title">Your Feedback</h1>
      <p className="page-subtitle">

        Please describe your experience with the system by rating the following statements.
      </p>

      {/* ✅ Selected item (image + explanation) */}
      {/* {selectedRec && (
        <div className="selected-card-grid">
          <div className="recommendation-card selected compact">
            <img
              src={selectedRec.image}
              alt="Selected coffee"
              className="recommendation-image"
              onError={(e) => {
                e.target.src = 'https://via.placeholder.com/400x200?text=Coffee';
              }}
            />
            <div className="recommendation-content">
              <p className="recommendation-explanation">{selectedRec.explanation}</p>
              <span className="selected-badge">✓ Your selection</span>
            </div>
          </div>
        </div>
      )}

      {!selectedRec && (
        <p style={{ marginBottom: 24, opacity: 0.7 }}>
          (No selection found)
        </p>
      )} */}

      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '24px 28px', marginBottom: '24px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
        {SURVEY_Page1_LIKERT_QUESTIONS.map((question) => (
          <div key={question.id} className="likert-container">
            <div className="likert-question">{question.question} <span className="required-mark">*</span></div>

            <div className="likert-scale">
              {LIKERT_SCALE.map((option) => (
                <div key={option.value} className="likert-option">
                  <input
                    type="radio"
                    id={`${question.id}_${option.value}`}
                    name={question.id}
                    value={option.value}
                    checked={likertResponses[question.id] === option.value}
                    onChange={() => handleLikertChange(question.id, option.value)}
                  />
                  <label htmlFor={`${question.id}_${option.value}`}>
                    {option.value}
                  </label>
                </div>
              ))}
            </div>

            <div className="likert-labels">
              <span>Strongly Disagree</span>
              <span>Strongly Agree</span>
            </div>
          </div>
        ))}
      </div>

      <div className="nav-buttons">
        <button
          className="btn btn-primary"
          disabled={!isLikertComplete}
          onClick={handleContinue}
        >
          Continue to next step →
        </button>
      </div>
    </div>
  );
}

export default SurveyPage;
