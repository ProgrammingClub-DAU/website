import { LinkTabs } from "@/components/site/gallery-tabs";

export function BingoTabs({ active }: { active: "home" | "create" | "help" }) {
  return (
    <LinkTabs
      label="CP Bingo"
      tabs={[
        { href: "/compete", label: "How it works", current: active === "home" },
        { href: "/compete/create", label: "New match", current: active === "create" },
        { href: "/compete/help", label: "Rules", current: active === "help" },
      ]}
    />
  );
}
