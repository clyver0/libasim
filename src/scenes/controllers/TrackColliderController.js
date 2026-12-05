import { SOUND_KEYS } from '../../audio/SoundBank.js';
import { PHYSICS } from '../../constants/physics.js';
import { PLATFORM_TYPES } from '../../constants/platforms.js';
import { configureOneWayPlatform } from '../../systems/PlatformCollision.js';
import { renderArenaPlatforms } from '../../ui/ArenaBackdrop.js';
import { getEntityOrigin } from '../../utils/entityBounds.js';

/**
 * Controlador da pista procedural horizontal e colisores físicos da MainScene:
 * - Geração, limpeza e sincronização de segmentos de chão e plataformas (estáticas/móveis/desintegráveis)
 * - Reposicionamento seguro do jogador após regeneração
 * - Verificação de queda em buraco (-30 HP + ricochete + recuperação)
 */
export class TrackColliderController {
  constructor(scene) {
    this.scene = scene;
  }

  clearPlatforms() {
    const scene = this.scene;
    for (const rect of scene.groundCollidersById?.values() ?? []) {
      rect?.destroy?.();
    }
    for (const rect of scene.platformCollidersById?.values() ?? []) {
      rect?.destroy?.();
    }
    scene.groundCollidersById?.clear();
    scene.platformCollidersById?.clear();
    scene.platforms?.clear(true, true);
    scene.movingPlatforms?.clear(true, true);
  }

  generatePlatforms(seed = Date.now()) {
    const scene = this.scene;
    this.clearPlatforms();
    const playerX = getEntityOrigin(scene.player, { x: 220, y: 0 }).x;
    scene.trackSystem.regenerateAround(playerX, seed);
    scene.runSeed = scene.trackSystem.baseSeed;
    this.syncTrackColliders();
    scene.currentLayout = scene.trackSystem.getActiveLayout();
    renderArenaPlatforms(
      scene.platformVisualGraphics,
      scene.currentLayout,
      (scene.phaseSystem?.getPhase()?.id ?? 1) - 1
    );
    return scene.currentLayout;
  }

  addStaticPlatform(x, y, width, height, _color, oneWay = true) {
    const scene = this.scene;
    const rect = scene.add.rectangle(x, y, width, height, 0xffffff, 0);
    scene.physics.add.existing(rect, true);
    if (oneWay) configureOneWayPlatform(rect.body);
    scene.platforms.add(rect);
    return rect;
  }

  syncTrackColliders() {
    const scene = this.scene;
    if (!scene.trackSystem) return;
    const layout = scene.trackSystem.getActiveLayout();

    const activeGroundIds = new Set();
    for (const seg of layout.groundSegments) {
      activeGroundIds.add(seg.id);
      if (!scene.groundCollidersById.has(seg.id)) {
        const rect = this.addStaticPlatform(
          seg.x,
          seg.y,
          seg.width,
          seg.height,
          0x334155,
          false
        );
        scene.groundCollidersById.set(seg.id, rect);
      }
    }
    for (const [id, rect] of scene.groundCollidersById.entries()) {
      if (!activeGroundIds.has(id)) {
        scene.platforms?.remove(rect, true, true);
        rect?.destroy?.();
        scene.groundCollidersById.delete(id);
      }
    }

    const activePlatIds = new Set();
    for (const plat of layout.allPlatforms ?? layout.platforms) {
      activePlatIds.add(plat.id);
      let rect = scene.platformCollidersById.get(plat.id);
      if (!rect) {
        if (plat.type === PLATFORM_TYPES.MOVING) {
          rect = scene.add.rectangle(
            plat.x,
            plat.y,
            plat.width,
            plat.height,
            0xffffff,
            0
          );
          scene.physics.add.existing(rect, false);
          rect.body.setAllowGravity?.(false);
          rect.body.setImmovable?.(true);
          rect.body.setFriction?.(1, 0);
          configureOneWayPlatform(rect.body);
          scene.movingPlatforms.add(rect);
        } else {
          rect = this.addStaticPlatform(
            plat.x,
            plat.y,
            plat.width,
            plat.height,
            0x475569,
            true
          );
        }
        scene.platformCollidersById.set(plat.id, rect);
      }

      if (plat.type === PLATFORM_TYPES.MOVING && rect?.body) {
        const bodyCenterX = rect.body.x + rect.body.halfWidth;
        const bodyCenterY = rect.body.y + rect.body.halfHeight;
        const corrVx = (plat.x - bodyCenterX) * 8;
        const corrVy = (plat.y - bodyCenterY) * 8;
        rect.body.setVelocity?.((plat.vx ?? 0) + corrVx, (plat.vy ?? 0) + corrVy);
      } else if (plat.type === PLATFORM_TYPES.CRUMBLING && rect?.body) {
        rect.body.enable = Boolean(plat.solid);
      }
    }

    for (const [id, rect] of scene.platformCollidersById.entries()) {
      if (!activePlatIds.has(id)) {
        scene.platforms?.remove(rect, true, true);
        scene.movingPlatforms?.remove(rect, true, true);
        rect?.destroy?.();
        scene.platformCollidersById.delete(id);
      }
    }
  }

  repositionPlayerSafelyAfterRegen() {
    const scene = this.scene;
    if (!scene.player?.body || !scene.currentLayout) return;
    const body = scene.player.body;

    for (const plat of scene.currentLayout.platforms ?? []) {
      const platLeft = plat.x - plat.width / 2;
      const platRight = plat.x + plat.width / 2;
      const platTop = plat.y - plat.height / 2;
      const platBottom = plat.y + plat.height / 2;

      const overlapsX = body.x < platRight && body.x + body.width > platLeft;
      const overlapsY = body.y < platBottom && body.y + body.height > platTop;

      if (overlapsX && overlapsY) {
        body.y = platTop - body.height - 2;
        body.setVelocityY?.(0);
        scene.player.syncVisualToBody();
      }
    }
  }

  updateTrackAndCheckPitFall({ delta, camScrollXBefore }) {
    const scene = this.scene;
    const playerOrigin = scene.player.getCombatOrigin();
    scene.trackSystem.ensureChunksAround(playerOrigin.x, camScrollXBefore);
    const { riderDeltaY } = scene.trackSystem.update(delta, {
      player: scene.player,
    });
    if (riderDeltaY > 0 && scene.player.isGrounded()) {
      scene.player.body.y += riderDeltaY;
      scene.player.syncVisualToBody();
    }
    this.syncTrackColliders();
    scene.currentLayout = scene.trackSystem.getActiveLayout();
    renderArenaPlatforms(
      scene.platformVisualGraphics,
      scene.currentLayout,
      (scene.phaseSystem?.getPhase()?.id ?? 1) - 1
    );

    const groundTopY = scene.trackSystem.groundTopY;
    const pBox = scene.player.getHurtbox();
    let pitResult = null;
    if (
      pBox.y + pBox.height >=
      groundTopY + PHYSICS.PIT_HAZARD.TRIGGER_DEPTH_BELOW_GROUND
    ) {
      const pCenterX = pBox.x + pBox.width / 2;
      const safeLandingX = scene.trackSystem.findSafeGroundXAfter(pCenterX);
      pitResult = scene.player.handlePitFall({ groundTopY, safeLandingX });
    }

    if (pitResult?.triggered) {
      if (pitResult.damaged) {
        scene.audio?.play(SOUND_KEYS.PIT_BOUNCE);
      }
      scene.effects?.pitBounce(
        scene.player.getCombatOrigin(),
        pitResult.damaged
      );
      scene.lastPlayerHp = scene.player.state.currentHp;
      scene.hud.update(
        scene.player.state.getSnapshot(),
        scene.spawnSystem.getSnapshot(),
        scene.drinkEffectManager?.getActiveEffects() ?? [],
        { bossSnapshot: scene._getActiveBossSnapshot() }
      );
      if (pitResult.fatal || scene.player.isDead()) {
        scene._endRunOnPlayerDeath();
        return { groundTopY, pitFatal: true };
      }
    }

    return { groundTopY, pitFatal: false };
  }
}
