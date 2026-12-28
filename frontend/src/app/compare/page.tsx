"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ArrowRightLeft } from "lucide-react";

import { CompareView } from "@/components/site/compare-view";
import { MemberPicker } from "@/components/site/member-picker";
import { PageHeader, Section } from "@/components/site/primitives";
import { Button } from "@/components/ui/button";
import { Notice, Skeleton } from "@/components/ui/notice";
import { apiErrorMessage } from "@/lib/api-error";
import { statsService } from "@/lib/services/stats";
import { useAuthStore } from "@/store/auth";
import type { CompareResult } from "@/types/api";

/** A member id from the address, or null when it is missing or not a number. */
function memberId(value: string | null): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function Compare() {
  const router = useRouter();
  const params = useSearchParams();
  const me = useAuthStore((s) => s.user);
  // The address is the state, so any comparison can be shared as a link. The
  // first side starts as whoever is signed in.
  const a = memberId(params.get("a")) ?? me?.id ?? null;
  const b = memberId(params.get("b"));
  const [names, setNames] = useState<Record<number, string>>({});
  const [result, setResult] = useState<{ key: string; data?: CompareResult; error?: string } | null>(null);
  const key = a && b ? `${a}-${b}` : null;
  const shown = result?.key === key ? result : null;

  useEffect(() => {
    if (!a || !b) return;
    let ignore = false;
    const key = `${a}-${b}`;
    statsService
      .compare(a, b)
      .then((data) => !ignore && setResult({ key, data }))
      .catch((err) => !ignore && setResult({ key, error: apiErrorMessage(err, "Pick two different members and try again.") }));
    return () => {
      ignore = true;
    };
  }, [a, b]);

  const go = (nextA: number | null, nextB: number | null) => {
    const query = new URLSearchParams();
    if (nextA) query.set("a", String(nextA));
    if (nextB) query.set("b", String(nextB));
    router.replace(`/compare?${query}`, { scroll: false });
  };
  const nameOf = (id: number | null) => {
    if (!id) return null;
    if (shown?.data?.memberA.id === id) return shown.data.memberA.name;
    if (shown?.data?.memberB.id === id) return shown.data.memberB.name;
    return names[id] ?? (me?.id === id ? me.fullName : null);
  };

  return (
    <>
      <div className="grid gap-4 md:grid-cols-[1fr_auto_1fr] md:items-end">
        <MemberPicker
          label="First member"
          selectedName={nameOf(a)}
          onPick={(m) => {
            setNames((prev) => ({ ...prev, [m.id]: m.name }));
            go(m.id, b);
          }}
        />
        <Button variant="outline" size="icon" onClick={() => go(b, a)} disabled={!a || !b} aria-label="Swap sides" className="max-md:hidden">
          <ArrowRightLeft aria-hidden />
        </Button>
        <MemberPicker
          label="Second member"
          selectedName={nameOf(b)}
          onPick={(m) => {
            setNames((prev) => ({ ...prev, [m.id]: m.name }));
            go(a, m.id);
          }}
        />
      </div>

      <div className="mt-10">
        {!key ? (
          <Notice title={a ? "Pick a second member" : "Pick two members"}>
            Search by name or Codeforces handle to see their ratings, solves and shared contests side by side.
          </Notice>
        ) : !shown ? (
          <div role="status" className="space-y-6">
            <span className="sr-only">Loading</span>
            <Skeleton className="h-24" />
            <Skeleton className="h-80" />
          </div>
        ) : shown.data ? (
          <CompareView data={shown.data} />
        ) : (
          <Notice tone="error" title="Could not compare these members">
            {shown.error}
          </Notice>
        )}
      </div>
    </>
  );
}

export default function ComparePage() {
  return (
    <>
      <PageHeader algorithm="race" title="Compare members" description="Ratings, problems solved and shared contests, side by side." />
      <Section>
        <Suspense fallback={<Skeleton className="h-16" />}>
          <Compare />
        </Suspense>
      </Section>
    </>
  );
}
