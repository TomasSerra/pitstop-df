import type { User } from "firebase/auth";
import { afterEach, expect, it, vi } from "vitest";
import { readVehicleFields } from "./read-vehicle-fields";

vi.mock("./config", () => ({ db: { app: { options: { projectId: "test-project" } } } }));

afterEach(() => vi.unstubAllGlobals());

it("requests only projected fields and decodes Firestore values for the summary", async () => {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(Response.json([
    {
      document: {
        name: "projects/test-project/databases/(default)/documents/users/owner/cars/auto/components/part-1",
        fields: {
          interval_time: { mapValue: { fields: { amount: { integerValue: "2" }, unit: { stringValue: "year" } } } },
          archived: { booleanValue: false },
        },
      },
    },
    { readTime: "2026-12-14T12:00:00Z" },
  ]));
  vi.stubGlobal("fetch", fetchMock);
  const user = { uid: "owner", getIdToken: async () => "test-token" } as User;
  const { signal } = new AbortController();
  const result = await readVehicleFields(user, "auto", "components", ["interval_time", "archived"], signal);

  expect(fetchMock).toHaveBeenCalledOnce();
  const [url, request] = fetchMock.mock.calls[0];
  expect(url).toBe("https://firestore.googleapis.com/v1/projects/test-project/databases/(default)/documents/users/owner/cars/auto:runQuery");
  expect(request?.headers).toMatchObject({ Authorization: "Bearer test-token" });
  expect(request?.signal).toBe(signal);
  expect(JSON.parse(request?.body as string)).toEqual({
    structuredQuery: {
      from: [{ collectionId: "components" }],
      select: { fields: [{ fieldPath: "interval_time" }, { fieldPath: "archived" }] },
    },
  });
  expect(result).toEqual([{ id: "part-1", fields: { interval_time: { amount: 2, unit: "year" }, archived: false } }]);
});
