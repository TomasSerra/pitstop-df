import {
  collection,
  doc,
  type DocumentData,
  getDocs,
  runTransaction,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import type { CarComponent, CarDocument, ServiceRecord } from "@/lib/types";
import {
  planMigration,
  type LegacyCollection,
  type LegacyItem,
  type LegacyMaintenance,
  type MigrationPlan,
} from "./plan-migration";
import { planVtvMigration } from "./plan-vtv-migration";

/**
 * 2 = data lives in components/services (from legacy maintenances/collections).
 * 3 = the VTV moved from a "Chasis" component to a document in Documentación.
 */
export const CURRENT_SCHEMA_VERSION = 3;
const BATCH_LIMIT = 400;

async function readLegacy(uid: string, carId: string) {
  const carRef = ["users", uid, "cars", carId] as const;
  const maintenancesSnap = await getDocs(collection(db, ...carRef, "maintenances"));
  const maintenances: LegacyMaintenance[] = maintenancesSnap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<LegacyMaintenance, "id">),
  }));

  const collectionsSnap = await getDocs(collection(db, ...carRef, "collections"));
  const collections: LegacyCollection[] = await Promise.all(
    collectionsSnap.docs.map(async (c) => {
      const itemsSnap = await getDocs(collection(db, ...carRef, "collections", c.id, "items"));
      return {
        id: c.id,
        name: (c.data().name as string) ?? null,
        items: itemsSnap.docs.map((i) => ({ id: i.id, ...(i.data() as Omit<LegacyItem, "id">) })),
      };
    })
  );

  return { maintenances, collections };
}

type Batch = ReturnType<typeof writeBatch>;
type Op = (batch: Batch) => void;

async function commitOps(ops: Op[]) {
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    ops.slice(i, i + BATCH_LIMIT).forEach((op) => op(batch));
    await batch.commit();
  }
}

/** v2: legacy maintenances/collections → components/services. Legacy data is kept as a backup. */
async function migrateLegacy(uid: string, carId: string): Promise<MigrationPlan> {
  const legacy = await readLegacy(uid, carId);
  const plan = planMigration(legacy);
  const carRef = ["users", uid, "cars", carId] as const;

  await commitOps([
    ...plan.components.map<Op>((c) => (batch) => {
      const { id, ...data } = c;
      batch.set(doc(db, ...carRef, "components", id), {
        ...data,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      });
    }),
    ...plan.services.map<Op>((s) => (batch) => {
      const { id, ...data } = s;
      batch.set(doc(db, ...carRef, "services", id), {
        ...data,
        created_at: serverTimestamp(),
      });
    }),
  ]);
  return plan;
}

/** v3: VTV components of "Chasis" (and their services) → one VTV document. */
async function migrateVtv(uid: string, carId: string): Promise<void> {
  const carRef = ["users", uid, "cars", carId] as const;
  const read = async <T,>(name: string) =>
    (await getDocs(collection(db, ...carRef, name))).docs.map((d) => ({ ...(d.data() as DocumentData), id: d.id }) as T);
  const [components, services, documents] = await Promise.all([
    read<CarComponent>("components"),
    read<ServiceRecord>("services"),
    read<CarDocument>("documents"),
  ]);

  const plan = planVtvMigration({ components, services, documents });

  // Write the replacement first. A retry can archive any remaining originals.
  if (plan.document) {
    const { id, ...data } = plan.document;
    const ref = doc(db, ...carRef, "documents", id);
    await runTransaction(db, async (transaction) => {
      if (!(await transaction.get(ref)).exists()) {
        transaction.set(ref, {
          ...data,
          created_at: serverTimestamp(),
          updated_at: serverTimestamp(),
        });
      }
    });
  }
  await commitOps([
    ...plan.archiveServiceIds.map<Op>((id) => (batch) =>
      batch.update(doc(db, ...carRef, "services", id), { archived: true })
    ),
    ...plan.archiveComponentIds.map<Op>((id) => (batch) =>
      batch.update(doc(db, ...carRef, "components", id), { archived: true })
    ),
  ]);
}

/**
 * Brings one car up to CURRENT_SCHEMA_VERSION, running only the steps it is
 * missing. Safe to re-run: ids are deterministic and the car is only flagged
 * with the new version after every write.
 */
export async function runMigration(uid: string, carId: string, fromVersion = 0): Promise<void> {
  const update: {
    schema_version: number;
    migrated_at: ReturnType<typeof serverTimestamp>;
    migration_reviewed?: boolean;
  } = { schema_version: CURRENT_SCHEMA_VERSION, migrated_at: serverTimestamp() };

  if (fromVersion < 2) {
    const plan = await migrateLegacy(uid, carId);
    // Nothing to review when there was nothing to migrate.
    update.migration_reviewed = plan.components.length === 0;
  }
  if (fromVersion < 3) await migrateVtv(uid, carId);

  const finalBatch = writeBatch(db);
  finalBatch.update(doc(db, "users", uid, "cars", carId), update);
  await finalBatch.commit();
}
