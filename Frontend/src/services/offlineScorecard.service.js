const DB_NAME = "krickbuzz_offline_db";
const DB_VERSION = 1;
const STORE_NAME = "scorecards";

function openScorecardDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not supported in this browser."));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "matchId" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error("Failed to open IndexedDB."));
  });
}

function shouldReplaceCachedScorecard(existing, incoming) {
  if (!existing) return true;
  if (!incoming) return false;

  const existingSession = existing.sessionId || existing.match?.sessionId || null;
  const incomingSession = incoming.sessionId || incoming.match?.sessionId || null;

  // Always allow a newer match session/cycle to replace an older one.
  if (incomingSession && existingSession && incomingSession !== existingSession) {
    return (incoming.lastUpdated || 0) >= (existing.lastUpdated || 0);
  }

  const existingSeq = Number(existing.lastSeq || 0);
  const incomingSeq = Number(incoming.lastSeq || 0);
  if (incomingSeq < existingSeq) {
    return false;
  }

  const existingUpdated = Number(existing.lastUpdated || 0);
  const incomingUpdated = Number(incoming.lastUpdated || 0);
  if (incomingSeq === existingSeq && incomingUpdated < existingUpdated) {
    return false;
  }

  return true;
}

async function getOfflineScorecard(matchId) {
  try {
    const db = await openScorecardDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(matchId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch (_err) {
    return null;
  }
}

async function saveOfflineScorecard(record) {
  if (!record || !record.matchId) return null;

  try {
    const existing = await getOfflineScorecard(record.matchId);
    if (!shouldReplaceCachedScorecard(existing, record)) {
      return existing;
    }

    const db = await openScorecardDb();
    const payload = {
      ...existing,
      ...record,
      lastUpdated: record.lastUpdated || Date.now(),
    };

    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(payload);
      req.onsuccess = () => resolve(payload);
      req.onerror = () => reject(req.error);
    });
  } catch (_err) {
    return null;
  }
}

export {
  getOfflineScorecard,
  saveOfflineScorecard,
  shouldReplaceCachedScorecard,
};
