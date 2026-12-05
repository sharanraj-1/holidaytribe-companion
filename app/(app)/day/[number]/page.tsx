import { DayView } from "@/components/trip/day-view";
import { TRIP_DAY_COUNT } from "@/lib/mock/tripData";

export function generateStaticParams() {
  return Array.from({ length: TRIP_DAY_COUNT }, (_, i) => ({ number: String(i + 1) }));
}

export default function DayPage({ params }: { params: { number: string } }) {
  const n = Number(params.number);
  return <DayView n={Number.isFinite(n) ? n : 1} />;
}
