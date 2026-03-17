import React, { lazy } from 'react';
import '../styles/tailwind.css';
import { renderPage } from '../renderPage';
import Layout from '../components/Layout';

const Profile = lazy(() => import('../components/membership/Profile'));

renderPage(
  <Layout nav="/dashboard/users">
    <Profile />
  </Layout>
);
