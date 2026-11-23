# C1 Contexto

![C1 Contexto](../arquitetura/img/c1-contexto.png)

## O que mostra

O EnergyHub como uma caixa única, com quem o usa e com quem ele se comunica. Não mostra nada da estrutura interna.

## Elementos

| Elemento | O que é |
|---|---|
| **EnergyHub** | O sistema. Recebe leituras de consumo, detecta consumo anormal, avisa o responsável e, no horário de ponta, reduz o consumo de equipamentos não essenciais. |
| **Morador / Gestor do Imóvel** | Único tipo de usuário. Pelo navegador, cadastra imóveis, medidores e regras de alerta e acompanha o consumo. |
| **Medidores Inteligentes** | Um medidor por equipamento (ar-condicionado, chuveiro...). Envia leituras periódicas com a potência do momento (W) e a energia acumulada (kWh) e recebe comandos para desligar ou reduzir a carga. |
| **Provedor de E-mail** | Serviço de e-mail transacional (ex.: Amazon SES) que entrega os alertas ao morador. |

## Relações

- O morador usa o EnergyHub por **HTTPS**.
- Os medidores e o EnergyHub trocam leituras e comandos por **MQTT/TLS**, o protocolo leve usado em dispositivos IoT, com conexão criptografada.
- O EnergyHub envia os alertas ao provedor por **SMTP/TLS**, e o provedor entrega o e-mail ao morador.

## Pontos importantes

- Medidores e provedor de e-mail são **externos** (cinza): o EnergyHub os usa, mas não os constrói nem controla.
- Broker e bancos de dados não aparecem aqui porque são internos. Eles aparecem no C2.
- Na demonstração, um simulador faz o papel dos medidores, e o Mailpit faz o papel do provedor de e-mail.
