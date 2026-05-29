const fs = require('node:fs');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..');
const openApiPath = path.join(repoRoot, 'docs', 'api', 'magazord-openapi.yaml');

const criticalEndpoints = [
  {
    id: 'STORE_LIST',
    method: 'get',
    openApiPath: '/v2/site/loja',
    providerPath: '/api/v2/site/loja',
    implementationFiles: ['src/domain/products/came-magazord-catalog-search.service.ts'],
  },
  {
    id: 'STORE_DEPOSIT_RELATION',
    method: 'get',
    openApiPath: '/v2/estoqueLocalizacao/lojaDeposito',
    providerPath: '/api/v2/estoqueLocalizacao/lojaDeposito',
    implementationFiles: ['src/domain/products/came-magazord-catalog-search.service.ts'],
  },
  {
    id: 'DERIVATION_LIST',
    method: 'get',
    openApiPath: '/v2/site/derivacao',
    providerPath: '/api/v2/site/derivacao',
    implementationFiles: ['src/domain/products/came-magazord-catalog-search.service.ts'],
  },
  {
    id: 'DERIVATION_ITEM_LIST',
    method: 'get',
    openApiPath: '/v2/site/derivacao/{id}/item',
    providerPath: '/api/v2/site/derivacao/{id}/item',
    implementationFiles: ['src/domain/products/came-magazord-catalog-search.service.ts'],
  },
  {
    id: 'PARENT_PRODUCT_READ',
    method: 'get',
    openApiPath: '/v2/site/produto/{codigoProduto}',
    providerPath: '/api/v2/site/produto/{codigoProduto}',
    implementationRefs: [
      {
        file: 'src/domain/products/came-magazord-catalog-search.service.ts',
        contains: '/api/v2/site/produto/{codigoProduto}',
      },
      {
        file: 'src/domain/products/came-catalog-prep.service.ts',
        contains: '/api/v2/site/produto/{codigoProduto}',
      },
      {
        file: 'src/integrations/magazord/products/magazord-products.client.ts',
        contains: '/api/v2/site/produto/${encodeURIComponent(parentProductCode)}',
      },
    ],
  },
  {
    id: 'PARENT_PRODUCT_CREATE',
    method: 'post',
    openApiPath: '/v2/site/produto',
    providerPath: '/api/v2/site/produto',
    implementationFiles: [
      'src/domain/products/came-magazord-catalog-search.service.ts',
      'src/domain/products/came-catalog-prep.service.ts',
      'src/integrations/magazord/products/magazord-products.client.ts',
    ],
    forbiddenProviderPaths: ['/api/produtos'],
  },
  {
    id: 'PRODUCT_DERIVATIVE_CREATE',
    method: 'post',
    openApiPath: '/v2/site/produto/{codigoProduto}/derivacao',
    providerPath: '/api/v2/site/produto/{codigoProduto}/derivacao',
    implementationRefs: [
      {
        file: 'src/domain/products/came-magazord-catalog-search.service.ts',
        contains: '/api/v2/site/produto/{codigoProduto}/derivacao',
      },
      {
        file: 'src/domain/products/came-catalog-prep.service.ts',
        contains: '/api/v2/site/produto/${codePlan.parentProductCodeCandidate}/derivacao',
      },
    ],
  },
  {
    id: 'PRODUCT_DERIVATIVE_READ_SPECIFIC',
    method: 'get',
    openApiPath: '/v2/site/produto/{codigoProduto}/derivacao/{codigoDerivacao}',
    providerPath: '/api/v2/site/produto/{codigoProduto}/derivacao/{codigoDerivacao}',
    implementationFiles: ['src/domain/products/came-magazord-catalog-search.service.ts'],
  },
  {
    id: 'STOCK_MOVEMENT',
    method: 'post',
    openApiPath: '/v1/estoque',
    providerPath: '/api/v1/estoque',
    implementationRefs: [
      {
        file: 'src/domain/products/came-catalog-prep.service.ts',
        contains: '/api/v1/estoque',
      },
      {
        file: 'src/integrations/magazord/products/magazord-product-stocks.client.ts',
        contains: '/api/v1/estoque',
      },
    ],
  },
  {
    id: 'STOCK_MOVEMENT_BATCH',
    method: 'post',
    openApiPath: '/v1/estoque/lote',
    providerPath: '/api/v1/estoque/lote',
  },
  {
    id: 'STOCK_LIST',
    method: 'get',
    openApiPath: '/v1/listEstoque',
    providerPath: '/api/v1/listEstoque',
    implementationRefs: [
      {
        file: 'src/domain/products/came-catalog-prep.service.ts',
        contains: '/api/v1/listEstoque',
      },
      {
        file: 'src/integrations/magazord/products/magazord-product-stocks.client.ts',
        contains: '/api/v1/listEstoque',
      },
    ],
  },
  {
    id: 'STOCK_MOVEMENT_LIST',
    method: 'get',
    openApiPath: '/v1/listMovimentacaoEstoque',
    providerPath: '/api/v1/listMovimentacaoEstoque',
    implementationRefs: [
      {
        file: 'src/domain/products/came-catalog-prep.service.ts',
        contains: '/api/v1/listMovimentacaoEstoque',
      },
      {
        file: 'src/integrations/magazord/products/magazord-product-stocks.client.ts',
        contains: '/api/v1/listMovimentacaoEstoque',
      },
    ],
  },
  {
    id: 'PRICE_LIST',
    method: 'get',
    openApiPath: '/v1/listPreco',
    providerPath: '/api/v1/listPreco',
    implementationRefs: [
      {
        file: 'src/domain/products/came-catalog-prep.service.ts',
        contains: '/api/v1/listPreco',
      },
      {
        file: 'src/integrations/magazord/products/magazord-product-prices.client.ts',
        contains: '/api/v1/listPreco',
      },
    ],
  },
  {
    id: 'PRICE_UPDATE',
    method: 'post',
    openApiPath: '/v1/preco',
    providerPath: '/api/v1/preco',
    implementationRefs: [
      {
        file: 'src/domain/products/came-catalog-prep.service.ts',
        contains: '/api/v1/preco',
      },
    ],
  },
  {
    id: 'PRICE_TABLE_LIST',
    method: 'get',
    openApiPath: '/v2/site/tabelaPreco',
    providerPath: '/api/v2/site/tabelaPreco',
    implementationRefs: [
      {
        file: 'src/domain/products/came-catalog-prep.service.ts',
        contains: '/api/v2/site/tabelaPreco',
      },
      {
        file: 'src/integrations/magazord/products/magazord-product-prices.client.ts',
        contains: '/api/v2/site/tabelaPreco',
      },
    ],
  },
  {
    id: 'PRICE_TABLE_ITEM_LIST',
    method: 'get',
    openApiPath: '/v2/site/tabelaPrecoItem',
    providerPath: '/api/v2/site/tabelaPrecoItem',
    implementationRefs: [
      {
        file: 'src/domain/products/came-catalog-prep.service.ts',
        contains: '/api/v2/site/tabelaPrecoItem',
      },
      {
        file: 'src/integrations/magazord/products/magazord-product-prices.client.ts',
        contains: '/api/v2/site/tabelaPrecoItem',
      },
    ],
  },
  {
    id: 'IMAGE_MEDIA_LIST',
    method: 'get',
    openApiPath: '/v2/site/midia',
    providerPath: '/api/v2/site/midia',
    implementationRefs: [
      {
        file: 'src/domain/products/came-catalog-prep.service.ts',
        contains: '/api/v2/site/midia',
      },
    ],
  },
  {
    id: 'IMAGE_MEDIA_UPLOAD',
    method: 'post',
    openApiPath: '/v2/site/midia/upload',
    providerPath: '/api/v2/site/midia/upload',
    implementationRefs: [
      {
        file: 'src/domain/products/came-catalog-prep.service.ts',
        contains: '/api/v2/site/midia/upload',
      },
    ],
  },
  {
    id: 'IMAGE_DERIVATIVE_MEDIA_LIST',
    method: 'get',
    openApiPath: '/v2/site/produto/{codigoProduto}/derivacao/{codigo}/midia',
    providerPath: '/api/v2/site/produto/{codigoProduto}/derivacao/{codigo}/midia',
    implementationRefs: [
      {
        file: 'src/domain/products/came-catalog-prep.service.ts',
        contains: '/api/v2/site/produto/{codigoProduto}/derivacao/{codigo}/midia',
      },
    ],
  },
  {
    id: 'IMAGE_DERIVATIVE_MEDIA_RELATE',
    method: 'post',
    openApiPath: '/v2/site/produto/{codigoProduto}/derivacao/{codigo}/midia',
    providerPath: '/api/v2/site/produto/{codigoProduto}/derivacao/{codigo}/midia',
    implementationRefs: [
      {
        file: 'src/domain/products/came-catalog-prep.service.ts',
        contains: '/api/v2/site/produto/{codigoProduto}/derivacao/{codigo}/midia',
      },
    ],
  },
  {
    id: 'IMAGE_PARENT_MEDIA_LIST',
    method: 'get',
    openApiPath: '/v2/site/produto/{codigoProduto}/midias',
    providerPath: '/api/v2/site/produto/{codigoProduto}/midias',
    implementationRefs: [
      {
        file: 'src/domain/products/came-catalog-prep.service.ts',
        contains: '/api/v2/site/produto/{codigoProduto}/midias',
      },
    ],
  },
];

const httpMethods = new Set(['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace']);

function fail(message) {
  return { ok: false, message };
}

function pass(message) {
  return { ok: true, message };
}

function parseOpenApiPaths(yaml) {
  const paths = new Map();
  const lines = yaml.split(/\r?\n/);
  let inPaths = false;
  let currentPath = null;

  for (const line of lines) {
    if (/^paths:\s*$/.test(line)) {
      inPaths = true;
      continue;
    }
    if (!inPaths) continue;

    const topLevel = /^([A-Za-z0-9_-]+):\s*$/.exec(line);
    if (topLevel && !line.startsWith(' ')) break;

    const pathMatch = /^  (\/[^:]+):\s*$/.exec(line);
    if (pathMatch) {
      currentPath = pathMatch[1];
      paths.set(currentPath, new Set());
      continue;
    }

    const methodMatch = /^    ([a-z]+):\s*$/.exec(line);
    if (currentPath && methodMatch && httpMethods.has(methodMatch[1])) {
      paths.get(currentPath).add(methodMatch[1]);
    }
  }

  return paths;
}

function readUtf8(relativePath) {
  return fs.readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

function checkEndpoint(endpoint, paths) {
  const checks = [];
  const methods = paths.get(endpoint.openApiPath);

  if (!methods) {
    checks.push(fail(`${endpoint.id}: OpenAPI path not found: ${endpoint.openApiPath}`));
  } else if (!methods.has(endpoint.method)) {
    checks.push(
      fail(
        `${endpoint.id}: OpenAPI method ${endpoint.method.toUpperCase()} not found for ${endpoint.openApiPath}`,
      ),
    );
  } else {
    checks.push(
      pass(`${endpoint.id}: OpenAPI has ${endpoint.method.toUpperCase()} ${endpoint.openApiPath}`),
    );
  }

  const implementationRefs =
    endpoint.implementationRefs ??
    (endpoint.implementationFiles ?? []).map((file) => ({
      file,
      contains: endpoint.providerPath,
    }));

  for (const ref of implementationRefs) {
    const content = readUtf8(ref.file);
    if (!content.includes(ref.contains)) {
      checks.push(
        fail(
          `${endpoint.id}: ${ref.file} does not reference expected contract string ${ref.contains}`,
        ),
      );
    } else {
      checks.push(pass(`${endpoint.id}: ${ref.file} references ${ref.contains}`));
    }

    for (const forbidden of endpoint.forbiddenProviderPaths ?? []) {
      if (content.includes(forbidden)) {
        checks.push(
          fail(`${endpoint.id}: ${ref.file} still references forbidden path ${forbidden}`),
        );
      }
    }
  }

  return checks;
}

function main() {
  if (!fs.existsSync(openApiPath)) {
    console.error(`OpenAPI file not found: ${openApiPath}`);
    process.exit(1);
  }

  const yaml = fs.readFileSync(openApiPath, 'utf8');
  const paths = parseOpenApiPaths(yaml);
  const checks = criticalEndpoints.flatMap((endpoint) => checkEndpoint(endpoint, paths));
  const failures = checks.filter((check) => !check.ok);

  for (const check of checks) {
    console.log(`${check.ok ? 'OK' : 'FAIL'} ${check.message}`);
  }

  console.log(
    `\nMagazord OpenAPI contract checker: ${checks.length - failures.length}/${checks.length} checks passed.`,
  );

  if (failures.length > 0) {
    process.exit(1);
  }
}

main();
