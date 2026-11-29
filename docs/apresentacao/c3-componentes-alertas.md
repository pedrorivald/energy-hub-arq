# C3 Componentes de Alertas

![C3 Componentes de Alertas](../arquitetura/img/c3-componentes-alertas.png)

## O que mostra

O interior do container **Alertas**, organizado em **Clean Architecture**: as regras de negócio ficam isoladas no centro, e tudo o que é tecnologia (RabbitMQ, PostgreSQL) fica na borda.

Alertas é o núcleo do fluxo principal e aplica a Clean Architecture completa, por isso é também o container detalhado no nível de Código (C4). Ingestão, Notificação e API usam uma versão simplificada, sem domínio, porque têm pouca regra de negócio.

## Camadas (de cima para baixo no diagrama)

| Camada | Componentes | Papel |
|---|---|---|
| Adaptadores de entrada | Consumidor de Leituras, Consumidor de Regras | Recebem a mensagem do broker e chamam o caso de uso |
| Casos de uso | AvaliarLeitura, SincronizarRegra | Coordenam o trabalho, sem depender de tecnologia |
| Domínio | Domínio de Alertas | Regras de negócio puras (RN01, RN03 e RN07) |
| Adaptadores de saída | Repositório de Regras, Repositório de Alertas, Registro de Eventos Processados, Publicador de Alertas | Falam com o banco e com o broker |

Fora da moldura estão o Broker de Eventos e o Banco de Alertas, que são outros containers.

## Fluxo de uma leitura

1. O **Consumidor de Leituras** recebe `LeituraColetada`. O **Registro de Eventos Processados** faz com que leituras repetidas sejam ignoradas.
2. O caso de uso **AvaliarLeitura** busca as regras do medidor pelo **Repositório de Regras**.
3. O **Domínio** decide se deve alertar: a potência passou do limite (RN01) ou o consumo do dia passou do limite (RN07)? Já houve um alerta recente (RN03)?
4. Se deve alertar, o **Repositório de Alertas** grava o alerta e o novo estado da regra na mesma transação, e o **Publicador de Alertas** publica `AlertaGerado`.

Em paralelo, quando uma regra é cadastrada na API, o **Consumidor de Regras** recebe `RegraAlertaDefinida`, e o **SincronizarRegra** atualiza a cópia local da regra.

## Pontos importantes

- O **Domínio não tem setas para o banco nem para o broker**: ele não depende de nenhuma tecnologia. Por isso pode ser testado sem subir banco ou broker, e trocar o PostgreSQL ou o RabbitMQ não afeta as regras.
- "Via porta X" nas setas indica que o caso de uso depende de uma **interface** (porta), não da classe concreta (adaptador).
- Alerta e estado são gravados juntos para não ficarem inconsistentes. Se só um fosse gravado, a regra de espera (RN03) decidiria errado.
- O comando `npm run arquitetura` (dependency-cruiser) roda no CI e falha se o domínio importar banco, broker ou HTTP, ou se um caso de uso importar um adaptador.

## Termos

| Termo | Significado |
|---|---|
| Componente | Agrupamento de código com uma responsabilidade clara, dentro de um container |
| Caso de uso | Uma ação do sistema ("avaliar uma leitura") que coordena domínio e portas |
| Porta | Interface de que o caso de uso precisa, por exemplo "buscar regras" |
| Adaptador | Implementação concreta da porta, por exemplo "buscar regras no PostgreSQL" |
