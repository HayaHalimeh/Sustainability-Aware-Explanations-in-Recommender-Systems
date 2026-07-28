import React, { useState } from 'react';
import { useStudy } from '../context/StudyContext';

function EndPage() {
  const { studyData, updateOpenFeedback, submitStudy } = useStudy();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const passedAttentionCheck = studyData.surveyResponses?.attention_check === 5;

  const handleFinish = async () => {
    setIsSubmitting(true);
    try {
      await submitStudy();
      setSubmitted(true);
    } catch (error) {
      console.error('Submission error:', error);
      alert('There was an error submitting your responses. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="page">
      <div className="progress-container">
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: '100%' }} />
        </div>
        <div className="progress-text">Complete!</div>
      </div>

      <div className="thank-you-container">
        <div className="thank-you-icon">🏨</div>
        
        <h1 className="page-title">Thank You!</h1>

        
        <p className="thank-you-message">
          We greatly appreciate your participation in this study. 
          <br />
          <br />
         Is there anything you would like to share with us about your experience?
        </p>

        <div className="open-feedback-container">
          <label className="form-label" htmlFor="openFeedback">
            
          </label>
          <textarea
            id="openFeedback"
            className="open-feedback-textarea"
            value={studyData.openFeedback}
            onChange={(e) => updateOpenFeedback(e.target.value)}
            rows={4}
            placeholder="Your thoughts (optional)..."
            disabled={submitted}
          />
        </div>

        {!submitted ? (
          <button
            className="btn btn-primary"
            style={{ marginTop: '24px' }}
            onClick={handleFinish}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Submitting...' : 'Submit Responses and Get Submission Code'}
          </button>
        ) : (
          <p className="thank-you-message">
            <br />
            Your responses have been recorded successfully. Please click on the link below to return to Prolific and get compensated for your time
            <br />
            <a
              href={passedAttentionCheck
                ? "https://app.prolific.com/submissions/complete?cc=C3IU4O19"
                : "https://app.prolific.com/submissions/complete?cc=C1DHBYFL"}
              target="_blank"
              rel="noopener noreferrer"
              className="prolific-link"
            >
              Return to Prolific
            </a>
          </p>
        )}

      </div>
    </div>
  );
}

export default EndPage;
