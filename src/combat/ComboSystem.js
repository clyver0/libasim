import { COMBAT } from '../constants/combat.js';
import { COMBOS, getBasicAttack } from '../data/attacks.js';

/**
 * Gerencia o histórico de comandos de ataque dentro da janela de combo
 * e reconhece sequências válidas, incluindo:
 *  - Exclusividade por personagem (`combo.characterId`)
 *  - Sobreposição de prefixos (mantém a sequência aberta quando um combo
 *    concluído também é prefixo de uma sequência mais longa, ex.: Z->X->C
 *    dentro de Six or Seven: Z->X->C->Z->X->C->Z).
 */
export class ComboSystem {
  constructor(
    combos = COMBOS,
    comboWindowMs = COMBAT.COMBO_WINDOW_MS,
    { characterId = null } = {}
  ) {
    this.combos = combos;
    this.comboWindowMs = comboWindowMs;
    this.characterId = characterId;
    this.sequence = [];
    this.lastInputTime = null;
  }

  setCharacterId(characterId) {
    this.characterId = characterId ?? null;
  }

  reset() {
    this.sequence = [];
    this.lastInputTime = null;
  }

  isWindowActive(currentTime) {
    if (this.lastInputTime === null) return false;
    return currentTime - this.lastInputTime <= this.comboWindowMs;
  }

  _getAvailableCombos(characterId = this.characterId) {
    if (!characterId) return this.combos;
    return this.combos.filter(
      (combo) => !combo.characterId || combo.characterId === characterId
    );
  }

  _matchesExact(seq, comboSeq) {
    if (seq.length !== comboSeq.length) return false;
    return seq.every((cmd, idx) => cmd === comboSeq[idx]);
  }

  _isPrefixOfAnyCombo(seq, combos, { strict = false } = {}) {
    return combos.some((combo) => {
      if (strict ? seq.length >= combo.sequence.length : seq.length > combo.sequence.length) {
        return false;
      }
      return seq.every((cmd, idx) => cmd === combo.sequence[idx]);
    });
  }

  /**
   * Registra um comando considerando o momento exato em que foi inserido (`inputTime`).
   * Retorna o ataque a ser executado (combo finalizado ou golpe individual).
   */
  registerCommand(attackType, inputTime, { characterId = this.characterId } = {}) {
    const basicAttack = getBasicAttack(attackType);
    if (!basicAttack) {
      return null;
    }

    const availableCombos = this._getAvailableCombos(characterId);

    if (!this.isWindowActive(inputTime)) {
      this.sequence = [];
    }

    const candidate = [...this.sequence, attackType];

    // 1. Verifica se a sequência candidata fecha exatamente um combo disponível
    const exactMatches = availableCombos.filter((combo) =>
      this._matchesExact(candidate, combo.sequence)
    );
    if (exactMatches.length > 0) {
      // Prioriza sequência mais longa (desempate por exclusividade de personagem)
      exactMatches.sort((a, b) => {
        if (b.sequence.length !== a.sequence.length) {
          return b.sequence.length - a.sequence.length;
        }
        return (b.characterId ? 1 : 0) - (a.characterId ? 1 : 0);
      });
      const matchedCombo = exactMatches[0];

      // Se a sequência também é prefixo estrito de um combo mais longo (ex.: Z->X->C em Six or Seven),
      // mantém o histórico aberto na janela para permitir estender até o combo maior!
      if (this._isPrefixOfAnyCombo(candidate, availableCombos, { strict: true })) {
        this.sequence = candidate;
        this.lastInputTime = inputTime;
      } else {
        this.reset();
      }
      return matchedCombo;
    }

    // 2. Se for prefixo válido de algum combo disponível, mantém a sequência aberta
    if (this._isPrefixOfAnyCombo(candidate, availableCombos)) {
      this.sequence = candidate;
      this.lastInputTime = inputTime;
      return basicAttack;
    }

    // 3. Sequência inválida: descarta histórico anterior e inicia nova com o comando atual
    const singleCandidate = [attackType];
    const singleMatchedCombo = availableCombos.find((combo) =>
      this._matchesExact(singleCandidate, combo.sequence)
    );
    if (singleMatchedCombo) {
      if (this._isPrefixOfAnyCombo(singleCandidate, availableCombos, { strict: true })) {
        this.sequence = singleCandidate;
        this.lastInputTime = inputTime;
      } else {
        this.reset();
      }
      return singleMatchedCombo;
    }

    if (this._isPrefixOfAnyCombo(singleCandidate, availableCombos)) {
      this.sequence = singleCandidate;
      this.lastInputTime = inputTime;
    } else {
      this.reset();
    }

    return basicAttack;
  }

  getCurrentSequence() {
    return [...this.sequence];
  }
}
