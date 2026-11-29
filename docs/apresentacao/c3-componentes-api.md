# C3 Componentes da API de Gestão e Consulta

![C3 Componentes da API](../arquitetura/img/c3-componentes-api.png)

## O que mostra

O interior da **API**, o único container que atende requisições síncronas (HTTP). Ela mantém os cadastros, avisa os outros serviços por eventos e responde às consultas.

## Camadas (de cima para baixo no diagrama)

| Camada | Componentes | Papel |
|---|---|---|
| Adaptadores de entrada | Autenticação, Rotas de Gestão, Rotas de Consulta | Recebem o HTTP; a Autenticação confere o token antes de repassar a requisição às rotas |
| Casos de uso | Casos de Uso de Gestão, Casos de Uso de Consulta | Validam, gravam, consultam e publicam eventos |
| Adaptadores de saída | Repositório de Cadastros, Leitor do Histórico, Publicador de Cadastros | Falam com os bancos e com o broker |

## Fluxo de um cadastro de medidor

1. A **Autenticação** confere o token JWT e repassa a requisição às **Rotas de Gestão**.
2. O caso de uso `CadastrarMedidor` valida os dados (todo medidor pertence a um imóvel, RN02) e grava pelo **Repositório de Cadastros**.
3. O **Publicador de Cadastros** publica `MedidorCadastrado`. A Ingestão passa a aceitar leituras desse medidor (RN05).

Uma regra de alerta segue o mesmo caminho e publica `RegraAlertaDefinida`, que Alertas usa para atualizar a cópia local das regras.

## Pontos importantes

- O **Leitor do Histórico** só lê o Banco de Histórico, que é gravado pela Ingestão. Escrita e consulta ficam separadas (seção 4.7).
- As consultas só devolvem dados de imóveis do usuário logado: o caso de uso confere isso no Repositório de Cadastros.
- O consumo de um período é calculado como a **diferença da energia acumulada** entre a primeira e a última leitura (seção 1.1).
