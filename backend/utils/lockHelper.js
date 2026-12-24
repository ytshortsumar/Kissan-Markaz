import crypto from "node:crypto";
import mongoose from "mongoose";
import DistributedLock from "../models/DistributedLock.js";

/**
 * Acquires a short-lived MongoDB-backed lock safe across multiple Cloud Run instances.
 * Falls back cleanly only when MongoDB is not connected (e.g. unit testing).
 */
export async function acquireLock(key, ttlMs = 15_000) {
  if (mongoose.connection.readyState !== 1) {
    return key;
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlMs);
  const ownerToken = crypto.randomUUID();

  // Remove expired stale locks before attempting atomic insert
  await DistributedLock.deleteOne({ key, expiresAt: { $lte: now } }).catch(() => {});

  try {
    await DistributedLock.create({ key, ownerToken, expiresAt });
    return ownerToken;
  } catch (err) {
    if (err?.code === 11000) {
      return null;
    }
    throw err;
  }
}

export async function releaseLock(key, ownerToken) {
  if (!key || !ownerToken || mongoose.connection.readyState !== 1) return;
  await DistributedLock.deleteOne({ key, ownerToken }).catch(() => {});
}
