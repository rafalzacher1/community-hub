import React, { lazy } from 'react';
import '../styles/tailwind.css';
import { renderPage } from '../renderPage';
import Layout from '../components/Layout';

const About = lazy(() => import('../components/about/About'));

renderPage(
  <Layout>
    <About />
  </Layout>
);
