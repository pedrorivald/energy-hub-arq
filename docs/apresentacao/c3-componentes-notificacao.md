# C3 Componentes da Notificação

![C3 Componentes da Notificação](../arquitetura/img/c3-componentes-notificacao.png)

## O que mostra

O interior da **Notificação**, que envia um e-mail ao responsável do imóvel quando um alerta é gerado.

## Camadas (de cima para baixo no diagrama)

| Camada | Componentes | Papel |
|---|---|---|
| Adaptadores de entrada | Consumidor de Alertas, Consumidor de Imóveis | Recebem `AlertaGerado` e `ImovelCadastrado` |
| Casos de uso | NotificarAlerta, SincronizarContato | Enviar o e-mail; manter o contato de cada imóvel |
| Adaptadores de saída | Repositório de Contatos, Repositório de Envios, Registro de Eventos Processados, Enviador de E-mail | Banco de Notificação e SMTP |

## Fluxo de um alerta

1. O **Consumidor de Alertas** recebe `AlertaGerado` e ignora repetidos (RN04).
2. O **NotificarAlerta** usa o `imovelId` do alerta para buscar o contato no **Repositório de Contatos**.
3. Monta o e-mail com o valor medido e o limite, na unidade da regra (W para potência, kWh para consumo do dia).
4. O **Enviador de E-mail** envia pelo provedor (SMTP), e o **Repositório de Envios** registra o envio.

## Pontos importantes

- O contato vem do evento `ImovelCadastrado`, guardado localmente. A Notificação não consulta a API.
- Como o evento repetido é ignorado, o morador não recebe o mesmo e-mail duas vezes.
