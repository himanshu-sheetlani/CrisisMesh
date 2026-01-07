import { openDB } from "idb";

const DB_NAME = "crisis_mesh_db";
const DB_VERSION = 1;

/**
 * Initialize IndexedDB
 */
export const initDB = async () => {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      // Emergency profile (single record)
      if (!db.objectStoreNames.contains("emergencyProfile")) {
        db.createObjectStore("emergencyProfile", {
          keyPath: "id",
        });
      }

      // SOS events
      if (!db.objectStoreNames.contains("sosEvents")) {
        db.createObjectStore("sosEvents", {
          keyPath: "sosId",
        });
      }

      // Mesh messages cache
      if (!db.objectStoreNames.contains("meshMessages")) {
        db.createObjectStore("meshMessages", {
          keyPath: "messageId",
        });
      }

      // Sync queue for cloud reconciliation
      if (!db.objectStoreNames.contains("syncQueue")) {
        db.createObjectStore("syncQueue", {
          keyPath: "id",
          autoIncrement: true,
        });
      }
    },
  });
};

/* ---------------- EMERGENCY PROFILE ---------------- */

export const saveEmergencyProfile = async (profile) => {
  const db = await initDB();
  const data = {
    id: "local",
    ...profile,
    updatedAt: Date.now(),
  };
  await db.put("emergencyProfile", data);
};

export const getEmergencyProfile = async () => {
  const db = await initDB();
  return db.get("emergencyProfile", "local");
};

/* ---------------- SOS EVENTS ---------------- */

export const addSOSEvent = async (event) => {
  const db = await initDB();
  await db.put("sosEvents", event);

  // enqueue for sync later
  await db.add("syncQueue", {
    type: "sos",
    payload: event,
    synced: false,
    createdAt: Date.now(),
  });
};

export const getActiveSOSEvents = async () => {
  const db = await initDB();
  const all = await db.getAll("sosEvents");
  return all.filter((e) => e.status === "active");
};

/* ---------------- GENERIC LOCAL STORAGE ---------------- */

export const saveLocalData = async (type, payload) => {
  const db = await initDB();

  await db.add("syncQueue", {
    type,
    payload,
    synced: false,
    createdAt: Date.now(),
  });
};

export const loadLocalData = async (type) => {
  const db = await initDB();
  const all = await db.getAll("syncQueue");
  return all.filter((item) => item.type === type);
};
