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
      <div className="flex min-h-screen flex-col">
        <Suspense fallback={LOADING}>
          <Header />
        </Suspense>
        {/* Dashboard area fills viewport below header so footer is below the fold */}
        <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-7xl flex-1 flex-col lg:flex-row lg:gap-x-16 lg:px-8">
          <Suspense fallback={LOADING}>
            <Navigation currentPage={nav} />
          </Suspense>
          <Suspense fallback={LOADING}>{children}</Suspense>
        </div>
        <Suspense fallback={LOADING}>
          <Footer />
        </Suspense>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={LOADING}>
        <Header />
      </Suspense>
      {/* Main fills the viewport below the header so footer is below the fold */}
      <main className="flex min-h-[calc(100vh-4rem)] flex-1 flex-col">
        <Suspense fallback={LOADING}>{children}</Suspense>
      </main>
      <Suspense fallback={LOADING}>
        <Footer />
      </Suspense>
    </div>
  );
}
