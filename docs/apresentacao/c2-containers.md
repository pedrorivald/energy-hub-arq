# C2 Containers

![C2 Containers](../arquitetura/img/c2-containers.png)

## O que mostra

As partes do EnergyHub que rodam separadamente e como elas se comunicam. No C4, "container" é qualquer coisa que executa de forma independente (aplicação, serviço ou banco). Não é o mesmo que container Docker.

O estilo Event-Driven aparece aqui: o **Broker de Eventos** fica no centro, e os serviços nunca chamam uns aos outros diretamente. Eles publicam eventos no broker e recebem os eventos que lhes interessam, cada um na sua própria fila.

## Containers

| Container | Função |
|---|---|
| **Aplicação Web** | Telas usadas pelo morador no navegador |
| **API de Gestão e Consulta** | Login, cadastros e consultas. Publica eventos de cadastro, como `RegraAlertaDefinida` |
| **Gateway de Medidores** | Porta de entrada dos dispositivos: autentica cada medidor, valida a leitura e publica `LeituraColetada` |
| **Broker de Eventos** (RabbitMQ) | Recebe os eventos e entrega cópias para as filas de cada serviço interessado |
| **Ingestão** | Grava leituras e alertas no histórico usado nas consultas |
| **Alertas** | Compara cada leitura com as regras do medidor e publica `AlertaGerado` quando há violação |
| **Notificação** | Recebe `AlertaGerado` e envia o e-mail |
| **Otimização** | No horário de ponta, publica comandos para reduzir cargas não essenciais |
| **Bancos** (cilindros) | Um por serviço; cada serviço só acessa o seu |

## Como os dados circulam

- **Setas "Publica"** vão de um serviço para o broker: o serviço anuncia um fato.
- **Setas "Entrega"** vão do broker para um serviço: o serviço recebe o fato na sua fila.
- Uma mesma `LeituraColetada` é entregue a **Ingestão, Alertas e Otimização** ao mesmo tempo (*fan-out*).
- Quando um serviço precisa de dados de outro, recebe esses dados por evento e guarda uma cópia. Exemplo: Alertas guarda as regras que vêm de `RegraAlertaDefinida`.

## Pontos importantes

- **Resiliência:** cada serviço tem fila própria. Se a Notificação cair, os outros continuam funcionando, e os alertas ficam na fila até ela voltar.
- **Mensagens repetidas:** o RabbitMQ entrega cada mensagem pelo menos uma vez, então podem chegar duplicatas. Cada serviço registra o `eventId` dos eventos já processados e ignora repetidos (idempotência).
- **Falhas persistentes:** uma mensagem que falha 5 vezes vai para uma fila de mensagens mortas (DLQ), para não travar a fila nem se perder.
- **Exceção consciente:** a API lê o Banco de Histórico, que é gravado pela Ingestão. Só a Ingestão grava ali, e a API apenas consulta (estilo CQRS), o que evita duplicar as séries de leituras.
- **Gateway:** evita expor o broker interno a dispositivos externos e traduz o protocolo dos medidores (MQTT) para os eventos do sistema.
- **Extensão:** uma funcionalidade nova entra como um novo serviço inscrito nos eventos existentes, sem alterar os serviços atuais.

## Termos

| Termo | Significado |
|---|---|
| Evento | Fato que já aconteceu, com nome no passado (`LeituraColetada`) |
| AMQP | Protocolo usado para falar com o RabbitMQ |
| `correlationId` | Identificador que acompanha todo o fluxo (leitura, alerta, e-mail) nos logs |
| mTLS | Conexão em que o dispositivo apresenta um certificado para provar quem é |
| JWT | Token de login usado pela API |
| TimescaleDB | Extensão do PostgreSQL otimizada para dados com data e hora |
