import { createFileRoute } from "@tanstack/react-router";
import { SectionPage } from "@/components/pms/section-page";
export const Route = createFileRoute("/bookings")({
  head: () => ({
    meta: [
      { title: "Bookings · The Halden" },
      {
        name: "description",
        content: "Bookings at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:title", content: "Bookings · The Halden" },
      {
        property: "og:description",
        content: "Bookings at The Halden. Hotel staff operations and daily property management.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <SectionPage title="Bookings" kind="bookings" />,
});
