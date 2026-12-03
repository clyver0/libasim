import { SOUND_KEYS } from '../../audio/SoundBank.js';
import { HORIZONTAL_TRACK_CONFIG } from '../../constants/platforms.js';
import { TYPOGRAPHY } from '../../constants/typography.js';
import { describeDrinkModifiers } from '../../data/drinks.js';
import { Drink } from '../../entities/Drink.js';
import { computeDrunkIntensity } from '../../systems/DrunkIntensity.js';
import { spawnFloatingText } from '../../ui/EffectsManager.js';
import { getEntityOrigin } from '../../utils/entityBounds.js';

/**
 * Agrega todos os buffs ativos para exibição unificada na HUD:
 * bebidas ativas + buffs de especiais (1–3) + buff do Super (6/6).
 */
export function collectActiveHudEffects(scene) {
  const drinkEffects = scene?.drinkEffectManager?.getActiveEffects?.() ?? [];
  const specialBuffs = scene?.specialRuntime?.getActiveBuffs?.() ?? [];
  const abilityBuffs = scene?.abilityRuntime?.getActiveBuffs?.() ?? [];
  return [...drinkEffects, ...specialBuffs, ...abilityBuffs];
}

/**
 * Controlador de bebidas e embriaguez da MainScene:
 * - Spawn, atração magnética, coleta, expiração e limpeza de bebidas
 * - Feedback visual/sonoro de coleta e sinergia (modo de força do Açougue)
 * - Atualização do pós-processamento de embriaguez (`DrunkEffect`) e música
 */
export class DrinkEncounterController {
  constructor(scene) {
    this.scene = scene;
    this._hadSpecialOrAbilityBuffs = false;
  }

  spawnDrink(spawnRequest) {
    const scene = this.scene;
    const drink = new Drink(
      scene,
      spawnRequest.x,
      spawnRequest.y,
      spawnRequest.drinkData,
      { id: spawnRequest.id }
    );
    scene.drinkGroup.add(drink.collider);
    scene.drinks.push(drink);
    if (spawnRequest.drinkData?.isSpecial) {
      scene.audio?.play(SOUND_KEYS.SPECIAL_DRINK);
      scene._spawnBurstEffect(spawnRequest.x, spawnRequest.y, 0xfacc15, 34);
      spawnFloatingText(
        scene,
        scene.logicalWidth / 2,
        72,
        `BEBIDA ESPECIAL: ${spawnRequest.drinkData.name.toUpperCase()}!`,
        {
          fontFamily: TYPOGRAPHY.DISPLAY,
          fontSize: '22px',
          color: '#fef08a',
          stroke: '#422006',
          strokeThickness: 6,
        },
        { rise: 24, durationMs: 1500, depth: 65, scrollFactor: 0 }
      );
    }
    return drink;
  }

  collectDrink(drink) {
    const scene = this.scene;
    const pos = drink.getPosition?.() ?? { x: 0, y: 0 };
    const drinkData = drink.drinkData;
    const color = drinkData?.color ?? 0x38bdf8;
    const colorHex = drinkData?.colorHex ?? '#38bdf8';
    const result = scene.drinkSystem.collectDrink(
      drink,
      scene.player.state,
      scene.drinkEffectManager
    );
    if (!result) return null;

    scene._spawnBurstEffect(pos.x, pos.y, color, 26);
    this.spawnDrinkPickupDetails(drinkData, result.healedAmount, colorHex);
    scene.audio?.play(SOUND_KEYS.DRINK_PICKUP);
    if (result.effect?.synergy) {
      scene.effects?.powerUpBurst(
        getEntityOrigin(scene.player, pos),
        Math.min(10, (result.stackCount ?? 1) + 1)
      );
      scene.audio?.play(SOUND_KEYS.ABILITY_ACTIVATE);
    }
    this.removeDrink(drink);
    scene.runManager?.registerDrinkCollected();
    this.syncPlayerDrinkFeedback();
    return result;
  }

  spawnDrinkPickupDetails(drinkData, healedAmount = 0, colorHex = '#38bdf8') {
    const scene = this.scene;
    if (!drinkData) return;
    const origin = getEntityOrigin(scene.player, { x: 480, y: 300 });
    const summary = describeDrinkModifiers(drinkData.modifiers, {
      healedAmount,
    });
    const label = summary
      ? `${drinkData.name}!\n${summary}`
      : `${drinkData.name}!`;

    spawnFloatingText(
      scene,
      origin.x,
      origin.y - 44,
      label,
      {
        fontSize: '13px',
        color: colorHex,
        strokeThickness: 4,
      },
      { rise: 38, durationMs: 1550, depth: 75 }
    );
  }

  removeDrink(drink) {
    const scene = this.scene;
    if (!drink) return;
    const index = scene.drinks.indexOf(drink);
    if (index !== -1) {
      scene.drinks.splice(index, 1);
    }
    scene.drinkGroup?.remove(drink.collider, false, false);
    drink.destroy();
  }

  clearAllDrinks() {
    const scene = this.scene;
    for (const drink of [...(scene.drinks ?? [])]) {
      scene.drinkGroup?.remove(drink.collider, false, false);
      drink.destroy();
    }
    scene.drinks = [];
  }

  syncPlayerDrinkFeedback() {
    const scene = this.scene;
    const activeEffects = scene.drinkEffectManager.getActiveEffects();
    const isAcougue = scene.player.state.characterId === 'acougue';
    const visualEffects = isAcougue
      ? activeEffects.filter((effect) => effect.drinkId !== 'cantinho_do_vale')
      : activeEffects;
    const latestColor =
      visualEffects.length > 0
        ? visualEffects[visualEffects.length - 1].color
        : null;
    scene.player.setDrinkAuraColor(latestColor);
    const powerStacks = Math.min(
      9,
      activeEffects.filter(
        (effect) => effect.drinkId === 'cantinho_do_vale' && effect.synergy
      ).length
    );
    scene.player.setPowerMode(powerStacks > 0, powerStacks);
    scene.acougueHeatOverlay?.setAlpha(powerStacks * 0.042);
    scene.acougueHeatOverlay?.setVisible(powerStacks > 0);
    scene.lastPlayerHp = scene.player.state.currentHp;
    const allActiveEffects = collectActiveHudEffects(scene);
    scene.hud.update(
      scene.player.state.getSnapshot(),
      scene.spawnSystem.getSnapshot(),
      allActiveEffects,
      {
        bossSnapshot: scene._getActiveBossSnapshot?.() ?? (scene.boss ? scene.boss.state.getSnapshot() : null),
      }
    );
  }

  update({ delta, worldDelta, time, nextScrollX, playerOrigin }) {
    const scene = this.scene;
    const gameplayMods = scene.player.state.gameplayModifiers;
    const drinkSpawnRequest = scene.drinkSystem.update(worldDelta, {
      activeDrinks: scene.drinks,
      playerDead: scene.player.isDead(),
      rarityBonus:
        gameplayMods.drinkRarityBonus +
        (scene.specialRuntime?.getDrinkRarityBonus?.() ?? 0),
      frequencyMultiplier:
        scene.specialRuntime?.getDrinkFrequencyMultiplier?.() ?? 1,
      viewportLeft: nextScrollX,
      viewportWidth: scene.logicalWidth,
      holes: scene.currentLayout.holes,
    });
    if (drinkSpawnRequest) {
      this.spawnDrink(drinkSpawnRequest);
    }

    for (let i = scene.drinks.length - 1; i >= 0; i -= 1) {
      const drink = scene.drinks[i];
      if (!drink || drink.destroyed || drink.collected) {
        scene.drinks.splice(i, 1);
        continue;
      }

      const dPos = drink.getPosition();
      const attraction = scene.drinkSystem.computeAttractionVelocity(
        dPos,
        playerOrigin,
        { extraRadius: gameplayMods.drinkMagnetBonus }
      );
      if (attraction.attracted) {
        drink.setAttractionVelocity(attraction.vx, attraction.vy);
      } else {
        drink.resetFallVelocity();
      }

      const expiredOnGround =
        drink.update(delta, scene.logicalHeight) ||
        dPos.x < nextScrollX - HORIZONTAL_TRACK_CONFIG.DESPAWN_BEHIND_CAMERA_PX;
      if (expiredOnGround) {
        this.removeDrink(drink);
      }
    }

    const hadActiveDrinkEffects = scene.drinkEffectManager.hasActiveEffects();
    const expiredDrinkEffects = scene.drinkEffectManager.update(
      delta,
      scene.player.state
    );
    const hasSpecialOrAbilityBuffs =
      (scene.specialRuntime?.getActiveBuffs?.()?.length ?? 0) > 0 ||
      (scene.abilityRuntime?.getActiveBuffs?.()?.length ?? 0) > 0;
    if (
      expiredDrinkEffects.length > 0 ||
      hadActiveDrinkEffects ||
      hasSpecialOrAbilityBuffs ||
      this._hadSpecialOrAbilityBuffs
    ) {
      this.syncPlayerDrinkFeedback();
    }
    this._hadSpecialOrAbilityBuffs = hasSpecialOrAbilityBuffs;

    // Pós-processamento de embriaguez proporcional às bebidas ativas e à raridade/duração
    const activeDrinkEffects = scene.drinkEffectManager.getActiveEffects();
    const effectsForDrunkVisual =
      scene.player.state.characterId === 'acougue'
        ? activeDrinkEffects.filter(
            (effect) => effect.drinkId !== 'cantinho_do_vale'
          )
        : activeDrinkEffects;
    const baseDrunkTarget = computeDrunkIntensity(effectsForDrunkVisual, {
      rankByDrinkId: scene.drinkRankById,
      levelScale: scene.drunkEffect?.getLevelScale() ?? 1,
    });
    const drunkTarget = Math.max(
      baseDrunkTarget,
      scene.drunkEffect?.overrideIntensity ?? 0
    );
    const drunkActiveIntensity =
      scene.drunkEffect?.update(delta, drunkTarget) ?? 0;

    scene.musicDirector?.setDrunkIntensity(
      computeDrunkIntensity(effectsForDrunkVisual, {
        rankByDrinkId: scene.drinkRankById,
      }),
      time
    );

    return { drunkActiveIntensity };
  }
}
