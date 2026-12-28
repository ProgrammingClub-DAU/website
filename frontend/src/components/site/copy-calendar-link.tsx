"use client";

import { CalendarSync } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { calendarService } from "@/lib/services/calendar";

/** Copies the club's calendar feed, which a calendar app then keeps up to date. */
export function CopyCalendarLink() {
  const copy = async () => {
    const url = calendarService.getClubIcsUrl();
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied. In Google Calendar, choose Other calendars, then From URL, and paste it.");
    } catch {
      toast.error(`Could not copy. The link is ${url}`);
    }
  };
  return (
    <Button variant="outline" onClick={copy}>
      <CalendarSync aria-hidden /> Subscribe in your calendar
    </Button>
  );
}
