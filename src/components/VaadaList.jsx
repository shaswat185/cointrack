import { useSettings } from '../context/contexts';
import { formatMoney } from '../lib/format';
import { RemoveButton } from './RemoveButton';

export function VaadaList({ vaadas }) {
  const { removeVaada } = useSettings();
  return (
    <ul className="vaada-list">
      {vaadas.map((v) => (
        <li key={v.id}>
          <div>
            {v.unlocked ? (
              <>
                <strong>🔓 {v.coinName} reached {formatMoney(v.unlocked.price, v.currency)}</strong>
                <p>{v.note}</p>
              </>
            ) : (
              <>
                <strong>🔒 {v.coinName}</strong>
                <p className="muted">
                  Opens when price {v.direction === 'above' ? 'rises' : 'falls'} to {formatMoney(v.target, v.currency)}
                </p>
              </>
            )}
          </div>
          <RemoveButton name={`${v.coinName} note`} onConfirm={() => removeVaada(v.id)} />
        </li>
      ))}
    </ul>
  );
}
