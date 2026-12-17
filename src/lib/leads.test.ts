import { describe, expect, it } from 'vitest';
import { addLead, filterLeads, formatCnpj, isValidCnpj, leadsToCsv, updateLead, type Lead } from './leads';

const lead: Lead = { cnpj: '33.000.167/0001-01', legalName: 'PETROLEO BRASILEIRO S A PETROBRAS', city: 'RIO DE JANEIRO', state: 'RJ', source: 'test' };

describe('lead helpers', () => {
  it('validates and formats CNPJ', () => {
    expect(isValidCnpj(lead.cnpj)).toBe(true);
    expect(isValidCnpj('11.111.111/1111-11')).toBe(false);
    expect(formatCnpj('33000167000101')).toBe('33.000.167/0001-01');
  });
  it('deduplicates by CNPJ', () => {
    const first = addLead([], lead);
    const second = addLead(first.leads, lead);
    expect(first.added).toBe(true);
    expect(second.added).toBe(false);
    expect(second.leads).toHaveLength(1);
  });
  it('updates, filters and exports CSV', () => {
    const saved = addLead([], lead).leads;
    const updated = updateLead(saved, saved[0].id, { leadStatus: 'qualified', notes: 'Call "Monday"' });
    expect(filterLeads(updated, 'petrobras', 'qualified')).toHaveLength(1);
    expect(filterLeads(updated, 'petrobras', 'new')).toHaveLength(0);
    expect(leadsToCsv(updated)).toContain('"Call ""Monday"""');
  });
});
