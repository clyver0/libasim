import Phaser from 'phaser';
import { CONTROLS } from '../constants/controls.js';
import { ATTACK_TYPES } from '../data/attacks.js';

/**
 * Centraliza a leitura de comandos do teclado com base em src/constants/controls.js.
 * Retorna apenas intenções de comando, sem acoplar regras de física ou combate.
 */
export class InputController {
  constructor(scene, controlMap = CONTROLS) {
    this.scene = scene;
    this.controlMap = controlMap;
    this.keys = {};

    if (scene?.input?.keyboard) {
      this._registerKeys(scene.input.keyboard);
    }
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
    const jumpJustPressed = this.isJumpJustPressed();
    const jumpHeld = this.isJumpHeld();
    const anyAttackHeld =
      this.isActionDown('ATTACK_LIGHT') ||
      this.isActionDown('ATTACK_HEAVY') ||
      this.isActionDown('ATTACK_SPECIAL');
    return {
      horizontal: this.getHorizontalAxis(),
      vertical: 0,
      jump: jumpJustPressed || jumpHeld,
      jumpJustPressed,
      jumpHeld,
      down: this.isDownHeld(),
      dash: !anyAttackHeld && this.isDashPressed(),
    };
  }

  readCombatIntent(nowMs = null) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const chordWindowMs = 85;
    if (!this._chordStamp) {
      this._chordStamp = { light: -9999, heavy: -9999, special: -9999, dash: -9999 };
    }

    const lightJust = this.isActionJustPressed('ATTACK_LIGHT');
    const heavyJust = this.isActionJustPressed('ATTACK_HEAVY');
    const specialJust = this.isActionJustPressed('ATTACK_SPECIAL');
    const dashJust = this.isActionJustPressed('DASH');

    if (lightJust) this._chordStamp.light = now;
    if (heavyJust) this._chordStamp.heavy = now;
    if (specialJust) this._chordStamp.special = now;
    if (dashJust) this._chordStamp.dash = now;

    const lightDown = lightJust || this.isActionDown('ATTACK_LIGHT') || now - this._chordStamp.light <= chordWindowMs;
    const heavyDown = heavyJust || this.isActionDown('ATTACK_HEAVY') || now - this._chordStamp.heavy <= chordWindowMs;
    const specialDown = specialJust || this.isActionDown('ATTACK_SPECIAL') || now - this._chordStamp.special <= chordWindowMs;
    const dashDown = dashJust || this.isActionDown('DASH') || now - this._chordStamp.dash <= chordWindowMs;

    const anyAttackJust = lightJust || heavyJust || specialJust;
    const superChord = anyAttackJust && lightDown && heavyDown && specialDown;
    const fallbackSuper = this.isActionJustPressed('SPECIAL_ABILITY');
    const superTrigger = superChord || fallbackSuper;

    let specialSlot = null;
    if (!superTrigger && (anyAttackJust || dashJust) && dashDown) {
      if (lightDown) specialSlot = 1;
      else if (heavyDown) specialSlot = 2;
      else if (specialDown) specialSlot = 3;
    }

    if (superTrigger || specialSlot !== null) {
      this._chordStamp = { light: -9999, heavy: -9999, special: -9999, dash: -9999 };
    }

    let attackType = null;
    if (!superTrigger && specialSlot === null) {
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
      toggleComboGuide: this.isActionJustPressed('COMBO_GUIDE'),
      specialAbility: superTrigger,
    };
  }
}
