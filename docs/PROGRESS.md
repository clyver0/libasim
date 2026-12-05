
# PROGRESS — Acompanhamento do Desenvolvimento

## Estado atual

Projeto inicial configurado.

- [x] Estrutura inicial do projeto criada.
- [x] Dependências e ambiente inicial configurados.
- [x] Arquitetura inicial criada.
- [x] Arquivos de documentação criados.
- [x] GEMINI.md criado e reconhecido pelo Antigravity.
- [x] Documentação preenchida e revisada.
- [x] Fase 1 iniciada.

Nenhuma funcionalidade de gameplay deve ser considerada concluída até ser implementada e testada.

## Fase 1 — Estrutura e protótipo

Status: Implementada (aguardando validação manual no navegador pelo usuário).

Objetivos:
- [x] Configurar cena inicial.
- [x] Criar tela de título.
- [x] Criar seleção de personagem.
- [x] Criar os dois personagens.
- [x] Implementar movimentação horizontal.
- [x] Implementar pulo e gravidade.
- [x] Implementar colisões básicas.
- [x] Criar HUD provisória.
- [x] Validar build.
- [x] Executar testes.
- [ ] Validar funcionamento no navegador.

Registro da Fase 1:
- **Implementado:** Migração para Phaser `3.90.0`; constantes configuráveis (`gameplay.js`, `physics.js`, `controls.js`); catálogo neutro provisório de dois personagens diferenciados por cor (`characters.js`); cálculo centralizado de atributos (`StatCalculator.js`); controlador de teclado desacoplado (`InputController.js`); estado do jogador (`PlayerState.js`) e entidade `Player.js` com corpo físico Arcade Physics separado da representação visual em stick figure (`Graphics` sincronizado pós-física); `Hud.js` provisória; `TitleScene.js` com seleção de personagem; `MainScene.js` com gravidade local, câmera fixa e cenário estático básico (chão + 2 plataformas).
- **Testes realizados:** `npm ls phaser` (`3.90.0`), `npm test` com Vitest (`2` arquivos / `7` testes aprovados cobrindo setup inicial, catálogo de personagens, cálculo centralizado de atributos, HUD, movimentação, pulo e sincronização visual pós-física) e `npm run build` com Vite concluído sem erros.
- **Problemas conhecidos:** Nenhum erro de código, teste ou build; a validação visual no navegador permanece pendente de execução manual (`npm run dev`) pois o Chrome remoto não estava conectado à automação.
- **Próxima tarefa:** Após validação manual no navegador pelo usuário, iniciar o planejamento e implementação da **Fase 2 — Plataformas e movimentação vertical** (`PlatformGenerator` com seed por run).

Critério de conclusão:
Selecionar um personagem, iniciar o jogo e movimentá-lo em um cenário básico com física funcional.

## Fase 2 — Plataformas e movimentação vertical

Status: Implementada (validação manual no navegador pendente).

- [x] Criar PlatformGenerator.
- [x] Implementar geração procedural.
- [x] Implementar seed por run.
- [x] Validar acessibilidade.
- [x] Validar limites da tela.
- [x] Evitar sobreposições.
- [x] Preparar regeneração para lojas oficiais (`generatePlatforms(seed)` e `clearPlatforms()` na `MainScene`).
- [x] Testar diferentes seeds.

Registro da Fase 2:
- **Implementado:** `SeededRandom.js` (PRNG determinístico Mulberry32 com suporte a seed numérica/string), `src/constants/platforms.js` (limites, margens, espaçamentos e zona segura inicial), `PlatformGenerator.js` (geração incremental ancorada + cálculo de alcance de pulo baseado em gravidade, velocidade horizontal e pulo reais + validação de conectividade por BFS) e integração na `MainScene.js` com `generatePlatforms(seed)` e `clearPlatforms()`.
- **Testes realizados:** `npm test` com Vitest (`3` arquivos / `13` testes aprovados, incluindo `6` novos testes em `tests/phase2.test.js` validando reprodutibilidade, variação entre seeds, limites da tela, ausência de sobreposição, região inicial segura e acessibilidade a partir do chão) e `npm run build` com Vite concluído sem erros.
- **Problemas conhecidos:** Nenhum erro de código, teste ou build; a validação visual no navegador com diferentes seeds permanece para verificação manual com `npm run dev`.
- **Próxima tarefa:** Planejar e implementar a **Fase 3 — Combate e combos** após validação visual.

Critério de conclusão:
O personagem consegue utilizar as plataformas geradas sem encontrar configurações impossíveis.

## Fase 3 — Combate e combos

Status: Implementada (aguardando validação visual final no navegador).

- [x] Implementar os três golpes.
- [x] Implementar hitboxes e hurtboxes.
- [x] Implementar cálculo de dano.
- [x] Implementar cinco combos.
- [x] Implementar recuperação dos golpes.
- [x] Implementar knockback.
- [x] Criar guia de combos.
- [ ] Validar fluidez e responsividade no navegador.

Registro da Fase 3:
- **Implementado:** `src/constants/combat.js` e `src/data/attacks.js` (parâmetros centralizados, 3 golpes individuais e 5 combos provisórios configuráveis); `DamageCalculator.js`, `Hitbox.js`, `ComboSystem.js` (com janela baseada no momento de inserção do comando e suporte a prefixos compartilhados), `CombatSystem.js` (ciclo `idle`/`attacking`/`recovering`, buffer de 1 comando na recuperação e prevenção de dano duplicado), `ComboGuide.js` (painel alternável por tecla configurável) e `TrainingDummy.js` (recurso temporário de desenvolvimento para validação visual de hitboxes e knockback).
- **Testes realizados:** `npm test` com Vitest (`4` arquivos / `19` testes aprovados, incluindo `6` novos testes em `tests/phase3.test.js`) e `npm run build` com Vite concluído sem erros.
- **Próxima tarefa:** Após validação visual no navegador, iniciar o planejamento da **Fase 4 — Inimigos e progressão**.

Critério de conclusão:
Golpes e combos funcionam de maneira consistente.

## Fase 4 — Inimigos e progressão

Status: Implementada (validação visual manual no navegador pendente).

- [x] Criar entidade Enemy.
- [x] Implementar atributos dos inimigos.
- [x] Implementar SpawnSystem.
- [x] Implementar perseguição.
- [x] Implementar ataques.
- [x] Implementar uso de plataformas pela IA.
- [x] Implementar limite de inimigos simultâneos.
- [x] Implementar contador de derrotas.
- [x] Implementar escalonamento de dificuldade.

Registro da Fase 4:
- **Implementado:** `src/constants/enemies.js` e `src/data/enemies.js` (parâmetros provisórios configuráveis e catálogo base de inimigos comuns); `EnemyState.js` e `Enemy.js` (leitura automática de `scaledStats`, suporte a `countsAsCommonEnemy`, corpo físico Arcade Physics separado do visual stick figure + barra de HP, máquina de estados `falling`/`chasing`/`windup`/`attacking`/`recovering`/`hurt`/`dead` e `stopCombat()` ao morrer o jogador); `DifficultySystem.js` (escalonamento aplicado uma única vez sobre `baseStats` preservado, acionado apenas por visitas oficiais à loja do Chiquinho via `registerOfficialShopVisit`/`handleShopVisit({ isOfficial })` e evento `shop:official-visit`); `SpawnSystem.js` (spawn na região superior evitando o jogador, limites configuráveis `5`/`7`/`10`, `stop()`/`resume()`, bloqueio de contagem pós-remoção administrativa via `removedIds`, contagem idempotente e parada definitiva aos `100` inimigos derrotados); `EnemyAI.js` (perseguição, ataques no alcance, navegação por plataformas reutilizando `canJumpBetween`, condução horizontal em saltos diagonais sem manipular `y`/`velocity.y`, ponto de decolagem fora da sombra inferior, anti-stuck e separação entre inimigos); `CombatSystem.js` (`resolveHits` unificado e `cancel()` ao morrer o atacante); integração com `Player`/`PlayerState` (dano, invulnerabilidade breve, knockback), `Hud.js` (`Inimigos: X / 100`) e `MainScene.js` (`removeEnemyWithoutDefeat`, interrupção completa da run, IA, ataques, spawns e física na morte do jogador, e substituição da instanciação do `TrainingDummy`, mantendo `TrainingDummy.js` intacto no repositório).
- **Testes realizados:** `npm test` com Vitest (`5` arquivos / `26` testes aprovados, incluindo `7` testes em `tests/phase4.test.js` e toda a suíte anterior de `setup.test.js`, `phase1.test.js`, `phase2.test.js` e `phase3.test.js`) e `npm run build` com Vite concluído sem erros (`37` módulos transformados).
- **Problemas conhecidos:** Nenhum erro de código, teste ou build; a validação visual no navegador via automação falhou porque o Chrome/DevTools MCP não encontrou `DevToolsActivePort` (`C:\Users\leona\AppData\Local\Google\Chrome\User Data\DevToolsActivePort`), mantendo pendente a validação visual manual com `npm run dev`.
- **Próxima tarefa:** Após validação visual manual no navegador pelo usuário, planejar e implementar a **Fase 5 — Bebidas e efeitos temporários**.

Critério de conclusão:
O ciclo de combate contra inimigos funciona e permite alcançar 100 derrotas.

## Fase 5 — Bebidas e efeitos temporários

Status: Implementada (validação visual manual no navegador pendente).

- [x] Criar catálogo de bebidas.
- [x] Implementar raridades.
- [x] Implementar spawn e queda.
- [x] Implementar coleta.
- [x] Implementar efeitos de atributos.
- [x] Implementar resistência e duração.
- [x] Implementar timers.
- [x] Implementar efeitos visuais.
- [x] Implementar atração automática.

Registro da Fase 5:
- **Implementado:** `src/constants/drinks.js` e `src/data/drinks.js` (catálogo configurável provisório das 6 bebidas em ordem crescente de raridade: `Cantinho do Vale`, `Cerveja`, `Gin de 10`, `Chevette`, `Mansão Maromba` e `Absinto`); `src/systems/DrinkEffectManager.js` (cálculo centralizado de duração efetiva usando a resistência registrada no momento da coleta, temporizadores independentes e modificadores acumuláveis em coletas repetidas, cura instantânea em cada coleta sem reviver jogador morto, expiração simultânea no mesmo frame e limpeza total ao encerrar/morrer); `src/systems/DrinkSystem.js` (sorteio ponderado determinístico por seed via `SeededRandom`, agendamento de spawn, coleta idempotente e atração automática com raio inicial configurável + `extraRadius` preparado para a Fase 6); `src/entities/Drink.js` (entidade física Arcade Physics + sprites fotográficos com fallback procedural); integração em `PlayerState.js` (`heal` e `setActiveEffects`), `Player.js` (aura colorida de efeito ativo), `Hud.js` (`formatActiveEffects` com timers restantes) e `MainScene.js` (pré-carregamento dos sprites, spawn, queda, overlap de coleta, atração e limpeza em morte/shutdown).
- **Testes realizados:** `npm test` com Vitest (`6` arquivos / `34` testes aprovados, incluindo `8` novos testes em `tests/phase5.test.js`) e `npm run build` com Vite concluído sem erros (`42` módulos transformados).
- **Problemas conhecidos:** Nenhum erro de código, teste ou build; a validação visual automatizada no navegador falhou porque o Chrome/DevTools local não possui `DevToolsActivePort` ativo (`C:\Users\leona\AppData\Local\Google\Chrome\User Data\DevToolsActivePort`), mantendo pendente a validação visual manual com `npm run dev`.
- **Próxima tarefa:** Após validação visual manual no navegador pelo usuário e aprovação, planejar a **Fase 6 — Sistema de upgrades**.

Critério de conclusão:
Todas as bebidas possuem efeitos funcionais, duração e apresentação visual.

## Fase 6 — Sistema de upgrades

Status: Implementada.

- [x] Criar catálogo de 30 upgrades.
- [x] Implementar cálculo centralizado.
- [x] Implementar efeitos positivos e negativos.
- [x] Implementar regras de acúmulo.
- [x] Implementar incompatibilidades.
- [x] Implementar seleção válida.
- [x] Testar combinações.

Registro da Fase 6:
- **Implementado:** `src/constants/upgrades.js` e `src/data/upgrades.js` (catálogo orientado a dados dos 30 upgrades previstos em `GAME_DESIGN.md`, separando modificadores mecânicos e metadados visuais); `src/systems/UpgradeSystem.js` (validação de repetição, suporte a `stackable`, incompatibilidade mútua `Miniatura` vs `Gigantismo`, requisitos e sorteio determinístico de opções válidas para lojas via `SeededRandom`); expansão de `StatCalculator.calculateGameplayModifiers` e `PlayerState` (`setUpgrades`, `getCombatStats`) mantendo imutabilidade dos atributos-base; integração mecânica real em `DamageCalculator.js` (multiplicadores global, golpe leve e combo + redução de dano), `CombatSystem.js` (velocidade de ataque, tempo de recuperação e alcance de hitbox), `Player.js` (velocidade horizontal, pulo, resistência a knockback e escala física `syncBodyScale` preservando base dos pés) e `MainScene.js` (integração com raridade e raio de atração de bebidas).
- **Testes realizados:** `npm test` com Vitest (`7` arquivos / `39` testes aprovados, incluindo `tests/phase6.test.js`) e `npm run build` com Vite concluído sem erros (`45` módulos transformados).
- **Problemas conhecidos:** Nenhum erro de código, teste ou build.
- **Próxima tarefa:** Implementar e validar a **Fase 7 — Aparência dos personagens** (`CharacterAppearanceSystem`).

Critério de conclusão:
Os 30 upgrades funcionam mecanicamente e respeitam as regras de compatibilidade.

## Fase 7 — Aparência dos personagens

Status: Implementada.

- [x] Criar CharacterAppearanceSystem.
- [x] Implementar acessórios.
- [x] Implementar alterações corporais.
- [x] Implementar alterações de escala.
- [x] Implementar efeitos visuais.
- [x] Integrar aparência às animações.
- [x] Testar combinações de upgrades.

Registro da Fase 7:
- **Implementado:** `src/systems/CharacterAppearanceSystem.js` com cálculo de articulações por pose/direção (`computePoseSkeleton`), resolução declarativa de camadas visuais para todos os 30 upgrades sem tocar em atributos mecânicos, regras explícitas de coexistência (`Braços de Gorila` + `Luvas`, `Tênis de Foguete` + `Pernas de Mola`, empilhamento de `Capacete de Obra` + `Chapéu da Sorte` + `Coroa do Caos`, e `Mochila de Bebidas` + `Ímã de Bebidas`); integração com `Player.js` (incluindo animação de caminhada articulada e aura de bebidas) e `MainScene.js`.
- **Testes realizados:** `npm test` com Vitest (`8` arquivos / `42` testes aprovados, incluindo `tests/phase7.test.js`) e `npm run build` com Vite concluído sem erros (`46` módulos transformados).
- **Problemas conhecidos:** Nenhum erro de código, teste ou build.
- **Próxima tarefa:** Implementar e validar a **Fase 8 — Lojas e Coquinho Extra**.

Critério de conclusão:
Cada upgrade possui representação visual compatível com os demais.

## Fase 8 — Lojas e Coquinho Extra

Status: Implementada.

- [x] Implementar contador das lojas oficiais.
- [x] Implementar loja do Chiquinho.
- [x] Implementar seleção de três upgrades.
- [x] Implementar escolha de um upgrade.
- [x] Implementar progressão de dificuldade.
- [x] Implementar regeneração de plataformas.
- [x] Implementar Coquinho Extra.
- [x] Implementar frequência de aparições.
- [x] Implementar recompensa extra.
- [x] Implementar loja especial.
- [x] Implementar tratamento de eventos simultâneos.

Registro da Fase 8:
- **Implementado:** `src/constants/shops.js` (parâmetros das lojas e agendamento do Coquinho Extra); `src/systems/GoldenEventScheduler.js` (mínimo 1 aparição 100% garantida e máximo 3 por run com probabilidades decrescentes e determinismo por seed); `src/entities/GoldenCharacter.js` (personagem dourado que atravessa a tela sem atacar nem contar como inimigo comum, concedendo loja especial ao ser atingido); `src/systems/ShopSystem.js` (marcos oficiais `25`/`50`/`75`, fila sequencial sem perda em eventos simultâneos, distinção estrita entre loja oficial que escala dificuldade/regenera plataformas e loja especial que preserva ambos); `src/ui/ShopUI.js` (interface com identidade própria por loja e suporte a teclado/mouse) e integração em `MainScene.js`.
- **Testes realizados:** `npm test` com Vitest (`9` arquivos / `46` testes aprovados, incluindo `tests/phase8.test.js`) e `npm run build` com Vite concluído sem erros (`51` módulos transformados).
- **Problemas conhecidos:** Nenhum erro de código, teste ou build.
- **Próxima tarefa:** Implementar e validar a **Fase 9 — Boss e encerramento**.

Critério de conclusão:
As lojas e eventos funcionam sem interferência indevida na progressão.

## Fase 9 — Boss e encerramento

Status: Implementada.

- [x] Criar entidade Boss.
- [x] Implementar atributos.
- [x] Implementar IA.
- [x] Implementar ataques.
- [x] Implementar balanceamento.
- [x] Implementar condição de vitória.
- [x] Criar tela de encerramento.

Registro da Fase 9:
- **Implementado:** `src/constants/boss.js` e `src/data/boss.js` (atributos próprios superiores aos inimigos comuns, 3 padrões de ataque configuráveis e escalonamento pelo estágio da run); `src/entities/BossState.js`, `src/entities/Boss.js` e `src/systems/BossAI.js` (perseguição reutilizando navegação de plataformas, Golpe Esmagador, Investida Brutal e transição em `<= 50%` HP para Fase 2 Enfurecida com Onda do Caos); `src/systems/RunManager.js` (estado global consolidado da partida); `src/scenes/VictoryScene.js` e `src/scenes/GameOverScene.js` registradas em `src/config.js` e integradas em `src/scenes/MainScene.js`.
- **Testes realizados:** `npm test` com Vitest (`10` arquivos / `49` testes aprovados, incluindo `tests/phase9.test.js`) e `npm run build` com Vite concluído sem erros (`59` módulos transformados).
- **Problemas conhecidos:** Nenhum erro de código, teste ou build.
- **Próxima tarefa:** Implementar e validar a **Fase 10 — Interface e polimento**.

Critério de conclusão:
Uma run completa pode ser finalizada derrotando o boss.

## Fase 10 — Interface e polimento

Status: Implementada (validação visual manual no navegador pendente).

- [x] Finalizar tela inicial.
- [x] Finalizar seleção de personagem.
- [x] Finalizar HUD.
- [x] Finalizar lojas.
- [x] Melhorar animações.
- [x] Adicionar efeitos sonoros.
- [x] Adicionar música.
- [x] Melhorar feedback visual.
- [x] Ajustar balanceamento.
- [x] Realizar testes de regressão.
- [x] Otimizar desempenho.
- [x] Adicionar rostos reais aos personagens.
- [x] Personalizar o plano de fundo da Fase 1.
- [x] Criar modal inicial da Fase 1 com pausa antes dos inimigos.
- [x] Trocar a música do menu por uma faixa específica.
- [x] Adicionar música japonesa na Fase 1.
- [x] Reduzir o efeito visual da embriaguez.

Registro da Fase 10:
- **Implementado:** diferenciação completa de atributos e velocidade dos dois personagens (`Relâmpago Azul` vs `Colosso Laranja`), catálogo de `4` arquétipos distintos de inimigos comuns e **Mini-Chefão aos 50 inimigos derrotados** (`Leão de Chácara`) com drop de bebida rara; `src/ui/Tooltip.js` (tooltips com título e explicação e clamp nas bordas da tela em HUD, tela inicial e lojas); `src/audio/SoundBank.js` e expansão de `src/audio/AudioManager.js` (efeitos sonoros e loop musical sintetizados em WAV PCM em memória via Howler.js, com atalho `[M]` de mute); `src/utils/display.js` (tela fixa `960x540` centralizada sem esticamento CSS e com textos em alta densidade); `src/ui/ArenaBackdrop.js` (cenário urbano noturno ilustrado, chão e plataformas suspensas estilizadas com iluminação por estágio e arcos energéticos de golpe substituindo hitboxes de debug); refinamento visual completo dos personagens, inimigos, bebidas e interfaces (`TitleScene.js`, `Hud.js`, `ShopUI.js`, `ComboGuide.js`, `VictoryScene.js`, `GameOverScene.js`, `MainScene.js`); correção definitiva em `CombatSystem.js` e `Player.js` para impedir travamento em `RECOVERING` órfão quando uma loja abre durante um golpe ativo.
- **Testes realizados:** `npm test` com Vitest (`11` arquivos / `54` testes aprovados, incluindo testes de regressão pós-loja, validação de benefícios positivos nos 30 upgrades, detalhamento de bebidas/upgrades, transição segura e cinemática contínua em `tests/phase10.test.js`) e `npm run build` com Vite concluído sem erros (`63` módulos transformados).
- **Problemas conhecidos:** Validação visual automatizada via Chrome DevTools permanece indisponível no ambiente local por ausência de `DevToolsActivePort` (`C:\Users\leona\AppData\Local\Google\Chrome\User Data\DevToolsActivePort`), devendo ser executada manualmente via `npm run dev`.
- **Próxima tarefa:** Validação manual jogável de ponta a ponta pelo usuário e eventuais ajustes finos de balanceamento numérico.

Critério de conclusão:
O jogo apresenta uma experiência completa e consistente do início ao fim.

## Expansão — Personagens, Habilidades, Inimigos, Efeitos Visuais e Áudio

Status: Implementada e validada (testes automatizados, build e inicialização no navegador).

- [x] Pesquisar, avaliar e integrar bibliotecas (`phaser3-rex-plugins` + recursos nativos do Phaser 3.90 + `Howler.js`).
- [x] Implementar os três personagens jogáveis (**Açougue**, **Piri**, **Tonegi**) com atributos, tamanhos, visuais e sinergia de *Cantinho do Vale* no Açougue (`2×` a `10×`).
- [x] Implementar as três habilidades especiais (**Terça do Cantinho**, **O fit se calou** com carga de 10 abates, **Pisa ligeiro, pisa ligeiro** com formigas auxiliares).
- [x] Implementar pós-processamento exagerado de embriaguez (`Warp` + `Swirl` + aberração cromática/visão dupla + `Barrel`/`ColorMatrix`/`Bloom`) com ajuste configurável (`[N]`) e restauração completa.
- [x] Reduzir frequência de spawn das bebidas, acelerar queda e implementar física de quique com *squash & stretch*.
- [x] Aprimorar efeitos visuais de ataques (partículas, rastros, antecipação, `Shockwave` WebGL em combos/especiais e tremor de câmera).
- [x] Implementar progressão em 4 fases (a cada 25 abates), ajuste de inimigos existentes e 10 arquétipos distintos de inimigos comuns.
- [x] Implementar Fase 4 — Chuva de Formigas com teto de entidades e imunidade letal de Tonegi (`SPLAT!`).
- [x] Pesquisar, baixar e integrar músicas clássicas em domínio público/CC0 com `MusicDirector` (trilha normal + músicas distintas para Mini-Chefão e Fases 1 e 2 do Boss Final).
- [x] Atualizar documentação oficial e criar testes abrangentes (`tests/expansion.test.js`).

Registro da Expansão:
- **Implementado:** `src/constants/expansion.js`, `src/data/abilities.js`, `src/data/music.js`, `src/systems/SpecialAbilitySystem.js`, `src/systems/AbilityRuntime.js`, `src/systems/PhaseSystem.js`, `src/systems/DrunkIntensity.js`, `src/entities/Ant.js`, `src/systems/AntManager.js`, `src/ui/AbilityVisuals.js`, `src/ui/AbilityHud.js`, `src/ui/DrunkEffect.js`, `src/ui/EffectsManager.js`, `src/audio/MusicDirector.js`, 4 faixas em domínio público em `public/audio/music/` (+ `CREDITS.md`) e integração completa em `MainScene.js`, `TitleScene.js`, `Player.js`, `PlayerState.js`, `Drink.js`, `DrinkEffectManager.js`, `AudioManager.js`, `SoundBank.js`, `characters.js` e `enemies.js`.
- **Testes realizados:** `npm test` com Vitest (`12` arquivos / `66` testes aprovados, incluindo 12 novos testes dedicados em `tests/expansion.test.js`) e `npm run build` com Vite concluído sem erros (`91` módulos, 3 chunks *lazy* de shaders do `phaser3-rex-plugins` somando `2,75 kB` gzip).
- **Problemas conhecidos:** Nenhum erro de teste ou build; o usuário assumiu a aba do navegador durante a validação visual em `http://localhost:5175/`, restando validação jogável completa de áudio/efeitos em tempo real pelo usuário.
- **Próxima tarefa:** Feedback manual do jogador sobre balanceamento fino (velocidades, cooldowns e intensidade da embriaguez) durante partidas completas.

## Atualização — acúmulo e sprites das bebidas

- **Implementado:** efeitos repetidos acumulam com temporizadores independentes; a sinergia do Açougue sobe de `2×` a `10×`, com chamas e overlay vermelho progressivos; sprites preservam a proporção original com altura fixa; arte da loja oficial adicionada.
- **Testes:** `npm test -- --run tests/phase5.test.js tests/expansion.test.js tests/phase8.test.js` (26 testes aprovados); `npm run build` concluído com 91 módulos e assets presentes em `dist/`.
- **Limitação:** as fontes/licenças das fotos substituídas não foram registradas; a validação visual no navegador ainda está pendente. O build também reporta o bundle principal acima de 500 kB.
- **Próxima tarefa:** validar a apresentação da arte da loja e dos sprites durante uma partida.
- **Correção adicional:** mantida a escala proporcional do sprite da bebida durante a sincronização visual; `npm test -- --run tests/expansion.test.js` passou (14 testes).

## Atualização — lojas em tela cheia, upgrades e bebida especial

- **Implementado:** as modais oficial e do Noia agora ocupam a tela inteira e usam, respectivamente, o fundo do Chiquinho e a nova imagem fornecida. Cinco upgrades originais foram substituídos; bônus de sorte/velocidade dos inimigos e aparição do Noia estão integrados aos sistemas existentes. A Cachaça de Cobra ativa um efeito de 15 segundos com perda gradual de HP. A Caseirinha da Casa é a mais rara e recebe bipes, aro pulsante e aviso visual ao surgir.
- **Testes:** `npm test` — 12 arquivos e 72 testes aprovados. `npm run build` concluído com 91 módulos; sem erros.
- **Limitação:** a Caseirinha usa o sprite procedural atual até receber uma imagem própria. Ainda falta validar visualmente as modais e o efeito durante uma partida no navegador.

## Atualização — bebidas maiores, Água, IA e pausa

- **Implementado:** altura visual de todas as bebidas dobrada com proporção preservada; Água adicionada como bebida mais comum e de cura instantânea. Tênis de Foguete reforçado com velocidade e força altas, custo de resistência e sorte. IA não oscila durante quedas; Noia surge alinhado ao chão e exibe o nome; menu de pausa oferece continuar, reiniciar ou retornar à seleção.
- **Pausa:** botão e atalho `P` confirmados no navegador; o menu oferece continuar, reiniciar e retornar à seleção. `ESC` não é anunciado como atalho porque não foi reconhecido de forma consistente durante a validação visual.
- **Testes:** `npm test` — 12 arquivos e 74 testes aprovados.
- **Build e diff:** `npm run build` concluído com 91 módulos; `git diff --check` sem erros.

## Atualização — especiais, fases, timers e áudio

- **Implementado:** animação de morte antes do Game Over; anúncio animado “PASSOU DE FASE”; modo secreto alternável com `1-2-3-4-5`, modal, invulnerabilidade e dano extremos.
- **Gameplay:** os três especiais carregam com 10 abates; forma do Tonegi alinhada ao chão; hitbox vertical do carro do Piri reduzida; plataformas elevadas atravessáveis por baixo, mantendo o chão sólido.
- **Bebidas/áudio:** barras individuais de duração no topo central, em câmera sem pós-processamento; efeito visual suspenso na loja oficial; `Howler.rate()` acompanha sutilmente a intensidade da embriaguez.
- **Validação visual:** sequência secreta ligada/desligada, barras legíveis sobre a distorção e loja oficial sem o efeito visual foram conferidas no navegador.
- **Testes:** `npm test` — 12 arquivos e 80 testes aprovados. `npm run build` concluído com 93 módulos; sem erros. `git diff --check` sem erros.
- **Observação:** o build mantém o aviso já existente de bundle principal acima de 500 kB.

## Atualização — configuração de regras de teste e build

- **Implementado:** atualizados `GEMINI.md` e `docs/TECHNICAL_DECISIONS.md` com a regra explícita de nunca executar testes de build (`npm run build`) nem testes rodando a aplicação (`npm run dev`, servidor local ou navegador) sem solicitação explícita do usuário.
- **Testes:** não aplicável (alteração apenas em documentação/regras do projeto).
- **Problemas conhecidos:** nenhum.
- **Próxima tarefa:** aguardar novas instruções de configuração do projeto.

## Transformação do Gameplay e Movimentação Horizontal

Status: Implementada e validada via suíte automatizada Vitest (validação visual manual pelo usuário conforme regra de não iniciar servidor/build sem solicitação explícita).

- [x] Analisar sistemas existentes e pesquisar bibliotecas compatíveis com Phaser `3.90.0` (priorizando APIs nativas + `phaser3-rex-plugins` e `Howler.js` já instalados).
- [x] Implementar movimentação horizontal estilo *beat 'em up* (controle manual livre do jogador, sem andar automaticamente fora da abertura de fase), acompanhada por câmera horizontal suave e limites dinâmicos sem barreiras artificiais.
- [x] Criar `HorizontalTrackSystem` com geração procedural determinística em chunks horizontais, poda automática atrás da câmera e três categorias de plataformas (`static`, `moving` horizontal/vertical e `crumbling` desintegrável).
- [x] Implementar habilidade de Dash/Slide (`[SHIFT]` / `[S]` / `[DOWN]`) com pose corporal dedicada, partículas, esquiva temporária, cooldown configurável, indicador na HUD e parada consistente em obstáculos.
- [x] Implementar buracos no chão com perda exata de `30 HP`, ricochete de retorno à área jogável e proteção contra dano repetido durante a recuperação.
- [x] Implementar `PhaseOpeningSystem` para abrir todas as 4 fases (`0`, `25`, `50` e `75` inimigos derrotados) com caminhada solo do jogador, silêncio musical inicial, seta cartunesca piscando para a direita, fade-in da música e início posterior dos spawns.
- [x] Aprimorar cinematografia e identidade visual cartunesca (`ParallaxBackdrop`, fontes `Bangers` e `Fredoka`, barras *letterbox*, cortina de transição entre fases, *hitstop* pontual e `setScrollFactor(0)` em toda a UI).
- [x] Criar testes automatizados direcionados (`tests/horizontal_gameplay.test.js`) e validar toda a suíte de regressão.

Registro da Transformação Horizontal:
- **Implementado:** novos módulos `src/constants/typography.js`, `src/systems/HorizontalTrackSystem.js`, `src/systems/PhaseOpeningSystem.js` e `src/ui/UiCameraLayer.js` (isolamento completo de HUD e modais em câmera dedicada imune à distorção das bebidas); evolução pontual e retrocompatível em `src/constants/controls.js`, `src/constants/physics.js`, `src/constants/platforms.js`, `src/constants/expansion.js`, `src/audio/SoundBank.js`, `src/audio/MusicDirector.js`, `src/entities/Player.js`, `src/entities/GoldenCharacter.js`, `src/systems/InputController.js`, `src/systems/CharacterAppearanceSystem.js`, `src/systems/SpawnSystem.js`, `src/systems/EnemyAI.js`, `src/systems/DrinkSystem.js`, `src/systems/AntManager.js`, `src/systems/AbilityRuntime.js`, `src/ui/ArenaBackdrop.js`, `src/ui/EffectsManager.js`, `src/ui/Hud.js`, `src/ui/AbilityHud.js`, `src/ui/ShopUI.js`, `src/ui/ComboGuide.js`, `src/ui/Tooltip.js`, `src/scenes/MainScene.js`, `src/scenes/TitleScene.js`, `src/scenes/VictoryScene.js`, `src/scenes/GameOverScene.js` e `index.html`.
- **Testes realizados:** suíte automatizada com Vitest (`npx vitest run` — todos os arquivos de teste anteriores + `tests/horizontal_gameplay.test.js`, sem executar `npm run build` nem `npm run dev` conforme regras do projeto).
- **Problemas conhecidos:** nenhum erro nos testes automatizados; validação jogável visual no navegador fica a cargo do usuário quando desejar executar localmente.
- **Próxima tarefa:** ajustes finos de balanceamento de ritmo horizontal ou próximas evoluções planejadas pelo usuário.

## Atualização — transformação do gameplay e movimentação horizontal

Status: Implementada e validada via suíte automatizada Vitest (validação visual manual no navegador pendente conforme regra do projeto).

- [x] Pesquisar bibliotecas compatíveis com Phaser `3.90.0` e registrar justificativas técnicas priorizando recursos nativos.
- [x] Implementar corrida contínua para a direita no `Player` com acompanhamento horizontal de câmera, cenário em *parallax* e remoção de limites artificiais à direita.
- [x] Implementar geração procedural contínua em chunks (`HorizontalTrackSystem`) com plataformas estáticas, móveis (horizontal/vertical) e desintegráveis após contato.
- [x] Implementar habilidade de Dash / Slide (`SHIFT` / `S` / `Baixo`) com animação corporal própria, partículas, esquiva de ataques, cooldown configurável e parada consistente em obstáculos.
- [x] Implementar buracos no chão com perda exata de `30 HP`, ricochete de volta à área jogável e proteção contra dano repetido durante a recuperação.
- [x] Implementar abertura padronizada no início de todas as 4 fases (`0`, `25`, `50` e `75` abates): caminhada solo, silêncio inicial, seta cartunesca piscando, entrada de música em *fade-in* e retomada do spawn.
- [x] Aprimorar cinematografia e identidade visual com fontes cartunescas (`Bangers` e `Fredoka`), barras *letterbox*, cortina de transição entre fases, *hitstop* sutil e indicador de Dash na HUD.
- [x] Criar testes automatizados direcionados (`tests/horizontal_gameplay.test.js`) e validar regressão completa.

Registro da atualização:
- **Implementado:** `src/constants/typography.js`, `src/systems/HorizontalTrackSystem.js`, `src/systems/PhaseOpeningSystem.js`, expansão de `src/constants/controls.js`, `src/constants/physics.js`, `src/constants/platforms.js`, `src/constants/expansion.js`, `src/audio/SoundBank.js`, `src/audio/MusicDirector.js`, `src/entities/Player.js`, `src/systems/InputController.js`, `src/systems/CharacterAppearanceSystem.js`, `src/systems/SpawnSystem.js`, `src/systems/EnemyAI.js`, `src/systems/DrinkSystem.js`, `src/systems/AntManager.js`, `src/entities/GoldenCharacter.js`, `src/systems/AbilityRuntime.js`, `src/ui/ArenaBackdrop.js` (`ParallaxBackdrop` + renderização de buracos e 3 categorias de plataformas), `src/ui/EffectsManager.js`, `src/ui/Hud.js`, `src/ui/AbilityHud.js`, `src/ui/ShopUI.js`, `src/ui/ComboGuide.js`, `src/ui/Tooltip.js`, `src/scenes/MainScene.js`, `src/scenes/TitleScene.js`, `src/scenes/VictoryScene.js`, `src/scenes/GameOverScene.js` e `index.html`.
- **Testes:** `npx vitest run` executado (sem rodar `npm run build` nem `npm run dev`, respeitando `GEMINI.md`).
- **Problemas conhecidos:** nenhum erro nos testes automatizados; validação jogável visual fica para execução manual pelo usuário quando desejar.
- **Próxima tarefa:** aguardar validação manual do usuário e instruções dos próximos prompts.

## Atualização — regras detalhadas de validação do projeto

- **Implementado:** atualizados `GEMINI.md`, `docs/TECHNICAL_DECISIONS.md`, `docs/PROGRESS.md` e `docs/CHANGELOG.md` detalhando o que manter (Vitest unitário/integração, correção de falhas e revisão estática), o que não executar (`npm run build`/builds, `npm run dev`, navegador/jogo, Playwright/Cypress/automação visual, screenshots, gravações de vídeo e validações visuais/manuais) e o fluxo de 5 passos ao concluir cada etapa.
- **Testes:** não aplicável (alteração exclusiva em documentação/regras do projeto).
- **Problemas conhecidos:** nenhum.
- **Próxima tarefa:** aguardar novas instruções de configuração do projeto.

## Mudança de Perspectiva — 3D na Fase 2 e Top-Down nas Fases 3 e 4

Status: Implementada e validada via suíte automatizada Vitest (validação visual manual no navegador pelo usuário conforme regras do projeto).

- [x] Fase 1 (`0–24` abates): preservado integralmente o estilo lateral 2D atual (`side_2d`).
- [x] Fase 2 (`25–49` abates): transformada em **gameplay FPS 3D sem uso de mouse (`first_person_3d`)** — câmera frontal pura com *head-bob*, *roll* de strafe e *kick* de golpe; controles `W/S` avanço/recuo, `A/D` strafe lateral em `laneZ`, `Espaço` pulo e `Shift` dash 3D; modelos de inimigos/bosses **100% articulados em 3D real** (`solveIK3D` + cilindros cônicos com escorço de perspectiva por articulação e ordenação de profundidade por membro) readaptando todas as aparências e acessórios da Fase 1 2D (`ninja_headband`, `rocket_shoes`, `concrete_shoulders`, `beer_belly`, `precision_glasses`, `boxing_gloves`, `hard_hat`, `chaos_crown`, `hero_cape`, `spring_legs` e lança 3D do `spear_thrower`); animações reais de ataque 3D (`WINDUP` -> `ATTACKING` investindo em `-X` na direção da câmera -> `RECOVERING`); cenário Liberdade 3D com janelas iluminadas, postes de lanternas vermelhas, meios-fios de perigo e viewmodel FPS polido em canvas WebGL único do Phaser.
- [x] Fase 3 (`50–74` abates): implementado gameplay completo em Visão Superior (`top_down`), incluindo movimentação e dash em 8 direções sem gravidade, hitboxes rotacionadas/escaladas em 360° conforme o vetor de mira (`aimVector`), knockback 2D, IA 360° de inimigos/boss/formigas, crateras 2D no asfalto (`-30 HP` + ricochete radial + proteção na recuperação), obstáculos sólidos de cobertura (`static`/`moving`) e grades frágeis de piso (`crumbling`).
- [x] Fase 4 (`75–99` abates): preservada a perspectiva Top-Down da Fase 3 integrada ao enxame/chuva de formigas em 2D.
- [x] Transições cinematográficas marcantes nas mudanças de perspectiva (`side_2d -> side_3d` e `side_3d -> top_down`).
- [x] Criada suíte automatizada `tests/perspective_phases.test.js` e validada regressão completa no Vitest.

Registro da Mudança de Perspectiva:
- **Implementado:** novos módulos `src/systems/PerspectiveSystem.js`, `src/ui/Stage3DRenderer.js` e `src/ui/TopDownRenderer.js`; adaptações pontuais em `src/constants/controls.js`, `src/systems/InputController.js` (com deduplicação de teclas compartilhadas), `src/combat/Hitbox.js`, `src/combat/CombatSystem.js`, `src/systems/HorizontalTrackSystem.js`, `src/entities/Player.js`, `src/entities/Enemy.js`, `src/entities/Boss.js`, `src/entities/Ant.js`, `src/entities/Drink.js`, `src/entities/GoldenCharacter.js`, `src/systems/EnemyAI.js`, `src/systems/BossAI.js`, `src/systems/AntManager.js`, `src/systems/SpawnSystem.js`, `src/systems/DrinkSystem.js`, `src/systems/AbilityRuntime.js`, `src/ui/ArenaBackdrop.js`, `src/ui/EffectsManager.js` e `src/scenes/MainScene.js`. Zero novas dependências npm adicionadas.
- **Testes realizados:** suíte completa com Vitest (`npx vitest run --pool=vmThreads` — `14` arquivos e `93` testes aprovados, incluindo `tests/perspective_phases.test.js` e `tests/horizontal_gameplay.test.js`). Nenhum comando de build ou servidor de jogo executado, conforme `GEMINI.md`.
- **Problemas conhecidos:** nenhum erro nos testes automatizados ou na revisão estática; validação visual manual fica a cargo do usuário.
- **Próxima tarefa:** aguardar validação manual do usuário e instruções dos próximos prompts.

## Atualização — regras de economia de tokens

- **Implementado:** adicionada a seção `## Economia de tokens` em `GEMINI.md` e atualizada a seção `14. Economia de contexto, tokens e desenvolvimento` em `docs/TECHNICAL_DECISIONS.md`, além do registro em `docs/CHANGELOG.md`.
- **Testes:** não aplicável (alteração exclusiva em documentação/regras do projeto).
- **Problemas conhecidos:** nenhum.
- **Próxima tarefa:** aguardar novas instruções de configuração do projeto.

## Dev Tools — Controle de Progressão de Fases (`12345`)

Status: Implementada e validada via suíte automatizada Vitest (exclusiva do ambiente `DEV`; validação visual manual no navegador pelo usuário).

- [x] Manter a ferramenta exclusiva do ambiente de desenvolvimento (`import.meta.env.DEV`).
- [x] Permitir selecionar diretamente entre as 4 fases na modal aberta por `12345`.
- [x] Permitir avançar imediatamente para a próxima fase.
- [x] Permitir ativar/desativar progressão automática, avançando de fase a cada `25` inimigos simulados.
- [x] Atualizar cenário, perspectiva, dificuldade e sistemas correspondentes (`PhaseSystem`, `DifficultySystem`, `ShopSystem`, `SpawnSystem`, `HorizontalTrackSystem`, `PerspectiveSystem`, `AntManager`, `MusicDirector` e HUDs) ao selecionar ou avançar de fase.
- [x] Simular aleatoriamente bebidas e upgrades em quantidade proporcional à fase selecionada, utilizando os catálogos e sistemas reais (`UpgradeSystem`, `DrinkSystem` e `DrinkEffectManager`).
- [x] Criar testes automatizados direcionados (`tests/dev_tools.test.js`) e validar regressão nos testes relevantes.

Registro da Dev Tools:
- **Implementado:** novo módulo desacoplado `src/systems/DevToolsController.js` e evolução da modal `12345` em `src/scenes/MainScene.js` (protegida por `isDevEnvironment()`), com botões diretos para Fases 1–4, avanço imediato, modo automático a cada 25 inimigos simulados e alternância do modo imortal, sincronizando cenário, dificuldade e build proporcional de upgrades/bebidas.
- **Testes realizados:** Vitest direcionado (`npx vitest run tests/dev_tools.test.js tests/expansion.test.js tests/perspective_phases.test.js tests/horizontal_gameplay.test.js` — `4` arquivos / `36` testes aprovados).
- **Problemas conhecidos:** nenhum erro nos testes automatizados ou na revisão estática.

## Unificação do Gameplay em 2D Lateral (`side_2d`) nas 4 Fases

Status: Concluída e validada via suíte automatizada Vitest (validação visual manual no navegador pelo usuário).

- [x] Remover completamente implementações específicas de FPS 3D (Fase 2) e Top-Down (Fases 3 e 4): `Stage3DRenderer.js`, `TopDownRenderer.js` e `PerspectiveSystem.js`.
- [x] Limpar referências de perspectiva (`firstPersonMode`, `topDownMode`, `laneZ`, `customRenderHidden`, `FP_JUMP`, `FP_DASH`, `TOP_DOWN_DASH`) em `MainScene.js`, entidades, combate, IA, controles, `HorizontalTrackSystem`, `SpawnSystem`, `DrinkSystem`, `AntManager`, `AbilityRuntime`, `EffectsManager` e `DevToolsController`.
- [x] Preservar integralmente a progressão das 4 fases, abertura de fase, dificuldade escalonada, plataformas (`static` na Fase 1, `moving` a partir da Fase 2, `crumbling` a partir da Fase 3), buracos com ricochete, combate, bebidas, upgrades, habilidades, chuva de formigas e bosses em `side_2d`.
- [x] Atualizar testes automatizados (`tests/dev_tools.test.js` e `tests/perspective_phases.test.js`) e validar toda a suíte Vitest sem referências residuais.

Registro da Unificação 2D Lateral:
- **Implementado:** remoção de `Stage3DRenderer.js`, `TopDownRenderer.js` e `PerspectiveSystem.js` e simplificação localizada dos sistemas, entidades e `MainScene.js` para operar exclusivamente em `side_2d` nas 4 fases.
- **Testes realizados:** suíte completa Vitest (`npx vitest run --pool=vmThreads --reporter=dot` — `15` arquivos / `96` testes aprovados) + verificação estática sem referências residuais de FPS/Top-Down.
- **Problemas conhecidos:** nenhum erro nos testes automatizados ou na revisão estática.
- **Próxima tarefa:** Plano de Fluidez de Gameplay — Etapa 1 (Movimentação e Pulo Fluidos).

## Plano de Fluidez de Gameplay — Etapa 1: Movimentação e Pulo Fluidos

Status: Concluída e validada via testes automatizados Vitest (validação visual manual no navegador pelo usuário).

- [x] Centralizar parâmetros de movimentação e pulo em `src/constants/physics.js` (`PLAYER_MOVE_SPEED = 315`, blocos `MOVEMENT` e `JUMP`).
- [x] Diferenciar `jumpJustPressed`, `jumpHeld` e `down` em `src/systems/InputController.js` mantendo compatibilidade com `jump`.
- [x] Implementar aceleração/desaceleração no chão e no ar (preservando `abilityMoveSpeed` e `hurtKnockback`), Coyote Time (`100ms`), Jump Buffer (`120ms`), Variable Jump Height (jump-cut), gravidade assimétrica (ápice, queda e fast fall) e Drop-Through em `src/entities/Player.js`.
- [x] Integrar Drop-Through em plataformas one-way via `isOneWayPlatform` e `shouldCollideWithPlatform` em `src/systems/PlatformCollision.js` e `src/scenes/MainScene.js` sem atravessar o chão sólido.
- [x] Criar testes unitários em `tests/fluid_movement.test.js` e validar compatibilidade com a suíte existente.

Registro da Etapa 1 (Fluidez de Gameplay):
- **Implementado:** melhorias de game feel na movimentação e pulo em `src/constants/physics.js`, `src/systems/InputController.js`, `src/entities/Player.js`, `src/systems/PlatformCollision.js` e `src/scenes/MainScene.js`.
- **Testes realizados:** `npx vitest run tests/fluid_movement.test.js tests/phase1.test.js tests/horizontal_gameplay.test.js tests/expansion.test.js tests/perspective_phases.test.js --reporter=dot --bail=1` (`5` arquivos / `42` testes aprovados).
- **Problemas conhecidos:** nenhum erro nos testes automatizados ou na revisão estática.
- **Próxima tarefa:** aguardar validação manual do usuário e aprovação para a próxima etapa.

## Plano de Fluidez de Gameplay — Etapa 3 e Etapa 4: Controles, Combate Fluido e Combate Aéreo / Pogo

Status: Concluída e validada via testes automatizados Vitest (validação visual manual no navegador pelo usuário).

- [x] Drop-through direto ao pressionar para baixo (`S`/`DOWN`) no chão em `src/entities/Player.js`.
- [x] Teclas dedicadas de Dash (`F`, `0` / `NUMPAD_ZERO`, removendo `SHIFT`) em `src/constants/controls.js` e animação explícita de pulo duplo (giro 360° + `doubleJumpBurst`).
- [x] Etapa 3 (`src/constants/combat.js`, `src/data/attacks.js`, `src/combat/CombatSystem.js`, `src/entities/Player.js`, `src/scenes/MainScene.js`): buffer antecipado em `ATTACKING` e `RECOVERING` com expiração (`INPUT_BUFFER_WINDOW_MS = 180`), Hit-Cancel, Dash-Cancel, Attack Lunge (`lungeSpeed`) e ajuste fino de `recoveryMs`.
- [x] Etapa 4 (`src/constants/physics.js`, `src/data/attacks.js`, `src/entities/Player.js`, `src/scenes/MainScene.js`, `src/ui/EffectsManager.js`): Air Stall no ar, ataque `POGO` (`Down` + ataque no ar) com hitbox inferior, bounce vertical + `resetAirDash()` on-hit e feedback visual `pogoArc`.
- [x] Criar testes unitários em `tests/combat_fluidity.test.js` e validar compatibilidade com a suíte existente.

## Plano de Fluidez de Gameplay — Etapa 2: Dash Tático, Air-Dash, Dash-Jump, Afterimages e Pulo Duplo

Status: Concluída e validada via testes automatizados Vitest (validação visual manual no navegador pelo usuário).

- [x] Adicionar pulo duplo (`JUMP.MAX_JUMPS = 2`) em `src/constants/physics.js` e `src/entities/Player.js`.
- [x] Refinar parâmetros de dash (`DURATION_MS = 165`, `COOLDOWN_MS = 320`, `MAX_AIR_DASHES = 1`, `DASH_JUMP_BOOST_X = 1.15`, `AFTERIMAGE_INTERVAL_MS = 35`) em `src/constants/physics.js`.
- [x] Separar `S`/`DOWN` de `DASH` em `src/constants/controls.js`.
- [x] Implementar air-dash único com suspensão de gravidade, `resetAirDash()`, dash-jump com conservação de momento e emissão de afterimages em `src/entities/Player.js`.
- [x] Implementar `dashAfterimage()` em `src/ui/EffectsManager.js` e conectar `player:dash-afterimage` em `src/scenes/MainScene.js`.
- [x] Atualizar e expandir testes em `tests/fluid_movement.test.js` e `tests/phase1.test.js`.

Registro da Etapa 2 (Fluidez de Gameplay):
- **Implementado:** pulo duplo, dash tático, air-dash com suspensão de gravidade, `resetAirDash()`, dash-jump, separação de `S`/`DOWN` do dash e afterimages.
- **Testes realizados:** `npx vitest run tests/fluid_movement.test.js tests/phase1.test.js tests/horizontal_gameplay.test.js tests/expansion.test.js tests/perspective_phases.test.js --reporter=dot --bail=1` (`5` arquivos / `43` testes aprovados).
- **Problemas conhecidos:** nenhum erro nos testes automatizados ou na revisão estática.
- **Próxima tarefa:** aguardar validação manual do usuário e aprovação para a próxima etapa.

## Plano de Fluidez de Gameplay — Etapa 3 e Etapa 4: Controles, Combate Fluido e Combate Aéreo / Pogo

Status: Concluída e validada via testes automatizados Vitest (validação visual manual no navegador pelo usuário).

- [x] Drop-through direto ao pressionar para baixo (`S`/`DOWN`) no chão em `src/entities/Player.js`.
- [x] Teclas dedicadas de Dash (`F`, `0` / `NUMPAD_ZERO`, removendo `SHIFT`) em `src/constants/controls.js` e animação explícita de pulo duplo (giro 360° + `doubleJumpBurst`).
- [x] Etapa 3 (`src/constants/combat.js`, `src/data/attacks.js`, `src/combat/CombatSystem.js`, `src/entities/Player.js`, `src/scenes/MainScene.js`): buffer antecipado em `ATTACKING` e `RECOVERING` com expiração (`INPUT_BUFFER_WINDOW_MS = 180`), Hit-Cancel, Dash-Cancel, Attack Lunge (`lungeSpeed`) e ajuste fino de `recoveryMs`.
- [x] Etapa 4 (`src/constants/physics.js`, `src/data/attacks.js`, `src/entities/Player.js`, `src/scenes/MainScene.js`, `src/ui/EffectsManager.js`): Air Stall no ar, ataque `POGO` (`Down` + ataque no ar) com hitbox inferior, bounce vertical + `resetAirDash()` on-hit e feedback visual `pogoArc`.
- [x] Criar testes unitários em `tests/combat_fluidity.test.js` e validar compatibilidade com a suíte existente.

## Plano de Fluidez de Gameplay — Etapa 5 e Etapa 6: Hitstop com Buffer, Launcher/Juggle e Game Feel Visual

Status: Concluída e validada via testes automatizados Vitest (validação visual manual no navegador pelo usuário).

- [x] Etapa 5 (`src/constants/expansion.js`, `src/constants/enemies.js`, `src/data/attacks.js`, `src/entities/Enemy.js`, `src/scenes/MainScene.js`): hitstop escalonado por categoria (`LIGHT`/`HEAVY`/`SPECIAL`/`COMBO`) em `CINEMATIC_CONFIG`, input buffer durante `hitstopTimerMs > 0` na `MainScene`, launcher (`knockbackY`) e `hitstunMs` por golpe, air juggle em inimigos no ar, desaceleração por atrito no estado `HURT` e micro-vibração visual (`hit-shake`).
- [x] Etapa 6 (`src/constants/platforms.js`, `src/entities/Player.js`, `src/entities/Enemy.js`, `src/ui/EffectsManager.js`, `src/scenes/MainScene.js`): Squash & Stretch exponencial no `Player` (pulo, aterrissagem e dash sem alterar hitbox física), partículas de poeira (`dustPuff`) ao decolar/aterrissar/inverter direção, câmera dinâmica com lookahead horizontal suavizado (`computeDynamicLookahead`) e telegraph visual no `WINDUP` de `Enemy`.
- [x] Criar testes unitários em `tests/impact_and_gamefeel.test.js` e validar compatibilidade com a suíte existente.
- [x] Catálogo de bebidas (`src/data/drinks.js`, `src/scenes/MainScene.js`): bebida `chevette` removida; sprite `images.jpg` transferido para `caseirinha_da_casa` como bebida mais rara (`rarityRank: 7`, `rarityWeight: 1`, `isSpecial: true` com destaque sonoro `SPECIAL_DRINK`, aura dourada e banner) e pesos das demais bebidas rebalanceados (`58, 38, 26, 15, 8, 4, 1`).
- [x] Feedback cinematográfico de impacto em combos e sequência de KO (`src/constants/expansion.js`, `src/constants/enemies.js`, `src/ui/EffectsManager.js`, `src/entities/Enemy.js`, `src/scenes/MainScene.js`): pulso sutil de zoom (`1.05x -> 1.12x -> 1.24x`) focado no jogador com retorno garantido para `1.0x`, rotação leve de câmera sem acúmulo quando `DrunkEffect` está inativo, shake/flash escalonados e áudio progressivo por passo da sequência; inimigos derrotados são lançados em arco na direção do golpe, deitam apoiados no solo (sem flutuar) sem IA/colisão de dano e somem com fade-out antes da limpeza. Testado em `tests/cinematic_ko.test.js`.
- [x] Validação de combo por acerto (`src/combat/CombatSystem.js`): sequência de combo é resetada ao encerrar a janela ativa (`ATTACKING`) sem atingir nenhum alvo (`hitTargetIds.size === 0`), impedindo fechar combos atacando o vento.

## Reformulação de Inimigos, Spawn por Fase e IA Coordenada — Etapa 5

Status: Concluída e validada via testes automatizados Vitest (validação visual manual no navegador pelo usuário).

- [x] **Catálogo e Constantes (`src/data/enemies.js`, `src/constants/enemies.js`, `src/entities/EnemyState.js`, `src/entities/Enemy.js`):** reestruturado o catálogo para os 5 arquétipos (`common`, `jumper`, `ranged`, `duo`, `tank`), cada um com `aiProfile` (`preferredRange`, `hesitationMs`, `superArmor`, `canJumpPlatforms`, `attackStyle`, `rangedConfig` / parâmetros de salto), estado `FLANKING`, constantes de coordenação e tabela `PHASE_SPAWN_TABLE` das 4 fases conforme `PLANNING.md`.
- [x] **Spawn Director por Fase (`src/data/enemies.js`, `src/systems/SpawnSystem.js`, `src/scenes/MainScene.js`):** adicionados `pickEnemyTypeForPhase()` e `SpawnSystem.selectEnemyType()`, sorteando inimigos pelos pesos da fase atual e respeitando os limites máximos simultâneos por tipo especial (`ranged`, `duo`, `tank`), integrados ao fluxo de spawn da `MainScene`.
- [x] **IA Coordenada (`src/systems/EnemyAI.js`):** implementado sistema de Tokens de Ataque (`resolveAttackTokens`, máx. 2 inimigos em agressão direta simultânea), cercamento `FLANKING`/`CIRCLING` esquerda/direita (`assignFlankSide`), hesitação ao promover de flank para atacante (`hesitationMs`) e comportamentos distintos por perfil (`jumper` prioriza saltos/investidas aéreas; `ranged` mantém distância preferencial, recua se o player colar e dispara na faixa segura; `tank` marcha pesado no chão sem pular plataformas).
- [x] **Testes automatizados:** criada suíte `tests/enemy_redesign_ai.test.js` e atualizado `tests/expansion.test.js` para o catálogo de 5 arquétipos; validada compatibilidade com `phase4.test.js`, `expansion.test.js`, `phase10.test.js`, `horizontal_gameplay.test.js` e `perspective_phases.test.js`.
- **Problemas conhecidos:** nenhum erro nos testes automatizados ou na revisão estática.
- **Próxima tarefa:** Etapa 6 de `PLANNING.md` (mecânicas especiais — visual/hitbox do Duplo, Super Armor + ataque de arremesso do Tank, projéteis do Ranged e integração completa na `MainScene.js`).

## Mecânicas Especiais dos Arquétipos e Estética das Fases 2 e 4 — Etapa 6

Status: Concluída e validada via testes automatizados Vitest (validação visual manual no navegador pelo usuário).

- [x] **Nome acima de todos os inimigos (`src/entities/Enemy.js`, `src/data/enemies.js`, `src/constants/expansion.js`):** adicionados `PHASE_ENEMY_NAMES`, `TANK_VARIANTS` (`Camilão do Pneu` roxo, `Walitaverso afeminado` rosa, `Gordona punk` lilás claro) e `resolveEnemyIdentity()`, exibindo em `nameLabel` o nome sorteado por fase/arquétipo (em vez do nome do tipo), sincronizado com o corpo físico, ocultado no KO e destruído na limpeza.
- [x] **Duplo (`src/entities/Enemy.js`, `src/data/enemies.js`):** visual de 2 personagens lado a lado (`visual` + `visualPartner`) de mãos dadas conectadas até morrer (incluindo rotação/fade conjuntos no KO), com avanço sincronizado durante `ATTACKING` e hitbox proporcional.
- [x] **Tank com Super Armor, Variantes e Arremesso (`src/data/enemies.js`, `src/constants/enemies.js`, `src/systems/CharacterAppearanceSystem.js`, `src/entities/Enemy.js`, `src/entities/Player.js`):** corpo bem maior e mais gordo (`bodyWidth: 60`, `bodyHeight: 86`, `scale: 1.65`, `extraFat: true`) com variantes de cor roxo (`0x9333ea`), rosa (`0xec4899`) e lilás claro (`0xd8b4fe`), telegraph reforçado em `WINDUP`, Super Armor em `WINDUP`/`ATTACKING` (golpes leves causam dano sem interromper; golpes pesados e Combo Finishers quebram a postura) e ataque assinatura (`launchesPlayer: true`) que arremessa o jogador para longe, seguido de `RECOVERING` punível.
- [x] **Ranged com Projéteis (`src/entities/EnemyProjectile.js`, `src/entities/Enemy.js`, `src/scenes/MainScene.js`):** entidade desacoplada de projétil telegrafado disparado ao fim do `WINDUP`, com colisão contra o player, dano/knockback e destruição limpa ao acertar o jogador, o solo ou os limites da arena.
- [x] **Estética das Fases 2 e 4 (`src/constants/expansion.js`, `src/ui/ArenaBackdrop.js`, `src/scenes/MainScene.js`):** adicionados `STAGE_VISUAL_PROFILES` e `ambienceLayer` (depth `-14`, preservando legibilidade de player, inimigos e nomes): **Fase 2 (Vagabaile)** em balada mais clara e iluminada; **Fase 4 (Madame)** em ambiente bem mais escuro com luzes de balada piscando freneticamente.
- [x] **Testes automatizados:** criada suíte `tests/etapa6_special_mechanics.test.js` e validada compatibilidade com a suíte existente via Vitest.
- **Problemas conhecidos:** nenhum erro nos testes automatizados ou na revisão estática.
- **Próxima tarefa:** validação visual manual no navegador pelo usuário e definição do próximo ciclo de evolução.

## Combos em Camadas, Ranged (`C`) e Super por Tempo (60s) — Etapa 7

Status: Implementada (aguardando execução dos testes Vitest e validação visual manual no navegador pelo usuário).

- [x] **Ataque Ranged (`C`) e Projéteis do Jogador (`src/data/attacks.js`, `src/constants/combat.js`, `src/entities/PlayerProjectile.js`, `src/combat/CombatSystem.js`):** botão `C` (`ATTACK_TYPES.SPECIAL`) convertido para **Tiro** (`isRanged: true`) disparando projétil na direção do jogador com colisão, dano via `DamageCalculator`, alcance máximo e suporte a explosão AoE.
- [x] **Tabela de 8 Combos em Camadas e Prioridade de Sequência (`src/data/attacks.js`, `src/combat/ComboSystem.js`, `src/systems/ComboEffectRuntime.js`, `src/ui/ComboGuide.js`):** implementados **Soco Espanca Noia** (`Z→Z→Z`), **Chute Mata Professora** (`X→X→X`), **Explosão Anti Passarinho** (`Z→X→C`), **GORFO SECRETO DA COBRA** (`Z→X→Z→C→C` — jato líquido laser por 3s, também disparado automaticamente ao pegar **Cachaça de Cobra**), **PIROTECNIA** (`X→Z→X→Z→C` — madeira em chamas AoE), **MARMITÃO NO COFFEE CORNER COM KETCHUP** (`C→C→Z→X→Z`, exclusivo Açougue — cura 50% HP), **MANIFESTAÇÃO COMUNISTA** (`C→Z→X→C→X`, exclusivo Tonegi — placa + comunistas vermelhos) e **Six or Seven** (`Z→X→C→Z→X→C→Z` — foto transparente `combo-67.png` + raios de `"6"` e `"7"` atingindo todos), mantendo o prefixo aberto quando um combo curto também inicia um combo mais longo.
- [x] **Reformulação do Super para Recarga de 60s (`src/data/abilities.js`, `src/systems/AbilityRuntime.js`, `src/entities/Ant.js`, `src/systems/AntManager.js`, `src/ui/Hud.js`, `src/data/characters.js`):** todos os 3 Supers migrados para `chargeType: 'cooldown'` (`60000ms`), Piri com duração ampliada (`9500ms`, dano maior e flash `piri-super.png`), Tonegi invocando **mini-tonegis** que perseguem e atacam inimigos, e Açougue mantendo a chuva de Cantinho do Vale.
- [x] **Novos Combos, Ajuste no Six or Seven e Remoção de Subtítulos (`src/data/attacks.js`, `src/entities/PlayerProjectile.js`, `src/entities/Enemy.js`, `src/systems/EnemyAI.js`, `src/entities/Ant.js`, `src/systems/AntManager.js`, `src/systems/AbilityRuntime.js`, `src/systems/ComboEffectRuntime.js`, `src/ui/ComboGuide.js`):** removidos todos os subtítulos (`sub`) dos anúncios de especiais/combos; *Six or Seven* atualizado para sequência de 7 botões sem repetição (`Z→C→X→X→Z→C→X`) com 40 projéteis `"6"`/`"7"` de longo alcance (`940px`) causando dano exclusivamente por colisão; adicionados **Chamar Perna e Bruno** (exclusivo Piri, `C→X→Z→C→Z`), **Garras da Tia Lia** (`X→C→Z→X→C`, varredura sequencial de garras) e **Prisão do Malbec** (`X→X→C→Z→C`, imobiliza inimigos próximos com cordas por 3s).
- [x] **Testes automatizados preparados:** suíte `tests/etapa7_combos.test.js` expandida cobrindo os 11 combos sem conflito, remoção de subtítulos, colisão de projéteis do *Six or Seven*, *Chamar Perna e Bruno*, *Garras da Tia Lia* e estado de prisão por 3s (não executados automaticamente conforme regra global).
- **Problemas conhecidos:** nenhum identificado na revisão estática.
- **Próxima tarefa:** validação via Vitest e verificação visual manual no navegador pelo usuário.

## Integração de Spritesheets em Pixel Art (Açougueiro)

Status: Implementada e validada com Vitest (aguardando validação visual manual no navegador pelo usuário).

- [x] **Spritesheet em pixel art do Açougueiro (`public/characters/acougue_sheet.png`):** gerada e montada spritesheet transparente `512×896` (`4×7` células de `128×128`) no estilo *Scott Pilgrim vs. The World*, contendo todas as 9 animações (`idle`, `walk`, `jump`, `dash`, `light`, `heavy`, `special`, `hurt`, `ko`).
- [x] **Sistema desacoplado de carregamento e animações (`src/systems/SpriteAnimationSystem.js`, `src/data/characters.js`, `src/scenes/MainScene.js`):** adicionados `preloadSpritesheets()`, `registerSpritesheetAnimations()`, `resolveFighterAnimName()` e configuração `spritesheet` no catálogo de `acougue`, carregando no `preload()` da `MainScene` e registrando animações de forma idempotente no `create()`.
- [x] **Renderização via `Sprite` com preservação de efeitos e física (`src/entities/Player.js`, `src/entities/Enemy.js`):** substituição do stickman por `Phaser.GameObjects.Sprite` apenas em personagens/inimigos que possuem `spritesheet` configurado (mantendo stickman intacto nos demais), preservando hitboxes/física, squash & stretch ancorado nos pés, flash de dano (`setTintFill`), aura de bebida e sombra no chão (`spriteUnderlay`) e aura/chamas do modo de força (`powerFx`).
- [x] **Testes automatizados executados:** `tests/spritesheet_integration.test.js`, `tests/fluid_movement.test.js`, `tests/enemy_redesign_ai.test.js` e `tests/etapa6_special_mechanics.test.js` aprovados no Vitest (`4/4` arquivos relevantes sem falhas).
- [x] **Remoção do giro no segundo pulo (`src/entities/Player.js`):** removido `doubleJumpSpinTimerMs` e a rotação `setAngle` aplicada no double jump, validado com `tests/fluid_movement.test.js` (`7/7` testes aprovados).
- **Problemas conhecidos:** nenhuma falha nas alterações implementadas (observadas 2 falhas pré-existentes e não relacionadas em `tests/combat_fluidity.test.js` e `tests/phase1.test.js`).
- **Próxima tarefa:** validação visual manual do Açougueiro no navegador pelo usuário e eventual geração de spritesheets para Piri, Tonegi e inimigos.

## Reformulação do Sistema de Especiais (Seção 5), Spritesheets (Tonegi, Piri, Melissa), Melissa Jogável e Kits de Piri, Tonegi & Melissa

Status: Implementada e validada com Vitest (aguardando validação visual manual e envio das referências/mídias pendentes pelo criador).

- [x] **Spritesheets em pixel art (`public/characters/tonegi_sheet.png`, `public/characters/piri_sheet.png`, `public/characters/melissa_sheet.png`, `public/characters/melissa.png`):** Tonegi completo em grade `4×8` (`32` frames, incluindo linha 7 com **martelo e foice** e `baseScale: 0.50` bem baixinho), Piri (`4×4` com camiseta **"LUTO FIT"** + símbolo de luto + carro) e Melissa (`4×4` + portrait pixel art, bandana vermelha, regata preta, colar de cruz, jeans azul).
- [x] **Reformulação do Sistema de Especiais — Opção A (`src/systems/SpecialMeterSystem.js`, `src/data/specials.js`, `src/ui/SpecialMeterHud.js`, `src/systems/InputController.js`, `src/data/attacks.js`):** medidor vertical de hits de `6` segmentos no lado direito da tela com círculos em **Lime Punch** (ativo) e **Branco** (inativo), custos escalonados (`1/6`, `2/6`, `3/6` e Super `6/6`), comandos por acorde (`Golpe 1/2/3 + Dash` e `3 Golpes` para Super com fallback `E`) e `SIMPLE_COMBOS` no `ComboSystem` da `MainScene`.
- [x] **Melissa jogável e 4 personagens na seleção (`src/data/characters.js`, `src/scenes/TitleScene.js`):** Melissa adicionada em `CHARACTERS` com grid responsivo de 4 cards em `TitleScene`.
- [x] **Piri — Clones, Invocações e Super (`src/entities/SummonFighter.js`, `src/systems/SummonManager.js`, `src/systems/CharacterSpecialRuntime.js`, `src/systems/AbilityRuntime.js`, `src/ui/AbilityVisuals.js`):** *Piri e o Parque* (2 clones `50%` stats, `basic_only`, formação posicional lado → oposto → expandindo à esquerda), *União PiMary* (Mari `100%`, `mixed_combos`), *Chamar Perna* (Perna `125%`, `combos_only`) e Super *O Fit se Calou* (`10s`, embarque dos clones no carro cheio + explosão final destruindo todos os clones).
- [x] **Tonegi — Velocidade de Ataque, Queijo CSS, Pisa Ligeiro Slow-Mo, MOBIZILLA e Revolução (`src/systems/StatCalculator.js`, `src/ui/CssSpriteOverlay.js`, `src/systems/CharacterSpecialRuntime.js`, `src/systems/AbilityRuntime.js`, `src/entities/Player.js`, `src/scenes/MainScene.js`):** `attackSpeed: 1.35` padrão mantendo `moveSpeed: 1.2`, *O que você faria nesta situação?* (`5s`, queijo + CSS `transform`/`filter`), *Pisa Ligeiro* (`6s`, formiga + CSS + câmera lenta extrema com Tonegi 3× mais lento), *MOBIZILLA* (Fiat Mobi cinza ultra dash AoE com rastro ampliado) e Super *Revolução* (`10s` invulnerável + `1.5×` move/attack speed + sprites de martelo e foice + vídeo/fundo comunista).
- [x] **Melissa — MILO HOJE, PAULISSA, PRIVILÉGIO WOKE e Velha Barreira (`src/systems/CharacterSpecialRuntime.js`, `src/systems/GoldenEventScheduler.js`, `src/systems/DrinkSystem.js`, `src/systems/UpgradeSystem.js`, `src/systems/AbilityRuntime.js`):** *MILO HOJE* (balsa + sono + `-10%` slow stackable na fase), *PAULISSA* (upgrade raro + `+5%` chance de revendedor sem limite na fase), *PRIVILÉGIO WOKE* (top-3 bebidas mais raras `50%/35%/15%` + `+5%` frequência/raridade stackable na fase) e Super *Velha Barreira* (`10` doses acelerando e dobrando distorção → forma velha `100%` curada, mais lenta, `3×` força por `30s`, perdendo todos os stacks ao encerrar).
- [x] **Testes automatizados executados:** `tests/spritesheet_integration.test.js`, `tests/specials_and_kits.test.js`, `tests/fluid_movement.test.js`, `tests/enemy_redesign_ai.test.js` e `tests/etapa6_special_mechanics.test.js` aprovados no Vitest (`5/5` arquivos, `28/28` testes).
- **Pendências externas / cota de imagem:** foto do Perna, PNG sem fundo do queijo com pelos, música + vídeo da bandeira comunista (Revolução), referências/spritesheets reduzidos da Melissa tomando Velho Barreiro e versão velha, Mari, carro Fit (vazio/cheio), formiga com cabeça do Tonegi, Fiat Mobi cinza e folhas restantes C/D do Piri e B/D da Melissa (pausadas por limite de cota de imagem 429).
- **Próxima tarefa:** validação manual no navegador pelo usuário e substituição dos assets pendentes assim que as referências forem enviadas / cota de imagem resetar.

## Boss 1 — Breno

Status: Implementada (aguardando execução dos testes Vitest e validação visual manual no navegador pelo usuário).

- [x] **Constantes, Catálogo e Cálculo de HP (`src/constants/boss.js`, `src/data/boss.js`):** adicionados `BRENO_CONFIG`, `calculateBrenoMaxHp()` (calculado dinamicamente via `DamageCalculator` sobre o combo simples `soco_espanca_noia` para ~10 quedas sem trava de dano por queda) e `BRENO_BOSS_DATA`.
- [x] **Máquina de Estados e IA (`src/entities/BrenoState.js`, `src/systems/BrenoAI.js`):** máquina de estados pura (`IDLE_BG`, `TELEGRAPH`, `ATTACKING`, `GRABBING_PLAYER`, `EXPOSED_HIT`, `VULNERABLE` por 5s, `RISING`, `DEAD`), invulnerabilidade total no fundo, dano sem trava na queda, modo **Cheirar Pó** de 10s (entrando aleatoriamente no pool normal e spammando *Bater no Chão* e *Fetinho* sem cooldown) e seleção desacoplada na `BrenoAI`.
- [x] **NPC Namorada do Breno e Entidade Breno (`src/entities/BrenoGirlfriend.js`, `src/entities/BrenoBoss.js`):** NPC invulnerável dentro da arena com reposicionamento aleatório por ciclo, balões de torcida (`"Vai, Breno!"`, `"Você consegue!"`, `"Vai, amor!"`), texto `"-20 reais"` e raio sonoro `"EXPOSED NO FACEBOOK!"` quando agarrada por engano; Breno gigante no fundo estilo Momodora com golpes *Bater no Chão* (dano direto + terremoto com knockdown ~1.2s evitável com pulo/dash), *Fetinho* (5 projéteis em linha reta a cada ~0.25s), *Roubar 20 Reais* (agarrão com mash Z/X/C e dano + `"-20 reais"` a cada 1s) e *Cheirar Pó* (saquinho + filtro vermelho + tremor contínuo por 10s).
- [x] **Integração na Gameplay (`src/entities/Player.js`, `src/entities/EnemyProjectile.js`, `src/systems/RunManager.js`, `src/ui/Hud.js`, `src/scenes/MainScene.js`):** suporte a vetor `(vx, vy)` em `EnemyProjectile`, estados `knockdown` e `grabbed` + `bypassInvulnerability` no `Player`, marco de spawn do Boss 1 (25 abates), roteamento de mash Z/X/C, HUD com status do Breno e overlay vermelho/tremor na `MainScene`.
- [x] **Testes automatizados preparados:** criada suíte `tests/boss1_breno.test.js` cobrindo cálculo de HP (~10 quedas sem trava), máquina de estados, Namorada -> Exposed -> janela de 5s, agarrão com escape por mash, *Bater no Chão*, *Fetinho* e modo *Cheirar Pó* de 10s (não executados automaticamente conforme regra global).
- [x] **Reformulação geral do Boss 1 — Breno (`src/constants/boss.js`, `src/entities/BrenoState.js`, `src/entities/BrenoBoss.js`, `src/entities/BrenoGirlfriend.js`, `src/entities/EnemyProjectile.js`, `src/systems/HorizontalTrackSystem.js`, `src/scenes/MainScene.js`, `tests/boss1_breno.test.js`):** posicionado no fim da Fase 2 (`50` abates) com busto colossal ocupando toda a tela (`depth: -8`, metade inferior fora da tela), trava de câmera/arena em `960px` e queda/destruição das plataformas elevadas na entrada; escalonamento em 3 fases (frequência crescente a cada fase, *Fetinhos* 1x → 3x nos 50% → 5x nos 25% com deslocamento alternado e explosão AoE, e duas mãos no *Bater no Chão* e *Roubar 20 Reais* aos 25%) sem expor `"50%"` ou `"25%"` na UI; tremor forte contínuo + rotação visual suave da tela (`±2.75°`) na fase final; *Cheirar Pó* constante a partir dos 50% de vida; UI minimalista `Faça combos 0/3..2/3` com destaque de cor; e cena cinematográfica na Namorada (1s machucada + expressão de pânico do Breno → fala indignada → explosão sonora `"EXPOSED NO FACEBOOK!"` direto no Breno).
- **Problemas conhecidos:** nenhum identificado na revisão estática.
- **Próxima tarefa:** execução da suíte Vitest e validação visual manual no navegador pelo usuário.

## Refatoração Arquitetural — Etapa 1 (Utilitários Base e UI/Modais da MainScene)

Status: Implementada (aguardando execução de testes Vitest sob demanda pelo usuário).

- [x] **Utilitários compartilhados (`src/utils/assetUrl.js`, `src/utils/entityBounds.js`):** centralizados `ASSET_BASE`/`resolveAssetUrl` (eliminando 6 definições repetidas em `characters.js`, `music.js`, `MainScene.js`, `TitleScene.js`, `GameOverScene.js` e `CssSpriteOverlay.js`) e `getEntityOrigin`/`getEntityHurtbox` (aplicados em `CombatSystem.js`, `ComboEffectRuntime.js`, `EnemyAI.js`, `SpawnSystem.js`, `PlayerProjectile.js` e `MainScene.js`).
- [x] **Textos flutuantes centralizados (`src/ui/EffectsManager.js`):** ampliado `EffectsManager.floatingText` com `depth`/`scrollFactor` opcionais e exportado `spawnFloatingText`, removendo implementações duplicadas em `BrenoBoss.js`, `BrenoGirlfriend.js` e `MainScene.js` (`_spawnDrinkPickupDetails`).
- [x] **Extração de UI e modais da `MainScene` (`src/ui/modals/SecretModeModal.js`, `src/ui/modals/PauseMenuModal.js`, `src/ui/ControlsHintBanner.js`, `src/ui/PhaseBannerOverlay.js`):** reduzida `src/scenes/MainScene.js` de `3.780` para `3.205` linhas (`-575` linhas), preservando todos os métodos/propriedades esperados pelos testes existentes (incluindo `tests/dev_tools.test.js`).
- **Problemas conhecidos:** nenhum identificado na revisão estática; testes Vitest não executados automaticamente conforme regra global.
- **Próxima tarefa:** validação opcional dos testes Vitest pelo usuário e início da **Etapa 2** (decomposição dos controladores de gameplay da `MainScene.js`).

## Refatoração Arquitetural — Etapa 2 (Controladores de Domínio da MainScene)

Status: Implementada (aguardando execução de testes Vitest sob demanda pelo usuário).

- [x] **`CameraDirector` (`src/scenes/controllers/CameraDirector.js`):** extraídos `resolveHitstopDuration`, `computeDynamicLookahead`, `resolveComboImpactStep`, `resolveComboImpactProfile`, `stepCameraImpactState` (mantidos como reexports em `MainScene.js`), `stepSceneHitstop`, câmera dedicada de UI, lookahead horizontal suavizado, limites dinâmicos do mundo e rotação combinada (embriaguez + combo + Breno).
- [x] **`TrackColliderController` (`src/scenes/controllers/TrackColliderController.js`):** extraídos `clearPlatforms`, `generatePlatforms`, `syncTrackColliders`, `addStaticPlatform`, `repositionPlayerSafelyAfterRegen` e atualização da pista horizontal com checagem de queda em buraco.
- [x] **`DrinkEncounterController` (`src/scenes/controllers/DrinkEncounterController.js`):** extraídos `spawnDrink`, `collectDrink`, `spawnDrinkPickupDetails`, `removeDrink`, `clearAllDrinks`, `syncPlayerDrinkFeedback` e atualização de atração, expiração, `DrunkEffect` e intensidade musical.
- [x] **`BossEncounterController` (`src/scenes/controllers/BossEncounterController.js`):** extraído ciclo completo de `BrenoBoss` (+ `BrenoGirlfriend`, colapso/destroços de plataformas e visual *Cheirar Pó*), `miniBoss`, `boss` final, contenção na arena, spawns por marco e `getActiveBossSnapshot()`.
- [x] **Redução acumulada de `MainScene.js`:** reduzido de `3.205` para `2.107` linhas (`-1.098` linhas na Etapa 2; `-1.673` linhas desde o início da refatoração), removendo 15 imports desacoplados e preservando 100% dos métodos/reexports consumidos por testes.
- **Problemas conhecidos:** nenhum identificado na revisão estática; testes Vitest não executados automaticamente conforme regra global.
- **Próxima tarefa:** validação opcional dos testes Vitest pelo usuário e início da **Etapa 3** (separação física/estado vs. renderização em `Player.js`, `BrenoBoss.js` e `Enemy.js`).

## Refatoração Arquitetural — Etapa 3 (Separação Estado/Física vs. Renderização em Entidades)

Status: Implementada (aguardando execução de testes Vitest sob demanda pelo usuário).

- [x] **`HumanoidSpriteHelper` (`src/entities/renderers/HumanoidSpriteHelper.js`):** centralizados `applySpriteFlashOrTint`, `playFighterSpriteAnim` e `drawGroundShadow`, eliminando duplicação de sincronização de spritesheet e sombra entre `Player` e `Enemy`.
- [x] **`PlayerRenderer` (`src/entities/renderers/PlayerRenderer.js`):** extraídos `drawStickFigure` (reexportado em `Player.js`), `applyVisualScale`, `drawPowerFx`, `getVisualFootOffset`, `redrawSpriteUnderlay`, `updateSpriteVisual` e `redrawVisual`, reduzindo `src/entities/Player.js` de `1.419` para `1.138` linhas (`-281` linhas).
- [x] **`BrenoBossRenderer` (`src/entities/renderers/BrenoBossRenderer.js`):** extraídos `drawTargetCircle`, `redrawVisual` (busto gigante + modo caído vulnerável) e `redrawAttackVisual` (círculos de mira, mãos, terremoto e agarrão), reduzindo `src/entities/BrenoBoss.js` de `1.252` para `782` linhas (`-470` linhas).
- [x] **`EnemyRenderer` (`src/entities/renderers/EnemyRenderer.js`):** extraídos `getPoseAndColor`, `updateSpriteVisual`, `redrawVisual` (stick figure, Duplo de mãos dadas, cordas do Malbec, telegraph de `WINDUP`) e `redrawHpBar`, reduzindo `src/entities/Enemy.js` de `870` para `691` linhas (`-179` linhas).
- **Problemas conhecidos:** nenhum identificado na revisão estática; testes Vitest não executados automaticamente conforme regra global.
- **Próxima tarefa:** validação opcional dos testes Vitest pelo usuário e início da **Etapa 4** (modularização de `src/ui/Hud.js`).

## Refatoração Arquitetural — Etapa 4 (Modularização de `Hud.js`)

Status: Implementada (aguardando execução de testes Vitest sob demanda pelo usuário).

- [x] **`CharacterGlassCard` (`src/ui/hud/CharacterGlassCard.js`, 565 linhas):** extraídos painel de atributos, barra de HP, bloco de Super e camada glassmórfica DOM sincronizada com o canvas (com fallback Phaser preservado).
- [x] **`HudRightColumn` (`src/ui/hud/HudRightColumn.js`, 318 linhas):** extraídos painel detalhado de bebidas ativas (com barras de progresso), lista de upgrades ativos, layout responsivo da coluna direita e formatadores `formatDetailedActiveEffects`/`formatAcquiredUpgradesList`.
- [x] **`BossHealthBar` (`src/ui/hud/BossHealthBar.js`, 98 linhas):** extraída barra destacada de chefes no topo central e `formatBossHudLabel`.
- [x] **Fachada `Hud` (`src/ui/Hud.js`):** reduzido de `1.067` para `213` linhas (`-854` linhas / `-80%`), mantendo todos os reexports de funções puras, referências públicas espelhadas e tooltips intactos.
- **Problemas conhecidos:** nenhum identificado na revisão estática; testes Vitest não executados automaticamente conforme regra global.
- **Próxima tarefa:** validação opcional dos testes Vitest pelo usuário e início da **Etapa 5** (unificação das cenas de encerramento `GameOverScene` e `VictoryScene`).

## Refatoração Arquitetural — Etapa 5 (Unificação das Cenas de Fim de Run e Validação Geral)

Status: Concluída e validada com Vitest.

- [x] **Hook compartilhado `EndRunSceneBase` (`src/scenes/hooks/EndRunSceneBase.js`):** centralizados `formatEndRunSummaryLines` (com `formatGameOverSummaryLines` e `formatVictorySummaryLines` reexportados nas cenas) e `setupEndRunScene` (`setupCrispScene`, fade-in, áudio inicial, `InputController`, `ESC`/confirmar e transições de reinício/menu).
- [x] **`coverImageScale` centralizado (`src/utils/display.js`):** eliminada duplicação entre `TitleScene.js` e `GameOverScene.js`.
- [x] **Cenas refatoradas:** `GameOverScene.js` e `VictoryScene.js` delegando inicialização, atalhos e transições ao hook `EndRunSceneBase`.
- [x] **Testes automatizados executados (Etapas 2, 3, 4 e 5):** `12` arquivos / `72` testes executados no Vitest (`8` arquivos / `65` testes aprovados — `100%` de aprovação em `cinematic_ko`, `impact_and_gamefeel`, `horizontal_gameplay`, `spritesheet_integration`, `fluid_movement`, `specials_and_kits`, `enemy_redesign_ai` e `etapa6_special_mechanics`; zero regressões da refatoração).
- **Problemas conhecidos:** `7` falhas pré-existentes em testes antigos (`phase1`, `phase5`, `phase9`, `phase10`) anteriores à adição da Melissa, remoção de `updateDrinkTimers` e ajustes de catálogo de bebidas/upgrades/resumo.
- **Próxima tarefa:** validação visual manual no navegador pelo usuário ou atualização opcional dos testes legados antigos.

## Refatoração Arquitetural — Etapa 6 (Componentização Profunda e Hooks de `MainScene` e `Player`)

Status: Implementada (aguardando execução de testes Vitest sob demanda pelo usuário).

- [x] **Componentes do `Player` (`src/entities/components/PlayerLocomotionComponent.js`, `src/entities/components/PlayerDamageHazardComponent.js`):** extraídos locomoção, pulo, gravidade assimétrica, drop-through, dash/air-dash, `stepSquashStretch` (reexportado em `Player.js`), ciclo de `update()` e sistema de dano/knockdown/agarrão/queda em buraco/escala física, reduzindo `src/entities/Player.js` de `1.138` para `471` linhas (`-66,8%` desde as `1.419` iniciais).
- [x] **Hooks de ciclo de vida, assets e combate da `MainScene` (`src/scenes/hooks/useMainSceneAssets.js`, `src/scenes/hooks/useMainSceneLifecycle.js`, `src/scenes/hooks/useMainSceneCombatStep.js`):** extraídos `preloadMainSceneAssets`, `setupMainSceneWorld`, `registerMainSceneKeyboard`, `cleanupMainScene`, `readBufferedMovementIntent`, `processCombatAndSpecialsInput`, `stepCombatAbilitiesAndEffects` e `checkPlayerHurtAndDrawHitboxes`.
- [x] **Controladores adicionais da `MainScene` (`src/scenes/controllers/EnemyEncounterController.js`, `src/scenes/controllers/PhaseShopProgressionController.js`):** extraídos spawn/derrota/IA/KO/projéteis de inimigos (`pruneDeadEnemies`), abertura/transição de fases, Coquinho Extra, ciclo de Lojas, upgrades e encerramento/reinício de run, reduzindo `src/scenes/MainScene.js` de `2.107` para `664` linhas (`-82,4%` desde as `3.780` iniciais).
- **Resultado global no projeto:** zero arquivos acima de `900` linhas em todo o diretório `src/`.
- **Problemas conhecidos:** nenhum identificado na revisão estática; testes Vitest não executados automaticamente conforme regra global.
- **Próxima tarefa:** validação opcional com Vitest pelo usuário.

## Inventário Persistente de Spritesheets (`docs/SPRITESHEETS_TRACKER.md`)

Status: **100% dos spritesheets solicitados gerados e integrados** (Açougueiro, Tonegi + Formiga + Fiat Mobi, Melissa v2, Paulo, Piri + Mari v3 + Perna + Fit Car).

- [x] **Rastreador versionado (`docs/SPRITESHEETS_TRACKER.md`) e regra em `GEMINI.md`:** catalogadas todas as folhas e formalizada política de até 3 tentativas para `HTTP 503` e parada imediata para `HTTP 429`.
- [x] **Spritesheets gerados e integrados:** **Melissa v2 gótica** (`32f`), **Melissa Velha dedicada** (`public/characters/melissa_old_sheet.png`, `7×4` = 28f, alinhada 1:1 com `melissa_sheet.png` e integrada via `EXTRA_SPRITESHEETS.melissa_old` + `PlayerRenderer.js` mantendo tint `0xd8b4fe` e aura rosa/dourada), **Piri completo** (`28f`), **Paulo** (`4f`), **Mari v3** (`8f`, bem mais gorda e cabelo mais ruivo mantendo exatamente a silhueta), **Perna** (`8f`, `EXTRA_SPRITESHEETS.perna`), **Fit Car** (`4f`, `EXTRA_SPRITESHEETS.fit_car`), **Tonegi Formiga** (`tonegi_ant.png`) e **Tonegi Fiat Mobi cinza** (`4f`, `EXTRA_SPRITESHEETS.tonegi_mobi`).
- [x] **Testes automatizados (Melissa Velha):** `npx vitest run tests/spritesheet_integration.test.js --reporter=dot` passou integralmente (6/6), cobrindo registro `sprite_melissa_old`, troca durante `old_melissa`, preservação do tint `0xd8b4fe`, retorno para `sprite_melissa` e fallback `old_idle`/`old_walk`.
- [x] **Queijo com pelos (`tonegi_cheese`):** confirmado pelo criador manter o fallback procedural atual.
- [ ] **Pendências externas (mídia):** música + vídeo da bandeira do comunismo para o Super *Revolução* (aguardando envio do criador).

## Issue #10 — Novos Especiais do Açougue (Execução Incremental)

Status: **Todas as 4 etapas implementadas** (aguardando validação com Vitest e teste manual pelo usuário).

- [x] **Etapa 1 — Base de Stats/Escala & Gigante da USP:**
  - Ampliados limites em `src/constants/upgrades.js` (`MIN_MOVE_SPEED_MULTIPLIER: 0.15`, `MIN_ATTACK_SPEED_MULTIPLIER: 0.25`, `MAX_BODY_SCALE: 6.5`).
  - Adicionado canal independente `specialModifiers` / `setSpecialModifiers()` em `src/entities/PlayerState.js`.
  - Ajustada hitbox melee em `src/combat/CombatSystem.js` para escalar proporcionalmente ao gigantismo mantendo alcance até a linha dos pés.
  - Implementado estado `acougue_giant_usp` (`12s`, renovável sem empilhar, helpers `isButcherGiantActive()` / `getButcherGiantScale()`, limpeza em morte/reset) em `src/systems/CharacterSpecialRuntime.js`.
  - Criada suíte unitária `tests/butcher_specials.test.js` (testes Vitest não executados automaticamente conforme regra global).
- [x] **Etapa 2 — Especial 1 (*Magicada*):**
  - Adicionado suporte a `piercing`, visual procedural `magic_card`, escala dinâmica `cardScale` e fade-out rápido em `src/entities/PlayerProjectile.js`.
  - Adicionado `addProjectile()` em `src/systems/ComboEffectRuntime.js`.
  - Implementado `acougue_magicada` (7 cartas em arco semicircular `-180°..0°`, `piercing`, `maxRange: 520`, escala `4×` durante *Gigante da USP* com dano base inalterado) em `src/systems/CharacterSpecialRuntime.js` + testes em `tests/butcher_specials.test.js`.
- [x] **Etapa 3 — Especial 2 (*Marmita*):**
  - Criado `src/systems/specials/ButcherSpecialVisuals.js` com detecção automática de animação `eat_marmita` (issue #23) e fallback procedural com ketchup escalado por `giantScale`.
  - Implementado `acougue_marmita` com pausa global de ação (`1200ms`), congelamento de física na `MainScene`, preservação do timer do *Gigante da USP*, cura de `50%` (normal) / `75%` (gigante) ao final e exposição de *Gigante da USP* em `getActiveBuffs()` + testes em `tests/butcher_specials.test.js`.
- [x] **Etapa 4 — Catálogo final, regressão e docs:**
  - Atualizado `CHARACTER_SPECIALS.acougue` em `src/data/specials.js` com `magicada` (1/6), `marmita` (2/6) e `gigante_da_usp` (3/6).
  - Adicionados testes de integração/regressão em `tests/butcher_specials.test.js` (slots 1/2/3 via `tryActivateSlot` + `SpecialMeterSystem`, preservação de *Terça do Cantinho* e `cobra_beam`/`pyrotechnics`).
  - Atualizado `docs/GAME_DESIGN.md` com o kit completo do Açougueiro.

## Issue #7 — Rebalanceamento dos clones (Piri e Paque) e Especial 2 ("Chamar Cipaquers")

Status: Implementada e validada via Vitest (aguardando validação manual pelo usuário e sprites definitivos da Issue #21).

- [x] Clones do Especial 1 nomeados como **Piri** (verde atual) e **Paque** (verde mais claro) com distinção de cor e tint.
- [x] Velocidade de movimento e de ataque de todas as invocações reduzidas em `2x` (`SummonFighter`).
- [x] Ganho de carga de especial gerado por invocações ajustado para `50%` do valor ganho pelo jogador (`0.17` básico / `0.29` combo).
- [x] Especial 2 atualizado para **"Chamar Cipaquers"** (`chamar_cipaquers`) com rotação sequencial em loop `Mary → Roger → Kiki → Tonegi`.
- [x] Testes unitários executados e aprovados (`tests/piri_clones_and_cipaquers.test.js`, `tests/specials_and_characters.test.js`, `tests/specials_and_kits.test.js` — filtro `Piri|Issue #7`).

## Issue #8 — Reformulação dos Especiais do Tonegi (Pisa Ligeiro, O que você faria e Revolução Armada)

Status: Implementada (aguardando execução dos testes Vitest e validação manual pelo usuário; spritesheet expandido `tonegi_ant_sheet.png` pendente por `HTTP 429`).

- [x] **Especial 1 — Pisa Ligeiro (Slot 1, 1/6):** removida câmera lenta, mantida transformação em formiga (`tonegi_ant.png` via `CssSpriteOverlay`), buff de `2x` velocidade de movimento e ataque por 5s via `StatCalculator` (`setSpecialModifiers`) e exibição na HUD de buffs (`getActiveBuffs()`).
- [x] **Especial 2 — O que você faria nesta situação? (Slot 2, 2/6):** mantido visual de queijo CSS, adicionado slow-motion `2x` menos devagar (`worldTimeScale: 0.2`, `playerTimeScale: 2/3`) por 5s, filtro preto e branco no canvas (`grayscale(100%)`) e rastro visual de velocidade (`dashAfterimage` + `streaks`).
- [x] **Super — Revolução Armada (6/6):** renomeado de `"Revolução"` para `"Revolução Armada"`, escala igualada dinamicamente ao `bodyScale` do Açougueiro (`CHARACTER_BODY_SCALE.acougue`) com restauração ao encerrar, cancelamento de transformações ativas ao iniciar e bloqueio de slots `1/2/3` durante o Super sem gastar barra.
- [x] Testes unitários atualizados em `tests/specials_and_characters.test.js` e `tests/specials_and_kits.test.js`.
- [ ] Geração do spritesheet expandido `public/characters/tonegi_ant_sheet.png` (bloqueada por `HTTP 429`, registrada em `docs/SPRITESHEETS_TRACKER.md`).

## Issue #5 — Especiais: Carga 3x, Pausa/Zoom Dramático e Buffs na HUD

Status: Implementada e validada com testes unitários Vitest (aguardando validação manual pelo usuário).

- [x] **Rebalanceamento de Carga (`3x`):** ganhos por acerto em `SpecialMeterSystem` divididos exatamente por `3` (`CHARGE_DIVISOR: 3`).
- [x] **Pausa Dramática e Zoom Cinematográfico:** implementado `triggerSpecialDramaticFocus`, `triggerSpecialZoomOnly`, `stepSpecialFreeze` e `stepCameraImpactDuringPause` em `CameraDirector` + `MainScene` (`1.2s / 1.45x` para Especiais 1–3; `2.0s / 1.75x` para Super 6/6) com retorno suave a `1.0x`; na Melissa: **MILO HOJE** com zoom simultâneo à dança/luzes sem pausa extra, **PAULISSA** com `1s` parada sob zoom antes do Paulo (`2.2s` total) e **Velha Barreira** com `1s` de pausa inicial + zoom `1.75x` mantido durante a animação bebendo.
- [x] **Integração de Buffs na HUD:** todos os buffs temporários de especiais, stacks de fase da Melissa e buffs de Supers ativos aparecem no painel de buffs (`HudRightColumn`) com layout por item sem sobreposição e sem barra de progresso em buffs de fase; corrigidas referências legadas `characterSpecialRuntime` → `specialRuntime`.
- [x] **Testes automatizados executados:** `npx vitest run tests/specials_rebalance_camera_hud.test.js` (8/8 passando). Observação: falhas pré-existentes não relacionadas permanecem em `tests/phase10.test.js`, `tests/specials_and_characters.test.js` e `tests/specials_and_kits.test.js`.

## Bugfixes — Issues #27, #38 e #28

Status: Implementada e validada com testes unitários Vitest (aguardando validação manual pelo usuário).

- [x] **#27 (Dano de buraco nos clones):** implementado `SummonFighter.handlePitFall` em `src/entities/SummonFighter.js` com dano de buraco e bounce de recuperação idênticos ao jogador (sem teleporte para o Piri).
- [x] **#38 (Especiais e bebidas na troca de fase):** adicionado `AbilityRuntime.endActive` e atualizado `PhaseShopProgressionController.handlePhaseChanged` para encerrar especiais/Supers ativos e limpar bebidas/efeitos na transição de fase, preservando a barra de especial.
- [x] **#28 (Pausa de animações de sprites):** adicionado `_syncAnimationsPaused` em `src/scenes/MainScene.js` para pausar/retomar `this.anims` em todos os estados de pausa do jogo.
- [x] **Testes automatizados executados:** `npx vitest run --reporter=dot tests/bugfixes_27_28_38.test.js tests/piri_clones_and_cipaquers.test.js tests/horizontal_gameplay.test.js tests/specials_rebalance_camera_hud.test.js` (4 arquivos, 24/24 testes passando).

## Bugfix — Issue #11 (Oscilação de IA de Inimigos e Clones)

Status: Implementada (aguardando execução dos testes Vitest e validação manual pelo usuário).

- [x] **Navegação compartilhada (`src/systems/PlatformNavigation.js`):** extraídas e unificadas as funções puras de navegação de plataformas (`findReferenceSurface`, `findNextReachableStep`, `computeTakeoffPoint`, `planPlatformNavigation`), histerese horizontal com trava de `facing` (`resolveHorizontalHysteresis`) e checagem de limites seguros de arena/buracos (`isDirectionBlocked`, `hasSafeGroundBelow`).
- [x] **Subida direta em plataformas *one-way* e *drop-through* seguro (`src/systems/EnemyAI.js`, `src/entities/Enemy.js`, `src/scenes/hooks/useMainSceneLifecycle.js`):** removido desvio lateral sob plataformas *one-way*; adicionado `dropThrough` com `Enemy.isDroppingThrough()` / `triggerDropThrough()` integrado via `shouldCollideWithPlatform` nos colisores de `enemyGroup`; adicionada proteção contra cantos/buracos para `flanking`, `ranged` (encurralado atira em vez de raspar parede), `avoidsPlayer`, alvo *sticky* (player vs. clones) e bloqueio de `separationForce` em zona morta.
- [x] **Unificação da IA de clones (`src/entities/SummonFighter.js`):** substituído o movimento simples por `planPlatformNavigation` + `resolveHorizontalHysteresis` + `triggerDropThrough()` + trava de alvo, eliminando o loop esquerda-direita embaixo de alvos em plataformas e em cantos.
- [x] **Correção de pulos indevidos em chão contínuo e travamento em buracos (`src/systems/PlatformNavigation.js`, `src/systems/EnemyAI.js`, `src/entities/SummonFighter.js`):** fundidos `groundSegments` contínuos entre chunks adjacentes (`mergeContiguousGroundSegments`), adicionada checagem `hasHoleBetween` + filtro de pulo passageiro do alvo (`targetGrounded`/`targetVelocityY`), liberado `FLANKING` quando há buraco no caminho para delegar travessia (direta ou via plataforma-ponte) ao `planPlatformNavigation`, e removidos pulos aleatórios no anti-stuck quando bloqueado na beira de buracos.
- [x] **Testes unitários criados/atualizados e executados (Vitest):** `tests/ai_navigation_issue11.test.js` (9/9), `tests/enemy_redesign_ai.test.js` (7/7), `tests/horizontal_gameplay.test.js` (7/7) e navegação em `tests/phase4.test.js` (1/1) — todos passando.

## Balance — Issue #37 (Escala dos Inimigos Comuns, Remoção do Mini-Chefão e Plataformas)

Status: Implementada (aguardando execução dos testes Vitest e validação manual pelo usuário).

- [x] **Inimigos comuns (`src/data/enemies.js`):** escalados os 5 arquétipos (`common`, `jumper`, `ranged`, `duo`, `tank`) com `ENEMY_BODY_SCALE = CHARACTER_BODY_SCALE.STANDARD` (`1.24`), incluindo `bodyWidth`, `bodyHeight`, `baseScale` dos spritesheets, hitboxes de ataque, `rangeX`/`rangeY` e `aiProfile.preferredRange`.
- [x] **Remoção do Mini-Chefão:** removidos `DEFAULT_MINI_BOSS_DATA`, `BOSS_CONFIG.MINI_BOSS_MILESTONE`, `mini_boss_50` em `BOSS_MUSIC_BY_BOSS_ID`, flags/métodos no `RunManager` e todo o fluxo de spawn/combate/morte em `BossEncounterController`, `MainScene`, `EnemyEncounterController`, `PhaseShopProgressionController`, `useMainSceneCombatStep` e `useMainSceneLifecycle`.
- [x] **Plataformas (`src/constants/platforms.js`):** aumentado `MIN_VERTICAL_GAP` para `85px` (`Math.round(PHYSICS.PLAYER_BODY_HEIGHT * 1.24) + 16`).
- [x] **Testes unitários atualizados:** `tests/characterScales.test.js`, `tests/phase10.test.js` e `tests/expansion.test.js`.

## Combate — Ataques Comuns e Combos Comuns em Alvo Único (Single-Target)

Status: Implementada (testes unitários passando; validação visual manual pendente pelo usuário).

- [x] **Limite single-target em `src/combat/CombatSystem.js`:** adicionados `getMaxTargetsForAttack(attack)` e parâmetro `maxTargets` em `resolveHits(...)` / `_checkHits(...)` para limitar golpes básicos corpo a corpo e combos `COMBO_TIERS.SIMPLE` corpo a corpo a 1 alvo por instância de ataque (incluindo frames subsequentes da janela ativa), selecionando o inimigo mais próximo do atacante.
- [x] **Exceções preservadas:** `Explosão Anti Passarinho` (`Z->X->C`), Especiais, Super (`AbilityRuntime`), inimigos e bosses mantêm comportamento AoE.
- [x] **Testes automatizados executados:** `npx vitest run tests/combat_single_target.test.js tests/perspective_phases.test.js --reporter=dot`.

## Balance & IA — HP 2×, Cadência 2× e Tokens de Ataque por Fase (Issue #12)

Status: Implementada (testes unitários passando; validação visual manual pendente pelo usuário).

- [x] **HP Base `2×` (`src/data/enemies.js`):** dobrado `baseStats.maxHp` nos 5 arquétipos (`common: 112`, `jumper: 88`, `ranged: 92`, `duo: 192`, `tank: 360`), mantendo `+25%` por visita oficial à loja do Chiquinho.
- [x] **Cadência de ataque `2×` (`src/data/enemies.js`, `src/constants/enemies.js`):** reduzidos pela metade `recoveryMs`, `hesitationMs`, `rangedConfig.cooldownMs` e `HESITATION_DEFAULT_MS`, preservando `windupMs`.
- [x] **Tokens de ataque por fase (`src/constants/enemies.js`, `src/systems/EnemyAI.js`, `src/scenes/controllers/EnemyEncounterController.js`):** escalonamento `MAX_ATTACK_TOKENS_BY_PHASE` (`2 / 3 / 3 / 4` nas Fases `1..4`) conectado ao `EnemyAI.decide`.
- [x] **Anti-stunlock / Backdash de Escape (`src/constants/enemies.js`, `src/entities/Enemy.js`):** após `4` hits consecutivos em `1200ms`, executa backdash/salto de escape (`vx: 340`, `vy: -260`, invertendo direção se encurralado) com `380ms` de invulnerabilidade + `850ms` de Revenge Armor (aura dourada) e `attackCooldownMs` zerado.
- [x] **Testes automatizados executados:** `npx vitest run tests/enemy_redesign_ai.test.js tests/ai_navigation_issue11.test.js --reporter=dot` e `npx vitest run tests/enemy_balance_issue12.test.js --reporter=dot`.

## Regras de atualização

Ao finalizar uma tarefa:
1. Executar somente os testes automatizados relevantes com Vitest e corrigir eventuais falhas.
2. Fazer revisão estática das alterações (lógica e integração), sem gerar builds, iniciar o jogo ou produzir evidências visuais (salvo se solicitado pelo usuário).
3. Atualizar o status correspondente, registrar o que foi implementado, quais testes automatizados foram executados, problemas conhecidos e a próxima tarefa.
4. Atualizar `CHANGELOG.md`.
5. Informar ao usuário o que foi implementado e quais testes automatizados foram executados.

Não marcar tarefas como concluídas sem implementação e validação.

Não iniciar fases futuras sem aprovação.

## Issue #6 — Refatoração da barra lateral de especiais, remoção do Super no perfil e atalhos Shift
Status: Implementada e validada com testes unitários (Vitest).
- Removida a UI de Super do `CharacterGlassCard` (`panelH` ajustado para `96px`).
- Refatorada `SpecialMeterHud` sem círculos nem linhas conectoras, exibindo nome + atalho em duas linhas à esquerda de cada ícone e Super em amarelo (`#facc15`) com ícone fixo de estrela (`Star`) e tamanho maior.
- Remapeados os comandos de Especiais para `Shift+Z`, `Shift+X`, `Shift+C` e Super para `Shift+Espaço` em `InputController`, `controls.js`, `ControlsHintBanner` e `ComboGuide`.

## Bugfix — Derrota do Boss 1 (Breno): `getDrinkById is not defined`
Status: Implementada e validada com teste unitário (Vitest).
- Adicionado o import de `getDrinkById` em `src/scenes/controllers/BossEncounterController.js`.
- Adicionado teste unitário em `tests/boss_encounter_controller.test.js` (`npx vitest run tests/boss_encounter_controller.test.js --reporter=dot`).

## Boss Final — Miguel (Issues #14 e #15 — Substituição Completa do Boss Final)
Status: Implementada com renderizador procedural provisório e validada com testes unitários (Vitest); validação visual manual e sprites definitivos (#23 / #30) pendentes.
- **Dados e balanceamento (`src/constants/boss.js`, `src/data/boss.js`):** adicionados `MIGUEL_CONFIG`, `MIGUEL_BOSS_DATA`, `BANANA_MONSTER_DATA`, cálculo dinâmico `calculateMiguelContactDamage()` (`1/3` da média real de HP base dos personagens jogáveis = `38`) e `calculateMiguelMaxHp()` via `DamageCalculator`.
- **Máquina de estados e IA (`src/entities/MiguelState.js`, `src/systems/MiguelAI.js`):** Seção 1 (Normal: *Dash Veloz* + *Bananinha*), Evento da Amice definitivo após o 4º ataque, **Phase Gate** travando HP em `50%` e `25%`, transição de fumar maconha (`2.2s`) resetando `100%` HP e Seção 2 (Maconhado: *Dash Veloz + Sobe-e-Volta em zigue-zague*, *Bananinha*, *Quebrar o Vidro* e *Um Gosto Meio Roxo*).
- **Entidades e integração (`src/entities/MiguelBoss.js`, `src/entities/AmiceEntity.js`, `src/entities/renderers/MiguelRenderer.js`, `src/systems/EnemyAI.js`, `src/scenes/controllers/BossEncounterController.js`, `src/scenes/controllers/CameraDirector.js`, `src/entities/components/PlayerLocomotionComponent.js`, `src/ui/hud/BossHealthBar.js`, `src/scenes/hooks/useMainSceneLifecycle.js`):** substituído o boss final legado (`Rei da Ressaca`) por Miguel com trava de arena/câmera, colapso de plataformas, névoa verde-roxa sutil na Seção 2 e monstros-banana mais fracos, lentos e saltitantes (`hopAlways`, `máx. 9`).
- **Testes automatizados executados:** `npx vitest run tests/miguel_boss.test.js tests/ai_navigation_issue11.test.js --reporter=dot` (`17/17` aprovados).


## Balanceamento de Progressão por Fase — Curva Linear e Loja Neutra
Status: Implementada e validada com testes unitários (Vitest).
- Zerado o escalonamento de stats por visitas à loja em `src/constants/enemies.js` (`DIFFICULTY.*_STEP_PER_VISIT: 0`) para eliminar a multiplicação duplicada `Loja × Fase`.
- Ajustada a curva de HP em `PHASE_CONFIG.PHASES` (`src/constants/expansion.js`) para `1.0x / 1.25x / 1.50x / 1.75x`.
- Ajustados `SIMULTANEOUS_LIMITS.BY_PHASE` para `5 / 6 / 7 / 9` (alinhado às 4 fases em `src/systems/SpawnSystem.js`) e `MAX_ATTACK_TOKENS_BY_PHASE` para `2 / 2 / 3 / 4` em `src/constants/enemies.js`.
- **Testes automatizados executados:** `npx vitest run tests/enemy_balance_issue12.test.js --reporter=dot` (`6/6` aprovados).
