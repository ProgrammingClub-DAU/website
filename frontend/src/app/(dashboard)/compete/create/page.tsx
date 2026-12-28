"use client";

import { BingoTabs } from "@/components/compete/bingo-tabs";
import { MatchCreationForm } from "@/components/compete/match-creation-form";
import { PageHeader, Section } from "@/components/site/primitives";
import { SignInNotice } from "@/components/site/sign-in-notice";
import { useAuthStore } from "@/store/auth";

export default function CreateMatchPage() {
  const user = useAuthStore((s) => s.user);
  return (
    <>
      <PageHeader title="New match" description="Add the teams and choose the board. You get a link to send to everyone playing.">
        <BingoTabs active="create" />
      </PageHeader>
      <Section>
        {user ? (
          <MatchCreationForm key={user.id} ownHandle={user.codeforcesHandle} />
        ) : (
          <SignInNotice title="Sign in to start a match" next="/compete/create" />
        )}
      </Section>
    </>
  );
}
