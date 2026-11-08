/**
 * Regression: personalApi.accounts.update must forward every editable field to
 * the service. It used to drop `isActive` (and `currency`), so toggling an
 * account's Active switch sent an empty PATCH, which matched zero rows and
 * surfaced as `ServiceError: Account "<id>" not found`.
 */
import { personalApi } from '../personalApi';

jest.mock('@/services/api', () => ({
  apiTransactionService: {},
  apiAccountService: { update: jest.fn() },
  apiCategoryService: {},
}));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { apiAccountService } = require('@/services/api');

describe('personalApi.accounts.update', () => {
  beforeEach(() => jest.clearAllMocks());

  it('forwards isActive=false when deactivating an account', async () => {
    apiAccountService.update.mockResolvedValue({ id: 'a1', isActive: false });

    await personalApi.accounts.update('a1', { isActive: false });

    expect(apiAccountService.update).toHaveBeenCalledWith(
      'a1',
      expect.objectContaining({ isActive: false })
    );
  });

  it('forwards currency', async () => {
    apiAccountService.update.mockResolvedValue({ id: 'a1' });

    await personalApi.accounts.update('a1', { currency: 'INR' });

    expect(apiAccountService.update).toHaveBeenCalledWith(
      'a1',
      expect.objectContaining({ currency: 'INR' })
    );
  });
});
