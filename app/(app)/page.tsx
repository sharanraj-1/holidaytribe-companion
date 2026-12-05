"use client";

import { CaptainCard } from "@/components/trip/captain-card";
import { Section } from "@/components/shared/common";
import {
  BriefTeaser,
  DayCardsStrip,
  DemoClockBar,
  FeedbackPromptCard,
  OpenCasesCard,
  QuickActions,
  ReadinessCard,
  ReviewPromptCard,
  SurprisePrompt,
  TripPackCard,
} from "@/components/trip/home-cards";
import { SideQuests } from "@/components/trip/side-quests";
import { TripHero } from "@/components/trip/trip-hero";
import { Skeleton } from "@/components/ui/skeleton";
import { useTrip } from "@/lib/data/hooks";

/** Trip Home: active trip dashboard. */
export default function TripHomePage() {
  const trip = useTrip();
  if (trip === null) return <Skeleton className="m-4 h-48 rounded-3xl" />;
  if (!trip) return <p className="p-4 text-sm text-muted-foreground">No trip found.</p>;

  return (
    <div className="space-y-5 pb-4">
      <div>
        <DemoClockBar />
        <TripHero />
      </div>

      <div className="space-y-4 px-4">
        <OpenCasesCard />
        <ReviewPromptCard />
        <FeedbackPromptCard />
        <CaptainCard variant="compact" />
        <SurprisePrompt />
        <BriefTeaser />
        <ReadinessCard />
        <TripPackCard />
      </div>

      <Section title="Your days">
        <DayCardsStrip />
      </Section>

      <SideQuests />

      <Section title="Quick actions">
        <QuickActions />
      </Section>
    </div>
  );
}
