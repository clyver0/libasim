
# CHANGELOG

Histórico das alterações do projeto.

O arquivo registra funcionalidades implementadas, modificações técnicas e correções relevantes.

## [Unreleased]

### Balanceamento de Progressão por Fase (Curva Linear + Loja Neutra)
- **Progressão exclusiva por fase (`src/constants/enemies.js`, `src/constants/expansion.js`, `src/systems/SpawnSystem.js`):** zerado o escalonamento duplicado por visitas à loja (`HP_STEP_PER_VISIT`, `STRENGTH_STEP_PER_VISIT`, `SPEED_STEP_PER_VISIT` para `0`), ajustado o HP das fases para progressão linear (`1.0x → 1.25x → 1.50x → 1.75x`), alinhado `SIMULTANEOUS_LIMITS.BY_PHASE` às 4 fases (`5 / 6 / 7 / 9`) em `SpawnSystem.getMaxSimultaneous()` e `MAX_ATTACK_TOKENS_BY_PHASE` para `2 / 2 / 3 / 4`.
- **Testes (`tests/enemy_balance_issue12.test.js`):** atualizados e ampliados os testes de tokens por fase, limite simultâneo, loja neutra e curva linear de HP (`6/6` aprovados).

### Boss Final: Miguel — Seção 1 (Normal), Evento da Amice e Seção 2 (Maconhado) (Issues #14, #15)
- **Catálogo e balanceamento (`src/constants/boss.js`, `src/data/boss.js`):** adicionados `MIGUEL_CONFIG`, `MIGUEL_BOSS_DATA`, `BANANA_MONSTER_DATA`, cálculo dinâmico de dano de contato (`calculateMiguelContactDamage` = `1/3` da média de HP base dos personagens jogáveis, resultando em `38`) e cálculo dinâmico de HP por seção (`calculateMiguelMaxHp`).
- **Máquina de estados e IA (`src/entities/MiguelState.js`, `src/systems/MiguelAI.js`, `src/systems/EnemyAI.js`):** implementadas as 2 seções com 3 faixas de HP (`100%`, `50%`, `25%`), invulnerabilidade fora de `AMICE_LOVESTRUCK`, **Phase Gate** nas marcas de `50%` e `25%`, gatilho definitivo da Amice após o 4º ataque, transição de fumar maconha com reset para `100%` de HP, monstros-banana mais lentos/fracos e saltitantes (`hopAlways`) e rotação de golpes por seção (Seção 1: *Dash Veloz* e *Bananinha*; Seção 2: *Dash Veloz* estendido com zigue-zague no teto, *Bananinha*, *Quebrar o Vidro* e *Um Gosto Meio Roxo*).
- **Entidades e renderização procedural (`src/entities/MiguelBoss.js`, `src/entities/AmiceEntity.js`, `src/entities/renderers/MiguelRenderer.js`):** implementados todos os 4 golpes escalonados, travessia da Amice pelo lado oposto, monstros-banana com limite simultâneo (`9`) e visual provisório pronto para receber os spritesheets das issues #23 e #30.
- **Arena, Câmera e HUD (`src/scenes/controllers/BossEncounterController.js`, `src/scenes/controllers/CameraDirector.js`, `src/entities/components/PlayerLocomotionComponent.js`, `src/ui/hud/BossHealthBar.js`, `src/scenes/hooks/useMainSceneLifecycle.js`):** substituído o Boss Final legado (`Rei da Ressaca`) pelo Miguel com colapso de plataformas, trava de câmera/limites de arena, névoa verde-roxa na Seção 2 e destaque de seção/vulnerabilidade na barra de HP.
- **Testes (`tests/miguel_boss.test.js`):** adicionada suíte unitária e de integração cobrindo dano de contato dinâmico, Phase Gate, transição Seção 1→2, probabilidades da Amice, escalonamento de todos os golpes, IA por seção, trava de câmera e spawn de monstros-banana/cacos de vidro.

### Bugfix: Import de `getDrinkById` em `BossEncounterController`
- **Derrota do Boss 1 — Breno (`src/scenes/controllers/BossEncounterController.js`):** adicionado o import faltante `getDrinkById` de `../../data/drinks.js`, corrigindo o `ReferenceError: getDrinkById is not defined` ao derrotar o Breno e spawnar o drink de recompensa.
- **Testes (`tests/boss_encounter_controller.test.js`):** adicionado teste unitário cobrindo `BossEncounterController.handleBoss1BrenoDefeated()`.

### UI & Controles: Barra Lateral de Especiais, Remoção do Super no Perfil e Atalhos Shift (Issue #6)
- **Cartão de perfil (`src/ui/hud/CharacterGlassCard.js`, `src/ui/Hud.js`, `src/ui/AbilityHud.js`):** removida completamente a UI de Super do cartão de perfil do personagem (DOM glass e fallback Phaser), compactando `panelH` para `96px`.
- **Barra lateral de especiais (`src/ui/SpecialMeterHud.js`):** removidos círculos e linhas conectoras ao redor dos ícones; adicionado nome de cada especial + atalho em duas linhas à esquerda do ícone; estilizado o Super com ícone fixo `Star`, tamanho maior (`26px`) e cor amarela (`#facc15`) quando pronto/ativo (branco semitransparente quando inativo).
- **Remapeamento de atalhos (`src/constants/controls.js`, `src/systems/InputController.js`, `src/ui/ControlsHintBanner.js`, `src/ui/ComboGuide.js`):** Especiais 1–3 remapeados para `Shift+Z`, `Shift+X`, `Shift+C` e Super para `Shift+Espaço` (suprimindo pulo com `Espaço` quando `Shift` está pressionado).
- **Testes (`tests/issue6_special_hud_profile.test.js`, `tests/specials_and_characters.test.js`, `tests/specials_and_kits.test.js`):** adicionada suíte unitária da Issue #6 e atualizados os testes de acordes de teclado.


### Balance & IA: HP 2×, Cadência 2× e Tokens de Ataque por Fase (Issue #12)
- **HP Base dobrado (`src/data/enemies.js`):** aumentado `baseStats.maxHp` em `2×` para todos os 5 arquétipos (`common`: `56→112`, `jumper`: `44→88`, `ranged`: `46→92`, `duo`: `96→192`, `tank`: `180→360`), mantendo o escalonamento atual de `+25%` por visita oficial à loja do Chiquinho.
- **Cadência de ataque `2×` mais frequente (`src/data/enemies.js`, `src/constants/enemies.js`):** reduzidos pela metade `recoveryMs`, `aiProfile.hesitationMs`, `rangedConfig.cooldownMs` (`1600→800`) e `ENEMY_CONFIG.AI.HESITATION_DEFAULT_MS` (`180→90`), preservando `windupMs` inalterado para manter legibilidade da reação.
- **Tokens de ataque por fase (`src/constants/enemies.js`, `src/systems/EnemyAI.js`, `src/scenes/controllers/EnemyEncounterController.js`):** adicionado `MAX_ATTACK_TOKENS_BY_PHASE` (`1: 2`, `2: 3`, `3: 3`, `4: 4`), helper `resolveMaxAttackTokensForPhase(phaseId, aiConfig)` e repasse de `scene.phaseSystem?.currentPhaseId ?? 1` para `EnemyAI.decide(...)`.
- **Anti-stunlock / Backdash de Escape + Revenge Armor (`src/constants/enemies.js`, `src/entities/Enemy.js`):** adicionado `ENEMY_CONFIG.ANTI_STUNLOCK` (`MAX_CONSECUTIVE_HITS: 4`, `COMBO_WINDOW_MS: 1200`, `SUPER_ARMOR_DURATION_MS: 850`, `ESCAPE_INVULN_MS: 380`, `ESCAPE_DASH_VX: 340`, `ESCAPE_JUMP_VY: -260`); ao levar 4 golpes seguidos na janela, o inimigo executa um salto/backdash para longe do atacante (ou pula por cima se encurralado na parede), fica invulnerável por `380ms` (alpha reduzido) e mantém Super Armor temporária (`850ms`) com aura dourada e `attackCooldownMs` zerado para contra-atacar.
- **Testes (`tests/enemy_balance_issue12.test.js`):** adicionada suíte unitária validando HP `2×`, cadência `2×` com `windupMs` preservado, escalonamento de tokens por fase e ativação/expiração da Revenge Armor.

### Combate: Ataques Comuns e Combos Comuns em Alvo Único (Single-Target)
- **Limite de 1 alvo por ataque (`src/combat/CombatSystem.js`):** adicionados `CombatSystem.getMaxTargetsForAttack(attack)` e suporte a `maxTargets` em `CombatSystem.resolveHits(...)` e `_checkHits(...)` para restringir ataques básicos (`Soco`, `Chute`, `Golpe Pogo`) e combos comuns corpo a corpo (`Soco Espanca Noia`, `Chute Mata Professora`) a no máximo 1 inimigo por instância de ataque (durante toda a janela `activeMs`), priorizando o inimigo mais próximo do atacante quando múltiplos alvos sobrepõem a hitbox. `Explosão Anti Passarinho` (`Z->X->C`), Especiais, Super, inimigos e bosses preservam o comportamento em área.
- **Testes (`tests/combat_single_target.test.js`):** adicionada suíte unitária cobrindo ataques básicos, combos simples corpo a corpo, persistência do limite entre frames da janela ativa, preservação de AoE na `Explosão Anti Passarinho` e em chamadas diretas de `CombatSystem.resolveHits`.

### Balance: Escala dos Inimigos Comuns, Remoção do Mini-Chefão e Espaçamento de Plataformas (Issue #37)
- **Escala dos inimigos comuns (`src/data/enemies.js`):** adotado `ENEMY_BODY_SCALE = CHARACTER_BODY_SCALE.STANDARD` (`1.24`), escalando `bodyWidth`, `bodyHeight`, `baseScale` dos spritesheets (`CHARACTER_BASE_SPRITE_SCALE * 1.24`), hitboxes de ataque (`width`, `height`, `offsetX`, `offsetY`), `rangeX`/`rangeY` e `aiProfile.preferredRange` proporcionalmente nos 5 arquétipos (`common`, `jumper`, `ranged`, `duo`, `tank`).
- **Remoção do Mini-Chefão (`src/data/boss.js`, `src/constants/boss.js`, `src/data/music.js`, `src/systems/RunManager.js`, `src/scenes/controllers/BossEncounterController.js`, `src/scenes/MainScene.js`, `src/scenes/controllers/EnemyEncounterController.js`, `src/scenes/controllers/PhaseShopProgressionController.js`, `src/scenes/hooks/useMainSceneCombatStep.js`, `src/scenes/hooks/useMainSceneLifecycle.js`):** removido completamente o `Leão de Chácara (Mini-Chefão)` (dados, spawn, estado de run e testes).
- **Plataformas (`src/constants/platforms.js`):** aumentado `MIN_VERTICAL_GAP` para `Math.round(PHYSICS.PLAYER_BODY_HEIGHT * 1.24) + 16` (`85px`), mantendo alcance seguro com pulo simples.
- **Testes (`tests/characterScales.test.js`, `tests/phase10.test.js`, `tests/expansion.test.js`):** adicionados testes de escala dos inimigos e `MIN_VERTICAL_GAP`, e removidas referências ao Mini-Chefão.

### Bugfix: Oscilação de IA de Inimigos e Clones em Cantos e Plataformas (Issue #11)
- **Navegação compartilhada (`src/systems/PlatformNavigation.js`, `src/constants/enemies.js`):** criadas funções puras reutilizadas por `EnemyAI` e `SummonFighter` para zona morta + histerese horizontal (`resolveHorizontalHysteresis`), trava de `facing`, subida direta através de plataformas *one-way* (`computeTakeoffPoint` / `planPlatformNavigation`), *drop-through* seguro (evitando buracos abaixo) e detecção de bloqueio em cantos/bordas/buracos (`isDirectionBlocked`).
- **IA de inimigos e *drop-through* (`src/systems/EnemyAI.js`, `src/entities/Enemy.js`, `src/scenes/hooks/useMainSceneLifecycle.js`):** adicionados `Enemy.isDroppingThrough()` / `triggerDropThrough()` conectados a `shouldCollideWithPlatform` em `enemyGroup`; aplicada proteção de cantos/buracos para *flanking*, *ranged* encurralado e `avoidsPlayer`; adicionada histerese de seleção de alvo (player vs. clones); e bloqueada aplicação de `separationForce` quando o inimigo está parado em zona morta.
- **IA de clones/invocações (`src/entities/SummonFighter.js`):** migrada a navegação de combate e acompanhamento do dono para `planPlatformNavigation` e `resolveHorizontalHysteresis` com *drop-through* e proteção de cantos/buracos.
- **Chão contínuo entre chunks e travessia de buracos (`src/systems/PlatformNavigation.js`, `src/systems/EnemyAI.js`, `src/entities/SummonFighter.js`):** fundidos `groundSegments` contíguos sem buraco (`mergeContiguousGroundSegments`), ignorados pulos passageiros do alvo no ar para não escalar plataformas à toa, removido `jump` forçado do detector anti-stuck em beira de buraco/pilha de inimigos, e liberado o modo `FLANKING` quando há buraco no caminho para permitir salto direto ou via plataforma-ponte.
- **Testes (`tests/ai_navigation_issue11.test.js`, `tests/phase4.test.js`):** adicionada suíte dedicada (9 cenários) cobrindo histerese, salto *one-way*, *drop-through*, cantos/flanking/ranged, clones, chão contínuo em chunks e travessia/parada segura em buracos; ajustado o teste de navegação em `phase4.test.js`.

### Bugfixes: Dano de Buraco nos Clones (#27), Limpeza de Especiais/Bebidas na Troca de Fase (#38) e Pausa de Animações (#28)
- **Dano de buraco nos clones (`src/entities/SummonFighter.js`):** adicionado `handlePitFall` espelhando o comportamento de `PlayerDamageHazardComponent.handlePitFall` (dano `PHYSICS.PIT_HAZARD.DAMAGE`, proteção de recuperação `RECOVERY_PROTECTION_MS`, bounce para fora do buraco com `BOUNCE_VELOCITY_Y` / `BOUNCE_FORWARD_VX` em direção a `safeLandingX`, som `PIT_BOUNCE` e efeito visual `pitBounce`), sem teleportar o clone para o Piri ao cair em buracos.
- **Limpeza de especiais e bebidas na troca de fase (`src/systems/AbilityRuntime.js`, `src/scenes/controllers/PhaseShopProgressionController.js`):** adicionado `AbilityRuntime.endActive(reason)` e atualizado `handlePhaseChanged` para chamar `specialRuntime.reset()`, `abilityRuntime.endActive('phase_change')`, ocultar `cssOverlay`, restaurar `physics.world.timeScale = 1` e limpar bebidas/efeitos ativos (`drinkEffectManager.clear` + `_syncPlayerDrinkFeedback`), preservando a barra de especial acumulada.
- **Pausa de animações de sprites (`src/scenes/MainScene.js`):** adicionado `_syncAnimationsPaused(paused)` controlando `anims.pauseAll()` / `anims.resumeAll()` sempre que o jogo estiver pausado (menu de pausa, loja, guia de combos ou modal secreto), com restauração garantida em `_cleanupScene()`.

### Rebalanceamento de Carga (3x), Pausa/Zoom Dramático e Buffs de Especiais na HUD (Issue #5)
- **Carga de especiais 3x mais lenta (`src/systems/SpecialMeterSystem.js`):** adicionado `CHARGE_DIVISOR: 3` e divididos os ganhos por acerto por `3` (`HIT_GAIN_BASIC: 0.34 / 3`, `HIT_GAIN_COMBO: 0.58 / 3`, `HIT_GAIN_SUMMON: 0.17 / 3`).
- **Pausa dramática e zoom cinematográfico (`src/constants/expansion.js`, `src/scenes/controllers/CameraDirector.js`, `src/scenes/MainScene.js`, `src/systems/CharacterSpecialRuntime.js`, `src/systems/AbilityRuntime.js`):** implementado super-flash via `CameraDirector` (`triggerSpecialDramaticFocus` / `stepSpecialFreeze` / `stepCameraImpactDuringPause`) com pausa de `1.2s` e zoom `1.45x` para Especiais (`1–3`) e pausa de `2.0s` e zoom `1.75x` para Super (`6/6`), centralizando no jogador durante o congelamento e retornando suavemente a `1.0x` ao liberar o efeito. Para a Melissa: **MILO HOJE** aplica o zoom `1.45x` simultaneamente durante sua própria pausa/dança/luzes (`2.2s`), voltando imediatamente a `1.0x` ao encerrar; **PAULISSA** aguarda `1s` da Melissa parada sob zoom `1.45x` antes da entrada do Paulo (`2.2s` total); e **Velha Barreira** usa `1s` de pausa inicial mantendo o zoom `1.75x` durante toda a animação bebendo.
- **Integração de buffs na HUD (`src/systems/CharacterSpecialRuntime.js`, `src/systems/AbilityRuntime.js`, `src/scenes/controllers/DrinkEncounterController.js`, `src/scenes/hooks/useMainSceneCombatStep.js`, `src/ui/hud/HudRightColumn.js`, `src/ui/Hud.js`):** corrigida a referência `scene.characterSpecialRuntime` → `scene.specialRuntime`, criado `collectActiveHudEffects(scene)` para unificar bebidas + buffs temporários de especiais + stacks de fase da Melissa + Supers ativos no painel de buffs à direita com layout por item (sem sobreposição de texto) e sem barra de progresso em buffs de fase (`shouldShowEffectProgressBar`).
- **Testes (`tests/specials_rebalance_camera_hud.test.js`):** adicionada suíte unitária com 7 casos cobrindo carga `3x`, pausa/zoom de Especiais vs. Super, super-flash e integração de buffs na HUD.

### Reformulação dos Especiais do Tonegi (Issue #8)
- **Especial 1 — Pisa Ligeiro (`src/data/specials.js`, `src/systems/CharacterSpecialRuntime.js`, `src/scenes/controllers/DrinkEncounterController.js`):** movido para o Slot 1 (`1/6`), removida câmera lenta, mantida transformação em formiga (`ant_css`) com buff de `2x` velocidade de movimento e ataque por `5s` via `setSpecialModifiers` (`StatCalculator`) e exibido na HUD de buffs via `getActiveBuffs()`.
- **Especial 2 — O que você faria nesta situação? (`src/data/specials.js`, `src/systems/CharacterSpecialRuntime.js`):** movido para o Slot 2 (`2/6`), mantém visual de queijo (`cheese_css`), aplica slow-motion `2x` menos devagar (`worldTimeScale: 0.2`, `playerTimeScale: 2/3`) por `5s`, aplica filtro preto e branco (`grayscale(100%)`) no canvas e emite rastro visual de velocidade (`dashAfterimage` + `streaks`) ao se movimentar.
- **Super — Revolução Armada (`src/data/abilities.js`, `src/data/characters.js`, `src/systems/AbilityRuntime.js`, `src/systems/CharacterSpecialRuntime.js`):** renomeado de `"Revolução"` para `"Revolução Armada"`, escala o Tonegi dinamicamente para o `bodyScale` do Açougueiro durante o Super (restaurando ao término), encerra transformações ativas ao iniciar e bloqueia ativação dos slots `1/2/3` enquanto ativo sem consumir barra.
- **Testes (`tests/specials_and_characters.test.js`, `tests/specials_and_kits.test.js`):** atualizada cobertura unitária para os novos slots, multiplicadores, slow-motion P&B, rastro visual, escala do Açougueiro e bloqueio de especiais.

### Rebalanceamento dos Clones (Piri e Paque) e Especial 2 "Chamar Cipaquers" (Issue #7)
- **Clones Piri e Paque (`src/systems/CharacterSpecialRuntime.js`, `src/entities/SummonFighter.js`, `src/systems/SummonManager.js`):** nomeados como `Piri` (verde atual `0x10b981` / tint `0xa7f3d0`) e `Paque` (verde mais claro `0x6ee7b7` / tint `0xd1fae5`), com velocidade de movimento e de ataque reduzidas em `2x` para todas as invocações (`SummonFighter`).
- **Ganho de especial das invocações (`src/systems/SpecialMeterSystem.js`, `src/scenes/hooks/useMainSceneLifecycle.js`):** ajustado para exatamente `50%` do ganho do jogador principal (`SUMMON_GAIN_MULTIPLIER = 0.5`: `0.17` básico / `0.29` combo), repassando `isCombo` nos acertos das invocações.
- **Especial 2 — Chamar Cipaquers (`src/data/specials.js`, `src/constants/styleguide.js`, `src/systems/CharacterSpecialRuntime.js`):** atualizado para `"Chamar Cipaquers"` (`id: 'chamar_cipaquers'`, `shortLabel: 'CPQ'`) com rotação sequencial em loop contínuo `Mary → Roger → Kiki → Tonegi` (`statRatio: 1.0`, `combatMode: 'mixed_combos'`, placeholders procedurais para Roger/Kiki e reutilização do spritesheet do Tonegi até entrega da Issue #21).
- **Testes (`tests/piri_clones_and_cipaquers.test.js`, `tests/specials_and_characters.test.js`, `tests/specials_and_kits.test.js`):** adicionada cobertura unitária completa para os critérios de aceite da Issue #7.

### Novos Especiais do Açougue — Etapa 4: Catálogo Final, Integração & Documentação (Issue #10)
- **Catálogo oficial (`src/data/specials.js`):** atualizada a lista `CHARACTER_SPECIALS.acougue` com **Magicada** (`1/6`), **Marmita** (`2/6`) e **Gigante da USP** (`3/6`), preservando *Terça do Cantinho* (Super) e os efeitos legados `cobra_beam` / `pyrotechnics` no `ComboEffectRuntime`.
- **Regressão e docs (`tests/butcher_specials.test.js`, `docs/GAME_DESIGN.md`, `docs/PROGRESS.md`):** adicionados testes de integração ponta a ponta dos 3 slots via `tryActivateSlot` + `SpecialMeterSystem`, preservação de *Terça do Cantinho* e documentação completa do kit.

### Novos Especiais do Açougue — Etapa 3: Marmita & Pausa de Ação (Issue #10)
- **Visual e hook de sprite (`src/systems/specials/ButcherSpecialVisuals.js`):** criada coreografia da Marmita com detecção automática de animação `eat_marmita` (preparada para issue #23) e fallback procedural de marmita com ketchup e mastigação escalado por `giantScale`.
- **Pausa de ação e sinergia de cura (`src/systems/CharacterSpecialRuntime.js`, `src/scenes/MainScene.js`):** implementado `acougue_marmita` congelando o mundo e física por `1200ms` (`isActionPaused()`, `worldTimeScale: 0`), sem descontar o timer do *Gigante da USP*, aplicando cura de `50%` (normal) ou `75%` (`50% × 1.5` durante *Gigante da USP*) ao concluir a animação, além de exibir *Gigante da USP* em `getActiveBuffs()` na HUD.
- **Testes (`tests/butcher_specials.test.js`):** adicionados testes para pausa global de `1200ms`, bloqueio de reativação durante a pausa, preservação do timer gigante e cura `50%` vs `75%`.

### Novos Especiais do Açougue — Etapa 2: Magicada (Issue #10)
- **Projétil perfurante e carta de Magic (`src/entities/PlayerProjectile.js`):** adicionados suporte a `piercing` (1 acerto por carta por inimigo via `hitTargets`), estilo procedural `visualStyle: 'magic_card'` com moldura/cor de mana, `cardScale` proporcional na hitbox/visual e fade-out rápido no final do trajeto.
- **Registro de projéteis (`src/systems/ComboEffectRuntime.js`):** exposto `addProjectile()` para reutilizar o mesmo loop de update/colisão de projéteis do jogador.
- **Runtime *Magicada* (`src/systems/CharacterSpecialRuntime.js`, `tests/butcher_specials.test.js`):** implementado `acougue_magicada` disparando 7 cartas em arco semicircular superior (`-180°` a `0°`), `ignoreGround: true`, `maxRange: 520` e escala `4×` durante *Gigante da USP* mantendo o mesmo dano base.

### Novos Especiais do Açougue — Etapa 1: Base de Stats/Escala & Gigante da USP (Issue #10)
- **Limites de modificadores (`src/constants/upgrades.js`):** ampliados `MIN_MOVE_SPEED_MULTIPLIER` (`0.45 → 0.15`), `MIN_ATTACK_SPEED_MULTIPLIER` (`0.45 → 0.25`) e `MAX_BODY_SCALE` (`2.0 → 6.5`) para suportar exatamente `4×` escala, `1/3` movimento e `1/2` velocidade de ataque do Açougueiro gigante.
- **Canal dedicado de modificadores (`src/entities/PlayerState.js`):** adicionado `specialModifiers` / `setSpecialModifiers()` separado de `abilityModifiers`, permitindo coexistência de *Gigante da USP* com o Super *Terça do Cantinho*.
- **Hitbox melee proporcional (`src/combat/CombatSystem.js`):** escalada a hitbox melee pelo fator de gigantismo (`currentBodyScale / baseBodyScale`) estendendo o alcance vertical até o nível dos pés do atacante para atingir inimigos no chão sem alterar dano base.
- **Runtime *Gigante da USP* (`src/systems/CharacterSpecialRuntime.js`, `tests/butcher_specials.test.js`):** implementado `acougue_giant_usp` (`12s`, renovável sem empilhar escala, encerramento limpo ao expirar/morrer/resetar) e helpers `isButcherGiantActive()` / `getButcherGiantScale()`.

### Spritesheet Completo da Melissa Velha (`7×4` — Super *Velha Barreira*)
- **Spritesheet dedicado (`public/characters/melissa_old_sheet.png`):** criado sheet `7×4` (`512×896`, 28 frames `128×128`) fiel aos frames `30..31` de `melissa_sheet.png` (cabelo branco longo ondulado, rugas faciais de idosa e mesma roupa gótica), alinhado frame a frame com a mesma âncora (`centerX`, `bottomY`, `baseScale: 0.58`, `originY: 122/128`) das linhas `0..6` da Melissa normal (`idle`, `walk`, `jump`, `dash`, `light`, `heavy`, `special`, `hurt`, `ko`).
- **Integração no runtime (`src/data/characters.js`, `src/entities/renderers/PlayerRenderer.js`):** registrado `EXTRA_SPRITESHEETS.melissa_old` (`sprite_melissa_old`, pré-carregado automaticamente pelos hooks da `MainScene`) e adicionada troca dinâmica na forma `old_melissa` para todas as animações, preservando o tint roxo (`0xd8b4fe`), a aura rosa/dourada e o fallback seguro para `old_idle`/`old_walk` quando a textura dedicada não estiver carregada.
- **Testes (`tests/spritesheet_integration.test.js`):** adicionado teste cobrindo registro, alinhamento de configuração, troca dinâmica para `sprite_melissa_old`, tint `0xd8b4fe`, retorno para `sprite_melissa` e fallback.

### Spritesheets Base de Inimigos & Recolorização HSL (Issue #13)
- **Spritesheets base (`public/enemies/enemy_standard_sheet.png`, `public/enemies/enemy_agile_sheet.png`):** geradas e processadas (`512×384`, `3×4` = 12 frames `128×128`) na proporção do Piri com corpo liso `#3d4252` e 2 olhos brancos luminosos. (`enemy_heavy_sheet.png` do Tank pausada por `HTTP 429`, mantendo fallback procedural).
- **Recolorização HSL por arquétipo (`src/systems/EnemyPaletteSystem.js`, `src/scenes/MainScene.js`):** gera texturas cacheadas por arquétipo girando apenas o Hue do corpo (mantendo saturação/escuridão do `#3d4252`) e aplicando a cor viva do arquétipo nos olhos.
- **Variações híbridas (`src/data/enemies.js`, `src/entities/Enemy.js`, `src/entities/renderers/EnemyRenderer.js`, `src/scenes/hooks/useMainSceneAssets.js`):** configurados `scaleX`/`scaleY`, `eyeColor`, pulsar do Tank, squash-and-stretch do Saltador e recuo do Atirador.

### Spritesheets Finais — Mari v3, Perna, Fit Car, Tonegi Formiga & Tonegi Fiat Mobi
- **Mari v3 (`public/characters/mari_sheet.png`):** regerada ainda mais gorda (plus-size acentuado) mantendo exatamente o mesmo formato de cabelo e o tom mais ruivo.
- **Perna (`public/characters/perna_sheet.png`, `EXTRA_SPRITESHEETS.perna`, `CharacterSpecialRuntime.js`):** spritesheet `2×4` (8 frames `128×128`) integrado no Especial *Chamar Perna* do Piri.
- **Fit Car (`public/characters/fit_car_sheet.png`, `EXTRA_SPRITESHEETS.fit_car`, `PlayerRenderer.js`):** spritesheet `2×2` (4 frames `256×128`, vazio e lotado com passageiros + faíscas) integrado no Super *O Fit se Calou* com fallback procedural (`drawCar`).
- **Tonegi Formiga (`public/characters/tonegi_ant.png`):** sprite `128×128` da formiga com a cabeça/bigode do Tonegi para o Especial *Pisa Ligeiro* (`CssSpriteOverlay.js`).
- **Tonegi Fiat Mobi (`public/characters/tonegi_mobi_sheet.png`, `EXTRA_SPRITESHEETS.tonegi_mobi`, `PlayerRenderer.js`, `Player.js`, `PlayerLocomotionComponent.js`):** spritesheet `2×2` (4 frames `256×128`) do Tonegi dirigindo o Fiat Mobi cinza com turbo ciano integrado no Especial *MOBIZILLA* com fallback procedural (`drawFiatMobi`).

### Spritesheet — Mari v2 (Mais Gordinha & Cabelo Mais Ruivo)
- **Mari v2 (`public/characters/mari_sheet.png`):** regerado o spritesheet `2×4` (`512×256`, 8 frames `128×128` transparentes) deixando o corpo mais gordinho e alterando apenas a cor do cabelo para um tom mais ruivo/castanho-avermelhado, mantendo exatamente o mesmo formato de cabelo.
- **Rastreador (`docs/SPRITESHEETS_TRACKER.md`):** marcado *Queijo com pelos* (`tonegi_cheese`) como mantido no fallback procedural e registrado novo bloqueio `HTTP 429` (~1h5m para reset) antes da geração de Perna, Fit Car e extras do Tonegi.

### Spritesheets em Pixel Art — Melissa v2 (Gótica), Paulo, Piri Completo & Mari
- **Melissa v2 (`public/characters/melissa_sheet.png`, `public/characters/melissa.png`, `PlayerRenderer.js`):** refeita com visual gótico (pele mais branca, menos musculosa, mais bochechuda, batom preto e saia preta plissada) e todos os 32 frames completos (`idle`, `walk`, `jump`, `dash`, `light`, `heavy`, `special`, `hurt`, `ko`, `velha_drink` bebendo Velho Barreiro e `old_idle`/`old_walk` da forma velha).
- **Piri Completo (`public/characters/piri_sheet.png`, `src/data/characters.js`):** adicionadas folhas C e D (`heavy`, `special` com aura verde, `hurt` e `ko`), totalizando os `28` frames completos.
- **Paulo & Mari (`public/characters/paulo_sheet.png`, `public/characters/mari_sheet.png`, `EXTRA_SPRITESHEETS`, `MelissaSpecialVisuals.js`, `CharacterSpecialRuntime.js`):** integrados sprites reduzidos do Paulo (usado no Especial 2 *PAULISSA* da Melissa) e da Mari (usada em *União PiMary* do Piri), com pré-carregamento e registro automático na `MainScene` preservando fallback procedural em testes headless.
- **Política e rastreador (`GEMINI.md`, `docs/SPRITESHEETS_TRACKER.md`):** registrada regra de até `3` tentativas em `HTTP 503` e parada imediata em `HTTP 429` (parada acionada na passada de refinamento da Mari; Perna gigante, Fit Car e extras do Tonegi preservados na fila).

### Documentação — Inventário Persistente de Spritesheets & Bloqueio de Capacidade
- **`docs/SPRITESHEETS_TRACKER.md`**: criado registro versionado com especificações visuais, referências de fotos (incluindo Paulo, Melissa v2 gótica, Piri C/D, Mari e Perna gigante), status frame a frame e histórico de bloqueios (`HTTP 503 UNAVAILABLE` no modelo `gemini-3.1-flash-image` durante a tentativa de gerar Melissa v2 Sheet A).

### Refatoração Arquitetural — Etapa 6 (Componentização e Hooks de `MainScene` e `Player`)
- **Componentização de `Player.js` (`src/entities/components/PlayerLocomotionComponent.js`, `src/entities/components/PlayerDamageHazardComponent.js`)**: separados locomoção/pulo/dash/gravidade assimétrica e dano/knockdown/agarrão/queda em buraco/escala corporal em componentes dedicados (`src/entities/Player.js`: `1.138 → 471` linhas; `-66,8%` acumulado desde `1.419`).
- **Hooks da `MainScene` (`src/scenes/hooks/useMainSceneAssets.js`, `src/scenes/hooks/useMainSceneLifecycle.js`, `src/scenes/hooks/useMainSceneCombatStep.js`)**: extraídos pré-carregamento de assets, bootstrap/atalhos/shutdown dos subsistemas e pipeline por frame de combate/especiais/Super/cortes visuais.
- **Controladores adicionais da `MainScene` (`src/scenes/controllers/EnemyEncounterController.js`, `src/scenes/controllers/PhaseShopProgressionController.js`)**: isolados ciclo de inimigos/projéteis e progressão de fases/lojas/Coquinho Extra/fim de run (`src/scenes/MainScene.js`: `2.107 → 664` linhas; `-82,4%` acumulado desde `3.780`, sem nenhum arquivo acima de `900` linhas em `src/`).

### Refatoração Arquitetural — Etapa 5 (Unificação das Cenas de Fim de Run)
- **Hook `EndRunSceneBase` (`src/scenes/hooks/EndRunSceneBase.js`)**: unificados inicialização de cena de encerramento (`setupEndRunScene`), áudio inicial, fade-in, atalhos (`Enter`/`Espaço`/`ESC`), transições para `MainScene`/`TitleScene` e formatação parametrizada de resumo (`formatEndRunSummaryLines`, mantendo reexports de `formatGameOverSummaryLines` e `formatVictorySummaryLines`).
- **Utilitário `coverImageScale` (`src/utils/display.js`)**: removida duplicação entre `TitleScene.js` e `GameOverScene.js`.
- **Validação com Vitest (Etapas 2–5)**: `8/12` arquivos (`65/72` testes) aprovados sem nenhuma regressão causada pelas 5 etapas da refatoração.

### Refatoração Arquitetural — Etapa 4 (Modularização de `Hud.js`)
- **Subcomponentes em `src/ui/hud/` (`CharacterGlassCard.js`, `HudRightColumn.js`, `BossHealthBar.js`)**: divididos o cartão glassmórfico do personagem/Super, a coluna direita (bebidas ativas + upgrades) e a barra de chefes em módulos coesos e reutilizáveis.
- **Fachada `src/ui/Hud.js`**: reduzida de `1.067` para `213` linhas (`-80%`), preservando todos os reexports de formatadores puros, tooltips e referências públicas.

### Refatoração Arquitetural — Etapa 3 (Separação Estado/Física vs. Renderização em Entidades)
- **`HumanoidSpriteHelper` (`src/entities/renderers/HumanoidSpriteHelper.js`)**: unificados helpers de flash/tint, reprodução de animação de spritesheet e sombra de solo entre `Player` e `Enemy`.
- **`PlayerRenderer` (`src/entities/renderers/PlayerRenderer.js`)**: isolada renderização procedural, spritesheet, formas de habilidade e FX do modo de força (`src/entities/Player.js`: `1.419 → 1.138` linhas, mantendo reexport de `drawStickFigure`).
- **`BrenoBossRenderer` (`src/entities/renderers/BrenoBossRenderer.js`)**: isolada toda a renderização vetorial do busto gigante, modo vulnerável e camada de ataques (`src/entities/BrenoBoss.js`: `1.252 → 782` linhas).
- **`EnemyRenderer` (`src/entities/renderers/EnemyRenderer.js`)**: isolada renderização de spritesheet, stick figure, Duplo, cordas do Malbec, telegraph de `WINDUP` e barra de HP (`src/entities/Enemy.js`: `870 → 691` linhas).

### Refatoração Arquitetural — Etapa 2 (Controladores de Domínio da MainScene)
- **`CameraDirector` (`src/scenes/controllers/CameraDirector.js`)**: centralizadas funções puras de hitstop/lookahead/impacto de combo (reexportadas em `MainScene.js`), câmera de UI livre de distorção, seguimento horizontal com limites do mundo e rotação composta da câmera.
- **`TrackColliderController` (`src/scenes/controllers/TrackColliderController.js`)**: isolada gestão de colisores de chão/plataformas (estáticas, móveis e desintegráveis), reposicionamento seguro pós-regeneração e checagem de queda em buraco.
- **`DrinkEncounterController` (`src/scenes/controllers/DrinkEncounterController.js`)**: isolados spawn, atração, coleta, feedback de sinergia, expiração e pós-processamento de embriaguez (`DrunkEffect` + `MusicDirector`).
- **`BossEncounterController` (`src/scenes/controllers/BossEncounterController.js`)**: isolada orquestração completa de `BrenoBoss` (incluindo `BrenoGirlfriend`, colapso de plataformas/destroços e *Cheirar Pó*), `miniBoss` e `boss` final.
- **Enxugamento de `MainScene.js`**: reduzido de `3.205` para `2.107` linhas (`-1.098` linhas nesta etapa), mantendo compatibilidade integral com métodos e reexports usados na suíte de testes.

### Refatoração Arquitetural — Etapa 1 (Utilitários Base, Textos Flutuantes e Extração de UI/Modais)
- **Utilitários centralizados (`src/utils/assetUrl.js`, `src/utils/entityBounds.js`)**: unificado `ASSET_BASE`/`resolveAssetUrl` em todos os módulos de dados, cenas e UI (`characters.js`, `music.js`, `MainScene.js`, `TitleScene.js`, `GameOverScene.js`, `CssSpriteOverlay.js`) e padronizada a leitura segura de origem/hurtbox (`getEntityOrigin`, `getEntityHurtbox`) em `CombatSystem.js`, `ComboEffectRuntime.js`, `EnemyAI.js`, `SpawnSystem.js`, `PlayerProjectile.js` e `MainScene.js`.
- **Textos flutuantes unificados (`src/ui/EffectsManager.js`, `src/entities/BrenoBoss.js`, `src/entities/BrenoGirlfriend.js`, `src/scenes/MainScene.js`)**: adicionado `spawnFloatingText` e suporte a `depth`/`scrollFactor` em `EffectsManager.floatingText`, removendo duplicações nas entidades do Boss 1 e no pickup de bebidas.
- **Extração de modais e overlays de `MainScene.js` (`src/ui/modals/SecretModeModal.js`, `src/ui/modals/PauseMenuModal.js`, `src/ui/ControlsHintBanner.js`, `src/ui/PhaseBannerOverlay.js`)**: isolados modal de DevTools (`12345`), menu de pausa, faixa de controles e seta/banner de fase, reduzindo `MainScene.js` de `3.780` para `3.205` linhas sem alterar contratos públicos ou gameplay.

### Reformulação do Sistema de Especiais (Seção 5), Spritesheets (Tonegi, Piri, Melissa), Melissa Jogável e Kits de Piri, Tonegi & Melissa
- **Spritesheets em Pixel Art (`public/characters/tonegi_sheet.png`, `public/characters/piri_sheet.png`, `public/characters/melissa_sheet.png`, `public/characters/melissa.png`)**: concluído o spritesheet completo do Tonegi (`32` frames incluindo linha 7 com martelo e foice e escala bem pequena), gerado Piri (`LUTO FIT` + laço de luto + carro) e Melissa (bandana vermelha, regata preta, colar de cruz, jeans azul + portrait).
- **Sistema de Especiais — Opção A (`src/systems/SpecialMeterSystem.js`, `src/data/specials.js`, `src/ui/SpecialMeterHud.js`, `src/systems/InputController.js`, `src/data/attacks.js`)**: novo medidor vertical de hits de `6` segmentos no lado direito com círculos **Lime Punch** (ativo) e **Branco** (inativo), custos escalonados (`1/6`, `2/6`, `3/6`, Super `6/6`), comandos por acorde (`Golpe 1/2/3 + Dash` e `3 Golpes` para Super com fallback `E`) e `SIMPLE_COMBOS` na `MainScene`.
- **Melissa como 4ª Personagem Jogável (`src/data/characters.js`, `src/scenes/TitleScene.js`, `src/systems/CharacterSpecialRuntime.js`, `src/systems/GoldenEventScheduler.js`, `src/systems/DrinkSystem.js`, `src/systems/UpgradeSystem.js`)**: implementados *MILO HOJE* (balsa + sono + `-10%` slow stackable na fase), *PAULISSA* (upgrade raro + `+5%` revendedor sem limite na fase), *PRIVILÉGIO WOKE* (top-3 bebidas mais raras `50%/35%/15%` + `+5%` frequência/raridade) e Super *Velha Barreira* (`10` doses acelerando → forma velha `100%` curada, mais lenta, `3×` força por `30s`, perdendo todos os stacks ao encerrar).
- **Reformulação do Piri (`src/entities/SummonFighter.js`, `src/systems/SummonManager.js`, `src/systems/AbilityRuntime.js`, `src/ui/AbilityVisuals.js`)**: *Piri e o Parque* (`2` clones `50%` stats, `basic_only`, formação lado → oposto → esquerda), *União PiMary* (Mari `100%`, `mixed_combos`), *Chamar Perna* (Perna `125%`, `combos_only`) e Super *O Fit se Calou* (`10s`, embarca clones no carro cheio e explode tudo ao final).
- **Reformulação do Tonegi (`src/systems/StatCalculator.js`, `src/ui/CssSpriteOverlay.js`, `src/entities/Player.js`, `src/systems/CharacterSpecialRuntime.js`, `src/systems/AbilityRuntime.js`)**: `attackSpeed: 1.35` padrão, *"O que você faria nesta situação?"* (`5s`, queijo com animações CSS `transform`/`filter`), *"Pisa Ligeiro"* (`6s`, formiga + CSS + câmera lenta extrema com Tonegi 3× mais lento), *MOBIZILLA* (Fiat Mobi cinza ultra dash AoE com rastro ampliado) e Super *Revolução* (`10s` invulnerável + `1.5×` move/attack speed + martelo e foice + vídeo/fundo comunista).
- **Testes automatizados**: criada suíte `tests/specials_and_kits.test.js` e atualizada `tests/spritesheet_integration.test.js` (`5/5` arquivos, `28/28` testes aprovados no Vitest).

### Boss 1 — Breno & NPC Namorada do Breno
- **Conceito, HP e Máquina de Estados (`src/constants/boss.js`, `src/data/boss.js`, `src/entities/BrenoState.js`, `src/systems/BrenoAI.js`)**: implementado o Boss 1 — Breno (gigante estilo Momodora no fundo da arena, invulnerável enquanto estiver lá atrás), com HP calculado dinamicamente via `DamageCalculator` a partir do combo simples (`Z→Z→Z`) para ~10 quedas sem trava de dano por queda.
- **NPC Namorada do Breno & EXPOSED NO FACEBOOK (`src/entities/BrenoGirlfriend.js`, `src/entities/BrenoBoss.js`)**: adicionada NPC invulnerável que se reposiciona aleatoriamente a cada ciclo com balões de torcida (`"Vai, Breno!"`, `"Você consegue!"`, `"Vai, amor!"`); ao ser agarrada por engano durante *Roubar 20 Reais*, exibe `"-20 reais"` e dispara o raio sonoro `"EXPOSED NO FACEBOOK!"`, derrubando Breno de cabeça na arena por 5s vulnerável a todos os ataques.
- **Golpes do Breno (`src/entities/BrenoBoss.js`, `src/entities/EnemyProjectile.js`, `src/entities/Player.js`, `src/scenes/MainScene.js`, `src/ui/Hud.js`, `src/systems/RunManager.js`)**: implementados *Bater no Chão* (telegraph + sombra + dano direto + terremoto com knockdown de ~1.2s evitável por pulo/dash), *Fetinho* (5 projéteis em linha reta espaçados por ~0.25s), *Roubar 20 Reais* (agarrão com mash rápido de Z/X/C e dano + `"-20 reais"` a cada 1s) e *Cheirar Pó* (golpe aleatório do pool que ativa 10s de filtro vermelho, tremor contínuo e spam sem cooldown de *Bater no Chão* e *Fetinho*).
- **Testes automatizados**: criada suíte `tests/boss1_breno.test.js` cobrindo máquina de estados, cálculo de HP, agarrão na Namorada -> Exposed -> janela de 5s, escape do agarrão por mash, *Bater no Chão*, *Fetinho* e modo *Cheirar Pó* de 10s.
- **Reformulação geral do Boss 1 — Breno (`src/constants/boss.js`, `src/entities/BrenoState.js`, `src/entities/BrenoBoss.js`, `src/entities/BrenoGirlfriend.js`, `src/entities/EnemyProjectile.js`, `src/systems/HorizontalTrackSystem.js`, `src/scenes/MainScene.js`)**: movido para o fim da Fase 2 (`50` abates); busto gigante ocupando a tela toda com metade inferior fora da tela (`depth: -8`), câmera/arena travadas e colapso das plataformas elevadas na entrada; escalonamento progressivo de frequência em 3 fases (*Fetinhos* 1x → 3x aos 50% → 5x aos 25% com deslocamento lateral entre rajadas e explosão AoE; duas mãos aos 25%) sem exibir `"50%"`/`"25%"` na UI; tremor forte contínuo + rotação visual suave da tela (`±2.75°`) aos 25%; *Cheirar Pó* constante a partir dos 50% de vida; UI minimalista `Faça combos 0/3..2/3`; e cena cinematográfica na Namorada (impacto/machucada + expressão de pânico do Breno → fala indignada → explosão sonora `"EXPOSED NO FACEBOOK!"` direto no Breno).

### Spritesheet em Pixel Art do Açougueiro e Sistema de Animações por Sprite
- **Asset do Açougueiro (`public/characters/acougue_sheet.png`)**: criada spritesheet transparente `512×896` (`4×7` frames de `128×128`) em pixel art estilo *Scott Pilgrim vs. The World* com animações de `idle`, `walk`, `jump`, `dash`, `light`, `heavy`, `special`, `hurt` e `ko`.
- **Carregamento e Registro de Animações (`src/systems/SpriteAnimationSystem.js`, `src/data/characters.js`, `src/scenes/MainScene.js`)**: adicionado módulo reutilizável para pré-carregar spritesheets no `preload()` e registrar animações do Phaser no `create()` para qualquer personagem ou inimigo com `spritesheet` configurado.
- **Substituição de Stickman e Preservação de VFX (`src/entities/Player.js`, `src/entities/Enemy.js`)**: entidades configuradas com spritesheet passam a renderizar via `Sprite` sem alterar física, hitboxes, combos ou IA, mantendo squash & stretch, flash de dano (`setTintFill`), sombra no chão, aura de bebida (`spriteUnderlay`) e aura/chamas do modo de força (`powerFx`).
- **Testes automatizados**: adicionada suíte `tests/spritesheet_integration.test.js` cobrindo carregamento, registro idempotente das 9 animações, resolução de estados, fallback para stickman e preservação dos efeitos visuais.
- **Remoção do giro no segundo pulo (`src/entities/Player.js`)**: removida a rotação visual de 360° (`doubleJumpSpinTimerMs` / `setAngle`) ao executar o double jump.

### Etapa 7 — Combos em Camadas, Ataque Ranged (`C`) & Super por Tempo (60s)
- **Botão `C` convertido para Tiro / Ranged (`src/data/attacks.js`, `src/constants/combat.js`, `src/entities/PlayerProjectile.js`, `src/combat/CombatSystem.js`)**: `BASIC_ATTACKS.SPECIAL` agora dispara um projétil na direção do jogador (`PlayerProjectile`) com dano centralizado via `DamageCalculator`, suporte a explosão AoE e preservação da janela de combo em sequências com `C`.
- **Tabela de 8 Combos com Exclusividade e Prioridade de Prefixo (`src/data/attacks.js`, `src/combat/ComboSystem.js`, `src/systems/ComboEffectRuntime.js`, `src/ui/ComboGuide.js`, `src/scenes/MainScene.js`)**: implementados *Soco Espanca Noia* (`Z→Z→Z`), *Chute Mata Professora* (`X→X→X`), *Explosão Anti Passarinho* (`Z→X→C`), *GORFO SECRETO DA COBRA* (`Z→X→Z→C→C`, laser líquido de 3s também ativado ao tomar **Cachaça de Cobra**), *PIROTECNIA* (`X→Z→X→Z→C`, AoE flamejante), *MARMITÃO NO COFFEE CORNER COM KETCHUP* (`C→C→Z→X→Z`, exclusivo Açougue, cura 50% do HP), *MANIFESTAÇÃO COMUNISTA* (`C→Z→X→C→X`, exclusivo Tonegi, placa + `tonegi-combo-comunismo.jpg` + invocação de comunistas vermelhos) e *Six or Seven* (`Z→X→C→Z→X→C→Z`, overlay transparente `combo-67.png` + raios de `"6"` e `"7"` atingindo todos os inimigos).
- **Super por Tempo (60s) e Buffs em Tonegi e Piri (`src/data/abilities.js`, `src/systems/AbilityRuntime.js`, `src/entities/Ant.js`, `src/systems/AntManager.js`, `src/ui/Hud.js`, `src/data/characters.js`)**: recarga unificada para `60000ms` (`chargeType: 'cooldown'`); Piri recebeu duração ampliada (`9500ms`) e overlay `piri-super.png`; Tonegi invoca **mini-tonegis** que perseguem e atacam inimigos; Açougue manteve a chuva de Cantinho do Vale.
- **Novos combos, ajuste no Six or Seven e remoção de subtítulos (`src/data/attacks.js`, `src/entities/PlayerProjectile.js`, `src/entities/Enemy.js`, `src/systems/EnemyAI.js`, `src/entities/Ant.js`, `src/systems/AntManager.js`, `src/systems/AbilityRuntime.js`, `src/systems/ComboEffectRuntime.js`, `src/ui/ComboGuide.js`)**: removidos todos os subtítulos dos anúncios de especiais/combos; *Six or Seven* passou a usar sequência `Z→C→X→X→Z→C→X` com 40 projéteis `"6"`/`"7"` de longo alcance (`940px`) causando dano apenas por colisão (sem dano global automático); adicionados **Chamar Perna e Bruno** (exclusivo Piri, `C→X→Z→C→Z`), **Garras da Tia Lia** (`X→C→Z→X→C`) e **Prisão do Malbec** (`X→X→C→Z→C`, prende inimigos próximos com cordas por 3s).
- **Testes automatizados**: criada/expandida suíte `tests/etapa7_combos.test.js` e atualizados `tests/phase3.test.js`, `tests/combat_fluidity.test.js` e `tests/expansion.test.js`.

### Etapa 6 — Mecânicas Especiais (Duplo, Tank Super Armor/Arremesso, Ranged Projéteis), Nomes nos Inimigos e Estética das Fases 2 e 4
- **Nomes por Fase e Variantes de Tank (`src/entities/Enemy.js`, `src/data/enemies.js`, `src/constants/expansion.js`)**: adicionados `PHASE_ENEMY_NAMES` (listas das Fases 1–4: Praça da Liberdade, Vagabaile, Vergueiro e Madame), `TANK_VARIANTS` (`Camilão do Pneu` roxo, `Walitaverso afeminado` rosa, `Gordona punk` lilás claro) e `resolveEnemyIdentity()`, exibindo o nome sorteado por fase/arquétipo no `nameLabel` acima de cada inimigo.
- **Duplo de mãos dadas (`src/entities/Enemy.js`, `src/data/enemies.js`)**: renderização de 2 personagens conectados pelas mãos (`visual` + `visualPartner`) permanecendo juntos até o fim do KO, com avanço sincronizado durante `ATTACKING` e hitbox alargada.
- **Tank com Super Armor, Variantes e Arremesso (`src/data/enemies.js`, `src/constants/enemies.js`, `src/systems/CharacterAppearanceSystem.js`, `src/entities/Enemy.js`, `src/entities/Player.js`)**: corpo ampliado e mais gordo (`extraFat: true`, `scale: 1.65`) com variantes roxo/rosa/lilás claro, telegraph de `WINDUP` reforçado, Super Armor em `WINDUP`/`ATTACKING` quebrável apenas por golpes pesados ou Combo Finishers, e ataque assinatura que arremessa o player (`TANK_THROW`) seguido de `RECOVERING` punível.
- **Ranged com Projéteis (`src/entities/EnemyProjectile.js`, `src/entities/Enemy.js`, `src/scenes/MainScene.js`)**: disparo de projétil telegrafado ao fim do `WINDUP` com colisão, dano e limpeza automática em impacto/limites/chão.
- **Estética das Fases 2 e 4 (`src/constants/expansion.js`, `src/ui/ArenaBackdrop.js`, `src/scenes/MainScene.js`)**: Fase 2 (**Vagabaile**) em balada mais clara e iluminada; Fase 4 (**Madame**) bem mais escura com luzes de balada piscando freneticamente atrás das entidades (`depth: -14`), mantendo legibilidade total.
- **Testes automatizados**: adicionada suíte `tests/etapa6_special_mechanics.test.js`.

### Etapa 5 — Reformulação de Inimigos, Spawn Director por Fase e IA Coordenada
- **Catálogo dos 5 Arquétipos e Constantes (`src/data/enemies.js`, `src/constants/enemies.js`, `src/entities/EnemyState.js`, `src/entities/Enemy.js`)**: catálogo reestruturado para `common`, `jumper`, `ranged`, `duo` e `tank`, cada um com `aiProfile` (`preferredRange`, `hesitationMs`, `superArmor`, `canJumpPlatforms`, `attackStyle`), estado `ENEMY_CONFIG.STATES.FLANKING` e tabela `ENEMY_CONFIG.PHASE_SPAWN_TABLE` com pesos e limites simultâneos das 4 fases.
- **Spawn Director por Fase (`src/data/enemies.js`, `src/systems/SpawnSystem.js`, `src/scenes/MainScene.js`)**: adicionados `pickEnemyTypeForPhase()`, `countActiveEnemyTypes()` e `SpawnSystem.selectEnemyType()`, sorteando arquétipos pelos pesos da fase atual e respeitando os limites simultâneos de `ranged`, `duo` e `tank`.
- **IA Coordenada (`src/systems/EnemyAI.js`)**: adicionados `resolveAttackTokens()` (máx. 2 inimigos em agressão direta simultânea), `assignFlankSide()` (cercamento `FLANKING`/`CIRCLING` esquerda/direita), `hesitationMs` na promoção para atacante e comportamentos dedicados para `jumper` (saltos/investidas aéreas), `ranged` (distância preferencial, recuo próximo e disparo) e `tank` (marcha pesada sem pular plataformas).
- **Testes automatizados**: adicionada suíte `tests/enemy_redesign_ai.test.js` e atualizado `tests/expansion.test.js`.

### Combos exigindo acerto em alvo
- **Reset de sequência ao errar (`src/combat/CombatSystem.js`)**: ao concluir a fase `ATTACKING` sem atingir nenhum alvo (`hitTargetIds.size === 0`), `comboSystem.reset()` é acionado, tornando impossível encadear ou finalizar combos atacando o ar.

### Feedback Cinematográfico de Combos e Sequência de Derrota (KO)
- **Zoom progressivo, distorção de câmera e áudio por sequência (`src/constants/expansion.js`, `src/ui/EffectsManager.js`, `src/scenes/MainScene.js`)**: adicionado `CINEMATIC_CONFIG.COMBO_IMPACT` com pulso sutil de zoom (`1.05x` -> `1.12x` -> `1.24x`), rotação leve sem acúmulo quando `DrunkEffect` está inativo, `EffectsManager.impactDistortion()` (shake e flash no clímax) e peso sonoro escalonado (`ATTACK_LIGHT` -> `ATTACK_HEAVY` -> `COMBO_HIT`), retornando sempre suavemente para `1.0x` e rotação `0`.
- **Sequência de KO dos inimigos (`src/constants/enemies.js`, `src/entities/Enemy.js`, `src/scenes/MainScene.js`)**: adicionado `ENEMY_CONFIG.KO` e ciclo `airborne -> grounded -> fading -> done` em `Enemy.updateKO()`: ao zerar o HP, o inimigo é lançado na direção do golpe com arco vertical, deita encostado no chão (compensação vertical em `syncVisualToBody`) sem executar IA nem causar dano, e desaparece em fade-out antes de ser destruído por `_pruneDeadEnemies()`.
- **Testes automatizados**: adicionada suíte `tests/cinematic_ko.test.js` cobrindo progressão/retorno de zoom e rotação, áudio escalonado, arremesso/queda/fade-out de KO e limpeza diferida.

### Ajuste no Catálogo de Bebidas — Caseirinha da Casa
- **Remoção de `chevette` e nova hierarquia (`src/data/drinks.js`, `src/scenes/MainScene.js`)**: removida a bebida `chevette`; `caseirinha_da_casa` herdou o sprite `images.jpg` (`drink_caseirinha_da_casa`) e passou a ocupar o topo da raridade (`rarityRank: 7`, `rarityWeight: 1`, `isSpecial: true`, com destaque sonoro `SPECIAL_DRINK`, aura dourada e banner ao aparecer). Pesos rebalanceados para `58, 38, 26, 15, 8, 4, 1`, e fallback de recompensa do Mini-Chefão ajustado em `MainScene.js`.

### Plano de Fluidez de Gameplay — Etapa 5 e Etapa 6: Hitstop com Buffer, Launcher/Juggle e Game Feel Visual
- **Hitstop escalonado e Input Buffer (`src/constants/expansion.js`, `src/scenes/MainScene.js`)**: adicionado `CINEMATIC_CONFIG.HITSTOP_BY_CATEGORY` (`LIGHT`, `POGO`, `HEAVY`, `SPECIAL`, `COMBO`) com `resolveHitstopDuration()`; `MainScene.update()` continua lendo e enfileirando intenções de ataque/pulo/dash durante `hitstopTimerMs > 0` para execução imediata ao fim do hitstop.
- **Launcher, Air Juggle, Atrito e Hit-Shake (`src/constants/enemies.js`, `src/data/attacks.js`, `src/entities/Enemy.js`)**: adicionados `knockbackY` e `hitstunMs` nos golpes; `Enemy.onHit()` aplica launcher, lift vertical de air juggle em inimigos já no ar, `hitstunMs` do golpe e micro-vibração visual (`hitShakeTimerMs`), enquanto o estado `HURT` aplica atrito horizontal exponencial.
- **Squash & Stretch e Poeira (`src/entities/Player.js`, `src/ui/EffectsManager.js`, `src/scenes/MainScene.js`)**: adicionado `stepSquashStretch()` com retorno exponencial para `(1, 1)` no pulo, aterrissagem e dash sem alterar a hitbox física, além de `EffectsManager.dustPuff()` acionado via evento `player:dust` ao decolar, aterrissar e mudar bruscamente de direção.
- **Câmera Dinâmica e Telegraph (`src/constants/platforms.js`, `src/scenes/MainScene.js`, `src/entities/Enemy.js`)**: adicionado `computeDynamicLookahead()` com suavização por direção/velocidade e limite `CAMERA_LOOKAHEAD_MAX_X`, e indicador visual pulsante acima da cabeça do inimigo durante `WINDUP`.
- **Testes automatizados**: adicionada suíte `tests/impact_and_gamefeel.test.js` cobrindo hitstop escalonado, buffer durante hitstop, launcher/juggle/atrito, squash & stretch, poeira e lookahead dinâmico.

### Plano de Fluidez de Gameplay — Etapa 3 e Etapa 4: Controles, Combate Fluido e Combate Aéreo / Pogo
- **Controles e Drop-Through (`src/constants/controls.js`, `src/entities/Player.js`)**: `DASH` alterado para `['F', 'ZERO', 'NUMPAD_ZERO']` (removendo `SHIFT`); `startDropThrough()` agora também é acionado ao pressionar `S`/`DOWN` no chão.
- **Animação explícita de Pulo Duplo (`src/entities/Player.js`, `src/ui/EffectsManager.js`, `src/scenes/MainScene.js`)**: rotação completa de 360° (`doubleJumpSpinTimerMs`) no personagem + efeito `doubleJumpBurst` (anel de ar expansivo e partículas) disparado via evento `player:double-jump`.
- **Combate Fluido (`src/constants/combat.js`, `src/data/attacks.js`, `src/combat/CombatSystem.js`, `src/entities/Player.js`, `src/scenes/MainScene.js`)**: buffer antecipado ativo em `ATTACKING` e `RECOVERING` com expiração (`INPUT_BUFFER_WINDOW_MS = 180`), Hit-Cancel ao acertar ao menos 1 alvo, Dash-Cancel (`dashCancel()`), `lungeSpeed` nos ataques básicos e combos, e ajuste fino de `recoveryMs`.
- **Combate Aéreo e Pogo Bounce (`src/constants/physics.js`, `src/data/attacks.js`, `src/entities/Player.js`, `src/scenes/MainScene.js`, `src/ui/EffectsManager.js`)**: Air Stall (`AIR_ATTACK_STALL_MS = 120`, `AIR_ATTACK_MAX_FALL_VY = 60`), ataque `POGO` (`Down` + ataque no ar) com hitbox inferior, bounce vertical (`POGO_BOUNCE_VELOCITY = -480`) + `resetAirDash()` ao acertar alvo e feedback visual `pogoArc`.
- **Testes automatizados**: adicionada suíte `tests/combat_fluidity.test.js` e atualizado `tests/perspective_phases.test.js`.

### Plano de Fluidez de Gameplay — Etapa 2: Dash Tático, Air-Dash, Dash-Jump, Afterimages e Pulo Duplo
- **Pulo duplo (`src/constants/physics.js`, `src/entities/Player.js`)**: adicionado `JUMP.MAX_JUMPS = 2`, permitindo 1 pulo duplo no ar recarregado ao tocar o chão.
- **Dash tático e Air-Dash (`src/constants/physics.js`, `src/entities/Player.js`)**: duração reduzida para `165ms`, cooldown curto de `320ms`, limite de `1` air-dash até tocar o chão (com `resetAirDash()` para reuso no combate aéreo) e suspensão de gravidade (`vy = 0`, `setAllowGravity(false)`) durante o air-dash.
- **Dash-Jump (`src/entities/Player.js`)**: pular durante o dash no chão encerra o dash e aplica impulso horizontal extra (`DASH_JUMP_BOOST_X = 1.15`) conservando o momento no ar.
- **Controles (`src/constants/controls.js`)**: `S` e `DOWN` separados do `DASH` (mantendo `SHIFT` como tecla principal de Dash).
- **Afterimages (`src/ui/EffectsManager.js`, `src/scenes/MainScene.js`, `src/entities/Player.js`)**: silhuetas translúcidas com fade-out rápido (`dashAfterimage`) disparadas periodicamente durante o dash via evento `player:dash-afterimage`.
- **Testes automatizados**: adicionados testes em `tests/fluid_movement.test.js` para pulo duplo, cooldown do dash, air-dash único, suspensão de gravidade, `resetAirDash()`, dash-jump e afterimages; atualizado `tests/phase1.test.js`.

### Plano de Fluidez de Gameplay — Etapa 1: Movimentação e Pulo Fluidos
- **Parâmetros centralizados (`src/constants/physics.js`)**: velocidade base aumentada para `315` (`PLAYER_MOVE_SPEED`), velocidade de pulo ajustada para `-540` e blocos `MOVEMENT` (aceleração/desaceleração no chão e no ar + multiplicador de inversão) e `JUMP` (coyote time `100ms`, jump buffer `120ms`, jump-cut `0.5`, ápice, gravidade de queda, fast fall e drop-through).
- **Entrada de pulo e descida (`src/systems/InputController.js`)**: adicionados `isJumpJustPressed()`, `isJumpHeld()` e `isDownHeld()`, expondo `jumpJustPressed`, `jumpHeld` e `down` em `readMovementIntent()` mantendo compatibilidade com `jump`.
- **Física e game feel do jogador (`src/entities/Player.js`)**: implementados aceleração/desaceleração no chão e no ar (preservando `abilityMoveSpeed` e `hurtKnockback`), Coyote Time, Jump Buffer, Variable Jump Height (jump-cut), gravidade assimétrica (ápice reduzido, queda firme e fast fall) e Drop-Through.
- **Drop-Through em plataformas one-way (`src/systems/PlatformCollision.js`, `src/scenes/MainScene.js`)**: adicionados `isOneWayPlatform()` e `shouldCollideWithPlatform()` conectados como `processCallback` nos colliders do jogador com plataformas estáticas e móveis, permitindo atravessar plataformas one-way ao comandar para baixo + pulo sem atravessar o chão sólido.
- **Testes automatizados**: criado `tests/fluid_movement.test.js` cobrindo aceleração/desaceleração, coyote time, jump buffer, jump-cut, gravidade assimétrica, fast fall e drop-through; atualizados `tests/horizontal_gameplay.test.js` e `tests/perspective_phases.test.js` para compatibilidade.

### Unificação do Gameplay em 2D Lateral (`side_2d`)
- **Remoção de FPS 3D e Top-Down**: removidos `src/ui/Stage3DRenderer.js`, `src/ui/TopDownRenderer.js` e `src/systems/PerspectiveSystem.js`, consolidando o jogo exclusivamente em gameplay lateral 2D (`side_2d`) nas 4 fases.
- **Limpeza e simplificação de sistemas e entidades**: removidas flags e branches específicos de perspectiva (`firstPersonMode`, `topDownMode`, `laneZ`, `customRenderHidden`, `FP_JUMP`, `FP_DASH`, `TOP_DOWN_DASH`, `playPerspectiveTransition`) em `MainScene.js`, `Player.js`, `Enemy.js`, `Boss.js`, `Ant.js`, `Drink.js`, `GoldenCharacter.js`, `CombatSystem.js`, `EnemyAI.js`, `BossAI.js`, `HorizontalTrackSystem.js`, `InputController.js`, `controls.js`, `SpawnSystem.js`, `DrinkSystem.js`, `AntManager.js`, `AbilityRuntime.js`, `DevToolsController.js` e `EffectsManager.js`.
- **Preservação integral da progressão das 4 fases**: mantidos dificuldade escalonada, aberturas de fase, plataformas procedurais (`static` na Fase 1, `moving` na Fase 2, `crumbling` na Fase 3+), buracos com ricochete, combate, dash/slide, bebidas, upgrades, habilidades, chuva de formigas na Fase 4, Mini-Chefão e Boss Final.
- **Testes automatizados**: atualizados `tests/dev_tools.test.js` e `tests/perspective_phases.test.js` para validar a unificação em `side_2d` nas 4 fases.

### Dev Tools — Controle de Progressão de Fases (`12345`)
- **Exclusividade de desenvolvimento**: restringida a sequência `12345` e a modal de Dev Tools ao ambiente `import.meta.env.DEV` (`isDevEnvironment`).
- **Controle completo de fases na modal existente (`src/systems/DevToolsController.js`, `src/scenes/MainScene.js`)**: adicionados seleção direta entre as Fases 1 a 4, botão de avanço imediato para a próxima fase e alternância de progressão automática a cada `25` inimigos simulados, preservando o controle do Modo Imortal na mesma modal.
- **Sincronização de sistemas e simulação proporcional de build**: ao trocar ou avançar de fase, atualiza `PhaseSystem`, `DifficultySystem`, `ShopSystem`, `SpawnSystem`, `HorizontalTrackSystem`, `PerspectiveSystem` (`side_2d` -> `first_person_3d` -> `top_down`), `AntManager` (chuva de formigas na Fase 4), música e HUDs, além de sortear e aplicar upgrades e bebidas em quantidade proporcional à fase com os catálogos e sistemas reais (`UpgradeSystem`, `DrinkSystem`, `DrinkEffectManager`).
- **Testes automatizados**: adicionado `tests/dev_tools.test.js` cobrindo guarda de ambiente `DEV`, seleção direta das 4 fases, avanço imediato, progressão automática a cada 25 inimigos simulados e integração com a modal na `MainScene`.

### Configuração do projeto — Economia de tokens
- Adicionada a seção `## Economia de tokens` em `GEMINI.md` e atualizada a seção `14. Economia de contexto, tokens e desenvolvimento` em `docs/TECHNICAL_DECISIONS.md` (leitura por trechos/grep, atualização parcial de `PROGRESS.md`/`CHANGELOG.md`, agrupamento de chamadas por turno, Vitest filtrado e compacto, evitar subagentes em tarefas simples e respostas concisas).

### Mudança de Perspectiva — Primeira Pessoa 3D na Fase 2 e Top-Down nas Fases 3 e 4
#### Funcionalidades novas
- **`PerspectiveSystem` (`src/systems/PerspectiveSystem.js`)**: gerenciamento explícito de perspectivas por fase da run — Fase 1 em `side_2d` (estilo atual preservado), Fase 2 em `first_person_3d` (gameplay 3D em primeira pessoa) e Fases 3 e 4 em `top_down` (visão superior completa).
- **Fase 2 — Gameplay e Renderização 3D em Primeira Pessoa (`src/ui/Stage3DRenderer.js`, `src/entities/Player.js`, `src/combat/CombatSystem.js`, `src/systems/EnemyAI.js`, `src/systems/BossAI.js`)**:
  - Câmera FPS pura sem uso de mouse (`yaw = 0` frontal fixo, `worldToFirstPersonSpace`, `projectCameraPointFP`, `clipPolygonNear`) com *head-bob* em figura-8, *pitch* de salto/queda, *roll* de strafe, *kick* de impacto e variação de FOV no dash, renderizada em canvas único do Phaser (`depth < 19`, preservando `DrunkEffect` PostFX e `uiCamera` limpa).
  - Modelos 3D volumétricos reais readaptados da Fase 1 2D: cinemática inversa analítica em 3 eixos (`solveIK3D`), cilindros cônicos com escorço de perspectiva real por articulação (`_drawLimbFrustum3D`) e ordenação de profundidade por membro, preservando visor escuro, cores, escalas e todos os acessórios (`ninja_headband`, `rocket_shoes`, `concrete_shoulders`, `beer_belly`, `precision_glasses`, `boxing_gloves`, `hard_hat`, `chaos_crown`, `hero_cape`, `spring_legs` e lança 3D do `spear_thrower`).
  - Animações reais de ataque e dano em 3D (`WINDUP` com recuo/carga -> `ATTACKING` com investida frontal em `-X` crescendo na tela + onda de choque/arco de corte 3D -> `RECOVERING`, além de `HURT`), IA ajustada para engajar sempre pela frente da câmera FPS e números de dano projetados em 3D.
  - Cenário urbano readaptado da Fase 1 (`ArenaBackdrop`): prédios 3D com grades de janelas iluminadas, postes estilo Liberdade com lanternas duplas vermelhas, buracos com meios-fios listrados amarelo/preto, plataformas 3D com trilhos/propulsores e viewmodel FPS polido (antebraços cônicos, munhequeiras, punhos/luvas de upgrades, jabs alternados, cruzado pesado e impacto duplo especial).
- **Fases 3 e 4 — Gameplay e renderização em Visão Superior (`src/ui/TopDownRenderer.js`)**:
  - Movimentação em 8 direções com velocidade diagonal normalizada, gravidade desativada e dash em 8 direções (`SHIFT` / `SPACE`) sem cooldown.
  - Combate 360° real: `Hitbox.getWorldBounds` projeta e orienta hitboxes pelo vetor `aimVector`, `CombatSystem` propaga `directionVector` para knockback 2D, e `EnemyAI`, `BossAI` e `AntManager` perseguem, desviam de crateras, separam-se radialmente e atacam em 360°.
  - Cenário e obstáculos vistos de cima: avenida com calçadas, faixas e telhados, crateras 2D (`-30 HP` + ricochete radial + proteção contra dano repetido), blocos sólidos de cobertura (`static`), barreiras móveis (`moving`) e grades frágeis no piso (`crumbling`).
- **Transições cinematográficas de perspectiva (`EffectsManager.playPerspectiveTransition`)**: grade de profundidade 3D convergente + zoom/shockwave ao entrar na Fase 2, e anéis concêntricos de elevação de câmera + shockwave ao entrar na Fase 3.
- **Testes automatizados**: adicionado `tests/perspective_phases.test.js` validando mapeamento de fases, projeção/iluminação e renderização 3D sem mutar coordenadas físicas, movimentação/dash 8-dir e crateras 2D, hitboxes 360°, IA 2D e enxame de formigas na Fase 4 (`14` arquivos / `93` testes aprovados).

#### Correções e ajustes técnicos
- Deduplicado o registro de teclas em `InputController._registerKeys` para evitar instâncias duplicadas de `Phaser.Input.Keyboard.Key` quando ações de perspectivas distintas compartilham códigos de tecla (`SHIFT`, `SPACE`, `W`/`UP`, `S`/`DOWN`).
- Desacoplado o gatilho 2D de grades `crumbling` em `HorizontalTrackSystem.update` para verificar `player.topDownMode` em vez do índice numérico da fase.

### Transformação do Gameplay e Movimentação Horizontal
#### Funcionalidades novas
- **Movimentação horizontal estilo beat 'em up e câmera dinâmica**: controle manual livre do jogador (sem corrida automática no gameplay normal; caminhada autônoma apenas na abertura de cada fase), com câmera acompanhando suavemente o avanço horizontal, *lookahead* e limites dinâmicos sem barreiras artificiais à direita.
- **Cenário em Parallax e geração procedural em chunks (`HorizontalTrackSystem`)**: criação contínua de chunks horizontais à frente do jogador e descarte automático atrás da câmera, combinada ao `ParallaxBackdrop` em múltiplas camadas.
- **Três categorias de plataformas procedurais por fase**: plataformas estáticas (`static`) desde a Fase 1, plataformas móveis horizontais e verticais (`moving`) a partir da **Fase 2**, e plataformas desintegráveis (`crumbling`) a partir da **Fase 3**.
- **Dash / Slide como comando normal (`[SHIFT]` / `[S]` / `[↓]`)**: deslocamento rápido na direção do movimento com pose corporal própria (slide rasteiro no solo e dash no ar), partículas cinéticas, esquiva temporária contra ataques e parada segura contra obstáculos — sem cooldown nem indicador de habilidade na HUD.
- **Buracos frequentes e longos com ricochete**: vãos frequentes no piso (incluindo buracos longos de `220–460px` sempre acompanhados por plataformas alcançáveis sobre o vão); cair em um buraco subtrai exatamente `30 HP`, impulsiona o jogador de volta à área jogável e aplica trava de proteção contra múltiplos danos durante a recuperação.
- **Abertura padronizada a cada fase (`PhaseOpeningSystem`)**: no início das Fases 1, 2, 3 e 4 (`0`, `25`, `50` e `75` abates), o jogador caminha sozinho para a direita sem música, guiado por uma seta cartunesca piscando (`SIGA!`), seguida de entrada da música em *fade-in* e retomada do spawn de inimigos.
- **Cinematografia e identidade cartunesca**: fontes `Bangers` e `Fredoka` (`src/constants/typography.js` + `index.html`), barras *letterbox* em aberturas/boss, cortina de transição entre fases, *hitstop* breve em marcos/abates de combo e novos efeitos sonoros procedurais (`dash`, `pit_bounce`, `platform_crumble`).
- **Suíte de testes automatizados**: adicionado `tests/horizontal_gameplay.test.js` cobrindo corrida contínua, dash/slide, geração determinística das 3 categorias de plataformas, buracos com proteção de 30 HP, abertura das 4 fases e adaptação de spawn/IA além de `960px`.

#### Correções e ajustes técnicos
- Fixado `setScrollFactor(0)` em todos os elementos de HUD, loja, guia de combos, tooltips e anúncios, e isolados todos os elementos de UI e modais (Pause, Chiquinho Promos, Noia, Guia de Combos, Tooltips, HUD e banners) em uma câmera dedicada sem pós-processamento (`src/ui/UiCameraLayer.js`), restringindo a distorção de bebida exclusivamente à tela principal do gameplay.
- Ajustado `Tooltip.js` para priorizar coordenadas de tela (`pointer.x`/`pointer.y`) em vez de `worldX`/`worldY` com câmera deslocada, e `EffectsManager.shockwave` para converter coordenadas de mundo em coordenadas de tela.
- Adaptados `SpawnSystem`, `DrinkSystem`, `AntManager`, `GoldenCharacter`, `AbilityRuntime` e `EnemyAI` (incluindo saltos sobre buracos e reciclagem sem abate via `removeEnemyWithoutDefeat` para inimigos deixados muito atrás da câmera).

### Configuração do projeto
- **Regras de validação, testes e build**: atualizados `GEMINI.md`, `docs/TECHNICAL_DECISIONS.md` e `docs/PROGRESS.md` para manter testes automatizados com Vitest (unitários e de integração), correção de falhas e revisão estática; proibir execução automática de builds (`npm run build`), `npm run dev`, navegador/jogo, automação visual (Playwright, Cypress etc.), screenshots, gravações de vídeo e validações visuais; e formalizar o checklist de 5 passos ao concluir cada etapa.

### Expansão — Personagens, Habilidades, Inimigos, Efeitos Visuais e Áudio
#### Funcionalidades novas
- **Modais das duas lojas em tela cheia**: a oficial usa a arte do Chiquinho Promos e a especial usa a nova imagem do Noia como fundo; cards centralizados sobre uma camada de contraste.
- **Proporção dos sprites de bebida corrigida**: altura visual fixa pelo corpo físico e largura derivada das dimensões reais, com suporte a PNG e JPG; a escala base agora também é preservada durante a animação de squash/stretch.
- **Bebidas em tamanho dobrado e Água**: todos os visuais de bebida agora têm o dobro da altura mantendo proporção; Água é a mais comum e apenas recupera 18 HP, sem efeito temporário.
- **Tênis de Foguete reforçado**: concede grande aumento de velocidade, força e dano, mas reduz pela metade a resistência a bebidas e diminui a sorte.
- **IA dos inimigos estabilizada**: interrompe perseguição horizontal sem alvo de salto durante quedas e mantém a rota de saída de plataformas sem a lógica anti-travamento inverter o sentido.
- **Noia no chão e destacado**: corrigido o ponto de surgimento para alinhar os pés com o chão; nome “NOIA” acompanha o personagem acima da cabeça.
- **Pausa durante a partida**: botão visível e atalho `P` abrem opções para continuar, reiniciar ou voltar à seleção de personagem.
- **Transições de run**: animação de derrota antes da tela de Game Over e anúncio animado explícito ao passar de fase.
- **Modo secreto alternável**: a sequência `1-2-3-4-5` ativa invulnerabilidade e dano extremos e exibe uma modal; repetir a sequência desativa os efeitos.
- **Timers de bebidas em barra**: até seis timers aparecem no topo central, com excesso contabilizado; a UI usa uma câmera não afetada pelo pós-processamento.
- **Embriaguez e áudio**: efeito visual pausado na loja oficial; `Howler.rate()` modula levemente ritmo/afinação conforme a intensidade das bebidas, sem dependências adicionais.
- **Plataformas unidirecionais**: plataformas elevadas permitem passagem por baixo e colisão pelo topo; o chão principal permanece sólido.
- **Carga de habilidades unificada**: os três especiais agora exigem 10 abates comuns e reiniciam a carga após o uso.
- **Formas especiais ajustadas**: pés do Tonegi são alinhados à base do corpo durante a transformação; hitbox vertical do carro do Piri reduzida e posicionada mais baixa.
- **Efeitos de bebidas acumuláveis**: cada coleta mantém seu próprio temporizador; no Açougue, Cantinho do Vale aumenta a força progressivamente de `2×` até `10×`, com chamas e tela mais vermelha, sem efeito genérico de embriaguez.
- **Novos upgrades substituindo cinco itens originais**: Chinês do GAB (camisa, sorte e inimigos lentos), Aliado Chiquinho Promos (mais chances de loja especial), Marmita com Ketchup Roubado, Faixa branca de jiu do Emery e Cachaça de Cobra (efeito temporário de 15s com custo de HP).
- **Caseirinha da Casa**, a bebida mais rara, com sequência de bipes, aro dourado pulsante e aviso ao aparecer; mantém o sprite procedural até haver uma imagem própria.
- **Sprites atuais das bebidas** em `public/drinks/`, carregados por nome de arquivo e exibidos sem distorção, com altura fixa e largura proporcional; o Chevette usa `images.jpg`; o estado das fontes/licenças está em `public/drinks/CREDITS.md`.
- **Músicas específicas do menu e da Fase 1**: menu com *Carefree* de Kevin MacLeod e Fase 1 com *Sakura Sakura* em versão folclórica japonesa, todas registradas em `src/data/music.js` e armazenadas em `public/audio/music`.
- **Efeito visual da embriaguez reduzido** em aproximadamente 35–40% nos parâmetros padrão de distorção, redemoinho, aberração cromática, luzes e cor.
- **Fase 1 personalizada** em `MainScene.js`: plano de fundo real da “Role da Liberdade” e modal inicial explícito **“FASE 1 — ROLE DA LIBERDADE”** com spawn de inimigos pausado até confirmação.
- **Retrato atualizado do Tonegi** em `public/characters/tonegi.png`, usado na seleção e no personagem em jogo.
- **Retratos reais dos personagens** em `public/characters/`: recortes circulares de **Açougue**, **Piri** e **Tonegi**, carregados pela tela de seleção e exibidos sobre o visual animado dos personagens durante a partida.
- **Três personagens jogáveis** em `src/data/characters.js` e `TitleScene.js`: **Açougue** (gigante, lento, resistente, força de `2×` até `10×` com *Cantinho do Vale* e aura flamejante), **Piri** (porte médio/grande, muito forte, resistente) e **Tonegi** (muito pequeno, ágil, muito forte, pouca resistência a bebidas e imunidade passiva letal contra formigas).
- **Habilidades especiais (`[E]`/`[Q]`)** em `src/data/abilities.js`, `SpecialAbilitySystem.js`, `AbilityRuntime.js`, `AbilityVisuals.js` e `AbilityHud.js`: os três especiais carregam após 10 abates; *Terça do Cantinho* (chuva de Cantinhos configurável), *O fit se calou* (carro rápido e invulnerável que atropela inimigos) e *Pisa ligeiro, pisa ligeiro* (Tonegi vira formiga ainda menor, rápida e invulnerável, invocando formigas auxiliares com IA própria).
- **Pós-processamento de embriaguez** em `src/ui/DrunkEffect.js` e `src/systems/DrunkIntensity.js` usando `phaser3-rex-plugins` (`WarpPostFxPipeline` e `SwirlPostFxPipeline`), shader de aberração cromática/visão dupla e Phaser 3.90 PostFX (`Barrel`, `ColorMatrix`, `Bloom`), com nível configurável via `[N]` (`100% / 50% / 25% / OFF`) e restauração completa ao término.
- **Física e frequência das bebidas** em `src/constants/drinks.js` e `src/entities/Drink.js`: spawn menos frequente (`16s`), queda mais rápida com gravidade real, quique em plataformas e animação *squash & stretch*.
- **Efeitos visuais de combate** em `src/ui/EffectsManager.js`: partículas nativas (`ParticleEmitter`), rastros em arco, antecipação, tremor de câmera, `ShockwavePostFxPipeline` (`phaser3-rex-plugins`) em combos/especiais/transições e feedback distinto por categoria (`LIGHT`, `HEAVY`, `SPECIAL`, `COMBO`).
- **Progressão em 4 Fases e 10 arquétipos de inimigos** em `src/systems/PhaseSystem.js`, `src/constants/expansion.js` e `src/data/enemies.js`: transições visuais a cada 25 abates (`0–24`, `25–49`, `50–74`, `75–99`), ajuste de atributos de inimigos já ativos e 6 novos arquétipos (*Lanceiro*, *Muralha*, *Frenético*, *Esmagador*, *Sombra*, *Senhor da Guerra*).
- **Fase 4 — Chuva de Formigas** em `src/entities/Ant.js` e `src/systems/AntManager.js`: enxame contínuo limitado por teto de entidades, encerramento automático ao sair da Fase 4/encerrar run e interação especial com Tonegi (`SPLAT!`, zero dano e morte imediata da formiga).
- **Trilha sonora em domínio público/CC0 e `MusicDirector`** em `src/data/music.js`, `src/audio/MusicDirector.js`, `src/audio/AudioManager.js`, `src/audio/SoundBank.js` e `public/audio/music/`: *William Tell Overture* (partida normal), *In the Hall of the Mountain King* (Mini-Chefão), *Beethoven — 5ª Sinfonia* (Boss Final Fase 1) e *Ride of the Valkyries* (Boss Final Fase 2), com crossfade, volume configurável (`[`/`]`) e sem sobreposição.
- **Testes automatizados da expansão** em `tests/expansion.test.js` e `tests/phase1.test.js`, cobrindo também os novos comportamentos de gameplay; suíte atual com 80 testes aprovados em 12 arquivos.

### Fase 10 — Interface, Áudio, Tooltips e Polimento Final
#### Correções e polimento visual (Pós-teste)
- Diferenciados os dois personagens jogáveis em `src/data/characters.js`, `StatCalculator.js` e `PlayerState.js`: **Relâmpago Azul** (foco em Velocidade `307` e Força `12`, menor HP `90` e Resistência `0.85`) e **Colosso Laranja** (foco em HP Máximo `135` e Resistência `1.4`, Força `9.5` e Velocidade `234`), exibindo especialidade e velocidade na tela de seleção e na HUD.
- Adicionados 4 tipos distintos de inimigos comuns em `src/data/enemies.js` (`Briguento de Rua`, `Corredor Furioso`, `Brutamontes` e `Segurança de Elite`) com atributos, alcances, proporções e visuais próprios desbloqueados progressivamente durante a run.
- Implementado o **Mini-Chefão aos 50 inimigos derrotados** (`Leão de Chácara` em `src/data/boss.js` e `MainScene.js`), com barra de vida dedicada, duas fases e drop garantido de bebida rara ao ser derrotado.
- Corrigido travamento ao pressionar `ESC` na `MainScene`: blindado `_cleanupScene()` / `destroy()` contra chamadas `group.remove()` em grupos físicos já descartados pelo `shutdown` do Phaser (que abortavam a transição do `SceneManager` para `TitleScene`) e adicionado listener direto `keydown-ESC`.
- Detalhados os efeitos das bebidas tanto em texto flutuante imediato na coleta quanto no painel ativo da HUD (`describeDrinkModifiers` / `formatDetailedActiveEffects`), e ajustado o catálogo para que bebidas também aumentem significativamente a Vida Máxima (`maxHp`) e curas.
- Adicionado painel lateral direito `UPGRADES ATIVOS` em `src/ui/Hud.js` detalhando todos os upgrades adquiridos até o momento na run e seus bônus.
- Rebalanceados os upgrades puramente punitivos em `src/data/upgrades.js` (`Mão de Alface`, `Saúde Frágil`, `Fígado Sensível`, `Azar no Copo`, etc.) para que todos os 30 upgrades ofereçam vantagens claras e desejáveis.
- Substituídas poses estáticas discretas por **animação procedural contínua a 60 FPS com cinemática inversa 2D** (`solveTwoBoneIK` e `computePoseSkeleton` em `CharacterAppearanceSystem.js`, `Player.js`, `Enemy.js`, `Boss.js` e `GoldenCharacter.js`), com cotovelos e joelhos articulados, respiração, inclinação de corrida, animação aérea e interpolação fluida nos golpes.
- Corrigido bug crítico em `src/combat/CombatSystem.js` em que abrir uma loja durante `CombatSystem.update()` (ao derrotar o 25º/50º/75º inimigo ou acertar o Coquinho Extra) chamava `cancel()` dentro de `_checkHits` e em seguida colocava o sistema em `RECOVERING` com `activeAttack = null`, bloqueando novos ataques após escolher o upgrade.
- Corrigido `Player.syncBodyScale()` em `src/entities/Player.js` para não atribuir em propriedades somente-leitura (`width`/`height`) do `Phaser.Physics.Arcade.Body`, e protegida a seleção em `src/ui/ShopUI.js` (`pointerup` + trava de clique).
- Ajustado `src/config.js`, `src/utils/display.js` e `index.html` para janela de tamanho fixo `960x540` (`Phaser.Scale.NONE`) centralizada no meio da tela sem distorção/esticamento CSS nem deslocamento de câmera, mantendo textos em alta densidade (`resolution >= 2`).
- Adicionado `src/ui/ArenaBackdrop.js` com cenário urbano noturno ilustrado, plataformas metálicas iluminadas por estágio e arcos energéticos de ataque no lugar das caixas retangulares de debug.
- Refinados os visuais de personagens (contorno duplo, sombreamento, olhos expressivos e sombra de contato), garrafas de bebidas (`src/entities/Drink.js`) e painéis de UI (`TitleScene`, `Hud`, `ShopUI`, `ComboGuide`, `VictoryScene` e `GameOverScene`).

#### Novas funcionalidades
- Adicionado `src/ui/Tooltip.js` com cálculo seguro de bordas (`computeTooltipPosition`) e suporte a hover em atributos, upgrades, efeitos ativos e cards de loja/seleção.
- Adicionado `src/audio/SoundBank.js` e expandido `src/audio/AudioManager.js` com geração procedural leve de efeitos sonoros e trilha musical em WAV compatível com Howler.js e atalho de mute `[M]`.
- Finalizada `src/ui/Hud.js` com barra gráfica dinâmica de HP, badges de upgrades adquiridos e barra dedicada de vida/fase do Boss Final.
- Polidas `src/scenes/TitleScene.js`, `src/ui/ShopUI.js`, `src/ui/ComboGuide.js`, `src/scenes/VictoryScene.js`, `src/scenes/GameOverScene.js` e `src/scenes/MainScene.js` (transições `fadeIn`, feedback visual com teto de instâncias simultâneas e limpeza rigorosa de recursos).
- Adicionados testes integrados de regressão e fluxo completo de run em `tests/phase10.test.js`.

### Fase 9 — Boss Final e Encerramento da Run
#### Novas funcionalidades
- Adicionados `src/constants/boss.js`, `src/data/boss.js`, `src/entities/BossState.js`, `src/entities/Boss.js` e `src/systems/BossAI.js` com balanceamento próprio, múltiplos ataques e transição para Fase 2 em `<= 50%` do HP.
- Adicionado `src/systems/RunManager.js` para rastrear o estado global e estatísticas da run.
- Adicionadas as cenas de encerramento `src/scenes/VictoryScene.js` e `src/scenes/GameOverScene.js` e registradas em `src/config.js`.
- Integrados spawn do Boss após 100 inimigos derrotados e condições completas de vitória e derrota em `src/scenes/MainScene.js`.
- Adicionados testes automatizados em `tests/phase9.test.js`.

### Fase 8 — Lojas e Coquinho Extra
#### Novas funcionalidades
- Adicionados `src/constants/shops.js`, `src/systems/ShopSystem.js`, `src/systems/GoldenEventScheduler.js`, `src/entities/GoldenCharacter.js` e `src/ui/ShopUI.js`.
- Implementada a loja oficial **Chiquinho Promos** nos marcos de `25`, `50` e `75` inimigos derrotados, pausando a gameplay, sorteando 3 upgrades válidos, escalando dificuldade e regenerando plataformas.
- Implementado o evento **Coquinho Extra** (1 a 3 aparições por run, 1ª garantida, probabilidades decrescentes) e sua **Loja Especial** sem impacto na dificuldade nem nas plataformas.
- Implementada fila sequencial em `ShopSystem` para processar eventos simultâneos sem substituir nem perder recompensas.
- Adicionados testes automatizados em `tests/phase8.test.js`.

### Fase 7 — Aparência dos Personagens
#### Novas funcionalidades
- Adicionado `src/systems/CharacterAppearanceSystem.js` com mapeamento visual para todos os 30 upgrades, cálculo de esqueleto articulado (`computePoseSkeleton`) e regras explícitas de compatibilidade visual sem alterar cálculos mecânicos.
- Integrada animação de caminhada articulada (`walk_1`/`walk_2`) e sincronização de aparência em `src/entities/Player.js` e `src/scenes/MainScene.js`.
- Adicionados testes automatizados em `tests/phase7.test.js`.

### Fase 6 — Sistema de Upgrades
#### Novas funcionalidades
- Adicionados `src/constants/upgrades.js` e `src/data/upgrades.js` com os 30 upgrades configuráveis, separando modificadores mecânicos e descritores visuais.
- Adicionado `src/systems/UpgradeSystem.js` com regras de não-repetição, suporte opcional a acúmulo (`stackable`), incompatibilidade bidirecional (`Miniatura` vs `Gigantismo`) e sorteio determinístico de opções válidas (`rollOptions`).
- Adicionado `StatCalculator.calculateGameplayModifiers` para centralizar multiplicadores de movimento, pulo, velocidade de ataque, recuperação, alcance, dano específico (leve/combo/geral), redução de dano, resistência a knockback, escala física e bônus de bebidas.
- Integrados todos os modificadores mecânicos em `PlayerState.js`, `Player.js`, `DamageCalculator.js`, `CombatSystem.js` e `MainScene.js`.
- Adicionados testes automatizados em `tests/phase6.test.js`.

### Fase 5 — Bebidas e Efeitos Temporários
#### Novas funcionalidades
- Adicionados `src/constants/drinks.js` e `src/data/drinks.js` com configurações provisórias centralizadas e catálogo das 6 bebidas em ordem crescente de raridade (`Cantinho do Vale`, `Cerveja`, `Gin de 10`, `Chevette`, `Mansão Maromba`, `Absinto`).
- Adicionado `src/systems/DrinkEffectManager.js` para cálculo centralizado de duração efetiva (registrando a resistência no momento da coleta), controle independente de timers e acúmulo de modificadores em coletas repetidas, cura instantânea segura e expiração simultânea no mesmo frame.
- Adicionado `src/systems/DrinkSystem.js` com seleção ponderada determinística por seed (`SeededRandom`), controle de spawn, coleta idempotente e atração automática configurável preparada para expansão na Fase 6.
- Adicionada entidade `src/entities/Drink.js` com corpo físico Arcade Physics separado do visual minimalista colorido por bebida.
- Adicionados testes automatizados em `tests/phase5.test.js`.

#### Correções e ajustes técnicos
- Adicionados `PlayerState.heal()` (nunca revivendo jogador morto) e `PlayerState.setActiveEffects()` em `src/entities/PlayerState.js` mantendo `baseStats` e `multipliers` imutáveis.
- Adicionada aura colorida de efeito ativo em `src/entities/Player.js`.
- Expandida `src/ui/Hud.js` (`formatActiveEffects`) para exibir efeitos ativos e timers restantes.
- Integrado ciclo completo de bebidas em `src/scenes/MainScene.js`, incluindo limpeza total de entidades e efeitos na morte do jogador e no encerramento da cena.
- Atualizado `docs/TECHNICAL_DECISIONS.md` resolvendo a divergência documental sobre atração automática na Fase 5 e registrando as regras de repetição e duração.

### Fase 4 — Inimigos, IA e Progressão de Dificuldade
#### Novas funcionalidades
- Adicionados `src/constants/enemies.js` e `src/data/enemies.js` com configurações provisórias e catálogo base de inimigos comuns.
- Adicionados `src/entities/EnemyState.js` e `src/entities/Enemy.js` com separação entre estado, corpo físico Arcade Physics, visual stick figure, barra de HP, recebimento de dano, knockback e morte.
- Adicionado `src/systems/DifficultySystem.js` com escalonamento centralizado de HP, força e velocidade aplicado uma única vez sobre os atributos-base somente em visitas oficiais da loja do Chiquinho.
- Adicionado `src/systems/SpawnSystem.js` para controle de spawn na região superior, evasão da coluna do jogador, limites simultâneos configuráveis (`5`/`7`/`10`), contagem idempotente de derrotas e interrupção aos `100` inimigos.
- Adicionado `src/systems/EnemyAI.js` com perseguição, ataques com windup/recuperação, navegação entre plataformas via `canJumpBetween`, desvio de sombra inferior, cooldown de pulo, anti-stuck e separação horizontal.
- Adicionados testes automatizados em `tests/phase4.test.js`.

#### Correções e ajustes técnicos
- Garantido o consumo automático de `scaledStats` em `EnemyState.js` e `Enemy.js`, preservando `baseStats` em `DifficultySystem.js` para assegurar aplicação única dos multiplicadores sobre os atributos-base.
- Adicionados `CombatSystem.cancel()`, `Enemy.stopCombat()`, `SpawnSystem.stop()`/`resume()`, pausa da física e interrupção imediata de IA, ataques e spawns em `MainScene.js` quando o jogador morre.
- Adicionados `SpawnSystem.removedIds` e `MainScene.removeEnemyWithoutDefeat()` (além de verificação de `countsAsCommonEnemy` e `_pruneDeadEnemies`) para garantir contagem idempotente e impedir incremento em remoções sem derrota.
- Ajustada a condução horizontal em saltos diagonais na `EnemyAI.js` sem manipulação direta da posição vertical (controle vertical mantido no Arcade Physics).
- Corrigida oscilação/travamento na `EnemyAI` quando o inimigo está sobre uma plataforma diretamente acima do jogador (fixação da borda de descida por plataforma e travamento de alvo durante o salto).
- Restaurados os textos flutuantes de dano e nome do golpe/combo (`COMBO! ...` / `-dano`) diretamente em `Enemy.onHit`.
- Extraído `CombatSystem.resolveHits` em `src/combat/CombatSystem.js` para unificar o pipeline de hitbox/hurtbox e `DamageCalculator` entre jogador e inimigos sem duplicar lógica.
- Adicionado suporte a dano, invulnerabilidade pós-acerto e knockback em `PlayerState.js` e `Player.js`.
- Expandida `Hud.js` (`formatEnemyCounter`) para exibir o progresso `Inimigos: X / 100`.
- Integrados `DifficultySystem`, `SpawnSystem`, `EnemyAI` e encerramento local da run por derrota em `MainScene.js`, removendo a instanciação do `TrainingDummy` (mantendo `TrainingDummy.js` intacto no repositório).

### Fase 3 — Sistema de Combate e Combos
- Adicionados `src/constants/combat.js` e `src/data/attacks.js` com os 3 golpes individuais e 5 combos provisórios configuráveis.
- Adicionados `src/combat/DamageCalculator.js`, `src/combat/Hitbox.js`, `src/combat/ComboSystem.js` e `src/combat/CombatSystem.js`.
- Adicionado `src/ui/ComboGuide.js` acessível por tecla configurável (`TAB` / `G`).
- Adicionado `src/entities/TrainingDummy.js` como alvo temporário de desenvolvimento para validação visual.
- Integrado combate ao `InputController`, `Player` (poses de ataque) e `MainScene`.
- Adicionados testes automatizados em `tests/phase3.test.js`.

### Fase 2 — Plataformas e movimentação vertical
#### Novas funcionalidades
- Utilitário determinístico `SeededRandom` (`src/utils/SeededRandom.js`) baseado em Mulberry32 com suporte a seeds numéricas e strings.
- Configurações centralizadas de geração em `src/constants/platforms.js` (limites de quantidade, dimensões, margens, espaçamento mínimo e zona segura inicial).
- Sistema independente `PlatformGenerator` (`src/systems/PlatformGenerator.js`) com geração procedural ancorada, cálculo de alcance de salto baseado na física real (`GRAVITY_Y`, `PLAYER_JUMP_VELOCITY`, `PLAYER_MOVE_SPEED`) e validação de alcançabilidade por BFS a partir do chão.
- Integração na `MainScene` (`generatePlatforms(seed)` e `clearPlatforms()`), mantendo câmera fixa e preparando a interface para regeneração futura pela loja oficial.
- Suíte de testes unitários da Fase 2 (`tests/phase2.test.js`).

### Fase 1 — Estrutura e protótipo jogável
#### Novas funcionalidades
- Tela inicial (`TitleScene`) com título configurável provisório e seleção interativa (teclado e mouse) entre os dois personagens iniciais.
- Catálogo provisório dos dois personagens (`src/data/characters.js`) diferenciados por cor identificadora, com atributos-base e multiplicadores neutros (`1.0`).
- Sistema centralizado de cálculo de atributos efetivos (`StatCalculator`), já preparado para modificadores de upgrades e efeitos temporários.
- Entidade `Player` e `PlayerState` separando estado de atributos, corpo físico retangular dedicado no Arcade Physics e representação visual minimalista em stick figure (`Graphics` sincronizado em `postupdate`).
- Controlador de entrada desacoplado (`InputController`) com mapeamento centralizado em `src/constants/controls.js`.
- Cena principal (`MainScene`) com gravidade vertical local (preservando gravidade global zero), câmera fixa, limites do mundo e cenário estático básico (chão e duas plataformas de teste) com colisões ativas.
- HUD provisória (`Hud`) exibindo personagem selecionado, HP atual/máximo, força e resistência contra bebidas.
- Suíte de testes unitários da Fase 1 (`tests/phase1.test.js`).

#### Correções e ajustes técnicos
- Alinhamento da dependência do motor para **Phaser `3.90.0`** (`^3.90.0` em `package.json` e `package-lock.json`), conforme definido em `TECHNICAL_DECISIONS.md`.
- Substituição do título fixo em `index.html` pelo título provisório configurável do protótipo.

### Planejamento
- Definição do conceito de jogo 2D de ação com elementos roguelite.
- Definição dos dois personagens jogáveis.
- Definição do sistema de três golpes e cinco combos.
- Definição da progressão de 100 inimigos e boss final.
- Definição do sistema de bebidas temporárias.
- Definição do catálogo de 30 upgrades.
- Definição das lojas Chiquinho Promos e Coquinho Extra.
- Definição da geração procedural de plataformas.
- Definição das regras de progressão de dificuldade.
- Definição da necessidade de mudanças visuais para todos os upgrades.

### Estrutura inicial
- Projeto inicial configurado com Vite e JavaScript.
- Arquitetura inicial criada.
- Documentação técnica criada.
- Regras permanentes de desenvolvimento definidas em GEMINI.md.

### Implementação
- Nenhuma funcionalidade de gameplay registrada como concluída até o momento.

## Regras

- Registrar somente alterações realmente realizadas.
- Separar funcionalidades novas de correções.
- Não registrar planos como funcionalidades implementadas.
- Manter as entradas em ordem cronológica, da mais recente para a mais antiga.
- Não apagar registros anteriores.
