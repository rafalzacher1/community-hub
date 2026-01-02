import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tailwind.css';

const Header = lazy(() => import('./components/Header'));
const Footer = lazy(() => import('./components/Footer'));
const Hero = lazy(() => import('./components/index/Hero'));
const Info = lazy(() => import('./components/index/Info'));
const Features = lazy(() => import('./components/index/Features'));
const Sponsors = lazy(() => import('./components/index/Sponsors'));
const Plans = lazy(() => import('./components/index/Plans'));
const RecentActivity = lazy(() => import('./components/index/RecentActivity'));
const News = lazy(() => import('./components/index/News'));
const FAQ = lazy(() => import('./components/index/FAQ'));

const App = () => {
  return (
    <>
      <Suspense>
        <Header />
      </Suspense>

      <Suspense>
        <Hero />
      </Suspense>

      <Suspense>
        <Info />
      </Suspense>

      <Suspense>
        <Features />
      </Suspense>

      <Suspense>
        <Sponsors />
      </Suspense>

      <Suspense>
        <Plans />
      </Suspense>

      <Suspense>
        <RecentActivity />
      </Suspense>

      <Suspense>
        <News />
      </Suspense>

      <Suspense>
        <FAQ />
      </Suspense>

      <Suspense>
        <Footer />
      </Suspense>
    </>
  );
};

const root = createRoot(document.getElementById('root'));
root.render(<App />);
