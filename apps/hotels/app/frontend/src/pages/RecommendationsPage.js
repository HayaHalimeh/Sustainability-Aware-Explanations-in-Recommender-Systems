import React, { useMemo, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStudy } from '../context/StudyContext';

const FACILITY_KEYS = [
  { key: 'Air conditioning',                                label: 'Air Conditioning' },
  { key: 'Bar',                                             label: 'Bar' },
  { key: 'Course or trainer offers in the area of fitness', label: 'Fitness / Trainer' },
  { key: 'Elevator',                                        label: 'Elevator' },
  { key: 'Fully wheelchair accessible',                     label: 'Wheelchair Accessible' },
  { key: 'Garage/parking lot',                              label: 'Parking' },
  { key: 'Garden',                                          label: 'Garden' },
  { key: 'Jacuzzi',                                         label: 'Jacuzzi' },
  { key: 'Pool',                                            label: 'Pool' },
  { key: 'Massage',                                         label: 'Massage' },
  { key: 'Minibar/refrigerator',                            label: 'Minibar / Refrigerator' },
  { key: 'Pets allowed',                                    label: 'Pets Allowed' },
  { key: 'Restaurant',                                      label: 'Restaurant' },
  { key: 'Co working space',                                label: 'Co-working Space' },
  { key: 'Sauna',                                           label: 'Sauna' },
  { key: 'Smart TV (streaming)',                            label: 'Smart TV' },
  { key: 'Wi-Fi',                                           label: 'Wi-Fi' },
];

const CERT_ICONS = {
  'Austrian Ecolabel': 'Austrian Ecolabel',
  'Green Key':         'Green Key',
  'EU Ecolabel':       'EU Ecolabel',
  'Earthcheck':        'Earthcheck',
  'Green Sign':        'Green Sign',
  'Green Globe':       'Green Globe',
};

function parseCerts(certString) {
  if (!certString) return [];
  return Object.keys(CERT_ICONS).filter(cert => certString.includes(cert));
}

function boldCertsInText(text) {
  if (!text) return text;
  const certNames = Object.keys(CERT_ICONS);
  const pattern = new RegExp(`(${certNames.map(c => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'g');
  const parts = text.split(pattern);
  return parts.map((part, i) =>
    certNames.includes(part) ? <strong key={i}>{part}</strong> : part
  );
}

function SustainabilityIcon({ certs }) {
  const [visible, setVisible] = useState(false);
  return (
    <span
      style={{ position: 'relative', display: 'inline-block', cursor: 'default' }}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onClick={(e) => e.stopPropagation()}
    >
      <img src="/green_leaf_badge.png" alt="Sustainability badge" style={{ width: '2.5rem', height: '2.5rem', verticalAlign: 'middle', backgroundColor: '#2e7d32', borderRadius: '50%', padding: '1px' }} />
      {visible && (
        <span
          style={{
            position:        'absolute',
            top:             '50%',
            left:            'calc(100% + 8px)',
            transform:       'translateY(-50%)',
            whiteSpace:      'nowrap',
            zIndex:          1000,
            background:      '#f3f4f6',
            color:           '#1f2937',
            padding:         '6px 10px',
            borderRadius:    '6px',
            fontSize:        '0.78rem',
            boxShadow:       '0 2px 8px rgba(0,0,0,0.15)',
            pointerEvents:   'none',
          }}
        >
          Eco-certified: <strong>{certs.join(', ')}</strong>
        </span>
      )}
    </span>
  );
}

function HotelInfoIcon({ rec }) {
  const [visible, setVisible] = useState(false);

  const availableFacilities = FACILITY_KEYS
    .filter(({ key }) => rec[key] === true || rec[key] === 'True')
    .map(({ label }) => label);

  const extraEntries = [];
  if (rec.distance_label) extraEntries.push({ label: 'Distance', value: rec.distance_label });

  if (!availableFacilities.length && !extraEntries.length) return null;

  return (
    <div style={{ textAlign: 'right' }}>
    <span
      className="product-info-icon"
      style={{ position: 'relative', display: 'inline-block' }}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onClick={(e) => e.stopPropagation()}
    >
      More Details ⓘ
      {visible && (
        <span
          className="product-info-tooltip"
          style={{
            position:  'absolute',
            bottom:    '130%',
            right:     0,
            left:      'auto',
            transform: 'none',
            zIndex:    1000,
          }}
        >
          <ul className="product-info-list">
            {extraEntries.map(({ label, value }) => (
              <li key={label}>
                <span className="product-info-label">{label}:</span>{' '}
                <span className="product-info-value">{value}</span>
              </li>
            ))}
            {availableFacilities.length > 0 && (
              <li>
                <span className="product-info-label">Facilities:</span>{' '}
                <span className="product-info-value">{availableFacilities.join(', ')}</span>
              </li>
            )}
          </ul>
        </span>
      )}
    </span>
    </div>
  );
}

const HOTEL_NAMES = ['Hotel Bauer', 'Hotel Weber', 'Hotel Kolbeck', 'Hotel Wandl'];

function RecommendationsPage() {
  const navigate = useNavigate();
  const { studyData, selectRecommendation, startStep, endStep, updateDisplayAssignments } = useStudy();

  useEffect(() => {
    startStep('recommendations');
    return () => endStep('recommendations');
  }, [startStep, endStep]);

  const {
    recommendations = [],
    recommendationOrder = [],
    selectedRecommendation,
  } = studyData;

  useEffect(() => {
    console.log('=== RecommendationsPage DEBUG ===');
    console.log('recommendations length:', recommendations.length);
    console.log('recommendations[0]:', recommendations[0]);
    console.log('recommendationOrder:', recommendationOrder);
    console.log('selectedRecommendation:', selectedRecommendation);

    const missing = recommendations
      .map((r, i) => ({
        i,
        id:           r?.id,
        hasSet:       r?.set !== undefined,
        hasSignature: r?.signature_features !== undefined,
      }))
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

  const hotelNameMap = useMemo(() => {
    if (!orderedRecommendations.length) return {};
    const names = [...HOTEL_NAMES];
    for (let i = names.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [names[i], names[j]] = [names[j], names[i]];
    }
    return Object.fromEntries(orderedRecommendations.map((r, i) => [r.id, names[i % names.length]]));
  }, [orderedRecommendations]);

  const shuffledImages = useMemo(() => {
    if (!orderedRecommendations.length) return {};
    const images = [...orderedRecommendations.map(r => r.image)];
    for (let i = images.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [images[i], images[j]] = [images[j], images[i]];
    }
    return Object.fromEntries(orderedRecommendations.map((r, i) => [r.id, images[i]]));
  }, [orderedRecommendations]);

  useEffect(() => {
    if (!Object.keys(hotelNameMap).length || !Object.keys(shuffledImages).length) return;
    updateDisplayAssignments({ hotelNames: hotelNameMap, images: shuffledImages });
  }, [hotelNameMap, shuffledImages, updateDisplayAssignments]);

  const [expandedId, setExpandedId] = useState(null);

  const expandedRow = useMemo(() => {
    if (expandedId == null) return -1;
    const idx = orderedRecommendations.findIndex(r => r.id === expandedId);
    return idx >= 0 ? Math.floor(idx / 2) : -1;
  }, [expandedId, orderedRecommendations]);

  const handleToggleExpand = (id) => setExpandedId(prev => prev === id ? null : id);
  const handleSelect   = (id) => selectRecommendation(id);
  const handleContinue = () => {
    if (selectedRecommendation != null) {
      endStep('recommendations');
      navigate('/survey');
    }
  };

  if (!orderedRecommendations.length) {
    return (
      <div className="page">
        <h1 className="page-title">Your Personalized Hotel Recommendations</h1>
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

      <h1 className="page-title">Your Personalized Hotel Recommendations</h1>
      <p className="page-subtitle">
        Below are your recommendations, together with an explanation
        of why each hotel was recommended. Please select the hotel you find most
        appealing and would consider booking in real life.
      </p>

      <div className="recommendations-grid">
        {orderedRecommendations.map((rec, i) => {
          const isExpanded = expandedId === rec.id;
          const isSelected = selectedRecommendation === rec.id;
          const inExpandedRow = expandedRow >= 0 && Math.floor(i / 2) === expandedRow;
          return (
            <div
              key={rec.id}
              className={`recommendation-card ${isSelected ? 'selected' : ''}`}
              style={inExpandedRow ? { alignSelf: 'start' } : undefined}
            >
              <div className="recommendation-content">
                {/* Hotel name */}
                <h3 style={{ margin: '0 0 8px 0', fontSize: '1.1rem', fontWeight: 600 }}>
                  {hotelNameMap[rec.id]}
                </h3>

                {/* Explanation */}
                <div className="recommendation-explanation-row">
                  <p className="recommendation-explanation">{boldCertsInText(rec.explanation)}</p>
                </div>

                {/* More Details row */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', marginTop: '8px' }}>
                  <span
                    className="product-info-icon"
                    style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}
                    onClick={() => handleToggleExpand(rec.id)}
                  >
                    {isExpanded ? 'Less Details ⓘ' : 'More Details ⓘ'}
                  </span>
                </div>

                {/* Expanded: image, stars, distance, facilities */}
                {isExpanded && (
                  <div style={{ marginTop: '12px' }}>
                    <img
                      src={shuffledImages[rec.id]}
                      alt={rec.name || 'Hotel'}
                      className="recommendation-image"
                      style={{ borderRadius: '8px', marginBottom: '10px' }}
                      onError={(e) => {
                        e.target.src = 'https://via.placeholder.com/400x200?text=Hotel';
                      }}
                    />
                    {rec.stars != null && rec.stars > 0 && (
                      <p style={{ fontSize: '0.95rem', color: '#666', lineHeight: 1.6, marginBottom: '4px' }}>
                        {'★'.repeat(Math.round(rec.stars))}{'☆'.repeat(5 - Math.round(rec.stars))}
                      </p>
                    )}
                    {(() => {
                      const facilities = FACILITY_KEYS
                        .filter(({ key }) => rec[key] === true || rec[key] === 'True')
                        .map(({ label }) => label);
                      const extras = [
                        ...(rec.distance_label ? [{ label: 'Distance', value: rec.distance_label }] : []),
                      ];
                      if (!facilities.length && !extras.length) return null;
                      const textStyle = { fontSize: '0.95rem', color: '#666', lineHeight: 1.6, marginTop: '4px' };
                      return (
                        <div style={{ marginTop: '8px' }}>
                          {extras.map(({ label, value }) => (
                            <p key={label} style={textStyle}><strong>{label}:</strong> {value}</p>
                          ))}
                          {facilities.length > 0 && (
                            <p style={textStyle}><strong>Facilities:</strong> {facilities.join(', ')}</p>
                          )}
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
                  {isSelected ? '✓ Selected' : 'Select this hotel'}
                </button>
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