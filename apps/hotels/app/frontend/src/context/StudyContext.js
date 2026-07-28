import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";
const StudyContext = createContext();
const STORAGE_KEY = "studyData_v1";

/** -------------------------
 *  CONSTANTS
 *  ------------------------- */

// Hotel facilities — mirrors ATTR_COLS in backend
export const FACILITIES = [
  'Wi-Fi',
  'Restaurant',
  'Bar',
  'Garden',
  'Pets allowed',
  'Sauna',
  'Garage/parking lot',
  'Elevator',
  'Air conditioning',
  'Minibar/refrigerator',
  'Smart TV (streaming)',
  'Fully wheelchair accessible',
  'Jacuzzi',
  'Massage',
  'Co working space',
  'Course or trainer offers in the area of fitness',
  'distance_label',
];

export const FACILITY_LABELS = {
  'Wi-Fi':                                            'Wi-Fi',
  'Restaurant':                                       'Restaurant',
  'Bar':                                              'Bar',
  'Garden':                                           'Garden',
  'Pets allowed':                                     'Pets Allowed',
  'Sauna':                                            'Sauna',
  'Garage/parking lot':                               'Parking',
  'Elevator':                                         'Elevator',
  'Air conditioning':                                 'Air Conditioning',
  'Minibar/refrigerator':                             'Minibar / Refrigerator',
  'Smart TV (streaming)':                             'Smart TV',
  'Fully wheelchair accessible':                      'Wheelchair Accessible',
  'Jacuzzi':                                          'Jacuzzi',
  'Massage':                                          'Massage',
  'Co working space':                                 'Co-working Space',
  'Course or trainer offers in the area of fitness':  'Fitness / Trainer',
  'distance_label':                                   'Close to City Centre',
};

export const SURVEY_Page1_LIKERT_QUESTIONS = [
  { id: 'choice_satisfaction_1', question: 'I like the hotel I have chosen' },
  { id: 'choice_satisfaction_2', question: 'I think I would enjoy staying at the hotel I have chosen' },
  { id: 'choice_satisfaction_3', question: 'I would recommend the chosen hotel to others' },
  { id: 'choice_difficulty_1',   question: 'I changed my mind several times before making a decision' },
  { id: 'choice_difficulty_2',   question: 'Making a choice was overwhelming' },
  { id: 'choice_difficulty_3',   question: 'It was easy to make this choice.' },
  { id: 'attention_check',       question: 'This is an attention check. Please select 5 for this question' },
];

export const SURVEY_Page2_LIKERT_QUESTIONS = [
  { id: 'understandability_1',       question: 'The explanations were easy to understand' },
  { id: 'transparency_1',            question: 'The explanations made it clear why the hotels were recommended' },
  { id: 'usability_1',               question: 'The explanations helped me choose among the recommended hotels' },
  { id: 'sustainability_perception_1', question: 'The explanations sometimes used sustainability considerations to justify the recommendations' },
  { id: 'usability_2',               question: 'The explanations helped me understand the sustainability aspects of the recommended hotels' },
  { id: 'persuasiveness_1',          question: 'The explanations were convincing in communicating sustainability aspects of the recommended hotels' },
  { id: 'effectiveness_1',           question: 'The explanations increased my awareness of sustainability aspects' },
];

export const DEMOGRAPHICS_OPTIONS = {
  age:       ['18-24', '25-34', '35-44', '45-54', '55-64', '65+'],
  gender:    ['Female', 'Male', 'Others'],
  ethnicity: ['Caucasian', 'African', 'Hispanic', 'Middle Eastern', 'Asian', 'Mixed', 'Other'],
};

export const ITEM_EXPERIENCE_OPTIONS = {
  hotel_frequency: [
    'Never',
    'Less than once a year',
    'Once a year',
    'A few times a year',
    'Once a month',
    'Multiple times a month',
  ],
  hotel_expertise: [
    'Novice: I know nothing about hotels',
    'Beginner: I know a bit about hotels',
    'Intermediate: I have a decent understanding of hotels',
    'Advanced: I know quite a lot about hotels',
    'Expert: I\'m very knowledgeable about hotels',
  ],
};

export const BIOSPHERIC_LIKERT_QUESTIONS = [
  { id: 'biospheric_value_1', question: 'Preventing pollution is a guiding principle in my life' },
  { id: 'biospheric_value_2', question: 'Respecting the earth is a guiding principle in my life' },
  { id: 'biospheric_value_3', question: 'Unity with nature is a guiding principle in my life' },
  { id: 'biospheric_value_4', question: 'Protecting the environment is a guiding principle in my life' },
];

/** -------------------------
 *  HELPERS
 *  ------------------------- */
function shuffleArray(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function normalizeRecommendations(recommendations) {
  return (recommendations || []).map((rec, idx) => ({
    ...rec,
    id:          rec.id ?? idx,
    image:       rec.image,
    explanation: rec.explanation ?? '',
  }));
}

function applyRefreshPolicy(state, pathname) {
  const s    = { ...state };
  const path = pathname || '/';

  if (path === '/preferences') {
    s.preferences            = {};
    s.rankedFeatures         = [];
    s.selectedRecommendation = null;
    s.recommendations        = [];
    s.recommendationOrder    = [];
    s.surveyResponses        = {};
  }

  if (path === '/recommendations') {
    s.selectedRecommendation = null;
  }

  if (path === '/survey' || path === '/controls') {
    s.surveyResponses = {};
  }

  return s;
}

/** -------------------------
 *  PROVIDER
 *  ------------------------- */
export function StudyProvider({ children }) {
  const [studyData, setStudyData] = useState(() => {
    localStorage.removeItem(STORAGE_KEY);
    return {
      participantId:           `P_${Date.now()}`,
      _startedAt:              Date.now(),
      consent:                 {},
      preferences:             {},   // { 'Wi-Fi': true, 'Garden': true, ... }
      rankedFeatures:          [],   // ordered list of important facilities
      selectedRecommendation:  null,
      recommendations:         [],
      recommendationOrder:     [],
      surveyResponses:         {},
      demographics:            {},
      openFeedback:            '',
      displayAssignments:      {},
    };
  });

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(studyData));
    } catch (e) {
      console.warn('Failed to save studyData:', e);
    }
  }, [studyData]);

  const updateConsent = (consent) =>
    setStudyData((prev) => ({ ...prev, consent }));

  const updatePreferences = (preferences) =>
    setStudyData((prev) => ({ ...prev, preferences }));

  const updateRankedFeatures = (rankedFeatures) =>
    setStudyData((prev) => ({ ...prev, rankedFeatures }));

  const selectRecommendation = (recommendationId) =>
    setStudyData((prev) => ({ ...prev, selectedRecommendation: recommendationId }));

  const updateRecommendations = (recommendations) => {
    const normalized = normalizeRecommendations(recommendations);
    const order      = shuffleArray(normalized.map((r) => r.id));
    setStudyData((prev) => ({
      ...prev,
      recommendations:        normalized,
      recommendationOrder:    order,
      selectedRecommendation: null,
    }));
  };

  const updateSurveyResponses = (responses) =>
    setStudyData((prev) => ({
      ...prev,
      surveyResponses: { ...prev.surveyResponses, ...responses },
    }));

  const updateDemographics = (demographics) =>
    setStudyData((prev) => ({
      ...prev,
      demographics: { ...prev.demographics, ...demographics },
    }));

  const updateOpenFeedback = (text) =>
    setStudyData((prev) => ({ ...prev, openFeedback: text }));

  const updateDisplayAssignments = (assignments) =>
    setStudyData((prev) => ({ ...prev, displayAssignments: assignments }));

  const startStep = useCallback((stepName) => {
    setStudyData((prev) => ({
      ...prev,
      timePerStep: {
        ...(prev.timePerStep || {}),
        [stepName]: { start: new Date().toISOString() },
      },
    }));
  }, []);

  const endStep = useCallback((stepName) => {
    setStudyData((prev) => {
      const current = prev.timePerStep?.[stepName] || {};
      return {
        ...prev,
        timePerStep: {
          ...(prev.timePerStep || {}),
          [stepName]: {
            ...current,
            end: new Date().toISOString(),
            ms:  current.start
              ? Date.now() - new Date(current.start).getTime()
              : null,
          },
        },
      };
    });
  }, []);

  const submitStudy = async () => {
    const timeToSubmitMs = Date.now() - studyData._startedAt;
    const { recommendations = [], recommendationOrder = [], selectedRecommendation } = studyData;
    const recById = new Map(recommendations.map(r => [Number(r.id), r]));

    console.log('submitStudy rec sample:', recommendations?.[0]);
    console.log('submitStudy order:', recommendationOrder);
    console.log('submitStudy selected:', selectedRecommendation);

    const shownSustainabilityOrder = (recommendationOrder || []).map((rid) => {
      const rec = recById.get(Number(rid));
      if (!rec) return null;
      return rec.set === 'sustainable' ? 'sus' : 'non';
    });

    const selectedRec =
      selectedRecommendation == null ? null : recById.get(Number(selectedRecommendation));

    const selectedIsSustainable =
      selectedRec?.set == null ? null : (selectedRec.set === 'sustainable');

    const overlapSignature = Array.isArray(selectedRec?.signature_features)
      ? [...selectedRec.signature_features].sort().join('|')
      : null;

    const { hotelNames = {}, images = {} } = studyData.displayAssignments || {};
    const selectedHotelName = selectedRecommendation != null ? (hotelNames[selectedRecommendation] ?? null) : null;
    const selectedImage     = selectedRecommendation != null ? (images[selectedRecommendation] ?? null) : null;

    const { _startedAt, ...studyDataClean } = studyData;
    const finalData = {
      ...studyDataClean,
      timeToSubmitMs,
      shownSustainabilityOrder,
      selectedIsSustainable,
      overlapSignature,
      selectedHotelName,
      selectedImage,
    };

    const res = await fetch(`${API_BASE}/study-runs`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(finalData),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Failed to save run: ${res.status} ${text}`);
    }

    return await res.json();
  };

  return (
    <StudyContext.Provider
      value={{
        studyData,
        updateConsent,
        updatePreferences,
        updateRankedFeatures,
        updateRecommendations,
        selectRecommendation,
        updateSurveyResponses,
        updateDemographics,
        updateOpenFeedback,
        updateDisplayAssignments,
        startStep,
        endStep,
        submitStudy,
      }}
    >
      {children}
    </StudyContext.Provider>
  );
}

export function useStudy() {
  const context = useContext(StudyContext);
  if (!context) throw new Error('useStudy must be used within a StudyProvider');
  return context;
}