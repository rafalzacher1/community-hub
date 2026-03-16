import React, { lazy } from 'react';
import '../styles/tailwind.css';
import { renderPage } from '../renderPage';
import Layout from '../components/Layout';

const Hero = lazy(() => import('../components/index/Hero'));
const Info = lazy(() => import('../components/index/Info'));
const Features = lazy(() => import('../components/index/Features'));
const Sponsors = lazy(() => import('../components/index/Sponsors'));
const Plans = lazy(() => import('../components/index/Plans'));
const RecentActivity = lazy(() => import('../components/index/RecentActivity'));
const News = lazy(() => import('../components/index/News'));
const FAQ = lazy(() => import('../components/index/FAQ'));

renderPage(
  <Layout>
    <Hero />
    <Info />
    <Features />
    <Sponsors />
    <Plans />
    <RecentActivity />
    <News />
    <FAQ />
  </Layout>
);
