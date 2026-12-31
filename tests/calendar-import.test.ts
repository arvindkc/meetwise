import assert from "node:assert/strict";
import { test } from "node:test";
import { filterMeetingsByDateRange, getDateRanges, importGoogleCalendar, transformCalendarEvents } from "../src/services/calendarService";
import { GoogleCalendarServiceImpl, googleCalendarService } from "../src/services/googleCalendarService";

const dateRange = {
  startDate: new Date("2026-02-01T00:00:00Z"),
  endDate: new Date("2026-02-07T23:59:59Z"),
};
const manager = "manager@example.com";
const colleague = "colleague@example.com";

function event(id: string, details: Partial<GoogleCalendarEvent>): GoogleCalendarEvent {
  return {
    id,
    summary: id,
    start: { dateTime: "2026-02-04T17:00:00Z" },
    end: { dateTime: "2026-02-04T17:30:00Z" },
    ...details,
  };
}

// Stub Google's response at the API boundary, not the import or filtering code.
// No credentials, calendar access, or live network calls are used.
async function importEvents(items: GoogleCalendarEvent[], range = dateRange) {
  const service = googleCalendarService as GoogleCalendarServiceImpl;
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      gapi: {
        load: (_api: string, callback: () => Promise<void>) => callback(),
        client: {
          init: async () => undefined,
          calendar: { events: { list: async () => ({ result: { items } }) } },
        },
      },
      google: {
        accounts: {
          oauth2: {
            initTokenClient: (config: { callback: (response: GoogleOAuthResponse) => void }) => {
              config.callback({ access_token: "synthetic-token" });
              return { requestAccessToken: () => undefined };
            },
          },
        },
      },
    },
  });
  try {
    await service.initializeGapiClient();
    service.initializeGisClient("synthetic-client-id");
    const meetings = await importGoogleCalendar(range);
    return filterMeetingsByDateRange(meetings, range.startDate, range.endDate);
  } finally {
    if (originalWindow) {
      Object.defineProperty(globalThis, "window", originalWindow);
    } else {
      Reflect.deleteProperty(globalThis, "window");
    }
  }
}

test("includes a one-on-one the calendar owner organizes when Google omits them from attendees", async () => {
  const meetings = await importEvents([
    event("manager-1on1", {
      organizer: { email: manager, self: true },
      attendees: [{ email: colleague }],
    }),
  ]);
  assert.equal(meetings.length, 1);
  assert.deepEqual(meetings[0].participants.sort(), [colleague, manager].sort());
  assert.equal(meetings[0].duration, 0.5);
});

test("retains group and invited meetings while avoiding double-counted organizers, solo blocks and room resources", async () => {
  const meetings = await importEvents([
    event("duplicate-organizer", {
      organizer: { email: manager, self: true },
      attendees: [{ email: manager.toUpperCase() }, { email: colleague }],
    }),
    event("solo", {
      organizer: { email: manager, self: true },
      attendees: [{ email: manager }],
    }),
    event("solo-room-domain", {
      organizer: { email: manager, self: true },
      attendees: [{ email: "room@resource.calendar.google.com" }],
    }),
    event("solo-room-flag", {
      organizer: { email: manager, self: true },
      attendees: [{ email: "room@example.com", resource: true }],
    }),
    event("invited", { attendees: [{ email: manager }, { email: colleague }] }),
    event("legacy-group", {
      attendees: [{ email: "one@example.com" }, { email: "two@example.com" }, { email: "three@example.com" }],
    }),
    event("unknown-organizer", { attendees: [{ email: colleague }] }),
    event("all-day", {
      start: { dateTime: "", date: "2026-02-04" },
      end: { dateTime: "", date: "2026-02-05" },
      organizer: { email: manager, self: true },
      attendees: [{ email: colleague }],
    }),
    event("holiday", { eventType: "holiday", attendees: [{ email: manager }, { email: colleague }] }),
    event("outside-range", {
      start: { dateTime: "2026-01-31T17:00:00Z" },
      end: { dateTime: "2026-01-31T17:30:00Z" },
      organizer: { email: manager, self: true },
      attendees: [{ email: colleague }],
    }),
  ]);
  assert.deepEqual(meetings.map((m) => m.id), ["duplicate-organizer", "invited", "legacy-group"]);
  assert.equal(meetings[0].participants.length, 2);
  assert.deepEqual(meetings.map((m) => m.rank), [1, 2, 3]);
});


const scenarioCases: Array<{
  name: string;
  details: Partial<GoogleCalendarEvent>;
  expectedCount: number;
  expectedPeople?: number;
}> = [
  {
    name: "organizer missing, one invitee and a room",
    details: {
      organizer: { email: manager, self: true },
      attendees: [{ email: colleague }, { email: "room@example.com", resource: true }],
    },
    expectedCount: 1,
    expectedPeople: 2,
  },
  {
    name: "organizer missing in a larger team meeting",
    details: {
      organizer: { email: manager, self: true },
      attendees: [{ email: colleague }, { email: "team@example.com" }],
    },
    expectedCount: 1,
    expectedPeople: 3,
  },
  {
    name: "organizer repeated in different casing and whitespace",
    details: {
      organizer: { email: manager, self: true },
      attendees: [{ email: manager.toUpperCase() }, { email: " " + manager + " " }, { email: colleague }],
    },
    expectedCount: 1,
    expectedPeople: 2,
  },
  {
    name: "invitee repeated in different casing",
    details: {
      organizer: { email: manager, self: true },
      attendees: [{ email: colleague }, { email: colleague.toUpperCase() }],
    },
    expectedCount: 1,
    expectedPeople: 2,
  },
  {
    name: "solo organizer and a room with a nonstandard domain",
    details: {
      organizer: { email: manager, self: true },
      attendees: [{ email: manager }, { email: "room@example.com", resource: true }],
    },
    expectedCount: 0,
  },
  {
    name: "no attendee list",
    details: { organizer: { email: manager, self: true } },
    expectedCount: 0,
  },
  {
    name: "empty attendee list",
    details: { organizer: { email: manager, self: true }, attendees: [] },
    expectedCount: 0,
  },
  {
    name: "attendee count includes a record with no email",
    details: {
      organizer: { email: manager, self: true },
      attendees: [{}, { email: colleague }],
    },
    expectedCount: 1,
    expectedPeople: 2,
  },
  {
    name: "unavailable organizer email is not invented",
    details: { organizer: { self: true }, attendees: [{ email: colleague }] },
    expectedCount: 0,
  },
  {
    name: "external organizer is not assumed to attend",
    details: {
      organizer: { email: "external@example.com", self: false },
      attendees: [{ email: manager }],
    },
    expectedCount: 0,
  },
  {
    name: "external organizer is retained when explicitly listed",
    details: {
      organizer: { email: "external@example.com", self: false },
      attendees: [{ email: manager }, { email: "external@example.com" }],
    },
    expectedCount: 1,
    expectedPeople: 2,
  },
  {
    name: "transparent event remains excluded",
    details: {
      organizer: { email: manager, self: true },
      attendees: [{ email: colleague }],
      transparency: "transparent",
    },
    expectedCount: 0,
  },
];

for (const { name, details, expectedCount, expectedPeople } of scenarioCases) {
  test(name, async () => {
    const meetings = await importEvents([event(name, details)]);
    assert.equal(meetings.length, expectedCount);
    if (expectedPeople !== undefined) {
      assert.equal(meetings[0].participants.length, expectedPeople);
      assert.equal(meetings[0].rank, 1);
    }
  });
}

test("all three shared Plan, Review and Rate date windows retain owner-created one-on-ones", async () => {
  const ranges = getDateRanges();
  const views = Object.entries(ranges);
  for (const [view, { start, end }] of views) {
    const startTime = new Date(start.getTime() + (end.getTime() - start.getTime()) / 2);
    const endTime = new Date(startTime.getTime() + 30 * 60 * 1000);
    const meetings = await importEvents([
      event(view, {
        organizer: { email: manager, self: true },
        attendees: [{ email: colleague }],
        start: { dateTime: startTime.toISOString() },
        end: { dateTime: endTime.toISOString() },
      }),
    ], { startDate: start, endDate: end });
    assert.equal(meetings.length, 1, view);
    assert.equal(meetings[0].id, view);
    assert.equal(meetings[0].duration, 0.5);
  }
});

test("existing JSON calendar transformation and filtering remain unchanged", () => {
  const startTime = "2026-02-04T17:00:00Z";
  const endTime = "2026-02-04T17:30:00Z";
  const data = [
    { id: "json-1on1", participants: [manager, colleague] },
    { id: "json-solo", participants: [manager] },
    { id: "json-solo-room", participants: [manager, "room@resource.calendar.google.com"] },
  ].map((entry) => ({
    ...entry,
    title: entry.id,
    startTime,
    endTime,
    duration: 0.5,
    location: "",
    description: "",
    dayOfWeek: "Wednesday",
  }));
  const meetings = filterMeetingsByDateRange(
    transformCalendarEvents(data),
    dateRange.startDate,
    dateRange.endDate,
  );
  assert.deepEqual(meetings.map((m) => m.id), ["json-1on1"]);
  assert.equal(meetings[0].rank, 1);
});
