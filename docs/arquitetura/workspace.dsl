/*
 * EnergyHub: modelo C4 (Structurizr DSL)
 *
 * Os diagramas descrevem o sistema no "mundo ideal", operando de verdade: medidores reais
 * (MQTT/TLS), provedor de e-mail real, aplicação web com autenticação e um banco por serviço.
 * As simplificações da implementação parcial (simulador, Mailpit, sem UI/autenticação...)
 * estão mapeadas em ../04-modelo-c4.md, seção 4.6.
 *
 * Visões: C1 Contexto · C2 Container · C3 Componentes (um por container) · C4 Código (AvaliarLeitura)
 *         + dinâmica do FP-01 (complementar)
 */
workspace "EnergyHub" "Plataforma de monitoramento e otimização de energia para residências e prédios inteligentes (Smart Grid)." {

    model {

        # ------------------------------------------------------------------ Pessoas
        morador = person "Morador / Gestor do Imóvel" "Pessoa responsável por uma residência ou prédio. Cadastra imóveis, medidores, regras e tarifas; acompanha consumo e alertas."

        # ------------------------------------------------------------------ Sistemas externos
        medidores = softwareSystem "Medidores Inteligentes" "Medidores e dispositivos instalados nos imóveis. Medem o consumo, enviam leituras periódicas e executam comandos de controle (desligar/reduzir carga)." "Externo"
        provedorEmail = softwareSystem "Provedor de E-mail" "Serviço de e-mail transacional (ex.: Amazon SES) que entrega as notificações aos usuários." "Externo"

        # ------------------------------------------------------------------ Sistema em construção
        energyhub = softwareSystem "EnergyHub" "Recebe leituras de consumo, detecta consumo anormal, notifica o responsável e otimiza o consumo no horário de ponta." {

            webapp = container "Aplicação Web" "Interface para cadastrar imóveis, medidores, regras de alerta e tarifas e para consultar consumo e alertas." "TypeScript, React (SPA)" "Navegador" {

                webLogin = component "Tela de Login" "Envia usuário e senha à API e guarda o token JWT da sessão." "Componente React"
                webCadastros = component "Telas de Cadastro" "Formulários de imóveis, medidores (carga essencial ou não), regras de alerta (W ou kWh por dia) e tarifas." "Componentes React"
                webConsultas = component "Telas de Consulta" "Gráficos de consumo por período (kWh) e potência (W) e lista do histórico de alertas." "Componentes React"
                webClienteApi = component "Cliente da API" "Faz as chamadas HTTP à API e envia o token JWT em cada requisição." "TypeScript, fetch"
            }

            api = container "API de Gestão e Consulta" "Autentica usuários (JWT), mantém os cadastros, publica eventos de cadastro e responde às consultas de consumo e alertas." "Node.js, TypeScript, REST" {

                apiAutenticacao = component "Autenticação" "Rota de login, que emite o token JWT, e verificação do token em cada requisição antes de repassá-la às rotas." "Adaptador de entrada, middleware HTTP"
                apiRotasGestao = component "Rotas de Gestão" "Endpoints REST de imóveis, medidores, regras de alerta e tarifas (RF01, RF02, RF06, RF10, RF11)." "Adaptador de entrada, REST"
                apiRotasConsulta = component "Rotas de Consulta" "Endpoints REST de consumo por período e histórico de alertas (RF05, RF09)." "Adaptador de entrada, REST"

                apiCasosGestao = component "Casos de Uso de Gestão" "Entrar, CadastrarImovel, CadastrarMedidor, DefinirRegraDeAlerta e DefinirTarifa: validam os dados (RN02, limite maior que zero), gravam o cadastro e publicam o evento correspondente." "Casos de uso, TypeScript"
                apiCasosConsulta = component "Casos de Uso de Consulta" "ConsultarConsumo (diferença da energia acumulada no período) e ConsultarAlertas, só para imóveis do usuário." "Casos de uso, TypeScript"

                apiRepoCadastros = component "Repositório de Cadastros" "Implementa a porta RepositorioDeCadastros: usuários, imóveis, medidores, regras e tarifas." "Adaptador de saída, PostgreSQL (pg)"
                apiLeitorHistorico = component "Leitor do Histórico" "Implementa a porta LeitorDoHistorico com consultas somente leitura de leituras e alertas." "Adaptador de saída, PostgreSQL (pg)"
                apiPublicador = component "Publicador de Cadastros" "Implementa a porta PublicadorDeCadastros: publica ImovelCadastrado, MedidorCadastrado, RegraAlertaDefinida e TarifaDefinida com confirmação do broker." "Adaptador de saída, @energyhub/mensageria"
            }

            gateway = container "Gateway de Medidores" "Porta de entrada dos dispositivos: autentica cada medidor (certificado mTLS), valida e converte as leituras em LeituraColetada e entrega comandos aos dispositivos." "Node.js, TypeScript, MQTT" {

                gwReceptor = component "Receptor de Leituras" "Recebe as mensagens MQTT dos medidores, em conexão autenticada por certificado (mTLS), e aciona ColetarLeitura." "Adaptador de entrada, MQTT"
                gwConsumidorComandos = component "Consumidor de Comandos" "Recebe ComandoDispositivoEmitido da fila gateway.comando-dispositivo-emitido e aciona EncaminharComando." "Adaptador de entrada, @energyhub/mensageria"

                gwColetarLeitura = component "ColetarLeitura" "Caso de uso: valida a mensagem do medidor e a converte em LeituraColetada (potência em W, energia acumulada em kWh)." "Caso de uso, TypeScript"
                gwEncaminharComando = component "EncaminharComando" "Caso de uso: converte o comando para o formato do dispositivo e o envia ao medidor de destino." "Caso de uso, TypeScript"

                gwPublicador = component "Publicador de Leituras" "Implementa a porta PublicadorDeLeituras: publica LeituraColetada com confirmação do broker." "Adaptador de saída, @energyhub/mensageria"
                gwEnviador = component "Enviador de Comandos" "Implementa a porta EnviadorDeComandos: publica o comando no tópico MQTT do medidor." "Adaptador de saída, MQTT"
            }

            broker = container "Broker de Eventos" "Exchange de tópicos energyhub.eventos com uma fila durável por consumidor e uma DLQ por fila. Desacopla produtores e consumidores." "RabbitMQ" "Broker"

            ingestao = container "Ingestão" "Persiste leituras e alertas no histórico de consulta, uma única vez por evento (RN04), e descarta leituras de medidor não cadastrado (RN05)." "Node.js, TypeScript" {

                ingConsumidorLeituras = component "Consumidor de Leituras" "Recebe LeituraColetada da fila ingestao.leitura-coletada e aciona RegistrarLeitura." "Adaptador de entrada, @energyhub/mensageria"
                ingConsumidorAlertas = component "Consumidor de Alertas" "Recebe AlertaGerado da fila ingestao.alerta-gerado e aciona RegistrarAlerta." "Adaptador de entrada, @energyhub/mensageria"
                ingConsumidorMedidores = component "Consumidor de Medidores" "Recebe MedidorCadastrado da fila ingestao.medidor-cadastrado e aciona SincronizarMedidor." "Adaptador de entrada, @energyhub/mensageria"

                ingRegistrarLeitura = component "RegistrarLeitura" "Caso de uso: descarta e registra em log a leitura de medidor não cadastrado (RN05); senão, grava a leitura no histórico." "Caso de uso, TypeScript"
                ingRegistrarAlerta = component "RegistrarAlerta" "Caso de uso: grava o alerta no histórico de alertas (RF09)." "Caso de uso, TypeScript"
                ingSincronizarMedidor = component "SincronizarMedidor" "Caso de uso: mantém a lista local de medidores cadastrados e ativos." "Caso de uso, TypeScript"

                ingRepoMedidores = component "Repositório de Medidores" "Implementa a porta RepositorioDeMedidores sobre o banco do serviço." "Adaptador de saída, PostgreSQL (pg)"
                ingRepoHistorico = component "Repositório do Histórico" "Implementa a porta RepositorioDoHistorico: grava leituras (série temporal) e alertas." "Adaptador de saída, PostgreSQL (pg)"
                ingRegistroEventos = component "Registro de Eventos Processados" "Implementa RegistroDeEventosProcessados para ignorar eventos repetidos (RN04)." "Adaptador de saída, PostgreSQL (pg)"
            }

            alertas = container "Alertas" "Avalia cada leitura contra as regras do medidor (RN01, RN03) e publica AlertaGerado. Clean Architecture completa." "Node.js, TypeScript" {

                consumidorLeituras = component "Consumidor de Leituras" "Recebe LeituraColetada da fila alertas.leitura-coletada, já validada pelo contrato e deduplicada, e aciona o caso de uso AvaliarLeitura." "Adaptador de entrada, @energyhub/mensageria"
                consumidorRegras = component "Consumidor de Regras" "Recebe RegraAlertaDefinida da fila alertas.regra-alerta-definida e aciona o caso de uso SincronizarRegra." "Adaptador de entrada, @energyhub/mensageria"

                avaliarLeitura = component "AvaliarLeitura" "Caso de uso: busca as regras ativas do medidor, pede ao domínio a decisão de alertar, registra estado e alerta e publica AlertaGerado." "Caso de uso, TypeScript"
                sincronizarRegra = component "SincronizarRegra" "Caso de uso: cria, altera ou desativa a cópia local de uma regra de alerta definida na API." "Caso de uso, TypeScript"

                dominio = component "Domínio de Alertas" "Regras de negócio puras: RegraDeAlerta (RN01, RN07), PoliticaDeRepeticao (RN03, RN07), EstadoDaRegra e Alerta. Não depende de broker, banco nem HTTP." "Domínio, TypeScript puro"

                repoRegras = component "Repositório de Regras" "Implementa a porta RepositorioDeRegras sobre o banco do serviço." "Adaptador de saída, PostgreSQL (pg)"
                repoAlertas = component "Repositório de Alertas" "Implementa a porta RepositorioDeAlertas: grava o estado da regra (inclui o início do dia, RF10) e o alerta na mesma transação." "Adaptador de saída, PostgreSQL (pg)"
                registroEventos = component "Registro de Eventos Processados" "Implementa RegistroDeEventosProcessados para ignorar eventos repetidos (RN04)." "Adaptador de saída, PostgreSQL (pg)"
                publicador = component "Publicador de Alertas" "Implementa a porta PublicadorDeAlertas: monta AlertaGerado propagando o correlationId da leitura e publica com confirmação do broker." "Adaptador de saída, @energyhub/mensageria"
            }

            notificacao = container "Notificação" "Envia e-mail ao responsável do imóvel quando um alerta é gerado." "Node.js, TypeScript" {

                notConsumidorAlertas = component "Consumidor de Alertas" "Recebe AlertaGerado da fila notificacao.alerta-gerado e aciona NotificarAlerta." "Adaptador de entrada, @energyhub/mensageria"
                notConsumidorImoveis = component "Consumidor de Imóveis" "Recebe ImovelCadastrado da fila notificacao.imovel-cadastrado e aciona SincronizarContato." "Adaptador de entrada, @energyhub/mensageria"

                notNotificarAlerta = component "NotificarAlerta" "Caso de uso: busca o contato do responsável pelo imóvel do alerta, monta o e-mail (valor medido e limite, em W ou kWh) e o envia uma única vez." "Caso de uso, TypeScript"
                notSincronizarContato = component "SincronizarContato" "Caso de uso: mantém o nome e o e-mail do responsável de cada imóvel." "Caso de uso, TypeScript"

                notRepoContatos = component "Repositório de Contatos" "Implementa a porta RepositorioDeContatos sobre o banco do serviço." "Adaptador de saída, PostgreSQL (pg)"
                notRepoEnvios = component "Repositório de Envios" "Implementa a porta RepositorioDeEnvios: registra cada e-mail enviado." "Adaptador de saída, PostgreSQL (pg)"
                notRegistroEventos = component "Registro de Eventos Processados" "Implementa RegistroDeEventosProcessados para ignorar eventos repetidos (RN04)." "Adaptador de saída, PostgreSQL (pg)"
                notEnviador = component "Enviador de E-mail" "Implementa a porta EnviadorDeEmail sobre SMTP." "Adaptador de saída, nodemailer"
            }

            otimizacao = container "Otimização" "No horário de ponta, emite comandos para reduzir cargas não essenciais que passam do limite de ponta (RN06)." "Node.js, TypeScript" {

                otiConsumidorLeituras = component "Consumidor de Leituras" "Recebe LeituraColetada da fila otimizacao.leitura-coletada e aciona OtimizarConsumo." "Adaptador de entrada, @energyhub/mensageria"
                otiConsumidorCadastros = component "Consumidor de Cadastros" "Recebe MedidorCadastrado e TarifaDefinida das filas otimizacao.medidor-cadastrado e otimizacao.tarifa-definida e aciona SincronizarCadastro." "Adaptador de entrada, @energyhub/mensageria"

                otiOtimizarConsumo = component "OtimizarConsumo" "Caso de uso: busca a carga e a tarifa do medidor, pede ao domínio a decisão e, se for o caso, registra e publica ComandoDispositivoEmitido." "Caso de uso, TypeScript"
                otiSincronizarCadastro = component "SincronizarCadastro" "Caso de uso: mantém a cópia local das cargas (essencial ou não) e das tarifas (horário de ponta e limites de ponta)." "Caso de uso, TypeScript"

                otiDominio = component "Domínio de Otimização" "Regras de negócio puras: HorarioDePonta, Carga e PoliticaDeOtimizacao (RN06), que também evita repetir um comando já emitido no mesmo horário de ponta." "Domínio, TypeScript puro"

                otiRepoCargas = component "Repositório de Cargas e Tarifas" "Implementa a porta RepositorioDeCargas sobre o banco do serviço." "Adaptador de saída, PostgreSQL (pg)"
                otiRepoComandos = component "Repositório de Comandos" "Implementa a porta RepositorioDeComandos: registra os comandos emitidos." "Adaptador de saída, PostgreSQL (pg)"
                otiRegistroEventos = component "Registro de Eventos Processados" "Implementa RegistroDeEventosProcessados para ignorar eventos repetidos (RN04)." "Adaptador de saída, PostgreSQL (pg)"
                otiPublicador = component "Publicador de Comandos" "Implementa a porta PublicadorDeComandos: publica ComandoDispositivoEmitido com o correlationId da leitura." "Adaptador de saída, @energyhub/mensageria"
            }

            dbCadastros = container "Banco de Cadastros" "Usuários, imóveis, medidores, regras de alerta e tarifas." "PostgreSQL" "Banco"
            dbHistorico = container "Banco de Histórico" "Séries temporais de leituras, histórico de alertas e lista de medidores cadastrados. Modelo de leitura das consultas." "PostgreSQL + TimescaleDB" "Banco"
            dbAlertas = container "Banco de Alertas" "Cópia local das regras, estado de cada regra (RN03), alertas gerados e eventos processados." "PostgreSQL" "Banco"
            dbNotificacao = container "Banco de Notificação" "Contato do responsável por imóvel, e-mails enviados e eventos processados." "PostgreSQL" "Banco"
            dbOtimizacao = container "Banco de Otimização" "Horário de ponta por imóvel, limite de ponta por medidor, medidores não essenciais, comandos emitidos e eventos processados." "PostgreSQL" "Banco"
        }

        # ------------------------------------------------------------------ C1 Contexto
        morador -> energyhub "Cadastra imóveis, medidores, regras e tarifas; acompanha consumo e alertas" "HTTPS"
        medidores -> energyhub "Envia leituras de consumo" "MQTT/TLS"
        energyhub -> medidores "Envia comandos de controle (desligar/reduzir carga no horário de ponta)" "MQTT/TLS"
        energyhub -> provedorEmail "Envia notificações de alerta usando" "SMTP/TLS"
        provedorEmail -> morador "Entrega e-mails de alerta para" "E-mail"

        # ------------------------------------------------------------------ C2 Containers
        morador -> webapp "Cadastra e consulta usando" "HTTPS"
        webapp -> api "Faz chamadas à API" "JSON/HTTPS"
        api -> dbCadastros "Lê e grava cadastros" "SQL/TLS"
        api -> dbHistorico "Consulta leituras e alertas (somente leitura)" "SQL/TLS"
        api -> broker "Publica eventos de cadastro (ImovelCadastrado, MedidorCadastrado, RegraAlertaDefinida, TarifaDefinida)" "AMQP/TLS"

        medidores -> gateway "Envia leituras de consumo" "MQTT/TLS"
        gateway -> medidores "Envia comandos de controle" "MQTT/TLS"
        gateway -> broker "Publica LeituraColetada" "AMQP/TLS"
        broker -> gateway "Entrega ComandoDispositivoEmitido" "AMQP/TLS"

        broker -> ingestao "Entrega LeituraColetada, AlertaGerado e MedidorCadastrado" "AMQP/TLS"
        ingestao -> dbHistorico "Grava leituras e alertas" "SQL/TLS"

        broker -> alertas "Entrega LeituraColetada e RegraAlertaDefinida" "AMQP/TLS"
        alertas -> broker "Publica AlertaGerado" "AMQP/TLS"
        alertas -> dbAlertas "Lê e grava regras, estados e alertas" "SQL/TLS"

        broker -> notificacao "Entrega AlertaGerado e ImovelCadastrado" "AMQP/TLS"
        notificacao -> dbNotificacao "Lê contatos e registra envios" "SQL/TLS"
        notificacao -> provedorEmail "Envia e-mails de alerta usando" "SMTP/TLS"

        broker -> otimizacao "Entrega LeituraColetada, MedidorCadastrado e TarifaDefinida" "AMQP/TLS"
        otimizacao -> broker "Publica ComandoDispositivoEmitido" "AMQP/TLS"
        otimizacao -> dbOtimizacao "Lê tarifas e medidores; registra comandos" "SQL/TLS"

        # ------------------------------------------------------------------ C3 Componentes da Aplicação Web
        morador -> webLogin "Entra no sistema usando" "HTTPS"
        morador -> webCadastros "Cadastra imóveis, medidores, regras e tarifas usando" "HTTPS"
        morador -> webConsultas "Consulta consumo e alertas usando" "HTTPS"
        webLogin -> webClienteApi "Faz login usando" "Chamada de método"
        webCadastros -> webClienteApi "Envia cadastros usando" "Chamada de método"
        webConsultas -> webClienteApi "Busca consumo e alertas usando" "Chamada de método"
        webClienteApi -> api "Faz chamadas à API" "JSON/HTTPS"

        # ------------------------------------------------------------------ C3 Componentes da API
        webapp -> apiAutenticacao "Faz chamadas à API com o token JWT" "JSON/HTTPS"
        apiAutenticacao -> apiCasosGestao "Confere as credenciais no login (Entrar)" "Chamada de método"
        apiAutenticacao -> apiRotasGestao "Repassa as requisições autenticadas" "Chamada de método"
        apiAutenticacao -> apiRotasConsulta "Repassa as requisições autenticadas" "Chamada de método"
        apiRotasGestao -> apiCasosGestao "Executa" "Chamada de método"
        apiRotasConsulta -> apiCasosConsulta "Executa" "Chamada de método"
        apiCasosGestao -> apiRepoCadastros "Lê e grava cadastros via porta RepositorioDeCadastros" "Chamada de método"
        apiCasosGestao -> apiPublicador "Publica o evento de cadastro via porta PublicadorDeCadastros" "Chamada de método"
        apiCasosConsulta -> apiRepoCadastros "Confere se o imóvel ou medidor é do usuário via porta RepositorioDeCadastros" "Chamada de método"
        apiCasosConsulta -> apiLeitorHistorico "Consulta leituras e alertas via porta LeitorDoHistorico" "Chamada de método"
        apiRepoCadastros -> dbCadastros "Lê e grava cadastros" "SQL/TLS"
        apiLeitorHistorico -> dbHistorico "Consulta leituras e alertas (somente leitura)" "SQL/TLS"
        apiPublicador -> broker "Publica ImovelCadastrado, MedidorCadastrado, RegraAlertaDefinida e TarifaDefinida" "AMQP/TLS"

        # ------------------------------------------------------------------ C3 Componentes do Gateway de Medidores
        medidores -> gwReceptor "Envia leituras de consumo" "MQTT/TLS"
        gwReceptor -> gwColetarLeitura "Executa" "Chamada de método"
        gwColetarLeitura -> gwPublicador "Publica a leitura via porta PublicadorDeLeituras" "Chamada de método"
        gwPublicador -> broker "Publica LeituraColetada" "AMQP/TLS"
        broker -> gwConsumidorComandos "Entrega ComandoDispositivoEmitido" "AMQP/TLS"
        gwConsumidorComandos -> gwEncaminharComando "Executa" "Chamada de método"
        gwEncaminharComando -> gwEnviador "Envia o comando via porta EnviadorDeComandos" "Chamada de método"
        gwEnviador -> medidores "Envia comandos de controle" "MQTT/TLS"

        # ------------------------------------------------------------------ C3 Componentes da Ingestão
        broker -> ingConsumidorLeituras "Entrega LeituraColetada" "AMQP/TLS"
        broker -> ingConsumidorAlertas "Entrega AlertaGerado" "AMQP/TLS"
        broker -> ingConsumidorMedidores "Entrega MedidorCadastrado" "AMQP/TLS"
        ingConsumidorLeituras -> ingRegistroEventos "Ignora eventos já processados usando" "Chamada de método"
        ingConsumidorAlertas -> ingRegistroEventos "Ignora eventos já processados usando" "Chamada de método"
        ingConsumidorMedidores -> ingRegistroEventos "Ignora eventos já processados usando" "Chamada de método"
        ingConsumidorLeituras -> ingRegistrarLeitura "Executa" "Chamada de método"
        ingConsumidorAlertas -> ingRegistrarAlerta "Executa" "Chamada de método"
        ingConsumidorMedidores -> ingSincronizarMedidor "Executa" "Chamada de método"
        ingRegistrarLeitura -> ingRepoMedidores "Verifica se o medidor está cadastrado via porta RepositorioDeMedidores" "Chamada de método"
        ingRegistrarLeitura -> ingRepoHistorico "Grava a leitura via porta RepositorioDoHistorico" "Chamada de método"
        ingRegistrarAlerta -> ingRepoHistorico "Grava o alerta via porta RepositorioDoHistorico" "Chamada de método"
        ingSincronizarMedidor -> ingRepoMedidores "Grava o medidor via porta RepositorioDeMedidores" "Chamada de método"
        ingRepoMedidores -> dbHistorico "Lê e grava medidores cadastrados" "SQL/TLS"
        ingRepoHistorico -> dbHistorico "Grava leituras e alertas" "SQL/TLS"
        ingRegistroEventos -> dbHistorico "Lê e grava eventos processados" "SQL/TLS"

        # ------------------------------------------------------------------ C3 Componentes de Alertas
        broker -> consumidorLeituras "Entrega LeituraColetada" "AMQP/TLS"
        broker -> consumidorRegras "Entrega RegraAlertaDefinida" "AMQP/TLS"

        consumidorLeituras -> registroEventos "Ignora eventos já processados usando" "Chamada de método"
        consumidorRegras -> registroEventos "Ignora eventos já processados usando" "Chamada de método"
        consumidorLeituras -> avaliarLeitura "Executa" "Chamada de método"
        consumidorRegras -> sincronizarRegra "Executa" "Chamada de método"

        avaliarLeitura -> dominio "Avalia as regras e decide se alerta usando" "Chamada de método"
        avaliarLeitura -> repoRegras "Busca regras ativas do medidor via porta RepositorioDeRegras" "Chamada de método"
        avaliarLeitura -> repoAlertas "Lê e grava estado e alerta via porta RepositorioDeAlertas" "Chamada de método"
        avaliarLeitura -> publicador "Publica o alerta via porta PublicadorDeAlertas" "Chamada de método"
        sincronizarRegra -> dominio "Cria e valida RegraDeAlerta usando" "Chamada de método"
        sincronizarRegra -> repoRegras "Grava a regra via porta RepositorioDeRegras" "Chamada de método"

        repoRegras -> dbAlertas "Lê e grava regras" "SQL/TLS"
        repoAlertas -> dbAlertas "Lê e grava estados e alertas" "SQL/TLS"
        registroEventos -> dbAlertas "Lê e grava eventos processados" "SQL/TLS"
        publicador -> broker "Publica AlertaGerado" "AMQP/TLS"

        # ------------------------------------------------------------------ C3 Componentes da Notificação
        broker -> notConsumidorAlertas "Entrega AlertaGerado" "AMQP/TLS"
        broker -> notConsumidorImoveis "Entrega ImovelCadastrado" "AMQP/TLS"
        notConsumidorAlertas -> notRegistroEventos "Ignora eventos já processados usando" "Chamada de método"
        notConsumidorImoveis -> notRegistroEventos "Ignora eventos já processados usando" "Chamada de método"
        notConsumidorAlertas -> notNotificarAlerta "Executa" "Chamada de método"
        notConsumidorImoveis -> notSincronizarContato "Executa" "Chamada de método"
        notNotificarAlerta -> notRepoContatos "Busca o contato do imóvel via porta RepositorioDeContatos" "Chamada de método"
        notNotificarAlerta -> notEnviador "Envia o e-mail via porta EnviadorDeEmail" "Chamada de método"
        notNotificarAlerta -> notRepoEnvios "Registra o envio via porta RepositorioDeEnvios" "Chamada de método"
        notSincronizarContato -> notRepoContatos "Grava o contato via porta RepositorioDeContatos" "Chamada de método"
        notRepoContatos -> dbNotificacao "Lê e grava contatos" "SQL/TLS"
        notRepoEnvios -> dbNotificacao "Grava os envios" "SQL/TLS"
        notRegistroEventos -> dbNotificacao "Lê e grava eventos processados" "SQL/TLS"
        notEnviador -> provedorEmail "Envia e-mails de alerta usando" "SMTP/TLS"

        # ------------------------------------------------------------------ C3 Componentes da Otimização
        broker -> otiConsumidorLeituras "Entrega LeituraColetada" "AMQP/TLS"
        broker -> otiConsumidorCadastros "Entrega MedidorCadastrado e TarifaDefinida" "AMQP/TLS"
        otiConsumidorLeituras -> otiRegistroEventos "Ignora eventos já processados usando" "Chamada de método"
        otiConsumidorCadastros -> otiRegistroEventos "Ignora eventos já processados usando" "Chamada de método"
        otiConsumidorLeituras -> otiOtimizarConsumo "Executa" "Chamada de método"
        otiConsumidorCadastros -> otiSincronizarCadastro "Executa" "Chamada de método"
        otiOtimizarConsumo -> otiDominio "Decide se emite comando usando" "Chamada de método"
        otiOtimizarConsumo -> otiRepoCargas "Busca carga e tarifa do medidor via porta RepositorioDeCargas" "Chamada de método"
        otiOtimizarConsumo -> otiRepoComandos "Lê e registra comandos via porta RepositorioDeComandos" "Chamada de método"
        otiOtimizarConsumo -> otiPublicador "Publica o comando via porta PublicadorDeComandos" "Chamada de método"
        otiSincronizarCadastro -> otiDominio "Cria e valida Carga e HorarioDePonta usando" "Chamada de método"
        otiSincronizarCadastro -> otiRepoCargas "Grava cargas e tarifas via porta RepositorioDeCargas" "Chamada de método"
        otiRepoCargas -> dbOtimizacao "Lê e grava cargas e tarifas" "SQL/TLS"
        otiRepoComandos -> dbOtimizacao "Lê e grava comandos" "SQL/TLS"
        otiRegistroEventos -> dbOtimizacao "Lê e grava eventos processados" "SQL/TLS"
        otiPublicador -> broker "Publica ComandoDispositivoEmitido" "AMQP/TLS"
    }

    configuration {
        scope softwaresystem
    }

    views {

        systemContext energyhub "C1-Contexto" {
            title "[C1] Diagrama de Contexto: EnergyHub"
            include *
            autolayout lr
        }

        container energyhub "C2-Containers" {
            title "[C2] Diagrama de Containers: EnergyHub"
            include *
            autolayout tb 300 150
        }

        component webapp "C3-Componentes-Web" {
            title "[C3] Diagrama de Componentes: EnergyHub, container Aplicação Web"
            include *
            autolayout tb 300 150
        }

        component api "C3-Componentes-API" {
            title "[C3] Diagrama de Componentes: EnergyHub, container API de Gestão e Consulta"
            include *
            autolayout tb 300 150
        }

        component gateway "C3-Componentes-Gateway" {
            title "[C3] Diagrama de Componentes: EnergyHub, container Gateway de Medidores"
            include *
            autolayout tb 300 150
        }

        component ingestao "C3-Componentes-Ingestao" {
            title "[C3] Diagrama de Componentes: EnergyHub, container Ingestão"
            include *
            autolayout tb 300 150
        }

        component alertas "C3-Componentes-Alertas" {
            title "[C3] Diagrama de Componentes: EnergyHub, container Alertas"
            include *
            autolayout tb 300 150
        }

        component notificacao "C3-Componentes-Notificacao" {
            title "[C3] Diagrama de Componentes: EnergyHub, container Notificação"
            include *
            autolayout tb 300 150
        }

        component otimizacao "C3-Componentes-Otimizacao" {
            title "[C3] Diagrama de Componentes: EnergyHub, container Otimização"
            include *
            autolayout tb 300 150
        }

        # C4 (Código): diagrama de classes UML, como recomenda o modelo C4 para este nível.
        # A fonte é codigo-alertas.puml; depois de editá-lo, gere o PNG de novo (../04-modelo-c4.md, seção 4.8).
        image avaliarLeitura "C4-Codigo-AvaliarLeitura" {
            image img/codigo-alertas.png
            title "[C4] Diagrama de Código: Alertas, caso de uso AvaliarLeitura"
        }

        # Complementar: fluxo FP-01 (detecção de consumo anormal e notificação).
        dynamic energyhub "FP01-Dinamico" {
            title "[Dinâmico] FP-01: Detecção de consumo anormal e notificação"
            medidores -> gateway "Envia leitura com potência acima do limite"
            gateway -> broker "Publica LeituraColetada"
            broker -> ingestao "Entrega LeituraColetada (fila ingestao.leitura-coletada)"
            ingestao -> dbHistorico "Grava a leitura"
            broker -> alertas "Entrega LeituraColetada (fila alertas.leitura-coletada)"
            alertas -> dbAlertas "Lê as regras do medidor e grava estado e alerta"
            alertas -> broker "Publica AlertaGerado (mesmo correlationId)"
            broker -> notificacao "Entrega AlertaGerado (fila notificacao.alerta-gerado)"
            notificacao -> provedorEmail "Envia e-mail de alerta"
            provedorEmail -> morador "Entrega e-mail de alerta"
            autolayout lr
        }

        styles {
            element "Element" {
                color #ffffff
            }
            element "Person" {
                shape person
                background #08427b
            }
            element "Software System" {
                background #1168bd
            }
            element "Externo" {
                background #8a8a8a
            }
            element "Container" {
                background #438dd5
            }
            element "Component" {
                background #85bbf0
                color #000000
            }
            element "Navegador" {
                shape WebBrowser
            }
            element "Banco" {
                shape cylinder
            }
            element "Broker" {
                shape pipe
            }
        }
    }
}
