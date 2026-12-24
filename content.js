// Content script for Brand Ethics Checker
// This script runs on all pages and can be used to extract brand information

(function() {
  // Listen for messages from the popup
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'extractBrand') {
      const brand = extractBrandInfo();
      sendResponse({ brand });
    }
    return true;
  });

  function extractBrandInfo() {
    const extractors = [
      extractFromMetaTags,
      extractFromSchemaOrg,
      extractFromAmazon,
      extractFromEbay,
      extractFromWalmart,
      extractFromTarget,
      extractFromGenericEcommerce,
      extractFromURL
    ];

    for (const extractor of extractors) {
      try {
        const result = extractor();
        if (result && isValidBrandName(result)) {
          return cleanBrandName(result);
        }
      } catch (e) {
        console.debug('Brand extraction failed:', e);
      }
    }

    return null;
  }

  function extractFromMetaTags() {
    const selectors = [
      'meta[property="og:site_name"]',
      'meta[property="og:brand"]',
      'meta[name="brand"]',
      'meta[name="author"]',
      'meta[property="product:brand"]'
    ];

    for (const selector of selectors) {
      const el = document.querySelector(selector);
      if (el?.content) return el.content;
    }
    return null;
  }

  function extractFromSchemaOrg() {
    const scripts = document.querySelectorAll('script[type="application/ld+json"]');
    
    for (const script of scripts) {
      try {
        const data = JSON.parse(script.textContent);
        const items = Array.isArray(data) ? data : [data];
        
        for (const item of items) {
          if (item.brand?.name) return item.brand.name;
          if (item.brand && typeof item.brand === 'string') return item.brand;
          if (item.manufacturer?.name) return item.manufacturer.name;
          if (item.seller?.name) return item.seller.name;
          if (item['@type'] === 'Product' && item.brand) {
            return typeof item.brand === 'object' ? item.brand.name : item.brand;
          }
        }
      } catch (e) {}
    }
    return null;
  }

  function extractFromAmazon() {
    if (!window.location.hostname.includes('amazon')) return null;
    
    const byline = document.querySelector('#bylineInfo, a#bylineInfo, #brand');
    if (byline) {
      let text = byline.textContent.trim();
      text = text.replace(/^(Visit the |Brand: |by )/i, '');
      text = text.replace(/ Store$/i, '');
      return text;
    }
    
    const brandRow = document.querySelector('tr.po-brand td.po-break-word');
    if (brandRow) return brandRow.textContent.trim();
    
    return null;
  }

  function extractFromEbay() {
    if (!window.location.hostname.includes('ebay')) return null;
    
    const brandEl = document.querySelector('[itemprop="brand"] [itemprop="name"]');
    if (brandEl) return brandEl.textContent.trim();
    
    const labelEl = Array.from(document.querySelectorAll('.ux-labels-values__labels'))
      .find(el => el.textContent.includes('Brand'));
    if (labelEl) {
      const specBrand = labelEl.nextElementSibling;
      if (specBrand && specBrand.classList.contains('ux-labels-values__values')) {
        return specBrand.textContent.trim();
      }
    }

    return null;
  }

  function extractFromWalmart() {
    if (!window.location.hostname.includes('walmart')) return null;
    
    const brandLink = document.querySelector('[data-testid="product-brand-link"]');
    if (brandLink) return brandLink.textContent.trim();
    
    const breadcrumb = document.querySelector('[data-testid="brand-breadcrumb"]');
    if (breadcrumb) return breadcrumb.textContent.trim();
    
    return null;
  }

  function extractFromTarget() {
    if (!window.location.hostname.includes('target')) return null;
    
    const brandEl = document.querySelector('[data-test="product-brand-link"]');
    if (brandEl) return brandEl.textContent.trim();
    
    return null;
  }

  function extractFromGenericEcommerce() {
    const selectors = [
      '[data-brand]',
      '[class*="brand-name"]',
      '[class*="product-brand"]',
      '[class*="manufacturer"]',
      '.brand',
      '#brand',
      '[itemprop="brand"]'
    ];

    for (const selector of selectors) {
      const el = document.querySelector(selector);
      if (el) {
        const text = el.dataset?.brand || el.textContent?.trim();
        if (text) return text;
      }
    }
    return null;
  }

  function extractFromURL() {
    const url = window.location.href;
    
    // Common URL patterns
    const patterns = [
      /\/brand\/([^\/\?]+)/i,
      /\/brands\/([^\/\?]+)/i,
      /\/shop\/([^\/\?]+)/i,
      /\/store\/([^\/\?]+)/i,
      /brand=([^&]+)/i
    ];

    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match) {
        return decodeURIComponent(match[1]).replace(/-/g, ' ');
      }
    }

    return null;
  }

  function isValidBrandName(name) {
    if (!name || typeof name !== 'string') return false;
    if (name.length < 2 || name.length > 50) return false;
    if (/^\d+$/.test(name)) return false; // Pure numbers
    if (/^(http|www\.|javascript)/i.test(name)) return false;
    return true;
  }

  function cleanBrandName(name) {
    return name
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/[™®©]/g, '')
      .replace(/\s*(Inc\.|LLC|Ltd\.?|Corp\.?|Co\.?)$/i, '')
      .trim();
  }
})();
