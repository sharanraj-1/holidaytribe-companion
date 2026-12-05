"use client";

import { BackdropHeader } from "@/components/shared/backdrop";
import { SideQuests } from "@/components/trip/side-quests";
import { BALI_IMAGES } from "@/lib/mock/tripData";

/** Side quests for the traveller type, with a switcher to browse the other types. */
export default function QuestsPage() {
  return (
    <div className="pb-8">
      <BackdropHeader image={BALI_IMAGES.day5_diving} title="Side quests" subtitle="Extras picked for who you are travelling with" back="/" />
      <div className="mt-5">
        <SideQuests />
      </div>
    </div>
  );
}
