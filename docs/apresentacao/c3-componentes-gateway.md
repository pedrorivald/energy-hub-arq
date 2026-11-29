# C3 Componentes do Gateway de Medidores

![C3 Componentes do Gateway de Medidores](../arquitetura/img/c3-componentes-gateway.png)

## O que mostra

O interior do **Gateway de Medidores**, a porta de entrada dos dispositivos. Ele traduz entre o protocolo dos medidores (MQTT) e o broker interno (AMQP) nos dois sentidos.

## Componentes

| Sentido | Componentes | Papel |
|---|---|---|
| Medidor → sistema | Receptor de Leituras → ColetarLeitura → Publicador de Leituras | Recebe a mensagem MQTT, valida, converte em `LeituraColetada` e publica |
| Sistema → medidor | Consumidor de Comandos → EncaminharComando → Enviador de Comandos | Recebe `ComandoDispositivoEmitido` e envia o comando no tópico MQTT do medidor |

## Pontos importantes

- Cada medidor se autentica com um **certificado próprio (mTLS)**. Um dispositivo desconhecido não consegue nem se conectar.
- O broker interno nunca fica exposto aos dispositivos: só o Gateway fala com eles.
- O Gateway **não tem banco**. Verificar se o medidor está cadastrado é papel da Ingestão (RN05).

## Termos

| Termo | Significado |
|---|---|
| MQTT | Protocolo leve de mensagens, comum em dispositivos de IoT |
| mTLS | TLS em que o cliente também apresenta certificado, além do servidor |
