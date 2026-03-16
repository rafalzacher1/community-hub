import React, { lazy } from 'react';
import '../../styles/tailwind.css';
import { renderPage } from '../../renderPage';
import Layout from '../../components/Layout';

const Hero = lazy(() => import('../../components/hub/Hero'));
const Description = lazy(() => import('../../components/hub/Description'));
const Events = lazy(() => import('../../components/hub/Events'));
const FAQ = lazy(() => import('../../components/hub/FAQ'));
const QuickLinks = lazy(() => import('../../components/common/QuickLinks'));
const Pagination = lazy(() => import('../../components/common/Pagination'));

renderPage(
  <Layout>
    <Hero />
    <Description />
    <Events />
    <Pagination />
    <FAQ />
    <QuickLinks />
  </Layout>
);
