import { useState, useRef, useCallback, useEffect } from "react";
import ReactDOM from "react-dom";
import { PALETTE_SECTIONS } from "./utils/blockDefaults";
import { setNewBlockDragData } from "./utils/dragPayload";
import styles from "./EmailBuilder.module.css";

/* ─── Icônes existantes (inchangées) ─── */
const BLOCK_ICONS = {
  "columns-1-col": "☐",
  "columns-2-50-50": "▥",
  "columns-2-60-40": "◧",
  "columns-2-40-60": "◨",
  "columns-2-70-30": "◧",
  "columns-2-30-70": "◨",
  "columns-3-33-33-33": "⊞",
  "columns-4-25-25-25-25": "⊞",
  text: "¶",
  image: "🖼",
  button: "▣",
  divider: "—",
  spacer: "↕",
  imageText: "◫",
  productGrid: "🛍",
  header: "⊡",
  hero: "⛶",
  social: "◉",
  footer: "▤",
  menu: "☰",
  video: "▶",
  countdown: "⏱",
  testimonial: "❝",
  html: "</>",
};

const getIcon = (item) => {
  if (item.variant)
    return BLOCK_ICONS[`${item.type}-${item.variant}`] || BLOCK_ICONS[item.type] || "◻";
  return BLOCK_ICONS[item.type] || "◻";
};

const PERSONALIZATION_VARIABLES = [
  { value: "{{prenom}}", label: "First Name" },
  { value: "{{nom}}", label: "Last Name" },
  { value: "{{email}}", label: "Email" },
  { value: "{{nom_complet}}", label: "Full Name" },
];

/* ─────────────────────────────────────────────────────────────
   DONNÉES D'APERÇU : description + usage + SVG pour chaque bloc
   ───────────────────────────────────────────────────────────── */
const BLOCK_PREVIEWS = {
  /* ── STRUCTURE ── */
  "columns-1-col": {
    title: "1 Column — Full Width",
    description:
      "A single area that spans the full email width (600px). Ideal for a focused, readable message.",
    tip: "Best for: a text paragraph, banner image or strong headline.",
    svg: `<svg viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#f0f6ff" stroke="#bfdbfe" stroke-width="1.5"/>
      <rect x="14" y="14" width="192" height="52" rx="6" fill="#dbeafe" stroke="#93c5fd" stroke-width="1" stroke-dasharray="4 3"/>
      <text x="110" y="43" text-anchor="middle" font-family="Manrope,sans-serif" font-size="11" font-weight="700" fill="#3b82f6">Contenu pleine largeur</text>
    </svg>`,
  },
  "columns-2-50-50": {
    title: "2 Columns — 50 / 50",
    description:
      "Splits the email into two equal side-by-side areas. Each column can contain text, an image or a button.",
    tip: "Best for: comparing two products, showing before/after content or presenting two offers.",
    svg: `<svg viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#f0f6ff" stroke="#bfdbfe" stroke-width="1.5"/>
      <rect x="14" y="14" width="92" height="52" rx="6" fill="#dbeafe" stroke="#93c5fd" stroke-width="1" stroke-dasharray="4 3"/>
      <rect x="114" y="14" width="92" height="52" rx="6" fill="#dbeafe" stroke="#93c5fd" stroke-width="1" stroke-dasharray="4 3"/>
      <text x="60" y="43" text-anchor="middle" font-family="Manrope,sans-serif" font-size="9" fill="#3b82f6" font-weight="700">50%</text>
      <text x="160" y="43" text-anchor="middle" font-family="Manrope,sans-serif" font-size="9" fill="#3b82f6" font-weight="700">50%</text>
    </svg>`,
  },
  "columns-3-33-33-33": {
    title: "3 Columns — 33 / 33 / 33",
    description:
      "Three equal side-by-side areas. Perfect for presenting several items at the same visual level.",
    tip: "Best for: 3 key benefits, 3 simple steps or 3 small photos.",
    svg: `<svg viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#f0f6ff" stroke="#bfdbfe" stroke-width="1.5"/>
      <rect x="12" y="14" width="58" height="52" rx="5" fill="#dbeafe" stroke="#93c5fd" stroke-width="1" stroke-dasharray="4 3"/>
      <rect x="81" y="14" width="58" height="52" rx="5" fill="#dbeafe" stroke="#93c5fd" stroke-width="1" stroke-dasharray="4 3"/>
      <rect x="150" y="14" width="58" height="52" rx="5" fill="#dbeafe" stroke="#93c5fd" stroke-width="1" stroke-dasharray="4 3"/>
      <text x="41" y="43" text-anchor="middle" font-family="Manrope,sans-serif" font-size="8" fill="#3b82f6" font-weight="700">33%</text>
      <text x="110" y="43" text-anchor="middle" font-family="Manrope,sans-serif" font-size="8" fill="#3b82f6" font-weight="700">33%</text>
      <text x="179" y="43" text-anchor="middle" font-family="Manrope,sans-serif" font-size="8" fill="#3b82f6" font-weight="700">33%</text>
    </svg>`,
  },
  "columns-4-25-25-25-25": {
    title: "4 Columns — Four Mini Cards",
    description:
      "Four compact equal areas side by side. Designed for icons or key figures.",
    tip: "Best for: 4 stats, 4 feature icons or 4 mini products.",
    svg: `<svg viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#f0f6ff" stroke="#bfdbfe" stroke-width="1.5"/>
      <rect x="12" y="14" width="40" height="52" rx="5" fill="#dbeafe" stroke="#93c5fd" stroke-width="1" stroke-dasharray="4 3"/>
      <rect x="60" y="14" width="40" height="52" rx="5" fill="#dbeafe" stroke="#93c5fd" stroke-width="1" stroke-dasharray="4 3"/>
      <rect x="108" y="14" width="40" height="52" rx="5" fill="#dbeafe" stroke="#93c5fd" stroke-width="1" stroke-dasharray="4 3"/>
      <rect x="156" y="14" width="52" height="52" rx="5" fill="#dbeafe" stroke="#93c5fd" stroke-width="1" stroke-dasharray="4 3"/>
    </svg>`,
  },

  /* ── CONTENU ── */
  text: {
    title: "Rich Text",
    description:
      "Add a paragraph, heading or list. You can apply bold, italic, colors and size adjustments.",
    tip: "Best for: a welcome message, offer description or instructions.",
    svg: `<svg viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5"/>
      <rect x="14" y="14" width="100" height="8" rx="4" fill="#1e293b"/>
      <rect x="14" y="28" width="192" height="5" rx="3" fill="#94a3b8"/>
      <rect x="14" y="38" width="170" height="5" rx="3" fill="#94a3b8"/>
      <rect x="14" y="48" width="185" height="5" rx="3" fill="#94a3b8"/>
      <rect x="14" y="58" width="130" height="5" rx="3" fill="#94a3b8"/>
    </svg>`,
  },
  image: {
    title: "Image",
    description:
      "Insert a photo or illustration into your email. You can also link it to your website.",
    tip: "Best for: a product photo, promotional banner or brand visual.",
    svg: `<svg viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#f0fdf4" stroke="#bbf7d0" stroke-width="1.5"/>
      <rect x="14" y="10" width="192" height="60" rx="8" fill="#dcfce7" stroke="#86efac" stroke-width="1"/>
      <circle cx="40" cy="32" r="9" fill="#4ade80" opacity="0.7"/>
      <polygon points="65,56 100,28 130,42 160,22 206,56" fill="#16a34a" opacity="0.25"/>
      <polygon points="65,56 100,28 130,42 160,22 206,56" fill="none" stroke="#16a34a" stroke-width="1.5"/>
      <text x="110" y="73" text-anchor="middle" font-family="Manrope,sans-serif" font-size="0" fill="transparent"/>
    </svg>`,
  },
  button: {
    title: "Bouton CTA",
    description:
      "A clickable button that redirects to a URL. Choose the text, color and shape. Compatible with all email clients.",
    tip: 'Best for: "Buy Now", "View Offer", "Sign Up" or "Learn More".',
    svg: `<svg viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5"/>
      <rect x="55" y="24" width="110" height="32" rx="16" fill="#1d4ed8"/>
      <text x="110" y="44" text-anchor="middle" font-family="Manrope,sans-serif" font-size="12" font-weight="800" fill="#ffffff">View offer →</text>
    </svg>`,
  },
  divider: {
    title: "Divider",
    description:
      "A thin horizontal line that visually separates two parts of your email. Simple and effective for improving readability.",
    tip: "Best for: separating an introduction from an offer or dividing sections.",
    svg: `<svg viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5"/>
      <rect x="14" y="20" width="70" height="5" rx="3" fill="#cbd5e1"/>
      <rect x="14" y="30" width="130" height="5" rx="3" fill="#cbd5e1"/>
      <line x1="14" y1="44" x2="206" y2="44" stroke="#dbe6f1" stroke-width="2"/>
      <rect x="14" y="52" width="100" height="5" rx="3" fill="#cbd5e1"/>
      <rect x="14" y="62" width="150" height="5" rx="3" fill="#cbd5e1"/>
    </svg>`,
  },
  spacer: {
    title: "Espacement (espace vide)",
    description:
      "Adds vertical whitespace between two blocks. You control the height in pixels to give the layout room to breathe.",
    tip: "Best for: adding space between an image and text or before a button.",
    svg: `<svg viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5"/>
      <rect x="14" y="14" width="192" height="10" rx="4" fill="#dbeafe" opacity="0.5"/>
      <line x1="110" y1="28" x2="110" y2="52" stroke="#93c5fd" stroke-width="1.5" stroke-dasharray="3 3"/>
      <polygon points="102,28 118,28 110,18" fill="#93c5fd"/>
      <polygon points="102,52 118,52 110,62" fill="#93c5fd"/>
      <text x="110" y="45" text-anchor="middle" font-family="Manrope,sans-serif" font-size="9" fill="#3b82f6" font-weight="700">espace vertical</text>
      <rect x="14" y="60" width="192" height="10" rx="4" fill="#dbeafe" opacity="0.5"/>
    </svg>`,
  },
  imageText: {
    title: "Image + Text",
    description:
      "An image on the left or right with text and a button beside it. A staple layout for professional emails.",
    tip: "Best for: presenting a product with its description or illustrating a key argument.",
    svg: `<svg viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5"/>
      <rect x="14" y="12" width="80" height="56" rx="8" fill="#dcfce7" stroke="#86efac" stroke-width="1"/>
      <circle cx="34" cy="30" r="7" fill="#4ade80" opacity="0.6"/>
      <polygon points="20,60 54,32 80,48 94,60" fill="#16a34a" opacity="0.2"/>
      <rect x="104" y="14" width="100" height="7" rx="3" fill="#1e293b"/>
      <rect x="104" y="27" width="100" height="4" rx="2" fill="#94a3b8"/>
      <rect x="104" y="35" width="85" height="4" rx="2" fill="#94a3b8"/>
      <rect x="104" y="43" width="90" height="4" rx="2" fill="#94a3b8"/>
      <rect x="104" y="56" width="70" height="14" rx="7" fill="#1d4ed8"/>
      <text x="139" y="67" text-anchor="middle" font-family="Manrope,sans-serif" font-size="7" font-weight="800" fill="#fff">Learn more →</text>
    </svg>`,
  },
  productGrid: {
    title: "Product Grid",
    description:
      'Show several products with an image, name, original price, sale price and a "Buy" button. Perfect for e-commerce newsletters.',
    tip: "Best for: product selections, promotions or best-seller highlights.",
    svg: `<svg viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5"/>
      <rect x="12" y="10" width="90" height="60" rx="8" fill="#fff" stroke="#dbe6f3" stroke-width="1"/>
      <rect x="18" y="16" width="78" height="32" rx="6" fill="#fef3c7"/>
      <text x="57" y="36" text-anchor="middle" font-size="16">🛍</text>
      <rect x="18" y="52" width="50" height="5" rx="2" fill="#1e293b"/>
      <rect x="18" y="60" width="35" height="4" rx="2" fill="#16a34a"/>
      <rect x="118" y="10" width="90" height="60" rx="8" fill="#fff" stroke="#dbe6f3" stroke-width="1"/>
      <rect x="124" y="16" width="78" height="32" rx="6" fill="#fce7f3"/>
      <text x="163" y="36" text-anchor="middle" font-size="16">👟</text>
      <rect x="124" y="52" width="50" height="5" rx="2" fill="#1e293b"/>
      <rect x="124" y="60" width="35" height="4" rx="2" fill="#16a34a"/>
    </svg>`,
  },
  header: {
    title: "Header / Logo",
    description:
      "The top of your email with your logo or brand name. It is the first element readers see and establishes your visual identity.",
    tip: "Best for: starting every email with your logo and optional tagline.",
    svg: `<svg viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#eff6ff" stroke="#bfdbfe" stroke-width="1.5"/>
      <text x="110" y="36" text-anchor="middle" font-family="'Plus Jakarta Sans',sans-serif" font-size="18" font-weight="900" fill="#1d4ed8">YOUR BRAND</text>
      <text x="110" y="52" text-anchor="middle" font-family="Manrope,sans-serif" font-size="9" fill="#64748b" font-weight="600">Your slogan or tagline here</text>
      <line x1="60" y1="62" x2="160" y2="62" stroke="#bfdbfe" stroke-width="1"/>
    </svg>`,
  },
  hero: {
    title: "Hero Banner",
    description:
      "A large background image with an overlaid title, subtitle and call-to-action button. The most visually impactful block.",
    tip: "Best for: a product launch, seasonal promotion or event announcement.",
    svg: `<svg viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="heroGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1e3a5f" stop-opacity="0.7"/>
          <stop offset="100%" stop-color="#0f172a" stop-opacity="0.95"/>
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#c7d2fe"/>
      <rect x="4" y="4" width="212" height="72" rx="8" fill="url(#heroGrad)"/>
      <text x="110" y="26" text-anchor="middle" font-family="Manrope,sans-serif" font-size="7" font-weight="800" fill="rgba(255,255,255,0.7)" letter-spacing="2">SPECIAL OFFER</text>
      <text x="110" y="42" text-anchor="middle" font-family="'Plus Jakarta Sans',sans-serif" font-size="14" font-weight="900" fill="#ffffff">Big Summer Sale</text>
      <rect x="70" y="52" width="80" height="16" rx="8" fill="#2563eb"/>
      <text x="110" y="63" text-anchor="middle" font-family="Manrope,sans-serif" font-size="8" font-weight="800" fill="#fff">Claim offer →</text>
    </svg>`,
  },
  social: {
    title: "Social Links",
    description:
      "A row of round buttons linking to your social networks (Facebook, Instagram, Twitter, LinkedIn, YouTube). Each button is clickable.",
    tip: "Best for: the bottom of your email, encouraging subscribers to follow you online.",
    svg: `<svg viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5"/>
      <text x="110" y="24" text-anchor="middle" font-family="Manrope,sans-serif" font-size="9" font-weight="700" fill="#64748b">Follow us on social</text>
      <circle cx="56" cy="48" r="14" fill="#1877f2"/>
      <text x="56" y="53" text-anchor="middle" font-size="11" fill="white" font-weight="900">f</text>
      <circle cx="88" cy="48" r="14" fill="#e1306c"/>
      <text x="88" y="53" text-anchor="middle" font-size="9" fill="white" font-weight="900">ig</text>
      <circle cx="120" cy="48" r="14" fill="#0077b5"/>
      <text x="120" y="53" text-anchor="middle" font-size="9" fill="white" font-weight="900">in</text>
      <circle cx="152" cy="48" r="14" fill="#000000"/>
      <text x="152" y="53" text-anchor="middle" font-size="11" fill="white" font-weight="900">x</text>
      <circle cx="184" cy="48" r="14" fill="#ff0000"/>
      <text x="184" y="53" text-anchor="middle" font-size="8" fill="white" font-weight="900">yt</text>
    </svg>`,
  },
  footer: {
    title: "Footer",
    description:
      "The required legal section at the bottom of your email: company address, unsubscribe link and copyright.",
    tip: "Best for: closing every email with legal information and an unsubscribe link.",
    svg: `<svg viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#f1f5f9" stroke="#e2e8f0" stroke-width="1.5"/>
      <rect x="14" y="12" width="192" height="1" fill="#e2e8f0"/>
      <text x="110" y="28" text-anchor="middle" font-family="Manrope,sans-serif" font-size="8" fill="#94a3b8">Company Inc. · 123 Example Street · New York, NY</text>
      <text x="110" y="42" text-anchor="middle" font-family="Manrope,sans-serif" font-size="8" fill="#3b82f6" font-weight="700" text-decoration="underline">Unsubscribe from this list</text>
      <text x="110" y="56" text-anchor="middle" font-family="Manrope,sans-serif" font-size="8" fill="#cbd5e1">© 2025 Company Inc. All rights reserved.</text>
    </svg>`,
  },
  menu: {
    title: "Navigation Menu",
    description:
      "A horizontal link bar, like a website menu, embedded in the email. Each link can point to a page on your site.",
    tip: "Best for: placing just below the logo to provide access to key site sections.",
    svg: `<svg viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5"/>
      <text x="25" y="44" font-family="Manrope,sans-serif" font-size="11" font-weight="800" fill="#1d4ed8">Home</text>
      <text x="80" y="44" font-family="Manrope,sans-serif" font-size="11" font-weight="800" fill="#1d4ed8">Products</text>
      <text x="145" y="44" font-family="Manrope,sans-serif" font-size="11" font-weight="800" fill="#1d4ed8">Contact</text>
      <line x1="68" y1="34" x2="68" y2="54" stroke="#dbe6f3" stroke-width="1"/>
      <line x1="133" y1="34" x2="133" y2="54" stroke="#dbe6f3" stroke-width="1"/>
    </svg>`,
  },
  video: {
    title: "Video Thumbnail",
    description:
      "A thumbnail image with a play button overlay. On click, the user is redirected to your video (YouTube, Vimeo, etc.).",
    tip: "Best for: sharing a tutorial, product presentation video or customer testimonial.",
    svg: `<svg viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#0f172a"/>
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#1e3a5f" opacity="0.8"/>
      <circle cx="110" cy="40" r="18" fill="rgba(255,255,255,0.9)"/>
      <polygon points="105,32 105,48 122,40" fill="#1d4ed8"/>
      <rect x="14" y="66" width="192" height="6" rx="3" fill="rgba(255,255,255,0.15)"/>
      <text x="110" y="73" text-anchor="middle" font-family="Manrope,sans-serif" font-size="8" fill="rgba(255,255,255,0.5)">Click to watch the video</text>
    </svg>`,
  },
  countdown: {
    title: "Countdown",
    description:
      "A visual timer showing time left before a deadline or promotion ends. Builds urgency and supports conversions.",
    tip: "Best for: limited sales, flash offers, launch dates or registration deadlines.",
    svg: `<svg viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#fef2f2" stroke="#fecaca" stroke-width="1.5"/>
      <text x="110" y="20" text-anchor="middle" font-family="Manrope,sans-serif" font-size="8" fill="#ef4444" font-weight="700" letter-spacing="1">⏱ OFFER ENDS IN</text>
      <rect x="20" y="26" width="40" height="36" rx="8" fill="#1d4ed8"/>
      <text x="40" y="47" text-anchor="middle" font-family="'Plus Jakarta Sans',sans-serif" font-size="16" font-weight="900" fill="#fff">02</text>
      <text x="40" y="67" text-anchor="middle" font-family="Manrope,sans-serif" font-size="7" fill="#94a3b8" font-weight="700">DAYS</text>
      <rect x="68" y="26" width="40" height="36" rx="8" fill="#1d4ed8"/>
      <text x="88" y="47" text-anchor="middle" font-family="'Plus Jakarta Sans',sans-serif" font-size="16" font-weight="900" fill="#fff">14</text>
      <text x="88" y="67" text-anchor="middle" font-family="Manrope,sans-serif" font-size="7" fill="#94a3b8" font-weight="700">HOURS</text>
      <rect x="116" y="26" width="40" height="36" rx="8" fill="#1d4ed8"/>
      <text x="136" y="47" text-anchor="middle" font-family="'Plus Jakarta Sans',sans-serif" font-size="16" font-weight="900" fill="#fff">37</text>
      <text x="136" y="67" text-anchor="middle" font-family="Manrope,sans-serif" font-size="7" fill="#94a3b8" font-weight="700">MINUTES</text>
      <rect x="164" y="26" width="40" height="36" rx="8" fill="#ef4444"/>
      <text x="184" y="47" text-anchor="middle" font-family="'Plus Jakarta Sans',sans-serif" font-size="16" font-weight="900" fill="#fff">08</text>
      <text x="184" y="67" text-anchor="middle" font-family="Manrope,sans-serif" font-size="7" fill="#94a3b8" font-weight="700">SECONDS</text>
    </svg>`,
  },
  testimonial: {
    title: "Customer Testimonial",
    description:
      "Display a customer review with a quote, author name, role and avatar. Builds trust and credibility.",
    tip: "Best for: reassuring prospects, sharing a 5-star review or quoting a happy customer.",
    svg: `<svg viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5"/>
      <text x="110" y="20" text-anchor="middle" font-size="16" fill="#fbbf24">★★★★★</text>
      <text x="110" y="36" text-anchor="middle" font-family="Georgia,serif" font-size="9" fill="#334155" font-style="italic">"This product changed how I work."</text>
      <circle cx="96" cy="58" r="10" fill="#dbeafe"/>
      <text x="96" y="62" text-anchor="middle" font-size="10">😊</text>
      <text x="115" y="55" font-family="Manrope,sans-serif" font-size="9" font-weight="800" fill="#1e293b">Marie D.</text>
      <text x="115" y="65" font-family="Manrope,sans-serif" font-size="8" fill="#94a3b8">Marketing Director</text>
    </svg>`,
  },
  html: {
    title: "Custom HTML",
    description:
      "Insert raw HTML directly. Intended for users comfortable with code. No automatic validation is applied.",
    tip: "Best for: integrating a special widget, external embed code or a highly custom design.",
    svg: `<svg viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg">
      <rect x="4" y="4" width="212" height="72" rx="8" fill="#0f172a"/>
      <text x="20" y="24" font-family="'Courier New',monospace" font-size="9" fill="#60a5fa">&lt;div class="</text>
      <text x="110" y="24" font-family="'Courier New',monospace" font-size="9" fill="#a78bfa">custom</text>
      <text x="155" y="24" font-family="'Courier New',monospace" font-size="9" fill="#60a5fa">"&gt;</text>
      <text x="30" y="38" font-family="'Courier New',monospace" font-size="9" fill="#34d399">&lt;p&gt;</text>
      <text x="56" y="38" font-family="'Courier New',monospace" font-size="9" fill="#f1f5f9">My HTML content</text>
      <text x="155" y="38" font-family="'Courier New',monospace" font-size="9" fill="#34d399">&lt;/p&gt;</text>
      <text x="20" y="52" font-family="'Courier New',monospace" font-size="9" fill="#60a5fa">&lt;/div&gt;</text>
      <rect x="14" y="60" width="80" height="10" rx="3" fill="rgba(255,255,255,0.05)"/>
      <text x="54" y="68" text-anchor="middle" font-family="'Courier New',monospace" font-size="7" fill="#475569">// custom code</text>
    </svg>`,
  },
};

/* ─── Clé de lookup pour les items avec variant ─── */
function getPreviewKey(item) {
  if (item.variant) return `${item.type}-${item.variant}`;
  return item.type;
}

/* ─────────────────────────────────────────────────────────────
   COMPOSANT PANNEAU D'APERÇU — rendu via un Portal (position fixed)
   ───────────────────────────────────────────────────────────── */
function BlockPreviewPanel({ previewData }) {
  if (!previewData) return null;
  const { item, rect } = previewData;
  const key = getPreviewKey(item);
  const data = BLOCK_PREVIEWS[key];
  if (!data) return null;

  /* Calcul vertical : centré sur l'élément survolé, clampé dans la fenêtre */
  const PANEL_HEIGHT = 320;
  const PANEL_WIDTH = 288;
  const GAP = 10;

  const rawTop = rect.top + rect.height / 2 - PANEL_HEIGHT / 2;
  const clampedTop = Math.max(8, Math.min(rawTop, window.innerHeight - PANEL_HEIGHT - 8));
  const left = rect.right + GAP;

  /* Si déborde à droite → afficher à gauche de la palette */
  const finalLeft = left + PANEL_WIDTH > window.innerWidth - 8 ? rect.left - PANEL_WIDTH - GAP : left;

  const panelStyle = {
    position: "fixed",
    top: `${clampedTop}px`,
    left: `${finalLeft}px`,
    width: `${PANEL_WIDTH}px`,
    zIndex: 9999,
    pointerEvents: "none",
  };

  return ReactDOM.createPortal(
    <div style={panelStyle} className={styles.blockPreviewPanel}>
      {/* Mini-visuel SVG */}
      <div
        className={styles.blockPreviewSvgWrap}
        dangerouslySetInnerHTML={{ __html: data.svg }}
      />

      {/* Corps texte */}
      <div className={styles.blockPreviewBody}>
        <p className={styles.blockPreviewTitle}>{data.title}</p>
        <p className={styles.blockPreviewDesc}>{data.description}</p>
        <div className={styles.blockPreviewTip}>
          <span className={styles.blockPreviewTipIcon}>💡</span>
          <span>{data.tip}</span>
        </div>
      </div>

      {/* Flèche pointant vers la palette */}
      <div className={styles.blockPreviewArrow} />
    </div>,
    document.body
  );
}

/* ─────────────────────────────────────────────────────────────
   COMPOSANT PRINCIPAL BlockPalette
   ───────────────────────────────────────────────────────────── */
export default function BlockPalette({ onAddBlock, onOpenTemplates = () => {} }) {
  const [previewData, setPreviewData] = useState(null);
  const [copiedVariable, setCopiedVariable] = useState("");
  const hideTimerRef = useRef(null);
  const copyTimerRef = useRef(null);

  /* Annule le timer de fermeture si l'utilisateur re-survole vite */
  const cancelHide = useCallback(() => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
  }, []);

  const handleMouseEnter = useCallback(
    (e, item) => {
      cancelHide();
      const rect = e.currentTarget.getBoundingClientRect();
      setPreviewData({ item, rect });
    },
    [cancelHide]
  );

  const handleMouseLeave = useCallback(() => {
    hideTimerRef.current = setTimeout(() => setPreviewData(null), 80);
  }, []);

  const handleCopyVariable = useCallback((variable) => {
    navigator.clipboard.writeText(variable.value);
    setCopiedVariable(variable.value);

    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedVariable(""), 1500);
  }, []);

  /* Nettoyage au démontage */
  useEffect(
    () => () => {
      cancelHide();
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    },
    [cancelHide]
  );

  return (
    <>
      <aside className={styles.palette}>
        <h3 className={styles.panelTitle}>Blocks</h3>
        <p className={styles.panelHint}>
          Drag blocks to the canvas or click to add them at the bottom.
        </p>

        <button
          type="button"
          className={styles.templateGalleryBtn}
          onClick={onOpenTemplates}
        >
          <svg
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
            focusable="false"
          >
            <rect x="2" y="2" width="16" height="16" rx="3" />
            <path d="M2 7h16" />
            <path d="M7 7v11" />
          </svg>
          Choose a Template
        </button>

        {PALETTE_SECTIONS.map((section) => (
          <div key={section.id} className={styles.paletteSection}>
            <div className={styles.paletteSectionTitle}>{section.title}</div>
            {section.items.map((item) => {
              const hasPreview = !!BLOCK_PREVIEWS[getPreviewKey(item)];
              return (
                <button
                  key={`${item.type}-${item.variant || "default"}`}
                  type="button"
                  className={styles.paletteItem}
                  draggable
                  onDragStart={(event) => setNewBlockDragData(event, item)}
                  onClick={() => onAddBlock(item)}
                  onMouseEnter={hasPreview ? (e) => handleMouseEnter(e, item) : undefined}
                  onMouseLeave={hasPreview ? handleMouseLeave : undefined}
                >
                  <div className={styles.paletteItemRow}>
                    <span className={styles.paletteItemIcon}>{getIcon(item)}</span>
                    <div className={styles.paletteItemContent}>
                      <span className={styles.paletteItemTitle}>{item.label}</span>
                      <span className={styles.paletteItemHint}>{item.hint}</span>
                    </div>
                    {/* Badge indicateur de prévisualisation disponible */}
                    {hasPreview && (
                      <span className={styles.paletteItemPreviewBadge} aria-hidden="true">
                        👁
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ))}

        <div className={styles.varSection}>
          <div className={styles.varSectionTitle}>PERSONALIZATION</div>
          <div className={styles.varGrid}>
            {PERSONALIZATION_VARIABLES.map((variable) => {
              const isCopied = copiedVariable === variable.value;
              return (
                <button
                  key={variable.value}
                  type="button"
                  className={`${styles.varChip} ${
                    isCopied ? styles.varChipCopied : ""
                  }`}
                  onClick={() => handleCopyVariable(variable)}
                  aria-label={`Copy ${variable.label} ${variable.value}`}
                >
                  {isCopied ? "✓ Copied!" : variable.value}
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Panneau d'aperçu flottant — monté en dehors du <aside> via Portal */}
      <BlockPreviewPanel previewData={previewData} />
    </>
  );
}
