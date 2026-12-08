/**
 * @fileOverview Digit Matches/Differs contract rules.
 * Win if the last digit matches or differs from your prediction.
 */

import { ContractSide, SettleInput, lastDigit } from "../derived-contracts";

export const MatchesDiffersRules = {
  id: 'MATCHES_DIFFERS',
  label: 'Matches / Differs',
  sides: ['MATCHES', 'DIFFERS'] as ContractSide[],
  needsDigit: true,
  help: 'Predict if the last digit will match or differ from your target.',
  
  settle: ({ side, digit, exitPrice, pipSize }: SettleInput): boolean => {
    const d = lastDigit(exitPrice, pipSize);
    if (side === 'MATCHES') return d === digit;
    if (side === 'DIFFERS') return d !== digit;
    return false;
  }
};
