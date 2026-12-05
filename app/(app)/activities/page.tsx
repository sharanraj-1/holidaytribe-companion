"use client";

import { Info } from "lucide-react";
import { BackdropHeader } from "@/components/shared/backdrop";
import { ActivityCard, useAddOnFlow } from "@/components/trip/nearby-activities";
import { Skeleton } from "@/components/ui/skeleton";
import { useCaptain, useRequests } from "@/lib/data/hooks";
import { activitiesByArea, activityToAddOn } from "@/lib/mock/activities";
import { BALI_IMAGES } from "@/lib/mock/tripData";

/** Every add-on for the trip, grouped by area. Mock data: nothing here can be booked yet. */
export default function ActivitiesPage() {
  const flow = useAddOnFlow();
  const requests = useRequests();
  const captain = useCaptain();
  if (!requests || !captain) return <div className="space-y-3 p-4"><Skeleton className="h-32" /><Skeleton className="h-64" /></div>;

  const groups = activitiesByArea();
  const requestedCount = requests.filter((r) => r.type === "addon" && r.status === "saved_on_device").length;
  const first = captain.captain?.full_name.split(" ")[0] ?? "Your Captain";

  return (
    <div className="pb-8">
      <BackdropHeader
        image={BALI_IMAGES.hero}
        title="Things to do"
        subtitle="Add-ons near where you are staying, by area"
        back="/"
      />
      <div className="mt-4 space-y-6 px-4">
        <p className="flex items-start gap-2 rounded-2xl bg-secondary p-3 text-xs leading-5 text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Tap Add to trip and Captain {first} checks availability. No charge until you confirm.
            {requestedCount > 0 && <b className="text-foreground"> You have {requestedCount} saved request{requestedCount === 1 ? "" : "s"}.</b>}
            {" "}Prices are per person and illustrative in this prototype.
          </span>
        </p>

        {groups.map((g) => (
          <section key={g.area} aria-labelledby={`area-${g.area}`}>
            <h2 id={`area-${g.area}`} className="mb-2 font-heading text-lg font-semibold text-primary">{g.area}</h2>
            <ul className="space-y-2.5">
              {g.items.map((a) => (
                <ActivityCard key={a.id} activity={a} showDay requested={flow.isRequested(a)} busy={flow.busy === a.id} onAdd={() => void flow.add(activityToAddOn(a))} />
              ))}
            </ul>
          </section>
        ))}
      </div>
      {flow.sheet}
    </div>
  );
}
