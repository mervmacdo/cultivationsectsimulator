import { dateLabel, type LogEntry } from '../sim';

export function Chronicle({ log }: { log: LogEntry[] }) {
  return (
    <aside className="chronicle">
      <h3>📜 Chronicle</h3>
      <ul>
        {[...log].reverse().slice(0, 80).map((e, i) => (
          <li key={i} className={`log-${e.tone}`}>
            <span className="muted small">{dateLabel(e.day)}</span>
            <div>{e.text}</div>
          </li>
        ))}
      </ul>
    </aside>
  );
}
