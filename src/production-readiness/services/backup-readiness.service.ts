import { Injectable } from '@nestjs/common';
import { access, mkdir, readdir, stat, writeFile, unlink } from 'fs/promises';
import { constants } from 'fs';
import { randomUUID } from 'crypto';
import { resolve } from 'path';
import { AppConfigService } from '../../config/app-config.service';
import { BackupReadinessStatus, ProductionReadinessCheck } from '../production-readiness.types';
import { safeErrorMessage } from './production-readiness-safety';

@Injectable()
export class BackupReadinessService {
  constructor(private readonly config: AppConfigService) {}

  async getStatus(): Promise<BackupReadinessStatus> {
    const backupDir = resolve(this.config.productionReadinessBackupDir);
    const warnings: string[] = [];
    const blockers: string[] = [];
    const exists = await this.exists(backupDir);
    let writable = false;

    if (!exists) {
      warnings.push('BACKUP_DIR_DOES_NOT_EXIST');
      if (this.config.productionReadinessRequireBackupDir) {
        blockers.push('BACKUP_DIR_REQUIRED');
      }
    } else {
      writable = await this.isWritable(backupDir);
      if (!writable) {
        blockers.push('BACKUP_DIR_NOT_WRITABLE');
      }
    }

    const backups = exists ? await this.listBackups(backupDir) : [];
    const hasBackups = backups.length > 0;
    const latestBackupAt = hasBackups ? backups[0].mtime.toISOString() : null;
    const lastBackupAgeHours = hasBackups
      ? Math.round(((Date.now() - backups[0].mtime.getTime()) / 3_600_000) * 100) / 100
      : null;

    if (!hasBackups) {
      warnings.push('NO_LOCAL_BACKUP_FOUND');
    } else if (
      lastBackupAgeHours !== null &&
      lastBackupAgeHours > this.config.productionReadinessMaxBackupAgeHours
    ) {
      warnings.push('LOCAL_BACKUP_STALE');
    }

    return {
      backupDirConfigured: this.config.productionReadinessBackupDir.length > 0,
      backupDirExists: exists,
      backupDirWritable: writable,
      backupDir,
      lastBackupAt: latestBackupAt,
      lastBackupAgeHours,
      retentionDays: this.config.backupRetentionDays,
      commandExecutionAllowed: this.config.productionReadinessAllowBackupCommands,
      restoreCommandExecutionAllowed: this.config.productionReadinessAllowRestoreCommands,
      warnings,
      blockers,
    };
  }

  async getChecks(): Promise<ProductionReadinessCheck[]> {
    try {
      const status = await this.getStatus();
      return [
        this.check(
          'BACKUP_DIR_CONFIGURED',
          status.backupDirConfigured,
          'Diretório de backup configurado',
          'Diretório de backup avaliado sem senha de banco.',
          'Configure PRODUCTION_READINESS_BACKUP_DIR.',
          'ERROR',
          { configured: status.backupDirConfigured },
        ),
        this.check(
          'BACKUP_DIR_EXISTS',
          status.backupDirExists,
          'Diretório de backup existe',
          'Diretório local de backups verificado.',
          'Crie o diretório de backup local antes de homologação.',
          'WARNING',
          { backupDir: status.backupDir },
        ),
        this.check(
          'BACKUP_DIR_WRITABLE',
          status.backupDirWritable || !status.backupDirExists,
          'Diretório de backup gravável',
          'Permissão de escrita verificada com arquivo temporário seguro.',
          'Ajuste permissões do diretório de backup.',
          'ERROR',
          { writable: status.backupDirWritable },
        ),
        this.check(
          'BACKUP_RECENT_EXISTS',
          status.lastBackupAgeHours !== null &&
            status.lastBackupAgeHours <= this.config.productionReadinessMaxBackupAgeHours,
          'Backup recente existe',
          'Último backup local foi avaliado por prefixo e timestamp.',
          'Execute backup-postgres.ps1 antes de credenciais reais.',
          'WARNING',
          { lastBackupAt: status.lastBackupAt, lastBackupAgeHours: status.lastBackupAgeHours },
        ),
        this.check(
          'BACKUP_ENDPOINTS_READ_ONLY',
          !status.commandExecutionAllowed && !status.restoreCommandExecutionAllowed,
          'Endpoints de backup/restore read-only',
          'Comandos de backup/restore não são expostos por endpoint nesta etapa.',
          'Mantenha comandos por script manual com confirmação.',
          'INFO',
          {
            commandExecutionAllowed: status.commandExecutionAllowed,
            restoreCommandExecutionAllowed: status.restoreCommandExecutionAllowed,
          },
        ),
      ];
    } catch (error) {
      return [
        this.check(
          'BACKUP_STATUS_AVAILABLE',
          false,
          'Status de backup disponível',
          `Falha segura: ${safeErrorMessage(error)}`,
          'Verifique diretório de backup.',
          'ERROR',
        ),
      ];
    }
  }

  private async exists(path: string): Promise<boolean> {
    try {
      await access(path, constants.F_OK);
      return true;
    } catch {
      return false;
    }
  }

  private async isWritable(path: string): Promise<boolean> {
    const probe = resolve(path, `.readiness-${String(Date.now())}-${randomUUID()}.tmp`);
    try {
      await writeFile(probe, 'ok', { flag: 'wx' });
      await unlink(probe);
      return true;
    } catch {
      return false;
    }
  }

  private async listBackups(path: string): Promise<{ name: string; mtime: Date }[]> {
    try {
      await mkdir(path, { recursive: true });
      const entries = await readdir(path);
      const backups = await Promise.all(
        entries
          .filter((entry) => entry.startsWith(this.config.backupFilenamePrefix))
          .map(async (entry) => {
            const fileStat = await stat(resolve(path, entry));
            return { name: entry, mtime: fileStat.mtime };
          }),
      );
      return backups.sort((left, right) => right.mtime.getTime() - left.mtime.getTime());
    } catch {
      return [];
    }
  }

  private check(
    code: string,
    pass: boolean,
    title: string,
    message: string,
    nextRecommendedAction: string,
    severity: ProductionReadinessCheck['severity'],
    safeMetadata?: Record<string, unknown>,
  ): ProductionReadinessCheck {
    return {
      id: code.toLowerCase(),
      category: 'BACKUP',
      code,
      status: pass ? 'PASS' : severity === 'WARNING' ? 'WARNING' : 'FAIL',
      severity: pass ? 'INFO' : severity,
      title,
      message,
      nextRecommendedAction: pass ? 'Nenhuma ação necessária.' : nextRecommendedAction,
      safeMetadata,
      docsReference: 'docs/production-readiness.md#backup',
    };
  }
}
