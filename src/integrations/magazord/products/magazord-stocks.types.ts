export interface MagazordStockPayload {
  productId: string;
  variationId?: string;
  sku: string;
  quantity: number;
  availableQuantity?: number;
  warehouseId?: string;
  active?: boolean;
}

export interface MagazordStockResponse {
  productId: string;
  variationId?: string;
  sku: string;
  quantity: number;
  availableQuantity?: number;
  warehouseId?: string;
  status?: string;
  rawPayload?: unknown;
}

export interface MagazordStockMovementPayload {
  produto: string;
  deposito: number;
  quantidade: number;
  tipo: number;
  tipoOperacao: number;
  origemMovimento: number;
  observacao?: string;
  dataHoraMovimento?: string;
  valorMovimento?: number;
  numeroSerie?: unknown[];
}

export interface MagazordStockMovementResponse {
  status?: string;
  message?: string;
  rawPayload?: unknown;
}
