import type { Metadata } from "next";
import Link from "next/link";

import { Spotlight } from "@/components/effects/spotlight";
import { HallOfFameTeaser } from "@/components/site/hall-of-fame-teaser";
import { JoinCta } from "@/components/site/join-cta";
import { PLATFORM_ACCENT, PlatformMark } from "@/components/site/platform-mark";
import { PageHeader, Section, SectionHeader } from "@/components/site/primitives";
import { cpIntro, faq, joinSteps, practicePlatforms, whatWeDo } from "@/lib/content/about";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "About",
  description: `What the ${site.fullName} runs, who it is for, and how to start competitive programming.`,
};

// Regenerated in the background at most every five minutes, so a new Hall
// of Fame entry appears without a redeploy and without every visit waiting
// on the backend.
export const revalidate = 300;

/**
 * HackerRank's place in the platform list.
 *
 * Our own lettermark, as for AtCoder in platform-mark.tsx: a hexagon with the H
 * cut out. It lives here rather than in PlatformMark because HackerRank is a
 * place to practise, not a handle members link, and adding it to PlatformId
 * would put it on every profile form.
 */
function HackerRankMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="currentColor"
      fillRule="evenodd"
      aria-hidden
      focusable="false"
    >
      <path d="M12 1.5 L21.1 6.75 L21.1 17.25 L12 22.5 L2.9 17.25 L2.9 6.75 Z M8.5 7 L10.5 7 L10.5 11 L13.5 11 L13.5 7 L15.5 7 L15.5 17 L13.5 17 L13.5 13 L10.5 13 L10.5 17 L8.5 17 Z" />
    </svg>
  );
}

export default function AboutPage() {
  return (
    <>
      <PageHeader
        algorithm="hilbert"
        title="A student club built around practice"
        description={`${site.fullName} is run by students at ${site.university}. It is for anyone at DAU who wants to get better at solving problems with code: first-years who have never opened an online judge, students preparing for placement rounds, and seasoned contestants alike.`}
      />

      <Section className="pb-18">
        <Spotlight className="rounded-panel border border-border bg-ground p-6 sm:p-9">
          <dl className="grid gap-x-14 gap-y-8 md:grid-cols-2">
            <div>
              <dt className="text-lead font-bold">Mission</dt>
              <dd className="mt-2 text-body text-pretty">
                Make competitive programming approachable at DAU: a clear path from a first contest submission to a
                regional-level team.
              </dd>
            </div>
            <div>
              <dt className="text-lead font-bold">Vision</dt>
              <dd className="mt-2 text-body text-pretty">
                A campus where every batch has strong solvers who teach the next one, and where results carry over year to
                year instead of restarting.
              </dd>
            </div>
          </dl>
        </Spotlight>
      </Section>

      <Section className="reveal grid gap-x-14 gap-y-6 pb-18 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <SectionHeader
          title="What we run"
          description={
            <>
              Dates, results and photos are on the{" "}
              <Link href="/events" className="font-semibold text-primary underline-offset-4 hover:underline">
                events page
              </Link>
              .
            </>
          }
          className="content-start"
        />
        <ul className="border-t border-hairline">
          {whatWeDo.map((item) => (
            <li key={item.title} data-hue={item.hue} className="flex items-center gap-3.5 border-b border-hairline py-3.5 text-lead font-semibold">
              <span aria-hidden className="size-3 shrink-0 rounded-xs bg-primary" />
              <span>
                {item.title}
                {item.short && <span className="font-normal text-fg-muted"> ({item.short})</span>}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section className="reveal pb-18">
        <SectionHeader title="New to competitive programming?" />
        <div className="mt-6 grid gap-x-12 gap-y-9 md:grid-cols-3">
          {[
            { hue: "teal", title: "What it is", items: cpIntro.what },
            { hue: "pink", title: "Why do it", items: cpIntro.why },
            { hue: "green", title: "What you get out of it", items: cpIntro.benefits },
          ].map((column) => (
            <div key={column.title} data-hue={column.hue} className="border-t-2 border-primary pt-4">
              <h3 className="text-lead font-bold">{column.title}</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-body text-fg-muted marker:text-primary">
                {column.items.map((item) => (
                  <li key={item} className="text-pretty">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <h3 className="mt-12 text-lead font-bold">Where to practise</h3>
        <p className="mt-1 max-w-[62ch] text-body text-fg-muted text-pretty">
          All five are free. Your Codeforces and LeetCode ratings also feed this site&apos;s leaderboard once you add
          your handles.
        </p>
        <ul className="mt-4 flex flex-wrap gap-2.5">
          {practicePlatforms.map((platform) => (
            <li key={platform.id}>
              <a
                href={platform.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-11 items-center gap-2.5 rounded-control border border-border px-4 text-sm font-semibold transition-colors hover:border-hairline-strong hover:bg-surface-2"
              >
                {platform.id === "hackerrank" ? (
                  <HackerRankMark className="size-4.5 text-ok" />
                ) : (
                  <span style={{ color: PLATFORM_ACCENT[platform.id] }}>
                    <PlatformMark platform={platform.id} className="size-4.5" />
                  </span>
                )}
                {platform.label}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      </Section>

      <Section className="reveal grid gap-x-14 gap-y-6 pb-18 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <SectionHeader title="Common questions" className="content-start" />
        <dl className="border-t border-hairline">
          {faq.map((item) => (
            <div key={item.q} className="border-b border-hairline py-5">
              <dt className="text-body font-bold">{item.q}</dt>
              <dd className="mt-1.5 max-w-[68ch] text-body text-fg-muted text-pretty">{item.a}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <HallOfFameTeaser title="Past results" />

      <Section className="reveal pt-18">
        <SectionHeader title="How to join" description="Open to every DAU student, any batch, any experience." />
        <ol className="mt-6 grid gap-x-10 gap-y-6 md:grid-cols-3">
          {joinSteps.map((step, i) => (
            <li key={step} className="flex gap-4 border-t border-hairline pt-4 text-body">
              <span className="font-heading text-xl leading-none font-medium text-primary">{i + 1}</span>
              {step}
            </li>
          ))}
        </ol>
        <div className="mt-8">
          <JoinCta />
        </div>
      </Section>
    </>
  );
}
