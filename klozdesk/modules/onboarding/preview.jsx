// Vercel preview only. All changes are held in React state.
import React from "react";
import { createRoot } from "react-dom/client";
window.React = React;
const labels = {
  owner: "Business owner",
  manager: "Sales manager",
  rep: "Sales rep",
  finance: "Finance",
};
function Preview() {
  const [role, pick] = React.useState(
    Object.hasOwn(labels, location.hash.slice(1)) ? location.hash.slice(1) : "owner",
  );
  const [journey, save] = React.useState(null);
  const [version, restart] = React.useState(0);
  function reset(value) {
    pick(value);
    save(null);
    restart((v) => v + 1);
    history.replaceState(null, "", "#" + value);
  }
  const config = {
    role,
    gate: "active",
    workspaceId: "sample",
    workspaceName: "Meridian",
    userId: role,
    userName: { owner: "Quadri", rep: "Ada", manager: "Bola", finance: "Ife" }[role],
    templates: window.sampleTemplates,
    industry: "Other",
    currency: "NGN",
    journey,
    preview: true,
    firstDeals: [{ id: "sample-deal", company: "Lagoon Foods", product: "Supply agreement" }],
    previewFirst: ({ text, source, consent }) =>
      window.previewCapture(
        {
          captures: [],
          proposals: [],
          reviewedFields: {},
          fieldDefs: [],
          workspaceDeals: [{ id: "sample-deal", currency: "NGN" }],
        },
        { text, consent, dealId: "sample-deal" },
        source,
        new Date().toISOString(),
      ),
    saveFirst: async () => {},
    onSaveJourney: async (d) => save(d),
    progress: { live: [] },
    onWork: () => reset(role),
  };
  return (
    <>
      <nav aria-label="Preview controls">
        <label>
          Preview as{" "}
          <select value={role} onChange={(e) => reset(e.target.value)}>
            {Object.entries(labels).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <button onClick={() => reset(role)}>Restart</button>
      </nav>
      {journey?.step === "done" ? (
        <main className="preview-end">
          <h1>Today</h1>
          <p>Preview complete. Your first action would appear here.</p>
          {journey.next !== "later" && <window.KdFirstAction config={config} />}
          <p>Choose another role or restart to try again. Nothing was saved.</p>
        </main>
      ) : (
        <window.KdJourney key={version} config={config} />
      )}
    </>
  );
}
window.startJourneyPreview = () => createRoot(document.querySelector("#demo")).render(<Preview />);
