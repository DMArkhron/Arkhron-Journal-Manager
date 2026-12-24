# 📖 Arkhron — Journal Manager — Foundry VTT

[Português (Brasil)](README.md) · [English](README-EN.md) · [Español](README-ES.md) · [Русский](README-RU.md) · [Deutsch](README-DE.md) · [Français](README-FR.md) · [Italiano](README-IT.md)

Leia, encontre e compartilhe diários nativos do Foundry em uma área de trabalho com abas.

## ✨ Por que usar?

Encontre anotações durante a sessão e compartilhe a página certa com as permissões do Foundry.

## 🎯 Principais recursos

- 🔎 **Busca e filtros** — Pesquise títulos e texto de páginas acessíveis e filtre por pasta ou tipo.
- 📚 **Biblioteca pessoal** — Abra abas, favoritos e páginas recentes em um espaço por usuário e mundo.
- 📝 **Modelos de handout** — Crie páginas de NPC, local ou conteúdo geral como documentos nativos.
- 🖼️ **Leitor de mídia** — Exiba texto, imagens, vídeos e controles nativos de visualização.
- 👥 **Compartilhamento por página** — Escolha os jogadores no recurso **Mostrar aos jogadores**.

## ⚙️ Compatibilidade

| Requisito | Versão |
| --- | --- |
| Foundry VTT | 13.341 até V14 (faixa declarada no manifesto) |
| Arkhron — Journal Manager | 0.4.13 |
| [Arkhron Hub](https://github.com/DMArkhron/Arkhron-Hub) | 0.8.5 ou superior |

## 📦 Instalação

1. Na tela inicial do Foundry, abra **Módulos Adicionais → Instalar Módulo**.
2. Cole o endereço abaixo no campo **Manifest URL**.
3. Clique em **Instalar** e aguarde o download.
4. Abra o mundo e ative o **Arkhron Hub** e o **Arkhron — Journal Manager** em **Gerenciar Módulos**.

```text
https://raw.githubusercontent.com/DMArkhron/Arkhron-Journal-Manager/main/module.json
```

### Instalação manual

1. Baixe o [ZIP da versão 0.4.13](https://github.com/DMArkhron/Arkhron-Journal-Manager/releases/download/v0.4.13/arkhron-journal-manager-v0.4.13.zip).
2. Com o Foundry fechado, extraia o conteúdo para `Data/modules/arkhron-journal-manager`.
3. Confira se o manifesto está em `Data/modules/arkhron-journal-manager/module.json`.
4. Abra o Foundry e ative o módulo no mundo.

## 🎮 Primeiros passos

- Abra o ícone de livro no Hub e selecione um diário.
- Use **Novo handout** ou **Adicionar página** para escolher um modelo.
- Para voltar ao leitor nativo como padrão, desative a opção correspondente nas configurações e recarregue.

A busca do mundo respeita permissões e exclui trechos secretos dos jogadores. Páginas compartilhadas individualmente aparecem sob o diário original enquanto houver acesso. Testes: `node --test tests/*.test.mjs`.

## 🔄 Atualizações

Use **Atualizar** em **Módulos Adicionais** na tela inicial do Foundry. Confira a compatibilidade do manifesto e consulte as [releases](https://github.com/DMArkhron/Arkhron-Journal-Manager/releases) quando houver notas da versão.

## 🐛 Problemas e sugestões

Abra uma [**Issue**](https://github.com/DMArkhron/Arkhron-Journal-Manager/issues) e inclua, quando possível:

- As versões do Foundry, do sistema de jogo e do módulo.
- Os passos para reproduzir o problema.
- Uma captura de tela ou mensagem relevante.
- Os outros módulos ativos no mundo.

## 👤 Créditos

**Desenvolvido por DM Arkhron** como módulo independente para o Foundry VTT.

## Licença

[Licença Arkhron de uso e distribuição gratuita v1.0](LICENSE.md)

Uso em mesas pagas e comissionadas é permitido. A venda de cópias e a cobrança pelo acesso ao módulo ou sistema exigem autorização. Os termos se aplicam aos materiais autorais de DM Arkhron. As licenças de terceiros e os termos das versões já distribuídas continuam aplicáveis.

[Português (Brasil)](LICENSE.md) · [English](LICENSES/Arkhron.en.md) · [Español](LICENSES/Arkhron.es.md) · [Русский](LICENSES/Arkhron.ru.md) · [Deutsch](LICENSES/Arkhron.de.md) · [Français](LICENSES/Arkhron.fr.md) · [Italiano](LICENSES/Arkhron.it.md)
