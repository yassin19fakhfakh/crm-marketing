const BLOCK_PADDING = { top: 24, right: 32, bottom: 24, left: 32 };
const BLOCK_BORDER = { width: 0, style: "solid", color: "#d3dfeb", radius: 0 };

export const EMAIL_WIDTH = 600;
export const PREVIEW_WIDTHS = {
  desktop: 600,
  mobile: 320,
};

export const FONT_OPTIONS = [
  { label: "Arial", value: "Arial, Helvetica, sans-serif" },
  { label: "Helvetica", value: "Helvetica, Arial, sans-serif" },
  { label: "Verdana", value: "Verdana, Geneva, sans-serif" },
  { label: "Georgia", value: "Georgia, serif" },
  { label: "Times New Roman", value: "'Times New Roman', Times, serif" },
  { label: "Courier New", value: "'Courier New', Courier, monospace" },
];

export const FONT_SIZE_OPTIONS = [12, 14, 16, 18, 20, 24, 28, 32, 36, 42];

export const TEXT_ALIGN_OPTIONS = [
  { label: "Left", value: "left" },
  { label: "Center", value: "center" },
  { label: "Right", value: "right" },
  { label: "Justified", value: "justify" },
];

export const BUTTON_WIDTH_OPTIONS = [
  { label: "Auto", value: "auto" },
  { label: "Full Width", value: "full" },
];

export const IMAGE_WIDTH_OPTIONS = [
  { label: "Auto", value: "auto" },
  { label: "100%", value: "full" },
  { label: "Custom", value: "custom" },
];

export const SOCIAL_NETWORKS = [
  { id: "facebook", label: "Facebook", shortLabel: "f" },
  { id: "instagram", label: "Instagram", shortLabel: "ig" },
  { id: "twitter", label: "Twitter", shortLabel: "x" },
  { id: "linkedin", label: "LinkedIn", shortLabel: "in" },
  { id: "youtube", label: "YouTube", shortLabel: "yt" },
];

export const COLUMN_LAYOUT_PRESETS = {
  "1-col": { value: "1-col", label: "1 column", widths: [100] },
  "2-50-50": { value: "2-50-50", label: "2 columns 50/50", widths: [50, 50] },
  "2-60-40": { value: "2-60-40", label: "2 columns 60/40", widths: [60, 40] },
  "2-40-60": { value: "2-40-60", label: "2 columns 40/60", widths: [40, 60] },
  "2-70-30": { value: "2-70-30", label: "2 columns 70/30", widths: [70, 30] },
  "2-30-70": { value: "2-30-70", label: "2 columns 30/70", widths: [30, 70] },
  "3-33-33-33": {
    value: "3-33-33-33",
    label: "3 columns 33/33/33",
    widths: [33.33, 33.33, 33.33],
  },
  "4-25-25-25-25": {
    value: "4-25-25-25-25",
    label: "4 columns 25/25/25/25",
    widths: [25, 25, 25, 25],
  },
};

export const COLUMN_LAYOUT_OPTIONS = Object.values(COLUMN_LAYOUT_PRESETS);

export const PALETTE_SECTIONS = [
  {
    id: "structure",
    title: "Structure",
    items: [
      {
        type: "columns",
        variant: "1-col",
        label: "1 Column",
        hint: "Full-width 600px section",
      },
      {
        type: "columns",
        variant: "2-50-50",
        label: "2 Columns",
        hint: "Choose 50/50, 60/40, 40/60, 70/30 or 30/70 in Settings",
      },
      {
        type: "columns",
        variant: "3-33-33-33",
        label: "3 Columns",
        hint: "Three equal content areas",
      },
      {
        type: "columns",
        variant: "4-25-25-25-25",
        label: "4 Columns",
        hint: "Four compact cards",
      },
    ],
  },
  {
    id: "content",
    title: "Content",
    items: [
      { type: "text", label: "Text", hint: "Editable rich paragraph" },
      { type: "image", label: "Image", hint: "Standalone or clickable image" },
      { type: "button", label: "CTA Button", hint: "Email-compatible button" },
      { type: "divider", label: "Divider", hint: "Horizontal separator" },
      { type: "spacer", label: "Spacing", hint: "Vertical space" },
      {
        type: "imageText",
        label: "Image + Text",
        hint: "Visual on the left or right",
      },
      {
        type: "productGrid",
        label: "Product Grid",
        hint: "E-commerce cards with pricing",
      },
      { type: "header", label: "Header / Logo", hint: "Logo or brand name" },
      { type: "hero", label: "Hero Banner", hint: "Main banner + CTA" },
      { type: "social", label: "Social Links", hint: "Social networks" },
      { type: "footer", label: "Footer", hint: "Legal + unsubscribe" },
      { type: "menu", label: "Menu", hint: "Horizontal navigation" },
      {
        type: "video",
        label: "Video Thumbnail",
        hint: "Clickable video thumbnail",
      },
      {
        type: "countdown",
        label: "Countdown",
        hint: "Visual urgency placeholder",
      },
      {
        type: "testimonial",
        label: "Testimonial",
        hint: "Quote, avatar and signature",
      },
      {
        type: "html",
        label: "Custom HTML",
        hint: "Raw code for advanced cases",
      },
    ],
  },
];

export const DEFAULT_GLOBAL_STYLES = {
  bodyBackground: "#eef3f8",
  contentBackground: "#ffffff",
  defaultFont: FONT_OPTIONS[0].value,
  defaultTextColor: "#1b3046",
  primaryColor: "#0f6abf",
  linkColor: "#0f6abf",
  contentWidth: EMAIL_WIDTH,
  cardRadius: 12,
};

export function createBlockId(prefix = "block") {
  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

export function cloneDeep(value) {
  return JSON.parse(JSON.stringify(value));
}

const createBaseBlock = (type, label, overrides = {}) => ({
  id: createBlockId(type),
  type,
  label,
  backgroundColor: "#ffffff",
  padding: { ...BLOCK_PADDING },
  border: { ...BLOCK_BORDER },
  mobileHidden: false,
  ...overrides,
});

const createSocialLinks = () =>
  SOCIAL_NETWORKS.map((network) => ({
    id: createBlockId(network.id),
    network: network.id,
    label: network.label,
    url: "",
  }));

const createMenuItems = () => [
  { id: createBlockId("menu"), label: "New Arrivals", url: "#" },
  { id: createBlockId("menu"), label: "Best Sellers", url: "#" },
  { id: createBlockId("menu"), label: "Promotions", url: "#" },
  { id: createBlockId("menu"), label: "Contact", url: "#" },
];

const createProduct = (index) => ({
  id: createBlockId("product"),
  imageSrc: "",
  title: `Product ${index + 1}`,
  originalPrice: "129,00 EUR",
  salePrice: "69,00 EUR",
  badgeText: "-46%",
  badgeColor: "#ff6b57",
  buttonText: "Buy Now",
  buttonUrl: "#",
});

export function createColumnItems(layoutValue, existingColumns = []) {
  const preset =
    COLUMN_LAYOUT_PRESETS[layoutValue] || COLUMN_LAYOUT_PRESETS["2-50-50"];

  return preset.widths.map((width, index) => {
    const previous = existingColumns[index] || {};

    return {
      id: previous.id || createBlockId("col"),
      width,
      title: previous.title || `Column ${index + 1}`,
      text:
        previous.text ||
        "Add a title, body copy and link here to structure your email.",
      imageSrc: previous.imageSrc || "",
      buttonText: previous.buttonText || "En savoir plus",
      buttonUrl: previous.buttonUrl || "#",
      backgroundColor: previous.backgroundColor || "#f7fbff",
    };
  });
}

export function createDefaultBlock(type, variant) {
  switch (type) {
    case "columns":
      return createBaseBlock("columns", "Columns Section", {
        layout: variant || "2-50-50",
        columns: createColumnItems(variant || "2-50-50"),
      });

    case "text":
      return createBaseBlock("text", "Text", {
        html:
          "<p style=\"margin:0 0 12px;\">Add your main message, value proposition or offer here.</p><p style=\"margin:0;\">The builder will then generate complete email HTML compatible with email clients.</p>",
        fontFamily: FONT_OPTIONS[0].value,
        fontSize: 16,
        color: "#1b3046",
        lineHeight: 1.7,
        align: "left",
      });

    case "image":
      return createBaseBlock("image", "Image", {
        src: "",
        alt: "Image email",
        href: "",
        widthMode: "full",
        width: 320,
        align: "center",
        radius: 10,
      });

    case "button":
      return createBaseBlock("button", "CTA Button", {
        text: "Discover the Offer",
        href: "",
        backgroundColor: "#2563eb",
        textColor: "#ffffff",
        fontSize: 16,
        radius: 999,
        paddingX: 28,
        paddingY: 14,
        widthMode: "auto",
        align: "center",
      });

    case "divider":
      return createBaseBlock("divider", "Divider", {
        color: "#dbe6f1",
        thickness: 1,
        spacingTop: 8,
        spacingBottom: 8,
        lineStyle: "solid",
        padding: { top: 0, right: 32, bottom: 0, left: 32 },
      });

    case "spacer":
      return createBaseBlock("spacer", "Spacing", {
        height: 32,
        padding: { top: 0, right: 0, bottom: 0, left: 0 },
      });

    case "imageText":
      return createBaseBlock("imageText", "Image + Text", {
        layout: "image-left",
        imageSrc: "",
        imageAlt: "Product visual",
        imageWidth: 240,
        title: "Section Title",
        html:
          "<p style=\"margin:0 0 12px;\">Use this block to combine a visual, descriptive copy and a clear CTA.</p>",
        buttonText: "Learn More",
        buttonUrl: "#",
      });

    case "productGrid":
      return createBaseBlock("productGrid", "Product Grid", {
        heading: "Your Best Offers",
        columns: 2,
        cardBackground: "#ffffff",
        cardBorderColor: "#dbe6f1",
        products: [createProduct(0), createProduct(1)],
        padding: { top: 28, right: 24, bottom: 28, left: 24 },
      });

    case "header":
      return createBaseBlock("header", "Header / Logo", {
        logoText: "CRM Marketing",
        tagline: "Campaigns that convert",
        logoSrc: "",
        align: "center",
        backgroundColor: "#f7fbff",
        logoColor: "#0f6abf",
      });

    case "hero":
      return createBaseBlock("hero", "Hero Banner", {
        imageSrc: "",
        eyebrow: "EXCLUSIVE OFFER",
        title: "Showcase Your Flagship Offer",
        subtitle:
          "A clean visual hero that captures attention and guides readers to your product page.",
        buttonText: "Claim the Offer",
        buttonUrl: "#",
        textAlign: "center",
        overlayColor: "#17395c",
        textColor: "#ffffff",
        padding: { top: 46, right: 40, bottom: 46, left: 40 },
      });

    case "social":
      return createBaseBlock("social", "Social Links", {
        title: "Follow Us",
        links: createSocialLinks(),
        iconBackground: "#e8f2fd",
        iconColor: "#0f6abf",
      });

    case "footer":
      return createBaseBlock("footer", "Footer", {
        legalText:
          "You are receiving this email because you subscribed to our marketing communications.",
        unsubscribeText: "Unsubscribe",
        unsubscribeUrl: "#",
        address: "12 Rue du CRM, Tunis, Tunisie",
        backgroundColor: "#f7fbff",
      });

    case "menu":
      return createBaseBlock("menu", "Menu", {
        items: createMenuItems(),
        align: "center",
        textColor: "#0f6abf",
      });

    case "video":
      return createBaseBlock("video", "Video Thumbnail", {
        thumbnailSrc: "",
        videoUrl: "#",
        title: "Watch the Video",
        caption: "Click to watch the product presentation video.",
      });

    case "countdown":
      return createBaseBlock("countdown", "Countdown", {
        imageSrc: "",
        alt: "Countdown",
        href: "#",
        caption: "Offer valid for 12h 34m more",
      });

    case "testimonial":
      return createBaseBlock("testimonial", "Testimonial", {
        quote:
          "This format helped us double clicks while keeping a clean rendering in Gmail and Outlook.",
        author: "Leila M.",
        role: "Acquisition Manager",
        avatarSrc: "",
      });

    case "html":
      return createBaseBlock("html", "Custom HTML", {
        html: "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr><td style=\"padding:18px;border:1px dashed #8cb4db;color:#1b3046;font-family:Arial,Helvetica,sans-serif;font-size:14px;\">Add your custom email HTML here.</td></tr></table>",
      });

    default:
      return createBaseBlock("text", "Text");
  }
}

export function createEmptyDocument(overrides = {}) {
  return {
    version: 1,
    templateId: "blank",
    globalStyles: {
      ...DEFAULT_GLOBAL_STYLES,
      ...(overrides.globalStyles || {}),
    },
    blocks: overrides.blocks || [],
  };
}

export function cloneBlockWithFreshId(block) {
  const next = cloneDeep(block);
  next.id = createBlockId(block.type);

  if (Array.isArray(next.products)) {
    next.products = next.products.map((product) => ({
      ...product,
      id: createBlockId("product"),
    }));
  }

  if (Array.isArray(next.items)) {
    next.items = next.items.map((item) => ({
      ...item,
      id: createBlockId("item"),
    }));
  }

  if (Array.isArray(next.links)) {
    next.links = next.links.map((link) => ({
      ...link,
      id: createBlockId("link"),
    }));
  }

  if (Array.isArray(next.columns)) {
    next.columns = next.columns.map((column) => ({
      ...column,
      id: createBlockId("col"),
    }));
  }

  return next;
}

export function cloneDocumentWithFreshIds(documentState) {
  const next = cloneDeep(documentState);
  next.blocks = (next.blocks || []).map((block) => cloneBlockWithFreshId(block));
  return next;
}

export function updateBlockInDocument(documentState, blockId, updater) {
  const next = cloneDeep(documentState);
  next.blocks = next.blocks.map((block) => {
    if (block.id !== blockId) return block;
    const updated = typeof updater === "function" ? updater(block) : updater;
    return { ...block, ...updated };
  });
  return next;
}

export function removeBlockFromDocument(documentState, blockId) {
  const next = cloneDeep(documentState);
  next.blocks = next.blocks.filter((block) => block.id !== blockId);
  return next;
}

export function insertBlockAt(documentState, block, index) {
  const next = cloneDeep(documentState);
  const safeIndex = Math.max(0, Math.min(index, next.blocks.length));
  next.blocks.splice(safeIndex, 0, block);
  return next;
}

export function moveBlockInDocument(documentState, blockId, toIndex) {
  const next = cloneDeep(documentState);
  const fromIndex = next.blocks.findIndex((block) => block.id === blockId);
  if (fromIndex === -1) return next;

  const [moved] = next.blocks.splice(fromIndex, 1);
  const safeIndex = Math.max(0, Math.min(toIndex, next.blocks.length));
  next.blocks.splice(safeIndex, 0, moved);
  return next;
}

export function duplicateBlockInDocument(documentState, blockId) {
  const next = cloneDeep(documentState);
  const sourceIndex = next.blocks.findIndex((block) => block.id === blockId);
  if (sourceIndex === -1) return { nextDocument: next, duplicatedId: null };

  const duplicated = cloneBlockWithFreshId(next.blocks[sourceIndex]);
  next.blocks.splice(sourceIndex + 1, 0, duplicated);

  return { nextDocument: next, duplicatedId: duplicated.id };
}

export function getBlockById(documentState, blockId) {
  return (
    documentState.blocks.find((block) => block.id === blockId) || null
  );
}

export function updateDocumentGlobalStyles(documentState, updates) {
  return {
    ...cloneDeep(documentState),
    globalStyles: {
      ...documentState.globalStyles,
      ...updates,
    },
  };
}
