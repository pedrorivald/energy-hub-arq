# EnergyHub — Gerenciamento de Energia / Smart Grid

Trabalho final de **Arquitetura de Software (2026.2) — Tema 14**. O EnergyHub coleta leituras de medidores inteligentes (simulados), detecta consumo anormal, notifica o usuário e (extra) otimiza o consumo no horário de ponta.

Estilo principal **Event-Driven** (RabbitMQ, coreografia, uma fila por consumidor) com **Clean Architecture** dentro dos serviços. Stack: Node.js + TypeScript `strict`, RabbitMQ, PostgreSQL, Docker Compose.

## Documentação

### Modelo C4

O documento principal é o [**Modelo C4**](docs/04-modelo-c4.md). Cada nível é um zoom do anterior: o sistema (C1), as partes que rodam (C2), o interior de cada parte (C3) e as classes de um caso de uso (C4). Para cada diagrama há a imagem, uma explicação curta com legenda e a seção completa do documento.

| Nível | Diagrama | Explicação | No Modelo C4 |
|---|---|---|---|
| C1 Contexto | [imagem](docs/arquitetura/img/c1-contexto.png) | [c1-contexto.md](docs/apresentacao/c1-contexto.md) | [4.2](docs/04-modelo-c4.md#42-c1-contexto) |
| C2 Containers | [imagem](docs/arquitetura/img/c2-containers.png) | [c2-containers.md](docs/apresentacao/c2-containers.md) | [4.3](docs/04-modelo-c4.md#43-c2-containers) |
| C3 Aplicação Web | [imagem](docs/arquitetura/img/c3-componentes-web.png) | [c3-componentes-web.md](docs/apresentacao/c3-componentes-web.md) | [4.4.1](docs/04-modelo-c4.md#441-aplicação-web) |
| C3 API de Gestão e Consulta | [imagem](docs/arquitetura/img/c3-componentes-api.png) | [c3-componentes-api.md](docs/apresentacao/c3-componentes-api.md) | [4.4.2](docs/04-modelo-c4.md#442-api-de-gestão-e-consulta) |
| C3 Gateway de Medidores | [imagem](docs/arquitetura/img/c3-componentes-gateway.png) | [c3-componentes-gateway.md](docs/apresentacao/c3-componentes-gateway.md) | [4.4.3](docs/04-modelo-c4.md#443-gateway-de-medidores) |
| C3 Ingestão | [imagem](docs/arquitetura/img/c3-componentes-ingestao.png) | [c3-componentes-ingestao.md](docs/apresentacao/c3-componentes-ingestao.md) | [4.4.4](docs/04-modelo-c4.md#444-ingestão) |
| C3 Alertas | [imagem](docs/arquitetura/img/c3-componentes-alertas.png) | [c3-componentes-alertas.md](docs/apresentacao/c3-componentes-alertas.md) | [4.4.5](docs/04-modelo-c4.md#445-alertas) |
| C3 Notificação | [imagem](docs/arquitetura/img/c3-componentes-notificacao.png) | [c3-componentes-notificacao.md](docs/apresentacao/c3-componentes-notificacao.md) | [4.4.6](docs/04-modelo-c4.md#446-notificação) |
| C3 Otimização | [imagem](docs/arquitetura/img/c3-componentes-otimizacao.png) | [c3-componentes-otimizacao.md](docs/apresentacao/c3-componentes-otimizacao.md) | [4.4.7](docs/04-modelo-c4.md#447-otimização) |
| **C4 Código** (caso de uso `AvaliarLeitura`) | [imagem](docs/arquitetura/img/codigo-alertas.png) | [c4-codigo.md](docs/apresentacao/c4-codigo.md) | [4.5](docs/04-modelo-c4.md#45-c4-código-do-caso-de-uso-avaliarleitura) |
| Dinâmico: fluxo principal FP-01 | [imagem](docs/arquitetura/img/fp01-dinamico.png) | [fp01-dinamico.md](docs/apresentacao/fp01-dinamico.md) | [Tabela de níveis](docs/04-modelo-c4.md#4-modelo-c4) |

![C2 Containers do EnergyHub](docs/arquitetura/img/c2-containers.png)

Também no Modelo C4:
- [4.6 Diagrama × implementação parcial](docs/04-modelo-c4.md#46-diagrama--implementação-parcial): o que é simulado no `docker compose` (medidores, e-mail) e o que não muda.
- [4.7 Decisões de arquitetura](docs/04-modelo-c4.md#47-decisões-de-arquitetura).
- [4.8 Como ver e editar os diagramas](docs/04-modelo-c4.md#48-como-ver-e-editar-os-diagramas): fontes em [`docs/arquitetura/`](docs/arquitetura/README.md) (Structurizr DSL e PlantUML).

**Diagrama × código.** Os nomes dos diagramas são os do código. O C4 Código corresponde a [`services/alertas/src`](services/alertas/src) ([`dominio`](services/alertas/src/dominio), [`aplicacao`](services/alertas/src/aplicacao), [`aplicacao/portas`](services/alertas/src/aplicacao/portas), [`adaptadores`](services/alertas/src/adaptadores)), e cada C3 corresponde à pasta do serviço em [`services/`](services/README.md). As regras de camadas são verificadas automaticamente por `npm run arquitetura` (dependency-cruiser) no CI.

### Demais documentos

| Documento | Conteúdo |
|---|---|
| [1. Definição do aplicativo](docs/01-definicao-do-aplicativo.md) | Problema, objetivos, atores, escopo, premissas e termos de energia (W, kWh, horário de ponta) |
| [2. Funcionalidades](docs/02-funcionalidades.md) | Requisitos funcionais, regras de negócio, requisitos não funcionais e escopo da implementação parcial |
| [3. Estilos arquiteturais](docs/03-estilos-arquiteturais.md) | Event-Driven e Clean Architecture: por que e como |
| [COMO-TESTAR.md](COMO-TESTAR.md) | Roteiro para rodar e testar cada parte da implementação parcial |

## Estrutura do repositório

```
packages/
  contratos/        Contratos de eventos: envelope, payloads versionados (zod), catálogo e routing keys
  mensageria/       Adaptador RabbitMQ: publicação confirmada, consumo com ack, idempotência, DLQ, topologia
  observabilidade/  Logger JSON (pino) com eventId/correlationId
services/
  simulador/        Simulador de Medidores — publica LeituraColetada            (Pedro)
  api/              API de Gestão e Consulta — REST                               (Pedro)
  ingestao/         Ingestão — persiste leituras e alertas no histórico           (Larissa)
  alertas/          Alertas — avalia regras e publica AlertaGerado                (Douglas)
  notificacao/      Notificação — envia e-mail de alerta                          (Luiz)
  otimizacao/       Otimização (só esqueleto, fora da implementação parcial)      (Douglas)
infra/postgres/     Script de criação dos schemas (um por serviço)
docker/             Dockerfile único dos serviços
```

Camadas e regras de dependência dos serviços: [`services/README.md`](services/README.md). Como usar e evoluir os eventos: [`packages/contratos/README.md`](packages/contratos/README.md).

## Pré-requisitos

- **Node.js 24 LTS** (`.nvmrc`; também funciona com 22.12+ ou 26+) e npm
- **Docker** com Docker Compose v2

## Como executar (ambiente completo)

```bash
docker compose up --build
```

Sobe RabbitMQ, PostgreSQL, Mailpit (SMTP de teste), declara a topologia do broker e inicia os serviços. A Otimização (RF11 a RF13) aparece nos diagramas C4, mas fica fora da implementação parcial; o esqueleto dela só sobe com `docker compose --profile extras up --build`.

Na demonstração, os medidores do simulador precisam estar cadastrados na API com os mesmos IDs. Sem isso, a Ingestão descarta as leituras (RN05). Os comandos estão em [`services/api/README.md`](services/api/README.md).

O simulador publica leituras de `medidor-demo-1` (perfil `normal`, em torno de 800 W) e `medidor-demo-2` (perfil `picos`, com picos de cerca de 3.000 W). Medidores e perfis são configurados em `SIMULADOR_MEDIDORES` e `SIMULADOR_PERFIS` (`.env.example`).

| O quê | Onde |
|---|---|
| Painel do RabbitMQ (filas, mensagens, DLQs) | <http://localhost:15672> — `energyhub` / `energyhub` |
| Caixa de entrada de teste (Mailpit) | <http://localhost:8025> |
| API REST: Swagger UI com todos os endpoints | <http://localhost:3000/docs> |
| PostgreSQL | `localhost:5432`, banco/usuário/senha `energyhub` |

Porta ocupada na sua máquina? Mude a porta publicada por variável, ex.: `POSTGRES_PORTA=55432 docker compose up` (lista em `.env.example`).

## Desenvolvimento local

```bash
npm install                 # instala dependências e os hooks de git (husky)
cp .env.example .env        # configuração para rodar serviços fora do Docker
npm run infra:up            # sobe só RabbitMQ, PostgreSQL e Mailpit
npm run topologia           # declara exchanges, filas e DLQs
npm run dev:alertas         # roda um serviço com recarga automática (tsx watch)
```

Em `dev`, os pacotes compartilhados são lidos direto do código-fonte (condição `development`), sem precisar de build.

### Scripts

| Script | O que faz |
|---|---|
| `npm run build` | Compila todos os pacotes e serviços (`tsc -b`, project references) |
| `npm run typecheck` | Build + checagem de tipos dos testes |
| `npm run check` | Biome: lint + formatação + organização de imports (com correção) |
| `npm run arquitetura` | **Conformidade arquitetural** (dependency-cruiser): domínio puro, camadas, serviços isolados |
| `npm test` | Testes de unidade (Vitest) |
| `npm run test:integracao` | Testes contra RabbitMQ e PostgreSQL reais (rode `npm run infra:up` antes) |
| `npm run ci` | Tudo o que o CI roda, em sequência |
| `npm run dev:<servico>` | Roda um serviço em modo desenvolvimento |

## Convenções

- Código de domínio, nomes e mensagens em **pt-BR**; eventos são **fatos no passado** (`LeituraColetada`).
- Formatação e lint pelo **Biome** (tabs, aspas duplas); o *pre-commit* roda `biome check` nos arquivos alterados.
- Commits no padrão *Conventional Commits* (`feat(alertas): avalia limite de potência`); fluxo de branches e PRs na documentação da equipe.
- O CI (`.github/workflows/ci.yml`) roda lint, tipos, conformidade arquitetural, testes de unidade, testes de integração com RabbitMQ e o build da imagem.
