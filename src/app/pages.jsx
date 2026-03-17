import React, { lazy } from 'react';
import '../styles/tailwind.css';
import { renderPage } from '../renderPage';
import Layout from '../components/Layout';

const Pages = lazy(() => import('../components/membership/Pages'));

renderPage(
  <Layout nav="/dashboard/pages">
    <Pages />
  </Layout>
);
