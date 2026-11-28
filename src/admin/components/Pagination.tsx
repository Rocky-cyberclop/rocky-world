export const PAGE_SIZES = [20, 50, 100];

interface Props {
  page: number;
  pageSize: number;
  total: number;
  disabled?: boolean;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
}

/** "1 2 3 … 9" with the current page in the middle */
function pageNumbers(page: number, pages: number): (number | '…')[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const around = [page - 1, page, page + 1].filter((p) => p > 1 && p < pages);
  const out: (number | '…')[] = [1];
  if (around[0] > 2) out.push('…');
  out.push(...around);
  if (around[around.length - 1] < pages - 1) out.push('…');
  out.push(pages);
  return out;
}

export function Pagination({ page, pageSize, total, disabled, onPage, onPageSize }: Props) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <nav className="pagination" aria-label="Pages">
      <span className="muted small">
        {from}–{to} of {total}
      </span>
      <div className="pages">
        <button className="btn small" disabled={disabled || page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
          ‹
        </button>
        {pageNumbers(page, pages).map((p, i) =>
          p === '…' ? (
            <span key={`gap${i}`} className="muted">
              …
            </span>
          ) : (
            <button
              key={p}
              className={`btn small ${p === page ? 'primary' : ''}`}
              disabled={disabled}
              aria-current={p === page ? 'page' : undefined}
              onClick={() => p !== page && onPage(p)}
            >
              {p}
            </button>
          ),
        )}
        <button className="btn small" disabled={disabled || page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page">
          ›
        </button>
      </div>
      <label className="page-size">
        <span className="muted small">Rows</span>
        <select value={pageSize} disabled={disabled} onChange={(e) => onPageSize(Number(e.target.value))}>
          {PAGE_SIZES.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
    </nav>
  );
}
