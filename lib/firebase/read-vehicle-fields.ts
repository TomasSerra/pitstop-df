import type { User } from "firebase/auth";
import { db } from "./config";

type FirestoreValue = {
  stringValue?: string;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  mapValue?: { fields?: Record<string, FirestoreValue> };
};

function decodeFields(fields: Record<string, FirestoreValue> = {}): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).map(([field, value]) => {
    if (value.mapValue) return [field, decodeFields(value.mapValue.fields)];
    return [field, value.stringValue ?? value.booleanValue ?? value.doubleValue ??
      (value.integerValue === undefined ? null : Number(value.integerValue))];
  }));
}

/** Read the fields needed by Inicio, without transferring the full records. */
export async function readVehicleFields(
  user: User,
  carId: string,
  collection: "components" | "documents",
  fields: readonly string[],
  signal: AbortSignal
) {
  const project = db.app.options.projectId;
  const parent = `projects/${project}/databases/(default)/documents/users/${encodeURIComponent(user.uid)}/cars/${encodeURIComponent(carId)}`;
  const response = await fetch(`https://firestore.googleapis.com/v1/${parent}:runQuery`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: collection }],
        select: { fields: fields.map((fieldPath) => ({ fieldPath })) },
      },
    }),
    cache: "no-store",
    signal,
  });
  if (!response.ok) throw new Error(`Firestore ${collection}: ${response.status}`);

  const rows: Array<{ document?: { name: string; fields?: Record<string, FirestoreValue> } }> =
    await response.json();
  return rows.flatMap(({ document }) => document ? [{
    id: document.name.slice(document.name.lastIndexOf("/") + 1),
    fields: decodeFields(document.fields),
  }] : []);
}
