import React, { lazy } from 'react';
import '../styles/tailwind.css';
import { renderPage } from '../renderPage';
import Layout from '../components/Layout';

const Login = lazy(() => import('../components/register/Login'));

renderPage(
  <Layout bare>
    <Login />
  </Layout>
);
