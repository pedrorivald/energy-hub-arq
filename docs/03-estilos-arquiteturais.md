# 3. Estilos Arquiteturais

## 3.1 Estilos selecionados

| Estilo | Papel no projeto | Onde se aplica |
|---|---|---|
| **Arquitetura Baseada em Eventos (Event-Driven)** | **Principal** - define como os componentes se comunicam e se organizam | Sistema como um todo |
| **Clean Architecture** | **Complementar** - define a organização interna dos serviços | Serviços com regra de negócio relevante (Alertas e Otimização; versão simplificada nos demais) |

## 3.2 Por que Event-Driven

- Telemetria de medidores é um fluxo contínuo ("a leitura X foi coletada").
- As reações ao fluxo (persistir, alertar, otimizar) são **independentes entre si** e podem evoluir separadamente.
- Notificar e ingerir não devem depender da disponibilidade um do outro.
- Novas capacidades (ex.: relatório de eficiência) entram como **novos consumidores**, sem alterar o que já existe.

## 3.3 Princípios da Clean Architecture e como os aplicaremos

| Princípio | Aplicação |
|---|---|
| **Regra de dependência**: dependências apontam para dentro | `domínio` ← `aplicação (casos de uso)` ← `infraestrutura/adapters` |
| Domínio isolado de tecnologia | O domínio de Alertas não importa biblioteca de broker, banco ou HTTP |
| Casos de uso orquestram o domínio | Ex.: `AvaliarLeitura`, `SincronizarRegra` |
| Portas e adaptadores | Interfaces (portas) no núcleo; implementações para Filas, PostgreSQL e SMTP |
