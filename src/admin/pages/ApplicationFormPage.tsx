import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api, type ApplicationInput, type Company, type Lookups } from '../api';
import { ErrorBox, errorText, Loading, TopBar, Warnings } from '../components/ui';
import { toDateInput, todayInput } from '../format';
import { go } from '../router';

const EMPTY: ApplicationInput = {
  companyName: '',
  jobTitle: '',
  link: '',
  source: '',
  level: '',
  stage: 'Applied CV',
  result: 'Waiting',
  appliedAt: todayInput(),
  note: '',
};

/** Add (no id) or edit (id) an application. */
export function ApplicationFormPage({ id }: { id?: number }) {
  const editing = id !== undefined;
  const [form, setForm] = useState<ApplicationInput>(EMPTY);
  const [lookups, setLookups] = useState<Lookups | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.lookups().then(setLookups).catch((e) => setError(errorText(e)));
    api.companies().then(setCompanies).catch(() => {});
    if (id !== undefined)
      api
        .application(id)
        .then((a) =>
          setForm({
            companyName: a.company?.name ?? '',
            jobTitle: a.jobTitle,
            link: a.link ?? '',
            source: a.source ?? '',
            level: a.level ?? '',
            stage: a.stage,
            result: a.result,
            appliedAt: toDateInput(a.appliedAt),
            note: a.note ?? '',
          }),
        )
        .catch((e) => setError(errorText(e)))
        .finally(() => setLoading(false));
  }, [editing, id]);

  const set = (key: keyof ApplicationInput) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  // warn while typing if the company is on the black list
  const blacklisted = useMemo(() => {
    const name = form.companyName.trim().toLowerCase();
    return name ? companies.find((c) => c.isBlacklisted && c.name.toLowerCase() === name) : undefined;
  }, [form.companyName, companies]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (blacklisted && !confirm(`${blacklisted.name} is on your black list. Save anyway?`)) return;
    setSaving(true);
    setError(null);
    try {
      const saved = id !== undefined ? await api.updateApplication(id, form) : await api.createApplication(form);
      go(`/app/${saved.id}`);
    } catch (err) {
      setError(errorText(err));
      setSaving(false);
    }
  };

  return (
    <div className="page">
      <TopBar title={editing ? 'Edit application' : 'New application'} back={editing ? `#/app/${id}` : '#/'} />
      {loading ? (
        <Loading />
      ) : (
        <form className="card form" onSubmit={submit}>
          <label>
            Company
            <input list="company-list" value={form.companyName} onChange={set('companyName')} maxLength={200} />
            <datalist id="company-list">
              {companies.map((c) => (
                <option key={c.id} value={c.name} />
              ))}
            </datalist>
          </label>
          {blacklisted && <Warnings items={[`${blacklisted.name} is on your black list`]} />}

          <label>
            Job title *
            <input required value={form.jobTitle} onChange={set('jobTitle')} maxLength={300} />
          </label>

          <label>
            Job post link
            <input value={form.link} onChange={set('link')} placeholder="https://…" maxLength={2000} inputMode="url" />
          </label>

          <div className="two">
            <label>
              Stage *
              <select required value={form.stage} onChange={set('stage')}>
                {lookups?.STAGE.map((l) => <option key={l.id}>{l.value}</option>)}
              </select>
            </label>
            <label>
              Result *
              <select required value={form.result} onChange={set('result')}>
                {lookups?.RESULT.map((l) => <option key={l.id}>{l.value}</option>)}
              </select>
            </label>
          </div>

          <div className="two">
            <label>
              Level
              <select value={form.level} onChange={set('level')}>
                <option value="">—</option>
                {lookups?.LEVEL.map((l) => <option key={l.id}>{l.value}</option>)}
              </select>
            </label>
            <label>
              Applied on
              <input type="date" value={form.appliedAt} onChange={set('appliedAt')} />
            </label>
          </div>

          <label>
            Source
            <input list="source-list" value={form.source} onChange={set('source')} maxLength={100} placeholder="Linkedin, ITviec…" />
            <datalist id="source-list">
              {lookups?.SOURCE.map((l) => <option key={l.id} value={l.value} />)}
            </datalist>
          </label>

          <label>
            Note
            <textarea rows={4} value={form.note} onChange={set('note')} maxLength={5000} />
          </label>

          <ErrorBox error={error} />
          <button className="btn primary wide" disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Add application'}
          </button>
          {editing && <p className="muted small">Changing stage or result here also adds a timeline entry.</p>}
        </form>
      )}
    </div>
  );
}
