import { describe, expect, it } from 'vitest';
import { parseCasaDosDadosResponse } from './api';

describe('Casa dos Dados parser', () => {
  it('parses the real cnpjs array and nested registration status', () => {
    const result = parseCasaDosDadosResponse({
      total: 4171,
      cnpjs: [{
        cnpj: '97473474000192',
        razao_social: 'SOARES & RAMPANELLI LTDA',
        nome_fantasia: '',
        situacao_cadastral: { situacao_atual: 'ATIVA', motivo: 'SEM MOTIVO', data: '2005-11-03T00:00:00Z' },
      }],
    }, { cnae: '5611201', state: 'RS', city: 'Porto Alegre', neighborhood: '', activeOnly: true });

    expect(result.total).toBe(4171);
    expect(result.leads).toHaveLength(1);
    expect(result.leads[0]).toMatchObject({
      cnpj: '97473474000192',
      legalName: 'SOARES & RAMPANELLI LTDA',
      status: 'ATIVA',
      cnae: '5611201',
      city: 'Porto Alegre',
      state: 'RS',
    });
  });
});
