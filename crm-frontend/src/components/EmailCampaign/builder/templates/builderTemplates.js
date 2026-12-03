import {
  cloneDocumentWithFreshIds,
  createDefaultBlock,
  createEmptyDocument,
} from "../utils/blockDefaults";

const makeTemplate = (config) => ({
  ...config,
  document: createEmptyDocument({
    globalStyles: config.globalStyles,
    blocks: config.blocks,
  }),
});

export const BUILDER_TEMPLATES = [
  // ─────────────────────────────────────────────────────────────
  // 1. VIDE
  // ─────────────────────────────────────────────────────────────
  makeTemplate({
    id: "blank",
    label: "Blank",
    icon: "✦",
    description: "A blank page to start from scratch.",
    globalStyles: {
      bodyBackground: "#f1f5f9",
      contentBackground: "#ffffff",
      defaultFont: "Arial, Helvetica, sans-serif",
      defaultTextColor: "#1e293b",
      linkColor: "#2563eb",
      cardRadius: 12,
    },
    blocks: [],
  }),

  // ─────────────────────────────────────────────────────────────
  // 2. NEWSLETTER
  // ─────────────────────────────────────────────────────────────
  makeTemplate({
    id: "newsletter",
    label: "Newsletter",
    icon: "📰",
    description: "Editorial edition with multiple article sections.",
    globalStyles: {
      bodyBackground: "#e2e8f0",
      contentBackground: "#ffffff",
      defaultFont: "Georgia, serif",
      defaultTextColor: "#1e293b",
      linkColor: "#2563eb",
      cardRadius: 8,
    },
    blocks: [
      {
        ...createDefaultBlock("header"),
        logoText: "CRM News",
        tagline: "Monthly Edition",
        backgroundColor: "#0f172a",
        logoColor: "#ffffff",
        align: "center",
      },
      {
        ...createDefaultBlock("text"),
        html: '<h2 style="margin:0 0 10px;font-size:24px;font-weight:700;color:#0f172a;">This Month in Marketing</h2><p style="margin:0;font-size:15px;color:#475569;">A concise introduction before leading into your featured content. Summarize the essentials and make readers want to continue.</p>',
        padding: { top: 28, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("divider"),
        color: "#e2e8f0",
      },
      {
        ...createDefaultBlock("columns"),
        layout: "2-50-50",
        columns: [
          {
            id: "col-nl-1",
            width: 50,
            title: "🚀 Trend of the Month",
            text: "Discover why email marketing remains the channel with the strongest ROI in 2025. Our experts break down the latest data.",
            imageSrc: "",
            buttonText: "Read Article",
            buttonUrl: "#",
            backgroundColor: "#f8fafc",
          },
          {
            id: "col-nl-2",
            width: 50,
            title: "💡 Practical Tip",
            text: "How to segment your audience and multiply your open rate by 3. A step-by-step guide with concrete examples.",
            imageSrc: "",
            buttonText: "View Guide",
            buttonUrl: "#",
            backgroundColor: "#f8fafc",
          },
        ],
      },
      {
        ...createDefaultBlock("divider"),
        color: "#e2e8f0",
      },
      {
        ...createDefaultBlock("imageText"),
        layout: "image-left",
        title: "Featured Article of the Week",
        html: '<p style="margin:0 0 12px;font-size:15px;color:#475569;">Dive into our full analysis of personalization best practices to improve your email campaigns in 2025.</p>',
        buttonText: "Read Full Article",
        buttonUrl: "#",
      },
      {
        ...createDefaultBlock("button"),
        text: "View All Articles",
        backgroundColor: "#0f172a",
        textColor: "#ffffff",
        align: "center",
      },
      {
        ...createDefaultBlock("social"),
        backgroundColor: "#f8fafc",
      },
      {
        ...createDefaultBlock("footer"),
        backgroundColor: "#f1f5f9",
        legalText:
          "You are receiving this newsletter because you subscribed to our communications.",
      },
    ],
  }),

  // ─────────────────────────────────────────────────────────────
  // 3. PROMOTION
  // ─────────────────────────────────────────────────────────────
  makeTemplate({
    id: "promo",
    label: "Promotion",
    icon: "🎯",
    description: "Hero section, offer and CTA to promote a campaign.",
    globalStyles: {
      bodyBackground: "#dbeafe",
      contentBackground: "#ffffff",
      defaultFont: "Arial, Helvetica, sans-serif",
      defaultTextColor: "#1e293b",
      linkColor: "#1d4ed8",
      cardRadius: 12,
    },
    blocks: [
      {
        ...createDefaultBlock("header"),
        logoText: "CRM Deals",
        tagline: "Private Selection",
        backgroundColor: "#1e40af",
        logoColor: "#ffffff",
      },
      {
        ...createDefaultBlock("hero"),
        eyebrow: "LIMITED SALE",
        title: "Up to 50% Off This Month's Selection",
        subtitle:
          "Enjoy our best offers before the campaign ends. Limited stock, valid for 48 hours only.",
        buttonText: "Claim My Offer",
        buttonUrl: "#",
        overlayColor: "#1e40af",
        textColor: "#ffffff",
      },
      {
        ...createDefaultBlock("text"),
        html: '<p style="margin:0 0 14px;font-size:16px;">Hello {{prenom}},</p><p style="margin:0;font-size:15px;color:#475569;">We selected the best seasonal offers for you. These exclusive prices are available to preferred customers for a limited time only.</p>',
        padding: { top: 24, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("productGrid"),
        heading: "Offers Selected for You",
        columns: 2,
        products: [
          {
            id: "prod-promo-1",
            imageSrc: "",
            title: "Featured Product",
            originalPrice: "129,00 EUR",
            salePrice: "64,00 EUR",
            badgeText: "-50%",
            badgeColor: "#dc2626",
            buttonText: "Buy Now",
            buttonUrl: "#",
          },
          {
            id: "prod-promo-2",
            imageSrc: "",
            title: "Special Offer",
            originalPrice: "89,00 EUR",
            salePrice: "53,00 EUR",
            badgeText: "-40%",
            badgeColor: "#dc2626",
            buttonText: "Buy Now",
            buttonUrl: "#",
          },
        ],
      },
      {
        ...createDefaultBlock("button"),
        text: "View All Offers",
        backgroundColor: "#2563eb",
        textColor: "#ffffff",
        align: "center",
      },
      {
        ...createDefaultBlock("divider"),
        color: "#dbeafe",
      },
      {
        ...createDefaultBlock("text"),
        html: '<p style="margin:0;font-size:13px;color:#94a3b8;text-align:center;">⏰ Offer valid until {{date_fin}} — Free shipping from €50</p>',
        padding: { top: 8, right: 32, bottom: 8, left: 32 },
      },
      {
        ...createDefaultBlock("footer"),
        backgroundColor: "#eff6ff",
        legalText:
          "You are receiving this email because you subscribed to our promotional communications.",
      },
    ],
  }),

  // ─────────────────────────────────────────────────────────────
  // 4. WELCOME EMAIL
  // ─────────────────────────────────────────────────────────────
  makeTemplate({
    id: "welcome-email",
    label: "Welcome Email",
    icon: "👋",
    description: "Welcome onboarding with clear next steps.",
    globalStyles: {
      bodyBackground: "#f0fdf4",
      contentBackground: "#ffffff",
      defaultFont: "Arial, Helvetica, sans-serif",
      defaultTextColor: "#1e293b",
      linkColor: "#16a34a",
      cardRadius: 12,
    },
    blocks: [
      {
        ...createDefaultBlock("header"),
        logoText: "Welcome 🎉",
        tagline: "We are delighted to have you here",
        backgroundColor: "#15803d",
        logoColor: "#ffffff",
      },
      {
        ...createDefaultBlock("hero"),
        eyebrow: "ACCOUNT CREATED SUCCESSFULLY",
        title: "Hello {{prenom}}, welcome to the family!",
        subtitle:
          "Your account is active. Discover everything you can do right away.",
        buttonText: "Go to My Account",
        buttonUrl: "#",
        overlayColor: "#14532d",
        textColor: "#ffffff",
      },
      {
        ...createDefaultBlock("text"),
        html: '<p style="margin:0 0 12px;font-size:16px;">Thanks for joining us. To get started smoothly, follow these 3 key steps:</p>',
        padding: { top: 24, right: 32, bottom: 8, left: 32 },
      },
      {
        ...createDefaultBlock("columns"),
        layout: "3-33-33-33",
        columns: [
          {
            id: "col-wl-1",
            width: 33.33,
            title: "① Complete Your Profile",
            text: "Add your information to personalize your experience.",
            imageSrc: "",
            buttonText: "My Profile",
            buttonUrl: "#",
            backgroundColor: "#f0fdf4",
          },
          {
            id: "col-wl-2",
            width: 33.33,
            title: "② Explore the Catalog",
            text: "Browse our products and add favorites to your list.",
            imageSrc: "",
            buttonText: "Explore",
            buttonUrl: "#",
            backgroundColor: "#f0fdf4",
          },
          {
            id: "col-wl-3",
            width: 33.33,
            title: "③ Enjoy 10% Off",
            text: "Your welcome code is active for your first order.",
            imageSrc: "",
            buttonText: "Use Code",
            buttonUrl: "#",
            backgroundColor: "#f0fdf4",
          },
        ],
      },
      {
        ...createDefaultBlock("button"),
        text: "Get Started",
        backgroundColor: "#16a34a",
        textColor: "#ffffff",
        align: "center",
      },
      {
        ...createDefaultBlock("divider"),
        color: "#dcfce7",
      },
      {
        ...createDefaultBlock("text"),
        html: '<p style="margin:0;font-size:13px;color:#94a3b8;text-align:center;">Questions? Our team is available 7 days a week — <a href="mailto:support@crm.com" style="color:#16a34a;">support@crm.com</a></p>',
        padding: { top: 8, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("social"),
        backgroundColor: "#f0fdf4",
      },
      {
        ...createDefaultBlock("footer"),
        backgroundColor: "#dcfce7",
        legalText:
          "You are receiving this email because you signed up for our platform.",
      },
    ],
  }),

  // ─────────────────────────────────────────────────────────────
  // 5. CONFIRMATION DE COMMANDE
  // ─────────────────────────────────────────────────────────────
  makeTemplate({
    id: "order-confirmation",
    label: "Order Confirmation",
    icon: "✅",
    description: "Order summary with order number and product details.",
    globalStyles: {
      bodyBackground: "#f8fafc",
      contentBackground: "#ffffff",
      defaultFont: "Arial, Helvetica, sans-serif",
      defaultTextColor: "#1e293b",
      linkColor: "#2563eb",
      cardRadius: 8,
    },
    blocks: [
      {
        ...createDefaultBlock("header"),
        logoText: "Your Order",
        tagline: "Confirmation and Summary",
        backgroundColor: "#0f172a",
        logoColor: "#ffffff",
      },
      {
        ...createDefaultBlock("text"),
        html: '<h2 style="margin:0 0 8px;font-size:22px;font-weight:700;color:#16a34a;">✅ Order confirmed!</h2><p style="margin:0 0 6px;font-size:15px;">Hello {{prenom}}, thank you for your purchase.</p><p style="margin:0;font-size:14px;color:#64748b;">Order number: <strong style="color:#0f172a;">#{{numero_commande}}</strong> — placed on {{date_commande}}</p>',
        padding: { top: 28, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("divider"),
        color: "#e2e8f0",
      },
      {
        ...createDefaultBlock("productGrid"),
        heading: "Order Details",
        columns: 2,
        products: [
          {
            id: "prod-order-1",
            imageSrc: "",
            title: "Ordered Item 1",
            originalPrice: "",
            salePrice: "49,00 EUR",
            badgeText: "Qty: 1",
            badgeColor: "#0f172a",
            buttonText: "View Product",
            buttonUrl: "#",
          },
          {
            id: "prod-order-2",
            imageSrc: "",
            title: "Ordered Item 2",
            originalPrice: "",
            salePrice: "29,00 EUR",
            badgeText: "Qty: 2",
            badgeColor: "#0f172a",
            buttonText: "View Product",
            buttonUrl: "#",
          },
        ],
      },
      {
        ...createDefaultBlock("divider"),
        color: "#e2e8f0",
      },
      {
        ...createDefaultBlock("text"),
        html: '<table style="width:100%;font-size:14px;color:#475569;"><tr><td>Subtotal</td><td style="text-align:right;">{{sous_total}}</td></tr><tr><td>Shipping</td><td style="text-align:right;">{{frais_livraison}}</td></tr><tr style="font-weight:700;font-size:16px;color:#0f172a;"><td>Total</td><td style="text-align:right;">{{total}}</td></tr></table>',
        padding: { top: 16, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("divider"),
        color: "#e2e8f0",
      },
      {
        ...createDefaultBlock("text"),
        html: '<p style="margin:0 0 8px;font-size:14px;font-weight:700;color:#0f172a;">📦 Shipping Address</p><p style="margin:0;font-size:14px;color:#475569;">{{prenom}} {{nom}}<br>{{adresse}}<br>{{ville}}, {{code_postal}}</p>',
        padding: { top: 16, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("button"),
        text: "Track My Order",
        backgroundColor: "#2563eb",
        textColor: "#ffffff",
        align: "center",
      },
      {
        ...createDefaultBlock("footer"),
        backgroundColor: "#f8fafc",
        legalText:
          "You are receiving this email because you placed an order on our site.",
      },
    ],
  }),

  // ─────────────────────────────────────────────────────────────
  // 6. EXPÉDITION / LIVRAISON
  // ─────────────────────────────────────────────────────────────
  makeTemplate({
    id: "shipping",
    label: "Shipping / Delivery",
    icon: "🚚",
    description: "Shipping notification with package tracking.",
    globalStyles: {
      bodyBackground: "#fffbeb",
      contentBackground: "#ffffff",
      defaultFont: "Arial, Helvetica, sans-serif",
      defaultTextColor: "#1e293b",
      linkColor: "#d97706",
      cardRadius: 12,
    },
    blocks: [
      {
        ...createDefaultBlock("header"),
        logoText: "Your Package",
        tagline: "Is on the way!",
        backgroundColor: "#92400e",
        logoColor: "#ffffff",
      },
      {
        ...createDefaultBlock("hero"),
        eyebrow: "SHIPPING CONFIRMED",
        title: "🚚 Your order is on its way!",
        subtitle:
          "Your package has been handed to the carrier. You can track it in real time using the link below.",
        buttonText: "Track My Package",
        buttonUrl: "#",
        overlayColor: "#78350f",
        textColor: "#ffffff",
      },
      {
        ...createDefaultBlock("text"),
        html: '<p style="margin:0 0 12px;font-size:15px;">Hello {{prenom}},</p><table style="width:100%;font-size:14px;color:#475569;border-collapse:collapse;"><tr><td style="padding:8px 0;border-bottom:1px solid #fde68a;"><strong style="color:#0f172a;">Order number</strong></td><td style="text-align:right;padding:8px 0;border-bottom:1px solid #fde68a;">#{{numero_commande}}</td></tr><tr><td style="padding:8px 0;border-bottom:1px solid #fde68a;"><strong style="color:#0f172a;">Carrier</strong></td><td style="text-align:right;padding:8px 0;border-bottom:1px solid #fde68a;">{{transporteur}}</td></tr><tr><td style="padding:8px 0;border-bottom:1px solid #fde68a;"><strong style="color:#0f172a;">Tracking number</strong></td><td style="text-align:right;padding:8px 0;border-bottom:1px solid #fde68a;">{{numero_suivi}}</td></tr><tr><td style="padding:8px 0;"><strong style="color:#0f172a;">Estimated delivery</strong></td><td style="text-align:right;padding:8px 0;">{{date_livraison_estimee}}</td></tr></table>',
        padding: { top: 24, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("button"),
        text: "📍 Track my package in real time",
        backgroundColor: "#d97706",
        textColor: "#ffffff",
        align: "center",
      },
      {
        ...createDefaultBlock("divider"),
        color: "#fde68a",
      },
      {
        ...createDefaultBlock("text"),
        html: '<p style="margin:0 0 8px;font-size:14px;font-weight:700;color:#0f172a;">Order Reminder</p>',
        padding: { top: 16, right: 32, bottom: 4, left: 32 },
      },
      {
        ...createDefaultBlock("productGrid"),
        heading: "",
        columns: 2,
        products: [
          {
            id: "prod-ship-1",
            imageSrc: "",
            title: "Shipped Item",
            originalPrice: "",
            salePrice: "{{prix}}",
            badgeText: "In Transit",
            badgeColor: "#d97706",
            buttonText: "View Product",
            buttonUrl: "#",
          },
        ],
      },
      {
        ...createDefaultBlock("footer"),
        backgroundColor: "#fffbeb",
        legalText:
          "You are receiving this email because you placed an order on our site.",
      },
    ],
  }),

  // ─────────────────────────────────────────────────────────────
  // 7. ABANDONED CART
  // ─────────────────────────────────────────────────────────────
  makeTemplate({
    id: "abandoned-cart",
    label: "Abandoned Cart",
    icon: "🛒",
    description: "Cart reminder with a quick return to checkout.",
    globalStyles: {
      bodyBackground: "#fff7ed",
      contentBackground: "#ffffff",
      defaultFont: "Arial, Helvetica, sans-serif",
      defaultTextColor: "#1e293b",
      linkColor: "#ea580c",
      cardRadius: 12,
    },
    blocks: [
      {
        ...createDefaultBlock("header"),
        logoText: "Did you forget something?",
        tagline: "Your cart is waiting",
        backgroundColor: "#c2410c",
        logoColor: "#ffffff",
      },
      {
        ...createDefaultBlock("text"),
        html: '<h2 style="margin:0 0 10px;font-size:22px;font-weight:700;color:#0f172a;">Hello {{prenom}}, your cart is still here!</h2><p style="margin:0;font-size:15px;color:#475569;">You left items in your cart. Complete your purchase before it is too late — stock is limited.</p>',
        padding: { top: 28, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("productGrid"),
        heading: "🛒 Items in Your Cart",
        columns: 2,
        products: [
          {
            id: "prod-cart-1",
            imageSrc: "",
            title: "Abandoned Product 1",
            originalPrice: "89,00 EUR",
            salePrice: "69,00 EUR",
            badgeText: "Limited Stock",
            badgeColor: "#ea580c",
            buttonText: "Add to Cart",
            buttonUrl: "#",
          },
          {
            id: "prod-cart-2",
            imageSrc: "",
            title: "Abandoned Product 2",
            originalPrice: "55,00 EUR",
            salePrice: "45,00 EUR",
            badgeText: "Last Items",
            badgeColor: "#ea580c",
            buttonText: "Add to Cart",
            buttonUrl: "#",
          },
        ],
      },
      {
        ...createDefaultBlock("button"),
        text: "Complete My Order →",
        backgroundColor: "#ea580c",
        textColor: "#ffffff",
        align: "center",
      },
      {
        ...createDefaultBlock("text"),
        html: '<p style="margin:0;font-size:13px;color:#94a3b8;text-align:center;">⚡ Free shipping from €50 · Free 30-day returns · Secure payment</p>',
        padding: { top: 8, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("divider"),
        color: "#fed7aa",
      },
      {
        ...createDefaultBlock("text"),
        html: '<p style="margin:0;font-size:13px;color:#94a3b8;text-align:center;">Need help? <a href="#" style="color:#ea580c;">Contact support</a></p>',
        padding: { top: 8, right: 32, bottom: 8, left: 32 },
      },
      {
        ...createDefaultBlock("footer"),
        backgroundColor: "#fff7ed",
        legalText:
          "You are receiving this email because you have items in your cart.",
      },
    ],
  }),

  // ─────────────────────────────────────────────────────────────
  // 8. INVITATION ÉVÈNEMENT
  // ─────────────────────────────────────────────────────────────
  makeTemplate({
    id: "event-invitation",
    label: "Event Invitation",
    icon: "📅",
    description: "Invitation with date, location and RSVP button.",
    globalStyles: {
      bodyBackground: "#fdf4ff",
      contentBackground: "#ffffff",
      defaultFont: "Arial, Helvetica, sans-serif",
      defaultTextColor: "#1e293b",
      linkColor: "#9333ea",
      cardRadius: 12,
    },
    blocks: [
      {
        ...createDefaultBlock("header"),
        logoText: "You Are Invited ✨",
        tagline: "An event you will not want to miss",
        backgroundColor: "#6b21a8",
        logoColor: "#ffffff",
      },
      {
        ...createDefaultBlock("hero"),
        eyebrow: "EXCLUSIVE EVENT",
        title: "{{nom_evenement}}",
        subtitle:
          "Join us for a unique experience. Seats are limited — register now.",
        buttonText: "Confirm My Attendance",
        buttonUrl: "#",
        overlayColor: "#4a044e",
        textColor: "#ffffff",
      },
      {
        ...createDefaultBlock("text"),
        html: '<p style="margin:0 0 12px;font-size:15px;">Hello {{prenom}},</p><p style="margin:0;font-size:15px;color:#475569;">We are pleased to invite you to <strong>{{nom_evenement}}</strong>. It is a unique opportunity to meet our teams and discover the latest updates.</p>',
        padding: { top: 24, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("divider"),
        color: "#e9d5ff",
      },
      {
        ...createDefaultBlock("columns"),
        layout: "3-33-33-33",
        columns: [
          {
            id: "col-ev-1",
            width: 33.33,
            title: "📅 Date",
            text: "{{date_evenement}}\n{{heure_debut}} — {{heure_fin}}",
            imageSrc: "",
            buttonText: "",
            buttonUrl: "",
            backgroundColor: "#fdf4ff",
          },
          {
            id: "col-ev-2",
            width: 33.33,
            title: "📍 Location",
            text: "{{lieu_evenement}}\n{{adresse_evenement}}",
            imageSrc: "",
            buttonText: "",
            buttonUrl: "",
            backgroundColor: "#fdf4ff",
          },
          {
            id: "col-ev-3",
            width: 33.33,
            title: "🎟️ Access",
            text: "Free entry with registration. Limited to {{nombre_places}} participants.",
            imageSrc: "",
            buttonText: "",
            buttonUrl: "",
            backgroundColor: "#fdf4ff",
          },
        ],
      },
      {
        ...createDefaultBlock("button"),
        text: "✅ Register for the Event",
        backgroundColor: "#9333ea",
        textColor: "#ffffff",
        align: "center",
      },
      {
        ...createDefaultBlock("text"),
        html: '<p style="margin:0;font-size:13px;color:#94a3b8;text-align:center;">Registration deadline: {{date_limite_inscription}}</p>',
        padding: { top: 8, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("footer"),
        backgroundColor: "#fdf4ff",
        legalText:
          "You are receiving this invitation because you are in our contact list.",
      },
    ],
  }),

  // ─────────────────────────────────────────────────────────────
  // 9. RE-ENGAGEMENT
  // ─────────────────────────────────────────────────────────────
  makeTemplate({
    id: "reengagement",
    label: "Re-engagement",
    icon: "🔄",
    description: "Reactivation campaign for contacts inactive for 30/60/90 days.",
    globalStyles: {
      bodyBackground: "#f0f9ff",
      contentBackground: "#ffffff",
      defaultFont: "Arial, Helvetica, sans-serif",
      defaultTextColor: "#1e293b",
      linkColor: "#0284c7",
      cardRadius: 12,
    },
    blocks: [
      {
        ...createDefaultBlock("header"),
        logoText: "We Miss You 💙",
        tagline: "We have something new for you",
        backgroundColor: "#0c4a6e",
        logoColor: "#ffffff",
      },
      {
        ...createDefaultBlock("hero"),
        eyebrow: "IT HAS BEEN A WHILE...",
        title: "Hello {{prenom}}, we missed you!",
        subtitle:
          "We have something new to show you. Come back and discover what you missed.",
        buttonText: "Come Back and Explore",
        buttonUrl: "#",
        overlayColor: "#082f49",
        textColor: "#ffffff",
      },
      {
        ...createDefaultBlock("text"),
        html: '<p style="margin:0 0 12px;font-size:16px;">We noticed that you have not visited our store for <strong>{{nb_jours}} days</strong>.</p><p style="margin:0;font-size:15px;color:#475569;">Here is what you missed since your last visit:</p>',
        padding: { top: 24, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("columns"),
        layout: "2-50-50",
        columns: [
          {
            id: "col-re-1",
            width: 50,
            title: "🆕 New Collections",
            text: "Discover our latest arrivals, selected for you based on your preferences.",
            imageSrc: "",
            buttonText: "View New Arrivals",
            buttonUrl: "#",
            backgroundColor: "#f0f9ff",
          },
          {
            id: "col-re-2",
            width: 50,
            title: "🎁 Comeback Offer",
            text: "Enjoy 15% off your next order with code: RETURN15. Valid for 7 days.",
            imageSrc: "",
            buttonText: "Use Code",
            buttonUrl: "#",
            backgroundColor: "#f0f9ff",
          },
        ],
      },
      {
        ...createDefaultBlock("button"),
        text: "I Want to Explore Again 🚀",
        backgroundColor: "#0284c7",
        textColor: "#ffffff",
        align: "center",
      },
      {
        ...createDefaultBlock("divider"),
        color: "#bae6fd",
      },
      {
        ...createDefaultBlock("text"),
        html: '<p style="margin:0;font-size:13px;color:#94a3b8;text-align:center;">If you no longer want to receive our emails, you can <a href="#" style="color:#0284c7;">unsubscribe here</a>.</p>',
        padding: { top: 8, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("footer"),
        backgroundColor: "#f0f9ff",
        legalText:
          "You are receiving this email because you subscribed to our communications.",
      },
    ],
  }),

  // ─────────────────────────────────────────────────────────────
  // 10. SONDAGE / FEEDBACK
  // ─────────────────────────────────────────────────────────────
  makeTemplate({
    id: "survey",
    label: "Survey / Feedback",
    icon: "⭐",
    description: "Collect customer feedback after purchase or service delivery.",
    globalStyles: {
      bodyBackground: "#fafaf9",
      contentBackground: "#ffffff",
      defaultFont: "Arial, Helvetica, sans-serif",
      defaultTextColor: "#1e293b",
      linkColor: "#ca8a04",
      cardRadius: 12,
    },
    blocks: [
      {
        ...createDefaultBlock("header"),
        logoText: "Your Feedback Matters",
        tagline: "Help us improve",
        backgroundColor: "#713f12",
        logoColor: "#ffffff",
      },
      {
        ...createDefaultBlock("text"),
        html: '<h2 style="margin:0 0 10px;font-size:22px;font-weight:700;color:#0f172a;">Hello {{prenom}}, how was your order?</h2><p style="margin:0;font-size:15px;color:#475569;">Your order #{{numero_commande}} was delivered a few days ago. We would love to know what you thought of it.</p>',
        padding: { top: 28, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("productGrid"),
        heading: "Purchased Product(s)",
        columns: 2,
        products: [
          {
            id: "prod-surv-1",
            imageSrc: "",
            title: "Reviewed Product",
            originalPrice: "",
            salePrice: "{{prix}}",
            badgeText: "Delivered ✓",
            badgeColor: "#16a34a",
            buttonText: "View Product",
            buttonUrl: "#",
          },
        ],
      },
      {
        ...createDefaultBlock("divider"),
        color: "#e7e5e4",
      },
      {
        ...createDefaultBlock("text"),
        html: '<p style="margin:0 0 16px;font-size:16px;font-weight:700;text-align:center;color:#0f172a;">How would you rate your overall experience?</p><table style="width:100%;border-collapse:collapse;"><tr><td style="text-align:center;padding:8px;"><a href="{{lien_note_1}}" style="font-size:28px;text-decoration:none;">😡</a><br><span style="font-size:11px;color:#94a3b8;">1 — Poor</span></td><td style="text-align:center;padding:8px;"><a href="{{lien_note_2}}" style="font-size:28px;text-decoration:none;">😕</a><br><span style="font-size:11px;color:#94a3b8;">2 — Fair</span></td><td style="text-align:center;padding:8px;"><a href="{{lien_note_3}}" style="font-size:28px;text-decoration:none;">😐</a><br><span style="font-size:11px;color:#94a3b8;">3 — Neutral</span></td><td style="text-align:center;padding:8px;"><a href="{{lien_note_4}}" style="font-size:28px;text-decoration:none;">😊</a><br><span style="font-size:11px;color:#94a3b8;">4 — Good</span></td><td style="text-align:center;padding:8px;"><a href="{{lien_note_5}}" style="font-size:28px;text-decoration:none;">🤩</a><br><span style="font-size:11px;color:#94a3b8;">5 — Excellent</span></td></tr></table>',
        padding: { top: 16, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("button"),
        text: "Write a Full Review",
        backgroundColor: "#ca8a04",
        textColor: "#ffffff",
        align: "center",
      },
      {
        ...createDefaultBlock("divider"),
        color: "#fef3c7",
      },
      {
        ...createDefaultBlock("text"),
        html: '<p style="margin:0;font-size:13px;color:#94a3b8;text-align:center;">⏱️ Quick survey: only 30 seconds. Thank you for your time.</p>',
        padding: { top: 8, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("footer"),
        backgroundColor: "#fafaf9",
        legalText:
          "You are receiving this email after your purchase. Your feedback is valuable to us.",
      },
    ],
  }),

  // ─────────────────────────────────────────────────────────
  // 10. FLASH SALE  (thème sombre - urgence - compte à rebours)
  // ─────────────────────────────────────────────────────────────
  makeTemplate({
    id: "flash-sale",
    label: "Flash Sale",
    icon: "⚡",
    description: "Urgent flash sale with countdown and limited-time offers.",
    globalStyles: {
      bodyBackground: "#020617",
      contentBackground: "#0f172a",
      defaultFont: "Arial, Helvetica, sans-serif",
      defaultTextColor: "#f8fafc",
      linkColor: "#facc15",
      cardRadius: 12,
    },
    blocks: [
      {
        ...createDefaultBlock("header"),
        logoText: "⚡ FLASH SALE",
        tagline: "Limited offer · Stock sells out fast",
        backgroundColor: "#facc15",
        logoColor: "#020617",
        align: "center",
      },
      {
        ...createDefaultBlock("hero"),
        eyebrow: "THIS WEEKEND ONLY",
        title: "50% off sitewide",
        subtitle: "Promo code: FLASH50 · Free shipping from €40",
        buttonText: "Claim the Deal",
        buttonUrl: "#",
        overlayColor: "#020617",
        textColor: "#ffffff",
        textAlign: "center",
        padding: { top: 46, right: 40, bottom: 46, left: 40 },
      },
      {
        ...createDefaultBlock("countdown"),
        caption: "⏰ Offer valid for 24 hours only — Do not miss it.",
      },
      {
        ...createDefaultBlock("divider"),
        color: "#1e293b",
      },
      {
        ...createDefaultBlock("productGrid"),
        heading: "Flash Selection — Today Only",
        columns: 2,
        products: [
          {
            id: "prod-flash-1",
            imageSrc: "",
            title: "Featured Product A",
            originalPrice: "{{prix_original_1}}",
            salePrice: "{{prix_promo_1}}",
            badgeText: "−50%",
            badgeColor: "#ef4444",
            buttonText: "Add to Cart",
            buttonUrl: "#",
          },
          {
            id: "prod-flash-2",
            imageSrc: "",
            title: "Featured Product B",
            originalPrice: "{{prix_original_2}}",
            salePrice: "{{prix_promo_2}}",
            badgeText: "−40%",
            badgeColor: "#f97316",
            buttonText: "Add to Cart",
            buttonUrl: "#",
          },
        ],
      },
      {
        ...createDefaultBlock("button"),
        text: "View All Flash Deals →",
        backgroundColor: "#facc15",
        textColor: "#020617",
        align: "center",
      },
      {
        ...createDefaultBlock("text"),
        html: '<p style="margin:0;font-size:12px;color:#475569;text-align:center;">🔒 Secure payment · Free shipping from €40 · Free 30-day returns</p>',
        padding: { top: 8, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("footer"),
        backgroundColor: "#020617",
        legalText:
          "You are receiving this email because you subscribed to our promotional alerts. Offer valid while supplies last.",
      },
    ],
  }),

  // ─────────────────────────────────────────────────────────────
  // 11. PRODUCT LAUNCH  (lancement produit - design épuré)
  // ─────────────────────────────────────────────────────────────
  makeTemplate({
    id: "product-launch",
    label: "Product Launch",
    icon: "🚀",
    description: "Introduce a new product with feature highlights and a strong CTA.",
    globalStyles: {
      bodyBackground: "#f0f9ff",
      contentBackground: "#ffffff",
      defaultFont: "Arial, Helvetica, sans-serif",
      defaultTextColor: "#0f172a",
      linkColor: "#0ea5e9",
      cardRadius: 12,
    },
    blocks: [
      {
        ...createDefaultBlock("header"),
        logoText: "{{nom_marque}}",
        tagline: "Exclusive New Arrival",
        backgroundColor: "#0f172a",
        logoColor: "#ffffff",
        align: "center",
      },
      {
        ...createDefaultBlock("hero"),
        eyebrow: "🚀 NOUVEAU",
        title: "Discover {{nom_produit}}",
        subtitle: "The product you have been waiting for. Available now.",
        buttonText: "Discover the Product",
        buttonUrl: "#",
        overlayColor: "#0c4a6e",
        textColor: "#ffffff",
        textAlign: "center",
        padding: { top: 52, right: 40, bottom: 52, left: 40 },
      },
      {
        ...createDefaultBlock("text"),
        html: '<h2 style="margin:0 0 10px;font-size:22px;font-weight:700;text-align:center;color:#0f172a;">Why you will love it</h2><p style="margin:0;font-size:15px;color:#64748b;text-align:center;line-height:1.7;">Discover the 3 reasons that make {{nom_produit}} a must-have.</p>',
        padding: { top: 32, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("columns"),
        layout: "3-33-33-33",
        columns: [
          {
            id: "col-pl-1",
            width: 33.33,
            title: "⚡ Performance",
            text: "Visible results from the first use. Designed to exceed expectations.",
            imageSrc: "",
            buttonText: "",
            buttonUrl: "#",
            backgroundColor: "#f0f9ff",
          },
          {
            id: "col-pl-2",
            width: 33.33,
            title: "🎯 Precision",
            text: "Technology designed for everyday use: simple and effective.",
            imageSrc: "",
            buttonText: "",
            buttonUrl: "#",
            backgroundColor: "#f0f9ff",
          },
          {
            id: "col-pl-3",
            width: 33.33,
            title: "💎 Quality",
            text: "Carefully crafted, covered by a 2-year warranty and delivered within 48 hours.",
            imageSrc: "",
            buttonText: "",
            buttonUrl: "#",
            backgroundColor: "#f0f9ff",
          },
        ],
      },
      {
        ...createDefaultBlock("divider"),
        color: "#e0f2fe",
      },
      {
        ...createDefaultBlock("imageText"),
        imageSrc: "",
        imageAlt: "Product photo",
        title: "Ready to change your everyday routine?",
        text: "Join {{nb_clients}} satisfied customers. Order today and receive a surprise gift with your first purchase.",
        buttonText: "Order Now",
        buttonUrl: "#",
        layout: "image-left",
        imageWidth: 45,
        backgroundColor: "#f8fafc",
      },
      {
        ...createDefaultBlock("button"),
        text: "🚀 I Want {{nom_produit}}",
        backgroundColor: "#0ea5e9",
        textColor: "#ffffff",
        align: "center",
      },
      {
        ...createDefaultBlock("footer"),
        backgroundColor: "#f0f9ff",
        legalText:
          "You are receiving this email because you subscribed to our new-arrivals list. Prices include tax, excluding shipping fees.",
      },
    ],
  }),

  // ─────────────────────────────────────────────────────────────
  // 12. REFERRAL  (parrainage - 3 étapes - récompense)
  // ─────────────────────────────────────────────────────────────
  makeTemplate({
    id: "referral",
    label: "Referral Program",
    icon: "👥",
    description: "Three clear steps to refer friends and earn a reward.",
    globalStyles: {
      bodyBackground: "#eff6ff",
      contentBackground: "#ffffff",
      defaultFont: "Arial, Helvetica, sans-serif",
      defaultTextColor: "#1e293b",
      linkColor: "#2563eb",
      cardRadius: 12,
    },
    blocks: [
      {
        ...createDefaultBlock("header"),
        logoText: "{{nom_marque}}",
        tagline: "Referral Program",
        backgroundColor: "#1d4ed8",
        logoColor: "#ffffff",
        align: "center",
      },
      {
        ...createDefaultBlock("text"),
        html: '<h2 style="margin:0 0 10px;font-size:24px;font-weight:800;text-align:center;color:#1e293b;">Refer your friends,<br>win together! 🎁</h2><p style="margin:0;font-size:15px;color:#64748b;text-align:center;line-height:1.7;">Hello {{prenom}}, for every friend you refer, you receive <strong>{{recompense_parrain}}</strong> and your friend gets <strong>{{recompense_filleul}}</strong>.</p>',
        padding: { top: 32, right: 32, bottom: 24, left: 32 },
      },
      {
        ...createDefaultBlock("columns"),
        layout: "3-33-33-33",
        columns: [
          {
            id: "col-ref-1",
            width: 33.33,
            title: "① Share",
            text: "Send your unique referral link to friends by email or social media.",
            imageSrc: "",
            buttonText: "",
            buttonUrl: "#",
            backgroundColor: "#eff6ff",
          },
          {
            id: "col-ref-2",
            width: 33.33,
            title: "② Your Friend Buys",
            text: "Your friend signs up and makes a first purchase through your personal link.",
            imageSrc: "",
            buttonText: "",
            buttonUrl: "#",
            backgroundColor: "#eff6ff",
          },
          {
            id: "col-ref-3",
            width: 33.33,
            title: "③ You Win",
            text: "You automatically receive your reward in your account within 48 hours.",
            imageSrc: "",
            buttonText: "",
            buttonUrl: "#",
            backgroundColor: "#eff6ff",
          },
        ],
      },
      {
        ...createDefaultBlock("divider"),
        color: "#dbeafe",
      },
      {
        ...createDefaultBlock("text"),
        html: '<div style="background:#1d4ed8;border-radius:12px;padding:24px 32px;text-align:center;"><p style="margin:0 0 8px;font-size:13px;font-weight:700;color:#bfdbfe;text-transform:uppercase;letter-spacing:0.08em;">Your Reward</p><p style="margin:0 0 4px;font-size:32px;font-weight:900;color:#ffffff;">{{recompense_parrain}}</p><p style="margin:0;font-size:14px;color:#bfdbfe;">for each qualified referral · No limit</p></div>',
        padding: { top: 8, right: 32, bottom: 24, left: 32 },
      },
      {
        ...createDefaultBlock("button"),
        text: "👥 Refer Now",
        backgroundColor: "#2563eb",
        textColor: "#ffffff",
        align: "center",
      },
      {
        ...createDefaultBlock("text"),
        html: '<p style="margin:0;font-size:12px;color:#94a3b8;text-align:center;">Your personal link: <strong>{{lien_parrainage}}</strong><br>Referral valid for 30 days after your friend signs up.</p>',
        padding: { top: 8, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("footer"),
        backgroundColor: "#eff6ff",
        legalText:
          "You are receiving this email because you are a member of our loyalty program. Referral terms are available on our website.",
      },
    ],
  }),

  // ─────────────────────────────────────────────────────────────
  // 13. WEBINAR  (événement en ligne - inscription - speaker)
  // ─────────────────────────────────────────────────────────────
  makeTemplate({
    id: "webinar",
    label: "Webinar / Online Event",
    icon: "🎓",
    description: "Webinar invitation with speaker, agenda and registration button.",
    globalStyles: {
      bodyBackground: "#f5f3ff",
      contentBackground: "#ffffff",
      defaultFont: "Arial, Helvetica, sans-serif",
      defaultTextColor: "#1e1b4b",
      linkColor: "#7c3aed",
      cardRadius: 12,
    },
    blocks: [
      {
        ...createDefaultBlock("header"),
        logoText: "{{nom_marque}}",
        tagline: "Online Event",
        backgroundColor: "#1e1b4b",
        logoColor: "#ffffff",
        align: "center",
      },
      {
        ...createDefaultBlock("hero"),
        eyebrow: "🎓 FREE WEBINAR",
        title: "{{titre_webinaire}}",
        subtitle: "{{date_webinaire}} · {{heure_webinaire}} · Online",
        buttonText: "Register for Free",
        buttonUrl: "#",
        overlayColor: "#1e1b4b",
        textColor: "#ffffff",
        textAlign: "center",
        padding: { top: 52, right: 40, bottom: 52, left: 40 },
      },
      {
        ...createDefaultBlock("columns"),
        layout: "2-50-50",
        columns: [
          {
            id: "col-web-1",
            width: 50,
            title: "📅 Practical Information",
            text: "Date: {{date_webinaire}}\nTime: {{heure_webinaire}}\nDuration: {{duree}} minutes\nFormat: Online via {{plateforme}}\nAccess: 100% free",
            imageSrc: "",
            buttonText: "",
            buttonUrl: "#",
            backgroundColor: "#f5f3ff",
          },
          {
            id: "col-web-2",
            width: 50,
            title: "🎤 Your Speaker",
            text: "{{nom_speaker}}\n{{titre_speaker}}\n\n{{bio_courte_speaker}}",
            imageSrc: "",
            buttonText: "",
            buttonUrl: "#",
            backgroundColor: "#f5f3ff",
          },
        ],
      },
      {
        ...createDefaultBlock("divider"),
        color: "#ede9fe",
      },
      {
        ...createDefaultBlock("text"),
        html: '<h3 style="margin:0 0 14px;font-size:18px;font-weight:700;color:#1e1b4b;">On the Agenda 📋</h3><ul style="margin:0;padding:0 0 0 20px;color:#475569;font-size:14px;line-height:2;"><li>{{point_programme_1}}</li><li>{{point_programme_2}}</li><li>{{point_programme_3}}</li><li>Live Q&A session</li></ul>',
        padding: { top: 24, right: 32, bottom: 24, left: 32 },
      },
      {
        ...createDefaultBlock("button"),
        text: "🎓 Reserve My Free Seat",
        backgroundColor: "#7c3aed",
        textColor: "#ffffff",
        align: "center",
      },
      {
        ...createDefaultBlock("text"),
        html: '<p style="margin:0;font-size:12px;color:#94a3b8;text-align:center;">Limited seats — Access link sent by email after registration.<br>The replay will be available only to registrants.</p>',
        padding: { top: 8, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("footer"),
        backgroundColor: "#f5f3ff",
        legalText:
          "You are receiving this email because you registered for our online events.",
      },
    ],
  }),

  // ─────────────────────────────────────────────────────────────
  // 14. LOYALTY  (fidélité - points - paliers VIP - doré)
  // ─────────────────────────────────────────────────────────────
  makeTemplate({
    id: "loyalty",
    label: "Loyalty Program",
    icon: "🏆",
    description: "Points, VIP tiers and rewards for loyal customers.",
    globalStyles: {
      bodyBackground: "#fefce8",
      contentBackground: "#ffffff",
      defaultFont: "Arial, Helvetica, sans-serif",
      defaultTextColor: "#1c1917",
      linkColor: "#ca8a04",
      cardRadius: 12,
    },
    blocks: [
      {
        ...createDefaultBlock("header"),
        logoText: "Loyalty Club",
        tagline: "VIP Program · Preferred Members",
        backgroundColor: "#78350f",
        logoColor: "#fbbf24",
        align: "center",
      },
      {
        ...createDefaultBlock("text"),
        html: '<div style="text-align:center;padding:8px 0;"><p style="margin:0 0 6px;font-size:14px;color:#92400e;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;">Hello {{prenom}} 👋</p><p style="margin:0 0 16px;font-size:15px;color:#44403c;">Here is a summary of your loyalty balance</p><div style="display:inline-block;background:#78350f;border-radius:12px;padding:18px 36px;"><p style="margin:0 0 4px;font-size:13px;color:#fcd34d;font-weight:600;">YOUR AVAILABLE POINTS</p><p style="margin:0;font-size:48px;font-weight:900;color:#fbbf24;">{{points}}</p><p style="margin:4px 0 0;font-size:12px;color:#d97706;">Status: <strong style="color:#fbbf24;">{{statut_vip}}</strong></p></div></div>',
        padding: { top: 32, right: 32, bottom: 24, left: 32 },
      },
      {
        ...createDefaultBlock("text"),
        html: '<h3 style="margin:0 0 4px;font-size:16px;font-weight:700;text-align:center;color:#1c1917;">Your Reward Tiers</h3>',
        padding: { top: 8, right: 32, bottom: 4, left: 32 },
      },
      {
        ...createDefaultBlock("columns"),
        layout: "3-33-33-33",
        columns: [
          {
            id: "col-loy-1",
            width: 33.33,
            title: "🥉 Bronze",
            text: "0 – 499 pts\n\n• 5% off purchases\n• Priority delivery\n• Access to private sales",
            imageSrc: "",
            buttonText: "",
            buttonUrl: "#",
            backgroundColor: "#fef9c3",
          },
          {
            id: "col-loy-2",
            width: 33.33,
            title: "🥈 Silver",
            text: "500 – 999 pts\n\n• 10% off purchases\n• Free shipping\n• Birthday gifts",
            imageSrc: "",
            buttonText: "",
            buttonUrl: "#",
            backgroundColor: "#fef3c7",
          },
          {
            id: "col-loy-3",
            width: 33.33,
            title: "🥇 Gold VIP",
            text: "1000+ pts\n\n• 15% off purchases\n• Dedicated advisor\n• Exclusive access to new arrivals",
            imageSrc: "",
            buttonText: "",
            buttonUrl: "#",
            backgroundColor: "#fde68a",
          },
        ],
      },
      {
        ...createDefaultBlock("divider"),
        color: "#fde68a",
      },
      {
        ...createDefaultBlock("text"),
        html: '<div style="background:#fffbeb;border:2px solid #fbbf24;border-radius:10px;padding:16px 24px;text-align:center;"><p style="margin:0 0 6px;font-size:14px;font-weight:700;color:#92400e;">⏰ Exclusive Member Offer</p><p style="margin:0 0 8px;font-size:15px;color:#44403c;">Use your points before <strong>{{date_expiration}}</strong> and enjoy {{offre_speciale}}.</p></div>',
        padding: { top: 8, right: 32, bottom: 16, left: 32 },
      },
      {
        ...createDefaultBlock("button"),
        text: "🏆 Use My Points Now",
        backgroundColor: "#ca8a04",
        textColor: "#ffffff",
        align: "center",
      },
      {
        ...createDefaultBlock("footer"),
        backgroundColor: "#fefce8",
        legalText:
          "You are receiving this email as a member of our loyalty program. Points are valid for 12 months after they are awarded.",
      },
    ],
  }),
];

export function getBuilderTemplate(id) {
  return BUILDER_TEMPLATES.find((t) => t.id === id) || null;
}

export function instantiateTemplate(id) {
  const template = getBuilderTemplate(id);
  if (!template) return null;
  return cloneDocumentWithFreshIds(template.document);
}
