import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import IntroPage from './pages/IntroPage';
import ConsentPage from './pages/ConsentPage';
import PreferencesPage from './pages/PreferencesPage';
import RecommendationsPage from './pages/RecommendationsPage';
import SurveyPage1 from './pages/SurveyPage1';
import SurveyPage2 from './pages/SurveyPage2';
import ControlsPage from './pages/ControlsPage';
import EndPage from './pages/EndPage';
import { StudyProvider } from './context/StudyContext';



function App() {
  return (
    <StudyProvider>
      <Router>
        <div className="app-container">
          <Routes>
            <Route path="/" element={<IntroPage />} />
            <Route path="/consent" element={<ConsentPage />} />
            <Route path="/preferences" element={<PreferencesPage />} />
            <Route path="/recommendations" element={<RecommendationsPage />} />
            <Route path="/survey" element={<SurveyPage1 />} />
            <Route path="/survey2" element={<SurveyPage2 />} /> 
            <Route path="/controls" element={<ControlsPage />} />
            <Route path="/thank-you" element={<EndPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </Router>
    </StudyProvider>
  );
}

export default App;
