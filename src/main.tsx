import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import SetupScreen from './components/SetupScreen';
import { isSupabaseConfigured } from './lib/supabase';
import { AuthProvider } from './context/AuthContext';
import { IngredientsProvider } from './context/IngredientsContext';
import { LanguageProvider } from './i18n';
import './index.css';

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('#root bulunamadı');

createRoot(rootEl).render(
  <StrictMode>
    <LanguageProvider>
      {isSupabaseConfigured ? (
        <BrowserRouter>
          <AuthProvider>
            <IngredientsProvider>
              <App />
            </IngredientsProvider>
          </AuthProvider>
        </BrowserRouter>
      ) : (
        <SetupScreen />
      )}
    </LanguageProvider>
  </StrictMode>,
);
