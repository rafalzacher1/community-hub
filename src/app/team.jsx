import React, { lazy } from 'react';
import '../styles/tailwind.css';
import { renderPage } from '../renderPage';
import Layout from '../components/Layout';

const Team = lazy(() => import('../components/Team'));

renderPage(
  <Layout>
    <Team />
  </Layout>
);
