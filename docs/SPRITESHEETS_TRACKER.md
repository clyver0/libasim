# LibaSim — Rastreador de Spritesheets & Cota de Imagem

Este documento mantém o inventário vivo de **todos** os spritesheets solicitados (já concluídos, em andamento, pendentes e eventuais bloqueios temporários de cota de geração de imagem), bem como as instruções visuais exatas e caminhos de referência para retomar de forma contínua sem perda de contexto.

---

## 1. Padrão Global de Arte e Integração

- **Política de erro na geração de imagem:**
  - **`HTTP 503` (`No capacity available`):** tentar até **3 vezes** antes de pausar.
  - **`HTTP 429` (cota / rate limit):** **parar imediatamente** sem retentar e registrar estado/fila neste arquivo.
- **Estilo visual:** Pixel art estilo *Scott Pilgrim vs. The World: The Game* — proporções chibi/arcade (cabeça levemente maior e expressiva mantendo fidelidade às fotos), cores vibrantes, contorno escuro (`outline`) bem definido e sombreamento pixelado limpo.
- **Orientação e câmera:** Vista lateral (*side-scroller*), personagem olhando para a **direita** (`facing = +1`).
- **Fundo e limpeza:** Fundo verde sólido (`#00FF00`) durante a geração, convertido para PNG transparente com remoção de recorte e centralização em células alinhadas `128×128` (`public/characters/*_sheet.png`). Sem sombras no chão, sem texto, sem números e sem linhas de grade nos frames.
- **Ordem padrão de animações no sheet completo (`7×4` = 28f ou `8×4` = 32f):**
  - Linha 0 (`0..3`): `idle` (4f)
  - Linha 1 (`4..7`): `walk` (4f)
  - Linha 2 (`8..11`): `jump` (2f: subida, queda) + `dash` (2f)
  - Linha 3 (`12..15`): `light` / soco rápido (4f)
  - Linha 4 (`16..19`): `heavy` / chute forte (4f)
  - Linha 5 (`20..23`): `special` (4f)
  - Linha 6 (`24..27`): `hurt` (2f) + `ko` (2f)
  - Linha 7 (`28..31`, opcional): poses exclusivas de Super por personagem.

---

## 2. Catálogo de Fotos de Referência (`.user_uploaded`)

| Personagem | Arquivos de Referência (`C:/Users/leona/.gemini/antigravity/brain/3d194836-54f5-4cd5-ae33-a91c1f92e3f4/.user_uploaded/`) |
| :--- | :--- |
| **Açougueiro** | `media_1796075089155_0c14278a.jpg` |
| **Tonegi** | `media_1796076474825_a68beed9.jpg` |
| **Piri & Mari** | `media_1796162187679_1fc0aae5.jpg`, `media_1796162224194_ab5561fc.jpg` |
| **Melissa** | `media_1796162304269_2131c7d6.jpg`, `media_1796162326555_3f8b3ce7.jpg`, `media_1796162343905_12afd54e.jpg` |
| **Paulo** | `media_1796202022279_650c3d90.jpg` |
| **Perna** | *Conceito literal solicitado pelo criador:* uma **perna gigante** estilizada (sem foto humana necessária) |

---

## 3. Status Detalhado por Personagem e Asset

### 3.1. Açougueiro — CONCLUÍDO
- **Arquivo no jogo:** `public/characters/acougue_sheet.png` + `public/characters/acougue.png`
- **Layout:** `7×4` (28 frames `128×128`: `idle`, `walk`, `jump`, `dash`, `light`, `heavy`, `special`, `hurt`, `ko`).
- **Pendências:** Nenhuma.

### 3.2. Tonegi — BASE + REVOLUÇÃO CONCLUÍDOS | EXTRAS PENDENTES
- **Arquivo no jogo:** `public/characters/tonegi_sheet.png` + `public/characters/tonegi.png`
- **Visual:** Muito menor que o Açougueiro (`baseScale: 0.50`, `bodyScale: 0.72`), camisa vermelha comunista com estrela branca no centro, cabelo cacheado escuro, bigode marcante.
- **Concluído (`8×4` = 32 frames):** `idle` (4f), `walk` (4f), `jump` (2f), `dash` (2f), `light` (4f), `heavy` (4f), `special` (4f), `hurt` (2f), `ko` (2f), `revolution_idle`/`revolution_walk`/`revolution_attack` com martelo e foice (4f).
- **Extras pendentes:**
  - [x] `public/characters/tonegi_cheese.png`: **mantido como está (decisão do criador em 2026-12-02)** — usa fallback procedural em `CssSpriteOverlay.js`.
  - [x] `public/characters/tonegi_ant.png`: **CONCLUÍDO E INTEGRADO** (`128×128` PNG transparente — formiga chibi com a cabeça/cabelo/bigode do Tonegi, carregada automaticamente por `CssSpriteOverlay.js` no Especial 2 *"Pisa Ligeiro"*).
  - [x] `public/characters/tonegi_mobi_sheet.png`: **CONCLUÍDO E INTEGRADO** (`512×256`, `2×2` = 4 frames `256×128` — Tonegi dirigindo o **Fiat Mobi cinza** com turbo ciano, integrado em `EXTRA_SPRITESHEETS.tonegi_mobi` e `PlayerRenderer.js` no Especial 3 *MOBIZILLA* com fallback para `drawFiatMobi`).
  - [ ] Música + vídeo da bandeira do comunismo (+ segundo exato do beat drop) para o Super *Revolução* (**aguardando envio do criador**).

### 3.3. Melissa v2 (Refeita Gótica) — CONCLUÍDA E INTEGRADA (`32/32f`)
- **Arquivo no jogo:** `public/characters/melissa_sheet.png` (`512×1024`, `8×4` = 32 frames) + `public/characters/melissa.png` (`192×192` portrait)
- **Visual aplicado:** Silhueta chibi macia e menos musculosa, rosto mais bochechudo, pele bem branca, batom preto, cabelos longos escuros ondulados, top gótico com cruz, **saia preta plissada gótica**, meias escuras e coturnos.
- **Folhas geradas & integradas:**
  - [x] **Sheet A (`2×4`):** `idle` (4f) + `walk` (4f) — `gothic_girl_spritesheet_v2_1796202980813.jpg`
  - [x] **Sheet B (`2×4`):** `jump` (2f) + `dash` (2f) + `light` (4f) — `gothic_girl_actions_spritesheet_v2_1796203083931.jpg`
  - [x] **Sheet C (`2×4`):** `heavy` (4f) + `special` dança gótica (4f) — `gothic_girl_kick_dance_spritesheet_1796203140055.jpg`
  - [x] **Sheet D (`2×4`):** `hurt` (2f) + `ko` (2f) + `velha_drink` (2f bebendo Velho Barreiro) + `old_melissa` (2f versão velha gótica de cabelo branco) — `gothic_girl_hurt_ko_super_sheet_1796203206593.jpg`
- **Pendências:** Nenhuma.

### 3.4. Paulo (Especial 2 da Melissa — *PAULISSA*) — CONCLUÍDO E INTEGRADO (`4/4f`)
- **Arquivo no jogo:** `public/characters/paulo_sheet.png` (`512×128`, 4 frames `128×128`)
- **Referência:** `media_1796202022279_650c3d90.jpg` — fonte: `boyfriend_gift_sprite_sheet_v2_1796203280491.jpg` (linha 0).
- **Estado atual no jogo:** Integrado em `EXTRA_SPRITESHEETS.paulo` (`characters.js`) e reproduzido por `MelissaSpecialVisuals.playPauloGift` (`sprite_paulo:walk_gift` → `sprite_paulo:present_gift`), mantendo fallback procedural em testes headless.
- **Animações integradas:**
  - [x] Frames `0..1`: andando segurando caixa de presente roxa/dourada (`walk_gift`);
  - [x] Frames `2..3`: entregando/celebrando o presente (`present_gift`).

### 3.5. Piri (Completo `28/28f`) — CONCLUÍDO E INTEGRADO
- **Arquivo no jogo:** `public/characters/piri_sheet.png` (`512×896`, `7×4` = 28 frames) + `public/characters/piri.png`
- **Visual:** Camiseta preta **"LUTO FIT"** com laço de luto e desenho de carro, cabelo cacheado preto, óculos, cavanhaque/barba, calça escura.
- **Movimentos integrados:**
  - [x] `idle` (4f), `walk` (4f) — `piri_idle_walk_sheet_v3_1796163285354.jpg`
  - [x] `jump` (2f), `dash` (2f), `light` (4f) — `piri_jump_dash_punch_sheet_1796163408443.jpg`
  - [x] `heavy`/chute forte (4f), `special`/invocação com aura verde (4f) — `piri_kick_special_sheet_1796203427943.jpg`
  - [x] `hurt` (2f), `ko` (2f) — `piri_hurt_ko_sheet_v2_1796203529790.jpg` (linha 0)
- **Pendências:** Nenhuma (não precisa de foice/martelo do Tonegi).

### 3.6. Mari v3 (Especial 2 do Piri — *União PiMary*) — CONCLUÍDA E INTEGRADA (`8/8f`, PLUS-SIZE ACENTUADO + CABELO RUIVO)
- **Arquivo no jogo:** `public/characters/mari_sheet.png` (`512×256`, `2×4` = 8 frames `128×128`) — fonte v3: `mari_sheet_plussize_1796220640699.jpg`.
- **Estado atual no jogo:** Integrada em `EXTRA_SPRITESHEETS.mari` (`characters.js`) e usada por `SummonFighter` no Especial *União PiMary*.
- **Visual v3 aplicado:** Corpo **bem mais gordo/plus-size** (rosto mais redondo, barriga/torso, braços, quadril e coxas mais cheios), **exatamente o mesmo formato de cabelo** da v1 alterando **apenas a cor** para castanho-avermelhado/ruivo escuro, pele clara, bochechas coradas, piercing no nariz, suéter preto de tricô, jeans e tênis.
- **Animações integradas:** `idle` (2f), `walk` (mapeado em `[0, 2, 1, 3]` para alternância fluida), `light` (2f) e `heavy`/chute (2f).

### 3.7. Perna (Especial 3 do Piri — *Chamar Perna*) — CONCLUÍDA E INTEGRADA (`8/8f`)
- **Arquivo no jogo:** `public/characters/perna_sheet.png` (`512×256`, `2×4` = 8 frames `128×128`) — fonte: `perna_spritesheet_1796220776129.jpg`.
- **Estado atual no jogo:** Integrada em `EXTRA_SPRITESHEETS.perna` (`characters.js`) e usada em `CharacterSpecialRuntime.js` (`summon_perna`) no Especial *Chamar Perna* (mantendo fallback procedural em `SummonFighter.js`).
- **Animações integradas (`2×4`):**
  - [x] Linha 0: `idle` quicando em guarda (2f) + `walk`/saltitando para a direita (2f)
  - [x] Linha 1: `light`/`heavy`/`special` com chutes altos, voadora e pisão com faíscas (4f)

### 3.8. Carro Grande (*O Fit se Calou* — Super do Piri) — CONCLUÍDO E INTEGRADO (`4/4f`)
- **Arquivo no jogo:** `public/characters/fit_car_sheet.png` (`512×256`, `2×2` = 4 frames `256×128`) — fonte: `honda_fit_spritesheet_1796220872502.jpg`.
- **Estado atual no jogo:** Integrado em `EXTRA_SPRITESHEETS.fit_car` (`characters.js`) e reproduzido em `PlayerRenderer.js` (`drive_empty` / `drive_loaded` com silhuetas de passageiros e faíscas de superaquecimento), preservando fallback procedural em `AbilityVisuals.js` (`drawCar`).

### 3.9. Inimigos Base (Issue #13 — 3 Spritesheets para 5 Arquétipos) — PARCIAL (`16/24f`, bloqueado em `HTTP 429`)
Mapeamento aprovado (híbrido: Phaser nativo para `scaleX/scaleY`, recolorização HSL em `EnemyPaletteSystem.js` e tweens/oscilações + `CssSpriteOverlay` para efeitos especiais):
- [x] `public/enemies/enemy_standard_sheet.png` (`512×384`, `3×4` = 12 frames `128×128`) — **Comum** (`common`) e **Duplo** (`duo`), gerada e integrada.
- [x] `public/enemies/enemy_agile_sheet.png` (`512×384`, `3×4` = 12 frames `128×128`) — **Saltador** (`jumper`) e **Atirador** (`ranged`), gerada e integrada.
- [ ] `public/enemies/enemy_heavy_sheet.png` (`512×384`, `3×4` = 12 frames `128×128`) — **Tank** (`tank`) — **pendente por `HTTP 429` (`RESOURCE_EXHAUSTED`, reset em ~3h36m39s)**; mantendo fallback procedural até geração após reset.

---

## 4. Histórico de Bloqueios de Cota / Capacidade (HTTP 429 / HTTP 503)

- *2026-12-01 (sessão anterior):* Bloqueio temporário HTTP 429 impediu gerar Piri C/D, Melissa B/D, Mari, Perna, Fit Car e Tonegi Ant/Mobi.
- *2026-12-02T06:08–06:24:* Retentativas controladas em `HTTP 503` permitiram gerar com sucesso **Melissa v2 completa (32f)**, **Paulo (4f)**, **Piri C/D (completando 28f)** e **Mari (8f)**.
- *2026-12-02T06:27:50-03:00 (`2026-12-02T09:27:50Z`):* **Parada imediata na passada de refinamento da Mari** por esgotamento de cota (`HTTP 429`, reset ~4h41m).
- *2026-12-02T10:03:18-03:00 (`2026-12-02T13:03:18Z`):* **Mari v2 (Attempt 1) gerada e integrada** em `public/characters/mari_sheet.png` (mais gordinha + cabelo mais ruivo mantendo exatamente o formato). Na Tentativa 2 (refinamento de punch windup), ocorreu **parada imediata por `HTTP 429`**:
  - Erro exato: `RESOURCE_EXHAUSTED (HTTP 429)` — cota esgotada no modelo de geração de imagem, reset em **~1h5m38s** (~11:09-03:00).
- *2026-12-02T11:10–11:20-03:00:* Após reset da cota, **toda a fila restante foi gerada, limpa e integrada sem novos bloqueios**:
  - [x] **Mari v3** (`public/characters/mari_sheet.png`, `512×256` — bem mais gorda, mesmo formato de cabelo com cor ruiva)
  - [x] **Perna** (`public/characters/perna_sheet.png`, `512×256` — `EXTRA_SPRITESHEETS.perna` + `CharacterSpecialRuntime.js`)
  - [x] **Fit Car** (`public/characters/fit_car_sheet.png`, `512×256` — `EXTRA_SPRITESHEETS.fit_car` + `PlayerRenderer.js`)
  - [x] **Tonegi Formiga** (`public/characters/tonegi_ant.png`, `128×128` — `CssSpriteOverlay.js`)
  - [x] **Tonegi Fiat Mobi cinza** (`public/characters/tonegi_mobi_sheet.png`, `512×256` — `EXTRA_SPRITESHEETS.tonegi_mobi` + `PlayerRenderer.js`)
  - **Pendências de spritesheet:** Nenhuma (apenas música + vídeo da bandeira do comunismo para o Super *Revolução* aguardam envio do criador).
- *2026-12-02T12:32-03:00 (`2026-12-02T15:32:13Z`):* **Parada imediata na geração de `enemy_heavy_sheet.png` (Tank)** por esgotamento de cota (`HTTP 429 RESOURCE_EXHAUSTED`, reset em **3h36m39s**). `enemy_standard_sheet.png` e `enemy_agile_sheet.png` foram geradas, limpas e integradas com `EnemyPaletteSystem.js`.

