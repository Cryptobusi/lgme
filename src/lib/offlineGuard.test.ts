import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_ATTESTATION_CREO,
  DEFAULT_DAILY_ATTESTATION_CAP,
  DEFAULT_DAILY_CAP_CREO,
  evaluateOfflineGuard,
  type OfflineGuardInput,
} from "./offlineGuard.ts";

const baseInput: OfflineGuardInput = {
  isOnline: false,
  hasValidEnclaveSig: true,
  isRevoked: false,
  hasHcsConsensusTs: false,
  deedValueCreo: DEFAULT_ATTESTATION_CREO,
  dailyUsedCreo: 0.04,
  dailyCapCreo: DEFAULT_DAILY_CAP_CREO,
  tier1MaxCreo: 0.1,
  tier2MaxCreo: DEFAULT_DAILY_CAP_CREO,
  lastHcsEpochTs: 1_700_000_000_000,
  nowTs: 1_700_000_600_000, // 10 min elapsed
  epochMaxTtlMs: 3_600_000, // 1 hour TTL
  nonce: 2,
  lastAcceptedNonce: 1,
  channels: ["QR"],
  peerBondCreo: 0.25,
  hasOfflineConsentFlag: true,
  isHighValueOrSensitive: false,
};

test("exports expected Seta v3 Creo unit economics defaults", () => {
  assert.equal(DEFAULT_ATTESTATION_CREO, 0.02);
  assert.equal(DEFAULT_DAILY_ATTESTATION_CAP, 25);
  assert.equal(DEFAULT_DAILY_CAP_CREO, 0.5);
});

test("returns FINAL_ANCHORED when online with HCS timestamp", () => {
  const res = evaluateOfflineGuard({ ...baseInput, isOnline: true, hasHcsConsensusTs: true });
  assert.equal(res.state, "FINAL_ANCHORED");
  assert.equal(res.allowedToClearLocally, true);
  assert.equal(res.maxOfflineLiabilityCreo, 0);
  assert.equal(res.reasonCode, "HCS_FINALIZED");
  assert.equal(res.uiBanner, null);
});

test("returns LOCAL_PROVISIONAL for fresh Tier 1 offline deed", () => {
  const res = evaluateOfflineGuard(baseInput);
  assert.equal(res.state, "LOCAL_PROVISIONAL");
  assert.equal(res.allowedToClearLocally, true);
  assert.equal(res.maxOfflineLiabilityCreo, 0.02);
  assert.equal(res.reasonCode, "TIER1_PROVISIONAL");
  assert.ok(res.uiBanner?.includes("Offline Guard Active"));
});

test("downgrades to ESCROW_HOLD when epoch is stale and 2 channels exist", () => {
  const res = evaluateOfflineGuard({
    ...baseInput,
    nowTs: baseInput.lastHcsEpochTs + 7_200_000,
    channels: ["QR", "BLE"],
  });
  assert.equal(res.state, "ESCROW_HOLD");
  assert.equal(res.allowedToClearLocally, false);
  assert.equal(res.reasonCode, "STALE_EPOCH_HOLD");
  assert.equal(res.maxOfflineLiabilityCreo, 0.02);
});

test("fails closed on stale epoch with only 1 channel", () => {
  const res = evaluateOfflineGuard({
    ...baseInput,
    nowTs: baseInput.lastHcsEpochTs + 7_200_000,
    channels: ["QR"],
  });
  assert.equal(res.state, "FAIL_CLOSED");
  assert.equal(res.reasonCode, "INSUFFICIENT_CHANNEL_DIVERSITY");
});

test("quarantines duplicate or replayed nonce", () => {
  const res = evaluateOfflineGuard({ ...baseInput, nonce: 1 });
  assert.equal(res.state, "CONFLICT_QUARANTINED");
  assert.equal(res.reasonCode, "NONCE_REPLAY");
  assert.equal(res.allowedToClearLocally, false);
  assert.equal(res.maxOfflineLiabilityCreo, 0);
});

test("fails closed when offline consent flag is missing", () => {
  const res = evaluateOfflineGuard({ ...baseInput, hasOfflineConsentFlag: false });
  assert.equal(res.state, "FAIL_CLOSED");
  assert.equal(res.reasonCode, "MISSING_OFFLINE_CONSENT");
});

test("reconnect conflict overrides all other states including online finality", () => {
  const res = evaluateOfflineGuard({
    ...baseInput,
    isOnline: true,
    hasHcsConsensusTs: true,
    hasReconnectConflict: true,
  });
  assert.equal(res.state, "CONFLICT_QUARANTINED");
  assert.equal(res.reasonCode, "RECONNECT_CONFLICT");
  assert.equal(res.allowedToClearLocally, false);
  assert.equal(res.maxOfflineLiabilityCreo, 0);
});

test("fails closed on invalid enclave signature or revoked epoch", () => {
  const badSig = evaluateOfflineGuard({ ...baseInput, hasValidEnclaveSig: false });
  assert.equal(badSig.state, "FAIL_CLOSED");
  assert.equal(badSig.reasonCode, "INVALID_SIGNATURE");

  const revoked = evaluateOfflineGuard({ ...baseInput, isRevoked: true });
  assert.equal(revoked.state, "FAIL_CLOSED");
  assert.equal(revoked.reasonCode, "EPOCH_REVOKED");
});

test("fails closed for Tier 3 high-value or sensitive offline actions", () => {
  const sensitive = evaluateOfflineGuard({ ...baseInput, isHighValueOrSensitive: true });
  assert.equal(sensitive.state, "FAIL_CLOSED");
  assert.equal(sensitive.reasonCode, "TIER3_OFFLINE_BLOCK");

  const overTier2 = evaluateOfflineGuard({ ...baseInput, deedValueCreo: 0.6 });
  assert.equal(overTier2.state, "FAIL_CLOSED");
  assert.equal(overTier2.reasonCode, "TIER3_OFFLINE_BLOCK");
});

test("places Tier 2 over-value deed in ESCROW_HOLD with 2 unique channels and caps liability at peerBond", () => {
  const res = evaluateOfflineGuard({
    ...baseInput,
    deedValueCreo: 0.3,
    peerBondCreo: 0.15,
    channels: ["QR", "WITNESS_COSIGN"],
  });
  assert.equal(res.state, "ESCROW_HOLD");
  assert.equal(res.reasonCode, "TIER2_VALUE_HOLD");
  assert.equal(res.allowedToClearLocally, false);
  assert.equal(res.maxOfflineLiabilityCreo, 0.15);
});

test("counts duplicate channels as a single channel", () => {
  const res = evaluateOfflineGuard({
    ...baseInput,
    deedValueCreo: 0.2,
    channels: ["QR", "QR"],
  });
  assert.equal(res.state, "FAIL_CLOSED");
  assert.equal(res.reasonCode, "INSUFFICIENT_CHANNEL_DIVERSITY");
});

test("places deed exceeding daily cap in ESCROW_HOLD when 2 channels exist", () => {
  const res = evaluateOfflineGuard({
    ...baseInput,
    dailyUsedCreo: 0.49,
    deedValueCreo: 0.02,
    channels: ["QR", "NFC"],
  });
  assert.equal(res.state, "ESCROW_HOLD");
  assert.equal(res.reasonCode, "TIER2_VALUE_HOLD");
  assert.equal(res.allowedToClearLocally, false);
});
