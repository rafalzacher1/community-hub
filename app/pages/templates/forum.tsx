import { Suspense, lazy } from "react";
import type { Route } from "./+types/forum";
import Loading from "../../components/Loading";

const Forum = lazy(() => import("../../components/sections/Blogs"));
const Pagination = lazy(() => import("../../components/common/Pagination"));

export function meta() {
  return [{ title: "Forum" }];
}

export default function ForumPage(_props: Route.ComponentProps) {
  return (
    <Suspense fallback={<Loading />}>
      <Forum />
      <Pagination />
    </Suspense>
  );
}
