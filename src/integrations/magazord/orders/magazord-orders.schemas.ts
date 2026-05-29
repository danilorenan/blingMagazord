import { z } from 'zod';

export const MagazordCustomerRawSchema = z
  .object({
    nome: z.unknown().optional(),
    razaoSocial: z.unknown().optional(),
    documento: z.unknown().optional(),
    cpf: z.unknown().optional(),
    cnpj: z.unknown().optional(),
    email: z.unknown().optional(),
    telefone: z.unknown().optional(),
    celular: z.unknown().optional(),
    pessoaNome: z.unknown().optional(),
    pessoaCpfCnpj: z.unknown().optional(),
    pessoaEmail: z.unknown().optional(),
  })
  .loose();

export const MagazordAddressRawSchema = z
  .object({
    nome: z.unknown().optional(),
    destinatario: z.unknown().optional(),
    endereco: z.unknown().optional(),
    logradouro: z.unknown().optional(),
    numero: z.unknown().optional(),
    numeroEndereco: z.unknown().optional(),
    complemento: z.unknown().optional(),
    bairro: z.unknown().optional(),
    cidade: z.unknown().optional(),
    municipio: z.unknown().optional(),
    uf: z.unknown().optional(),
    estado: z.unknown().optional(),
    cep: z.unknown().optional(),
    pais: z.unknown().optional(),
    cidadeNome: z.unknown().optional(),
    estadoSigla: z.unknown().optional(),
  })
  .loose();

export const MagazordOrderItemRawSchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    codigo: z.unknown().optional(),
    codigoPai: z.unknown().optional(),
    sku: z.unknown().optional(),
    produtoCodigo: z.unknown().optional(),
    produtoDerivacaoCodigo: z.unknown().optional(),
    produtoId: z.unknown().optional(),
    produtoDerivacaoId: z.unknown().optional(),
    produtoNome: z.unknown().optional(),
    produtoTitulo: z.unknown().optional(),
    produtoDerivacaoNome: z.unknown().optional(),
    referencia: z.unknown().optional(),
    nome: z.unknown().optional(),
    descricao: z.unknown().optional(),
    quantidade: z.unknown().optional(),
    valorUnitario: z.unknown().optional(),
    valorItem: z.unknown().optional(),
    preco: z.unknown().optional(),
    valorTotal: z.unknown().optional(),
    desconto: z.unknown().optional(),
    pedidoInfo: z
      .object({
        source: z
          .object({
            codigo: z.unknown().optional(),
          })
          .loose()
          .optional(),
      })
      .loose()
      .optional(),
  })
  .loose();

export const MagazordOrderTrackingRawSchema = z
  .object({
    pedidoItem: z.array(MagazordOrderItemRawSchema).optional(),
  })
  .loose();

export const MagazordOrderRawSchema = z
  .object({
    id: z.union([z.string(), z.number()]).optional(),
    codigo: z.unknown().optional(),
    numero: z.unknown().optional(),
    numeroPedido: z.unknown().optional(),
    status: z.unknown().optional(),
    situacao: z.unknown().optional(),
    data: z.unknown().optional(),
    dataCriacao: z.unknown().optional(),
    dataAtualizacao: z.unknown().optional(),
    cliente: MagazordCustomerRawSchema.optional(),
    comprador: MagazordCustomerRawSchema.optional(),
    pessoaNome: z.unknown().optional(),
    pessoaCpfCnpj: z.unknown().optional(),
    pessoaEmail: z.unknown().optional(),
    pessoaTelefone: z.unknown().optional(),
    pessoaCelular: z.unknown().optional(),
    endereco: MagazordAddressRawSchema.optional(),
    enderecoEntrega: MagazordAddressRawSchema.optional(),
    enderecoCobranca: MagazordAddressRawSchema.optional(),
    nomeDestinatario: z.unknown().optional(),
    logradouro: z.unknown().optional(),
    numeroEndereco: z.unknown().optional(),
    complemento: z.unknown().optional(),
    bairro: z.unknown().optional(),
    cidadeNome: z.unknown().optional(),
    cidade: z.unknown().optional(),
    municipio: z.unknown().optional(),
    estadoSigla: z.unknown().optional(),
    uf: z.unknown().optional(),
    estado: z.unknown().optional(),
    cep: z.unknown().optional(),
    paisNome: z.unknown().optional(),
    itens: z.array(MagazordOrderItemRawSchema).optional(),
    produtos: z.array(MagazordOrderItemRawSchema).optional(),
    items: z.array(MagazordOrderItemRawSchema).optional(),
    arrayPedidoRastreio: z.array(MagazordOrderTrackingRawSchema).optional(),
    pagamentos: z.array(z.record(z.string(), z.unknown())).optional(),
    pagamento: z.record(z.string(), z.unknown()).optional(),
    frete: z.record(z.string(), z.unknown()).optional(),
    envio: z.record(z.string(), z.unknown()).optional(),
    transportadora: z.record(z.string(), z.unknown()).optional(),
    total: z.unknown().optional(),
    valorTotal: z.unknown().optional(),
    valorTotalFinal: z.unknown().optional(),
    valorProdutos: z.unknown().optional(),
    valorProduto: z.unknown().optional(),
    desconto: z.unknown().optional(),
    valorDesconto: z.unknown().optional(),
    valorFrete: z.unknown().optional(),
    formaPagamentoNome: z.unknown().optional(),
    formaPagamentoId: z.unknown().optional(),
    condicaoPagamentoNome: z.unknown().optional(),
    condicaoPagamentoParcelas: z.unknown().optional(),
    pedidoPagamentoPix: z.record(z.string(), z.unknown()).optional(),
    observacoes: z.unknown().optional(),
  })
  .loose();

export const MagazordOrdersListResponseSchema = z.union([
  z.array(MagazordOrderRawSchema),
  z.object({ data: z.array(MagazordOrderRawSchema) }).loose(),
  z.object({ pedidos: z.array(MagazordOrderRawSchema) }).loose(),
  z.object({ items: z.array(MagazordOrderRawSchema) }).loose(),
]);

export const MagazordOrderDetailResponseSchema = z.union([
  MagazordOrderRawSchema,
  z.object({ data: MagazordOrderRawSchema }).loose(),
  z.object({ pedido: MagazordOrderRawSchema }).loose(),
]);
