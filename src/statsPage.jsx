import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tailwind.css';

const Header = lazy(() => import('./components/Header'));
const Footer = lazy(() => import('./components/Footer'));
const Stats = lazy(() => import('./components/pages/Stats'));

const App = () => {
  return (
    <>
      <Suspense>
        <Header />
      </Suspense>

      <Suspense>
        <Stats />
      </Suspense>

      <Suspense>
        <Footer />
      </Suspense>
    </>
  );
};

const root = createRoot(document.getElementById('root'));
root.render(<App />);
