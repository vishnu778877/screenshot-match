import { http, HttpResponse } from "msw";
import { properties, users, rooms, roomTypes } from "./fixtures";
import { settingsHandlers } from "./settings-handlers";
import { settingsDb } from "./settings-db";
import { workflowHandlers } from "./workflow-handlers";
import { adminHandlers } from './admin-handlers';
import { mockIdentity } from './admin-db';
import { exportHandlers } from './export-handlers';
export const handlers = [
  http.get("*/api/v1/me", ({ request }) => {
    const user = mockIdentity(request);
    return user ? HttpResponse.json(user) : HttpResponse.json({title:'Account disabled',status:401,detail:'This staff account is disabled.'},{status:401});
  }),
  http.get("*/api/v1/properties", () =>
    HttpResponse.json(Object.values(settingsDb).map((db) => db.property)),
  ),
  http.get("*/api/v1/rooms", ({ request }) => {
    const id = new URL(request.url).searchParams.get("property");
    return HttpResponse.json(id ? rooms.filter((r) => r.propertyId === id) : rooms);
  }),
  http.get("*/api/v1/room-types", () => HttpResponse.json(roomTypes)),
  ...adminHandlers,
  ...exportHandlers,
  ...workflowHandlers,
  ...settingsHandlers,
];
