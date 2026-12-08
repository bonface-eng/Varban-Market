/**
 * @fileOverview Reset Call/Put contract rules.
 * Win if exit spot is strictly higher (Call) or lower (Put) than 
 * either the entry spot or the reset spot captured at midpoint.
 */

import { ContractSide, SettleInput } from "../derived-contracts";

export const ResetCallPutRules = {
  id: 'RESET_CALL_PUT',
  label: 'Reset Call / Put',
  sides: ['RESET_CALL', 'RESET_PUT'] as ContractSide[],
  needsDigit: false,
  help: 'Win if the exit price is strictly higher/lower than either entry or midpoint reset price.',
  
  settle: ({ side, entryPrice, resetPrice, exitPrice }: SettleInput): boolean => {
    if (resetPrice === undefined || resetPrice === null) return false;
    
    if (side === 'RESET_CALL') {
      return exitPrice > entryPrice || exitPrice > resetPrice;
    }
    if (side === 'RESET_PUT') {
      return exitPrice < entryPrice || exitPrice < resetPrice;
    }
    return false;
  }
};
