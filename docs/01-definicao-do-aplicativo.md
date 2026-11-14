# 1. Definição do Aplicativo

| | |
|---|---|
| **Disciplina** | Arquitetura de Software - 2026.2 |
| **Tema sorteado** | 14 - Sistema de Gerenciamento de Energia / Smart Grid |
| **Descrição do tema** | Coleta dados de consumo, gera alertas e permite otimização de energia em residências ou prédios inteligentes. |
| **Estilos sugeridos para o tema** | Event-Driven, Serverless, Clean Architecture |
| **Equipe** | 11 |

## 1.1 O aplicativo: EnergyHub

O **EnergyHub** é uma plataforma de monitoramento e otimização de energia para residências e prédios inteligentes. Ele recebe continuamente leituras de consumo enviadas por medidores inteligentes, avalia essas leituras contra regras definidas pelo usuário, gera alertas quando detecta consumo anormal e notifica o responsável. Em uma funcionalidade extra, também pode emitir comandos de controle para reduzir carga em horários de pico tarifário.

## 1.2 Problema

Moradores e gestores de prédios geralmente só percebem o consumo excessivo quando a conta chega. Picos de potência, equipamentos esquecidos ligados e uso intenso em horário de tarifa alta passam despercebidos. O EnergyHub transforma o consumo em um fluxo de informação em tempo quase real e reage a ele.

## 1.3 Objetivos

**Do produto**
- Coletar leituras de consumo de vários medidores de forma contínua.
- Alertar o usuário quando o consumo violar regras configuradas.
- Permitir consultar o histórico de consumo e de alertas.
- (Extra) Reduzir consumo em horário de pico, atuando sobre cargas não essenciais.

**Disciplina**
- Adotar o estilo Event-Driven, com comunicação assíncrona e componentes desacoplados.
- Demonstrar pelo menos um fluxo principal funcionando de ponta a ponta.
- Documentar todas as visões do modelo C4 e manter o código em conformidade com elas.

## 1.4 Atores

| Ator | Descrição | Interações principais |
|---|---|---|
| **Morador / Gestor do Imóvel** | Pessoa responsável por uma residência ou prédio | Cadastra imóveis, medidores e regras de alerta; consulta consumo e alertas; recebe notificações |

> Autenticação e perfis de acesso diferenciados estão **fora do escopo**. Considera-se um único tipo de usuário.

## 1.5 Sistemas externos

| Sistema | Natureza | Relação com o EnergyHub |
|---|---|---|
| **Medidores Inteligentes** | Dispositivos de campo - **simulados** por um programa nesta versão | Enviam leituras de consumo; (extra) recebem comandos de controle |
| **Serviço de E-mail** | Servidor de e-mail de teste local na demonstração | Entrega as notificações de alerta ao usuário |

## 1.6 Escopo

**Dentro do escopo**
- Cadastro de imóveis e medidores.
- Simulador de medidores com perfis de consumo (incluindo picos).
- Ingestão e armazenamento de leituras.
- Consulta de consumo por medidor e período.
- Regras de alerta de potência por medidor e geração de alertas.
- Notificação por e-mail.
- (Extra) Tarifa com horário de pico e comandos de otimização.

**Fora do escopo**
- Interface web/mobile.
- Autenticação, autorização e multiusuário real.
- Integração com medidores físicos ou protocolos industriais reais.
- Faturamento, cálculo de conta de energia e integração com concessionárias.

## 1.7 Premissas e simplificações

1. Os medidores são **simulados**; o simulador publica leituras em intervalos configuráveis.
2. Há um único "inquilino" (tenant): todos os dados pertencem à mesma organização.
3. Cada medidor pertence a exatamente **um imóvel**.
4. O sistema roda localmente via Docker Compose; não há implantação em nuvem.
5. O serviço de e-mail usado nos testes é fictício.

## 1.8 Previsão para a demonstração

1. `docker compose up` sobe todo o ambiente local.
2. O simulador publica leituras e elas aparecem persistidas e consultáveis pela API.
3. Uma leitura acima do limite de uma regra gera um alerta e o e-mail de notificação chega ao SMTP de teste.
4. Derrubar o serviço de Notificação **não** impede a ingestão nem a geração de alertas, e as notificações pendentes são entregues quando ele volta.
5. Adicionar um novo consumidor de eventos não exige alterar os serviços existentes.
