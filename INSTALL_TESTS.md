# Quick Start: Install Testing Dependencies

## Step 1: Install Dependencies

```bash
npm install --save-dev \
  jest@^29.7.0 \
  jest-expo@^54.0.0 \
  @testing-library/react-native@^12.4.0 \
  @testing-library/jest-native@^5.4.3 \
  @testing-library/react-hooks@^8.0.1 \
  @types/jest@^29.5.11 \
  react-test-renderer@19.1.0
```

## Step 2: Install Missing Production Dependency

```bash
npm install expo-blur
```

## Step 3: Update package.json Scripts

Add these to your `"scripts"` section:

```json
{
  "scripts": {
    "test": "jest",
    "test:watch": "jest --watch",
    "test:coverage": "jest --coverage",
    "type-check": "tsc --noEmit",
    "validate": "npm run type-check && npm run test"
  }
}
```

## Step 4: Run Tests

```bash
npm test
```

Expected output:
```
PASS  src/lib/__tests__/utils.test.ts
PASS  src/features/personal/hooks/__tests__/useTransactions.test.ts
PASS  src/features/personal/hooks/__tests__/useMonthlyTransactions.test.ts
PASS  src/features/personal/services/__tests__/transactionService.test.ts

Test Suites: 4 passed, 4 total
Tests:       43 passed, 43 total
```

## Step 5: Fix formatCurrency Export

Add this to `src/data/mockData.ts`:

```typescript
export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', { 
    style: 'currency', 
    currency: 'USD' 
  }).format(value);
}
```

## Step 6: Move Example File

```bash
mkdir -p docs/examples
mv src/components/ui/floating-button.examples.tsx docs/examples/
mv src/shared/ui/floating-button.test.tsx docs/examples/
```

## Step 7: Verify TypeScript

```bash
npm run type-check
```

Should complete with no errors.

## Troubleshooting

### "Cannot find module jest"
Run: `npm install`

### "preset jest-expo not found"
Run: `npm install --save-dev jest-expo@^54.0.0`

### Tests timeout
Increase timeout in jest.config.js:
```javascript
testTimeout: 10000
```

## Next Steps

1. Read `docs/TESTING_GUIDE.md` for detailed documentation
2. Read `docs/CODE_REVIEW_REPORT.md` for full code review
3. Address remaining TypeScript errors
4. Add accessibility labels to components

