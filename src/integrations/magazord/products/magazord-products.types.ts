export interface MagazordProductDimensions {
  largura?: number;
  altura?: number;
  profundidade?: number;
}

export interface MagazordSimpleProductPayload {
  codigo: string;
  nome: string;
  descricao?: string;
  descricaoCurta?: string;
  categoriaId: string;
  marcaId?: string;
  gtin?: string;
  ncm?: string;
  cest?: string;
  peso?: number;
  dimensoes?: MagazordProductDimensions;
  unidade?: string;
  ativo?: boolean;
  preco?: number;
  estoque?: number;
  atributos?: Record<string, unknown>;
}

export interface MagazordProductResponse {
  id: string;
  codigo?: string;
  nome?: string;
  status?: string;
  rawPayload: unknown;
}

export interface MagazordProductLookupResult {
  found: boolean;
  magazordProductId?: string;
  sku?: string;
  rawPayload?: unknown;
}
