# API de Gestão e Consulta

API REST (Fastify, JSON) dos cadastros e das consultas: imóveis (RF01), medidores (RF02), regras de alerta (RF06, RF10), consumo por período (RF05) e histórico de alertas (RF09). Componentes: C3 da API em [`docs/04-modelo-c4.md`](../../docs/04-modelo-c4.md), seção 4.4.2.

Na implementação parcial não há autenticação (seção 4.6). Os cadastros ficam no schema `api` do PostgreSQL; as tabelas são criadas na subida do serviço (`src/adaptadores/saida/migracao.ts`).

## Swagger

Com a API no ar, a documentação interativa (Swagger UI) fica em <http://localhost:3000/docs>: dá para ver cada endpoint, os campos, os exemplos e chamar a API pelo botão **Try it out**. O documento OpenAPI 3.1 está em <http://localhost:3000/docs/json>.

O documento é montado em `src/adaptadores/entrada/http/openapi.ts` a partir dos mesmos esquemas zod que validam as requisições e dos contratos dos eventos. Ao criar ou mudar uma rota, atualize esse arquivo no mesmo PR; o teste `servidor.test.ts` confere a lista de rotas documentadas.

## Endpoints

| Método e rota | Requisito | Corpo ou parâmetros | Resposta |
|---|---|---|---|
| `GET /health` | | | `{ "status": "ok" }` |
| `POST /imoveis` | RF01 | `{ "nome", "endereco" }` | 201, imóvel com `imovelId` |
| `GET /imoveis` | | | Lista de imóveis |
| `GET /imoveis/:imovelId` | | | Imóvel |
| `POST /imoveis/:imovelId/medidores` | RF02, RN02 | `{ "medidorId", "nome", "essencial" }` | 201 (novo) ou 200 (atualizado); publica `MedidorCadastrado` |
| `GET /imoveis/:imovelId/medidores` | | | Lista de medidores |
| `POST /medidores/:medidorId/regras` | RF06, RF10 | `{ "tipo": "POTENCIA", "limiteW" }` ou `{ "tipo": "CONSUMO_DIARIO", "limiteKwh" }` | 201, regra com `regraId`; publica `RegraAlertaDefinida` |
| `GET /medidores/:medidorId/regras` | | | Lista de regras |
| `PUT /regras/:regraId` | RF06, RF10 | Mesmo corpo do `POST` | Regra alterada (e reativada); publica `RegraAlertaDefinida` |
| `DELETE /regras/:regraId` | | | Regra com `ativa: false`; publica `RegraAlertaDefinida` |
| `GET /medidores/:medidorId/consumo` | RF05 | `?de=&ate=&limite=` (padrão: últimas 24 h, 500 leituras) | `consumoKwh`, `potenciaMaximaW`, `quantidadeDeLeituras`, `leituras` |
| `GET /alertas` | RF09 | `?imovelId=` ou `?medidorId=`, e opcionalmente `de`, `ate`, `limite` (padrão 100) | Alertas, mais recentes primeiro |

- O `medidorId` é o identificador do próprio dispositivo, o mesmo que vem nas leituras. Por isso é informado no cadastro.
- Datas em ISO-8601 com fuso, por exemplo `2026-11-17T00:00:00-03:00`.
- O consumo do período é a **diferença da energia acumulada** entre a última e a primeira leitura, e não a soma das potências (seção 1.1).
- Erros: `{ "erro", "detalhes"? }`, com 400 (dados inválidos), 404 (não encontrado), 409 (medidor já cadastrado em outro imóvel) ou 503.
- 503 em um cadastro significa que ele foi gravado, mas o evento não chegou ao broker. Repetir a mesma requisição grava de novo, sem duplicar, e publica o evento.

## Exemplo: preparar a demonstração

Os medidores do simulador (`SIMULADOR_MEDIDORES`) precisam ser cadastrados com os mesmos IDs; sem isso, a Ingestão descarta as leituras (RN05).

```bash
IMOVEL=$(curl -s localhost:3000/imoveis -H 'content-type: application/json' \
  -d '{"nome": "Casa", "endereco": "Rua A, 1"}' | jq -r .imovelId)

curl -s localhost:3000/imoveis/$IMOVEL/medidores -H 'content-type: application/json' \
  -d '{"medidorId": "medidor-demo-1", "nome": "Geladeira", "essencial": true}'
curl -s localhost:3000/imoveis/$IMOVEL/medidores -H 'content-type: application/json' \
  -d '{"medidorId": "medidor-demo-2", "nome": "Ar-condicionado", "essencial": false}'

# Alerta quando o ar-condicionado passar de 2.000 W (o perfil "picos" chega a ~3.000 W)
curl -s localhost:3000/medidores/medidor-demo-2/regras -H 'content-type: application/json' \
  -d '{"tipo": "POTENCIA", "limiteW": 2000}'

curl -s "localhost:3000/medidores/medidor-demo-2/consumo"
curl -s "localhost:3000/alertas?imovelId=$IMOVEL"
```

## Histórico lido da Ingestão

A API lê, **somente leitura**, as tabelas que a Ingestão grava no schema dela (`HISTORICO_SCHEMA`, padrão `ingestao`). Enquanto elas não existirem, as consultas de consumo e alertas respondem 503.

```sql
CREATE TABLE ingestao.leituras (
  event_id               uuid PRIMARY KEY,           -- eventId da LeituraColetada (RN04)
  medidor_id             text NOT NULL,
  potencia_w             double precision NOT NULL,
  energia_kwh_acumulada  double precision NOT NULL,
  medido_em              timestamptz NOT NULL
);
CREATE INDEX ON ingestao.leituras (medidor_id, medido_em);

CREATE TABLE ingestao.alertas (
  alerta_id   text PRIMARY KEY,                      -- alertaId do AlertaGerado (RN04)
  imovel_id   text NOT NULL,
  medidor_id  text NOT NULL,
  gerado_em   timestamptz NOT NULL,
  payload     jsonb NOT NULL                         -- payload completo do AlertaGerado
);
CREATE INDEX ON ingestao.alertas (imovel_id, gerado_em);
CREATE INDEX ON ingestao.alertas (medidor_id, gerado_em);
```

Mudar essas colunas exige ajustar `src/adaptadores/saida/leitor-do-historico-postgres.ts` no mesmo PR.

## Testes

```bash
npm test                                   # casos de uso e rotas, com portas em memória
npm run infra:up && npm run test:integracao  # adaptadores PostgreSQL (DATABASE_URL_TESTE)
```
