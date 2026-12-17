import React, { useEffect, useState } from 'react';
import { NavSection } from './types';
import { checkBackendHealth } from './utils/api';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { TrussSimulator } from './components/TrussSimulator';
import { Module1Calculus } from './components/Module1Calculus';
import { Module2PartialDiff } from './components/Module2PartialDiff';
import { Module3Optimization } from './components/Module3Optimization';
import { Module4Matrices } from './components/Module4Matrices';
import { Module5Eigen } from './components/Module5Eigen';

export const App: React.FC = () => {
  const [section, setSection] = useState<NavSection>('dashboard');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [backendStatus, setBackendStatus] = useState<{ online: boolean; engine?: string }>({ online: false });

  useEffect(() => {
    document.documentElement.classList.remove('dark', 'light');
    document.documentElement.classList.add(theme);
  }, [theme]);

  useEffect(() => {
    checkBackendHealth().then(setBackendStatus);
    const id = setInterval(() => {
      checkBackendHealth().then(setBackendStatus);
    }, 15000);
    return () => clearInterval(id);
  }, []);

  return (
    <Layout
      active={section}
      onSelect={setSection}
      theme={theme}
      onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      backendOnline={backendStatus.online}
      engineLabel={backendStatus.engine}
    >
      {section === 'dashboard' && <Dashboard onNavigate={setSection} backendOnline={backendStatus.online} />}
      {section === 'truss' && <TrussSimulator />}
      {section === 'module1' && <Module1Calculus />}
      {section === 'module2' && <Module2PartialDiff />}
      {section === 'module3' && <Module3Optimization />}
      {section === 'module4' && <Module4Matrices />}
      {section === 'module5' && <Module5Eigen />}
    </Layout>
  );
};

export default App;

