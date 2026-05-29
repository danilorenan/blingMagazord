import { Injectable } from '@nestjs/common';
import { AppConfigService } from '../../config/app-config.service';

const CAME_ACCOUNT_ID = 'dd9ae29d-c7f2-46c0-b62f-15a98d9bbc66';
const CAME_TARGET_DEPOSIT_ID = 251;
const MAGAZORD_STOCK_MOVEMENT_PATH = '/v1/estoque';

export interface CameStockMovementPrepareInput {
  magazordDerivativeCode?: string;
  quantity?: number;
  targetDepositId?: number;
  tipo?: number;
  tipoOperacao?: number | null;
  origemMovimento?: number | null;
  observacao?: string;
  dataHoraMovimento?: string | null;
}

@Injectable()
export class CameStockMovementPrepService {
  constructor(private readonly config: AppConfigService) {}

  prepare(input: CameStockMovementPrepareInput) {
    const targetDepositId = input.targetDepositId ?? CAME_TARGET_DEPOSIT_ID;
    const quantity = input.quantity ?? 1;
    const derivativeCode = input.magazordDerivativeCode?.trim() ?? '';
    const tipo = input.tipo ?? 1;
    const tipoOperacao = input.tipoOperacao ?? null;
    const origemMovimento = input.origemMovimento ?? null;
    const dataHoraMovimentoInput = input.dataHoraMovimento?.trim();
    const parsedDataHoraMovimento =
      dataHoraMovimentoInput === undefined || dataHoraMovimentoInput.length === 0
        ? this.nowIso()
        : parseIsoDate(dataHoraMovimentoInput);
    const observacaoInput = input.observacao?.trim();
    const observacao =
      observacaoInput === undefined || observacaoInput.length === 0
        ? 'Dry-run CAME KIDS deposito 251 - sem escrita real'
        : observacaoInput;
    const payloadPreview = {
      produto: derivativeCode.length > 0 ? derivativeCode : null,
      deposito: targetDepositId,
      quantidade: quantity,
      tipo,
      tipoOperacao,
      origemMovimento,
      observacao,
      dataHoraMovimento: parsedDataHoraMovimento ?? dataHoraMovimentoInput ?? null,
      valorMovimento: 0,
      numeroSerie: [],
    };
    const blockers = [
      ...(!derivativeCode ? ['MAGAZORD_DERIVATIVE_CODE_REQUIRED_FOR_STOCK_MOVEMENT'] : []),
      ...(targetDepositId !== CAME_TARGET_DEPOSIT_ID
        ? ['CAME_STOCK_MOVEMENT_TARGET_DEPOSIT_MUST_BE_251']
        : []),
      ...(quantity <= 0 ? ['MAGAZORD_STOCK_MOVEMENT_QUANTITY_INVALID'] : []),
      ...(![1, 2, 3, 4].includes(tipo) ? ['MAGAZORD_STOCK_TYPE_INVALID'] : []),
      ...(tipoOperacao === null || ![0, 1, 2].includes(tipoOperacao)
        ? ['MAGAZORD_STOCK_OPERATION_TYPE_NOT_CONFIRMED']
        : []),
      ...(origemMovimento === null ? ['MAGAZORD_STOCK_MOVEMENT_ORIGIN_NOT_CONFIRMED'] : []),
      ...(parsedDataHoraMovimento === null ? ['MAGAZORD_STOCK_MOVEMENT_DATE_INVALID'] : []),
      'MAGAZORD_STOCK_MOVEMENT_DEPOSIT_FIELD_REQUIRES_CONFIRMATION',
      ...(!this.config.cameStockMovementRealEnabled ? ['CAME_STOCK_MOVEMENT_REAL_DISABLED'] : []),
    ];
    const warnings = [
      'MAGAZORD_STOCK_MOVEMENT_DRY_RUN_ONLY',
      'MAGAZORD_STOCK_MOVEMENT_CONTRACT_REQUIRES_OPERATOR_CONFIRMATION',
    ];

    return {
      accountId: CAME_ACCOUNT_ID,
      sourceMagazordAccountId: CAME_ACCOUNT_ID,
      targetDepositId,
      operationMode: 'DRY_RUN',
      payloadPreview,
      requestPreview: {
        method: 'POST',
        providerPath: MAGAZORD_STOCK_MOVEMENT_PATH,
        wouldSendBody: true,
        bodyTopLevelKeys: Object.keys(payloadPreview),
        bodyByteLength: Buffer.byteLength(JSON.stringify(payloadPreview), 'utf8'),
      },
      readiness: {
        readyForDryRun:
          blockers.filter((blocker) => blocker !== 'CAME_STOCK_MOVEMENT_REAL_DISABLED').length ===
          0,
        readyForRealMagazordStockWrite: false,
        blockers: Array.from(new Set(blockers)),
        warnings,
      },
      flags: {
        cameStockMovementRealEnabled: this.config.cameStockMovementRealEnabled,
        cameStockMovementAllowedDerivativeCodes:
          this.config.cameStockMovementAllowedDerivativeCodes,
        cameStockMovementAllowedDepositIds: this.config.cameStockMovementAllowedDepositIds,
        cameStockMovementAllowedOriginMovements:
          this.config.cameStockMovementAllowedOriginMovements,
        cameStockMovementConfirmationPhrase: this.config.cameStockMovementConfirmationPhrase,
      },
      writesPerformed: false,
      providerWritesPerformed: false,
    };
  }

  private nowIso(): string {
    return new Date().toISOString();
  }
}

function parseIsoDate(value: string): string | null {
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) return null;
  return new Date(timestamp).toISOString();
}
