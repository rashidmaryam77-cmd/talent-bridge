import React, { useEffect, useState } from 'react';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { BenefitsSection } from './components/BenefitsSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { FeaturedOpportunitiesSection } from './components/FeaturedOpportunitiesSection';
import { EmployersSection } from './components/EmployersSection';
import { Footer } from './components/Footer';
import { PlaceholderModal } from './components/PlaceholderModal';
import { RegistrationPage } from './pages/RegistrationPage';
import { PlaceholderAction } from './types/landing';

type ScreenRoute = 'landing' | 'register';

const getScreenFromHash = (): ScreenRoute =>
  window.location.hash === '#/register' ? 'register' : 'landing';

export const App: React.FC = () => {
  const [activeScreen, setActiveScreen] = useState<ScreenRoute>(getScreenFromHash);
  const [placeholderAction, setPlaceholderAction] =
    useState<PlaceholderAction | null>(null);

  useEffect(() => {
    const handleHashChange = () => {
      setActiveScreen(getScreenFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateToRegister = () => {
    window.location.hash = '#/register';
    setActiveScreen('register');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToLanding = () => {
    if (window.location.hash === '#/register') {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    setActiveScreen('landing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {activeScreen === 'register' ? (
        <RegistrationPage
          onBackToHome={navigateToLanding}
          onOpenPlaceholder={setPlaceholderAction}
        />
      ) : (
        <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
          <Navbar
            onOpenPlaceholder={setPlaceholderAction}
            onGetStarted={navigateToRegister}
          />

          <main className="flex-1">
            <HeroSection />
            <BenefitsSection />
            <HowItWorksSection />
            <FeaturedOpportunitiesSection onOpenPlaceholder={setPlaceholderAction} />
            <EmployersSection onOpenPlaceholder={setPlaceholderAction} />
          </main>

          <Footer onOpenPlaceholder={setPlaceholderAction} />
        </div>
      )}

      <PlaceholderModal
        action={placeholderAction}
        onClose={() => setPlaceholderAction(null)}
      />
    </>
  );
};

export default App;
