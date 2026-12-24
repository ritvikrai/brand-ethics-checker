document.addEventListener('DOMContentLoaded', async () => {
  const apiKeyInput = document.getElementById('api-key');
  const saveKeyBtn = document.getElementById('save-key');
  const brandNameInput = document.getElementById('brand-name');
  const detectBrandBtn = document.getElementById('detect-brand');
  const checkBrandBtn = document.getElementById('check-brand');
  const loadingEl = document.getElementById('loading');
  const resultsEl = document.getElementById('results');
  const errorEl = document.getElementById('error');
  const errorMessage = document.getElementById('error-message');

  // Load saved API key
  const { apiKey } = await chrome.storage.local.get('apiKey');
  if (apiKey) {
    apiKeyInput.value = apiKey;
  }

  // Save API key
  saveKeyBtn.addEventListener('click', async () => {
    const key = apiKeyInput.value.trim();
    if (key) {
      await chrome.storage.local.set({ apiKey: key });
      showNotification('API key saved!');
    }
  });

  // Auto-detect brand from current page
  detectBrandBtn.addEventListener('click', async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        function: extractBrandFromPage
      });

      if (results && results[0] && results[0].result) {
        brandNameInput.value = results[0].result;
      } else {
        showError('Could not detect brand. Please enter manually.');
      }
    } catch (err) {
      showError('Could not access page. Please enter brand manually.');
    }
  });

  // Check brand ethics
  checkBrandBtn.addEventListener('click', async () => {
    const brandName = brandNameInput.value.trim();
    const apiKey = apiKeyInput.value.trim();

    if (!apiKey) {
      showError('Please enter your Perplexity API key.');
      return;
    }

    if (!brandName) {
      showError('Please enter a brand name.');
      return;
    }

    await checkBrandEthics(brandName, apiKey);
  });

  async function checkBrandEthics(brandName, apiKey) {
    showLoading();
    hideError();
    hideResults();

    try {
      const response = await chrome.runtime.sendMessage({
        action: 'checkBrand',
        brandName,
        apiKey
      });

      if (response.error) {
        showError(response.error);
        return;
      }

      displayResults(response.data, brandName);
    } catch (err) {
      showError('Failed to check brand. Please try again.');
      console.error(err);
    } finally {
      hideLoading();
    }
  }

  function displayResults(data, brandName) {
    resultsEl.classList.remove('hidden');

    // Calculate overall score
    const scores = {
      lawsuits: data.lawsuits?.severity || 'green',
      greenwashing: data.greenwashing?.severity || 'green',
      supplyChain: data.supplyChain?.severity || 'green'
    };

    const severityOrder = { red: 3, yellow: 2, green: 1 };
    const maxSeverity = Object.values(scores).reduce((max, s) => 
      severityOrder[s] > severityOrder[max] ? s : max, 'green'
    );

    // Set overall badge
    const badgeEl = document.getElementById('overall-badge');
    const badgeIcon = document.getElementById('badge-icon');
    const badgeText = document.getElementById('badge-text');

    badgeEl.className = `badge ${maxSeverity}`;
    
    if (maxSeverity === 'green') {
      badgeIcon.textContent = '✓';
      badgeText.textContent = 'Low Risk';
    } else if (maxSeverity === 'yellow') {
      badgeIcon.textContent = '⚠';
      badgeText.textContent = 'Moderate Risk';
    } else {
      badgeIcon.textContent = '✕';
      badgeText.textContent = 'High Risk';
    }

    // Set category results
    setCategoryResult('lawsuits', data.lawsuits);
    setCategoryResult('greenwashing', data.greenwashing);
    setCategoryResult('supply-chain', data.supplyChain);

    renderSources(data.sources);
  }

  // Rebuild the sources list on every result so a later search with no
  // citations cannot keep the previous search's links on screen.
  function renderSources(sources) {
    const sourcesEl = document.getElementById('sources');
    const sourcesList = document.getElementById('sources-list');
    const safeSources = (Array.isArray(sources) ? sources : []).filter(isRenderableSource);

    sourcesList.replaceChildren();

    if (safeSources.length === 0) {
      sourcesEl.classList.add('hidden');
      return;
    }

    sourcesEl.classList.remove('hidden');

    for (const source of safeSources) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = source.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = source.title || source.url;
      item.appendChild(link);
      sourcesList.appendChild(item);
    }
  }

  function isRenderableSource(source) {
    if (!source || typeof source.url !== 'string') {
      return false;
    }

    try {
      const parsed = new URL(source.url);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  function setCategoryResult(categoryId, data) {
    const badge = document.getElementById(`${categoryId}-badge`);
    const content = document.getElementById(`${categoryId}-content`);

    const severity = data?.severity || 'green';
    badge.className = `category-badge ${severity}`;
    
    if (severity === 'green') {
      badge.textContent = 'Clear';
    } else if (severity === 'yellow') {
      badge.textContent = 'Concerns';
    } else {
      badge.textContent = 'Issues Found';
    }

    content.textContent = data?.summary || 'No significant issues found.';
  }

  function showLoading() {
    loadingEl.classList.remove('hidden');
  }

  function hideLoading() {
    loadingEl.classList.add('hidden');
  }

  function showResults() {
    resultsEl.classList.remove('hidden');
  }

  function hideResults() {
    resultsEl.classList.add('hidden');
  }

  function showError(message) {
    errorEl.classList.remove('hidden');
    errorMessage.textContent = message;
  }

  function hideError() {
    errorEl.classList.add('hidden');
  }

  function showNotification(message) {
    // Simple notification
    const btn = saveKeyBtn;
    const originalText = btn.textContent;
    btn.textContent = message;
    btn.disabled = true;
    setTimeout(() => {
      btn.textContent = originalText;
      btn.disabled = false;
    }, 2000);
  }
});

// Function to extract brand from page (injected into content)
function extractBrandFromPage() {
  // Try various methods to extract brand name
  const strategies = [
    // Meta tags
    () => document.querySelector('meta[property="og:site_name"]')?.content,
    () => document.querySelector('meta[name="author"]')?.content,
    () => document.querySelector('meta[property="og:brand"]')?.content,
    
    // Schema.org data
    () => {
      const schema = document.querySelector('script[type="application/ld+json"]');
      if (schema) {
        try {
          const data = JSON.parse(schema.textContent);
          return data.brand?.name || data.manufacturer?.name || data.seller?.name;
        } catch (e) {}
      }
    },
    
    // Common e-commerce patterns
    () => document.querySelector('[data-brand]')?.dataset.brand,
    () => document.querySelector('.brand-name, .product-brand, [class*="brand"]')?.textContent?.trim(),
    
    // Amazon specific
    () => document.querySelector('#bylineInfo')?.textContent?.replace(/^(Visit the |Brand: )/, '').trim(),
    () => document.querySelector('a#bylineInfo')?.textContent?.replace(/^(Visit the |Brand: )/, '').trim(),
    
    // URL-based extraction for known sites
    () => {
      const url = window.location.href;
      // Extract from URL patterns like /brand/name or brand.com
      const brandMatch = url.match(/\/(?:brand|brands|shop|store)\/([^\/\?]+)/i);
      if (brandMatch) return decodeURIComponent(brandMatch[1]).replace(/-/g, ' ');
    },
    
    // Domain name as fallback
    () => {
      const hostname = window.location.hostname;
      const parts = hostname.replace('www.', '').split('.');
      if (parts.length >= 2 && !['com', 'org', 'net', 'co', 'io'].includes(parts[0])) {
        return parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
      }
    }
  ];

  for (const strategy of strategies) {
    try {
      const result = strategy();
      if (result && result.length > 1 && result.length < 50) {
        return result.trim();
      }
    } catch (e) {}
  }

  return null;
}
