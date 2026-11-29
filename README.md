# EnergyHub — Gerenciamento de Energia / Smart Grid

Trabalho final de **Arquitetura de Software (2026.2) — Tema 14**. O EnergyHub coleta leituras de medidores inteligentes (simulados), detecta consumo anormal, notifica o usuário e (extra) otimiza o consumo no horário de ponta.

Estilo principal **Event-Driven** (RabbitMQ, coreografia, uma fila por consumidor) com **Clean Architecture** dentro dos serviços. Stack: Node.js + TypeScript `strict`, RabbitMQ, PostgreSQL, Docker Compose.

## Estrutura do repositório

```
packages/
  contratos/        Contratos de eventos: envelope, payloads versionados (zod), catálogo e routing keys
  mensageria/       Adaptador RabbitMQ: publicação confirmada, consumo com ack, idempotência, DLQ, topologia
  observabilidade/  Logger JSON (pino) com eventId/correlationId
services/
  simulador/        Simulador de Medidores — publica LeituraColetada            (Luiz)
  api/              API de Gestão e Consulta — REST                               (Larissa)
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
| API REST (endpoints em [`services/api/README.md`](services/api/README.md)) | <http://localhost:3000/health> |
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
