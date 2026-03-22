import React, { Suspense } from 'react';

import Header from './Header';
import Footer from './Footer';
import Navigation from './Navigation';
import Loading from './Loading';

/**
 * Shared page layout: Header + (optional Navigation + children) + Footer.
 * @param {React.ReactNode} children - Main content
 * @param {string} [nav] - If set, wraps children in sidebar layout with Navigation (currentPage = nav)
 * @param {boolean} [bare] - If true, only render children (no Header/Footer), e.g. for login
 */
export default function Layout({ children, nav, bare = false }) {
  if (bare) {
    return <Suspense fallback={<Loading fullScreen />}>{children}</Suspense>;
  }

  if (nav) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        {/* Dashboard area: sidebar is part of the page; only main content can show loading */}
        <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-7xl flex-1 flex-col lg:flex-row lg:gap-x-16 lg:px-8">
          <Navigation currentPage={nav} />
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <Suspense fallback={<Loading />}>{children}</Suspense>
          </div>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      {/* Main fills the viewport below the header so footer is below the fold */}
      <main className="flex min-h-[calc(100vh-4rem)] flex-1 flex-col">
        <Suspense fallback={<Loading fullScreen />}>{children}</Suspense>
      </main>
      <Footer />
    </div>
  );
}
