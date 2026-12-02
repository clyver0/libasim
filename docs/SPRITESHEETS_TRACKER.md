# LibaSim — Rastreador de Spritesheets & Cota de Imagem

Este documento mantém o inventário vivo de **todos** os spritesheets solicitados (já concluídos, em andamento, pendentes e eventuais bloqueios temporários de cota de geração de imagem), bem como as instruções visuais exatas e caminhos de referência para retomar de forma contínua sem perda de contexto.

---

## 1. Padrão Global de Arte e Integração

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
  - [ ] `public/characters/tonegi_cheese.png`: foto/imagem sem fundo de queijo com pelos para o Especial 1 *"O que você faria nesta situação?"* (**aguardando envio do criador** — hoje usa fallback procedural em `CssSpriteOverlay.js`).
  - [ ] `public/characters/tonegi_ant.png`: sprite da formiga com a cabeça do Tonegi para o Especial 2 *"Pisa Ligeiro"* (atualmente usa fallback procedural em `CssSpriteOverlay.js`).
  - [ ] `public/characters/tonegi_mobi_sheet.png`: spritesheet reduzido do Tonegi dirigindo o **Fiat Mobi cinza** para o Especial 3 *MOBIZILLA* (atualmente usa `drawFiatMobi` em `AbilityVisuals.js`).
  - [ ] Música + vídeo da bandeira do comunismo (+ segundo exato do beat drop) para o Super *Revolução* (**aguardando envio do criador**).

### 3.3. Melissa v2 (Refeita Gótica) — BLOQUEADA POR CAPACIDADE/COTA (`HTTP 503`)
> **Motivo do redo:** A versão v1 (regata + jeans — ainda ativa em `public/characters/melissa_sheet.png` como placeholder temporário de `4×4` = 16 frames) estava musculosa/bronzeada demais e sem o estilo gótico nem todos os movimentos do Tonegi.
> **Estado atual:** A tentativa de geração da **Sheet A** (`melissa_v2_sheet_a`) em `2026-12-02T06:08:49-03:00` foi interrompida imediatamente por indisponibilidade temporária do servidor de imagem (`HTTP 503 UNAVAILABLE` no modelo `gemini-3.1-flash-image`). Nenhuma folha v2 foi sobrescrita.
- **Destino no jogo:** `public/characters/melissa_sheet.png` + `public/characters/melissa.png` (portrait gerado do frame 0)
- **Instruções visuais obrigatórias:**
  - Silhueta chibi macia e **menos musculosa**; rosto **mais bochechudo** mantendo os traços das fotos (`2131c7d6`, `3f8b3ce7`, `12afd54e`);
  - Pele **bem mais branca/pálida**;
  - **Batom preto**, delineado escuro, cabelos longos escuros/ondulados;
  - **Roupas góticas e saia:** top/cropped preto gótico (renda/detalhes escuros), gargantilha/colar com cruz, **saia preta plissada gótica**, meias escuras/botas pretas estilo coturno.
- **Movimentos necessários (espelhando o conjunto completo do Tonegi + linha Velha Barreira):**
  - [ ] **Sheet A (`2×4`):** `idle` (4f) + `walk` (4f) *(próxima da fila ao normalizar cota/capacidade)*
  - [ ] **Sheet B (`2×4`):** `jump` (2f: subida/queda) + `dash` (2f: corrida inclinada com impulso) + `light` (4f: soco rápido)
  - [ ] **Sheet C (`2×4`):** `heavy` (4f: chute forte) + `special` (4f: dança gótica mágica com brilhos rosa/roxo)
  - [ ] **Sheet D (`2×4`):** `hurt` (2f) + `ko` (2f) + `velha_drink` (2f bebendo garrafa de Velho Barreiro) + `old_melissa` (2f versão velha gótica de cabelo branco/grisalho andando poderosa)

### 3.4. Paulo (Especial 2 da Melissa — *PAULISSA*) — BLOQUEADO NA FILA (PRIORIDADE 2)
- **Destino no jogo:** `public/characters/paulo_sheet.png` (`512×128`, 4 frames `128×128`)
- **Referência:** `media_1796202022279_650c3d90.jpg`
- **Estado atual no jogo:** Renderizado via fallback procedural em `src/systems/specials/MelissaSpecialVisuals.js` (`playPauloGift`).
- **Instruções visuais obrigatórias:** Boné oliva/cinza, óculos arredondados de armação escura, cabelo preto cacheado saindo pelas laterais do boné, brinco de cruz prateado na orelha, barba rala/bigode leve, correntinha fina prateada, camiseta preta, calça escura.
- **Animações reduzidas (4f):**
  - [ ] Frames `0..1`: andando segurando caixa de presente roxa/dourada (Chiquinho Promos);
  - [ ] Frames `2..3`: entregando/oferecendo o presente para a frente.

### 3.5. Piri (Completar Sheets C + D) — PARCIAL (`16/28f` PRONTOS | C+D NA FILA)
- **Arquivo no jogo:** `public/characters/piri_sheet.png` + `public/characters/piri.png`
- **Lock visual (Folhas A + B já prontas):** `piri_idle_walk_sheet_v3_1796163285354.jpg` e `piri_jump_dash_punch_sheet_1796163408443.jpg` — camiseta preta **"LUTO FIT"** com laço de luto e desenho de carro, cabelo cacheado preto, óculos, cavanhaque/barba, calça jeans.
- **Movimentos já integrados:** `idle` (4f), `walk` (4f), `jump` (2f), `dash` (2f), `light`/soco (4f).
- **Movimentos faltando para igualar o Tonegi:**
  - [ ] **Sheet C (`2×4`):** `heavy`/chute forte (4f) + `special`/pose de invocação com energia verde (4f)
  - [ ] **Sheet D (`1×4`):** `hurt` (2f) + `ko` (2f)
  - *(Nota: não precisa de foice/martelo do Tonegi.)*

### 3.6. Mari (Especial 2 do Piri — *União PiMary*) — BLOQUEADO NA FILA (PRIORIDADE 4)
- **Destino no jogo:** `public/characters/mari_sheet.png` (reduzido `2×4` = 8 frames `128×128`)
- **Estado atual no jogo:** Usa fallback em `SummonFighter.js` (`kind: 'mari'`).
- **Referência:** Mulher à direita nas fotos `media_1796162187679_1fc0aae5.jpg` e `media_1796162224194_ab5561fc.jpg` — cabelo castanho escuro ondulado, pele clara, bochechas fofas/coradas, piercing argolinha no nariz, blusa/suéter preto de tricô, calça jeans e tênis.
- **Animações reduzidas (`2×4`):**
  - [ ] Linha 0: `idle` (2f) + `walk` (2f)
  - [ ] Linha 1: `light` soco (2f) + `heavy` chute/combo (2f)

### 3.7. Perna (Especial 3 do Piri — *Chamar Perna*) — BLOQUEADO NA FILA (PRIORIDADE 5)
- **Destino no jogo:** `public/characters/perna_sheet.png` (reduzido `2×4` = 8 frames `128×128`)
- **Estado atual no jogo:** Usa fallback em `SummonFighter.js` (`kind: 'perna'`).
- **Instruções visuais obrigatórias:** **Literalmente uma PERNA HUMANA GIGANTE autônoma** (sem tronco nem cabeça), usando meia branca esportiva e tênis arcade vibrante com contorno pixelado grosso estilo *Scott Pilgrim*.
- **Animações reduzidas (`2×4`):**
  - [ ] Linha 0: `idle` quicando em guarda (2f) + `walk` saltitando para a direita (2f)
  - [ ] Linha 1: `combo`/chutes giratórios e pisão gigante (4f)

### 3.8. Carro Grande (*O Fit se Calou* — Super do Piri) — BLOQUEADO NA FILA (PRIORIDADE 6)
- **Destino no jogo:** `public/characters/fit_car_sheet.png` (reduzido `1×4` ou `2×2`: 2f carro hatch escuro/Honda Fit vazio andando + 2f carro lotado com silhuetas animadas nas janelas).
- **Status atual no jogo:** Renderizado dinamicamente em `AbilityVisuals.js` (`drawCar` com silhuetas de passageiros e partículas de superaquecimento).

---

## 4. Histórico de Bloqueios de Cota / Capacidade (HTTP 429 / HTTP 503)

- *2026-12-01 (sessão anterior):* Bloqueio temporário HTTP 429 impediu gerar Piri C/D, Melissa B/D, Mari, Perna, Fit Car e Tonegi Ant/Mobi.
- *2026-12-02T06:08:49-03:00 (`2026-12-02T09:08:49Z`):* **Parada imediata na 1ª chamada (`Melissa v2 Sheet A`)** devido a erro de indisponibilidade/capacidade no servidor de geração de imagens:
  - Erro exato: `transport error (Unavailable, HTTP 503): No capacity available for model gemini-3.1-flash-image on the server: UNAVAILABLE (code 503): No capacity available for model gemini-3.1-flash-image on the server`
  - **Ordem exata para retomar na próxima sessão com cota/capacidade:**
    1. `Melissa v2 Sheet A` (2×4: `idle` + `walk` — gótica, pele bem branca, batom preto, saia preta, menos musculosa, mais bochechuda)
    2. `Melissa v2 Sheet B` (2×4: `jump` + `dash` + `light`)
    3. `Melissa v2 Sheet C` (2×4: `heavy` + `special` dança gótica)
    4. `Melissa v2 Sheet D` (2×4: `hurt` + `ko` + `velha_drink` + `old_melissa`)
    5. `Paulo` (1×4 reduzido com ref `media_1796202022279_650c3d90.jpg`)
    6. `Piri Sheet C` (2×4: `heavy` + `special` usando `piri_idle_walk_sheet_v3_1796163285354.jpg` como lock visual)
    7. `Piri Sheet D` (1×4: `hurt` + `ko`)
    8. `Mari` (2×4 reduzido com refs `1fc0aae5` / `ab5561fc`)
    9. `Perna` (2×4 reduzido — perna humana gigante autônoma com meia e tênis)
    10. `Fit Car` (vazio + lotado) + `Tonegi Ant` + `Tonegi Fiat Mobi cinza`

