import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tailwind.css';

const Header = lazy(() => import('./components/Header'));
const Footer = lazy(() => import('./components/Footer'));
const Navigation = lazy(() => import('./components/Navigation'));
const Mail = lazy(() => import('./components/mail/Mail'));

const App = () => {
  const currentPage = "/auth/mail";

  return (
    <>
      <Suspense>
        <Header />
      </Suspense>

      <div className="mx-auto max-w-7xl lg:flex lg:gap-x-16 lg:px-8">
        <Suspense>
          <Navigation currentPage={currentPage} />
        </Suspense>

        <Suspense>
          <Mail />
        </Suspense>
      </div>

      <Suspense>
        <Footer />
      </Suspense>
    </>
  );
};

const root = createRoot(document.getElementById('root'));
root.render(<App />);
