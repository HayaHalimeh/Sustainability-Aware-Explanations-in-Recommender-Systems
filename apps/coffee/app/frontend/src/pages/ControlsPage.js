import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  useStudy,
  BIOSPHERIC_LIKERT_QUESTIONS,
  DEMOGRAPHICS_OPTIONS,
  ITEM_EXPERIENCE_OPTIONS,
} from '../context/StudyContext';

const LIKERT_SCALE = [
  { value: 1, label: 'Strongly Disagree' },
  { value: 2},
  { value: 3},
  { value: 4},
  { value: 5},
  { value: 6},
  { value: 7, label: 'Strongly Agree' },
];

function ControlsPage() {
  const navigate = useNavigate();
  const { studyData, updateSurveyResponses, updateDemographics } = useStudy();

  const [biosphericResponses, setBiosphericResponses] = useState(studyData.surveyResponses);
  const [demographics, setDemographics] = useState(studyData.demographics);


  const handleLikertChange = (questionId, value) => {
    setBiosphericResponses((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleDemographicChange = (field, value) => {
    setDemographics((prev) => ({ ...prev, [field]: value }));
  };

  const isBiosphericComplete = BIOSPHERIC_LIKERT_QUESTIONS.every(
    (q) => biosphericResponses[q.id] !== undefined
  );

  const isDemographicsComplete =
    Object.keys(DEMOGRAPHICS_OPTIONS).every((field) => demographics[field]) &&
    Object.keys(ITEM_EXPERIENCE_OPTIONS).every((field) => demographics[field]);

  const isComplete = isBiosphericComplete && isDemographicsComplete;

  const handleSubmit = () => {
    updateSurveyResponses(biosphericResponses);
    updateDemographics(demographics);
    navigate('/thank-you', { replace: true });
  };

  return (
    <div className="page">
      <div className="progress-container">
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: '83%' }} />
        </div>
        <div className="progress-text">Step 5 of 6</div>
      </div>

      <h1 className="page-title">Tell Us About Yourself</h1>

      {/* Demographics card */}
      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '24px 28px', marginBottom: '24px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '20px', color: '#374151' }}>Demographics</h2>

          <div className="form-group">
            <label className="form-label">Age Range <span className="required-mark">*</span></label>
            <div className="radio-group">
              {DEMOGRAPHICS_OPTIONS.age.map((option) => (
                <label key={option} className="radio-option">
                  <input
                    type="radio"
                    name="age"
                    value={option}
                    checked={demographics.age === option}
                    onChange={() => handleDemographicChange('age', option)}
                  />
                  {option}
                </label>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Gender <span className="required-mark">*</span></label>
            <div className="radio-group">
              {DEMOGRAPHICS_OPTIONS.gender.map((option) => (
                <label key={option} className="radio-option">
                  <input
                    type="radio"
                    name="gender"
                    value={option}
                    checked={demographics.gender === option}
                    onChange={() => handleDemographicChange('gender', option)}
                  />
                  {option}
                </label>
              ))}
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Ethnicity <span className="required-mark">*</span></label>
            <div className="radio-group">
              {DEMOGRAPHICS_OPTIONS.ethnicity.map((option) => (
                <label key={option} className="radio-option">
                  <input
                    type="radio"
                    name="ethnicity"
                    value={option}
                    checked={demographics.ethnicity === option}
                    onChange={() => handleDemographicChange('ethnicity', option)}
                  />
                  {option}
                </label>
              ))}
            </div>
          </div>
      </div>

      {/* Coffee experience card */}
      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '24px 28px', marginBottom: '24px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '20px', color: '#374151' }}>Coffee Experience</h2>

          <div className="form-group">
            <label className="form-label">How often do you drink coffee? <span className="required-mark">*</span></label>
            <div className="radio-group">
              {ITEM_EXPERIENCE_OPTIONS.coffee_frequency.map((option) => (
                <label key={option} className="radio-option">
                  <input
                    type="radio"
                    name="coffee_frequency"
                    value={option}
                    checked={demographics.coffee_frequency === option}
                    onChange={() => handleDemographicChange('coffee_frequency', option)}
                  />
                  {option}
                </label>
              ))}
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Coffee expertise level <span className="required-mark">*</span></label>
            <div className="radio-group">
              {ITEM_EXPERIENCE_OPTIONS.coffee_expertise.map((option) => (
                <label key={option} className="radio-option">
                  <input
                    type="radio"
                    name="coffee_expertise"
                    value={option}
                    checked={demographics.coffee_expertise === option}
                    onChange={() => handleDemographicChange('coffee_expertise', option)}
                  />
                  {option}
                </label>
              ))}
            </div>
          </div>
      </div>

      {/* Biospheric values card */}
      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '24px 28px', marginBottom: '24px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '20px', color: '#374151' }}>Environmental Values</h2>

        {BIOSPHERIC_LIKERT_QUESTIONS.map((question) => (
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
                    checked={biosphericResponses[question.id] === option.value}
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
          disabled={!isComplete}
          onClick={handleSubmit}
        >
          Continue to next step →
        </button>
      </div>
    </div>
  );
}

export default ControlsPage;
