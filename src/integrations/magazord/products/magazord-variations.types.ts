export interface MagazordVariationAttributePayload {
  id?: string;
  nome: string;
  valor: string;
}

export interface MagazordProductVariationPayload {
  parentProductId: string;
  codigo: string;
  nome: string;
  opcoes: MagazordVariationAttributePayload[];
  preco?: number;
  estoque?: number;
  gtin?: string;
  ncm?: string;
  cest?: string;
  peso?: number;
  dimensoes?: {
    largura?: number;
    altura?: number;
    profundidade?: number;
  };
  ativo?: boolean;
}

export interface MagazordProductVariationResponse {
  id: string;
  codigo?: string;
  parentProductId?: string;
  status?: string;
  rawPayload: unknown;
}

export interface MagazordVariationLookupResult {
  found: boolean;
  magazordVariationId?: string;
  sku?: string;
  rawPayload?: unknown;
}
