import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tailwind.css';

const Header = lazy(() => import('./components/Header'));
const Footer = lazy(() => import('./components/Footer'));
const Team = lazy(() => import('./components/Team'));

const App = () => {
  return (
    <>
      <Suspense>
        <Header />
      </Suspense>

      <Suspense>
        <Team />
      </Suspense>

      <Suspense>
        <Footer />
      </Suspense>
    </>
  );
};

const root = createRoot(document.getElementById('root'));
root.render(<App />);
