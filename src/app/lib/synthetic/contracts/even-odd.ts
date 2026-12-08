/**
 * @fileOverview Digit Even/Odd contract rules.
 * Win if the last digit of the last tick is even (0,2,4,6,8) or odd (1,3,5,7,9).
 */

import { ContractSide, SettleInput, lastDigit } from "../derived-contracts";

export const EvenOddRules = {
  id: 'EVEN_ODD',
  label: 'Even / Odd',
  sides: ['EVEN', 'ODD'] as ContractSide[],
  needsDigit: false,
  help: 'Predict if the last digit of the last tick will be even or odd.',
  
  settle: ({ side, exitPrice, pipSize }: SettleInput): boolean => {
    const d = lastDigit(exitPrice, pipSize);
    if (side === 'EVEN') return d % 2 === 0;
    if (side === 'ODD') return d % 2 !== 0;
    return false;
  }
};
