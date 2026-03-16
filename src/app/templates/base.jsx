import React from 'react';
import '../../styles/tailwind.css';
import { renderPage } from '../../renderPage';
import Layout from '../../components/Layout';

renderPage(
  <Layout>
    {/* Content driven by window.pageData.page – add dynamic blocks here if needed */}
  </Layout>
);
