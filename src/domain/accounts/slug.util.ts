import { ValidationDomainError } from '../../common/errors/domain-errors';

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function generateSlug(value: string): string {
  const slug = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  assertValidSlug(slug);
  return slug;
}

export function assertValidSlug(slug: string): void {
  if (!SLUG_REGEX.test(slug)) {
    throw new ValidationDomainError('Invalid integration account slug', {
      slugRule: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
    });
  }
}
