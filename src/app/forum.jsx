import React, { lazy } from 'react';
import '../styles/tailwind.css';
import { renderPage } from '../renderPage';
import Layout from '../components/Layout';

const Forum = lazy(() => import('../components/forum/Blogs'));
const Pagination = lazy(() => import('../components/common/Pagination'));

renderPage(
  <Layout>
    <Forum />
    <Pagination />
  </Layout>
);
