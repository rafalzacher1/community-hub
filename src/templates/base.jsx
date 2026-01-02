import React, { useEffect, useState, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/tailwind.css';

const Header = lazy(() => import('../components/Header'));
const Footer = lazy(() => import('../components/Footer'));

// const Content01 = lazy(() => import('../components/common/components/Content01'));
// const Content02 = lazy(() => import('../components/common/components/Content02'));
// const Hero01 = lazy(() => import('../components/common/components/Hero01'));
// const Image01 = lazy(() => import('../components/common/components/Image01'));
// const Logo01 = lazy(() => import('../components/common/components/Logos01'));
// const Profiles = lazy(() => import('../components/common/components/Profiles01'));

// const pageSettings = {
//   Example: ["Hero01", "Content01"]
// };

// // Function to dynamically map components based on settings
// const renderComponents = (componentList) => {
//   const componentsMap = {
//     Hero01: <Hero01 key="Hero01" />,
//     Content01: <Content01 key="Content01" />,
//   };

//   return componentList.map(component => (
//     <Suspense fallback={<div>Loading...</div>} key={component}>
//       {componentsMap[component]}
//     </Suspense>
//   ));
// };

const App = () => {
  const currentPage = window.pageData.page;

  return (
    <>
      <Suspense>
        <Header />
      </Suspense>

      {/* Render the components dynamically based on settings */}
      {/* {renderComponents(pageSettings[currentPage])} */}

      <Suspense>
        <Footer />
      </Suspense>
    </>
  );
};

const root = createRoot(document.getElementById('root'));
root.render(<App />);
