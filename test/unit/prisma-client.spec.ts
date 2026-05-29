import { PrismaClient } from '@prisma/client';

describe('Prisma generated client', () => {
  it('imports PrismaClient without error', () => {
    expect(PrismaClient).toBeDefined();
  });
});
