import { Suspense, lazy } from "react";
import type { Route } from "./+types/events";
import Loading from "../../components/Loading";

const Events = lazy(() => import("../../components/sections/Events"));
const Pagination = lazy(() => import("../../components/common/Pagination"));

export function meta() {
  return [{ title: "Events" }];
}

export default function EventsPage(_props: Route.ComponentProps) {
  return (
    <Suspense fallback={<Loading />}>
      <Events />
      <Pagination />
    </Suspense>
  );
}
