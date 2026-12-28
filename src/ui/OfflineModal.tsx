import { OFFLINE_CAP_HOURS, type OfflineReport } from '../sim';

function signed(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
}

export function OfflineModal({ report, onClose }: { report: OfflineReport; onClose: () => void }) {
  const r = report.resources;
  const notable = report.events.filter((e) => e.tone !== 'info').slice(-12);
  return (
    <div className="modalBack" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>While you were away</h2>
        <p>
          {report.days} days passed in the valley
          {report.capped && ` (time away is capped at ${OFFLINE_CAP_HOURS} hours)`}.
        </p>
        <ul className="list">
          <li>💠 Stones {signed(r.stones)}</li>
          <li>🌿 Herbs {signed(r.herbs)}</li>
          {r.beastCores !== 0 && <li>🦴 Beast cores {signed(r.beastCores)}</li>}
          <li>📜 Renown {signed(report.renown)}</li>
          <li>🧘 Cultivation layers gained {signed(report.layersGained)}</li>
        </ul>
        {notable.length > 0 && (
          <>
            <h3>Notable events</h3>
            <ul className="list small">
              {notable.map((e, i) => (
                <li key={i} className={`tone-${e.tone}`}>
                  {e.text}
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="muted small">No one dies or deserts while you are away, and upkeep is waived.</p>
        <button className="primary" onClick={onClose}>
          Return to the sect
        </button>
      </div>
    </div>
  );
}
