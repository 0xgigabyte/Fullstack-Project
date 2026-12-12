import { useCallback, useEffect, useState } from 'react';
import { Archive, ArrowLeft, Building2, CalendarDays, Megaphone, Plus, Search, Target } from 'lucide-react';
import { listCompanies } from '../services/companyService';
import { addCampaignAccounts, archiveCampaign, createCampaign, getCampaign, listCampaignAccounts, listCampaigns, removeCampaignAccount, setCampaignStatus, updateCampaign } from '../services/campaignService';
import { extractApiError } from '../utils/errorUtils';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Pagination } from '../components/ui/Pagination';
import { Spinner } from '../components/ui/Spinner';

const initialForm = () => ({ name: '', description: '', targetIndustry: '', targetLocation: '', targetCompanySizes: [], minimumIntentScore: 0, startDate: '', endDate: '', targetLeadGoal: '', autoPopulateTargets: true });
const dateValue = (value) => value ? new Date(value).toISOString().slice(0, 10) : '';

export function CampaignsPage() {
  const [campaigns, setCampaigns] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [industryFilter, setIndustryFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [sort, setSort] = useState('createdAt:desc');
  const [selected, setSelected] = useState(null);
  const [audience, setAudience] = useState([]);
  const [audiencePage, setAudiencePage] = useState(1);
  const [companyOptions, setCompanyOptions] = useState([]);
  const [selectedCompanies, setSelectedCompanies] = useState([]);
  const [form, setForm] = useState(initialForm());
  const [editing, setEditing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadCampaigns = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [sortBy, sortOrder] = sort.split(':');
      const result = await listCampaigns({ page, limit: 10, search, status: statusFilter, targetIndustry: industryFilter, targetLocation: locationFilter, sortBy, sortOrder });
      setCampaigns(result.campaigns); setPagination(result.pagination);
    } catch (err) { setError(extractApiError(err, 'Could not load campaigns.')); }
    finally { setLoading(false); }
  }, [page, search, statusFilter, industryFilter, locationFilter, sort]);
  useEffect(() => { loadCampaigns(); }, [loadCampaigns]);

  const loadDetail = useCallback(async (campaign, requestedPage = audiencePage) => {
    setSelected(campaign); setDetailLoading(true); setError('');
    try {
      const [detail, accounts] = await Promise.all([getCampaign(campaign._id), listCampaignAccounts(campaign._id, { page: requestedPage, limit: 10 })]);
      setSelected(detail); setAudience(accounts.accounts);
    } catch (err) { setError(extractApiError(err, 'Could not load campaign details.')); }
    finally { setDetailLoading(false); }
  }, [audiencePage]);

  const openCreate = () => { setSelected(null); setEditing(false); setForm(initialForm()); setShowForm(true); setError(''); };
  const openEdit = () => {
    const campaign = selected.campaign || selected;
    setForm({ name: campaign.name, description: campaign.description || '', targetIndustry: campaign.targetIndustry || '', targetLocation: campaign.targetLocation || '', targetCompanySizes: campaign.targetCompanySizes || [], minimumIntentScore: campaign.minimumIntentScore || 0, startDate: dateValue(campaign.startDate), endDate: dateValue(campaign.endDate), targetLeadGoal: campaign.targetLeadGoal || '', autoPopulateTargets: false });
    setEditing(true); setShowForm(true);
  };
  const save = async (event) => {
    event.preventDefault(); setError('');
    const campaignFields = { ...form };
    delete campaignFields.autoPopulateTargets;
    const payload = { ...campaignFields, targetLeadGoal: form.targetLeadGoal ? Number(form.targetLeadGoal) : null, minimumIntentScore: Number(form.minimumIntentScore), startDate: new Date(`${form.startDate}T00:00:00.000Z`).toISOString(), endDate: new Date(`${form.endDate}T23:59:59.999Z`).toISOString() };
    try {
      if (editing) {
        await updateCampaign((selected.campaign || selected)._id, payload); setNotice('Campaign changes saved.'); setShowForm(false); await loadDetail(selected.campaign || selected);
      } else {
        const result = await createCampaign(payload); setNotice(`Campaign created with ${result.targetedAccountsCount} matching companies.`); setShowForm(false); await loadCampaigns(); await loadDetail(result.campaign);
      }
    } catch (err) { setError(extractApiError(err, 'Could not save campaign.')); }
  };
  const doStatus = async (status) => {
    try { await setCampaignStatus(selected.campaign._id, status); setNotice(`Campaign marked ${status.toLowerCase()}.`); await loadDetail(selected.campaign); await loadCampaigns(); }
    catch (err) { setError(extractApiError(err, 'Could not update campaign status.')); }
  };
  const doArchive = async () => {
    if (!window.confirm('Archive this campaign? Its audience and attribution history will remain.')) return;
    try { await archiveCampaign(selected.campaign._id); setSelected(null); setNotice('Campaign archived.'); await loadCampaigns(); }
    catch (err) { setError(extractApiError(err, 'Could not archive campaign.')); }
  };
  const populateCriteria = async () => {
    try { const result = await addCampaignAccounts(selected.campaign._id, { mode: 'criteria' }); setNotice(`${result.addedCount} matching companies added.`); await loadDetail(selected.campaign); }
    catch (err) { setError(extractApiError(err, 'Could not update campaign audience.')); }
  };
  const openCompanyPicker = async () => {
    try { const result = await listCompanies({ page: 1, limit: 100, sortBy: 'name', sortOrder: 'asc' }); setCompanyOptions(result.companies.filter((company) => !company.isArchived)); setSelectedCompanies([]); }
    catch (err) { setError(extractApiError(err, 'Could not load companies.')); }
  };
  const addSelectedCompanies = async () => {
    try { await addCampaignAccounts(selected.campaign._id, { mode: 'manual', companyIds: selectedCompanies }); setNotice('Selected companies added to audience.'); setCompanyOptions([]); await loadDetail(selected.campaign); }
    catch (err) { setError(extractApiError(err, 'Could not add selected companies.')); }
  };
  const removeAudienceCompany = async (companyId) => {
    try { await removeCampaignAccount(selectedCampaign._id, companyId); setNotice('Company removed from the campaign audience.'); await loadDetail(selectedCampaign); }
    catch (err) { setError(extractApiError(err, 'Could not remove the company from this audience.')); }
  };

  const selectedCampaign = selected?.campaign;
  return (
    <div className="space-y-5">
      {error && <Alert variant="error" message={error} />}
      {notice && <Alert variant="success" message={notice} />}
      {selectedCampaign ? (
        <>
          <button type="button" onClick={() => { setSelected(null); setNotice(''); }} className="inline-flex items-center gap-2 text-sm text-stone-600 hover:text-stone-900"><ArrowLeft className="h-4 w-4" /> All campaigns</button>
          {detailLoading ? <div className="py-20"><Spinner /></div> : (
            <>
              <section className="border border-hairline bg-white p-5 sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div><div className="flex items-center gap-2"><Megaphone className="h-5 w-5 text-accent" /><Badge>{selectedCampaign.status}</Badge></div><h2 className="mt-3 font-display text-2xl font-semibold text-stone-900">{selectedCampaign.name}</h2><p className="mt-2 max-w-2xl text-sm text-stone-600">{selectedCampaign.description || 'No campaign objective provided.'}</p><p className="mt-3 text-xs text-stone-500">{dateValue(selectedCampaign.startDate)} to {dateValue(selectedCampaign.endDate)}</p></div>
                  <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={openEdit}>Edit</Button>{selectedCampaign.status === 'Draft' && <Button onClick={() => doStatus('Active')}>Activate</Button>}{selectedCampaign.status === 'Active' && <Button onClick={() => doStatus('Completed')}>Complete</Button>}<Button variant="ghost" onClick={doArchive}><Archive className="h-4 w-4" /> Archive</Button></div>
                </div>
                <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
                  {[["Targeted companies", selected.performance.totalTargetedCompanies], ["Associated contacts", selected.performance.totalTargetedContacts], ["Enquiries", selected.performance.enquiriesCount], ["Converted leads", selected.performance.convertedLeadsCount], ["Conversion rate", `${selected.performance.conversionRate}%`]].map(([label, value]) => <div key={label} className="border-t border-hairline pt-3"><p className="text-xs text-stone-500">{label}</p><p className="mt-1 font-display text-xl font-semibold tabular-nums">{value}</p></div>)}
                </div>
                <p className="mt-4 text-xs text-stone-500">Email delivery, advertising spend, impressions and engagement are not connected to this workspace.</p>
              </section>
              <section className="border border-hairline bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline p-4"><div><h3 className="font-display font-semibold">Target audience</h3><p className="mt-1 text-xs text-stone-500">Company membership is a snapshot. Leads attribute through the campaign field.</p></div><div className="flex gap-2"><Button size="sm" variant="secondary" onClick={populateCriteria} disabled={selectedCampaign.status === 'Completed'}><Target className="h-3.5 w-3.5" /> Match criteria</Button><Button size="sm" onClick={openCompanyPicker} disabled={selectedCampaign.status === 'Completed'}><Plus className="h-3.5 w-3.5" /> Add companies</Button></div></div>
                {companyOptions.length > 0 && <div className="space-y-3 border-b border-hairline bg-canvas p-4"><p className="text-xs text-stone-600">Select accounts to add</p><div className="grid max-h-44 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">{companyOptions.map((company) => <label key={company._id} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={selectedCompanies.includes(company._id)} onChange={(event) => setSelectedCompanies((current) => event.target.checked ? [...current, company._id] : current.filter((id) => id !== company._id))} />{company.name} <span className="text-stone-400">{company.industry}</span></label>)}</div><Button size="sm" onClick={addSelectedCompanies} disabled={!selectedCompanies.length}>Add selected ({selectedCompanies.length})</Button></div>}
                {audience.length ? <div className="divide-y divide-hairline">{audience.map((row) => <div key={row._id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"><div className="flex items-center gap-3"><Building2 className="h-4 w-4 text-stone-400" /><div><p className="text-sm font-medium">{row.companyId.name}</p><p className="text-xs text-stone-500">{row.companyId.industry} · {row.companyId.location} · {row.selectionType}</p></div></div><div className="flex items-center gap-3 text-xs text-stone-500"><span>{row.attributedLeadsCount} enquiries</span><span>{row.convertedLeadsCount} converted</span><button type="button" className="text-rose-700" onClick={() => removeAudienceCompany(row.companyId._id)} disabled={selectedCampaign.status === 'Completed'}>Remove</button></div></div>)}</div> : <p className="p-8 text-center text-sm text-stone-500">No target companies yet. Add accounts by criteria or select them manually.</p>}
                <div className="p-4"><Pagination pagination={{ page: audiencePage, limit: 10, total: selected.performance.totalTargetedCompanies, totalPages: Math.ceil(selected.performance.totalTargetedCompanies / 10) || 1, hasNextPage: audiencePage * 10 < selected.performance.totalTargetedCompanies, hasPrevPage: audiencePage > 1 }} onPageChange={(nextPage) => { setAudiencePage(nextPage); loadDetail(selectedCampaign, nextPage); }} /></div>
              </section>
            </>
          )}
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4"><div><div className="flex items-center gap-2 text-accent"><Megaphone className="h-4 w-4" /><span className="text-xs font-semibold uppercase tracking-widest">Marketing</span></div><h2 className="mt-2 font-display text-2xl font-semibold">Campaigns</h2><p className="mt-1 text-sm text-stone-500">Build account audiences and track attributed pipeline.</p></div><Button onClick={openCreate}><Plus className="h-4 w-4" /> New campaign</Button></div>
          <div className="grid gap-2 border border-hairline bg-white p-3 sm:grid-cols-2 lg:grid-cols-5"><label className="relative sm:col-span-2 lg:col-span-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" /><input className="w-full border border-hairline py-2 pl-9 pr-3 text-sm" placeholder="Search campaigns" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></label><input className="border border-hairline px-3 py-2 text-sm" placeholder="Industry" value={industryFilter} onChange={(event) => { setIndustryFilter(event.target.value); setPage(1); }} /><input className="border border-hairline px-3 py-2 text-sm" placeholder="Location" value={locationFilter} onChange={(event) => { setLocationFilter(event.target.value); setPage(1); }} /><select className="border border-hairline px-3 text-sm" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}><option value="">All statuses</option><option>Draft</option><option>Active</option><option>Completed</option></select><select className="border border-hairline px-3 text-sm" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}><option value="createdAt:desc">Newest first</option><option value="startDate:desc">Recent start date</option><option value="name:asc">Name A to Z</option></select></div>
          <div className="border border-hairline bg-white">{loading ? <div className="py-16"><Spinner /></div> : campaigns.length ? <><div className="divide-y divide-hairline">{campaigns.map((campaign) => <button type="button" key={campaign._id} onClick={() => { setAudiencePage(1); loadDetail(campaign); }} className="flex w-full flex-wrap items-center justify-between gap-4 px-4 py-4 text-left hover:bg-canvas sm:px-5"><div><div className="flex items-center gap-2"><span className="font-medium">{campaign.name}</span><Badge>{campaign.status}</Badge></div><p className="mt-1 text-xs text-stone-500">{campaign.targetIndustry || 'All industries'} · {dateValue(campaign.startDate)} to {dateValue(campaign.endDate)}</p></div><span className="text-xs text-stone-500">Created {dateValue(campaign.createdAt)}</span></button>)}</div><div className="p-4"><Pagination pagination={pagination} onPageChange={setPage} /></div></> : <div className="py-16 text-center"><CalendarDays className="mx-auto h-5 w-5 text-stone-400" /><p className="mt-3 text-sm font-medium">No campaigns found</p><p className="mt-1 text-xs text-stone-500">Create a campaign to define its target account audience.</p></div>}</div>
        </>
      )}

      {showForm && <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-stone-950/40 p-4"><form onSubmit={save} className="my-8 w-full max-w-2xl space-y-4 border border-hairline bg-white p-5 shadow-lg sm:p-7"><div><p className="text-xs uppercase tracking-widest text-accent">Campaign setup</p><h3 className="mt-1 font-display text-xl font-semibold">{editing ? 'Edit campaign' : 'Create campaign'}</h3></div><div className="grid gap-4 sm:grid-cols-2"><label className="text-xs font-medium">Campaign name<input required minLength="2" maxLength="150" className="mt-1 w-full border border-hairline px-3 py-2 text-sm" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label className="text-xs font-medium">Minimum intent score<input type="number" min="0" max="100" className="mt-1 w-full border border-hairline px-3 py-2 text-sm" value={form.minimumIntentScore} onChange={(e) => setForm({ ...form, minimumIntentScore: e.target.value })} /></label><label className="text-xs font-medium sm:col-span-2">Objective<textarea maxLength="1000" rows="2" className="mt-1 w-full border border-hairline px-3 py-2 text-sm" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label><label className="text-xs font-medium">Industry<input className="mt-1 w-full border border-hairline px-3 py-2 text-sm" value={form.targetIndustry} onChange={(e) => setForm({ ...form, targetIndustry: e.target.value })} /></label><label className="text-xs font-medium">Location<input className="mt-1 w-full border border-hairline px-3 py-2 text-sm" value={form.targetLocation} onChange={(e) => setForm({ ...form, targetLocation: e.target.value })} /></label><fieldset className="text-xs font-medium"><legend>Company sizes</legend><div className="mt-2 flex gap-3">{['Small', 'Medium', 'Large'].map((size) => <label key={size} className="flex items-center gap-1 font-normal"><input type="checkbox" checked={form.targetCompanySizes.includes(size)} onChange={(e) => setForm({ ...form, targetCompanySizes: e.target.checked ? [...form.targetCompanySizes, size] : form.targetCompanySizes.filter((item) => item !== size) })} />{size}</label>)}</div></fieldset><label className="text-xs font-medium">Lead goal<input type="number" min="1" className="mt-1 w-full border border-hairline px-3 py-2 text-sm" value={form.targetLeadGoal} onChange={(e) => setForm({ ...form, targetLeadGoal: e.target.value })} /></label><label className="text-xs font-medium">Start date<input required type="date" className="mt-1 w-full border border-hairline px-3 py-2 text-sm" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></label><label className="text-xs font-medium">End date<input required type="date" min={form.startDate} className="mt-1 w-full border border-hairline px-3 py-2 text-sm" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></label>{!editing && <label className="flex items-center gap-2 text-xs sm:col-span-2"><input type="checkbox" checked={form.autoPopulateTargets} onChange={(e) => setForm({ ...form, autoPopulateTargets: e.target.checked })} />Add matching companies to the audience when saved</label>}</div><div className="flex justify-end gap-2 border-t border-hairline pt-4"><Button variant="secondary" type="button" onClick={() => setShowForm(false)}>Cancel</Button><Button type="submit">{editing ? 'Save changes' : 'Create campaign'}</Button></div></form></div>}
    </div>
  );
}
