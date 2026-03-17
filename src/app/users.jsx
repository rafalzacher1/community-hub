import React, { lazy } from 'react';
import '../styles/tailwind.css';
import { renderPage } from '../renderPage';
import Layout from '../components/Layout';

const Users = lazy(() => import('../components/membership/Users'));

renderPage(
  <Layout nav="/dashboard/users">
    <Users />
  </Layout>
);
