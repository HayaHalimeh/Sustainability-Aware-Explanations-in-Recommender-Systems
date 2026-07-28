import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStudy, PRODUCT_SCHEMA, FEATURE_LABELS } from '../context/StudyContext';
import studyConfig from '../studyConfig';

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

const FEATURES = [
  { key: 'caffeine',    label: 'Caffeine',    icon: '⚡' },
  { key: 'bean_type',   label: 'Bean Type',   icon: '🫘' },
  // { key: 'flavor',      label: 'Flavor',      icon: '🍦' },
  { key: 'intensity',   label: 'Intensity',   icon: '💪' },
  { key: 'roast_level', label: 'Roast Level', icon: '🔥' },
];

const MAX_SELECTED  = 6;
const MIN_SELECTED  = 3;
const MIN_IMPORTANT = 3;

const FEATURE_DESCRIPTIONS = {
  caffeine:    "Whether the coffee contains caffeine. Caffeine is a stimulant that can increase alertness and energy levels.",
  bean_type:   "The type of coffee beans used. Arabica means the beans are arabica. Blends & other beans includes Robusta and blends of bean type.",
  // flavor:      "Whether the coffee has extra flavor notes. Without extra flavors means a plain coffee taste. With flavors means the coffee has notes like vanilla or mocha",
  intensity:   "How strong and bold the coffee tastes overall. Smooth tastes gentler. Balanced is moderate. Bold tastes stronger.",
  roast_level: "How much the coffee beans are roasted. Light, medium, and dark roast describe the roasting process and how developed the beans are.",
};

function FeatureInfoIcon({ feature }) {
  return (
    <span className="feature-info-icon">
      ⓘ
      <span className="feature-tooltip">{FEATURE_DESCRIPTIONS[feature]}</span>
    </span>
  );
}


function PreferencesPage() {
  const navigate = useNavigate();
  const { updatePreferences, updateRankedFeatures, updateRecommendations } = useStudy();

  // selectedFeatures: which feature buttons are toggled on
  const [selectedFeatures, setSelectedFeatures] = useState([]);
  // preferences: chosen value per feature
  const [preferences, setPreferences] = useState({});
  // ranked: ordered list of most important features
  const [ranked, setRanked] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // ── Step 1 handlers ──────────────────────────────────────────────────────
  const toggleFeature = (key) => {
    if (selectedFeatures.includes(key)) {
      setSelectedFeatures(prev => prev.filter(f => f !== key));
      setPreferences(prev => { const n = { ...prev }; delete n[key]; return n; });
      setRanked(prev => prev.filter(f => f !== key));
    } else {
      if (selectedFeatures.length >= MAX_SELECTED) return;
      setSelectedFeatures(prev => [...prev, key]);
    }
  };

  const handleValueChange = (feature, value) => {
    setPreferences(prev => ({ ...prev, [feature]: value }));
  };

  // ── Step 2 handlers ──────────────────────────────────────────────────────
  const toggleRank = (key) => {
    setRanked(prev =>
      prev.includes(key) ? prev.filter(f => f !== key) : [...prev, key]
    );
  };

  // ── Validation ────────────────────────────────────────────────────────────
  const allValuesChosen = selectedFeatures.length >= MIN_SELECTED &&
    selectedFeatures.every(f => preferences[f]);

  const canContinue =
    selectedFeatures.length >= MIN_SELECTED &&
    allValuesChosen &&
    ranked.length >= MIN_IMPORTANT &&
    !isLoading;

  // ── Submit ────────────────────────────────────────────────────────────────
  const handleContinue = async () => {
    setError('');
    updatePreferences(preferences);
    updateRankedFeatures(ranked);

    const payload = {
      user_preferences:    preferences,
      ranked_features:     ranked,
      candidate_pool_size: 50,
      min_score:           1,
      product_features:    ['caffeine', 'coffee_mixture', 'roast_level', 'bean_type', 'intensity'],
      item_domain:         'coffee',
      max_explanations:    4,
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

      const mapped = (data.items || []).slice(0, 4).map((item, idx) => ({
        ...item,
        id:                 idx,
        image:              item.main_image || 'https://via.placeholder.com/400x200?text=Coffee',
        explanation:        item.explanation ?? '',
        signature_features: item.signature_features ?? [],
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

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <>
    {isLoading && (
      <div className="loading-overlay">
        <div className="loading-overlay-spinner" />
        <div className="loading-overlay-text">Finding your perfect coffees<span className="loading-dots" /></div>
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

      <h1 className="page-title">Choose Your Instant Coffee Preferences</h1>
      <p className="page-subtitle">
        You are planning to purchase an instant coffee product. The recommendation system will use your
        selections to find the best matches for you.  Your ranking helps prioritize the facilities that matter most when generating your recommendations. 
      </p>

      {/* ── Step 1: select features + inline value dropdowns ── */}
      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '24px 28px', marginBottom: '24px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
        <p className="pref-section-label">
          (1) Select at least 3 coffee features you care about and choose your preferred value
          <span className="required-mark"> *</span>
        </p>
        <div className="features-grid">
          {FEATURES.map(({ key, label, icon }) => {
            const isSelected = selectedFeatures.includes(key);
            const isDisabled = !isSelected && selectedFeatures.length >= MAX_SELECTED;
            const options    = PRODUCT_SCHEMA[key] || [];
            return (
              <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <button
                  className={`feature-button ${isSelected ? 'selected' : ''} ${isDisabled ? 'disabled' : ''}`}
                  onClick={() => toggleFeature(key)}
                  disabled={isDisabled}
                  title={isDisabled ? 'You can select up to 6 features' : ''}
                >
                  <span className="feature-icon">{icon}</span>
                  <span className="feature-button-label">
                    {label}
                    <FeatureInfoIcon feature={key} />
                  </span>
                  {isSelected && <span className="feature-check">✓</span>}
                </button>

                {/* Dropdown appears inline below the button when selected */}
                {isSelected && (
                  <select
                    className="form-select"
                    value={preferences[key] || ''}
                    onChange={e => handleValueChange(key, e.target.value)}
                    style={{ fontSize: '0.82rem' }}
                  >
                    <option value="">Select a value...</option>
                    {options.map(option => (
                      <option key={option} value={option}>
                        {option.charAt(0).toUpperCase() + option.slice(1)}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Step 2: rank at least 3 from selected features ── */}
      {allValuesChosen && (
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: '12px', padding: '24px 28px', marginBottom: '24px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
          <p className="pref-section-label">
            (2) From your selection, mark at least 3 features that are most important to you
            <span className="required-mark"> *</span>
          </p>
          <div className="features-grid">
            {selectedFeatures.map(key => {
              const feat      = FEATURES.find(f => f.key === key);
              const rankIndex = ranked.indexOf(key);
              const isRanked  = rankIndex !== -1;
              return (
                <button
                  key={key}
                  className={`feature-button ${isRanked ? 'selected' : ''}`}
                  onClick={() => toggleRank(key)}
                >
                  <span className="feature-number">
                    {isRanked ? rankIndex + 1 : ''}
                  </span>
                  <span className="feature-icon">{feat?.icon}</span>
                  <span className="feature-button-label">
                    {feat?.label}
                    <FeatureInfoIcon feature={key} />
                  </span>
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
        <button className="btn btn-secondary" onClick={() => navigate('/consent')}>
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
          {selectedFeatures.length < MIN_SELECTED
            ? `Please select at least ${MIN_SELECTED} features.`
            : !allValuesChosen
            ? 'Please choose a value for each selected feature.'
            : ranked.length < MIN_IMPORTANT
            ? `Please mark at least ${MIN_IMPORTANT} features as most important.`
            : ''}
        </p>
      )}
    </div>
    </>
  );
}

export default PreferencesPage;
