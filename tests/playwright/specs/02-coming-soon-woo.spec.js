import { test, expect } from '@playwright/test';
import {
  auth,
  newfold,
  installWooCommerce,
  removeWooCommerce,
  setComingSoonOption,
  navigateToWpAdmin,
  navigateToSettings,
  navigateToFrontend,
  verifyWooCommerceComingSoonActive,
  verifyWooCommerceComingSoonInactive,
  enableComingSoon,
  disableComingSoon,
  verifySitePreviewWarningHidden,
} from '../helpers';

// Use environment variable to resolve plugin helpers
const pluginId = process.env.PLUGIN_ID || 'bluehost';

// Cache WooCommerce support check (set in beforeAll, used in tests)
let wooSupported;
let wooSkipMessage;

test.describe('Coming Soon with WooCommerce', () => {
  test.describe.configure({ timeout: 60000 });

  // Check WooCommerce support once before all tests
  test.beforeAll(async () => {
    wooSupported = await newfold.supportsWoo();
    if (!wooSupported) {
      wooSkipMessage = await newfold.getSkipMessage('woocommerce');
    }
  });

  test.beforeEach(async ({ page }) => {
    // Login to WordPress
    await auth.loginToWordPress(page);

    // Only install WooCommerce if environment supports it
    if (wooSupported) {
      // Activate WooCommerce
      await installWooCommerce(page);

      // Set coming soon options
      await setComingSoonOption(page, true, 'mm_coming_soon');
      await setComingSoonOption(page, true, 'nfd_coming_soon');

      // Navigate to WordPress admin
      await navigateToWpAdmin(page);
    }
  });

  // Remove WooCommerce once this suite is done. In the brand-plugin CI run every
  // module's suites share one WordPress install, so leaving WooCommerce active
  // turns the site into a "store" for whatever runs next (e.g. wp-module-next-steps
  // swaps its test plan for the Store plan).
  // Teardown used to be skipped because deactivating WooCommerce fataled a
  // companion plugin and broke wp-login.php for later tests. The shared
  // plugin-level uninstallWooCommerce() now also deactivates those
  // WooCommerce-dependent plugins. Teardown is best-effort so a cleanup problem
  // never fails this suite.
  test.afterAll(async () => {
    if (!wooSupported || typeof removeWooCommerce !== 'function') {
      return;
    }
    try {
      await removeWooCommerce();
    } catch (error) {
      console.warn(`WooCommerce teardown failed: ${error.message}`);
    }
  });

  test("Replace our admin bar site status badge with WooCommerce's when active", async ({ page }) => {
    // Skip if WooCommerce is not supported in this environment
    test.skip(!wooSupported, wooSkipMessage);

    // Visit settings page
    await navigateToSettings(page, pluginId);
    // Force refresh
    await page.reload();

    // Verify WooCommerce coming soon is active
    await verifyWooCommerceComingSoonActive(page);
  });

  test('Our plugin settings should toggle WooCommerce admin bar badge', async ({ page }) => {
    // Skip if WooCommerce is not supported in this environment
    test.skip(!wooSupported, wooSkipMessage);

    // Disable coming soon via dashboard widget
    await disableComingSoon(page);

    // WooCommerce badge should now show "Live"
    await verifyWooCommerceComingSoonInactive(page);

    // Re-enable coming soon via dashboard widget
    await enableComingSoon(page);

    // WooCommerce badge should now show "Coming soon"
    const comingSoonBadge = page.locator('#wp-toolbar .woocommerce-site-status-badge-coming-soon a.ab-item');
    await expect(comingSoonBadge).toBeVisible();
    await expect(comingSoonBadge).toContainText('Coming soon');
  });

  test('Hide our site preview notice when WooCommerce is active', async ({ page }) => {
    // Skip if WooCommerce is not supported in this environment
    test.skip(!wooSupported, wooSkipMessage);

    // Visit settings page
    await navigateToSettings(page, pluginId);

    // Visit frontend
    await navigateToFrontend(page);
    
    // Verify site preview warning is hidden
    await verifySitePreviewWarningHidden(page);
  });
});
