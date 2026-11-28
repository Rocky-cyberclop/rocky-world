import { useEffect, useState, type FormEvent } from 'react';
import { api, type ApplicationDetail, type Lookups } from '../api';
import { Badge, ErrorBox, errorText, Loading, ResultBadge, TopBar } from '../components/ui';
import { formatDate, formatDateTime, taggedLink } from '../format';
import { go } from '../router';

export function ApplicationDetailPage({ id }: { id: number }) {
  const [app, setApp] = useState<ApplicationDetail | null>(null);
  const [lookups, setLookups] = useState<Lookups | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // quick status change
  const [stage, setStage] = useState('');
  const [result, setResult] = useState('');
  const [eventNote, setEventNote] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () =>
    api
      .application(id)
      .then((a) => {
        setApp(a);
        setStage(a.stage);
        setResult(a.result);
      })
      .catch((e) => setError(errorText(e)));

  useEffect(() => {
    load();
    api.lookups().then(setLookups).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const saveStatus = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.updateApplication(id, { stage, result, eventNote: eventNote.trim() || undefined });
      setEventNote('');
      await load();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!app || !confirm(`Delete "${app.jobTitle}"? This can't be undone.`)) return;
    try {
      await api.deleteApplication(id);
      go('/');
    } catch (err) {
      setError(errorText(err));
    }
  };

  const link = app ? taggedLink(app.refCode) : null;
  const copy = async () => {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const statusChanged = app && (stage !== app.stage || result !== app.result);

  return (
    <div className="page">
      <TopBar
        title={app?.company?.name ?? 'Application'}
        back="#/"
        actions={
          app && (
            <a className="btn" href={`#/app/${id}/edit`}>
              Edit
            </a>
          )
        }
      />
      <ErrorBox error={error} />
      {!app && !error && <Loading />}

      {app && (
        <>
          <section className="card">
            <h2 className="job-title">{app.jobTitle}</h2>
            <div className="badges">
              <Badge>{app.stage}</Badge>
              <ResultBadge result={app.result} />
              {app.company?.isBlacklisted && <Badge tone="tone-bad">black list</Badge>}
            </div>
            <dl className="facts">
              <dt>Level</dt>
              <dd>{app.level ?? '—'}</dd>
              <dt>Source</dt>
              <dd>{app.source ?? '—'}</dd>
              <dt>Applied</dt>
              <dd>{formatDate(app.appliedAt)}</dd>
              <dt>Updated</dt>
              <dd>{formatDateTime(app.updatedAt)}</dd>
              <dt>Job post</dt>
              <dd>
                {app.link?.startsWith('http') ? (
                  <a href={app.link} target="_blank" rel="noreferrer">
                    Open ↗
                  </a>
                ) : (
                  (app.link ?? '—')
                )}
              </dd>
            </dl>
            {app.note && <p className="note">{app.note}</p>}
          </section>

          <section className="card">
            <h3>Update status</h3>
            <form className="status-form" onSubmit={saveStatus}>
              <select value={stage} onChange={(e) => setStage(e.target.value)} aria-label="Stage">
                {lookups?.STAGE.map((l) => <option key={l.id}>{l.value}</option>) ?? <option>{stage}</option>}
              </select>
              <select value={result} onChange={(e) => setResult(e.target.value)} aria-label="Result">
                {lookups?.RESULT.map((l) => <option key={l.id}>{l.value}</option>) ?? <option>{result}</option>}
              </select>
              <input
                placeholder="What happened? (optional)"
                value={eventNote}
                onChange={(e) => setEventNote(e.target.value)}
                maxLength={2000}
              />
              <button className="btn primary" disabled={saving || !statusChanged}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            </form>
          </section>

          <section className="card">
            <h3>Timeline</h3>
            <ol className="timeline">
              {app.events.map((ev) => (
                <li key={ev.id}>
                  <span className="muted small">{formatDateTime(ev.at)}</span>
                  <span>
                    <b>{ev.stage}</b> · {ev.result}
                  </span>
                  {ev.note && <span className="muted">{ev.note}</span>}
                </li>
              ))}
            </ol>
          </section>

          <section className="card">
            <h3>Portfolio link for this company</h3>
            <p className="muted small">Send this link with your CV. Visits through it show up here.</p>
            {link && (
              <div className="copy-row">
                <code>{link}</code>
                <button className="btn" onClick={copy}>
                  {copied ? 'Copied ✓' : 'Copy'}
                </button>
              </div>
            )}
            <p className="small">
              {app._count.visits === 0
                ? 'No visits yet.'
                : `${app._count.visits} visit${app._count.visits > 1 ? 's' : ''}, latest ${formatDateTime(app.visits[0].at)}`}
            </p>
          </section>

          <button className="btn danger wide" onClick={remove}>
            Delete application
          </button>
        </>
      )}
    </div>
  );
}
