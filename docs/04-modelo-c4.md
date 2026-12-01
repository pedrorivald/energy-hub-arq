# 4. Modelo C4

Os diagramas seguem o modelo C4 nos quatro níveis: Contexto, Containers, Componentes e Código. Há também uma visão dinâmica do fluxo principal.

| Nível | Pergunta que responde | Arquivo-fonte | Imagem |
|---|---|---|---|
| C1 Contexto | O que é o sistema e quem o usa? | [`workspace.dsl`](arquitetura/workspace.dsl), visão `C1-Contexto` | [c1-contexto.png](arquitetura/img/c1-contexto.png) |
| C2 Containers | Quais são as partes executáveis do sistema? | [`workspace.dsl`](arquitetura/workspace.dsl), visão `C2-Containers` | [c2-containers.png](arquitetura/img/c2-containers.png) |
| C3 Componentes | Como cada container é estruturado internamente? | [`workspace.dsl`](arquitetura/workspace.dsl), visões `C3-Componentes-*` (uma por container) | 7 imagens `c3-componentes-*.png` (seção 4.4) |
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

## 4.4 C3: Componentes

Há um diagrama de componentes para cada container que tem código nosso. O Broker e os bancos não têm, porque são produtos prontos (RabbitMQ e PostgreSQL).

Todos os serviços seguem a mesma organização (seção 3.3):

- **adaptadores de entrada** recebem a requisição HTTP ou a mensagem do broker;
- **casos de uso** coordenam o trabalho e dependem só de portas (interfaces);
- **adaptadores de saída** implementam as portas sobre o banco, o broker, o SMTP ou o MQTT.

Alertas e Otimização têm regra de negócio relevante e por isso também têm um componente de **domínio** puro. Os demais usam a versão simplificada, sem domínio. Os consumidores de eventos usam um **Registro de Eventos Processados** para ignorar mensagens repetidas (RN04).

O comando `npm run arquitetura` (dependency-cruiser) verifica no código as regras de dependência entre essas camadas.

### 4.4.1 Aplicação Web

![Componentes da Aplicação Web](arquitetura/img/c3-componentes-web.png)

| Componente | Responsabilidade |
|---|---|
| Tela de Login | Envia usuário e senha à API e guarda o token JWT da sessão |
| Telas de Cadastro | Imóveis, medidores (carga essencial ou não), regras de alerta (W ou kWh por dia) e tarifas |
| Telas de Consulta | Gráficos de consumo (kWh) e potência (W) por período; histórico de alertas |
| Cliente da API | Chamadas HTTP à API com o token JWT |

### 4.4.2 API de Gestão e Consulta

![Componentes da API](arquitetura/img/c3-componentes-api.png)

| Componente | Camada | Responsabilidade | Lê/grava |
|---|---|---|---|
| Autenticação | Adaptador de entrada | Login (emite o JWT) e verificação do token em cada requisição | Nenhum |
| Rotas de Gestão | Adaptador de entrada | Endpoints de cadastro (RF01, RF02, RF06, RF10, RF11) | Nenhum |
| Rotas de Consulta | Adaptador de entrada | Endpoints de consumo e alertas (RF05, RF09) | Nenhum |
| Casos de Uso de Gestão | Caso de uso | `Entrar`, `CadastrarImovel`, `CadastrarMedidor`, `DefinirRegraDeAlerta`, `DefinirTarifa`: validam, gravam e publicam o evento | Via portas |
| Casos de Uso de Consulta | Caso de uso | `ConsultarConsumo` (diferença da energia acumulada) e `ConsultarAlertas`, só para imóveis do usuário | Via portas |
| Repositório de Cadastros | Adaptador de saída | Porta `RepositorioDeCadastros` | Banco de Cadastros |
| Leitor do Histórico | Adaptador de saída | Porta `LeitorDoHistorico`, somente leitura | Banco de Histórico |
| Publicador de Cadastros | Adaptador de saída | Porta `PublicadorDeCadastros`: `ImovelCadastrado`, `MedidorCadastrado`, `RegraAlertaDefinida`, `TarifaDefinida` | Broker |

### 4.4.3 Gateway de Medidores

![Componentes do Gateway de Medidores](arquitetura/img/c3-componentes-gateway.png)

| Componente | Camada | Responsabilidade | Lê/grava |
|---|---|---|---|
| Receptor de Leituras | Adaptador de entrada | Recebe as mensagens MQTT dos medidores, autenticados por certificado (mTLS) | Nenhum |
| Consumidor de Comandos | Adaptador de entrada | Recebe `ComandoDispositivoEmitido` | Nenhum |
| ColetarLeitura | Caso de uso | Valida a mensagem e a converte em `LeituraColetada` | Via portas |
| EncaminharComando | Caso de uso | Converte o comando para o formato do dispositivo | Via portas |
| Publicador de Leituras | Adaptador de saída | Porta `PublicadorDeLeituras` | Broker |
| Enviador de Comandos | Adaptador de saída | Porta `EnviadorDeComandos`: publica no tópico MQTT do medidor | Medidores |

O Gateway não tem banco: ele só traduz entre MQTT e o broker interno.

### 4.4.4 Ingestão

![Componentes da Ingestão](arquitetura/img/c3-componentes-ingestao.png)

| Componente | Camada | Responsabilidade | Lê/grava |
|---|---|---|---|
| Consumidor de Leituras | Adaptador de entrada | Recebe `LeituraColetada` e chama `RegistrarLeitura` | Nenhum |
| Consumidor de Alertas | Adaptador de entrada | Recebe `AlertaGerado` e chama `RegistrarAlerta` | Nenhum |
| Consumidor de Medidores | Adaptador de entrada | Recebe `MedidorCadastrado` e chama `SincronizarMedidor` | Nenhum |
| RegistrarLeitura | Caso de uso | Descarta e registra em log a leitura de medidor não cadastrado (RN05); senão, grava a leitura | Via portas |
| RegistrarAlerta | Caso de uso | Grava o alerta no histórico (RF09) | Via portas |
| SincronizarMedidor | Caso de uso | Mantém a lista local de medidores cadastrados e ativos | Via portas |
| Repositório de Medidores | Adaptador de saída | Porta `RepositorioDeMedidores` | Banco de Histórico |
| Repositório do Histórico | Adaptador de saída | Porta `RepositorioDoHistorico`: leituras e alertas | Banco de Histórico |
| Registro de Eventos Processados | Adaptador de saída | Idempotência (RN04) | Banco de Histórico |

### 4.4.5 Alertas

![Componentes de Alertas](arquitetura/img/c3-componentes-alertas.png)

Alertas é o núcleo do fluxo principal (FP-01) e aplica a Clean Architecture completa. Por isso é o container detalhado também no nível de Código (4.5).

| Componente | Camada | Responsabilidade | Lê/grava |
|---|---|---|---|
| Consumidor de Leituras | Adaptador de entrada | Recebe `LeituraColetada` e chama `AvaliarLeitura` | Nenhum |
| Consumidor de Regras | Adaptador de entrada | Recebe `RegraAlertaDefinida` e chama `SincronizarRegra` | Nenhum |
| AvaliarLeitura | Caso de uso | Busca as regras do medidor, pede a decisão ao domínio, registra e publica | Via portas |
| SincronizarRegra | Caso de uso | Mantém a cópia local das regras | Via portas |
| Domínio de Alertas | Domínio | `RegraDeAlerta` (RN01, RN07), `PoliticaDeRepeticao` (RN03, RN07), `EstadoDaRegra`, `Alerta` | Nenhum (puro) |
| Repositório de Regras | Adaptador de saída | Porta `RepositorioDeRegras` | Banco de Alertas |
| Repositório de Alertas | Adaptador de saída | Porta `RepositorioDeAlertas` (estado e alerta na mesma transação) | Banco de Alertas |
| Registro de Eventos Processados | Adaptador de saída | Idempotência (RN04) | Banco de Alertas |
| Publicador de Alertas | Adaptador de saída | Porta `PublicadorDeAlertas`: publica `AlertaGerado` com o `correlationId` da leitura | Broker |

### 4.4.6 Notificação

![Componentes da Notificação](arquitetura/img/c3-componentes-notificacao.png)

| Componente | Camada | Responsabilidade | Lê/grava |
|---|---|---|---|
| Consumidor de Alertas | Adaptador de entrada | Recebe `AlertaGerado` e chama `NotificarAlerta` | Nenhum |
| Consumidor de Imóveis | Adaptador de entrada | Recebe `ImovelCadastrado` e chama `SincronizarContato` | Nenhum |
| NotificarAlerta | Caso de uso | Busca o contato do imóvel do alerta, monta o e-mail (valor medido e limite, em W ou kWh) e envia uma única vez | Via portas |
| SincronizarContato | Caso de uso | Mantém o nome e o e-mail do responsável de cada imóvel | Via portas |
| Repositório de Contatos | Adaptador de saída | Porta `RepositorioDeContatos` | Banco de Notificação |
| Repositório de Envios | Adaptador de saída | Porta `RepositorioDeEnvios`: registra cada e-mail enviado | Banco de Notificação |
| Registro de Eventos Processados | Adaptador de saída | Idempotência (RN04) | Banco de Notificação |
| Enviador de E-mail | Adaptador de saída | Porta `EnviadorDeEmail` sobre SMTP | Provedor de E-mail |

O `AlertaGerado` traz o `imovelId`, então a Notificação acha o responsável sem consultar outro serviço.

### 4.4.7 Otimização

![Componentes da Otimização](arquitetura/img/c3-componentes-otimizacao.png)

| Componente | Camada | Responsabilidade | Lê/grava |
|---|---|---|---|
| Consumidor de Leituras | Adaptador de entrada | Recebe `LeituraColetada` e chama `OtimizarConsumo` | Nenhum |
| Consumidor de Cadastros | Adaptador de entrada | Recebe `MedidorCadastrado` e `TarifaDefinida` e chama `SincronizarCadastro` | Nenhum |
| OtimizarConsumo | Caso de uso | Busca carga e tarifa do medidor, pede a decisão ao domínio, registra e publica o comando | Via portas |
| SincronizarCadastro | Caso de uso | Mantém a cópia local das cargas e das tarifas | Via portas |
| Domínio de Otimização | Domínio | `HorarioDePonta`, `Carga`, `PoliticaDeOtimizacao` (RN06), sem repetir comando no mesmo horário de ponta | Nenhum (puro) |
| Repositório de Cargas e Tarifas | Adaptador de saída | Porta `RepositorioDeCargas` | Banco de Otimização |
| Repositório de Comandos | Adaptador de saída | Porta `RepositorioDeComandos` | Banco de Otimização |
| Registro de Eventos Processados | Adaptador de saída | Idempotência (RN04) | Banco de Otimização |
| Publicador de Comandos | Adaptador de saída | Porta `PublicadorDeComandos`: publica `ComandoDispositivoEmitido` | Broker |

## 4.5 C4: Código do caso de uso AvaliarLeitura

![Diagrama de Código de AvaliarLeitura](arquitetura/img/codigo-alertas.png)

O diagrama de classes mostra:

- **Domínio** (`src/dominio`): `Leitura`, `TipoDeRegra`, `RegraDeAlerta.violadaPor()` (RN01, RN07), `EstadoDaRegra`, `PoliticaDeRepeticao.decidir()` → `Decisao` (RN03, RN07) e `Alerta.gerar()`.
- **Aplicação** (`src/aplicacao`): `AvaliarLeitura.executar(leitura, correlationId)`, que depende só das portas e do domínio.
- **Portas** (`src/aplicacao/portas`): `RepositorioDeRegras`, `RepositorioDeAlertas`, `PublicadorDeAlertas`, `Relogio`.
- **Adaptadores** (`src/adaptadores`): `tratarLeituraColetada` na entrada; `RepositorioDeRegrasPostgres`, `RepositorioDeAlertasPostgres`, `PublicadorDeAlertasRabbitMQ` e `RelogioDoSistema` na saída.

O que `executar` faz:

1. Busca as regras ativas do medidor.
2. Para cada regra, atualiza o estado para o dia da leitura (`estado.noDia(relogio.diaDe(leitura.medidoEm), leitura)`). Na primeira leitura de um dia novo, o estado guarda a energia acumulada dessa leitura como início do dia.
3. Verifica se a leitura viola o limite (`regra.violadaPor(leitura, estado)`) e pede a decisão à política (`politica.decidir(regra, estado, violou, agora)`).
4. Se a decisão for alertar, gera o `Alerta`, publica `AlertaGerado` e grava o novo estado junto com o alerta. Caso contrário, grava só o novo estado. O `alertaId` vem da regra e da leitura: se a gravação falhar depois da publicação, a nova tentativa publica o mesmo `alertaId`, que Ingestão e Notificação ignoram. Gravar antes de publicar perderia o alerta, porque a nova tentativa acharia a regra já alertada.

Há dois tipos de regra (`TipoDeRegra`):

| Tipo | Requisito | Viola quando | Repetição |
|---|---|---|---|
| `POTENCIA` | RF06, RN01 | `potenciaW` da leitura > limite (W) | Espera de 5 min ou volta ao normal (RN03) |
| `CONSUMO_DIARIO` | RF10, RN07 | consumo do dia (`estado.consumoDoDiaKwh(leitura)`) > limite (kWh) | No máximo um alerta por dia (RN07) |

**Invariantes**
- O domínio não faz I/O.
- O tempo e o dia (no fuso configurado) vêm da porta `Relogio`, então os testes controlam o tempo.
- Uma leitura repetida (mesmo `eventId`) nunca gera dois alertas (RN04).

Os nomes do diagrama são os mesmos usados no código em `services/alertas/src`, para manter documentação e implementação em conformidade.

## 4.6 Diagrama × implementação parcial

| No diagrama | Na implementação parcial (`docker compose`) |
|---|---|
| Medidores Inteligentes + Gateway de Medidores (MQTT/TLS) | **Simulador de Medidores**, que publica `LeituraColetada` direto no broker. Os IDs dos medidores simulados precisam estar cadastrados na API (RN05) |
| Provedor de E-mail (SMTP/TLS) | **Mailpit**, um SMTP de teste com caixa de entrada em `localhost:8025` |
| Aplicação Web + login com JWT | Sem interface e sem autenticação: chamadas diretas à API REST |
| Contato do responsável vindo de `ImovelCadastrado` | Um destinatário fixo, configurado em variável de ambiente |
| Um banco por serviço | Uma instância PostgreSQL com **um schema por serviço** |
| Banco de Histórico com TimescaleDB | PostgreSQL comum |
| Todos os eventos de cadastro | Só `MedidorCadastrado` e `RegraAlertaDefinida` |
| Otimização (RF11 a RF13), `TarifaDefinida` e `ComandoDispositivoEmitido` | **Fora da implementação parcial**. Existe só o esqueleto do serviço, que não sobe por padrão |
| Dia do consumo diário no fuso do imóvel | Um fuso único, configurado em Alertas (`ALERTAS_FUSO_HORARIO`, padrão `America/Sao_Paulo`) |
| Conexões com TLS | Conexões sem TLS na rede local do Docker Compose |

Não muda entre o diagrama e a implementação:
- os containers de negócio da parcial: API, Ingestão, Alertas e Notificação;
- o RabbitMQ, com as filas e DLQs;
- os nomes dos eventos;
- a estrutura interna dos serviços implementados (C3) e de Alertas também no nível de Código (C4).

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
# Structurizr em http://localhost:8080 (C1, C2, os sete C3 e FP-01)
docker run -it --rm -p 8080:8080 -v "$PWD:/usr/local/structurizr" structurizr/structurizr local

# PlantUML: gera img/codigo-alertas.png (C4)
docker run --rm -v "$PWD:/data" plantuml/plantuml -tpng -o img /data/codigo-alertas.puml
```

O diagrama de código (C4) aparece no Structurizr como imagem e não pode ser editado na tela: a edição é feita no `codigo-alertas.puml`.
