import { useCallback, useEffect, useState } from 'react';
import { api, type Application, type Lookups, type Stats } from '../api';
import { ApplicationDetailView } from '../components/ApplicationDetailView';
import { ApplicationsTable } from '../components/ApplicationsTable';
import { Drawer } from '../components/Drawer';
import { PAGE_SIZES, Pagination } from '../components/Pagination';
import { Badge, ErrorBox, errorText, Loading, ResultBadge, TopBar } from '../components/ui';
import { daysSince, formatDate, isStale } from '../format';

type View = 'table' | 'cards';

/** Table on wide screens, cards on phones; the choice is remembered. */
function initialView(): View {
  try {
    const saved = localStorage.getItem('admin:view');
    if (saved === 'table' || saved === 'cards') return saved;
  } catch {
    /* storage blocked */
  }
  return window.matchMedia('(min-width: 720px)').matches ? 'table' : 'cards';
}

const SORTS = [
  { value: 'updatedAt:desc', label: 'Last updated' },
  { value: 'appliedAt:desc', label: 'Newest applied' },
  { value: 'appliedAt:asc', label: 'Oldest applied' },
  { value: 'company:asc', label: 'Company A–Z' },
  { value: 'stage:asc', label: 'Stage' },
];

export function ApplicationsPage({ onLogout }: { onLogout: () => void }) {
  const [lookups, setLookups] = useState<Lookups | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [items, setItems] = useState<Application[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(() => {
    try {
      const saved = Number(localStorage.getItem('admin:pageSize'));
      if (PAGE_SIZES.includes(saved)) return saved;
    } catch {
      /* storage blocked */
    }
    return 20;
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [stage, setStage] = useState('');
  const [result, setResult] = useState('');
  const [stale, setStale] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const closePanel = useCallback(() => setOpenId(null), []);
  const [sort, setSort] = useState(SORTS[0].value);
  const [view, setView] = useState<View>(initialView);
  const [filtersOpen, setFiltersOpen] = useState(() => {
    try {
      return localStorage.getItem('admin:filtersOpen') === 'true';
    } catch {
      return false;
    }
  });

  const toggleFilters = () => {
    setFiltersOpen((open) => {
      try {
        localStorage.setItem('admin:filtersOpen', String(!open));
      } catch {
        /* storage blocked */
      }
      return !open;
    });
  };

  const switchView = (next: View) => {
    setView(next);
    try {
      localStorage.setItem('admin:view', next);
    } catch {
      /* storage blocked */
    }
  };

  /** A row was changed in the table: update it in place and refresh the counts. */
  const onRowChanged = (updated: Application) => {
    setItems((prev) => prev.map((a) => (a.id === updated.id ? { ...a, ...updated } : a)));
    api.stats().then(setStats).catch(() => {});
  };

  useEffect(() => {
    api.lookups().then(setLookups).catch(() => {});
    api.stats().then(setStats).catch(() => {});
  }, []);

  // wait until typing stops before searching
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchText.trim()), 300);
    return () => clearTimeout(t);
  }, [searchText]);

  // reload from page 1 when a filter changes
  useEffect(() => {
    load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, stage, result, stale, sort, pageSize]);

  async function load(nextPage: number) {
    setLoading(true);
    setError(null);
    const [sortKey, order] = sort.split(':');
    try {
      const data = await api.applications({
        search,
        stage,
        result,
        stale: stale ? 'true' : undefined,
        sort: sortKey,
        order,
        page: nextPage,
        pageSize,
      });
      setItems(data.items);
      setTotal(data.total);
      setPage(nextPage);
      document.querySelector('.table-wrap')?.scrollTo({ top: 0 });
      if (nextPage > 1) window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }

  const filtered = Boolean(search || stage || result || stale);
  const activeFilters = [search && `“${search}”`, stage, result, stale && 'needs follow-up'].filter(Boolean) as string[];
  const clearFilters = () => {
    setSearchText('');
    setSearch('');
    setStage('');
    setResult('');
    setStale(false);
  };
  const staleDays = stats?.stale.days ?? 14;

  const onDeleted = (id: number) => {
    setOpenId(null);
    setItems((prev) => prev.filter((a) => a.id !== id));
    setTotal((t) => t - 1);
    api.stats().then(setStats).catch(() => {});
  };

  const stageCount = (value: string) => stats?.byStage.find((s) => s.value === value)?.count ?? 0;

  return (
    <div className={`page ${view === 'table' ? 'wide fit' : ''}`}>
      <TopBar
        title="Applications"
        actions={
          <>
            <button
              className={`btn ${filtersOpen || filtered ? 'active' : ''}`}
              onClick={toggleFilters}
              aria-expanded={filtersOpen}
              aria-controls="filters"
            >
              Filters{activeFilters.length > 0 && <b className="count-dot">{activeFilters.length}</b>} {filtersOpen ? '▴' : '▾'}
            </button>
            <button
              className="btn icon"
              onClick={() => switchView(view === 'table' ? 'cards' : 'table')}
              aria-label={view === 'table' ? 'Show as cards' : 'Show as table'}
              title={view === 'table' ? 'Show as cards' : 'Show as table'}
            >
              {view === 'table' ? '▤' : '▦'}
            </button>
            <a className="btn icon" href="#/settings" aria-label="Settings" title="Lists & companies">
              ⚙
            </a>
            <a className="btn primary new-btn" href="#/new">
              + New
            </a>
            <button className="btn ghost" onClick={onLogout}>
              Log out
            </button>
          </>
        }
      />

      {filtersOpen && (
        <div id="filters" className="filters">
          <input
            type="search"
            placeholder="Search job, company, source, note…"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
          <select value={stage} onChange={(e) => setStage(e.target.value)} aria-label="Stage">
            <option value="">Any stage{stats ? ` (${stats.total})` : ''}</option>
            {lookups?.STAGE.map((l) => (
              <option key={l.id} value={l.value}>
                {l.value} ({stageCount(l.value)})
              </option>
            ))}
          </select>
          <select value={result} onChange={(e) => setResult(e.target.value)} aria-label="Result">
            <option value="">Any result</option>
            {lookups?.RESULT.map((l) => (
              <option key={l.id}>{l.value}</option>
            ))}
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
            {!SORTS.some((s) => s.value === sort) && <option value={sort}>Column: {sort.replace(':', ' ')}</option>}
          </select>
          <label className="check">
            <input type="checkbox" checked={stale} onChange={(e) => setStale(e.target.checked)} />
            ⏰ Needs follow-up only{stats ? ` (${stats.stale.count})` : ''}
          </label>
        </div>
      )}

      <div className="summary small">
        <span className="muted">
          {total} {filtered ? 'found' : 'applications'}
          {activeFilters.length > 0 && ` · ${activeFilters.join(' · ')}`}
        </span>
        {filtered && (
          <button className="link-btn" onClick={clearFilters}>
            Clear filters
          </button>
        )}
      </div>
      <ErrorBox error={error} />

      {view === 'table' ? (
        items.length > 0 && (
          <ApplicationsTable
            items={items}
            lookups={lookups}
            sort={sort}
            onSort={setSort}
            onChanged={onRowChanged}
            onError={setError}
            onOpen={setOpenId}
            staleDays={staleDays}
            offset={(page - 1) * pageSize}
          />
        )
      ) : (
        <ul className="app-list">
          {items.map((a) => (
            <li key={a.id}>
              <a
                className={`app-row ${isStale(a, staleDays) ? 'stale' : ''}`}
                href={`#/app/${a.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  setOpenId(a.id);
                }}
              >
                <span className="app-main">
                  <span className="app-company">
                    {a.company?.name ?? <i className="muted">No company</i>}
                    {a.company?.isBlacklisted && <Badge tone="tone-bad">black list</Badge>}
                  </span>
                  <span className="app-title">{a.jobTitle}</span>
                </span>
                <span className="app-meta">
                  <Badge>{a.stage}</Badge>
                  <ResultBadge result={a.result} />
                  {isStale(a, staleDays) && <span className="stale-tag">{daysSince(a.updatedAt)}d, follow up?</span>}
                  <span className="muted small">{formatDate(a.appliedAt)}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}

      {loading && items.length === 0 && <Loading />}
      {!loading && items.length === 0 && !error && <p className="empty">Nothing here yet.</p>}

      {total > 0 && (
        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          disabled={loading}
          onPage={load}
          onPageSize={(size) => {
            setPageSize(size);
            try {
              localStorage.setItem('admin:pageSize', String(size));
            } catch {
              /* storage blocked */
            }
          }}
        />
      )}

      <Drawer open={openId !== null} onClose={closePanel}>
        {openId !== null && (
          <ApplicationDetailView
            id={openId}
            onClose={closePanel}
            onChanged={onRowChanged}
            onDeleted={onDeleted}
            staleDays={staleDays}
          />
        )}
      </Drawer>

      <a className="fab" href="#/new" aria-label="Add application">
        +
      </a>
    </div>
  );
}
