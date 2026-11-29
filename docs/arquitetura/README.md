# Arquitetura: fontes dos diagramas C4

| Arquivo | Conteúdo | Ferramenta |
|---|---|---|
| `workspace.dsl` | C1 Contexto, C2 Containers, C3 Componentes (um por container) e FP-01 (dinâmico) | Structurizr |
| `codigo-alertas.puml` | C4 Código do caso de uso AvaliarLeitura | PlantUML |
| `img/` | PNGs de todos os diagramas, usados na documentação | Gerados a partir dos arquivos acima |

A explicação dos diagramas está em [`../04-modelo-c4.md`](../04-modelo-c4.md).

**Pré-requisito:** Docker. Todos os comandos abaixo devem ser rodados **dentro desta pasta** (`docs/arquitetura`).

## Structurizr (C1, C2, C3 e FP-01)

### Abrir no navegador

```bash
docker run -it --rm -p 8080:8080 -v "$PWD:/usr/local/structurizr" structurizr/structurizr local
```

1. Abra <http://localhost:8080>.
2. Edite o `workspace.dsl`, salve e recarregue a página. Se houver erro de sintaxe, a página mostra a linha.
3. Para encerrar, use `Ctrl+C` no terminal.

O layout das caixas é automático (`autolayout`). Para posicioná-las à mão, remova a linha `autolayout` da visão: o layout passa a ser salvo em `workspace.json`, nesta pasta, e esse arquivo deve ser versionado. A pasta `.structurizr/`, também criada aqui, é interna e está no `.gitignore`.

Para exportar PNG ou SVG com o visual do Structurizr, use o menu de cada visão.

### Validar a sintaxe

```bash
docker run --rm -v "$PWD:/w" structurizr/structurizr validate -w /w/workspace.dsl
```

Sem saída significa que está tudo certo.

### Testar sem instalar nada

Cole o conteúdo do `workspace.dsl` em <https://playground.structurizr.com>. A visão C4 não aparece ali, porque ela lê uma imagem do disco.

### Sintaxe básica do DSL

```
pessoa = person "Nome" "Descrição"
sistema = softwareSystem "Nome" "Descrição" "Tag" {
    cont = container "Nome" "Descrição" "Tecnologia" "Tag" {
        comp = component "Nome" "Descrição" "Tecnologia"
    }
}
origem -> destino "Descrição da relação" "Tecnologia"
```

- **Container novo:** declare dentro de `energyhub { ... }`. Ele aparece sozinho na visão `C2-Containers`.
- **Componente novo:** declare dentro do container, por exemplo `alertas { ... }`. Ele aparece sozinho na visão `C3-Componentes-<Container>` desse container.
- **Identificadores** são únicos no arquivo inteiro. Por isso os componentes usam um prefixo do container (`api`, `gw`, `ing`, `not`, `oti`, `web`); os de Alertas não têm prefixo.
- **Formas e cores** vêm das tags (`"Banco"`, `"Broker"`, `"Externo"`, `"Navegador"`) definidas no bloco `styles`.

Referência completa: <https://docs.structurizr.com/dsl/language>.

## PlantUML (C4 Código)

O Structurizr não desenha classes. Por isso o C4 é escrito em PlantUML, e o Structurizr exibe a imagem gerada (`img/codigo-alertas.png`) na visão `C4-Codigo-AvaliarLeitura`. Essa visão não pode ser editada na tela.

### Gerar a imagem

```bash
docker run --rm -v "$PWD:/data" plantuml/plantuml -tpng -o img /data/codigo-alertas.puml
```

Rode esse comando depois de editar o `codigo-alertas.puml` e recarregue o Structurizr para ver a mudança.

### Pré-visualizar enquanto edita (opcional)

No VS Code, instale a extensão **PlantUML** (autor: jebbs) e abra a pré-visualização com `Alt+D`. Ela precisa de Java e Graphviz instalados (`brew install graphviz` no macOS). O PNG final continua sendo gerado pelo comando acima.

Sintaxe de diagrama de classes: <https://plantuml.com/class-diagram>.

## Atualizar as imagens de C1, C2, C3 e FP-01

As imagens em `img/` usadas na documentação são geradas a partir do `workspace.dsl`:

```bash
docker run --rm -v "$PWD:/w" structurizr/structurizr export -w /w/workspace.dsl -f plantuml/structurizr -o /w/.export
docker run --rm -v "$PWD/.export:/data" plantuml/plantuml -tpng '/data/*.puml'
mv .export/structurizr-C1-Contexto.png img/c1-contexto.png
mv .export/structurizr-C2-Containers.png img/c2-containers.png
for v in Web API Gateway Ingestao Alertas Notificacao Otimizacao; do
  mv ".export/structurizr-C3-Componentes-$v.png" "img/c3-componentes-$(echo "$v" | tr 'A-Z' 'a-z').png"
done
mv .export/structurizr-FP01-Dinamico.png img/fp01-dinamico.png
rm -rf .export
```

Essas imagens são renderizadas pelo PlantUML, então o layout é parecido, mas não idêntico, ao do Structurizr.

## Ao alterar um diagrama

Atualize no mesmo PR o `workspace.dsl` ou o `.puml`, as imagens em `img/`, o [`04-modelo-c4.md`](../04-modelo-c4.md), a explicação correspondente em [`../apresentacao/`](../apresentacao/README.md) e o código. Os nomes devem ser os mesmos em todos esses lugares.
