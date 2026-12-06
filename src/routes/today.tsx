import { createFileRoute } from "@tanstack/react-router";
import { TodayPage } from "@/components/pms/today";
export const Route = createFileRoute("/today")({
  head: () => ({
    meta: [
      { title: "Today · The Halden" },
      {
        name: "description",
        content: "Today at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Today · The Halden" },
      {
        property: "og:description",
        content: "Today at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <TodayPage />,
});
