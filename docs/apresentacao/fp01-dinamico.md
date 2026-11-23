# FP-01 (diagrama dinâmico)

![FP-01 dinâmico](../arquitetura/img/fp01-dinamico.png)

## O que mostra

O caminho de **uma leitura acima do limite até o e-mail chegar ao morador**, usando os containers do C2. Os números indicam a ordem dos passos. Este é o fluxo principal da implementação.

## Passos

Exemplo: o ar-condicionado tem uma regra com limite de 2.000 W e passa a consumir 2.500 W.

| Passo | Origem → Destino | O que acontece |
|---|---|---|
| 1 | Medidor → Gateway | O medidor envia uma leitura de 2.500 W |
| 2 | Gateway → Broker | O Gateway valida a leitura e publica `LeituraColetada` |
| 3 | Broker → Ingestão | A Ingestão recebe a leitura na fila `ingestao.leitura-coletada` |
| 4 | Ingestão → Banco de Histórico | A leitura é gravada no histórico |
| 5 | Broker → Alertas | Alertas recebe a mesma leitura na fila `alertas.leitura-coletada` |
| 6 | Alertas → Banco de Alertas | Alertas lê a regra do medidor, constata que 2.500 W > 2.000 W e grava o alerta |
| 7 | Alertas → Broker | Alertas publica `AlertaGerado`, com o mesmo `correlationId` da leitura |
| 8 | Broker → Notificação | A Notificação recebe o alerta na fila `notificacao.alerta-gerado` |
| 9 | Notificação → Provedor de E-mail | O e-mail de alerta é enviado |
| 10 | Provedor de E-mail → Morador | O e-mail chega ao morador |

## Pontos importantes

- Os passos 3 e 4 acontecem em paralelo aos passos 5 e 6, cada par na sua fila. A Ingestão e o serviço de Alertas não sabem que o outro existe.
- **Sem alertas repetidos (RN03):** se o consumo continuar alto, não sai um e-mail a cada leitura. Um novo alerta só é gerado depois de 5 minutos, ou se o consumo voltar ao normal e passar do limite de novo.
- **Falha no envio:** se o e-mail falhar, a mensagem é tentada de novo até 5 vezes, com espera crescente, e depois vai para a fila de mensagens mortas (DLQ).
- **Rastreabilidade:** leitura, alerta e e-mail carregam o mesmo `correlationId`, então o fluxo inteiro pode ser seguido nos logs.
- Na demonstração, o simulador faz os passos 1 e 2, e o e-mail chega ao Mailpit.
