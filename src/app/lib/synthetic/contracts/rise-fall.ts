/**
 * @fileOverview Rise/Fall contract rules.
 * Win if the exit price is strictly higher (Rise) or lower (Fall) than the entry price.
 */

import { ContractSide, SettleInput } from "../derived-contracts";

export const RiseFallRules = {
  id: 'RISE_FALL',
  label: 'Rise / Fall',
  sides: ['RISE', 'FALL'] as ContractSide[],
  needsDigit: false,
  help: 'Predict if the exit price will be higher or lower than the entry price.',
  
  settle: ({ side, entryPrice, exitPrice }: SettleInput): boolean => {
    if (side === 'RISE') return exitPrice > entryPrice;
    if (side === 'FALL') return exitPrice < entryPrice;
    return false;
  }
};
