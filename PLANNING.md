# Planejamento de Gameplay — LibaSim

## Regras de Planejamento

1. **Poucos passos, alto impacto:** Não quebrar em muitos passos para poucas coisas. Agrupar mudanças que pertencem ao mesmo sistema ou fluxo (ex.: movimentação + pulo + drop-through juntos; combate + hitstop + reação de inimigo juntos).
2. **Escopo fechado por etapa:** Cada etapa deve entregar uma sensação de jogo completa e testável unitariamente, sem depender de micro-etapas futuras para fazer sentido.
3. **Referências obrigatórias de gameplay:**
   - **Celeste:** aceleração/desaceleração responsiva, Coyote Time, Jump Buffer, pulo variável, gravidade assimétrica, air-dash com pausa de gravidade e momentum de Dash-Jump.
   - **The Messenger / Ninja Gaiden:** agilidade aérea, Air Stall, Pogo Bounce (ataque para baixo que quica e reseta air-dash), drop-through e fast-fall.
   - **Katana Zero:** dash curto e incisivo com afterimages, dash-cancel, ritmo letal e responsivo.
   - **Fight'N Rage / Streets of Rage:** buffer de ataque durante todo o golpe, Hit-Cancel, Attack Lunge, Hitstop escalado com buffer de input, Launcher vertical e Air Juggle.
4. **Economia de tokens e execução:** Consultar apenas arquivos diretamente relevantes, rodar apenas testes Vitest direcionados e atualizar `PROGRESS.md` e `CHANGELOG.md` ao concluir cada etapa.

---

## Próximos Passos Consolidados

### Etapa 1 — Movimentação, Pulo & Plataformas (Celeste / The Messenger)
- Aceleração/desaceleração horizontal e momentum aéreo.
- Coyote Time (~100ms), Jump Buffer (~120ms), Variable Jump Height (soltar pulo corta velocidade vertical) e gravidade assimétrica (ápice mais leve, queda mais rápida).
- Fast-Fall e Drop-Through em plataformas one-way (`S` / `DOWN`).

### Etapa 2 — Dash Tático & Controles (Katana Zero / Celeste)
- Dash curto (~165ms) com cooldown (~320ms), 1 air-dash por pulo (`resetAirDash()`), suspensão de gravidade no air-dash e Dash-Jump com boost de momentum.
- Afterimages no `EffectsManager`.
- Atualizar controles de Dash: remover `S`/`DOWN` (evitar conflito com fast-fall/drop-through) e evitar dependência exclusiva de `Shift` (Sticky Keys no Windows), adotando tecla dedicada (ex.: `F` ou `Alt`) + suporte opcional a double-tap horizontal (`← ←` / `→ →` ou `A,A` / `D,D`).

### Etapa 3 — Combate Fluido, Aéreo & Impacto (Fight'N Rage / Streets of Rage / The Messenger)
- Buffer de ataque durante `ATTACKING` + `RECOVERING`, Hit-Cancel, Dash-Cancel e Attack Lunge.
- Combate aéreo: Air Stall e Pogo Bounce (Down+Attack com bounce no acerto e `resetAirDash()`).
- Hitstop escalado por categoria de ataque com **buffer de input durante hitstop** no `MainScene.js`.
- **Feedback progressivo de câmera e áudio em acertos/combos:**
  - Zoom dinâmico em direção ao player + tremor (camera shake) + leve rotação de câmera + som condizente a cada acerto.
  - Escala progressiva durante sequências que caminham para um combo (ex.: 1º golpe `1.1x` → 2º golpe `1.3x` → finisher/combo completo `1.6x`), com retorno suave ao zoom padrão para dar sensação de impacto e "dever concluído".
- **Reação e derrota de inimigos (`Enemy.js`):**
  - Knockback vertical (Launcher / Air Juggle), hitstun variável, atrito no knockback e hit-shake.
  - **KO / Derrota:** ao morrer, o inimigo é lançado para longe, cai e permanece caído no chão antes de desaparecer em fade-out.

### Etapa 4 — Polimento Visual & Câmera
- Squash & Stretch, partículas de pouso/virada, lookahead dinâmico de câmera no `MainScene.js` e telegráfico mais claro de `WINDUP` dos inimigos.

---

## Reformulação de Inimigos, IA e Progressão (4 Fases)

### Os 5 Arquétipos
1. **Comum (`common`):** base de ritmo e combo; usa cercamento (flanking) e tokens de ataque para não empilhar.
2. **Saltador (`jumper`):** ágil, usa plataformas e dá investida aérea/salto em direção ao player; força combate aéreo/pogo.
3. **Ranged (`ranged`):** mantém distância preferencial, recua se o player colar e dispara projétil lento/telegrafado; força uso de Dash ou Pogo.
4. **Duplo (`duo`):** 2 pessoas de mão dada, entidade única mais larga que **fica junta até morrer**; ataque conjunto de varredura/avanço sincronizado.
5. **Tank (`tank`):** gordão, grandão, lento, muito HP e dano alto; **Super Armor** durante `WINDUP`/`ATTACKING` (só quebra postura com Finisher/golpe pesado) e ataque assinatura que **arremessa o player para longe**, seguido de `RECOVERING` punível.

### Raridade e Composição por Fase (4 Fases)
| Fase | Local / Estética | Comum | Saltador | Ranged | Duplo | Tank | Limite Simultâneo Especial |
|---|---|---:|---:|---:|---:|---:|---|
| **Fase 1** | **Praça da Liberdade** | 72% | 18% | 0% | 10% | 0% | Máx. 1 Duplo (sem Ranged/Tank) |
| **Fase 2** | **Vagabaile** *(balada mais clara, diferente do Madame)* | 50% | 20% | 18% | 12% | 0% | Máx. 1 Ranged, 1 Duplo |
| **Fase 3** | **Vergueiro** | 38% | 18% | 18% | 16% | 10% | Máx. 2 Ranged, 1 Duplo, 1 Tank |
| **Fase 4** | **Madame** *(bem escuro + luzes de balada piscando freneticamente)* | 28% | 18% | 20% | 20% | 14% | Máx. 2 Ranged, 2 Duplos, 1 Tank |

### Nomes Exibidos Acima dos Inimigos & Variantes

- **Todos os inimigos** exibem seu nome acima da cabeça (label legível que acompanha o inimigo).
- **Variantes do Tank** *(mesmos golpes/stats/Super Armor; muda nome e cor)*:
  - **Camilão do Pneu** (roxo)
  - **Walitaverso afeminado** (rosa)
  - **Gordona punk** (lilás claro)
- **Pool de nomes por fase:**
  - **Fase 1 — Praça da Liberdade:**
    - *Comum/Saltador:* `Véia cagona`, `Paulinho liba`, `Garoto loló`, `Nakata`, `Entregador de pizza idoso`, `Amice`, `Yan pé de vidro`
    - *Duplo (mãos dadas):* `Sayuri e Kekinha (fizeram as pazes!)`
  - **Fase 2 — Vagabaile:**
    - *Comum/Saltador/Ranged/Duplo:* `Enzo do vagas`, `Thalles da KEK`, `Yumi SemRivotril`, `Paula Chan`, `Neonazista do Vagabaile`, `Elle Vagabaile`, `Entregador geleia da pizza do @Walisson Kek`
  - **Fase 3 — Vergueiro:**
    - *Comum/Saltador/Ranged:* `Loirinha da vergs`, `Dono do bar da cobra`, `Tadalafella`, `João Cardoso (the renegade)`, `Lucca (o retorno?)`, `Cortador de pulso da ponte do extra`
    - *Duplo (mãos dadas):* `Lucca e Julia (o fruto do pecado)`, `Malandrão e Laurindo (fizeram amizade!)`
  - **Fase 4 — Madame:**
    - *Comum/Saltador/Ranged/Duplo:* `Gótica`, `Espirito do Gugu 2`, `Bia Jardim`, `Arthur esvael`, `Pai do Tonegi (versão madame)`, `Amice Shotgirl`, `Lucas José`, `Loirinha da Vergs atualizada (caloteira?)`

### IA Coordenada (Streets of Rage / Fight'N Rage)
- **Tokens de Ataque:** máx. 2 inimigos em agressão direta simultânea; demais ficam em `FLANKING` / `CIRCLING` (cercando esquerda/direita).
- **Perfis por Arquétipo (`aiProfile`):** `preferredRange`, `hesitationMs`, `superArmor`, `canJumpPlatforms`, `rangedConfig` (projétil + recuo).
- **Spawn Director por Fase:** seleciona arquétipos pelos pesos da fase atual respeitando limites simultâneos por tipo e sorteando nomes do pool da fase.

### Etapas de Implementação (Enxutas)
- **Etapa 5 — Catálogo dos 5 Arquétipos, Nomes por Fase, Spawn Director & IA Coordenada:** reestruturar `src/data/enemies.js`, `src/constants/enemies.js`, `src/systems/EnemyAI.js` (tokens de ataque, flanking, perfis de IA, Saltador e Ranged), tabela das 4 fases, variantes do Tank e nomes exibidos acima dos inimigos.
- **Etapa 6 — Mecânicas Especiais (Duplo, Tank, Ranged) & Estética das Fases 2 e 4:** visual/hitbox do Duplo (2 de mãos dadas juntos até morrer), Super Armor + arremesso do Tank (roxo/rosa/lilás claro), projéteis do Ranged, e reformulação visual da **Fase 2 (Vagabaile — balada mais clara)** e **Fase 4 (Madame — bem escuro com luzes de balada piscando freneticamente)**.

---

## Reformulação de Combos, Ataque Ranged (`C`) & Super por Tempo

### Botões Base de Combate
- **`Z`:** Soco (rápido, curto alcance)
- **`X`:** Chute (alcance médio, mais impacto)
- **`C`:** Tiro / Ranged *(substitui o antigo especial `C`)* — dispara uma bala/projétil na direção do jogador.

### Tabela de Combos (Simples vs. Difíceis)
*(Prioridade de detecção para sequências mais longas quando houver sobreposição de janela.)*

| Nível | Combo | Exclusivo | Sequência | Efeito |
| :--- | :--- | :--- | :--- | :--- |
| **Simples** | **Soco Espanca Noia** | Todos | `Z → Z → Z` | Sequência direta de socos com finalizador forte |
| **Simples** | **Chute Mata Professora** | Todos | `X → X → X` | Sequência de chutes com empurrão/dano elevado |
| **Simples** | **Explosão Anti Passarinho** | Todos | `Z → X → C` | Combo híbrido encerrado com disparo explosivo |
| **Difícil** | **GORFO SECRETO DA COBRA** | Todos | `Z → X → Z → C → C` | Jato líquido reto (estilo laser pela boca) de alcance extremo por **3s**. *Também dispara automaticamente ao tomar **Cachaça de Cobra**.* |
| **Difícil** | **PIROTECNIA** | Todos | `X → Z → X → Z → C` | Pega madeira da rua, coloca fogo e ataca vários inimigos ao redor (AoE) |
| **Difícil** | **MARMITÃO NO COFFEE CORNER COM KETCHUP** | **Açougueiro** | `C → C → Z → X → Z` | Não é ataque: tira marmita do bolso, põe ketchup, come e **cura 50% do HP** |
| **Difícil** | **MANIFESTAÇÃO COMUNISTA** | **Tonegi** | `C → Z → X → C → X` | Levanta placa com ditados comunistas e invoca vários **comunistas vermelhos** atacando todos os inimigos |
| **Extremo** | **Six or Seven** | Todos | `Z → X → C → Z → X → C → Z` | Exibe a foto especial em **transparência** na tela *(solicitar asset ao usuário se ainda não existir)* e dispara vários **"6"** e **"7"** ao redor em formato de raio atingindo todos os inimigos |

### Reformulação do Super (Especial)
- **Recarga por tempo:** muda de kills para **1 minuto (60s)** de cooldown, com impacto muito maior.
- **Tonegi:** invoca vários **mini-tonegis** que perseguem e atacam os inimigos.
- **Piri:** mantém o Super atual, porém com **duração maior**.
- **Açougueiro:** continua igual.

### Etapa Consolidada
- **Etapa 7 — Combos em Camadas, Ranged (`C`) & Super por Tempo:** substituir `C` por disparo ranged, implementar a tabela de combos simples/difíceis/exclusivos (incluindo gatilho da Cachaça de Cobra e asset transparente do *Six or Seven*) e migrar o Super para recarga de 1 minuto com buffs no Tonegi e no Piri.
