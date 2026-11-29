# Serviços

Cada serviço é um pacote independente que **só conversa com os outros por eventos** (`@energyhub/contratos` + broker). Importar código de outro serviço é proibido e quebra o CI.

## Camadas (Clean Architecture — ADR 0002)

```
src/
  dominio/            Regras de negócio puras (só em alertas e otimizacao — Clean Architecture completa)
  aplicacao/          Casos de uso + portas (interfaces) em aplicacao/portas/
  adaptadores/
    entrada/          O que chama os casos de uso: consumidores de fila, rotas HTTP
    saida/            Implementações das portas: repositórios PostgreSQL, publicador de eventos, SMTP
  config.ts           Leitura de variáveis de ambiente
  main.ts             Raiz de composição: instancia adaptadores e liga às portas
```

As dependências apontam **para dentro**: `adaptadores → aplicacao → dominio`. Serviços com pouca regra (ingestao, notificacao, api, simulador) usam a versão simplificada, sem `dominio/`: *handler → caso de uso → porta/adaptador*.

## Regras verificadas automaticamente (`npm run arquitetura`)

| Regra | Significado |
|---|---|
| `dominio-puro` | `dominio/` só importa o próprio `dominio/` (nada de aplicação, adaptadores, config, pacotes `@energyhub`) |
| `dominio-sem-infraestrutura` | `dominio/` não importa broker, banco, HTTP ou e-mail (amqplib, pg, express, nodemailer...) |
| `dominio-sem-io` | `dominio/` não usa `node:fs`, `node:http`, `node:net`... |
| `aplicacao-nao-conhece-adaptadores` | casos de uso dependem de portas, não de `adaptadores/` nem de `main.ts` |
| `aplicacao-sem-infraestrutura` / `aplicacao-sem-io` | casos de uso não importam bibliotecas de infraestrutura nem fazem I/O direto |
| `servicos-isolados` | um serviço não importa código de outro |
| `contratos-puros` | `@energyhub/contratos` depende só de `zod` |
| `sem-ciclos`, `sem-dependencia-nao-resolvida`, `sem-devdependency-em-producao` | higiene geral |

## Esqueleto de um consumidor

```ts
// adaptadores/entrada/consumidor-de-leituras.ts
export const tratarLeituraColetada: TratadorDeEvento<"LeituraColetada"> = async (evento, { logger }) => {
	await avaliarLeitura.executar(evento.payload); // caso de uso
};

// main.ts
const broker = await Broker.conectar({ url: config.rabbitmqUrl, logger });
aoEncerrar(logger, [() => broker.fechar()]);
await broker.consumir(filas.alertasLeituras, tratarLeituraColetada, { registro });
```

O pacote de mensageria já entrega ao tratador apenas eventos **válidos pelo contrato**, **não duplicados** (se houver `registro`) e com um `logger` carimbado com `eventId`/`correlationId`. Se o tratador lançar erro, a mensagem é tentada de novo (até 5 vezes, com espera crescente) e depois vai para a DLQ `<fila>.dlq`; lance `ErroNaoRecuperavel` para mandá-la direto à DLQ.

Para publicar um evento causado por outro, propague o fluxo:

```ts
const alerta = criarEvento("AlertaGerado", payload, { causadoPor: evento });
await broker.publicar(alerta);
```
