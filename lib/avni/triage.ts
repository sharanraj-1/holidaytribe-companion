import type { Severity } from "@/lib/types";

/**
 * Avni severity triage (mock intelligence).
 *
 * Rule-based keyword matching, shared by the /api/avni/chat route and the offline client so
 * severity detection still works with no connectivity. Design rule from the architecture doc:
 * PROMOTE, never demote. When rules disagree or the message is ambiguous, the lower number
 * (more severe) wins.
 */
export interface TriageResult {
  severity: Severity;
  category: string;
  reasons: string[];
  confidence: "high" | "medium" | "low";
}

const SEV1_PATTERNS: [RegExp, string][] = [
  [/\b(stranded|stuck (at|in|on)|lost (my |our |the )?passport|passport (is |was |has been )?(lost|stolen|missing)|missed (my |our |the )?flight)\b/i, "stranded or lost documents"],
  [/\b(medical|hospital|injur(ed|y)|accident|ambulance|chest pain|unconscious|bleeding|not breathing|seizure|allergic reaction)\b/i, "medical"],
  [/\b(unsafe|danger(ous)?|threat(en|ening)?|followed|robbed|stolen|theft|assault(ed)?|harass(ed|ing|ment)?|attack(ed)?)\b/i, "personal safety"],
  [/\b(child|son|daughter|kid|baby)\b.*\b(missing|lost)\b|\b(missing|lost)\b.*\b(child|son|daughter|kid|baby)\b/i, "missing child"],
  [/\b(fire|drown(ing)?|flood|earthquake|tsunami)\b/i, "emergency event"],
  [/\bsos\b|\bemergency\b|\bhelp me\b|\burgent(ly)?\b/i, "explicit emergency"],
];

const NO_SHOW = /(driver|pick-?up|cab|taxi|car|guide|transfer|vehicle)\b.*\b(not (here|come|coming|show(n|ed)?|arrived|there|answering|picking)|no[- ]?show|hasn'?t (come|shown|arrived|turned)|didn'?t (come|show|turn|arrive)|never (came|came|arrived|showed)|nobody|isn'?t here|missing|absent)|\b(nobody|no one)\b.*\b(at|here|waiting|came|picked)\b|\bwaiting\b.*\b(airport|arrivals?|lobby|pick-?up|driver|cab|taxi)\b/i;

const SEV2_PATTERNS: [RegExp, string][] = [
  [/\b(wrong|different|another|smaller|not the) (room|villa|hotel|suite)\b|\broom (is |was )?(not|different|wrong)\b/i, "room not as booked"],
  [/\b(shared|sharing) (instead|rather|not private)|\bnot (a )?private\b|\bshared (car|transfer|boat|tour)\b/i, "shared instead of private"],
  [/\b(extra|additional|hidden) (charge|charges|money|payment|cost|fee|fees)\b|\b(asking|demanding|forcing|wants?) (us |me )?(to )?(for )?(pay|money|payment|cash)\b|\boverchar(g|ging)|\bcharged (us|me)\b|\bpay (extra|again|more)\b/i, "extra charge demanded"],
  [/\b(activity|tour|excursion|show|dinner|breakfast|lunch)\b.*\b(cancel(l)?ed|missing|not (included|available|happening|on)|didn'?t happen|skipped)\b/i, "service missing or cancelled"],
  [/\bnot as (booked|promised|described|sold|advertised)\b|\bnot included\b|\bwas promised\b|\bpromised\b.*\bnot\b/i, "not as promised"],
  [/\b(no|doesn'?t have (a )?|can'?t find (our |my )?|there'?s no )(booking|reservation)\b|\bno record\b/i, "hotel has no booking"],
  [/\bvoucher\b.*\b(not|isn'?t|doesn'?t|rejected|invalid|failed|won'?t|refus)/i, "voucher not accepted"],
  [/\b(refus(ed|ing)|denied|won'?t let)\b/i, "service refused"],
  [/\b(driver|guide|pick-?up|cab)\b.*\b(late|delayed|hour late|minutes late)\b|\b(late|delayed)\b.*\b(driver|guide|pick-?up|cab)\b/i, "supplier late"],
  [/\bwrong (meal|food|car|vehicle|pickup|place|location)\b|\bnon-?veg\b|\bveg(etarian)? (meal|food|option)s? (not|isn'?t|wasn'?t|missing)\b/i, "meal or service mismatch"],
  [/\b(dirty|broken|not working|no (hot )?water|no (ac|aircon|air conditioning|wifi)|bed ?bugs|noisy|overbooked)\b/i, "accommodation quality"],
];

const SEV4_PATTERNS: [RegExp, string][] = [
  [/\brefund\b|\binvoice\b|\breceipt\b|\bgst\b|\bcredit note\b|\bdocument copy\b/i, "refund or documents"],
  [/\bfeedback\b|\breview\b|\brate\b|\bcase status\b|\bstatus of (my )?case\b/i, "follow-up"],
];

const SEV3_HINTS = /\?|^(what|when|where|how|can|could|is|are|do|does|which|who)\b|\b(timing|directions?|add-?on|upgrade|change|reschedule|weather|wi-?fi|sim|esim|recommend|suggest|include[sd]?|menu|address|number|contact|time)\b/i;

const LONG_WAIT = /\b(\d{2,3})\s*(min|mins|minutes)\b|\b(an? |one |two |three |\d+ )(hour|hours|hr|hrs)\b/i;

export function triage(message: string, opts: { localHour?: number } = {}): TriageResult {
  const text = message.trim();
  const reasons: string[] = [];
  const hour = opts.localHour;
  const isNight = hour !== undefined && (hour >= 20 || hour < 6);

  // Severity 1: safety, stranded, medical
  for (const [re, why] of SEV1_PATTERNS) {
    if (re.test(text)) reasons.push(why);
  }
  if (reasons.length) {
    return { severity: 1, category: reasons[0], reasons, confidence: "high" };
  }

  // Pickup no-show: Sev 1 if airport, night, vulnerable travellers or a long wait; else Sev 2.
  if (NO_SHOW.test(text)) {
    const airport = /\b(airport|arrivals?|terminal|dps)\b/i.test(text);
    const vulnerable = /\b(kids?|child(ren)?|baby|infant|grand(mother|father|ma|pa)|elderly|senior|old)\b/i.test(text);
    const longWait = (() => {
      const m = text.match(LONG_WAIT);
      if (!m) return false;
      if (m[1]) return Number(m[1]) >= 30;
      return true; // "an hour", "two hours"
    })();
    if (airport) reasons.push("no pickup at the airport");
    if (isNight) reasons.push("late evening or night");
    if (vulnerable) reasons.push("travelling with children or seniors");
    if (longWait) reasons.push("long wait");
    if (reasons.length) {
      return { severity: 1, category: "pickup no-show", reasons: ["supplier no-show", ...reasons], confidence: "high" };
    }
    return { severity: 2, category: "pickup no-show", reasons: ["supplier no-show"], confidence: "medium" };
  }

  // Severity 2: not as booked
  for (const [re, why] of SEV2_PATTERNS) {
    if (re.test(text)) reasons.push(why);
  }
  if (reasons.length) {
    // Night-time supplier problems are promoted to Sev 1 (stranded risk)
    if (isNight && /\b(driver|pick-?up|cab|hotel|room|booking)\b/i.test(text)) {
      return { severity: 1, category: reasons[0], reasons: [...reasons, "late evening or night"], confidence: "medium" };
    }
    return { severity: 2, category: reasons[0], reasons, confidence: "high" };
  }

  // Severity 4: follow-ups
  for (const [re, why] of SEV4_PATTERNS) {
    if (re.test(text)) reasons.push(why);
  }
  if (reasons.length) return { severity: 4, category: reasons[0], reasons, confidence: "medium" };

  // Severity 3: everything else, with a question hint raising confidence
  if (SEV3_HINTS.test(text)) {
    return { severity: 3, category: "question or change", reasons: ["looks like a question or small change"], confidence: "medium" };
  }
  return { severity: 3, category: "unclear", reasons: ["could not classify; defaulting to Captain review"], confidence: "low" };
}
