# C4 Código de AvaliarLeitura

![C4 Código de AvaliarLeitura](../arquitetura/img/codigo-alertas.png)

## O que mostra

As classes e interfaces do caso de uso **AvaliarLeitura**, com os mesmos nomes usados no código em `services/alertas/src`. Cada pasta do diagrama é uma pasta real do projeto.

É um diagrama de classes UML, feito em PlantUML. O Structurizr não desenha classes, e o modelo C4 recomenda UML para este nível, como no exemplo da aula.

## Como ler a notação

| Visual | Significado |
|---|---|
| Círculo com **C** / **I** / **F** / **E** | Classe / interface (porta) / função / enumeração |
| `+` / `-` antes do nome | Público / privado |
| Nome sublinhado | Método estático, ex.: `Alerta.gerar()` |
| Seta contínua | A classe guarda uma referência (atributo) |
| Seta tracejada | Usa ou cria |
| Seta tracejada com triângulo vazado | Implementa a interface |
| Losango cheio | Composição: `Decisao` contém um `EstadoDaRegra` |
| Nota amarela | Regra de negócio implementada pela classe |

## Partes do diagrama

| Pasta | Conteúdo |
|---|---|
| `adaptadores/entrada` | `tratarLeituraColetada`: recebe o evento do broker e chama `AvaliarLeitura.executar` |
| `aplicacao` | `AvaliarLeitura`: recebe as portas e a política pelo construtor e coordena a avaliação |
| `dominio` | `RegraDeAlerta.violadaPor` (RN01, RN07), `TipoDeRegra`, `PoliticaDeRepeticao.decidir` (RN03, RN07), `EstadoDaRegra`, `Decisao`, `Alerta`, `Leitura` |
| `aplicacao/portas` | Interfaces `RepositorioDeRegras`, `RepositorioDeAlertas`, `PublicadorDeAlertas`, `Relogio` |
| `adaptadores/saida` | Implementações: `RepositorioDeRegrasPostgres`, `RepositorioDeAlertasPostgres`, `PublicadorDeAlertasRabbitMQ`, `RelogioDoSistema` |
| `@energyhub/contratos` e `@energyhub/mensageria` | Pacotes compartilhados: `criarEvento` monta o `AlertaGerado` com o `correlationId` da leitura, e `Broker` publica |

## O que `executar` faz

1. Busca as regras ativas do medidor.
2. Para cada regra, atualiza o `EstadoDaRegra` para o dia da leitura. Na primeira leitura de um dia novo, guarda a energia acumulada dessa leitura como início do dia.
3. Verifica se a leitura viola o limite e pede à `PoliticaDeRepeticao` a decisão de alertar.
4. Se a decisão for alertar, gera o `Alerta`, publica `AlertaGerado` e grava o alerta junto com o novo estado. Caso contrário, grava só o novo estado. Publicar antes de gravar evita perder o alerta se a gravação falhar: a nova tentativa publica o mesmo `alertaId` (derivado da regra e da leitura), e Ingestão e Notificação ignoram a repetição.

## Dois tipos de regra

| Tipo | Viola quando | Unidade |
|---|---|---|
| `POTENCIA` (RF06, RN01) | potência da leitura > limite | W |
| `CONSUMO_DIARIO` (RF10, RN07) | energia acumulada da leitura menos a do início do dia > limite | kWh |

Exemplo de consumo diário com limite de 10 kWh: a primeira leitura do dia marca 1.250,0 kWh. Uma leitura às 19h com 1.260,4 kWh dá 10,4 kWh no dia e gera o alerta. As leituras seguintes desse dia não geram outro (RN07).

## Exemplo da RN03 (sem alertas repetidos)

Regra de potência: limite de 2.000 W, espera de 5 minutos entre alertas.

| Hora | Potência | Resultado | Motivo |
|---|---|---|---|
| 10:00 | 2.500 W | Alerta | Primeira violação |
| 10:01 | 2.600 W | Sem alerta | Dentro da espera de 5 min |
| 10:02 | 1.500 W | Sem alerta | Voltou ao normal |
| 10:03 | 2.400 W | Alerta | Voltou ao normal e violou de novo |
| 10:04 a 10:07 | acima de 2.000 W | Sem alerta | Dentro da espera do alerta das 10:03 |
| 10:08 | 2.300 W | Alerta | Ainda violando, mas a espera terminou |

O `EstadoDaRegra` guarda o que a política precisa para decidir: se a regra está em violação (`emViolacao`), quando foi o último alerta (`ultimoAlertaEm`) e, para o consumo diário, o dia e a energia acumulada no início dele.

## Pontos importantes

- `AvaliarLeitura` depende só de interfaces e do domínio. Não conhece PostgreSQL nem RabbitMQ.
- `Relogio` é uma interface para que os testes controlem o tempo e o dia, o que permite testar a RN03 sem esperar 5 minutos e a RN07 sem esperar a virada do dia.
- O diagrama é a referência para a implementação do serviço de Alertas: o código deve usar estes mesmos nomes.
