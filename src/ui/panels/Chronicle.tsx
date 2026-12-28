import { dateLabel, type LogEntry } from '../../sim';

export function Chronicle({ log }: { log: LogEntry[] }) {
  const recent = log.slice(-80).reverse();
  return (
    <aside className="chronicle">
      <h3>📜 Chronicle</h3>
      <ol>
        {recent.map((e, i) => (
          <li key={log.length - i} className={`tone-${e.tone}`}>
            <span className="when">{dateLabel(e.day)}</span>
            {e.text}
          </li>
        ))}
      </ol>
    </aside>
  );
}
