# C3 Componentes da Ingestão

![C3 Componentes da Ingestão](../arquitetura/img/c3-componentes-ingestao.png)

## O que mostra

O interior da **Ingestão**, que grava leituras e alertas no Banco de Histórico, de onde a API faz as consultas.

## Camadas (de cima para baixo no diagrama)

| Camada | Componentes | Papel |
|---|---|---|
| Adaptadores de entrada | Consumidor de Leituras, Consumidor de Alertas, Consumidor de Medidores | Um por fila; recebem o evento e chamam o caso de uso |
| Casos de uso | RegistrarLeitura, RegistrarAlerta, SincronizarMedidor | Decidem o que gravar |
| Adaptadores de saída | Repositório de Medidores, Repositório do Histórico, Registro de Eventos Processados | Gravam no Banco de Histórico |

## Fluxo de uma leitura

1. O **Consumidor de Leituras** recebe `LeituraColetada`. Se o `eventId` já foi processado, ignora (RN04).
2. O **RegistrarLeitura** pergunta ao **Repositório de Medidores** se o medidor está cadastrado e ativo.
3. Se não estiver, a leitura é **descartada e registrada em log** (RN05). Se estiver, é gravada pelo **Repositório do Histórico**.

A lista de medidores é mantida pelo **SincronizarMedidor**, a partir do evento `MedidorCadastrado` publicado pela API.

## Pontos importantes

- A Ingestão não pergunta à API se o medidor existe. Ela mantém a própria lista, atualizada por eventos, e continua funcionando mesmo com a API fora do ar.
- Não há domínio separado: as regras são poucas e cabem nos casos de uso (versão simplificada da Clean Architecture).
