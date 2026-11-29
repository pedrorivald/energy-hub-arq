# @energyhub/contratos

Fonte única dos **eventos de domínio** do EnergyHub: envelope, payloads versionados, routing keys e validação (RNF04). Depende só de `zod`.

## Envelope

Todo evento tem `eventId` (UUID, base da idempotência — RN04), `tipo`, `versao`, `ocorridoEm` (ISO-8601), `correlationId` (igual em todos os eventos de um mesmo fluxo) e `payload`.

## Catálogo

| Evento | v | Routing key | Publicado por | Consumido por |
|---|---|---|---|---|
| `LeituraColetada` | 1 | `leitura.coletada` | Simulador | Ingestão, Alertas, Otimização |
| `AlertaGerado` | 1 | `alerta.gerado` | Alertas | Notificação, Ingestão |
| `ComandoDispositivoEmitido` *(fora da implementação parcial)* | 1 | `dispositivo.comando-emitido` | Otimização | Simulador |
| `RegraAlertaDefinida` | 1 | `regra-alerta.definida` | API | Alertas |
| `MedidorCadastrado` | 1 | `medidor.cadastrado` | API | Ingestão |

Os campos de cada payload estão em `src/eventos/*.ts`. `RegraAlertaDefinida` e `AlertaGerado` têm um campo `tipo` que define a unidade do limite: `POTENCIA` usa `limiteW` (W, RF06) e `CONSUMO_DIARIO` usa `limiteKwh` (kWh, RF10). Todos são publicados no exchange `topic` **`energyhub.eventos`**.

## Uso

```ts
import { criarEvento, validarEvento, type Envelope } from "@energyhub/contratos";

// Produzir: valida o payload e preenche o envelope (lança ErroDeContrato se inválido)
const leitura = criarEvento("LeituraColetada", {
	medidorId: "medidor-1",
	potenciaW: 2300,
	energiaKwhAcumulada: 12.4,
	medidoEm: new Date().toISOString(),
});

// Propagar o fluxo: o novo evento herda o correlationId de quem o causou
const alerta = criarEvento("AlertaGerado", { /* ... */ }, { causadoPor: leitura });

// Consumir: valida envelope, tipo, versão e payload sem lançar
const resultado = validarEvento(JSON.parse(texto));
if (resultado.ok && resultado.evento.tipo === "LeituraColetada") {
	resultado.evento.payload.potenciaW; // tipado
}
```

Nos serviços, a validação na entrada já é feita pelo `Broker.consumir` de `@energyhub/mensageria`.

## Como evoluir um contrato

1. **Mudança compatível** (campo novo **opcional**): altere o esquema e mantenha a versão. Consumidores antigos ignoram o campo.
2. **Mudança incompatível** (remover/renomear campo, mudar tipo ou significado): crie a versão seguinte (`LeituraColetadaV2`), suba `versao` no catálogo e combine a migração no PR — os consumidores precisam aceitar a nova versão antes de o produtor publicá-la.
3. **Evento novo**: crie `src/eventos/<nome>.ts` (nome no passado), registre no `catalogoDeEventos` com routing key única e exporte em `src/index.ts`. Os testes do catálogo checam unicidade das routing keys e o nome no passado.
4. Atualize a tabela acima e a seção 2.3 das specs **no mesmo PR**.
