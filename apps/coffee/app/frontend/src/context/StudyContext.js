import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";
const StudyContext = createContext();
const STORAGE_KEY = "studyData_v1";

/** -------------------------
 *  CONSTANTS (unchanged)
 *  ------------------------- */
export const PRODUCT_SCHEMA = {
  caffeine: ["caffeinated", "decaffeinated",],
  bean_type: ["arabica", "blends & other beans"],
  flavor:   ["without extra flavors", "with flavors"],
  coffee_mixture: ["plain", "with sugar", "with creamer"],
  intensity:  ["bold", "balanced", "smooth"],
  roast_level: [ "dark", "medium", "light", ],
};

export const FEATURE_LABELS = {
  roast_level: "Roast Level",
  caffeine: "Caffeine",
  coffee_mixture: "Coffee Mixture",
  flavor: "Flavor",
  bean_type: "Bean Type",
  intensity: "Intensity",
};

export const SURVEY_Page1_LIKERT_QUESTIONS = [
  { id: "choice_satisfaction_1", question: " I like the product I have chosen" },
  { id: "choice_satisfaction_2", question: "I think I would enjoy the product I have chosen" },
  { id: "choice_satisfaction_3", question: "I would recommend the chosen product to others " },
  { id: "choice_difficulty_1", question: " I changed my mind several times before making a decision" },
  { id: "choice_difficulty_2", question: "Making a choice was overwhelming" },
  { id: "choice_difficulty_3", question: "It was easy to make this choice." },
  { id: "attention_check", question: "This is an attention check. Please select 5 for this question" },
];


export const SURVEY_Page2_LIKERT_QUESTIONS = [
  { id: "understandability_1", question: "The explanations were easy to understand" },
  { id: "transparency_1", question: "The explanations made it clear why the products were recommended" },
  { id: "usability_1", question: "The explanations helped me choose among the recommended products" },
  { id: "sustainability_perception_1", question: "The explanations sometimes used sustainability considerations to justify the recommendations" },
  { id: "usability_2", question: "The explanations helped me understand the sustainability aspects of the recommended products" },
  { id: "persuasiveness_1", question: "The explanations were convincing in communicating sustainability aspects of the recommended products" },
  { id: "effectiveness_1", question: "The explanations increased my awareness of sustainability aspects" },
  ];


export const DEMOGRAPHICS_OPTIONS = {
  age: ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"],
  gender: ["Female", "Male", "Others"],
  ethnicity: ['Caucasian', 'African', 'Hispanic', 'Middle Eastern', 'Asian', 'Mixed', 'Others'],
};

export const ITEM_EXPERIENCE_OPTIONS = {
  coffee_frequency: [
    "Never",
    "Less than once a week",
    "Once a week",
    "A few times a week",
    "Once a day",
    "Multiple times a day",
  ],
  coffee_expertise: [
  "Novice: I know nothing about coffee",
  "Beginner: I know a bit about coffee",
  "Intermediate: I have a decent understanding of coffee",
  "Advanced: I know quite a lot about coffee",
  "Expert: I'm very knowledgeable about coffee",
],
};

export const BIOSPHERIC_LIKERT_QUESTIONS = [
  { id: "biospheric_value_1", question: "Preventing pollution is a guiding principle in my life" },
  { id: "biospheric_value_2", question: "Respecting the earth is a guiding principle in my life" },
  { id: "biospheric_value_3", question: "Unity with nature is a guiding principle in my life" },
  { id: "biospheric_value_4", question: "Protecting the environment is a guiding principle in my life" },
];

export const MOCK_RECOMMENDATIONS = [/* ... */];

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
    ...rec, // ✅ keep set, signature_features, etc.
    id: rec.id ?? idx,
    image: rec.image,
    explanation: rec.explanation ?? "",
  }));
}

// On refresh, apply per-route reset rules
function applyRefreshPolicy(state, pathname) {
  const s = { ...state };
  const path = pathname || "/";

  if (path === "/preferences") {
    // refresh on prefs clears prefs + downstream (recommended)
    s.preferences = {};
    s.rankedFeatures = Object.keys(PRODUCT_SCHEMA);

    s.selectedRecommendation = null;
    s.recommendations = [];
    s.recommendationOrder = [];
    s.surveyResponses = {};
    // s.demographics = {}; // optional if you want
  }

  if (path === "/recommendations") {
    // keep recs/order, clear selection only
    s.selectedRecommendation = null;
  }

  if (path === "/survey") {
    // keep recs/order, clear ratings only
    s.surveyResponses = {};
  }

  if (path === "/controls") {
    // clear ratings only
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
      participantId: `P_${Date.now()}`,
      _startedAt: Date.now(),
      consent: {},
      preferences: {},
      rankedFeatures: Object.keys(PRODUCT_SCHEMA),
      selectedRecommendation: null,
      recommendations: [],
      recommendationOrder: [],
      surveyResponses: {},
      demographics: {},
      openFeedback: '',
      displayAssignments: {},
      selectedCoffeeName: null,
      selectedImage: null,
    };
  });

  // Persist everything
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(studyData));
    } catch (e) {
      console.warn("Failed to save studyData:", e);
    }
  }, [studyData]);

  const updateConsent = (consent) => {
    setStudyData((prev) => ({ ...prev, consent }));
  };

  const updatePreferences = (preferences) => {
    setStudyData((prev) => ({ ...prev, preferences }));
  };

  const updateRankedFeatures = (rankedFeatures) => {
    setStudyData((prev) => ({ ...prev, rankedFeatures }));
  };

  const selectRecommendation = (recommendationId) => {
    setStudyData((prev) => ({ ...prev, selectedRecommendation: recommendationId }));
  };

  // Store recs AND persisted shuffle order
  const updateRecommendations = (recommendations) => {
    const normalized = normalizeRecommendations(recommendations);
    const order = shuffleArray(normalized.map((r) => r.id));
    setStudyData((prev) => ({
      ...prev,
      recommendations: normalized,
      recommendationOrder: order,
      selectedRecommendation: null,
    }));
  };

  const updateSurveyResponses = (responses) => {
    setStudyData((prev) => ({
      ...prev,
      surveyResponses: { ...prev.surveyResponses, ...responses },
    }));
  };

  const updateDemographics = (demographics) => {
    setStudyData((prev) => ({
      ...prev,
      demographics: { ...prev.demographics, ...demographics },
    }));
  };

  const updateOpenFeedback = (text) => {
    setStudyData((prev) => ({ ...prev, openFeedback: text }));
  };

  const updateDisplayAssignments = useCallback((assignments) => {
    setStudyData((prev) => ({ ...prev, displayAssignments: assignments }));
  }, []);

  const setSelectedCoffeeDisplay = useCallback((name, image) => {
    setStudyData((prev) => ({ ...prev, selectedCoffeeName: name, selectedImage: image }));
  }, []);

  const startStep = useCallback((stepName) => {
    setStudyData((prev) => ({
      ...prev,
      timePerStep: {
        ...(prev.timePerStep || {}),
        [stepName]: {
          start: new Date().toISOString(),
        },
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
            ms: current.start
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

    console.log("submitStudy rec sample:", recommendations?.[0]);
    console.log("submitStudy order:", recommendationOrder);
    console.log("submitStudy selected:", selectedRecommendation);

    const shownSustainabilityOrder = (recommendationOrder || []).map((rid) => {
      const rec = recById.get(Number(rid));
      if (!rec) return null;
      return rec.set === "sustainable" ? "sus" : "non";
    });

    const selectedRec =
      selectedRecommendation == null ? null : recById.get(Number(selectedRecommendation));

    const selectedIsSustainable =
      selectedRec?.set == null ? null : (selectedRec.set === "sustainable");

    const overlapSignature = Array.isArray(selectedRec?.signature_features)
      ? [...selectedRec.signature_features].sort().join("|")
      : null;

    const { _startedAt, ...studyDataClean } = studyData;
    const finalData = {
      ...studyDataClean,
      timeToSubmitMs,
      shownSustainabilityOrder,
      selectedIsSustainable,
      overlapSignature,
    };

    // POST to backend for persistence
    const res = await fetch(`${API_BASE}/study-runs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(finalData),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Failed to save run: ${res.status} ${text}`);
    }

    const saved = await res.json();
    return saved; // includes run_id, created_at, etc.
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
        setSelectedCoffeeDisplay,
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
