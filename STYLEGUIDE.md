# STYLEGUIDE — LibaSim

Guia oficial de identidade visual, ícones, cores de atributos e padrões de interface do **LibaSim**.

---

## 1. Biblioteca de Ícones

- **Biblioteca oficial**: [`lucide`](https://lucide.dev/) (`lucide` no `package.json`).
- **Regra absoluta**: **não usar emojis** na interface, textos de HUD, modais, menus ou avisos. Todo símbolo visual deve ser renderizado via `IconFactory` (`src/ui/IconFactory.js`) usando ícones vetoriais Lucide.

---

## 2. Opacidade e Cantos Arredondados

- **Backdrop padrão de todas as modais**: `25%` de opacidade (`MODAL_BACKDROP_ALPHA = 0.25` em `src/constants/styleguide.js`), sobre `0x020617`, para manter o contexto visual do jogo visível sem atrapalhar.
- **Containers HUD**: fundo preto a `25%` de opacidade (`HUD_PANEL_FILL_COLOR = 0x000000`, `HUD_PANEL_FILL_ALPHA = 0.25`, equivalente a `bg-black/25`) com acabamento glassmorphism limpo via `UiSurface.js`.
- **Corner-radius uniforme**: todos os componentes de UI e HUD usam `UI_CORNER_RADIUS = 12` (cantos arredondados padronizados).
- Aplica-se a:
  - Loja (**Chiquinho Promos** e **Coquinho Extra** — `ShopUI.js`)
  - Menu de Pausa (`MainScene.js`)
  - Guia de Combate e Combos (`ComboGuide.js`)
  - Modal DevTools / Modo Secreto (`MainScene.js`)

---

## 3. Identidade dos Atributos

Cada atributo possui **cor fixa** e **ícone Lucide dedicado** definidos em `ATTRIBUTE_STYLE` (`src/constants/styleguide.js`):

| Atributo | Chave | Cor | Ícone Lucide |
| --- | --- | --- | --- |
| HP / Vida | `hp` | `#22c55e` (Verde) | `Heart` |
| Força | `strength` | `#ef4444` (Vermelho) | `Sword` |
| Resistência a Bebidas | `drinkResistance` | `#38bdf8` (Ciano) | `Beer` |
| Velocidade | `moveSpeed` | `#facc15` (Amarelo) | `Footprints` |
| Dano / Combos | `damage` | `#f97316` (Laranja) | `Swords` |
| Defesa | `defense` | `#60a5fa` (Azul) | `ShieldCheck` |
| Velocidade de Ataque | `attackSpeed` | `#f59e0b` (Âmbar) | `Flame` |
| Recuperação | `recovery` | `#2dd4bf` (Turquesa) | `Zap` |
| Pulo | `jump` | `#34d399` (Esmeralda) | `ArrowUp` |
| Alcance | `attackRange` | `#a78bfa` (Roxo) | `Maximize2` |
| Ímã de Bebidas | `drinkMagnet` | `#f472b6` (Rosa) | `Magnet` |
| Sorte | `luck` | `#fde047` (Dourado) | `Clover` |
| Chance Loja Especial | `specialShop` | `#e879f9` (Magenta) | `Sparkles` |
| Velocidade Inimigos | `enemySpeed` | `#fb7185` (Coral) | `Gauge` |
| Resistência a Empurrão | `knockbackResistance` | `#94a3b8` (Ardósia) | `Anchor` |
| Especial | `special` | Cor do personagem | Personalizado por personagem (`Wine`, `CarFront`, `Bug`) |

### Regra de Exibição (Ícone vs. Nome Completo)
- **Modal do Personagem (in-game)** e **Chiquinho Promos (`ShopUI`)**: exibir **ícone + valor** na cor do atributo, sem o nome completo por extenso.
- **Menu Principal (`TitleScene`)** e **Efeitos de Bebida (`Hud`)**: exibir **ícone + nome completo + valor**, mantendo a cor oficial de cada atributo.

---

## 4. HUD, Fase e Modal do Personagem

- **Nome da Fase**: centralizado no topo, **2.5x maior** (`42px`), exibindo **apenas o nome da fase** (sem prefixo `FASE X` e sem contador `0/11`).
- **Menu Superior de Comandos**: contido em uma caixa limitada no canto superior esquerdo, com quebra de linha automática para nunca ser coberto pelo Nome da Fase.
- **Sem controles de Bebida/Música na HUD** e **sem botão visual de Pausar** (pausa acessível via tecla `P`).
- **Modal do Personagem**:
  - Nome do personagem em fonte ampliada (`24px`), na **cor principal do personagem**, sem bolinha colorida antes.
  - Atributos com fonte e barra de HP maiores, usando ícones coloridos.
  - **Especial** posicionado na base interna da modal do personagem, com caixa estilizada na cor do personagem e ícone personalizado.
- **Meta de Inimigos**: nunca exibir quantos inimigos o jogador precisa derrotar em nenhum lugar da interface.
