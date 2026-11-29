-- Executado apenas na primeira criação do volume do PostgreSQL.
--
-- Decisão provisória da base (questão em aberto 3.6.2): UMA instância PostgreSQL com UM
-- SCHEMA POR SERVIÇO. Cada serviço é dono do seu schema e não lê/escreve no dos outros;
-- dados de outro serviço chegam por eventos. Única exceção: a API LÊ (somente leitura) o
-- schema ingestao para as consultas de consumo e alertas (docs/04-modelo-c4.md, 4.7).
-- Para trocar por "um banco por serviço", basta criar bancos aqui e ajustar DATABASE_URL de
-- cada serviço no docker-compose.yml.
--
-- As tabelas de cada schema são responsabilidade do serviço dono (migrações próprias).

CREATE SCHEMA IF NOT EXISTS api;          -- imóveis, medidores, regras (RF01, RF02, RF06)
CREATE SCHEMA IF NOT EXISTS ingestao;     -- histórico de leituras e alertas, medidores cadastrados (RF04, RF05, RF09, RN05)
CREATE SCHEMA IF NOT EXISTS alertas;      -- regras/estado de avaliação e alertas (RF07, RN03)
CREATE SCHEMA IF NOT EXISTS notificacao;  -- controle de envios / idempotência (RF08)
CREATE SCHEMA IF NOT EXISTS otimizacao;   -- tarifas e comandos (fora da parcial: RF11, RF12)
