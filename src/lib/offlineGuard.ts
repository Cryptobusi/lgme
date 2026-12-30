export type GuardState =
  | "FINAL_ANCHORED"
  | "LOCAL_PROVISIONAL"
  | "ESCROW_HOLD"
  | "FAIL_CLOSED"
  | "CONFLICT_QUARANTINED";

export type OfflineChannel = "QR" | "NFC" | "BLE" | "WIFI_DIRECT" | "WITNESS_COSIGN";

export const DEFAULT_ATTESTATION_CREO = 0.02;
export const DEFAULT_DAILY_ATTESTATION_CAP = 25;
export const DEFAULT_DAILY_CAP_CREO = DEFAULT_ATTESTATION_CREO * DEFAULT_DAILY_ATTESTATION_CAP; // 0.50 Creo

export interface OfflineGuardInput {
  isOnline: boolean;
  hasValidEnclaveSig: boolean;
  isRevoked: boolean;
  hasHcsConsensusTs: boolean;
  deedValueCreo: number;
  dailyUsedCreo: number;
  dailyCapCreo: number; // default 0.50 Creo (25 * 0.02)
  tier1MaxCreo: number; // e.g., 0.10 Creo (5 attestations)
  tier2MaxCreo: number; // e.g., 0.50 Creo
  lastHcsEpochTs: number;
  nowTs: number;
  epochMaxTtlMs: number;
  nonce: number;
  lastAcceptedNonce: number;
  channels: OfflineChannel[];
  peerBondCreo: number;
  hasOfflineConsentFlag: boolean;
  isHighValueOrSensitive: boolean;
  hasReconnectConflict?: boolean;
}

export interface OfflineGuardResult {
  state: GuardState;
  allowedToClearLocally: boolean;
  maxOfflineLiabilityCreo: number;
  uiBanner: string | null;
  reasonCode: string;
}

export function evaluateOfflineGuard(input: OfflineGuardInput): OfflineGuardResult {
  const maxOfflineLiabilityCreo = Math.min(
    input.tier2MaxCreo,
    input.peerBondCreo,
    input.deedValueCreo
  );

  // 1. Reconnect conflict overrides everything
  if (input.hasReconnectConflict) {
    return {
      state: "CONFLICT_QUARANTINED",
      allowedToClearLocally: false,
      maxOfflineLiabilityCreo: 0,
      reasonCode: "RECONNECT_CONFLICT",
      uiBanner:
        "Conflict Detected — A duplicate or revoked record appeared on reconnect. This item is quarantined; honest holds remain protected.",
    };
  }

  // 2. Cryptographic & revocation baseline
  if (!input.hasValidEnclaveSig || input.isRevoked) {
    return {
      state: "FAIL_CLOSED",
      allowedToClearLocally: false,
      maxOfflineLiabilityCreo: 0,
      reasonCode: input.isRevoked ? "EPOCH_REVOKED" : "INVALID_SIGNATURE",
      uiBanner:
        "Live Check Required — High-value or expired-epoch actions pause while offline to prevent double-spends. Reconnect to verify and proceed.",
    };
  }

  // 3. Monotonic nonce replay check
  if (input.nonce <= input.lastAcceptedNonce) {
    return {
      state: "CONFLICT_QUARANTINED",
      allowedToClearLocally: false,
      maxOfflineLiabilityCreo: 0,
      reasonCode: "NONCE_REPLAY",
      uiBanner:
        "Conflict Detected — A duplicate or out-of-sequence nonce was detected. This item is quarantined until reviewed.",
    };
  }

  // 4. Online finality
  if (input.isOnline && input.hasHcsConsensusTs) {
    return {
      state: "FINAL_ANCHORED",
      allowedToClearLocally: true,
      maxOfflineLiabilityCreo: 0,
      reasonCode: "HCS_FINALIZED",
      uiBanner: null,
    };
  }

  // 5. Tier 3: High-value / sensitive auth fails closed offline
  if (input.isHighValueOrSensitive || input.deedValueCreo > input.tier2MaxCreo) {
    return {
      state: "FAIL_CLOSED",
      allowedToClearLocally: false,
      maxOfflineLiabilityCreo: 0,
      reasonCode: "TIER3_OFFLINE_BLOCK",
      uiBanner:
        "Live Check Required — High-value or expired-epoch actions pause while offline to prevent double-spends. Reconnect to verify and proceed.",
    };
  }

  // 6. Explicit consent required for any non-final offline acceptance
  if (!input.hasOfflineConsentFlag) {
    return {
      state: "FAIL_CLOSED",
      allowedToClearLocally: false,
      maxOfflineLiabilityCreo: 0,
      reasonCode: "MISSING_OFFLINE_CONSENT",
      uiBanner:
        "Offline Consent Required — Confirm provisional non-final terms before signing offline.",
    };
  }

  const epochFresh = input.nowTs - input.lastHcsEpochTs <= input.epochMaxTtlMs;
  const withinDailyCap = input.dailyUsedCreo + input.deedValueCreo <= input.dailyCapCreo;
  const uniqueChannels = new Set(input.channels).size;

  // 7. Tier 1: Routine provisional clearing
  if (
    epochFresh &&
    withinDailyCap &&
    input.deedValueCreo <= input.tier1MaxCreo &&
    uniqueChannels >= 1
  ) {
    return {
      state: "LOCAL_PROVISIONAL",
      allowedToClearLocally: true,
      maxOfflineLiabilityCreo,
      reasonCode: "TIER1_PROVISIONAL",
      uiBanner: `Offline Guard Active — Using local epoch from ${new Date(
        input.lastHcsEpochTs
      ).toISOString()}. Routine deeds clear provisionally within your cap; larger items stay on hold until reconnect.`,
    };
  }

  // 8. Tier 2: Escrow hold (stale epoch, over Tier 1 value, or over daily cap)
  if (uniqueChannels >= 2) {
    return {
      state: "ESCROW_HOLD",
      allowedToClearLocally: false,
      maxOfflineLiabilityCreo,
      reasonCode: !epochFresh ? "STALE_EPOCH_HOLD" : "TIER2_VALUE_HOLD",
      uiBanner:
        "Held for Safety — This action exceeds offline limits. Your proof is saved and signed locally, but won't finalize until a peer reconnects to Hedera.",
    };
  }

  // 9. Escalation fallback if channel diversity isn't met
  return {
    state: "FAIL_CLOSED",
    allowedToClearLocally: false,
    maxOfflineLiabilityCreo: 0,
    reasonCode: "INSUFFICIENT_CHANNEL_DIVERSITY",
    uiBanner:
      "Live Check Required — Add a second verification channel (e.g., QR + BLE/witness co-sign) or reconnect to Hedera.",
  };
}
