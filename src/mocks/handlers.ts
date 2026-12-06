import { http, HttpResponse } from "msw";
import { properties, users, rooms, roomTypes } from "./fixtures";
export const handlers = [
  http.get("*/api/v1/me", ({ request }) => {
    const role = request.headers.get("X-Mock-Role") ?? "Front Desk";
    return HttpResponse.json(users.find((u) => u.role === role) ?? users[0]);
  }),
  http.get("*/api/v1/properties", () => HttpResponse.json(properties)),
  http.get("*/api/v1/rooms", ({ request }) => {
    const id = new URL(request.url).searchParams.get("property");
    return HttpResponse.json(id ? rooms.filter((r) => r.propertyId === id) : rooms);
  }),
  http.get("*/api/v1/room-types", () => HttpResponse.json(roomTypes)),
];
