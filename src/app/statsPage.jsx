import React, { lazy } from 'react';
import '../styles/tailwind.css';
import { renderPage } from '../renderPage';
import Layout from '../components/Layout';

const Stats = lazy(() => import('../components/pages/Stats'));

renderPage(
  <Layout>
    <Stats />
  </Layout>
);
