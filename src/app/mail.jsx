import React, { lazy } from 'react';
import '../styles/tailwind.css';
import { renderPage } from '../renderPage';
import Layout from '../components/Layout';

const Mail = lazy(() => import('../components/mail/Mail'));

renderPage(
  <Layout nav="/dashboard/mail">
    <Mail />
  </Layout>
);
