import React, { lazy } from 'react';
import '../styles/tailwind.css';
import { renderPage } from '../renderPage';
import Layout from '../components/Layout';

const Hero = lazy(() => import('../components/competitions/Hero02'));
const Events01 = lazy(() => import('../components/competitions/Events01'));
const Description02 = lazy(() => import('../components/competitions/Description02'));
const Sponsors = lazy(() => import('../components/competitions/Sponsors'));
const QuickLinks = lazy(() => import('../components/common/QuickLinks'));

renderPage(
  <Layout>
    <Hero />
    <Events01 />
    <Description02 />
    <QuickLinks />
    <Sponsors />
  </Layout>
);
