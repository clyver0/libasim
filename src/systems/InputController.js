import Phaser from 'phaser';
import { CONTROLS } from '../constants/controls.js';
import { ATTACK_TYPES } from '../data/attacks.js';

/**
 * Centraliza a leitura de comandos do teclado com base em src/constants/controls.js.
 * Retorna apenas intenções de comando, sem acoplar regras de física ou combate.
 */
export const CHORD_WINDOW_MS = 85;
export const SUPER_CHORD_WINDOW_MS = 95;

export class InputController {
  constructor(scene, controlMap = CONTROLS) {
    this.scene = scene;
    this.controlMap = controlMap;
    this.keys = {};
    this._chordStamp = {
      light: -9999,
      heavy: -9999,
      special: -9999,
      modifier: -9999,
      superKey: -9999,
    };
    this._lastClockMs = null;

    if (scene?.input?.keyboard) {
      this._registerKeys(scene.input.keyboard);
    }
  }

  _resetChordStamps() {
    this._chordStamp = {
      light: -9999,
      heavy: -9999,
      special: -9999,
      modifier: -9999,
      superKey: -9999,
    };
  }

  _resolveClockMs(nowMs = null) {
    let resolved =
      typeof nowMs === 'number' && Number.isFinite(nowMs)
        ? nowMs
        : typeof this.scene?.time?.now === 'number' && Number.isFinite(this.scene.time.now)
          ? this.scene.time.now
          : typeof performance !== 'undefined' && typeof performance.now === 'function'
            ? performance.now()
            : (this._lastClockMs ?? 0) + 16.67;

    if (this._lastClockMs !== null && Math.abs(resolved - this._lastClockMs) > 60000) {
      this._resetChordStamps();
    }
    this._lastClockMs = resolved;
    return resolved;
  }

  _registerKeys(keyboard) {
    const keyByCode = new Map();
    for (const [action, keyNames] of Object.entries(this.controlMap)) {
      this.keys[action] = keyNames.map((name) => {
        const keyCode = Phaser.Input.Keyboard.KeyCodes[name] ?? name;
        if (!keyByCode.has(keyCode)) {
          keyByCode.set(keyCode, keyboard.addKey(keyCode));
        }
        return keyByCode.get(keyCode);
      });
    }
  }

  isActionDown(action) {
    const actionKeys = this.keys[action] ?? [];
    return actionKeys.some((key) => Boolean(key?.isDown));
  }

  isActionJustPressed(action) {
    const actionKeys = this.keys[action] ?? [];
    return actionKeys.some((key) =>
      key ? Phaser.Input.Keyboard.JustDown(key) : false
    );
  }

  getHorizontalAxis() {
    const left = this.isActionDown('MOVE_LEFT') ? -1 : 0;
    const right = this.isActionDown('MOVE_RIGHT') ? 1 : 0;
    return left + right;
  }

  getVerticalAxis() {
    const up = this.isActionDown('MOVE_UP') ? -1 : 0;
    const down = this.isActionDown('MOVE_DOWN') ? 1 : 0;
    return up + down;
  }

  isJumpJustPressed() {
    return this.isActionJustPressed('JUMP');
  }

  isJumpHeld() {
    return this.isActionDown('JUMP');
  }

  isJumpPressed() {
    return this.isJumpJustPressed() || this.isJumpHeld();
  }

  isDownHeld() {
    return this.isActionDown('MOVE_DOWN');
  }

  isDashPressed() {
    return this.isActionJustPressed('DASH');
  }

  readMovementIntent() {
    const modActive =
      this.isActionDown('SPECIAL_MODIFIER') ||
      this.isActionJustPressed('SPECIAL_MODIFIER');
    const suppressSpaceJump =
      modActive &&
      (this.isActionDown('SUPER_ACTION') ||
        this.isActionJustPressed('SUPER_ACTION'));
    const jumpJustPressed = !suppressSpaceJump && this.isJumpJustPressed();
    const jumpHeld = !suppressSpaceJump && this.isJumpHeld();
    return {
      horizontal: this.getHorizontalAxis(),
      vertical: 0,
      jump: jumpJustPressed || jumpHeld,
      jumpJustPressed,
      jumpHeld,
      down: this.isDownHeld(),
      dash: this.isDashPressed(),
    };
  }

  readCombatIntent(nowMs = null) {
    const now = this._resolveClockMs(nowMs);

    const lightJust = this.isActionJustPressed('ATTACK_LIGHT');
    const heavyJust = this.isActionJustPressed('ATTACK_HEAVY');
    const specialJust = this.isActionJustPressed('ATTACK_SPECIAL');
    const modJust = this.isActionJustPressed('SPECIAL_MODIFIER');
    const superKeyJust = this.isActionJustPressed('SUPER_ACTION');

    if (lightJust) this._chordStamp.light = now;
    if (heavyJust) this._chordStamp.heavy = now;
    if (specialJust) this._chordStamp.special = now;
    if (modJust) this._chordStamp.modifier = now;
    if (superKeyJust) this._chordStamp.superKey = now;

    const modDown =
      modJust ||
      this.isActionDown('SPECIAL_MODIFIER') ||
      now - this._chordStamp.modifier <= CHORD_WINDOW_MS;
    const superModDown =
      modJust ||
      this.isActionDown('SPECIAL_MODIFIER') ||
      now - this._chordStamp.modifier <= SUPER_CHORD_WINDOW_MS;
    const superKeyDown =
      superKeyJust ||
      this.isActionDown('SUPER_ACTION') ||
      now - this._chordStamp.superKey <= SUPER_CHORD_WINDOW_MS;

    const lightModChord =
      lightJust ||
      this.isActionDown('ATTACK_LIGHT') ||
      now - this._chordStamp.light <= CHORD_WINDOW_MS;
    const heavyModChord =
      heavyJust ||
      this.isActionDown('ATTACK_HEAVY') ||
      now - this._chordStamp.heavy <= CHORD_WINDOW_MS;
    const specialModChord =
      specialJust ||
      this.isActionDown('ATTACK_SPECIAL') ||
      now - this._chordStamp.special <= CHORD_WINDOW_MS;

    const anyAttackJust = lightJust || heavyJust || specialJust;
    const superChord = (modJust || superKeyJust) && superModDown && superKeyDown;
    const fallbackSuper = this.isActionJustPressed('SPECIAL_ABILITY');
    const superTrigger = superChord || fallbackSuper;

    let specialSlot = null;
    if (!superTrigger && (anyAttackJust || modJust) && modDown) {
      if (lightModChord) specialSlot = 1;
      else if (heavyModChord) specialSlot = 2;
      else if (specialModChord) specialSlot = 3;
    }

    const chordCancelledBasic = Boolean(superTrigger || specialSlot !== null);
    if (chordCancelledBasic) {
      this._resetChordStamps();
    }

    let attackType = null;
    if (!chordCancelledBasic) {
      if (lightJust) {
        attackType = ATTACK_TYPES.LIGHT;
      } else if (heavyJust) {
        attackType = ATTACK_TYPES.HEAVY;
      } else if (specialJust) {
        attackType = ATTACK_TYPES.SPECIAL;
      }
    }

    return {
      attackType,
      specialSlot,
      superTrigger,
      chordCancelledBasic,
      toggleComboGuide: this.isActionJustPressed('COMBO_GUIDE'),
      specialAbility: superTrigger,
    };
  }
}
