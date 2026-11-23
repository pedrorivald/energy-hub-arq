/*
 * EnergyHub: modelo C4 (Structurizr DSL)
 *
 * Os diagramas descrevem o sistema no "mundo ideal", operando de verdade: medidores reais
 * (MQTT/TLS), provedor de e-mail real, aplicação web com autenticação e um banco por serviço.
 * As simplificações da implementação parcial (simulador, Mailpit, sem UI/autenticação...)
 * estão mapeadas em ../04-modelo-c4.md, seção 4.6.
 *
 * Visões: C1 Contexto · C2 Container · C3 Componentes (Alertas) · C4 Código (AvaliarLeitura)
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

            webapp = container "Aplicação Web" "Interface para cadastrar imóveis, medidores, regras de alerta e tarifas e para consultar consumo e alertas." "TypeScript, React (SPA)" "Navegador"

            api = container "API de Gestão e Consulta" "Autentica usuários (JWT), mantém os cadastros, publica eventos de cadastro e responde às consultas de consumo e alertas." "Node.js, TypeScript, REST"

            gateway = container "Gateway de Medidores" "Porta de entrada dos dispositivos: autentica cada medidor (certificado mTLS), valida e converte as leituras em LeituraColetada e entrega comandos aos dispositivos." "Node.js, TypeScript, MQTT"

            broker = container "Broker de Eventos" "Exchange de tópicos energyhub.eventos com uma fila durável por consumidor e uma DLQ por fila. Desacopla produtores e consumidores." "RabbitMQ" "Broker"

            ingestao = container "Ingestão" "Persiste leituras e alertas no histórico de consulta, uma única vez por evento (RN04), e descarta leituras de medidor não cadastrado (RN05)." "Node.js, TypeScript"

            alertas = container "Alertas" "Avalia cada leitura contra as regras do medidor (RN01, RN03) e publica AlertaGerado. Clean Architecture completa." "Node.js, TypeScript" {

                consumidorLeituras = component "Consumidor de Leituras" "Recebe LeituraColetada da fila alertas.leitura-coletada, já validada pelo contrato e deduplicada, e aciona o caso de uso AvaliarLeitura." "Adaptador de entrada, @energyhub/mensageria"
                consumidorRegras = component "Consumidor de Regras" "Recebe RegraAlertaDefinida da fila alertas.regra-alerta-definida e aciona o caso de uso SincronizarRegra." "Adaptador de entrada, @energyhub/mensageria"

                avaliarLeitura = component "AvaliarLeitura" "Caso de uso: busca as regras ativas do medidor, pede ao domínio a decisão de alertar, registra estado e alerta e publica AlertaGerado." "Caso de uso, TypeScript"
                sincronizarRegra = component "SincronizarRegra" "Caso de uso: cria, altera ou desativa a cópia local de uma regra de alerta definida na API." "Caso de uso, TypeScript"

                dominio = component "Domínio de Alertas" "Regras de negócio puras: RegraDeAlerta (RN01), PoliticaDeRepeticao (RN03), EstadoDaRegra e Alerta. Não depende de broker, banco nem HTTP." "Domínio, TypeScript puro"

                repoRegras = component "Repositório de Regras" "Implementa a porta RepositorioDeRegras sobre o banco do serviço." "Adaptador de saída, PostgreSQL (pg)"
                repoAlertas = component "Repositório de Alertas" "Implementa a porta RepositorioDeAlertas: grava o estado da regra e o alerta na mesma transação." "Adaptador de saída, PostgreSQL (pg)"
                registroEventos = component "Registro de Eventos Processados" "Implementa RegistroDeEventosProcessados para ignorar eventos repetidos (RN04)." "Adaptador de saída, PostgreSQL (pg)"
                publicador = component "Publicador de Alertas" "Implementa a porta PublicadorDeAlertas: monta AlertaGerado propagando o correlationId da leitura e publica com confirmação do broker." "Adaptador de saída, @energyhub/mensageria"
            }

            notificacao = container "Notificação" "Envia e-mail ao responsável do imóvel quando um alerta é gerado." "Node.js, TypeScript"

            otimizacao = container "Otimização" "No horário de ponta, emite comandos para reduzir cargas não essenciais que passam do limite de ponta (RN06)." "Node.js, TypeScript"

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

        component alertas "C3-Componentes-Alertas" {
            title "[C3] Diagrama de Componentes: EnergyHub, container Alertas"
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
