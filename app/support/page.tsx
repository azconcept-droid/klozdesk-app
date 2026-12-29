export default function SupportHome() {
  const articles = [
    ["How do I turn a note into approved facts?", "In Capture, choose a deal and add the source note with consent. Enter facts or request AI suggestions. Send proposals to Review, check their sources and conflicts, then approve with the right role. Suggestions never approve themselves."],
    ["Why can’t I approve a change?", "Your verified workspace role and the proposal’s risk determine approval access. Finance reviews money changes; manager or owner sign-off may also be required. Ask your owner to check Approval rules in Settings."],
    ["What happens when I’m offline?", "Unsent debriefs stay on this device. Saving pauses until you reconnect. If a save conflicts with a teammate’s update, preserve a recovery copy before reloading. Sync and refresh are in the header."],
    ["How do I connect email or a CRM?", "Open Integrations for each provider’s status and setup steps. Gmail, Outlook, WhatsApp Business and the listed CRMs are awaiting provider registration; they do not currently send or sync."],
  ];
  return (
    <div className="support-home">
      <div className="support-home-inner">
        <h1>How can we help?</h1>
        <p className="muted">Start a support issue, or find an answer below.</p>
        <section className="support-articles">
          <h2>Common questions</h2>
          {articles.map(([q, a]) => (
            <details key={q} className="support-article">
              <summary>{q}</summary>
              <p className="muted">{a}</p>
            </details>
          ))}
        </section>
        <section className="support-human">
          <h2>Need a person?</h2>
          <p className="muted">Human support is available by email. Automatic alerts aren’t connected yet; email the team directly for account or security issues.</p>
          <a className="link" href="mailto:support@klozdesk.com">support@klozdesk.com</a>
        </section>
      </div>
    </div>
  );
}
