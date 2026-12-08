/**
 * @fileOverview Digit Over/Under contract rules.
 * Win if the last digit is strictly greater or less than your prediction.
 */

import { ContractSide, SettleInput, lastDigit } from "../derived-contracts";

export const OverUnderRules = {
  id: 'OVER_UNDER',
  label: 'Over / Under',
  sides: ['OVER', 'UNDER'] as ContractSide[],
  needsDigit: true,
  help: 'Predict if the last digit will be over or under your target.',
  
  settle: ({ side, digit, exitPrice, pipSize }: SettleInput): boolean => {
    const d = lastDigit(exitPrice, pipSize);
    if (side === 'OVER') return d > digit;
    if (side === 'UNDER') return d < digit;
    return false;
  }
};
