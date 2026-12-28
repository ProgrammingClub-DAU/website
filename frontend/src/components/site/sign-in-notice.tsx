import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

/** In place of something only members can do. Returns them here after signing in. */
export function SignInNotice({ title, next, children }: { title: string; next: string; children?: React.ReactNode }) {
  return (
    <Notice
      title={title}
      action={
        <Button asChild>
          <Link href={`/login?next=${encodeURIComponent(next)}`}>Sign in</Link>
        </Button>
      }
    >
      {children}
    </Notice>
  );
}
