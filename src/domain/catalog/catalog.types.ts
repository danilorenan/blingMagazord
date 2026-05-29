import { AttributeMapping, BrandMapping, CategoryMapping } from '@prisma/client';

export interface CatalogListFilters {
  status?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface CatalogResolveResult<T> {
  resolved: boolean;
  mapping?: T;
  missingReason?: string;
  warnings: string[];
}

export interface CatalogReadiness {
  accountId: string;
  categoryMappings: number;
  brandMappings: number;
  attributeMappings: number;
  readyForProductSync: boolean;
  warnings: string[];
}

export type CategoryMappingResult = CategoryMapping;
export type BrandMappingResult = BrandMapping;
export type AttributeMappingResult = AttributeMapping;
