import AppIcon from "./AppIcon";

// cards: [{ label, value, icon, tone }]
export default function StatCards({ cards }) {
  return (
    <section className="stats">
      {cards.map((c) => (
        <div key={c.label} className="stat">
          <div className={`stat-icon tone-${c.tone}`}>
            <AppIcon name={c.icon} />
          </div>
          <div>
            <div className="stat-value">{c.value}</div>
            <div className="stat-label">{c.label}</div>
          </div>
        </div>
      ))}
    </section>
  );
}
