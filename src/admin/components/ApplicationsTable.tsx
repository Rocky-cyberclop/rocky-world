import { useState } from 'react';
import { api, type Application, type Lookups } from '../api';
import { formatDate, resultTone } from '../format';
import { go } from '../router';
import { Badge, errorText } from './ui';

type SortKey = 'updatedAt' | 'appliedAt' | 'company' | 'jobTitle' | 'stage';

interface Props {
  items: Application[];
  lookups: Lookups | null;
  sort: string; // "key:order"
  onSort: (sort: string) => void;
  onChanged: (app: Application) => void;
  onError: (message: string) => void;
}

/** Spreadsheet-style table, same columns as the old Excel sheet. Stage/result can be changed in place. */
export function ApplicationsTable({ items, lookups, sort, onSort, onChanged, onError }: Props) {
  const [savingId, setSavingId] = useState<number | null>(null);
  const [sortKey, order] = sort.split(':');

  const header = (label: string, key?: SortKey) => {
    if (!key) return <th>{label}</th>;
    const active = sortKey === key;
    const next = active && order === 'asc' ? 'desc' : 'asc';
    return (
      <th aria-sort={active ? (order === 'asc' ? 'ascending' : 'descending') : 'none'}>
        <button className="th-sort" onClick={() => onSort(`${key}:${next}`)}>
          {label} {active ? (order === 'asc' ? '▲' : '▼') : ''}
        </button>
      </th>
    );
  };

  const change = async (app: Application, field: 'stage' | 'result', value: string) => {
    setSavingId(app.id);
    try {
      const updated = await api.updateApplication(app.id, { [field]: value });
      onChanged(updated);
    } catch (e) {
      onError(errorText(e));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="table-wrap">
      <table className="sheet">
        <thead>
          <tr>
            {header('#')}
            {header('Level')}
            {header('Job', 'jobTitle')}
            {header('Link')}
            {header('Source')}
            {header('Company', 'company')}
            {header('Stage', 'stage')}
            {header('Result')}
            {header('Applied', 'appliedAt')}
            {header('Updated', 'updatedAt')}
          </tr>
        </thead>
        <tbody>
          {items.map((a, i) => (
            <tr key={a.id} className={savingId === a.id ? 'saving' : ''}>
              <td className="num muted">{i + 1}</td>
              <td className="nowrap">{a.level ?? ''}</td>
              <td className="job">
                <a href={`#/app/${a.id}`} title="Open details">
                  {a.jobTitle}
                </a>
              </td>
              <td className="nowrap">
                {a.link?.startsWith('http') ? (
                  <a href={a.link} target="_blank" rel="noreferrer" title={a.link}>
                    Open ↗
                  </a>
                ) : (
                  ''
                )}
              </td>
              <td className="nowrap">{a.source ?? ''}</td>
              <td className="nowrap clickable" onClick={() => go(`/app/${a.id}`)}>
                {a.company?.name ?? <i className="muted">—</i>}
                {a.company?.isBlacklisted && <Badge tone="tone-bad">black list</Badge>}
              </td>
              <td>
                <select
                  className="cell-select"
                  value={a.stage}
                  disabled={savingId === a.id}
                  onChange={(e) => change(a, 'stage', e.target.value)}
                  aria-label={`Stage of ${a.jobTitle}`}
                >
                  {(lookups?.STAGE.map((l) => l.value) ?? [a.stage]).map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </td>
              <td>
                <select
                  className={`cell-select ${resultTone(a.result)}`}
                  value={a.result}
                  disabled={savingId === a.id}
                  onChange={(e) => change(a, 'result', e.target.value)}
                  aria-label={`Result of ${a.jobTitle}`}
                >
                  {(lookups?.RESULT.map((l) => l.value) ?? [a.result]).map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </td>
              <td className="nowrap">{formatDate(a.appliedAt)}</td>
              <td className="nowrap muted">{formatDate(a.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
