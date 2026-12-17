export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'won' | 'lost';

export interface Lead {
  cnpj: string;
  legalName: string;
  tradeName?: string;
  cnae?: string;
  cnaeDescription?: string;
  status?: string;
  city?: string;
  state?: string;
  neighborhood?: string;
  address?: string;
  zip?: string;
  phone?: string;
  email?: string;
  openedAt?: string;
  source: string;
}

export interface SavedLead extends Lead {
  id: string;
  leadStatus: LeadStatus;
  notes: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  savedAt: string;
  updatedAt: string;
}

export const digits = (value = '') => value.replace(/\D/g, '');

export function formatCnpj(value = '') {
  const d = digits(value).padStart(14, '0').slice(-14);
  return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
}

export function isValidCnpj(value = '') {
  const d = digits(value);
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const check = (length: number) => {
    let sum = 0;
    let weight = length - 7;
    for (let i = 0; i < length; i++) {
      sum += Number(d[i]) * weight--;
      if (weight < 2) weight = 9;
    }
    const rest = sum % 11;
    return (rest < 2 ? 0 : 11 - rest) === Number(d[length]);
  };
  return check(12) && check(13);
}

export function normalizeText(value = '') {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
}

export function toSavedLead(lead: Lead, now = new Date()): SavedLead {
  const iso = now.toISOString();
  return {
    ...lead,
    cnpj: digits(lead.cnpj),
    id: digits(lead.cnpj),
    leadStatus: 'new',
    notes: '',
    contactName: '',
    contactEmail: lead.email || '',
    contactPhone: lead.phone || '',
    savedAt: iso,
    updatedAt: iso,
  };
}

export function addLead(leads: SavedLead[], lead: Lead) {
  const cnpj = digits(lead.cnpj);
  if (leads.some((item) => item.cnpj === cnpj)) return { leads, added: false };
  return { leads: [toSavedLead(lead), ...leads], added: true };
}

export function updateLead(leads: SavedLead[], id: string, patch: Partial<SavedLead>) {
  return leads.map((lead) => lead.id === id ? { ...lead, ...patch, id: lead.id, cnpj: lead.cnpj, updatedAt: new Date().toISOString() } : lead);
}

export function filterLeads(leads: SavedLead[], query: string, status: LeadStatus | 'all') {
  const q = normalizeText(query);
  return leads.filter((lead) => {
    if (status !== 'all' && lead.leadStatus !== status) return false;
    if (!q) return true;
    return normalizeText([lead.legalName, lead.tradeName, lead.cnpj, lead.city, lead.state, lead.neighborhood, lead.contactName, lead.notes].filter(Boolean).join(' ')).includes(q);
  });
}

const csvCell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;

export function leadsToCsv(leads: SavedLead[]) {
  const headers = ['CNPJ', 'Legal name', 'Trade name', 'CNAE', 'City', 'State', 'Neighborhood', 'Address', 'ZIP', 'Phone', 'Email', 'Lead status', 'Contact name', 'Contact email', 'Contact phone', 'Notes', 'Saved at', 'Source'];
  const rows = leads.map((l) => [formatCnpj(l.cnpj), l.legalName, l.tradeName, l.cnae, l.city, l.state, l.neighborhood, l.address, l.zip, l.phone, l.email, l.leadStatus, l.contactName, l.contactEmail, l.contactPhone, l.notes, l.savedAt, l.source]);
  return [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
}
