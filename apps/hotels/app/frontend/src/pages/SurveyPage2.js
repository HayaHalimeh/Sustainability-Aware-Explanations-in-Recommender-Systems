import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStudy, SURVEY_Page2_LIKERT_QUESTIONS } from '../context/StudyContext';

const LIKERT_SCALE = [
  { value: 1, label: 'Strongly Disagree' },
  { value: 2, label: 'Disagree' },
  { value: 3, label: 'Somewhat Disagree' },
  { value: 4, label: 'Neutral' },
  { value: 5, label: 'Somewhat Agree' },
  { value: 6, label: 'Agree' },
  { value: 7, label: 'Strongly Agree' },
];

function SurveyPage2() {
  const navigate = useNavigate();
  const { studyData, updateSurveyResponses } = useStudy();

  const [likertResponses, setLikertResponses] = useState(studyData.surveyResponses);

  // The 3 sustainable items from the recommendations
  const sustainableRecs = useMemo(() => {
    const { recommendations = [], recommendationOrder = [] } = studyData;
    const sustainableItems = recommendations.filter((r) => r.set === 'sustainable');
    // Preserve the shown order if possible
    const orderMap = new Map(recommendationOrder.map((id, i) => [Number(id), i]));
    return [...sustainableItems].sort(
      (a, b) => (orderMap.get(Number(a.id)) ?? 999) - (orderMap.get(Number(b.id)) ?? 999)
    );
  }, [studyData]);

  const handleLikertChange = (questionId, value) => {
    setLikertResponses((prev) => ({ ...prev, [questionId]: value }));
  };

  const isLikertComplete = SURVEY_Page2_LIKERT_QUESTIONS.every(
    (q) => likertResponses[q.id] !== undefined
  );

  const handleContinue = () => {
    updateSurveyResponses(likertResponses);
    navigate('/controls', { replace: true });
  };

  return (
    <div className="page">
      <div className="progress-container">
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: '67%' }} />
        </div>
        <div className="progress-text">Step 4.2 of 6</div>
      </div>

      <h1 className="page-title">Your Feedback</h1>
      <p className="page-subtitle">
          Please evaluate your experience with the explanations of your recommendations by rating the following statements. The explanations are the texts shown below each recommended hotel, telling you why it was recommended to you.

      </p>
      <section style={{ marginBottom: '40px' }}>
        {SURVEY_Page2_LIKERT_QUESTIONS.map((question) => (
          <div key={question.id} className="likert-container">
            <div className="likert-question">{question.question} <span className="required-mark">*</span></div>

            <div className="likert-scale">
              {LIKERT_SCALE.map((option) => (
                <div key={option.value} className="likert-option">
                  <input
                    type="radio"
                    id={`p2_${question.id}_${option.value}`}
                    name={`p2_${question.id}`}
                    value={option.value}
                    checked={likertResponses[question.id] === option.value}
                    onChange={() => handleLikertChange(question.id, option.value)}
                  />
                  <label htmlFor={`p2_${question.id}_${option.value}`}>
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
      </section>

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

export default SurveyPage2;
