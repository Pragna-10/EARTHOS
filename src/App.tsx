import { MotionConfig } from 'framer-motion';
import { Suspense, lazy, useEffect } from 'react';
import { TopBar } from './components/layout/TopBar';
import { LeftSidebar } from './components/navigation/LeftSidebar';
import { BottomBar } from './components/panels/BottomBar';
import { RightPanel } from './components/panels/RightPanel';
import { GlobalSearchModal } from './components/widgets/GlobalSearchModal';
import { CommandCenterPage } from './pages/CommandCenter/CommandCenterPage';
import { useEarthOSStore } from './store/useEarthOSStore';

const ExplorePage = lazy(() =>
  import('./pages/Explore/ExplorePage').then((m) => ({ default: m.ExplorePage }))
);
const WeatherPage = lazy(() =>
  import('./pages/Weather/WeatherPage').then((m) => ({ default: m.WeatherPage }))
);
const DisastersPage = lazy(() =>
  import('./pages/Disasters/DisastersPage').then((m) => ({ default: m.DisastersPage }))
);
const EnvironmentPage = lazy(() =>
  import('./pages/Environment/EnvironmentPage').then((m) => ({ default: m.EnvironmentPage }))
);
const IntelligencePage = lazy(() =>
  import('./pages/Intelligence/IntelligencePage').then((m) => ({ default: m.IntelligencePage }))
);
const SettingsPage = lazy(() =>
  import('./pages/Settings/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const DomainModulePage = lazy(() =>
  import('./pages/DomainModule/DomainModulePage').then((m) => ({ default: m.DomainModulePage }))
);
const UrbanVersePage = lazy(() =>
  import('./pages/UrbanVerse/UrbanVersePage').then((m) => ({ default: m.UrbanVersePage }))
);
const SatellitePage = lazy(() =>
  import('./pages/Satellite/SatellitePage').then((m) => ({ default: m.SatellitePage }))
);
const SensorGridPage = lazy(() =>
  import('./pages/SensorGrid/SensorGridPage').then((m) => ({ default: m.SensorGridPage }))
);
const PredictPage = lazy(() =>
  import('./pages/Predict/PredictPage').then((m) => ({ default: m.PredictPage }))
);
const CoolPage = lazy(() =>
  import('./pages/Cool/CoolPage').then((m) => ({ default: m.CoolPage }))
);
const AutonomyPage = lazy(() =>
  import('./pages/Autonomy/AutonomyPage').then((m) => ({ default: m.AutonomyPage }))
);
const OptimizePage = lazy(() =>
  import('./pages/Optimize/OptimizePage').then((m) => ({ default: m.OptimizePage }))
);
const ExplainPage = lazy(() =>
  import('./pages/Explain/ExplainPage').then((m) => ({ default: m.ExplainPage }))
);
const LivingCityPage = lazy(() =>
  import('./pages/LivingCity/LivingCityPage').then((m) => ({ default: m.LivingCityPage }))
);
const ResearchLabPage = lazy(() =>
  import('./pages/ResearchLab/ResearchLabPage').then((m) => ({ default: m.ResearchLabPage }))
);
const EquityPage = lazy(() =>
  import('./pages/Equity/EquityPage').then((m) => ({ default: m.EquityPage }))
);

function ModuleFallback() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#03060c] font-mono text-xs tracking-widest text-cyan-400 uppercase">
      Initializing Module...
    </div>
  );
}

export function App() {
  const activeSection = useEarthOSStore((s) => s.activeSection);
  const loadLiveMarkers = useEarthOSStore((s) => s.loadLiveMarkers);

  useEffect(() => {
    loadLiveMarkers();
  }, [loadLiveMarkers]);

  const renderMainViewport = () => {
    switch (activeSection) {
      case 'command-center':
        return <CommandCenterPage />;
      case 'explore':
        return <ExplorePage />;
      case 'urbanverse':
        return <UrbanVersePage />;
      case 'satellite':
        return <SatellitePage />;
      case 'sensorgrid':
        return <SensorGridPage />;
      case 'predict':
        return <PredictPage />;
      case 'cool':
        return <CoolPage />;
      case 'autonomy':
        return <AutonomyPage />;
      case 'optimize':
        return <OptimizePage />;
      case 'explain':
        return <ExplainPage />;
      case 'living-city':
        return <LivingCityPage />;
      case 'research-lab':
        return <ResearchLabPage />;
      case 'equity':
        return <EquityPage />;
      case 'weather':
        return <WeatherPage />;
      case 'disasters':
        return <DisastersPage />;
      case 'environment':
        return <EnvironmentPage />;
      case 'intelligence':
        return <IntelligencePage />;
      case 'settings':
        return <SettingsPage />;
      case 'population':
      case 'oceans':
      case 'air-traffic':
      case 'maritime':
        return <DomainModulePage domain={activeSection} />;
      default:
        return <CommandCenterPage />;
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#03060c] text-slate-100">
        <TopBar />

        <div className="flex min-h-0 flex-1 overflow-hidden">
          <LeftSidebar />

          <main className="relative min-w-0 flex-1 overflow-hidden">
            <Suspense fallback={<ModuleFallback />}>{renderMainViewport()}</Suspense>
          </main>

          {activeSection !== 'urbanverse' &&
            activeSection !== 'satellite' &&
            activeSection !== 'sensorgrid' &&
            activeSection !== 'predict' &&
            activeSection !== 'cool' &&
            activeSection !== 'autonomy' &&
            activeSection !== 'optimize' &&
            activeSection !== 'explain' &&
            activeSection !== 'living-city' &&
            activeSection !== 'research-lab' &&
            activeSection !== 'equity' && <RightPanel />}
        </div>

        {activeSection !== 'urbanverse' &&
          activeSection !== 'satellite' &&
          activeSection !== 'sensorgrid' &&
          activeSection !== 'predict' &&
          activeSection !== 'cool' &&
          activeSection !== 'autonomy' &&
          activeSection !== 'optimize' &&
          activeSection !== 'explain' &&
          activeSection !== 'living-city' &&
          activeSection !== 'research-lab' &&
          activeSection !== 'equity' && <BottomBar />}
        <GlobalSearchModal />
      </div>
    </MotionConfig>
  );
}

export default App;
