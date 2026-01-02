import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/tailwind.css';

const Header = lazy(() => import('../components/Header'));
const Footer = lazy(() => import('../components/Footer'));
const Hero = lazy(() => import('../components/hub/Hero'));
const Description = lazy(() => import('../components/hub/Description'));
const Events = lazy(() => import('../components/hub/Events'));
const FAQ = lazy(() => import('../components/hub/FAQ'));
const QuickLinks = lazy(() => import('../components/common/QuickLinks'));
const Pagination = lazy(() => import('../components/common/Pagination'));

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
        <Description />
      </Suspense>

      <Suspense>
        <Events />
      </Suspense>

      <Suspense>
        <Pagination />
      </Suspense>

      <Suspense>
        <FAQ />
      </Suspense>
      
      <Suspense>
        <QuickLinks />
      </Suspense>

      <Suspense>
        <Footer />
      </Suspense>
    </>
  );
};

const root = createRoot(document.getElementById('root'));
root.render(<App />);
