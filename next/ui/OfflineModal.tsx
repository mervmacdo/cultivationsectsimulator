import type { OfflineReport } from '../sim';

export function OfflineModal({ report, onClose }: { report: OfflineReport; onClose: () => void }) {
  return (
    <div className="modalBack" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>While you were away</h3>
        <p className="small">{report.days} days passed{report.capped ? ' (the most that passes while away)' : ''}. Nobody died; events took their cautious option.</p>
        <ul className="small">
          {report.entries.slice(-12).map((e, i) => <li key={i}>{e.text}</li>)}
        </ul>
        <button className="primary" onClick={onClose}>Back to the sect</button>
      </div>
    </div>
  );
}
