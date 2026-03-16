import React, { lazy } from 'react';
import '../styles/tailwind.css';
import { renderPage } from '../renderPage';
import Layout from '../components/Layout';

const Events = lazy(() => import('../components/events/Events'));
const Pagination = lazy(() => import('../components/common/Pagination'));

renderPage(
  <Layout>
    <Events />
    <Pagination />
  </Layout>
);
