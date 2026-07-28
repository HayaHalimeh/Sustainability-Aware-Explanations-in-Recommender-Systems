import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStudy } from '../context/StudyContext';
import studyConfig from '../studyConfig';

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

const FACILITIES = [
  { key: 'Wi-Fi',                                          label: 'Wi-Fi',                              icon: '📶' },
  { key: 'Restaurant',                                     label: 'Restaurant',                         icon: '🍽️' },
  { key: 'Bar',                                            label: 'Bar',                                icon: '🍸' },
  { key: 'Garden',                                         label: 'Garden',                             icon: '🌿' },
  { key: 'Pets allowed',                                   label: 'Pets Allowed',                       icon: '🐾' },
  { key: 'Sauna',                                          label: 'Sauna',                              icon: '🧖' },
  { key: 'Garage/parking lot',                             label: 'Parking',                            icon: '🅿️' },
  { key: 'Elevator',                                       label: 'Elevator',                           icon: '🛗' },
  { key: 'Air conditioning',                               label: 'Air Conditioning',                   icon: '❄️' },
  { key: 'Minibar/refrigerator',                           label: 'Minibar / Refrigerator',             icon: '🧊' },
  { key: 'Smart TV (streaming)',                           label: 'Smart TV',                           icon: '📺' },
  { key: 'Fully wheelchair accessible',                    label: 'Wheelchair Accessible',              icon: '♿' },
  { key: 'Pool',                                            label: 'Pool',                               icon: '🏊' },
  { key: 'Jacuzzi',                                        label: 'Jacuzzi',                            icon: '🛁' },
  { key: 'Massage',                                        label: 'Massage',                            icon: '💆' },
  { key: 'Co working space',                               label: 'Co-working Space',                   icon: '💻' },
  { key: 'Course or trainer offers in the area of fitness',label: 'Fitness / Trainer',                 icon: '🏋️' },
  { key: 'distance_label',                                 label: 'Close to City Centre',               icon: '📍' },
];

const MAX_SELECTED  = 6;
const MIN_IMPORTANT = 3;

function PreferencesPage() {
  const navigate = useNavigate();
  const { updatePreferences, updateRankedFeatures, updateRecommendations } = useStudy();

  // Step 1 — selected facilities (max 6)
  const [selected, setSelected]       = useState([]);
  // Step 2 — ranked important (subset of selected, at least 3, in click order)
  const [ranked, setRanked]           = useState([]);
  const [isLoading, setIsLoading]     = useState(false);
  const [error, setError]             = useState('');

  // ── Step 1 handlers ────────────────────────────────────────────────────────
  const toggleSelect = (key) => {
    if (selected.includes(key)) {
      // deselect → also remove from ranked
      setSelected(prev => prev.filter(f => f !== key));
      setRanked(prev => prev.filter(f => f !== key));
    } else {
      if (selected.length >= MAX_SELECTED) return; // cap at 6
      setSelected(prev => [...prev, key]);
    }
  };

  // ── Step 2 handlers ────────────────────────────────────────────────────────
  const toggleRank = (key) => {
    if (ranked.includes(key)) {
      setRanked(prev => prev.filter(f => f !== key));
    } else {
      setRanked(prev => [...prev, key]);
    }
  };

  // ── Validation ─────────────────────────────────────────────────────────────
  const canContinue =
    selected.length >= MIN_IMPORTANT &&
    ranked.length   >= MIN_IMPORTANT &&
    !isLoading;

  // ── Submit ─────────────────────────────────────────────────────────────────
  const handleContinue = async () => {
    setError('');

    // user_preferences: all selected facilities set to True
    const user_preferences = Object.fromEntries(selected.map(f => [f, true]));

    updatePreferences(user_preferences);
    updateRankedFeatures(ranked);

    const payload = {
      user_preferences,
      ranked_features:      ranked,
      candidate_pool_size:  30,
      min_score:            1.0,
      product_features:     selected,
      item_domain:          'hotel',
      max_explanations:     4,
      sustainability_attribute_key: studyConfig.sustainability_attribute_key,
      sustainable_prompt_style:     studyConfig.sustainable_prompt_style,
      ...(studyConfig.mechanism && { mechanism: studyConfig.mechanism }),
      ...(studyConfig.mechanism_description && { mechanism_description: studyConfig.mechanism_description }),
    };

    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE}/recommend-with-explanations`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(payload),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`API error ${res.status}: ${text}`);
      }

      const data = await res.json();

      const FACILITY_KEYS = [
        'Air conditioning', 'Bar', 'Course or trainer offers in the area of fitness',
        'Elevator', 'Fully wheelchair accessible', 'Garage/parking lot', 'Garden',
        'Jacuzzi', 'Massage', 'Minibar/refrigerator', 'Pets allowed', 'Pool', 'Restaurant',
        'Co working space', 'Sauna', 'Smart TV (streaming)', 'Wi-Fi',
      ];

      const mapped = (data.items || []).slice(0, 4).map((item, idx) => ({
        id:                   idx,
        set:                  item.set,
        signature_features:   item.signature_features ?? [],
        image:                item.main_image ? `${API_BASE}/${item.main_image}` : 'https://via.placeholder.com/400x200?text=Hotel',
        explanation:          item.explanation ?? '',
        name:                 item.name ?? '',
        stars:                item.stars ?? null,
        distance_label:       item.distance_label ?? '',
        sustainability_certification: item.sustainability_certification ?? '',
        website:              item.websites?.[0] ?? '',
        ...Object.fromEntries(FACILITY_KEYS.map(k => [k, item[k]])),
      }));

      updateRecommendations(mapped);
      navigate('/recommendations');
    } catch (err) {
      console.error(err);
      setError('Sorry — something went wrong fetching recommendations. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
    {isLoading && (
      <div className="loading-overlay">
        <div className="loading-overlay-spinner" />
        <div className="loading-overlay-text">Finding your perfect hotels<span className="loading-dots" /></div>
        <div className="loading-overlay-subtext">This may take a few seconds, please wait and don't refresh this page.</div>
      </div>
    )}
    <div className="page">
      <div className="progress-container">
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: '33%' }} />
        </div>
        <div className="progress-text">Step 2 of 6</div>
      </div>

      <h1 className="page-title">Choose Your Hotel Preferences</h1>
      <p className="page-subtitle">
        You are planning a trip to Vienna, Austria, and are looking for accommodation. The recommendation system will use your
        selections to find the best matches for you.  Your ranking helps prioritize the facilities that matter most when generating your recommendations. 
      </p>

      {/* ── Step 1: select up to 6 ── */}
      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '24px 28px', marginBottom: '24px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
        <p className="pref-section-label">
          (1) Select up to six facilities you would like your hotel to offer.
          <span className="required-mark"> *</span>
        </p>
       {/* <p style={{ fontSize: '0.85rem', color: '#6b7280', marginBottom: '16px' }}>
          {selected.length} / {MAX_SELECTED} selected
        </p>*/}
        <div className="features-grid">
          {FACILITIES.map(({ key, label, icon }) => {
            const isSelected  = selected.includes(key);
            const isDisabled  = !isSelected && selected.length >= MAX_SELECTED;
            return (
              <button
                key={key}
                className={`feature-button ${isSelected ? 'selected' : ''} ${isDisabled ? 'disabled' : ''}`}
                onClick={() => toggleSelect(key)}
                disabled={isDisabled}
                title={isDisabled ? 'You can select up to 6 facilities' : ''}
              >
                <span className="feature-icon">{icon}</span>
                <span className="feature-button-label">{label}</span>
                {isSelected && <span className="feature-check">✓</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Step 2: rank at least 3 from selected ── */}
      {selected.length >= MIN_IMPORTANT && (
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '24px 28px', marginBottom: '24px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
          <p className="pref-section-label">
            (2) From your selection, mark at least 3 facilities that are most important to you.
            <span className="required-mark"> *</span>
          </p>
          {/*<p style={{ fontSize: '0.85rem', color: '#6b7280', marginBottom: '16px' }}>
            {ranked.length} marked as important
            {ranked.length > 0 && ` · ranked: ${ranked.map(f => FACILITIES.find(x => x.key === f)?.label).join(' → ')}`}
          </p>*/}
          <div className="features-grid">
            {selected.map(key => {
              const facility   = FACILITIES.find(f => f.key === key);
              const rankIndex  = ranked.indexOf(key);
              const isRanked   = rankIndex !== -1;
              return (
                <button
                  key={key}
                  className={`feature-button ${isRanked ? 'selected' : ''}`}
                  onClick={() => toggleRank(key)}
                >
                  <span className="feature-number">
                    {isRanked ? rankIndex + 1 : ''}
                  </span>
                  <span className="feature-icon">{facility?.icon}</span>
                  <span className="feature-button-label">{facility?.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {error && (
        <p style={{ color: '#dc2626', marginBottom: '16px', textAlign: 'center' }}>{error}</p>
      )}

      {/* ── Navigation ── */}
      <div className="nav-buttons">
        <button className="btn btn-secondary" onClick={() => navigate('/')}>
          ← Back
        </button>
        <button
          className="btn btn-primary"
          disabled={!canContinue}
          onClick={handleContinue}
        >
          {isLoading
            ? <><span className="spinner" />Getting Recommendations. This may take a second, please wait...</>
            : 'Get Recommendations →'}
        </button>
      </div>

      {!canContinue && !isLoading && (
        <p className="intro-consent-hint" style={{ textAlign: 'center', marginTop: '8px' }}>
          {selected.length < MIN_IMPORTANT
            ? `Please select at least ${MIN_IMPORTANT} facilities.`
            : ranked.length < MIN_IMPORTANT
            ? `Please mark at least ${MIN_IMPORTANT} facilities as important.`
            : ''}
        </p>
      )}
    </div>
    </>
  );
}

export default PreferencesPage;