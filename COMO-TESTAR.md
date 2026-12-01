# O que já dá para testar

Estado da implementação parcial e roteiro para testar cada parte que já funciona.

| Parte | Situação | Dá para testar |
|---|---|---|
| Base (contratos, mensageria, Docker Compose, CI) | Pronta | Sim |
| Simulador de Medidores (RF03) | Pronto | Sim |
| API de Gestão e Consulta (RF01, RF02, RF05, RF06, RF09, RF10) | Pronta | Sim |
| Ingestão (RF04, RN04, RN05) | Implementada: grava leituras e alertas no histórico e descarta leituras de medidor não cadastrado | Sim: logs da Ingestão e consultas da API |
| Alertas (RF07, RF10, RN01, RN03, RN07) | Implementado: avalia cada leitura contra as regras e publica `AlertaGerado` | Sim: criar regras pela API e acompanhar os alertas |
| Notificação (RF08) | Implementada: envia e registra um e-mail por alerta | Sim: publicar `AlertaGerado` e conferir no Mailpit |
| Otimização (RF11 a RF13) | Fora da implementação parcial | Não |

**Pré-requisitos:** Docker, Node.js 24 (`.nvmrc`) e `jq` (para os exemplos com `curl`). Todos os comandos rodam na raiz do repositório.

## 1. Testes automatizados

```bash
npm install
npm run ci                                 # Biome, tipos, regras de arquitetura e testes de unidade
npm run infra:up && npm run test:integracao  # contra RabbitMQ e PostgreSQL reais
npm run infra:down
```

O `npm run ci` cobre os contratos dos eventos, a topologia do broker, a idempotência e a DLQ da mensageria, os casos de uso e as rotas da API e os perfis do simulador.

O `npm run arquitetura` falha se uma camada depender de outra que não deveria, por exemplo um caso de uso importando um adaptador ou um serviço importando código de outro.

> Com Node 25 o dependency-cruiser e o Vitest recusam rodar. Use o Node 24 (`nvm use` ou `fnm use`).

## 2. Subir o ambiente completo

```bash
docker compose up --build -d
```

Se alguma porta já estiver em uso, troque-a pela variável correspondente. Exemplo: `POSTGRES_PORTA=55432 docker compose up --build -d` (lista em `.env.example`).

| O quê | Onde |
|---|---|
| Painel do RabbitMQ | <http://localhost:15672> (`energyhub` / `energyhub`) |
| Mailpit (e-mails de teste) | <http://localhost:8025> |
| API (Swagger UI) | <http://localhost:3000/docs> |

Para encerrar: `docker compose down`. Para apagar também os dados: `docker compose down -v`.

## 3. Simulador de Medidores

O simulador publica uma `LeituraColetada` a cada 5 s para cada medidor:

| Medidor | Perfil | Potência |
|---|---|---|
| `medidor-demo-1` | `normal` | Em torno de 800 W |
| `medidor-demo-2` | `picos` | Em torno de 800 W, com picos de cerca de 3.000 W que duram 3 leituras |

```bash
docker compose logs -f simulador
```

**O que observar**
- Uma linha `leitura publicada` por medidor a cada 5 s, com `potenciaW`.
- Em `medidor-demo-2`, de vez em quando, três leituras seguidas acima de 2.500 W (o pico).
- No painel do RabbitMQ, aba **Queues**: as filas `ingestao.leitura-coletada` e `alertas.leitura-coletada` recebendo mensagens, a mesma leitura entregue às duas (*fan-out*).

**Mudar os perfis:** em `SIMULADOR_MEDIDORES` (`id:perfil`) e `SIMULADOR_PERFIS` (JSON). Exemplo:

```bash
SIMULADOR_MEDIDORES=medidor-demo-1:picos,chuveiro-1:chuveiro \
SIMULADOR_PERFIS='{"chuveiro":{"baseW":0,"picoW":5500,"chanceDePico":0.2,"duracaoDoPico":4,"variacao":0.05}}' \
docker compose up -d simulador
```

## 4. API: cadastros

Os medidores do simulador precisam ser cadastrados com os mesmos IDs; sem isso, a Ingestão descartará as leituras deles (RN05).

Tudo abaixo também pode ser feito pelo navegador, no Swagger UI (<http://localhost:3000/docs>), com o botão **Try it out** de cada endpoint.

```bash
J='content-type: application/json'

# RF01: imóvel
IMOVEL=$(curl -s localhost:3000/imoveis -H "$J" \
  -d '{"nome": "Casa", "endereco": "Rua A, 1"}' | jq -r .imovelId)

# RF02: medidores (o ID é o do dispositivo)
curl -s localhost:3000/imoveis/$IMOVEL/medidores -H "$J" \
  -d '{"medidorId": "medidor-demo-1", "nome": "Geladeira", "essencial": true}'
curl -s localhost:3000/imoveis/$IMOVEL/medidores -H "$J" \
  -d '{"medidorId": "medidor-demo-2", "nome": "Ar-condicionado", "essencial": false}'

# RF06: alerta de potência acima de 2.000 W
curl -s localhost:3000/medidores/medidor-demo-2/regras -H "$J" \
  -d '{"tipo": "POTENCIA", "limiteW": 2000}'

# RF10: alerta de consumo do dia acima de 10 kWh
curl -s localhost:3000/medidores/medidor-demo-1/regras -H "$J" \
  -d '{"tipo": "CONSUMO_DIARIO", "limiteKwh": 10}'

# Listagens
curl -s localhost:3000/imoveis | jq
curl -s localhost:3000/imoveis/$IMOVEL/medidores | jq
curl -s localhost:3000/medidores/medidor-demo-2/regras | jq
```

Para alterar uma regra, use `PUT /regras/<regraId>` com o mesmo corpo. Para desativá-la, use `DELETE /regras/<regraId>`. Todos os endpoints estão em [`services/api/README.md`](services/api/README.md).

**Os eventos chegam aos serviços**

```bash
docker compose logs ingestao alertas | grep -E "medidor sincronizado|regra sincronizada"
```

- Cada medidor cadastrado gera um `MedidorCadastrado` na fila `ingestao.medidor-cadastrado`, e a Ingestão registra `medidor sincronizado`.
- Cada regra criada, alterada ou desativada gera uma `RegraAlertaDefinida` na fila `alertas.regra-alerta-definida`, e Alertas registra `regra sincronizada`.

**Validações**

| Teste | Resposta esperada |
|---|---|
| Regra com tipo e unidade trocados: `{"tipo": "CONSUMO_DIARIO", "limiteW": 5}` | 400, apontando `limiteKwh` |
| Limite zero ou negativo | 400 |
| Medidor em um imóvel que não existe | 404 |
| O mesmo `medidorId` em outro imóvel (RN02) | 409 |
| Repetir o cadastro do mesmo medidor no mesmo imóvel | 200, atualiza e publica de novo |
| `GET /alertas` sem `imovelId` nem `medidorId` | 400 |

## 5. Ingestão e consultas da API

Antes do cadastro dos medidores (seção 4), a Ingestão descarta as leituras (RN05):

```bash
docker compose logs -f ingestao | grep "leitura descartada"
```

Cada linha traz o `medidorId`. Depois do cadastro, os descartes param e as leituras passam a ser gravadas no histórico. Com algumas leituras gravadas, as consultas respondem com dados:

```bash
curl -s "localhost:3000/medidores/medidor-demo-2/consumo" | jq   # consumoKwh, potenciaMaximaW
curl -s "localhost:3000/alertas?medidorId=medidor-demo-2" | jq
```

- O consumo é a diferença da energia acumulada entre a primeira e a última leitura do período (padrão: últimas 24 h).
- Os alertas aparecem quando Alertas publica um `AlertaGerado` (seção 6); a Ingestão registra `alerta registrado no histórico`.
- A mesma mensagem publicada de novo (mesmo `eventId` ou mesmo `alertaId`) não cria uma segunda linha (RN04).

Se a Ingestão nunca subiu, as consultas respondem **503**, porque as tabelas do histórico ainda não existem.

## 6. Alertas

Com as regras da seção 4 criadas, acompanhe os alertas:

```bash
docker compose logs -f alertas | grep "alerta publicado"
```

| Regra | O que acontece |
|---|---|
| `POTENCIA` de 2.000 W no `medidor-demo-2` (RN01) | O primeiro pico (cerca de 3.000 W) gera um alerta. As leituras seguintes do mesmo pico não geram outro (RN03). |
| Pico novo depois de voltar ao normal (RN03) | Gera alerta, mesmo dentro dos 5 min: a RN03 alerta de novo após a espera **ou** após voltar ao normal e violar de novo. |
| `CONSUMO_DIARIO` com limite baixo, por exemplo `{"tipo": "CONSUMO_DIARIO", "limiteKwh": 0.01}` (RN07) | Um único alerta no dia, quando o consumo desde a primeira leitura do dia passa do limite. |
| Regra desativada com `DELETE /regras/<regraId>` | Os alertas dela param. |

- Cada alerta segue para a Ingestão (histórico, `GET /alertas`) e para a Notificação (e-mail no Mailpit).
- O `correlationId` do `alerta publicado` é o `eventId` da leitura no log do simulador: `docker compose logs simulador alertas ingestao notificacao | grep <correlationId>` mostra o fluxo inteiro (FP-01).
- A espera da RN03 vem de `ALERTAS_ESPERA_MS` (padrão 300000) e o dia do consumo diário, de `ALERTAS_FUSO_HORARIO`.

## 7. Broker: DLQ e eventos inválidos

No painel do RabbitMQ, abra o exchange `energyhub.eventos` e use **Publish message** com:

- routing key `leitura.coletada`;
- payload `{"tipo": "LeituraColetada"}`.

**O que observar**
- O envelope é inválido e não é reprocessado: a mensagem vai direto para as DLQs `ingestao.leitura-coletada.dlq` e `alertas.leitura-coletada.dlq`.
- Os logs de `ingestao` e `alertas` mostram `Envelope de evento inválido`.
- As outras leituras continuam sendo processadas normalmente.

Rodar `npm run test:integracao` com o ambiente no ar produz esse mesmo efeito, porque o teste do broker publica um envelope inválido de propósito.

## 8. Notificação: e-mail de alerta

Os alertas gerados pelas regras (seção 6) já chegam ao Mailpit. Para testar a Notificação sozinha, publique uma mensagem manualmente no painel do RabbitMQ (<http://localhost:15672>):

- exchange `energyhub.eventos`;
- routing key `alerta.gerado`;
- propriedade `content_type`: `application/json`;
- corpo:

```json
{
  "eventId": "7d1c3a52-9f0e-4b8a-a1d4-2c5e8f9b0a11",
  "tipo": "AlertaGerado",
  "versao": 1,
  "ocorridoEm": "2026-11-29T17:03:00.000Z",
  "correlationId": "7d1c3a52-9f0e-4b8a-a1d4-2c5e8f9b0a11",
  "payload": {
    "tipo": "POTENCIA",
    "alertaId": "alerta-teste-1",
    "regraId": "regra-teste",
    "medidorId": "medidor-demo-2",
    "imovelId": "imovel-teste",
    "potenciaW": 2797,
    "limiteW": 2000,
    "geradoEm": "2026-11-29T17:03:00.000Z"
  }
}
```

O e-mail deve aparecer no Mailpit (<http://localhost:8025>) com horário de Brasília e valores em W. Para testar o outro formato, use `tipo: "CONSUMO_DIARIO"` e os campos `dia`, `consumoKwh` e `limiteKwh`. Para verificar a idempotência por alerta, publique de novo com um `eventId` novo e o mesmo `alertaId`: não deve chegar outro e-mail. O destinatário padrão é `morador@energyhub.local`, configurável por `NOTIFICACAO_DESTINATARIO`.

## 9. Diagramas C4

```bash
cd docs/arquitetura
docker run -it --rm -p 8080:8080 -v "$PWD:/usr/local/structurizr" structurizr/structurizr local
```

Abra <http://localhost:8080>. Os detalhes estão em [`docs/arquitetura/README.md`](docs/arquitetura/README.md).
