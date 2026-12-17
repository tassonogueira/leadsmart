import { digits, normalizeText, type Lead } from '../lib/leads';

export interface SearchFilters {
  cnae: string;
  state: string;
  city: string;
  neighborhood: string;
  activeOnly: boolean;
}

export interface SearchResult { total: number; leads: Lead[] }

const pick = (obj: Record<string, unknown>, keys: string[]) => {
  for (const key of keys) if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') return String(obj[key]);
  return undefined;
};

function mapCasaDosDados(item: Record<string, unknown>, filters?: SearchFilters): Lead | null {
  const cnpj = digits(pick(item, ['cnpj', 'CNPJ', 'numero_cnpj']) || '');
  if (cnpj.length !== 14) return null;
  const registration = item.situacao_cadastral;
  const status = registration && typeof registration === 'object'
    ? pick(registration as Record<string, unknown>, ['situacao_atual', 'situacao', 'descricao'])
    : pick(item, ['situacao_cadastral', 'situacao']);
  return {
    cnpj,
    legalName: pick(item, ['razao_social', 'nome', 'legal_name']) || 'Company name unavailable',
    tradeName: pick(item, ['nome_fantasia', 'fantasia']),
    cnae: pick(item, ['codigo_atividade_principal', 'cnae_fiscal', 'cnae_principal', 'cnae']) || (filters?.cnae ? digits(filters.cnae) : undefined),
    cnaeDescription: pick(item, ['descricao_atividade_principal', 'cnae_fiscal_descricao']),
    status,
    city: pick(item, ['municipio', 'cidade']) || filters?.city.trim() || undefined,
    state: pick(item, ['uf', 'estado']) || filters?.state || undefined,
    neighborhood: pick(item, ['bairro']) || filters?.neighborhood.trim() || undefined,
    address: [pick(item, ['descricao_tipo_de_logradouro', 'tipo_logradouro']), pick(item, ['logradouro']), pick(item, ['numero'])].filter(Boolean).join(' '),
    zip: pick(item, ['cep']),
    phone: pick(item, ['telefone', 'telefone_1']),
    email: pick(item, ['email', 'correio_eletronico']),
    openedAt: pick(item, ['data_inicio_atividade', 'data_abertura']),
    source: 'Casa dos Dados public search (Receita Federal open CNPJ data)',
  };
}

export function parseCasaDosDadosResponse(data: Record<string, unknown>, filters?: SearchFilters): SearchResult {
  const raw = data.cnpjs || data.cnpj || data.data || data.resultados || data.empresas || [];
  const leads = Array.isArray(raw)
    ? raw.map((item) => mapCasaDosDados(item as Record<string, unknown>, filters)).filter((x): x is Lead => Boolean(x))
    : [];
  return { total: Number(data.total || data.quantidade || leads.length), leads };
}

export async function searchCompanies(filters: SearchFilters, signal?: AbortSignal): Promise<SearchResult> {
  const payload: Record<string, unknown> = { limite: 20, pagina: 1 };
  const cnae = digits(filters.cnae);
  if (cnae) payload.codigo_atividade_principal = [cnae];
  if (filters.activeOnly) payload.situacao_cadastral = ['ATIVA'];
  if (filters.state) payload.uf = [filters.state];
  if (filters.city.trim()) payload.municipio = [normalizeText(filters.city)];
  if (filters.neighborhood.trim()) payload.bairro = [normalizeText(filters.neighborhood)];

  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 30000);
  const onAbort = () => timeout.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  try {
    const response = await fetch('https://api.casadosdados.com.br/v5/public/cnpj/pesquisa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: timeout.signal,
    });
    if (!response.ok) throw new Error(`Public search returned HTTP ${response.status}.`);
    const data = await response.json() as Record<string, unknown>;
    return parseCasaDosDadosResponse(data, filters);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('The public Casa dos Dados search timed out or was cancelled. No sample leads were generated. Try narrower filters, retry, or validate a known CNPJ below.');
    }
    throw new Error(error instanceof Error ? `${error.message} No sample leads were generated.` : 'Public search failed. No sample leads were generated.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

export async function lookupCnpj(cnpjInput: string): Promise<Lead> {
  const cnpj = digits(cnpjInput);
  const response = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`);
  if (!response.ok) throw new Error(response.status === 404 ? 'CNPJ not found in BrasilAPI.' : `BrasilAPI returned HTTP ${response.status}.`);
  const d = await response.json() as Record<string, unknown>;
  return {
    cnpj,
    legalName: pick(d, ['razao_social']) || 'Company name unavailable',
    tradeName: pick(d, ['nome_fantasia']),
    cnae: pick(d, ['cnae_fiscal']),
    cnaeDescription: pick(d, ['cnae_fiscal_descricao']),
    status: pick(d, ['descricao_situacao_cadastral']),
    city: pick(d, ['municipio']),
    state: pick(d, ['uf']),
    neighborhood: pick(d, ['bairro']),
    address: [pick(d, ['descricao_tipo_de_logradouro']), pick(d, ['logradouro']), pick(d, ['numero']), pick(d, ['complemento'])].filter(Boolean).join(' '),
    zip: pick(d, ['cep']),
    phone: pick(d, ['ddd_telefone_1']),
    email: pick(d, ['email']),
    openedAt: pick(d, ['data_inicio_atividade']),
    source: 'BrasilAPI CNPJ lookup (Receita Federal open data)',
  };
}

export async function fetchCities(state: string): Promise<string[]> {
  if (!state) return [];
  const response = await fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${state}/municipios?orderBy=nome`);
  if (!response.ok) return [];
  const data = await response.json() as { nome: string }[];
  return data.map((city) => city.nome);
}
