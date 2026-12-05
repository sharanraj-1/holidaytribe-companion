/**
 * Minimal in-memory stand-in for the Supabase JS client. It serves the seeded mock dataset
 * with the same `{ data, error }` response shape the real client returns.
 */
import { buildTripData, IDS, type TripData } from "@/lib/mock/tripData";
import { phaseStartDate, type DemoPhase } from "@/lib/time/demoClock";

type Row = Record<string, unknown>;

interface QueryResult<T> {
  data: T | null;
  error: { message: string } | null;
}

export interface QueryBuilder<T = Row> extends PromiseLike<QueryResult<T[]>> {
  select(columns?: string): QueryBuilder<T>;
  eq(column: string, value: unknown): QueryBuilder<T>;
  order(column: string, opts?: { ascending?: boolean }): QueryBuilder<T>;
  single(): PromiseLike<QueryResult<T>>;
}

export interface DataClient {
  from(table: string): QueryBuilder;
}

let currentPhase: DemoPhase = "pre";
export function setMockPhase(phase: DemoPhase) {
  currentPhase = phase;
}

function tables(): Record<string, Row[]> {
  const d: TripData = buildTripData(phaseStartDate(currentPhase), new Date().toISOString());
  return {
    users: d.users as unknown as Row[],
    trips: [d.trip as unknown as Row],
    inclusions: d.inclusions as unknown as Row[],
    day_cards: d.dayCards as unknown as Row[],
    vouchers: d.vouchers as unknown as Row[],
    readiness_items: d.readinessItems as unknown as Row[],
    emergency_contacts: d.emergencyContacts as unknown as Row[],
    evening_briefs: d.eveningBriefs as unknown as Row[],
  };
}

export function createMockClient(): DataClient {
  return {
    from(table: string): QueryBuilder {
      const filters: [string, unknown][] = [];
      let orderBy: { col: string; asc: boolean } | null = null;

      const run = (): QueryResult<Row[]> => {
        const rows = tables()[table];
        if (!rows) return { data: null, error: { message: `Unknown table: ${table}` } };
        let out = rows.filter((r) => filters.every(([c, v]) => r[c] === v));
        if (orderBy) {
          const { col, asc } = orderBy;
          out = [...out].sort((a, b) => {
            const av = a[col] as number | string;
            const bv = b[col] as number | string;
            return (av > bv ? 1 : av < bv ? -1 : 0) * (asc ? 1 : -1);
          });
        }
        return { data: out, error: null };
      };

      const builder: QueryBuilder = {
        select() {
          return builder;
        },
        eq(column, value) {
          filters.push([column, value]);
          return builder;
        },
        order(column, opts) {
          orderBy = { col: column, asc: opts?.ascending ?? true };
          return builder;
        },
        single() {
          const res = run();
          if (res.error) return Promise.resolve({ data: null, error: res.error });
          const row = res.data?.[0] ?? null;
          return Promise.resolve({
            data: row,
            error: row ? null : { message: "Row not found" },
          });
        },
        then(onfulfilled, onrejected) {
          return Promise.resolve(run()).then(onfulfilled, onrejected);
        },
      };
      return builder;
    },
  };
}

export const MOCK_TRIP_ID = IDS.trip;
