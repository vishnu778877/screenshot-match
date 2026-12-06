import { createFileRoute } from "@tanstack/react-router";
import { SignInPage } from "@/components/pms/sign-in";
export const Route = createFileRoute("/sign-in")({
  head: () => ({
    meta: [
      { title: "Staff sign-in · The Halden" },
      { name: "description", content: "Staff sign-in for The Halden hotel staff workspace." },
      { property: "og:title", content: "Staff sign-in · The Halden" },
      {
        property: "og:description",
        content: "Staff sign-in for The Halden hotel staff workspace.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SignInPage,
});
