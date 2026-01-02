import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tailwind.css';

const Header = lazy(() => import('./components/Header'));
const Footer = lazy(() => import('./components/Footer'));
const Hero = lazy(() => import('./components/competitions/Hero02'));
const Events01 = lazy(() => import('./components/competitions/Events01'));
const Description02 = lazy(() => import('./components/competitions/Description02'));
const Sponsors = lazy(() => import('./components/competitions/Sponsors'));
const QuickLinks = lazy(() => import('./components/common/QuickLinks'));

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
        <Events01 />
      </Suspense>

      <Suspense>
        <Description02 />
      </Suspense>
      
      <Suspense>
        <QuickLinks />
      </Suspense>

      <Suspense>
        <Sponsors />
      </Suspense>

      <Suspense>
        <Footer />
      </Suspense>
    </>
  );
};

const root = createRoot(document.getElementById('root'));
root.render(<App />);
