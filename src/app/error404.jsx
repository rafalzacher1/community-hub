import React, { lazy } from 'react';
import '../styles/tailwind.css';
import { renderPage } from '../renderPage';
import Layout from '../components/Layout';

const Error404 = lazy(() => import('../components/Error404'));

renderPage(
  <Layout>
    <Error404 />
  </Layout>
);
