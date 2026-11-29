# Explicação dos diagramas C4

Cada arquivo explica um diagrama de forma resumida. Os detalhes completos estão no [`04-modelo-c4.md`](../04-modelo-c4.md).

| Diagrama | Explicação |
|---|---|
| C1 Contexto | [c1-contexto.md](c1-contexto.md) |
| C2 Containers | [c2-containers.md](c2-containers.md) |
| FP-01 (dinâmico) | [fp01-dinamico.md](fp01-dinamico.md) |
| C3 Componentes da Aplicação Web | [c3-componentes-web.md](c3-componentes-web.md) |
| C3 Componentes da API | [c3-componentes-api.md](c3-componentes-api.md) |
| C3 Componentes do Gateway de Medidores | [c3-componentes-gateway.md](c3-componentes-gateway.md) |
| C3 Componentes da Ingestão | [c3-componentes-ingestao.md](c3-componentes-ingestao.md) |
| C3 Componentes de Alertas | [c3-componentes-alertas.md](c3-componentes-alertas.md) |
| C3 Componentes da Notificação | [c3-componentes-notificacao.md](c3-componentes-notificacao.md) |
| C3 Componentes da Otimização | [c3-componentes-otimizacao.md](c3-componentes-otimizacao.md) |
| C4 Código de AvaliarLeitura | [c4-codigo.md](c4-codigo.md) |

Os diagramas mostram o EnergyHub operando em produção. Na implementação parcial, algumas partes são simuladas, como os medidores e o serviço de e-mail (seção 4.6 do `04-modelo-c4.md`).

Cada nível é um zoom do anterior: o sistema (C1), as partes que rodam (C2), o interior de cada parte (C3) e as classes (C4).

## Legenda (C1, C2, C3 e FP-01)

| Visual | Significado |
|---|---|
| Boneco azul-escuro | Pessoa (usuário) |
| Caixa azul | O sistema EnergyHub (C1) ou um container dele (C2) |
| Caixa azul-clara | Componente dentro de um container (C3) |
| Caixa cinza | Sistema externo, fora do nosso controle |
| Cilindro | Banco de dados |
| Tubo deitado | Broker de mensagens (RabbitMQ) |
| Caixa em forma de janela | Aplicação que roda no navegador |
| Seta tracejada | Relação; o texto diz o que acontece e, entre colchetes, a tecnologia |
| Moldura | Fronteira do sistema (C2) ou do container (C3) |

Os termos de energia (W, kWh, horário de ponta) estão explicados na seção 1.1 do [`01-definicao-do-aplicativo.md`](../01-definicao-do-aplicativo.md).
