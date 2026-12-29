import Link from 'next/link';
import type { RateObservation } from '@/lib/rates';
import { cityName, itemName, priceText } from '@/lib/rate-view';

/** Published observations with their specification, date, source and sample flag. */
export function RateTable({ rows, showCity = true, showItem = true }: { rows: RateObservation[]; showCity?: boolean; showItem?: boolean }) {
  return (
    <div className="table-wrap">
      <table className="data">
        <thead>
          <tr>
            {showItem && <th scope="col">Item</th>}
            {showCity && <th scope="col">City</th>}
            <th scope="col">Specification</th>
            <th scope="col">Rate</th>
            <th scope="col">Effective</th>
            <th scope="col">Source</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.item}-${r.city}-${r.spec}`}>
              {showItem && <td><Link href={`/rates/${r.city}/${r.item}`}>{itemName(r.item)}</Link></td>}
              {showCity && <td><Link href={`/rates/${r.city}`}>{cityName(r.city)}</Link></td>}
              <td>{r.spec}</td>
              <td>
                <strong>{priceText(r)}</strong>{' '}
                {r.sample && <span className="tag sample">Sample</span>}
              </td>
              <td>{r.effectiveAt ?? '—'}</td>
              <td>{r.sample ? 'Design preview figure, not verified' : r.source ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SampleRatesNotice() {
  return (
    <p className="calc-meta">
      Rows marked <span className="tag sample">Sample</span> are illustrative figures from the design preview. They are not verified market rates and must not be used for budgeting.
    </p>
  );
}
