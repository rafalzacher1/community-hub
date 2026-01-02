import React, { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tailwind.css';

// const Header = lazy(() => import('./components/Header'));
// const Footer = lazy(() => import('./components/Footer'));
const Login = lazy(() => import('./components/register/Login'));

const App = () => {
  return (
    <>
      <Suspense>
        <Login />
      </Suspense>
    </>
  );
};

const root = createRoot(document.getElementById('root'));
root.render(<App />);
