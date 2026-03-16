import React, { Suspense } from 'react';
import { createRoot } from 'react-dom/client';

const FALLBACK = (
  <div className="min-h-screen flex items-center justify-center bg-gray-100 text-gray-600">
    Loading...
  </div>
);

/**
 * Mount a page component with a root Suspense boundary.
 * Call once per entry: renderPage(<Layout><Content /></Layout>)
 */
export function renderPage(component) {
  const root = createRoot(document.getElementById('root'));
  root.render(<Suspense fallback={FALLBACK}>{component}</Suspense>);
}
