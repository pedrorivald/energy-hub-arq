# C3 Componentes da Otimização

![C3 Componentes da Otimização](../arquitetura/img/c3-componentes-otimizacao.png)

## O que mostra

O interior da **Otimização**, que reduz cargas não essenciais no horário de ponta. Ela aparece nos diagramas, mas fica fora da implementação parcial (seção 4.6).

## Camadas (de cima para baixo no diagrama)

| Camada | Componentes | Papel |
|---|---|---|
| Adaptadores de entrada | Consumidor de Leituras, Consumidor de Cadastros | Recebem leituras, medidores e tarifas |
| Casos de uso | OtimizarConsumo, SincronizarCadastro | Decidir e emitir o comando; manter a cópia local de cargas e tarifas |
| Domínio | Domínio de Otimização | Regra pura da RN06 |
| Adaptadores de saída | Repositório de Cargas e Tarifas, Repositório de Comandos, Registro de Eventos Processados, Publicador de Comandos | Banco de Otimização e broker |

## Quando um comando é emitido (RN06)

Todas as condições precisam valer ao mesmo tempo:

1. o medidor é **carga não essencial**;
2. a leitura está dentro do **horário de ponta** do imóvel;
3. a potência da leitura passou do **limite de ponta** do medidor;
4. ainda não foi emitido comando para esse medidor no mesmo horário de ponta.

Exemplo: entre 18h e 21h, se o ar-condicionado passar de 1.500 W, a Otimização publica `ComandoDispositivoEmitido` com a ação `REDUZIR`.

## Pontos importantes

- Assim como Alertas, tem domínio separado porque a decisão tem várias regras combinadas.
- O comando sai pelo broker e chega ao medidor pelo Gateway. A Otimização não fala com dispositivos.
