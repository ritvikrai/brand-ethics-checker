// Background service worker for Brand Ethics Checker

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'checkBrand') {
    handleBrandCheck(request.brandName, request.apiKey)
      .then(data => sendResponse({ data }))
      .catch(error => sendResponse({ error: error.message }));
    return true; // Keep the message channel open for async response
  }
});

async function handleBrandCheck(brandName, apiKey) {
  // Query Perplexity API for each concern category
  const queries = [
    {
      key: 'lawsuits',
      query: `What lawsuits, legal issues, or litigation has the brand "${brandName}" been involved in? Focus on consumer lawsuits, class actions, regulatory fines, and legal settlements from the past 5 years. Be specific about cases and outcomes.`
    },
    {
      key: 'greenwashing',
      query: `Has "${brandName}" been accused of greenwashing or making false environmental claims? Look for misleading sustainability marketing, fake eco-certifications, or deceptive green advertising. Include any regulatory actions or consumer complaints.`
    },
    {
      key: 'supplyChain',
      query: `What supply chain violations or ethical concerns are associated with "${brandName}"? Look for labor violations, child labor, unsafe working conditions, human rights abuses, or environmental violations in their manufacturing or sourcing.`
    }
  ];

  const results = {};
  const allSources = [];

  // Process queries in parallel
  const responses = await Promise.all(
    queries.map(q => queryPerplexity(q.query, apiKey))
  );

  // Process responses
  queries.forEach((q, index) => {
    const response = responses[index];
    results[q.key] = analyzeResponse(response, q.key);
    
    if (response.citations) {
      allSources.push(...response.citations.map(url => ({ url, title: url })));
    }
  });

  // Deduplicate sources
  const uniqueSources = [...new Map(allSources.map(s => [s.url, s])).values()].slice(0, 5);

  return {
    ...results,
    sources: uniqueSources
  };
}

async function queryPerplexity(query, apiKey) {
  const response = await fetch('https://api.perplexity.ai/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'llama-3.1-sonar-small-128k-online',
      messages: [
        {
          role: 'system',
          content: `You are a research assistant analyzing corporate ethics and brand reputation. 
Provide factual, sourced information about the query. 
Be objective and cite specific incidents, dates, and outcomes when available.
If you find no significant issues, clearly state that.
Keep your response concise but informative (2-3 paragraphs max).`
        },
        {
          role: 'user',
          content: query
        }
      ],
      temperature: 0.1,
      max_tokens: 500,
      return_citations: true
    })
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error?.message || 'API request failed');
  }

  const data = await response.json();
  return {
    content: data.choices[0]?.message?.content || '',
    citations: data.citations || []
  };
}

function analyzeResponse(response, category) {
  const content = response.content.toLowerCase();
  
  // Keywords indicating severity
  const redFlags = [
    'lawsuit', 'sued', 'settlement', 'fine', 'penalty', 'violation', 'convicted',
    'child labor', 'forced labor', 'human trafficking', 'deaths', 'fatal',
    'fraud', 'criminal', 'scandal', 'investigation', 'indicted', 'guilty',
    'class action', 'billion', 'million dollar', 'significant concerns',
    'widespread', 'systematic', 'ongoing'
  ];

  const yellowFlags = [
    'allegations', 'accused', 'complaint', 'concern', 'criticism', 'questioned',
    'reported', 'claims', 'controversy', 'disputed', 'under review',
    'minor', 'isolated', 'addressed', 'improving'
  ];

  const greenIndicators = [
    'no significant', 'no major', 'no evidence', 'not found', 'clean record',
    'no lawsuits', 'no violations', 'certified', 'transparent', 'ethical',
    'no known', 'could not find', 'no documented'
  ];

  // Count flags
  let redCount = 0;
  let yellowCount = 0;
  let greenCount = 0;

  redFlags.forEach(flag => {
    if (content.includes(flag)) redCount++;
  });

  yellowFlags.forEach(flag => {
    if (content.includes(flag)) yellowCount++;
  });

  greenIndicators.forEach(indicator => {
    if (content.includes(indicator)) greenCount++;
  });

  // Determine severity
  let severity;
  if (greenCount > redCount + yellowCount || (redCount === 0 && yellowCount <= 1)) {
    severity = 'green';
  } else if (redCount >= 3 || (redCount >= 1 && yellowCount >= 2)) {
    severity = 'red';
  } else {
    severity = 'yellow';
  }

  return {
    severity,
    summary: response.content,
    redFlags: redCount,
    yellowFlags: yellowCount
  };
}
