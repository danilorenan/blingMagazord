# ADR 0002: Stack Tecnica

## Decisao

Usar Node.js, TypeScript, NestJS, Prisma, PostgreSQL, Redis, BullMQ, Pino e Jest.

## Justificativa

TypeScript strict reduz risco em contratos de integracao. NestJS fornece modularidade e injecao de dependencia. Prisma entrega migrations e client tipado. PostgreSQL e adequado para estado transacional e auditoria. Redis e BullMQ sustentam filas. Pino fornece logging estruturado. Jest e Supertest cobrem testes unitarios e HTTP.
