# 4. Modelo C4

Os diagramas seguem o modelo C4 nos quatro níveis: Contexto, Containers, Componentes e Código. Há também uma visão dinâmica do fluxo principal.

| Nível | Pergunta que responde | Arquivo-fonte | Imagem |
|---|---|---|---|
| C1 Contexto | O que é o sistema e quem o usa? | [`workspace.dsl`](arquitetura/workspace.dsl), visão `C1-Contexto` | [c1-contexto.png](arquitetura/img/c1-contexto.png) |
| C2 Containers | Quais são as partes executáveis do sistema? | [`workspace.dsl`](arquitetura/workspace.dsl), visão `C2-Containers` | [c2-containers.png](arquitetura/img/c2-containers.png) |
| C3 Componentes | Como o container Alertas é estruturado internamente? | [`workspace.dsl`](arquitetura/workspace.dsl), visão `C3-Componentes-Alertas` | [c3-componentes-alertas.png](arquitetura/img/c3-componentes-alertas.png) |
| C4 Código | Como o caso de uso AvaliarLeitura é implementado? | [`codigo-alertas.puml`](arquitetura/codigo-alertas.puml) | [codigo-alertas.png](arquitetura/img/codigo-alertas.png) |
| Dinâmico | Como os containers colaboram no fluxo FP-01? | [`workspace.dsl`](arquitetura/workspace.dsl), visão `FP01-Dinamico` | [fp01-dinamico.png](arquitetura/img/fp01-dinamico.png) |

Uma explicação resumida de cada diagrama está em [`apresentacao/`](apresentacao/README.md).

C1, C2, C3 e a visão dinâmica são escritos em **Structurizr DSL**. O nível de Código é um diagrama de classes UML em **PlantUML**, porque o Structurizr não desenha classes. No Structurizr, ele aparece como uma imagem (seção 4.8).

## 4.1 Os diagramas descrevem o sistema em operação real

Os diagramas mostram o EnergyHub como ele funcionaria em produção. Continua simples, mas sem as limitações da implementação parcial:

- medidores reais, conectados por MQTT/TLS;
- um provedor de e-mail real;
- uma aplicação web com login;
- um banco de dados por serviço.

A implementação que vamos demonstrar simplifica alguns desses pontos: medidores simulados, e-mail de teste e nenhuma interface web. A seção 4.6 mostra o que cada elemento do diagrama vira na implementação.

## 4.2 C1: Contexto

![Diagrama de Contexto](arquitetura/img/c1-contexto.png)

| Elemento | Tipo | Descrição |
|---|---|---|
| Morador / Gestor do Imóvel | Pessoa | Cadastra imóveis, medidores, regras e tarifas; acompanha consumo e alertas; recebe e-mails de alerta |
| **EnergyHub** | Sistema (em construção) | Recebe leituras, detecta consumo anormal, notifica e otimiza o consumo no horário de ponta |
| Medidores Inteligentes | Sistema externo | Dispositivos nos imóveis: enviam leituras e executam comandos de controle |
| Provedor de E-mail | Sistema externo | E-mail transacional (ex.: Amazon SES) que entrega as notificações |

| Origem → Destino | Descrição | Tecnologia |
|---|---|---|
| Morador → EnergyHub | Cadastra; acompanha consumo e alertas | HTTPS |
| Medidores → EnergyHub | Envia leituras de consumo | MQTT/TLS |
| EnergyHub → Medidores | Envia comandos de controle (desligar/reduzir carga) | MQTT/TLS |
| EnergyHub → Provedor de E-mail | Envia notificações de alerta | SMTP/TLS |
| Provedor de E-mail → Morador | Entrega e-mails de alerta | E-mail |

## 4.3 C2: Containers

![Diagrama de Containers](arquitetura/img/c2-containers.png)

| Container | Responsabilidade | Tecnologia | Dados persistidos | Comunicação |
|---|---|---|---|---|
| **Aplicação Web** | Telas de cadastro e consulta | TypeScript, React (SPA) | Nenhum | HTTPS (morador) → JSON/HTTPS (API) |
| **API de Gestão e Consulta** | Login (JWT), cadastros, consultas; publica eventos de cadastro | Node.js, TypeScript, REST | Banco de Cadastros (lê e grava), Banco de Histórico (só lê) | JSON/HTTPS; AMQP (publica) |
| **Gateway de Medidores** | Autentica dispositivos (mTLS), converte leituras em `LeituraColetada`, entrega comandos | Node.js, TypeScript, MQTT | Nenhum (sem estado) | MQTT/TLS ↔ medidores; AMQP |
| **Broker de Eventos** | Exchange `energyhub.eventos` (topic), uma fila durável por consumidor, uma DLQ por fila | RabbitMQ | Mensagens em trânsito | AMQP/TLS |
| **Ingestão** | Grava leituras e alertas no histórico, uma única vez por evento (RN04); descarta medidor não cadastrado (RN05) | Node.js, TypeScript | Banco de Histórico | AMQP (consome) |
| **Alertas** | Avalia regras (RN01, RN03) e publica `AlertaGerado` | Node.js, TypeScript | Banco de Alertas | AMQP (consome e publica) |
| **Notificação** | Envia e-mail ao responsável do imóvel | Node.js, TypeScript | Banco de Notificação | AMQP (consome); SMTP/TLS |
| **Otimização** | Emite comandos no horário de ponta (RN06) | Node.js, TypeScript | Banco de Otimização | AMQP (consome e publica) |
| Banco de Cadastros | Usuários, imóveis, medidores, regras, tarifas | PostgreSQL | | SQL/TLS |
| Banco de Histórico | Séries temporais de leituras e histórico de alertas | PostgreSQL + TimescaleDB | | SQL/TLS |
| Banco de Alertas | Cópia local das regras, estado de cada regra, alertas, eventos processados | PostgreSQL | | SQL/TLS |
| Banco de Notificação | Contato por imóvel, envios, eventos processados | PostgreSQL | | SQL/TLS |
| Banco de Otimização | Horário de ponta, limites de ponta, medidores não essenciais, comandos | PostgreSQL | | SQL/TLS |

Nenhum serviço chama outro por HTTP. Toda a comunicação entre eles passa pelo broker, e cada serviço só acessa o próprio banco. A única exceção é a API, que **lê** o Banco de Histórico (ver 4.7).

### Eventos

| Evento | Publicado por | Consumido por |
|---|---|---|
| `LeituraColetada` | Gateway de Medidores | Ingestão, Alertas, Otimização |
| `AlertaGerado` | Alertas | Notificação, Ingestão |
| `ComandoDispositivoEmitido` | Otimização | Gateway de Medidores |
| `ImovelCadastrado` | API | Notificação (contato do responsável) |
| `MedidorCadastrado` | API | Ingestão (RN05), Otimização (carga não essencial) |
| `RegraAlertaDefinida` | API | Alertas |
| `TarifaDefinida` | API | Otimização |

Os eventos são fatos no passado e compartilham o mesmo envelope: `eventId`, `tipo`, `versao`, `ocorridoEm` e `correlationId`.

## 4.4 C3: Componentes do container Alertas

![Diagrama de Componentes de Alertas](arquitetura/img/c3-componentes-alertas.png)

Detalhamos o container **Alertas** porque ele é o núcleo do fluxo principal (FP-01) e aplica a Clean Architecture completa (seção 3.3).

| Componente | Camada | Responsabilidade | Lê/grava |
|---|---|---|---|
| Consumidor de Leituras | Adaptador de entrada | Recebe `LeituraColetada` e chama `AvaliarLeitura` | Nenhum |
| Consumidor de Regras | Adaptador de entrada | Recebe `RegraAlertaDefinida` e chama `SincronizarRegra` | Nenhum |
| AvaliarLeitura | Caso de uso | Busca as regras do medidor, pede a decisão ao domínio, registra e publica | Via portas |
| SincronizarRegra | Caso de uso | Mantém a cópia local das regras | Via portas |
| Domínio de Alertas | Domínio | `RegraDeAlerta` (RN01), `PoliticaDeRepeticao` (RN03), `EstadoDaRegra`, `Alerta` | Nenhum (puro) |
| Repositório de Regras | Adaptador de saída | Porta `RepositorioDeRegras` | Banco de Alertas |
| Repositório de Alertas | Adaptador de saída | Porta `RepositorioDeAlertas` (estado e alerta na mesma transação) | Banco de Alertas |
| Registro de Eventos Processados | Adaptador de saída | Idempotência (RN04) | Banco de Alertas |
| Publicador de Alertas | Adaptador de saída | Porta `PublicadorDeAlertas`: publica `AlertaGerado` com o `correlationId` da leitura | Broker |

As dependências seguem a regra da Clean Architecture: os adaptadores de entrada chamam os casos de uso, os casos de uso usam o domínio e as portas, e os adaptadores de saída implementam as portas. O comando `npm run arquitetura` (dependency-cruiser) verifica essa regra no código.

## 4.5 C4: Código do caso de uso AvaliarLeitura

![Diagrama de Código de AvaliarLeitura](arquitetura/img/codigo-alertas.png)

O diagrama de classes mostra:

- **Domínio** (`src/dominio`): `Leitura`, `RegraDeAlerta.violadaPor()` (RN01), `EstadoDaRegra`, `PoliticaDeRepeticao.decidir()` → `Decisao` (RN03) e `Alerta.gerar()`.
- **Aplicação** (`src/aplicacao`): `AvaliarLeitura.executar(leitura, correlationId)`, que depende só das portas e do domínio.
- **Portas** (`src/aplicacao/portas`): `RepositorioDeRegras`, `RepositorioDeAlertas`, `PublicadorDeAlertas`, `Relogio`.
- **Adaptadores** (`src/adaptadores`): `tratarLeituraColetada` na entrada; `RepositorioDeRegrasPostgres`, `RepositorioDeAlertasPostgres`, `PublicadorDeAlertasRabbitMQ` e `RelogioDoSistema` na saída.

O que `executar` faz:

1. Busca as regras ativas do medidor.
2. Para cada regra, verifica se a leitura viola o limite (`regra.violadaPor(leitura)`) e pede a decisão à política (`politica.decidir(estado, violou, agora)`).
3. Se a decisão for alertar, gera o `Alerta`, grava o novo estado junto com o alerta e publica `AlertaGerado`. Caso contrário, grava só o novo estado.

**Invariantes**
- O domínio não faz I/O.
- O tempo vem da porta `Relogio`, então os testes controlam o tempo.
- Uma leitura repetida (mesmo `eventId`) nunca gera dois alertas (RN04).

Os nomes do diagrama são os mesmos usados no código em `services/alertas/src`, para manter documentação e implementação em conformidade.

## 4.6 Diagrama × implementação parcial

| No diagrama | Na implementação parcial (`docker compose`) |
|---|---|
| Medidores Inteligentes + Gateway de Medidores (MQTT/TLS) | **Simulador de Medidores**, que publica `LeituraColetada` direto no broker e (extra) reage a `ComandoDispositivoEmitido` |
| Provedor de E-mail (SMTP/TLS) | **Mailpit**, um SMTP de teste com caixa de entrada em `localhost:8025` |
| Aplicação Web + login com JWT | Sem interface e sem autenticação: chamadas diretas à API REST |
| Contato do responsável vindo de `ImovelCadastrado` | Um destinatário fixo, configurado em variável de ambiente |
| Um banco por serviço | Uma instância PostgreSQL com **um schema por serviço** |
| Banco de Histórico com TimescaleDB | PostgreSQL comum |
| Todos os eventos de cadastro | Só `RegraAlertaDefinida` |
| Conexões com TLS | Conexões sem TLS na rede local do Docker Compose |

Não muda entre o diagrama e a implementação:
- os containers de negócio: API, Ingestão, Alertas, Notificação e Otimização;
- o RabbitMQ, com as filas e DLQs;
- os nomes dos eventos;
- toda a estrutura interna de Alertas (C3 e C4).

## 4.7 Decisões de arquitetura

| Questão | Decisão | Motivo |
|---|---|---|
| Como Alertas conhece as regras? | A API publica `RegraAlertaDefinida`, e Alertas mantém uma cópia local | Alertas continua funcionando mesmo com a API fora do ar, sem chamada síncrona entre serviços |
| Como os dispositivos entram no sistema? | Pelo **Gateway de Medidores**, e não direto no broker | Autentica cada medidor e não expõe o broker interno a dispositivos externos |
| Onde ficam os dados? | Um banco por serviço | Cada serviço é dono dos seus dados; os dados de outro serviço chegam por eventos |
| Quem guarda o histórico para as consultas? | A **Ingestão** grava leituras e alertas no Banco de Histórico | Um único lugar otimizado para consultas por período |
| Como a API consulta o histórico? | Lê o Banco de Histórico, **somente leitura** | Separação simples entre escrita (Ingestão) e consulta (API), no estilo CQRS, sem duplicar séries temporais |
| O que fazer com mensagens que falham sempre? | Uma DLQ por fila, após 5 tentativas | Uma mensagem com problema não trava a fila nem se perde |

## 4.8 Como ver e editar os diagramas

Os comandos para abrir o Structurizr, validar o DSL, gerar a imagem do PlantUML e atualizar as imagens estão no [`arquitetura/README.md`](arquitetura/README.md).

Em resumo, dentro de `docs/arquitetura`:

```bash
# Structurizr em http://localhost:8080 (C1, C2, C3 e FP-01)
docker run -it --rm -p 8080:8080 -v "$PWD:/usr/local/structurizr" structurizr/structurizr local

# PlantUML: gera img/codigo-alertas.png (C4)
docker run --rm -v "$PWD:/data" plantuml/plantuml -tpng -o img /data/codigo-alertas.puml
```

O diagrama de código (C4) aparece no Structurizr como imagem e não pode ser editado na tela: a edição é feita no `codigo-alertas.puml`.
