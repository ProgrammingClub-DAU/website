// Rendered per request, never at build time; the data is cached for 60 seconds.
export const dynamic = "force-dynamic";

import type { Metadata } from "next";

import { ContestCountdown } from "@/components/site/contest-countdown";
import { CalendarList } from "@/components/site/calendar-list";
import { CopyCalendarLink } from "@/components/site/copy-calendar-link";
import { PageHeader, Section } from "@/components/site/primitives";
import { Notice } from "@/components/ui/notice";
import { getPublicCalendar } from "@/lib/public-data";
import { serverDate } from "@/lib/utils";
import type { CalendarItemDto } from "@/types/api";

export const metadata: Metadata = {
  title: "Calendar",
  description: "Upcoming rounds on Codeforces, LeetCode, CodeChef and AtCoder, and club events, in Indian time.",
};

/** What has not finished yet. The feed starts a day back, for rounds running now. */
function current(items: CalendarItemDto[]): CalendarItemDto[] {
  const now = Date.now();
  return items.filter((item) => serverDate(item.endsAt ?? item.startsAt).getTime() > now);
}

export default async function CalendarPage() {
  const items = await getPublicCalendar().catch((error) => {
    console.error("Calendar page: could not load the calendar:", error);
    return null;
  });

  return (
    <>
      <PageHeader
        algorithm="intervals"
        title="Calendar"
        description="Rounds on the big judges and club events for the next 30 days. All times are in IST."
        actions={<CopyCalendarLink />}
      />
      <Section>
        {items ? (
          <>
            <ContestCountdown items={current(items).slice(0, 12)} className="mb-10" />
            <CalendarList items={current(items)} />
          </>
        ) : (
          <Notice tone="error" title="Could not load the calendar">
            The server may be waking up. Refresh in a few seconds.
          </Notice>
        )}
      </Section>
    </>
  );
}
