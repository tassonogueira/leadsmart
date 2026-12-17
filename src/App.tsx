import { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, Check, Download, Loader2, MapPin, Pencil, Plus, Search, ShieldCheck, Trash2, X } from 'lucide-react';
import { addLead, filterLeads, formatCnpj, isValidCnpj, leadsToCsv, updateLead, type Lead, type LeadStatus, type SavedLead } from './lib/leads';
import { fetchCities, lookupCnpj, searchCompanies, type SearchFilters } from './services/api';

const STORAGE_KEY = 'leadsmart.saved-leads.v1';
const STATES = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
const CNAE_PRESETS = [
  ['', 'Any CNAE'],
  ['5611201', '5611-2/01 — Restaurants'],
  ['4772500', '4772-5/00 — Cosmetics & perfumery retail'],
  ['6201501', '6201-5/01 — Custom software development'],
  ['4712100', '4712-1/00 — Mini-markets & grocery'],
  ['9602501', '9602-5/01 — Hair & beauty salons'],
  ['4520001', '4520-0/01 — Vehicle repair & maintenance'],
] as const;
const STATUSES: LeadStatus[] = ['new', 'contacted', 'qualified', 'won', 'lost'];

function loadSaved(): SavedLead[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

export default function App() {
  const [tab, setTab] = useState<'search' | 'saved'>('search');
  const [filters, setFilters] = useState<SearchFilters>({ cnae: '5611201', state: 'RS', city: 'Porto Alegre', neighborhood: '', activeOnly: true });
  const [customCnae, setCustomCnae] = useState('');
  const [cities, setCities] = useState<string[]>([]);
  const [results, setResults] = useState<Lead[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [lookup, setLookup] = useState('');
  const [saved, setSaved] = useState<SavedLead[]>(loadSaved);
  const [savedQuery, setSavedQuery] = useState('');
  const [savedStatus, setSavedStatus] = useState<LeadStatus | 'all'>('all');
  const [editing, setEditing] = useState<SavedLead | null>(null);
  const [deleting, setDeleting] = useState<SavedLead | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(saved)); }, [saved]);
  useEffect(() => { fetchCities(filters.state).then(setCities).catch(() => setCities([])); }, [filters.state]);

  const visibleSaved = useMemo(() => filterLeads(saved, savedQuery, savedStatus), [saved, savedQuery, savedStatus]);
  const savedIds = useMemo(() => new Set(saved.map((lead) => lead.cnpj)), [saved]);

  async function runSearch() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true); setError(''); setNotice('');
    try {
      const result = await searchCompanies({ ...filters, cnae: customCnae || filters.cnae }, controller.signal);
      setResults(result.leads); setTotal(result.total);
      if (!result.leads.length) setNotice('The public source returned no companies for these filters.');
    } catch (err) {
      setResults([]); setTotal(null);
      setError(err instanceof Error ? err.message : 'Search failed.');
    } finally { setLoading(false); }
  }

  async function runLookup() {
    if (!isValidCnpj(lookup)) { setError('Enter a valid 14-digit CNPJ. The check digits did not validate.'); return; }
    setLoading(true); setError(''); setNotice('');
    try {
      const lead = await lookupCnpj(lookup);
      setResults([lead]); setTotal(1);
      setNotice('CNPJ validated with BrasilAPI.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CNPJ lookup failed.');
    } finally { setLoading(false); }
  }

  function saveLead(lead: Lead) {
    const result = addLead(saved, lead);
    setSaved(result.leads);
    setNotice(result.added ? `${lead.tradeName || lead.legalName} saved locally.` : 'That CNPJ is already in your saved leads — no duplicate created.');
  }

  function exportCsv() {
    const blob = new Blob(['\ufeff' + leadsToCsv(visibleSaved)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'leadsmart-saved-leads.csv'; a.click();
    URL.revokeObjectURL(url);
  }

  const inputClass = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100';
  const labelClass = 'mb-1 block text-sm font-semibold text-slate-700';

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-emerald-600 p-2.5 text-white"><Building2 /></div>
            <div><h1 className="text-2xl font-black tracking-tight">LeadSmart</h1><p className="text-sm text-slate-500">Real Brazilian companies from public CNPJ data</p></div>
          </div>
          <nav className="flex rounded-full bg-slate-100 p-1">
            <button onClick={() => setTab('search')} className={`rounded-full px-4 py-2 font-semibold ${tab === 'search' ? 'bg-white shadow' : ''}`}>Find companies</button>
            <button onClick={() => setTab('saved')} className={`rounded-full px-4 py-2 font-semibold ${tab === 'saved' ? 'bg-white shadow' : ''}`}>Saved leads ({saved.length})</button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <section className="mb-6 rounded-3xl bg-slate-950 p-6 text-white sm:p-8">
          <div className="flex items-start gap-3"><ShieldCheck className="mt-1 shrink-0 text-emerald-400" /><div>
            <h2 className="text-2xl font-black sm:text-3xl">Segment by activity and territory — without invented leads.</h2>
            <p className="mt-2 max-w-3xl text-slate-300">Search uses the public Casa dos Dados endpoint built on Receita Federal open CNPJ data. The public endpoint returns at most about 20 companies per filter combination. Saved leads stay only in this browser.</p>
          </div></div>
        </section>

        {notice && <div className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">{notice}</div>}
        {error && <div className="mb-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-900">{error}</div>}

        {tab === 'search' ? (
          <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
            <aside className="h-fit rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="mb-4 text-lg font-black">Search filters</h3>
              <div className="space-y-4">
                <div><label className={labelClass}>CNAE preset</label><select className={inputClass} value={filters.cnae} onChange={(e) => setFilters({ ...filters, cnae: e.target.value })}>{CNAE_PRESETS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
                <div><label className={labelClass}>Custom CNAE (optional)</label><input className={inputClass} inputMode="numeric" placeholder="e.g. 5611201" value={customCnae} onChange={(e) => setCustomCnae(e.target.value.replace(/\D/g, '').slice(0, 7))} /></div>
                <div><label className={labelClass}>State (UF)</label><select className={inputClass} value={filters.state} onChange={(e) => setFilters({ ...filters, state: e.target.value, city: '' })}><option value="">All states</option>{STATES.map((state) => <option key={state}>{state}</option>)}</select></div>
                <div><label className={labelClass}>City</label><input className={inputClass} list="cities" placeholder="Start typing a city" value={filters.city} onChange={(e) => setFilters({ ...filters, city: e.target.value })} /><datalist id="cities">{cities.map((city) => <option key={city} value={city} />)}</datalist><p className="mt-1 text-xs text-slate-500">City list: IBGE public API.</p></div>
                <div><label className={labelClass}>Neighborhood</label><input className={inputClass} placeholder="Optional" value={filters.neighborhood} onChange={(e) => setFilters({ ...filters, neighborhood: e.target.value })} /></div>
                <label className="flex items-center gap-2 font-medium"><input type="checkbox" checked={filters.activeOnly} onChange={(e) => setFilters({ ...filters, activeOnly: e.target.checked })} /> Active companies only</label>
                <button disabled={loading} onClick={runSearch} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 font-bold text-white hover:bg-emerald-700 disabled:opacity-60">{loading ? <Loader2 className="animate-spin" /> : <Search />} Search public data</button>
                {loading && <button onClick={() => abortRef.current?.abort()} className="w-full rounded-xl border border-slate-300 py-2.5 font-semibold">Cancel search</button>}
              </div>
              <hr className="my-6" />
              <h3 className="mb-2 text-lg font-black">Validate one CNPJ</h3>
              <p className="mb-3 text-sm text-slate-500">Fallback when discovery is unavailable: look up a known CNPJ through BrasilAPI.</p>
              <input className={inputClass} placeholder="00.000.000/0001-00" value={lookup} onChange={(e) => setLookup(e.target.value)} />
              <button disabled={loading} onClick={runLookup} className="mt-3 w-full rounded-xl bg-slate-900 px-4 py-3 font-bold text-white disabled:opacity-60">Validate with BrasilAPI</button>
            </aside>

            <section>
              <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                <div><h3 className="text-xl font-black">Results</h3><p className="text-sm text-slate-500">{total === null ? 'Run a search or validate a CNPJ.' : `${results.length} shown · ${total.toLocaleString('en-US')} matching in the public source`}</p></div>
              </div>
              {!results.length && !loading && <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">No companies loaded yet. LeadSmart never fills this space with fictional examples.</div>}
              <div className="grid gap-4 md:grid-cols-2">
                {results.map((lead) => (
                  <article key={lead.cnpj} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-start justify-between gap-3"><div><h4 className="font-black leading-tight">{lead.tradeName || lead.legalName}</h4><p className="mt-1 text-sm text-slate-500">{lead.legalName}</p></div>{lead.status && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">{lead.status}</span>}</div>
                    <dl className="mt-4 space-y-2 text-sm text-slate-600">
                      <div><dt className="inline font-bold text-slate-800">CNPJ: </dt><dd className="inline">{formatCnpj(lead.cnpj)}</dd></div>
                      {lead.cnae && <div><dt className="inline font-bold text-slate-800">CNAE: </dt><dd className="inline">{lead.cnae}{lead.cnaeDescription ? ` — ${lead.cnaeDescription}` : ''}</dd></div>}
                      <div className="flex gap-1.5"><MapPin size={16} className="mt-0.5 shrink-0" /><span>{[lead.address, lead.neighborhood, lead.city, lead.state, lead.zip].filter(Boolean).join(' · ') || 'Address unavailable in source'}</span></div>
                      {lead.phone && <div><dt className="inline font-bold text-slate-800">Phone: </dt><dd className="inline">{lead.phone}</dd></div>}
                      {lead.email && <div className="break-all"><dt className="inline font-bold text-slate-800">Email: </dt><dd className="inline">{lead.email}</dd></div>}
                    </dl>
                    <p className="mt-4 text-xs text-slate-400">Source: {lead.source}</p>
                    <button onClick={() => saveLead(lead)} disabled={savedIds.has(lead.cnpj)} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 font-bold text-white disabled:bg-slate-200 disabled:text-slate-500">{savedIds.has(lead.cnpj) ? <><Check size={18} /> Saved</> : <><Plus size={18} /> Save lead</>}</button>
                  </article>
                ))}
              </div>
            </section>
          </div>
        ) : (
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div><h3 className="text-xl font-black">Saved leads</h3><p className="text-sm text-slate-500">Stored only in this browser with localStorage.</p></div>
              <button onClick={exportCsv} disabled={!visibleSaved.length} className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 font-bold text-white disabled:opacity-50"><Download size={18} /> Export CSV</button>
            </div>
            <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_220px]">
              <input className={inputClass} placeholder="Search name, CNPJ, city, contact or notes" value={savedQuery} onChange={(e) => setSavedQuery(e.target.value)} />
              <select className={inputClass} value={savedStatus} onChange={(e) => setSavedStatus(e.target.value as LeadStatus | 'all')}><option value="all">All statuses</option>{STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}</select>
            </div>
            {!visibleSaved.length ? <div className="rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-500">No saved leads match. Find real companies and save them from the search tab.</div> : (
              <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-sm">
                <thead><tr className="border-b text-slate-500"><th className="py-3 pr-3">Company</th><th className="py-3 pr-3">Location</th><th className="py-3 pr-3">Status</th><th className="py-3 pr-3">Contact</th><th className="py-3 pr-3">Notes</th><th className="py-3">Actions</th></tr></thead>
                <tbody>{visibleSaved.map((lead) => (
                  <tr key={lead.id} className="border-b border-slate-100 align-top">
                    <td className="py-3 pr-3"><strong>{lead.tradeName || lead.legalName}</strong><br /><span className="text-slate-500">{formatCnpj(lead.cnpj)}</span></td>
                    <td className="py-3 pr-3">{[lead.neighborhood, lead.city, lead.state].filter(Boolean).join(' · ')}</td>
                    <td className="py-3 pr-3"><span className="rounded-full bg-slate-100 px-2.5 py-1 font-bold">{lead.leadStatus}</span></td>
                    <td className="py-3 pr-3">{lead.contactName || '—'}<br /><span className="text-slate-500">{lead.contactEmail || lead.contactPhone}</span></td>
                    <td className="max-w-xs py-3 pr-3 text-slate-600">{lead.notes || '—'}</td>
                    <td className="py-3"><div className="flex gap-2"><button aria-label="Edit lead" onClick={() => setEditing({ ...lead })} className="rounded-lg border p-2 hover:bg-slate-50"><Pencil size={17} /></button><button aria-label="Delete lead" onClick={() => setDeleting(lead)} className="rounded-lg border p-2 text-red-600 hover:bg-red-50"><Trash2 size={17} /></button></div></td>
                  </tr>))}
                </tbody></table></div>
            )}
          </section>
        )}

        <footer className="py-8 text-center text-sm text-slate-500">Public company data does not equal consent to spam. Use a lawful basis, identify yourself clearly, and honor opt-outs under Brazil's LGPD.</footer>
      </main>

      {deleting && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50 p-0 sm:items-center sm:justify-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="delete-title">
          <div className="w-full rounded-t-3xl bg-white p-6 sm:max-w-md sm:rounded-3xl">
            <div className="mb-4 flex items-start justify-between gap-3"><h3 id="delete-title" className="text-xl font-black">Delete saved lead?</h3><button aria-label="Close" onClick={() => setDeleting(null)}><X /></button></div>
            <p className="text-slate-600">Delete <strong>{deleting.tradeName || deleting.legalName}</strong> ({formatCnpj(deleting.cnpj)}) from this browser? This cannot be undone.</p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <button className="rounded-xl border border-slate-300 py-3 font-bold" onClick={() => setDeleting(null)}>Cancel</button>
              <button className="rounded-xl bg-red-600 py-3 font-bold text-white hover:bg-red-700" onClick={() => { setSaved(saved.filter((item) => item.id !== deleting.id)); setNotice(`${deleting.tradeName || deleting.legalName} deleted.`); setDeleting(null); }}>Delete lead</button>
            </div>
          </div>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50 p-0 sm:items-center sm:justify-center sm:p-4" role="dialog" aria-modal="true">
          <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 sm:max-w-lg sm:rounded-3xl">
            <div className="mb-5 flex items-start justify-between gap-3"><div><h3 className="text-xl font-black">Edit saved lead</h3><p className="text-sm text-slate-500">{editing.tradeName || editing.legalName} · {formatCnpj(editing.cnpj)}</p></div><button aria-label="Close" onClick={() => setEditing(null)}><X /></button></div>
            <div className="space-y-4">
              <div><label className={labelClass}>Status</label><select className={inputClass} value={editing.leadStatus} onChange={(e) => setEditing({ ...editing, leadStatus: e.target.value as LeadStatus })}>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></div>
              <div><label className={labelClass}>Contact name</label><input className={inputClass} value={editing.contactName} onChange={(e) => setEditing({ ...editing, contactName: e.target.value })} /></div>
              <div><label className={labelClass}>Contact email</label><input className={inputClass} type="email" value={editing.contactEmail} onChange={(e) => setEditing({ ...editing, contactEmail: e.target.value })} /></div>
              <div><label className={labelClass}>Contact phone / WhatsApp</label><input className={inputClass} value={editing.contactPhone} onChange={(e) => setEditing({ ...editing, contactPhone: e.target.value })} /></div>
              <div><label className={labelClass}>Notes</label><textarea className={inputClass} rows={5} value={editing.notes} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} placeholder="Next step, context, opt-out, follow-up date..." /></div>
              <button className="w-full rounded-xl bg-emerald-600 py-3 font-bold text-white" onClick={() => { setSaved(updateLead(saved, editing.id, editing)); setEditing(null); setNotice('Saved lead updated.'); }}>Save changes</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
