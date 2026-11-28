import React, { useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";

const CREO_PER_ATTESTATION = 0.02;
const DAILY_ATTESTATION_CAP = 25;
const NETWORK_LABEL = "Hedera Testnet (On-Device Simulation)";

const PILLARS = ["Want", "Did", "Sell", "Wish", "Duty"];

const QUICK_RECOMMENDATIONS = [
{
id: "rec-row",
pillar: "Did",
title: "Ergatta 2,500m Tempo Row",
detail: "Steady zone-3 stroke cadence with form check and cool-down.",
proofTag: "Rowing telemetry & session log",
},
{
id: "rec-lift",
pillar: "Duty",
title: "Morning Mobility & Core Circuit",
detail: "20 minutes of thoracic openers, planks, and hip stability.",
proofTag: "Daily movement commitment",
},
{
id: "rec-peer",
pillar: "Sell",
title: "Peer Gym Spot & Form Coaching",
detail: "Guided set check and rep pacing for a training partner.",
proofTag: "Co-signed peer exchange",
},
];

function getTodayKey() {
const now = new Date();
const year = now.getFullYear();
const month = String(now.getMonth() + 1).padStart(2, "0");
const day = String(now.getDate()).padStart(2, "0");
return `${year}-${month}-${day}`;
}

function createInitialDayState(dateKey = getTodayKey()) {
return {
dateKey,
entries: [],
attestationCount: 0,
creoEarned: 0,
lastCheer: null,
};
}

function loadDayState(dateKey) {
const storageKey = `lgme_v2_tape_${dateKey}`;
try {
const raw = window.localStorage.getItem(storageKey);
if (!raw) return createInitialDayState(dateKey);
const parsed = JSON.parse(raw);
return {
  dateKey,
  entries: Array.isArray(parsed.entries) ? parsed.entries : [],
  attestationCount:
    typeof parsed.attestationCount === "number" ? parsed.attestationCount : 0,
  creoEarned: typeof parsed.creoEarned === "number" ? parsed.creoEarned : 0,
  lastCheer: parsed.lastCheer || null,
};
} catch {
return createInitialDayState(dateKey);
}
}

function saveDayState(state) {
const storageKey = `lgme_v2_tape_${state.dateKey}`;
try {
window.localStorage.setItem(storageKey, JSON.stringify(state));
} catch {
// Ignore storage quota errors in restricted webviews
}
}

function SetaTapeBuilder({
attestationCount,
creoEarned,
onTapeComplete,
lastCheer,
}) {
const [pillar, setPillar] = useState("Did");
const [activityTitle, setActivityTitle] = useState("");
const [notes, setNotes] = useState("");
const [attachmentName, setAttachmentName] = useState("");
const [attachmentType, setAttachmentType] = useState("");
const [activeStep, setActiveStep] = useState(1);

const remainingAttestations = Math.max(
0,
DAILY_ATTESTATION_CAP - attestationCount
);
const capReached = remainingAttestations <= 0;

useEffect(() => {
const hasTitle = activityTitle.trim().length > 0;
const hasNotes = notes.trim().length > 0;
const hasAttachment = attachmentName.trim().length > 0;

if (hasTitle && (hasNotes || hasAttachment)) {
  setActiveStep(3);
} else if (hasTitle) {
  setActiveStep(2);
} else {
  setActiveStep(1);
}
}, [activityTitle, notes, attachmentName]);

function handleRecommendationPrefill(rec) {
setPillar(rec.pillar);
setActivityTitle(rec.title);
setNotes(rec.detail);
setAttachmentName(rec.proofTag);
setAttachmentType("recommendation-preset");
}

function handleFileChange(event) {
const file = event.target.files?.[0];
if (!file) return;
setAttachmentName(file.name);
setAttachmentType(file.type || "file");
}

function handleTapeSubmit(e) {
e.preventDefault();
if (capReached || !activityTitle.trim()) return;

const record = {
  id: `tape-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  timestamp: new Date().toISOString(),
  pillar,
  title: activityTitle.trim(),
  notes: notes.trim(),
  attachmentName: attachmentName.trim() || null,
  attachmentType: attachmentType || null,
  creoAwarded: CREO_PER_ATTESTATION,
  network: NETWORK_LABEL,
  coSigned: false,
  coSignerNote: null,
};

onTapeComplete(record);

setActivityTitle("");
setNotes("");
setAttachmentName("");
setAttachmentType("");
setActiveStep(1);
}

return (
<section
  aria-label="Seta Tape Builder"
  style={{
    border: "1px solid #d4d4d8",
    borderRadius: "14px",
    padding: "16px",
    background: "#ffffff",
  }}
>
  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      gap: "8px",
      marginBottom: "12px",
    }}
  >
    <div>
      <h2 style={{ margin: 0, fontSize: "1.1rem" }}>SetaTapeBuilder</h2>
      <p style={{ margin: "2px 0 0", fontSize: "0.82rem", color: "#52525b" }}>
        {NETWORK_LABEL} · +{CREO_PER_ATTESTATION.toFixed(2)} Creo ·{" "}
        {attestationCount}/{DAILY_ATTESTATION_CAP} today
      </p>
    </div>
    <div
      style={{
        fontWeight: 700,
        fontSize: "0.95rem",
        padding: "6px 10px",
        borderRadius: "999px",
        background: "#ecfdf5",
        color: "#065f46",
      }}
    >
      {creoEarned.toFixed(2)} Creo
    </div>
  </div>

  <div
    style={{
      display: "grid",
      gridTemplateColumns: "repeat(3, 1fr)",
      gap: "6px",
      marginBottom: "12px",
    }}
  >
    {[
      { step: 1, label: "1. Movement" },
      { step: 2, label: "2. Proof & Notes" },
      { step: 3, label: "3. Red TAPE" },
    ].map((item) => {
      const isCurrent = activeStep === item.step;
      const isDone = activeStep > item.step;
      return (
        <div
          key={item.step}
          style={{
            padding: "6px 8px",
            borderRadius: "8px",
            fontSize: "0.78rem",
            fontWeight: 600,
            textAlign: "center",
            background: isCurrent
              ? "#18181b"
              : isDone
              ? "#e4e4e7"
              : "#f4f4f5",
            color: isCurrent ? "#ffffff" : "#27272a",
          }}
        >
          {item.label}
        </div>
      );
    })}
  </div>

  <div style={{ marginBottom: "12px" }}>
    <div
      style={{
        fontSize: "0.78rem",
        fontWeight: 600,
        color: "#3f3f46",
        marginBottom: "6px",
      }}
    >
      One-finger quick prefill:
    </div>
    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
      {QUICK_RECOMMENDATIONS.map((rec) => (
        <button
          key={rec.id}
          type="button"
          disabled={capReached}
          onClick={() => handleRecommendationPrefill(rec)}
          style={{
            textAlign: "left",
            padding: "10px 12px",
            borderRadius: "10px",
            border: "1px solid #e4e4e7",
            background: "#fafafa",
            cursor: capReached ? "not-allowed" : "pointer",
          }}
        >
          <div style={{ fontWeight: 600, fontSize: "0.88rem" }}>
            [{rec.pillar}] {rec.title}
          </div>
          <div style={{ fontSize: "0.78rem", color: "#52525b" }}>
            {rec.detail}
          </div>
        </button>
      ))}
    </div>
  </div>

  <form onSubmit={handleTapeSubmit}>
    <label
      htmlFor="seta-pillar"
      style={{ display: "block", fontSize: "0.8rem", fontWeight: 600 }}
    >
      Pillar
    </label>
    <select
      id="seta-pillar"
      value={pillar}
      onChange={(e) => setPillar(e.target.value)}
      style={{
        width: "100%",
        padding: "9px 10px",
        borderRadius: "8px",
        border: "1px solid #d4d4d8",
        margin: "4px 0 10px",
        fontSize: "0.9rem",
      }}
    >
      {PILLARS.map((p) => (
        <option key={p} value={p}>
          {p}
        </option>
      ))}
    </select>

    <label
      htmlFor="seta-title"
      style={{ display: "block", fontSize: "0.8rem", fontWeight: 600 }}
    >
      Workout / Movement Entry
    </label>
    <input
      id="seta-title"
      type="text"
      value={activityTitle}
      onChange={(e) => setActivityTitle(e.target.value)}
      placeholder="e.g., 30m kettlebell & row session"
      style={{
        width: "100%",
        boxSizing: "border-box",
        padding: "10px",
        borderRadius: "8px",
        border: "1px solid #d4d4d8",
        margin: "4px 0 10px",
        fontSize: "0.92rem",
      }}
    />

    <label
      htmlFor="seta-notes"
      style={{ display: "block", fontSize: "0.8rem", fontWeight: 600 }}
    >
      Session Notes / Peer Context
    </label>
    <textarea
      id="seta-notes"
      rows={2}
      value={notes}
      onChange={(e) => setNotes(e.target.value)}
      placeholder="Splits, effort, or peer check-in details..."
      style={{
        width: "100%",
        boxSizing: "border-box",
        padding: "10px",
        borderRadius: "8px",
        border: "1px solid #d4d4d8",
        margin: "4px 0 10px",
        fontSize: "0.88rem",
      }}
    />

    <label
      htmlFor="seta-file"
      style={{ display: "block", fontSize: "0.8rem", fontWeight: 600 }}
    >
      Attach Photo or Proof File
    </label>
    <input
      id="seta-file"
      type="file"
      accept="image/*,.pdf,.csv,.json,.txt"
      onChange={handleFileChange}
      style={{
        width: "100%",
        margin: "4px 0 6px",
        fontSize: "0.82rem",
      }}
    />
    {attachmentName && (
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: "0.78rem",
          background: "#f4f4f5",
          padding: "6px 10px",
          borderRadius: "8px",
          marginBottom: "10px",
        }}
      >
        <span>Attached: {attachmentName}</span>
        <button
          type="button"
          onClick={() => {
            setAttachmentName("");
            setAttachmentType("");
          }}
          style={{
            border: "none",
            background: "transparent",
            color: "#b91c1c",
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Clear
        </button>
      </div>
    )}

    <div
      style={{
        background: "#f9fafb",
        border: "1px dashed #cbd5e1",
        borderRadius: "10px",
        padding: "10px 12px",
        marginBottom: "12px",
        fontSize: "0.82rem",
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: "4px" }}>
        Live Tape Summary
      </div>
      <ul style={{ margin: 0, paddingLeft: "18px", color: "#334155" }}>
        <li>Pillar: {pillar}</li>
        <li>Activity: {activityTitle.trim() || "Pending input"}</li>
        <li>Notes: {notes.trim() || "None yet"}</li>
        <li>Attachment: {attachmentName.trim() || "None attached"}</li>
        <li>
          Reward preview:{" "}
          {capReached
            ? "Daily 25-attestation cap reached"
            : `+${CREO_PER_ATTESTATION.toFixed(2)} Creo (${remainingAttestations} left today)`}
        </li>
      </ul>
    </div>

    <button
      type="submit"
      disabled={capReached || !activityTitle.trim()}
      style={{
        width: "100%",
        padding: "14px 16px",
        borderRadius: "12px",
        border: "none",
        background:
          capReached || !activityTitle.trim() ? "#fca5a5" : "#dc2626",
        color: "#ffffff",
        fontWeight: 800,
        fontSize: "1rem",
        letterSpacing: "0.06em",
        cursor:
          capReached || !activityTitle.trim() ? "not-allowed" : "pointer",
      }}
    >
      {capReached ? "DAILY CAP REACHED (25/25)" : "TAPE"}
    </button>
  </form>

  {lastCheer && (
    <div
      role="status"
      style={{
        marginTop: "12px",
        padding: "12px",
        borderRadius: "10px",
        background: "#fef2f2",
        border: "1px solid #fecaca",
      }}
    >
      <div style={{ fontWeight: 700, color: "#991b1b", fontSize: "0.9rem" }}>
        Cheer Confirmed — {lastCheer.title}
      </div>
      <div style={{ fontSize: "0.82rem", color: "#7f1d1d", marginTop: "2px" }}>
        +{lastCheer.creoAwarded.toFixed(2)} Creo logged on {lastCheer.network}.
        Next step: generate a QR code in HealthLedgerView for peer co-signing
        or tape another movement set.
      </div>
    </div>
  )}
</section>
);
}

function HealthLedgerView({ entries, onToggleCoSign, onResetDay }) {
const [selectedQrId, setSelectedQrId] = useState(null);

const activeQrEntry = useMemo(
() => entries.find((entry) => entry.id === selectedQrId) || null,
[entries, selectedQrId]
);

return (
<section
  aria-label="Health Ledger View"
  style={{
    border: "1px solid #d4d4d8",
    borderRadius: "14px",
    padding: "16px",
    background: "#ffffff",
    marginTop: "16px",
  }}
>
  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      gap: "8px",
      marginBottom: "12px",
    }}
  >
    <div>
      <h2 style={{ margin: 0, fontSize: "1.1rem" }}>HealthLedgerView</h2>
      <p style={{ margin: "2px 0 0", fontSize: "0.82rem", color: "#52525b" }}>
        {entries.length} attested {entries.length === 1 ? "entry" : "entries"}
      </p>
    </div>
    <button
      type="button"
      onClick={onResetDay}
      style={{
        padding: "8px 12px",
        borderRadius: "8px",
        border: "1px solid #d4d4d8",
        background: "#f4f4f5",
        color: "#18181b",
        fontWeight: 600,
        fontSize: "0.8rem",
        cursor: "pointer",
      }}
    >
      Reset Today
    </button>
  </div>

  {activeQrEntry && (
    <div
      style={{
        border: "1px solid #e4e4e7",
        borderRadius: "12px",
        padding: "14px",
        marginBottom: "14px",
        background: "#fafafa",
        textAlign: "center",
      }}
    >
      <div style={{ fontWeight: 700, fontSize: "0.9rem", marginBottom: "8px" }}>
        Peer Co-Sign QR — {activeQrEntry.title}
      </div>
      <div
        style={{
          display: "inline-flex",
          padding: "10px",
          background: "#ffffff",
          borderRadius: "10px",
        }}
      >
        <QRCodeSVG
          value={JSON.stringify({
            protocol: "lgme-v2-seta",
            id: activeQrEntry.id,
            pillar: activeQrEntry.pillar,
            title: activeQrEntry.title,
            creo: activeQrEntry.creoAwarded,
            timestamp: activeQrEntry.timestamp,
          })}
          size={148}
        />
      </div>
      <div style={{ marginTop: "10px" }}>
        <button
          type="button"
          onClick={() => setSelectedQrId(null)}
          style={{
            padding: "6px 12px",
            borderRadius: "8px",
            border: "1px solid #d4d4d8",
            background: "#ffffff",
            fontSize: "0.8rem",
            cursor: "pointer",
          }}
        >
          Close QR
        </button>
      </div>
    </div>
  )}

  {entries.length === 0 ? (
    <p style={{ margin: 0, fontSize: "0.86rem", color: "#71717a" }}>
      No movement attestations recorded for today yet. Use SetaTapeBuilder
      above and press TAPE to log an entry.
    </p>
  ) : (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
      {entries.map((entry) => (
        <div
          key={entry.id}
          style={{
            border: "1px solid #e4e4e7",
            borderRadius: "10px",
            padding: "12px",
            background: "#fcfcfc",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
              gap: "8px",
            }}
          >
            <div style={{ fontWeight: 700, fontSize: "0.92rem" }}>
              [{entry.pillar}] {entry.title}
            </div>
            <span
              style={{
                fontWeight: 700,
                fontSize: "0.82rem",
                color: "#065f46",
              }}
            >
              +{entry.creoAwarded.toFixed(2)} Creo
            </span>
          </div>

          {entry.notes && (
            <p
              style={{
                margin: "6px 0 0",
                fontSize: "0.82rem",
                color: "#3f3f46",
              }}
            >
              {entry.notes}
            </p>
          )}

          {entry.attachmentName && (
            <div
              style={{
                marginTop: "6px",
                fontSize: "0.76rem",
                color: "#52525b",
              }}
            >
              Attachment: {entry.attachmentName}
            </div>
          )}

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: "10px",
              gap: "8px",
              flexWrap: "wrap",
            }}
          >
            <span style={{ fontSize: "0.75rem", color: "#71717a" }}>
              {entry.coSigned ? "Peer Co-Signed" : "Awaiting Peer Co-Sign"}
            </span>
            <div style={{ display: "flex", gap: "8px" }}>
              <button
                type="button"
                onClick={() =>
                  setSelectedQrId((prev) =>
                    prev === entry.id ? null : entry.id
                  )
                }
                style={{
                  padding: "6px 10px",
                  borderRadius: "8px",
                  border: "1px solid #d4d4d8",
                  background: "#ffffff",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {selectedQrId === entry.id ? "Hide QR" : "QR Co-Sign"}
              </button>
              <button
                type="button"
                onClick={() => onToggleCoSign(entry.id)}
                style={{
                  padding: "6px 10px",
                  borderRadius: "8px",
                  border: "none",
                  background: entry.coSigned ? "#166534" : "#27272a",
                  color: "#ffffff",
                  fontSize: "0.78rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {entry.coSigned ? "Co-Signed ✓" : "Mark Co-Signed"}
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  )}
</section>
);
}

export default function App() {
const [dateKey, setDateKey] = useState(() => getTodayKey());
const [dayState, setDayState] = useState(() => loadDayState(getTodayKey()));

useEffect(() => {
const interval = window.setInterval(() => {
  const currentKey = getTodayKey();
  if (currentKey !== dateKey) {
    setDateKey(currentKey);
    setDayState(loadDayState(currentKey));
  }
}, 30000);
return () => window.clearInterval(interval);
}, [dateKey]);

useEffect(() => {
saveDayState(dayState);
}, [dayState]);

function handleTapeComplete(record) {
setDayState((prev) => {
  if (prev.attestationCount >= DAILY_ATTESTATION_CAP) return prev;
  const nextCount = prev.attestationCount + 1;
  const nextCreo = Number((nextCount * CREO_PER_ATTESTATION).toFixed(4));
  return {
    ...prev,
    entries: [record, ...prev.entries],
    attestationCount: nextCount,
    creoEarned: nextCreo,
    lastCheer: {
      title: record.title,
      creoAwarded: record.creoAwarded,
      network: record.network,
      at: record.timestamp,
    },
  };
});
}

function handleToggleCoSign(entryId) {
setDayState((prev) => ({
  ...prev,
  entries: prev.entries.map((item) =>
    item.id === entryId ? { ...item, coSigned: !item.coSigned } : item
  ),
}));
}

function handleResetDay() {
const fresh = createInitialDayState(dateKey);
setDayState(fresh);
saveDayState(fresh);
}

return (
<main
  style={{
    maxWidth: "540px",
    margin: "0 auto",
    padding: "16px",
    fontFamily:
      "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    color: "#18181b",
    background: "#f4f4f5",
    minHeight: "100vh",
  }}
>
  <header style={{ marginBottom: "14px" }}>
    <h1 style={{ margin: 0, fontSize: "1.35rem" }}>lgme.app · v2</h1>
    <p style={{ margin: "2px 0 0", fontSize: "0.82rem", color: "#52525b" }}>
      Date Key: {dayState.dateKey} · {NETWORK_LABEL}
    </p>
  </header>

  <SetaTapeBuilder
    attestationCount={dayState.attestationCount}
    creoEarned={dayState.creoEarned}
    onTapeComplete={handleTapeComplete}
    lastCheer={dayState.lastCheer}
  />

  <HealthLedgerView
    entries={dayState.entries}
    onToggleCoSign={handleToggleCoSign}
    onResetDay={handleResetDay}
  />
</main>
);
}
