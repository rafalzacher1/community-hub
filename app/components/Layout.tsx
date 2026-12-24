import React, { Suspense } from 'react';

import Header from './Header';
import Footer from './Footer';
import Navigation from './Navigation';
import Loading from './Loading';
import SkipToMain from './SkipToMain';

type LayoutProps = {
  children: React.ReactNode;
  nav?: string;
  bare?: boolean;
};

/**
 * Shared page layout: Header + (optional Navigation + children) + Footer.
 */
export default function Layout({ children, nav, bare = false }: LayoutProps) {
  if (bare) {
    return <Suspense fallback={<Loading fullScreen />}>{children}</Suspense>;
  }

  if (nav) {
    return (
      <div className="flex min-h-screen flex-col">
        <SkipToMain />
        <Header />
        <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-7xl flex-1 flex-col lg:flex-row lg:gap-x-16 lg:px-8">
          <Navigation currentPage={nav} />
          <main id="main-content" className="flex min-h-0 min-w-0 flex-1 flex-col">
            <Suspense fallback={<Loading />}>{children}</Suspense>
          </main>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SkipToMain />
      <Header />
      <main id="main-content" className="flex min-h-[calc(100vh-4rem)] flex-1 flex-col">
        <Suspense fallback={<Loading fullScreen />}>{children}</Suspense>
      </main>
      <Footer />
    </div>
  );
}
