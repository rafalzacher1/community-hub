import React, { lazy } from 'react';
import '../styles/tailwind.css';
import { renderPage } from '../renderPage';
import Layout from '../components/Layout';

const General = lazy(() => import('../components/membership/user/General'));

renderPage(
  <Layout nav="/dashboard/profile">
    <General />
  </Layout>
);
