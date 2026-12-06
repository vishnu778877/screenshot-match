import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "The Halden · Staff workspace" },
      {
        name: "description",
        content: "Your hotel day at The Halden: arrivals, decisions and room readiness.",
      },
      { property: "og:title", content: "The Halden · Staff workspace" },
      {
        property: "og:description",
        content: "Your hotel day: arrivals, decisions and room readiness.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/today" });
  },
});
