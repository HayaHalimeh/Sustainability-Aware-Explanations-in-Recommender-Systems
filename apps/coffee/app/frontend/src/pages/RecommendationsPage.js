import React, { useMemo, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStudy } from '../context/StudyContext';
import greenLeafBadge from '../green_leaf_badge.png';
import studyConfig from '../studyConfig';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:8000';

const FEATURE_LABELS = {
  roast_level:    'Roast Level',
  caffeine:       'Caffeine',
  coffee_mixture: 'Coffee Mixture',
  flavor:         'Flavor',
  bean_type:      'Bean Type',
  intensity:      'Intensity',
};

const META_FIELDS = ['roast_level', 'caffeine', 'bean_type', 'intensity'];

const COFFEE_IMAGES = [
  { file: 'caldo.png',       name: 'Caldo Instant Coffee' },
  { file: 'harlow.png',      name: 'Harlow Instant Coffee' },
  { file: 'kettner.png',     name: 'Kettner Instant Coffee' },
  { file: 'solberg&co.png',  name: 'Solberg & Co Instant Coffee' },
  { file: 'varde.png',       name: 'Varde Instant Coffee' },
  { file: 'zolt.png',        name: 'Zolt Instant Coffee' },
];

function boldSustainabilityAttr(text, attr) {
  if (!text || !attr) return text;
  const parts = text.split(attr);
  return parts.map((part, i) =>
    i < parts.length - 1 ? <React.Fragment key={i}>{part}<strong>{attr}</strong></React.Fragment> : part
  );
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function SustainabilityIcon({ certification }) {
  const [visible, setVisible] = useState(false);
  if (!certification) return <span style={{ width: '2.5rem', display: 'inline-block' }} />;
  return (
    <span
      style={{ position: 'relative', display: 'inline-block', cursor: 'default' }}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onClick={(e) => e.stopPropagation()}
    >
      <img
        src={greenLeafBadge}
        alt="Sustainability badge"
        style={{ width: '2.5rem', height: '2.5rem', verticalAlign: 'middle', backgroundColor: '#2e7d32', borderRadius: '50%', padding: '1px' }}
      />
      {visible && (
        <span style={{
          position:      'absolute',
          top:           '50%',
          left:          'calc(100% + 8px)',
          transform:     'translateY(-50%)',
          whiteSpace:    'nowrap',
          zIndex:        1000,
          background:    '#f3f4f6',
          color:         '#1f2937',
          padding:       '6px 10px',
          borderRadius:  '6px',
          fontSize:      '0.78rem',
          boxShadow:     '0 2px 8px rgba(0,0,0,0.15)',
          pointerEvents: 'none',
        }}>
          Certified: <strong>{certification}</strong>
        </span>
      )}
    </span>
  );
}

function RecommendationsPage() {
  const navigate = useNavigate();
  const {
    studyData,
    selectRecommendation,
    startStep,
    endStep,
    updateDisplayAssignments,
    setSelectedCoffeeDisplay,
  } = useStudy();

  useEffect(() => {
    startStep('recommendations');
    return () => endStep('recommendations');
  }, [startStep, endStep]);

  const { recommendations = [], recommendationOrder = [], selectedRecommendation } = studyData;

  useEffect(() => {
    console.log('=== RecommendationsPage DEBUG ===');
    console.log('recommendations length:', recommendations.length);
    console.log('recommendations[0]:', recommendations[0]);
    console.log('recommendationOrder:', recommendationOrder);
    console.log('selectedRecommendation:', selectedRecommendation);

    const missing = recommendations
      .map((r, i) => ({ i, id: r?.id, hasSet: r?.set !== undefined, hasSignature: r?.signature_features !== undefined }))
      .filter((x) => !x.hasSet || !x.hasSignature);

    if (missing.length) {
      console.warn('Missing set/signature_features in:', missing);
    } else if (recommendations.length) {
      console.log('All recs have set + signature_features ✅');
    }
  }, [recommendations, recommendationOrder, selectedRecommendation]);

  const orderedRecommendations = useMemo(() => {
    if (!recommendations.length) return [];
    const map = new Map(recommendations.map(r => [r.id, r]));
    const ordered = [];
    for (const id of recommendationOrder) {
      const rec = map.get(id);
      if (rec) ordered.push(rec);
      map.delete(id);
    }
    for (const rec of map.values()) ordered.push(rec);
    return ordered;
  }, [recommendations, recommendationOrder]);

  const imageAssignments = useMemo(() => {
    if (!orderedRecommendations.length) return {};
    const picked = shuffle([...COFFEE_IMAGES]).slice(0, orderedRecommendations.length);
    return Object.fromEntries(
      orderedRecommendations.map((r, i) => [r.id, picked[i]])
    );
  }, [orderedRecommendations]);

  const coffeeNameMap = useMemo(() =>
    Object.fromEntries(Object.entries(imageAssignments).map(([id, { name }]) => [id, name])),
  [imageAssignments]);

  const shuffledImages = useMemo(() =>
    Object.fromEntries(Object.entries(imageAssignments).map(([id, { file }]) => [id, `${API_BASE}/images/${file}`])),
  [imageAssignments]);

  useEffect(() => {
    if (!Object.keys(imageAssignments).length) return;
    updateDisplayAssignments({ assignments: imageAssignments });
  }, [imageAssignments, updateDisplayAssignments]);

  const [expandedId, setExpandedId] = useState(null);

  const handleToggleExpand = (id) => setExpandedId(prev => prev === id ? null : id);

  const handleSelect = (id) => {
    selectRecommendation(id);
    setSelectedCoffeeDisplay(coffeeNameMap[id], shuffledImages[id]);
  };

  const handleContinue = () => {
    if (selectedRecommendation != null) {
      endStep('recommendations');
      navigate('/survey');
    }
  };

  if (!orderedRecommendations.length) {
    return (
      <div className="page">
        <h1 className="page-title">Your Personalized Instant Coffee Recommendations</h1>
        <p className="page-subtitle">
          No recommendations yet — please go back and submit your preferences.
        </p>
        <button className="btn btn-secondary" onClick={() => navigate('/preferences')}>
          ← Back to Preferences
        </button>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="progress-container">
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: '50%' }} />
        </div>
        <div className="progress-text">Step 3 of 6</div>
      </div>

      <h1 className="page-title">Your Personalized Instant Coffee Recommendations</h1>
      <p className="page-subtitle">
        Below are the system's recommendations for you, together with an explanation of why each product was recommended. Please select the product you find most appealing and would consider purchasing in real life.
      </p>

      <div className="recommendations-grid">
        {orderedRecommendations.map((rec) => {
          const isExpanded = expandedId === rec.id;
          const isSelected = selectedRecommendation === rec.id;
          return (
            <div
              key={rec.id}
              className={`recommendation-card ${isSelected ? 'selected' : ''}`}
            >
              <div className="recommendation-content">

                {/* Coffee name */}
                <h3 style={{ margin: '0 0 8px 0', fontSize: '1.1rem', fontWeight: 600 }}>
                  {coffeeNameMap[rec.id]}
                </h3>

                {/* Explanation — grows to fill available card height */}
                <div className="recommendation-explanation-row">
                  <p className="recommendation-explanation">
                    {studyConfig.sustainable_prompt_style === 'generic'
                      ? rec.explanation
                      : boldSustainabilityAttr(rec.explanation, rec.sustainability_attribute)}
                  </p>
                </div>

                {/* Bottom section — always pinned to the bottom of the card */}
                <div style={{ marginTop: 'auto' }}>
                  {/* Badge + More Details row */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '8px' }}>
                    {(() => {
                      if (studyConfig.sustainable_prompt_style === 'generic') return <img src={greenLeafBadge} alt="" style={{ width: '2.5rem', height: '2.5rem', visibility: 'hidden' }} />;
                      if (!rec.sustainability_attribute) return <img src={greenLeafBadge} alt="" style={{ width: '2.5rem', height: '2.5rem', visibility: 'hidden' }} />;
                      return <SustainabilityIcon certification={rec.sustainability_attribute} />;
                    })()}
                    <span
                      className="product-info-icon"
                      style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}
                      onClick={() => handleToggleExpand(rec.id)}
                    >
                      {isExpanded ? 'Less Details ⓘ' : 'More Details ⓘ'}
                    </span>
                  </div>

                  {/* Expanded: image + coffee attributes */}
                  {isExpanded && (
                    <div style={{ marginTop: '12px' }}>
                      <img
                        src={shuffledImages[rec.id]}
                        alt="Coffee recommendation"
                        className="recommendation-image"
                        style={{ marginBottom: '10px' }}
                        onError={(e) => { e.target.src = 'https://via.placeholder.com/400x200?text=Coffee'; }}
                      />
                      {(() => {
                        const attrs = META_FIELDS
                          .map(key => ({ label: FEATURE_LABELS[key], value: rec[key] }))
                          .filter(e => e.value != null && e.value !== '');
                        if (!attrs.length) return null;
                        const textStyle = { fontSize: '0.95rem', color: '#666', lineHeight: 1.6, marginTop: '4px' };
                        return (
                          <div style={{ marginTop: '8px' }}>
                            {attrs.map(({ label, value }) => (
                              <p key={label} style={textStyle}>
                                <strong>{label}:</strong> {String(value).charAt(0).toUpperCase() + String(value).slice(1)}
                              </p>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* Select button */}
                  <button
                    className={`btn ${isSelected ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ marginTop: '12px', width: '100%', padding: '8px' }}
                    onClick={() => handleSelect(rec.id)}
                  >
                    {isSelected ? '✓ Selected' : 'Select this coffee'}
                  </button>
                </div>

              </div>
            </div>
          );
        })}
      </div>

      <button
        className="btn btn-primary"
        disabled={selectedRecommendation == null}
        onClick={handleContinue}
      >
        Continue to Survey →
      </button>
    </div>
  );
}

export default RecommendationsPage;
