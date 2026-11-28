import { useEffect, useState, type FormEvent } from 'react';
import { api, type Company, type LookupKind, type Lookups } from '../api';
import { Badge, ErrorBox, errorText, Loading, TopBar } from '../components/ui';

const KINDS: { kind: LookupKind; title: string }[] = [
  { kind: 'STAGE', title: 'Stages' },
  { kind: 'RESULT', title: 'Results' },
  { kind: 'LEVEL', title: 'Levels' },
  { kind: 'SOURCE', title: 'Sources' },
];

/** Dropdown lists and companies (black list). */
export function SettingsPage({ onLogout }: { onLogout: () => void }) {
  const [lookups, setLookups] = useState<Lookups | null>(null);
  const [companies, setCompanies] = useState<Company[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [companyFilter, setCompanyFilter] = useState('');

  const load = () => {
    api.lookups().then(setLookups).catch((e) => setError(errorText(e)));
    api.companies().then(setCompanies).catch((e) => setError(errorText(e)));
  };
  useEffect(load, []);

  const run = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
      load();
    } catch (e) {
      setError(errorText(e));
    }
  };

  const shownCompanies = (companies ?? [])
    .filter((c) => c.name.toLowerCase().includes(companyFilter.trim().toLowerCase()))
    .sort((a, b) => Number(b.isBlacklisted) - Number(a.isBlacklisted) || a.name.localeCompare(b.name));

  return (
    <div className="page">
      <TopBar
        title="Lists & companies"
        back="#/"
        actions={
          <button className="btn ghost" onClick={onLogout}>
            Log out
          </button>
        }
      />
      <ErrorBox error={error} />
      {!lookups && <Loading />}

      {lookups &&
        KINDS.map(({ kind, title }) => (
          <section className="card" key={kind}>
            <h3>{title}</h3>
            <ul className="pill-list">
              {lookups[kind].map((l) => (
                <li key={l.id}>
                  {l.value}
                  <button
                    className="x"
                    aria-label={`Remove ${l.value}`}
                    onClick={() => confirm(`Remove "${l.value}" from ${title}?`) && run(() => api.deleteLookup(l.id))}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
            <AddForm placeholder={`New ${title.toLowerCase().replace(/s$/, '')}`} onAdd={(v) => run(() => api.createLookup(kind, v))} />
          </section>
        ))}

      {companies && (
        <section className="card">
          <h3>Companies</h3>
          <p className="muted small">Black-listed companies show a warning when you add an application for them.</p>
          <input
            type="search"
            placeholder="Filter companies…"
            value={companyFilter}
            onChange={(e) => setCompanyFilter(e.target.value)}
          />
          <ul className="company-list">
            {shownCompanies.map((c) => (
              <li key={c.id}>
                <span>
                  {c.name} <span className="muted small">({c._count?.applications ?? 0})</span>
                  {c.isBlacklisted && <Badge tone="tone-bad">black list</Badge>}
                </span>
                <button
                  className="btn small"
                  onClick={() => run(() => api.updateCompany(c.id, { isBlacklisted: !c.isBlacklisted }))}
                >
                  {c.isBlacklisted ? 'Remove from black list' : 'Black-list'}
                </button>
              </li>
            ))}
          </ul>
          <AddForm placeholder="Add company to black list" onAdd={(v) => run(() => api.createCompany(v, true))} />
        </section>
      )}
    </div>
  );
}

function AddForm({ placeholder, onAdd }: { placeholder: string; onAdd: (value: string) => Promise<void> }) {
  const [value, setValue] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const v = value.trim();
    if (!v) return;
    await onAdd(v);
    setValue('');
  };
  return (
    <form className="add-row" onSubmit={submit}>
      <input placeholder={placeholder} value={value} onChange={(e) => setValue(e.target.value)} maxLength={200} />
      <button className="btn" disabled={!value.trim()}>
        Add
      </button>
    </form>
  );
}
