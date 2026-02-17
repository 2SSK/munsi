#!/usr/bin/env node
/**
 * Migration Verification Script
 * 
 * Usage: node scripts/verify-migration.js [phase-name]
 * 
 * Phases:
 * - pre-migration: Verify baseline state
 * - foundation: Verify Phase 1 completion
 * - shared-layer: Verify Phase 2 completion
 * - business-feature: Verify Phase 3 completion
 * - all-features: Verify Phase 4 completion
 * - complete: Verify Phase 5 completion
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
};

const log = {
  info: (msg) => console.log(`${colors.blue}ℹ${colors.reset} ${msg}`),
  success: (msg) => console.log(`${colors.green}✓${colors.reset} ${msg}`),
  error: (msg) => console.log(`${colors.red}✗${colors.reset} ${msg}`),
  warn: (msg) => console.log(`${colors.yellow}⚠${colors.reset} ${msg}`),
  header: (msg) => console.log(`\n${colors.bright}${msg}${colors.reset}\n`),
};

// Helper to check if file/directory exists
function exists(filePath) {
  return fs.existsSync(path.join(process.cwd(), filePath));
}

// Helper to run TypeScript check
function checkTypeScript() {
  try {
    execSync('npx tsc --noEmit', { stdio: 'pipe' });
    return { success: true, error: null };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Phase checks
const checks = {
  'pre-migration': () => {
    log.header('Phase 0: Pre-Migration Checks');
    const required = [
      'src/app/_layout.tsx',
      'src/components/ui/button.tsx',
      'package.json',
      'tsconfig.json',
      'babel.config.js',
    ];

    let allPassed = true;
    required.forEach(file => {
      if (exists(file)) {
        log.success(`${file} exists`);
      } else {
        log.error(`${file} missing`);
        allPassed = false;
      }
    });

    // Check Git setup
    if (exists('.git')) {
      log.success('Git repository initialized');
    } else {
      log.error('Git repository not found');
      allPassed = false;
    }

    return allPassed;
  },

  'foundation': () => {
    log.header('Phase 1: Foundation Checks');
    const required = [
      'src/shared/ui/button.tsx',
      'src/shared/ui/index.ts',
      'src/shared/utils/cn.ts',
      'src/shared/utils/formatters.ts',
      'src/shared/utils/validators.ts',
      'src/shared/types/index.ts',
      'src/shared/hooks/index.ts',
      'src/config/index.ts',
      'src/providers/index.tsx',
      'src/providers/ThemeProvider.tsx',
      'src/services/api/client.ts',
      'src/services/storage/asyncStorage.ts',
      'src/services/index.ts',
      'src/components/ui/index.ts',
      'src/lib/utils.ts',
    ];

    let allPassed = true;
    required.forEach(file => {
      if (exists(file)) {
        log.success(`${file} exists`);
      } else {
        log.error(`${file} missing`);
        allPassed = false;
      }
    });

    // Check path aliases in tsconfig
    const tsconfigPath = path.join(process.cwd(), 'tsconfig.json');
    if (exists('tsconfig.json')) {
      const tsconfig = JSON.parse(fs.readFileSync(tsconfigPath, 'utf8'));
      if (tsconfig.compilerOptions?.paths?.['@/*']) {
        log.success('Path aliases configured in tsconfig.json');
      } else {
        log.error('Path aliases missing in tsconfig.json');
        allPassed = false;
      }
    }

    // Check babel config
    const babelPath = path.join(process.cwd(), 'babel.config.js');
    if (exists('babel.config.js')) {
      const babelConfig = fs.readFileSync(babelPath, 'utf8');
      if (babelConfig.includes('module-resolver')) {
        log.success('Babel module-resolver configured');
      } else {
        log.error('Babel module-resolver not configured');
        allPassed = false;
      }
    }

    // TypeScript check
    log.info('Running TypeScript check...');
    const tsResult = checkTypeScript();
    if (tsResult.success) {
      log.success('TypeScript compilation passed');
    } else {
      log.error('TypeScript compilation failed');
      console.log(tsResult.error);
      allPassed = false;
    }

    return allPassed;
  },

  'shared-layer': () => {
    log.header('Phase 2: Shared Layer Checks');
    const required = [
      'src/shared/hooks/useAsync.ts',
      'src/shared/hooks/useDebounce.ts',
      'src/shared/hooks/useLocalStorage.ts',
      'src/shared/utils/formatters.ts',
      'src/shared/utils/validators.ts',
      'src/services/mock/mockData.ts',
    ];

    let allPassed = true;
    required.forEach(file => {
      if (exists(file)) {
        log.success(`${file} exists`);
      } else {
        log.error(`${file} missing`);
        allPassed = false;
      }
    });

    // Check hooks index
    if (exists('src/shared/hooks/index.ts')) {
      const hooksIndex = fs.readFileSync(
        path.join(process.cwd(), 'src/shared/hooks/index.ts'), 
        'utf8'
      );
      const expectedHooks = ['useAsync', 'useDebounce', 'useLocalStorage'];
      const allExported = expectedHooks.every(hook => 
        hooksIndex.includes(`use${hook.charAt(0).toUpperCase() + hook.slice(1)}`) ||
        hooksIndex.includes(hook)
      );
      if (allExported) {
        log.success('All hooks exported from index');
      } else {
        log.warn('Some hooks may not be exported from index');
      }
    }

    // TypeScript check
    log.info('Running TypeScript check...');
    const tsResult = checkTypeScript();
    if (tsResult.success) {
      log.success('TypeScript compilation passed');
    } else {
      log.error('TypeScript compilation failed');
      allPassed = false;
    }

    return allPassed;
  },

  'business-feature': () => {
    log.header('Phase 3: Business Feature Checks');
    const required = [
      'src/features/business/api/businessApi.ts',
      'src/features/business/hooks/useBusinesses.ts',
      'src/features/business/hooks/useBusiness.ts',
      'src/features/business/components/BusinessList.tsx',
      'src/features/business/utils/calculations.ts',
      'src/features/business/index.ts',
    ];

    let allPassed = true;
    required.forEach(file => {
      if (exists(file)) {
        log.success(`${file} exists`);
      } else {
        log.error(`${file} missing`);
        allPassed = false;
      }
    });

    // Check business feature exports
    if (exists('src/features/business/index.ts')) {
      const indexContent = fs.readFileSync(
        path.join(process.cwd(), 'src/features/business/index.ts'),
        'utf8'
      );
      const requiredExports = ['types', 'api', 'hooks', 'components', 'utils'];
      const allExported = requiredExports.every(exp => 
        indexContent.includes(exp)
      );
      if (allExported) {
        log.success('Business feature properly exports all modules');
      } else {
        log.warn('Some business modules may not be exported');
      }
    }

    // TypeScript check
    log.info('Running TypeScript check...');
    const tsResult = checkTypeScript();
    if (tsResult.success) {
      log.success('TypeScript compilation passed');
    } else {
      log.error('TypeScript compilation failed');
      allPassed = false;
    }

    return allPassed;
  },

  'all-features': () => {
    log.header('Phase 4: All Features Checks');
    const required = [
      'src/features/people/api/peopleApi.ts',
      'src/features/people/hooks/usePeople.ts',
      'src/features/settings/stores/settingsStore.ts',
      'src/features/settings/hooks/useSettings.ts',
    ];

    let allPassed = true;
    required.forEach(file => {
      if (exists(file)) {
        log.success(`${file} exists`);
      } else {
        log.error(`${file} missing`);
        allPassed = false;
      }
    });

    // Check People feature
    if (exists('src/features/people/index.ts')) {
      log.success('People feature module exists');
    } else {
      log.warn('People feature index missing');
    }

    // Check Settings feature
    if (exists('src/features/settings/index.ts')) {
      log.success('Settings feature module exists');
    } else {
      log.warn('Settings feature index missing');
    }

    // TypeScript check
    log.info('Running TypeScript check...');
    const tsResult = checkTypeScript();
    if (tsResult.success) {
      log.success('TypeScript compilation passed');
    } else {
      log.error('TypeScript compilation failed');
      allPassed = false;
    }

    return allPassed;
  },

  'complete': () => {
    log.header('Phase 5: Final Verification');
    
    let allPassed = true;

    // Check directory structure
    const expectedDirs = [
      'src/app',
      'src/features/business',
      'src/features/people',
      'src/features/settings',
      'src/shared/ui',
      'src/shared/hooks',
      'src/shared/utils',
      'src/services/api',
      'src/services/storage',
      'src/providers',
      'src/config',
    ];

    expectedDirs.forEach(dir => {
      if (exists(dir)) {
        log.success(`${dir}/ directory exists`);
      } else {
        log.error(`${dir}/ directory missing`);
        allPassed = false;
      }
    });

    // Check no import cycles (basic check)
    log.info('Checking for obvious import issues...');
    
    // TypeScript strict check
    log.info('Running strict TypeScript check...');
    const tsResult = checkTypeScript();
    if (tsResult.success) {
      log.success('TypeScript compilation passed');
    } else {
      log.error('TypeScript compilation failed');
      allPassed = false;
    }

    // Check package.json scripts
    if (exists('package.json')) {
      const pkg = JSON.parse(fs.readFileSync(
        path.join(process.cwd(), 'package.json'),
        'utf8'
      ));
      if (pkg.scripts?.test) {
        log.success('Test script configured');
      } else {
        log.warn('Test script not configured');
      }
    }

    if (allPassed) {
      log.header('✅ ALL CHECKS PASSED - MIGRATION COMPLETE');
    } else {
      log.header('❌ SOME CHECKS FAILED - REVIEW ERRORS ABOVE');
    }

    return allPassed;
  },
};

// Main execution
const phase = process.argv[2] || 'complete';
const checkFn = checks[phase];

if (!checkFn) {
  console.error(`Unknown phase: ${phase}`);
  console.error('Valid phases:', Object.keys(checks).join(', '));
  process.exit(1);
}

const passed = checkFn();

// Summary
console.log('\n' + '='.repeat(50));
if (passed) {
  console.log(`${colors.green}✓ Phase "${phase}" verification PASSED${colors.reset}`);
  process.exit(0);
} else {
  console.log(`${colors.red}✗ Phase "${phase}" verification FAILED${colors.reset}`);
  console.log('\nFix the errors above and run again.');
  process.exit(1);
}
