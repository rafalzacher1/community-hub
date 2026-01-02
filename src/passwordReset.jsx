import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tailwind.css';

// const Header = lazy(() => import('./components/Header'));
// const Footer = lazy(() => import('./components/Footer'));
const ForgetPassword = lazy(() => import('./components/register/ForgetPassword'));

const App = () => {
  return (
    <>
      <Suspense>
        <ForgetPassword />
      </Suspense>
    </>
  );
};

const root = createRoot(document.getElementById('root'));
root.render(<App />);
