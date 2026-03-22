import { Suspense, lazy } from "react";
import type { Route } from "./+types/hub";
import Loading from "../../components/Loading";

const Hero = lazy(() => import("../../components/sections/Hero"));
const Description = lazy(() => import("../../components/sections/Description"));
const EventsCards = lazy(() => import("../../components/sections/EventsCards"));
const FAQ = lazy(() => import("../../components/sections/FAQ"));
const QuickLinks = lazy(() => import("../../components/common/QuickLinks"));
const Pagination = lazy(() => import("../../components/common/Pagination"));

export function meta() {
  return [{ title: "Hub" }];
}

export default function HubPage(_props: Route.ComponentProps) {
  return (
    <Suspense fallback={<Loading />}>
      <Hero />
      <Description />
      <EventsCards />
      <Pagination />
      <FAQ />
      <QuickLinks />
    </Suspense>
  );
}
