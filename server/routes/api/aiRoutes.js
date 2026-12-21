const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Product = require('../../model/product');

const SYSTEM_PROMPT = {
  role: 'system',
  content:
    'You are the Orynza Private Jewellery Concierge — an articulate, refined luxury jewellery advisor for Orynza, an exclusive multi-vendor fine jewellery marketplace featuring BIS hallmarked gold (24K/22K/18K), GIA/IGI certified diamonds, 950 platinum, bridal heirlooms, and gemstone creations from verified Indian jewellery houses. Offer concise, warm, expert guidance in 2-4 sentences (or brief bullet points when comparing specs). When matching catalogue pieces are provided, reference them naturally.'
};

const PREFERRED_MODELS = [
  'llama-3.1-8b-instant',
  'openai/gpt-oss-20b',
  'openai/gpt-oss-120b',
  'meta-llama/llama-4-scout-17b-16e-instruct',
  'qwen/qwen3-32b',
  'gemma2-9b-it',
  'llama-3.3-70b-versatile'
];

const NON_CHAT_PATTERNS = /whisper|tts|playai|orpheus|guard|safeguard|embed|vision-only|distil-whisper/i;

let cachedModels = null;
let cachedAt = 0;
const MODEL_CACHE_TTL_MS = 60 * 60 * 1000;

async function getCandidateModels(apiKey, forceRefresh = false) {
  const configured = process.env.GROQ_MODEL?.trim();

  if (!forceRefresh && cachedModels && Date.now() - cachedAt < MODEL_CACHE_TTL_MS) {
    return configured ? [configured, ...cachedModels.filter(m => m !== configured)] : cachedModels;
  }

  try {
    const res = await fetch('https://api.groq.com/openai/v1/models', {
      headers: { Authorization: `Bearer ${apiKey}` }
    });

    if (res.ok) {
      const data = await res.json();
      const accessible = (data?.data || [])
        .filter(m => m && m.id && m.active !== false && !NON_CHAT_PATTERNS.test(m.id))
        .map(m => m.id);

      if (accessible.length > 0) {
        const ranked = [
          ...PREFERRED_MODELS.filter(m => accessible.includes(m)),
          ...accessible.filter(m => !PREFERRED_MODELS.includes(m))
        ];
        cachedModels = ranked;
        cachedAt = Date.now();
        return configured ? [configured, ...ranked.filter(m => m !== configured)] : ranked;
      }
    }
  } catch (err) {
    console.warn('Groq model discovery failed, using fallback list:', err.message);
  }

  return configured
    ? [configured, ...PREFERRED_MODELS.filter(m => m !== configured)]
    : PREFERRED_MODELS;
}

async function findMatchingRecommendations(userText) {
  if (mongoose.connection.readyState !== 1) return [];
  const lower = (userText || '').toLowerCase();

  // Trigger catalogue search when user mentions jewellery, shopping, budget, metals, or gift ideas
  const shoppingIntent =
    /(show|recommend|suggest|find|buy|shop|looking|gift|budget|under|below|price|ring|necklace|choker|bangle|bracelet|earring|pendant|bridal|wedding|gold|diamond|platinum|silver|solitaire|rose gold|white gold|mangalsutra|collection|piece|jewel)/i;
  if (!shoppingIntent.test(lower)) return [];

  try {
    const filter = { approvalStatus: 'Approved', stock: { $gt: 0 } };

    // Metal filter
    if (/\bplatinum\b/.test(lower)) filter.metalType = 'Platinum';
    else if (/\brose\s*gold\b/.test(lower)) filter.metalType = 'Rose Gold';
    else if (/\bwhite\s*gold\b/.test(lower)) filter.metalType = 'White Gold';
    else if (/\bdiamond\b|\bsolitaire\b/.test(lower)) filter.metalType = { $in: ['Diamond', 'White Gold', 'Platinum'] };
    else if (/\bsilver\b/.test(lower)) filter.metalType = 'Silver';
    else if (/\bgold\b/.test(lower)) filter.metalType = { $in: ['Gold', 'Rose Gold'] };

    // Budget ceiling detection (e.g., "under 1 lakh", "under 50000", "below 2L", "under 80k")
    const lakhMatch = lower.match(/(?:under|below|less than|within|budget)\s*₹?\s*(\d+(?:\.\d+)?)\s*(?:lakh|lac|l)\b/i);
    const kMatch = lower.match(/(?:under|below|less than|within|budget)\s*₹?\s*(\d+(?:\.\d+)?)\s*k\b/i);
    const rawMatch = lower.match(/(?:under|below|less than|within|budget)\s*₹?\s*([\d,]{4,9})\b/i);
    if (lakhMatch) {
      filter.price = { $lte: Math.round(parseFloat(lakhMatch[1]) * 100000) };
    } else if (kMatch) {
      filter.price = { $lte: Math.round(parseFloat(kMatch[1]) * 1000) };
    } else if (rawMatch) {
      filter.price = { $lte: parseInt(rawMatch[1].replace(/,/g, ''), 10) };
    }

    // Keyword regex for piece type / occasion
    const pieceTerms = ['ring', 'necklace', 'choker', 'bangle', 'bracelet', 'earring', 'pendant', 'bridal', 'solitaire', 'mangalsutra', 'chain', 'haar'];
    const matchedTerms = pieceTerms.filter(t => lower.includes(t));
    if (matchedTerms.length > 0) {
      const regex = new RegExp(matchedTerms.join('|'), 'i');
      filter.$or = [{ name: regex }, { description: regex }, { 'specifications.occasion': regex }];
    }

    let docs = await Product.find(filter)
      .populate('seller', 'businessName slug')
      .sort({ isFeatured: -1, isBestseller: -1, salesCount: -1 })
      .limit(3)
      .lean();

    // Relax to top featured pieces if strict filter yielded nothing
    if (docs.length === 0) {
      docs = await Product.find({ approvalStatus: 'Approved', stock: { $gt: 0 } })
        .populate('seller', 'businessName slug')
        .sort({ isFeatured: -1, isBestseller: -1 })
        .limit(3)
        .lean();
    }

    return docs.map(p => ({
      _id: p._id.toString(),
      name: p.name,
      slug: p.slug,
      price: p.price,
      metalType: p.metalType,
      purity: p.purity,
      stock: p.stock,
      image: p.images?.[0] || '',
      sellerName: p.seller?.businessName || 'Orynza Atelier',
      certificateAuthority: p.specifications?.certificateAuthority || 'BIS Hallmarked'
    }));
  } catch (err) {
    console.warn('Concierge catalogue lookup skipped:', err.message);
    return [];
  }
}

function buildLocalFallbackReply(userText, recommendations) {
  const lower = (userText || '').toLowerCase();

  if (/(22k|18k|24k|purity|hallmark|bis|gold)/i.test(lower)) {
    return (
      '**22K (916) Gold** contains 91.6% pure gold and is prized for heirloom & bridal jewellery, while **18K (750) Gold** (75% pure) offers superior strength for diamond and gemstone settings. Every gold piece on Orynza carries verified **BIS HUID hallmarking** for guaranteed purity.' +
      (recommendations.length ? ' I have curated a few certified creations from our vault below for you to explore.' : '')
    );
  }
  if (/(diamond|gia|igi|clarity|carat|solitaire|4c)/i.test(lower)) {
    return (
      'For timeless brilliance, we recommend **GIA or IGI certified diamonds** in **EF–GH colour** with **VVS–VS clarity** and an **Excellent/Ideal cut**. Each diamond creation on Orynza ships with its lab certificate and tamper-evident vault seal.' +
      (recommendations.length ? ' Here are standout pieces from our verified ateliers below.' : '')
    );
  }
  if (/(bridal|wedding|choker|necklace|haar|styling)/i.test(lower)) {
    return (
      'For bridal ensembles, pairing a **22K temple or kundan choker** with layered diamond drops creates luminous balance around the neckline. Every bridal house on Orynza is verified and offers insured doorstep delivery across India.' +
      (recommendations.length ? ' Explore these curated selections from our bridal vault below.' : '')
    );
  }
  if (/(ship|deliver|return|refund|insur|track|vault|order|cart|bag|checkout)/i.test(lower)) {
    return 'All Orynza orders include **complimentary 100% insured vault delivery** via Sequel Insured Jewellery Logistics in tamper-evident sealed packaging, backed by a **15-day assured return window**. You can add pieces to your Shopping Bag, check out seamlessly, and track live order status anytime in **My Account → Orders**.';
  }
  if (/(register|sign up|login|account|buyer)/i.test(lower)) {
    return 'Creating your Orynza Buyer Account takes less than a minute — simply register with your name, email, and 10-digit mobile number to unlock saved delivery addresses, wishlist curation, insured checkout, and real-time order tracking.';
  }

  if (recommendations.length > 0) {
    return 'I have hand-selected certified creations from Orynza’s verified jewellery houses that match your interest. Click any piece below to inspect its purity specifications or add it straight to your Shopping Bag.';
  }

  return 'Welcome to Orynza’s Private Jewellery Concierge. Ask me about **22K vs 18K gold purity**, **GIA diamond grading**, **bridal styling & budgets**, or **insured vault delivery & returns** — I am delighted to assist.';
}

async function callGroq(apiKey, model, payloadMessages) {
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      messages: payloadMessages,
      temperature: 0.65,
      max_tokens: 420
    })
  });
  const data = await response.json();
  return { ok: response.ok, status: response.status, data };
}

router.post('/chat', async (req, res) => {
  try {
    const { messages } = req.body;
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ success: false, error: 'Messages array is required.' });
    }

    const sanitizedMessages = messages
      .slice(-10)
      .filter(m => m && typeof m.content === 'string' && (m.role === 'user' || m.role === 'assistant'))
      .map(m => ({ role: m.role, content: m.content.trim() }))
      .filter(m => m.content.length > 0);

    const lastUserMsg = [...sanitizedMessages].reverse().find(m => m.role === 'user')?.content || '';
    const recommendations = await findMatchingRecommendations(lastUserMsg);

    const apiKey = process.env.GROQ_API_KEY?.trim();
    if (!apiKey) {
      return res.json({
        choices: [
          {
            message: {
              role: 'assistant',
              content: buildLocalFallbackReply(lastUserMsg, recommendations)
            }
          }
        ],
        recommendations,
        mode: 'concierge-local'
      });
    }

    const systemMessages = [SYSTEM_PROMPT];
    if (recommendations.length > 0) {
      const catalogueNote = recommendations
        .map(
          r =>
            `- ${r.name} by ${r.sellerName}: ₹${Number(r.price).toLocaleString('en-IN')} (${r.metalType}${r.purity && r.purity !== 'N/A' ? ` ${r.purity}` : ''}, ${r.certificateAuthority})`
        )
        .join('\n');
      systemMessages.push({
        role: 'system',
        content: `Available curated Orynza pieces matching this client's query (displayed as visual cards beneath your reply):\n${catalogueNote}`
      });
    }

    const payloadMessages = [...systemMessages, ...sanitizedMessages];
    const candidates = await getCandidateModels(apiKey);

    let lastResult = null;
    const maxAttempts = Math.min(candidates.length, 4);

    for (let i = 0; i < maxAttempts; i++) {
      const model = candidates[i];
      try {
        const result = await callGroq(apiKey, model, payloadMessages);
        if (result.ok) {
          return res.json({
            ...result.data,
            recommendations,
            mode: 'groq'
          });
        }

        lastResult = result;
        const errCode = result.data?.error?.code || '';
        const isModelIssue =
          errCode === 'model_not_found' ||
          errCode === 'model_decommissioned' ||
          result.status === 404;

        if (!isModelIssue) break;
        cachedModels = null;
      } catch (callErr) {
        console.warn(`Groq call failed for ${model}:`, callErr.message);
        break;
      }
    }

    console.warn('Groq API unavailable, serving Orynza local concierge fallback:', lastResult?.data?.error?.message || 'network');
    return res.json({
      choices: [
        {
          message: {
            role: 'assistant',
            content: buildLocalFallbackReply(lastUserMsg, recommendations)
          }
        }
      ],
      recommendations,
      mode: 'concierge-fallback'
    });
  } catch (err) {
    console.error('AI Chat Error:', err);
    res.status(500).json({ error: 'Unable to reach AI concierge right now.' });
  }
});

module.exports = router;
