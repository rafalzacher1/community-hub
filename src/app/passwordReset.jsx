import React, { lazy } from 'react';
import '../styles/tailwind.css';
import { renderPage } from '../renderPage';
import Layout from '../components/Layout';

const ForgetPassword = lazy(() => import('../components/register/ForgetPassword'));

renderPage(
  <Layout bare>
    <ForgetPassword />
  </Layout>
);
