import { notFound } from "next/navigation";

/** Any unknown /ko/… path lands on the Korean 404 instead of a blank screen. */
export default function CatchAll() {
  notFound();
}
