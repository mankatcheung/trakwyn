import { cloudEvent } from '@google-cloud/functions-framework';
import { handleBillingBudgetEvent } from './handler.mjs';

cloudEvent('handleBillingBudgetAlert', async (event) => {
  await handleBillingBudgetEvent(event);
});
