# 2. Funcionalidades

## 2.1 Requisitos funcionais

| ID | Funcionalidade | Descrição | Prioridade |
|---|---|---|---|
| RF01 | Cadastrar imóvel | Registrar um imóvel (nome, endereço/identificação) | Alta |
| RF02 | Cadastrar medidor | Registrar um medidor vinculado a um imóvel, com nome do equipamento e se é carga essencial ou não | Alta |
| RF03 | Simular medidores | Programa que publica leituras periódicas para os medidores cadastrados, com perfis de consumo configuráveis (normal e com picos de potência) | Alta |
| RF04 | Receber e persistir leituras | Consumir as leituras publicadas e armazená-las | Alta |
| RF05 | Consultar consumo | Listar leituras de um medidor por período e informar o total consumido no período (kWh, diferença da energia acumulada) | Alta |
| RF06 | Definir regra de alerta | Definir, por medidor, um limite de potência instantânea (W) | Alta |
| RF07 | Gerar alertas | Avaliar cada leitura contra as regras do medidor e gerar um alerta quando houver violação | Alta |
| RF08 | Notificar o usuário | Enviar e-mail quando um alerta for gerado | Alta |
| RF09 | Consultar alertas | Listar o histórico de alertas por imóvel/medidor e período | Média |
| RF10 | Regra de consumo diário | Alertar quando o consumo do dia de um medidor (kWh, diferença da energia acumulada desde 00h00) ultrapassar um limite | Média |
| RF11 | Configurar tarifa | Definir o horário de ponta de um imóvel e, para cada medidor não essencial, o limite de potência permitido nesse horário (W) | Baixa |
| RF12 | Otimizar no horário de ponta | No horário de ponta, emitir comando de desligamento/redução para cargas não essenciais cuja potência passe do limite de ponta | Baixa |
| RF13 | Simulador reage a comandos | O simulador reduz o consumo do medidor ao receber um comando | Baixa |

## 2.2 Regras de negócio

| ID | Regra |
|---|---|
| RN01 | Uma regra de potência dispara quando `potenciaW > limiteW` da regra do medidor. |
| RN02 | Todo medidor pertence a exatamente um imóvel. |
| RN03 | **Sem alertas repetidos em sequência:** após gerar um alerta para uma regra, um novo só é gerado depois de um período de espera (padrão: 5 minutos, configurável) **ou** após o medidor voltar ao consumo normal e violar de novo. |
| RN04 | **Idempotência:** leituras e alertas têm um `eventId` único; mensagens com `eventId` já processado são ignoradas. |
| RN05 | Leituras de medidor não cadastrado são descartadas e registradas em log. |
| RN06 | Comandos de otimização só podem ser emitidos para medidores marcados como **carga não essencial**, dentro do horário de ponta do imóvel e quando a potência da leitura passar do limite de ponta do medidor. |
| RN07 | Uma regra de **consumo diário** dispara quando o consumo do dia (energia acumulada da leitura menos a da primeira leitura do dia) passa do `limiteKwh` da regra. Ela gera no máximo um alerta por dia, porque o consumo do dia só aumenta. |

## 2.3 Requisitos não funcionais

| ID | Requisito | Como será atendido |
|---|---|---|
| RNF01 | **Desacoplamento**: produtores não conhecem consumidores | Comunicação por eventos no broker |
| RNF02 | **Tolerância a mensagens duplicadas** (entrega *at-least-once*) | Consumidores idempotentes (RN04) |
| RNF03 | **Resiliência**: falha de um consumidor não afeta os demais | Filas duráveis por consumidor, confirmação manual de mensagens (*ack*), reentrega |
| RNF04 | **Observabilidade básica** | Logs estruturados com `eventId` e `correlationId` |
| RNF05 | **Execução local simples** | Ambiente completo via `docker compose up` |

## 2.4 Plano de entrega das funcionalidades

| Fase | Funcionalidades |
|---|---|
| **MVP (demonstração mínima)** | RF01 a RF08 |
| **Se houver tempo** | RF09, RF10 |
| **Fora da implementação parcial** (só nos diagramas C4) | RF11 a RF13 |
