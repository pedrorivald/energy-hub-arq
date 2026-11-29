# C3 Componentes da Aplicação Web

![C3 Componentes da Aplicação Web](../arquitetura/img/c3-componentes-web.png)

## O que mostra

O interior da **Aplicação Web**, a interface que o morador usa no navegador. Ela não guarda dados: tudo passa pela API.

## Componentes

| Componente | Papel |
|---|---|
| Tela de Login | Envia usuário e senha à API e guarda o token JWT da sessão |
| Telas de Cadastro | Formulários de imóveis, medidores, regras de alerta e tarifas |
| Telas de Consulta | Gráficos de consumo e potência por período e lista de alertas |
| Cliente da API | Único ponto que faz chamadas HTTP; envia o token JWT em todas |

## Pontos importantes

- As telas não chamam a API diretamente. Só o **Cliente da API** conhece endereços e o token, o que evita repetir esse código em cada tela.
- Na regra de alerta, o morador escolhe o tipo: limite de **potência (W)** ou de **consumo do dia (kWh)**.
- No medidor, o morador informa se ele é **carga essencial**. Só cargas não essenciais podem ser desligadas pela Otimização (RN06).

## Termos

| Termo | Significado |
|---|---|
| SPA | *Single Page Application*: a aplicação carrega uma vez e troca de tela sem recarregar a página |
| JWT | Token assinado que a API entrega no login e confere em cada requisição |
