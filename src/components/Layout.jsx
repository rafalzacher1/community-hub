import React, { Suspense, lazy } from 'react';

const Header = lazy(() => import('./Header'));
const Footer = lazy(() => import('./Footer'));
const Navigation = lazy(() => import('./Navigation'));

const LOADING = (
  <div className="min-h-screen flex items-center justify-center bg-gray-100 text-gray-600">
    Loading...
  </div>
);

/**
 * Shared page layout: Header + (optional Navigation + children) + Footer.
 * @param {React.ReactNode} children - Main content
 * @param {string} [nav] - If set, wraps children in sidebar layout with Navigation (currentPage = nav)
 * @param {boolean} [bare] - If true, only render children (no Header/Footer), e.g. for login
 */
export default function Layout({ children, nav, bare = false }) {
  if (bare) {
    return <Suspense fallback={LOADING}>{children}</Suspense>;
  }

  if (nav) {
    return (
      <>
        <Suspense fallback={LOADING}>
          <Header />
        </Suspense>
        <div className="mx-auto max-w-7xl lg:flex lg:gap-x-16 lg:px-8">
          <Suspense fallback={LOADING}>
            <Navigation currentPage={nav} />
          </Suspense>
          <Suspense fallback={LOADING}>{children}</Suspense>
        </div>
        <Suspense fallback={LOADING}>
          <Footer />
        </Suspense>
      </>
    );
  }

  return (
    <>
      <Suspense fallback={LOADING}>
        <Header />
      </Suspense>
      <Suspense fallback={LOADING}>{children}</Suspense>
      <Suspense fallback={LOADING}>
        <Footer />
      </Suspense>
    </>
  );
}
