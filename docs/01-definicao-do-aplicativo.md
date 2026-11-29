# 1. Definição do Aplicativo

| | |
|---|---|
| **Disciplina** | Arquitetura de Software - 2026.2 |
| **Tema sorteado** | 14 - Sistema de Gerenciamento de Energia / Smart Grid |
| **Descrição do tema** | Coleta dados de consumo, gera alertas e permite otimização de energia em residências ou prédios inteligentes. |
| **Estilos sugeridos para o tema** | Event-Driven, Serverless, Clean Architecture |
| **Equipe** | 11 |

## 1.1 O aplicativo: EnergyHub

O **EnergyHub** é uma plataforma de monitoramento e otimização de energia para residências e prédios inteligentes. Ele recebe continuamente leituras de consumo enviadas por medidores inteligentes, avalia essas leituras contra regras definidas pelo usuário, gera alertas quando detecta consumo anormal e notifica o responsável. Em uma funcionalidade extra, também pode emitir comandos de controle para reduzir carga no horário de ponta, quando a tarifa é mais cara.

### Como a energia é medida

Cada **medidor** acompanha **um equipamento ou circuito** do imóvel (ex.: ar-condicionado, chuveiro, geladeira), e não o imóvel inteiro. Por isso o sistema consegue alertar sobre um equipamento específico e, na otimização, desligar só ele.

A cada intervalo (5 s na demonstração), o medidor envia uma **leitura** com três valores:

| Campo | Unidade | O que significa | Analogia |
|---|---|---|---|
| `potenciaW` | watts (W) | **Potência instantânea**: quanto o equipamento está consumindo naquele momento | Velocímetro do carro |
| `energiaKwhAcumulada` | quilowatt-hora (kWh) | **Energia acumulada**: total já consumido desde que o medidor foi instalado. Só aumenta | Hodômetro do carro |
| `medidoEm` | data e hora | Instante em que a leitura foi feita | |

**Potência e energia são grandezas diferentes.** Potência é a taxa de consumo em um instante. Energia é a potência ao longo do tempo, e é o que a conta de luz cobra. Um aparelho de 1.000 W ligado durante 1 hora consome 1 kWh.

**O consumo de um período é a diferença do acumulado**, e não a soma das potências. Exemplo: às 00h00 o medidor marcava 1.250,0 kWh e às 23h59 marcava 1.258,4 kWh, então o consumo do dia foi **8,4 kWh**. É assim que o sistema calcula o total consumido em um período (RF05) e o consumo do dia (RF10). O dia é contado de 00h00 a 23h59 no fuso horário configurado no sistema (padrão: horário de Brasília).

**A palavra "pico" tem dois sentidos, e o sistema trata cada um de um jeito:**

| Termo | O que é | Medido em | Onde aparece |
|---|---|---|---|
| **Pico de potência** | Aumento brusco da potência, por exemplo de 800 W para 3.000 W quando um equipamento pesado liga | W | Alerta de limite de potência (RN01) e perfis do simulador (RF03) |
| **Horário de ponta** | Faixa do dia em que a tarifa de energia é mais cara (ex.: 18h às 21h), como na Tarifa Branca da ANEEL | Faixa de horário | Tarifa e otimização (RF11, RF12, RN06) |

**O que dispara cada reação do sistema:**

| Regra | O que é comparado | Unidade | Exemplo |
|---|---|---|---|
| Limite de potência (RF06, RN01) | `potenciaW` de cada leitura com o limite do medidor | W | "Avise se o ar-condicionado passar de 2.000 W" |
| Consumo diário (RF10, RN07) | Consumo do dia do medidor (diferença do acumulado) com o limite | kWh | "Avise se o ar-condicionado passar de 10 kWh hoje" |
| Otimização (RF12, RN06) | `potenciaW` de uma carga não essencial, durante o horário de ponta, com o limite de ponta do medidor | W | "Entre 18h e 21h, se o ar-condicionado passar de 1.500 W, reduza" |

Na demonstração, o simulador gera cerca de 800 W por medidor, com picos de potência ocasionais de cerca de 3.000 W.

## 1.2 Problema

Moradores e gestores de prédios geralmente só percebem o consumo excessivo quando a conta chega. Picos de potência, equipamentos esquecidos ligados e uso intenso em horário de tarifa alta passam despercebidos. O EnergyHub transforma o consumo em um fluxo de informação em tempo quase real e reage a ele.

## 1.3 Objetivos

**Do produto**
- Coletar leituras de consumo de vários medidores de forma contínua.
- Alertar o usuário quando o consumo violar regras configuradas.
- Permitir consultar o histórico de consumo e de alertas.
- (Extra) Reduzir consumo no horário de ponta, atuando sobre cargas não essenciais.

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
- Simulador de medidores com perfis de consumo (incluindo picos de potência).
- Ingestão e armazenamento de leituras.
- Consulta de consumo por medidor e período.
- Regras de alerta de potência por medidor e geração de alertas.
- Notificação por e-mail.
- (Extra) Tarifa com horário de ponta e comandos de otimização.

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
