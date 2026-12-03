import {
  COLUMN_LAYOUT_PRESETS,
  DEFAULT_GLOBAL_STYLES,
  EMAIL_WIDTH,
  SOCIAL_NETWORKS,
} from "./blockDefaults";
import {
  resolveAccentColor,
  resolveAccentLineColor,
  resolveBlockBackground,
  resolveCardBackground,
  resolveFontFamily,
  resolveGlobalStyles,
  resolveLinkColor,
  resolveTextBlockStyles,
  resolveTextColor,
} from "./styleResolver";

const escapeHtml = (value = "") =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const stripHtml = (value = "") =>
  String(value)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const toPixel = (value, fallback = 0) => {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? `${numeric}px` : `${fallback}px`;
};

const toPaddingString = (padding = {}) =>
  `${toPixel(padding.top, 0)} ${toPixel(padding.right, 0)} ${toPixel(
    padding.bottom,
    0,
  )} ${toPixel(padding.left, 0)}`;

const toBorderString = (border = {}) => {
  const width = Number(border.width || 0);
  if (!width) return "none";
  return `${width}px ${border.style || "solid"} ${border.color || "#d3dfeb"}`;
};

const joinStyles = (styles) =>
  Object.entries(styles)
    .filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    )
    .map(([key, value]) => `${key}:${value}`)
    .join(";");

const safeUrl = (value) => {
  const url = String(value || "").trim();
  return url || "#";
};

const renderPlaceholder = (label) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;max-width:100%;table-layout:fixed;"><tr><td style="box-sizing:border-box;border:1px dashed #9dc2e4;background:#f7fbff;padding:22px;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#5d7692;word-break:break-word;">${escapeHtml(label)}</td></tr></table>`;

const renderBulletproofButton = ({
  text,
  href,
  backgroundColor,
  textColor,
  fontSize,
  radius,
  paddingX,
  paddingY,
  widthMode,
  align,
  fontFamily = "Arial,Helvetica,sans-serif",
  fallbackWidth = 240,
}) => {
  const buttonText = escapeHtml(text || "Click Here");
  const url = safeUrl(href);
  const textSize = Number(fontSize || 16);
  const innerWidth =
    widthMode === "full"
      ? fallbackWidth
      : Math.max(
          140,
          Math.round(buttonText.length * (textSize * 0.72) + paddingX * 2),
        );

  const displayStyle = widthMode === "full" ? "block" : "inline-block";
  const anchorWidth = widthMode === "full" ? "width:100%;" : "";

  return `
    <table role="presentation" cellpadding="0" cellspacing="0" align="${align || "center"}" ${widthMode === "full" ? 'width="100%"' : ""} style="border-collapse:collapse;">
      <tr>
        <td align="${align || "center"}">
          <!--[if mso]>
          <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" href="${escapeHtml(
            url,
          )}" style="height:${Math.round(Number(paddingY || 14) * 2 + textSize * 1.6)}px;v-text-anchor:middle;width:${Math.max(
            160,
            innerWidth,
          )}px;" arcsize="${Math.max(
            0,
            Math.min(50, Math.round(Number(radius || 0) / 2)),
          )}%" stroke="f" fillcolor="${backgroundColor || "#0f6abf"}">
            <w:anchorlock/>
            <center style="color:${textColor || "#ffffff"};font-family:${fontFamily};font-size:${textSize}px;font-weight:bold;">
              ${buttonText}
            </center>
          </v:roundrect>
          <![endif]-->
          <!--[if !mso]><!-- -->
          <a href="${escapeHtml(url)}" style="background:${backgroundColor || "#0f6abf"};border-radius:${toPixel(
            radius,
            0,
          )};color:${textColor || "#ffffff"};display:${displayStyle};${anchorWidth}font-family:${fontFamily};font-size:${textSize}px;font-weight:700;line-height:1.2;white-space:${widthMode === "full" ? "normal" : "nowrap"};padding:${toPixel(
            paddingY,
            14,
          )} ${toPixel(
            paddingX,
            28,
          )};text-align:center;text-decoration:none;box-sizing:border-box;">
            ${buttonText}
          </a>
          <!--<![endif]-->
        </td>
      </tr>
    </table>
  `;
};

const renderContainerRow = (block, innerHtml, context, overrides = {}) => {
  const globalStyles = context?.globalStyles || DEFAULT_GLOBAL_STYLES;
  const cellStyles = joinStyles({
    background:
      overrides.background || resolveBlockBackground(block, globalStyles),
    padding: overrides.padding || toPaddingString(block.padding),
    border: overrides.border || toBorderString(block.border),
    borderRadius: Number(block.border?.radius || 0)
      ? toPixel(block.border.radius, 0)
      : undefined,
  });

  const rowClass = block.mobileHidden ? ' class="hide-mobile"' : "";

  return `<tr${rowClass}><td style="${cellStyles}">${innerHtml}</td></tr>`;
};

const renderColumns = (widths, columnHtml) => `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;max-width:100%;table-layout:fixed;">
    <tr>
      ${columnHtml
        .map(
          (cell, index) => `
            <td class="stack-column" valign="top" width="${Math.round(
              widths[index],
            )}%" style="width:${widths[index]}%;max-width:${widths[index]}%;padding:${index === 0 ? "0 8px 0 0" : index === columnHtml.length - 1 ? "0 0 0 8px" : "0 8px"};box-sizing:border-box;">
              ${cell}
            </td>
          `,
        )
        .join("")}
    </tr>
  </table>
`;

const renderImageMarkup = ({
  src,
  alt,
  href,
  widthMode,
  width,
  radius,
  align,
}) => {
  if (!String(src || "").trim()) {
    return renderPlaceholder("Add an image");
  }

  const imageMarkup = `<img src="${escapeHtml(src)}" alt="${escapeHtml(
    alt || "Image email",
  )}" ${
    widthMode === "custom"
      ? `width="${Math.max(40, Number(width || 320))}"`
      : ""
  } style="display:block;border:0;outline:none;text-decoration:none;height:auto;border-radius:${toPixel(
    radius,
    0,
  )};width:${
    widthMode === "full"
      ? "100%"
      : widthMode === "custom"
        ? `${Number(width || 320)}px`
        : "auto"
  };max-width:${
    widthMode === "full"
      ? "100%"
      : widthMode === "custom"
        ? `${Number(width || 320)}px`
        : "100%"
  };box-sizing:border-box;">`;

  const wrappedImage = href
    ? `<a href="${escapeHtml(safeUrl(href))}" style="text-decoration:none;">${imageMarkup}</a>`
    : imageMarkup;

  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;max-width:100%;table-layout:fixed;">
      <tr>
        <td align="${align || "center"}">${wrappedImage}</td>
      </tr>
    </table>
  `;
};

const renderHeaderBlock = (block, context) => {
  const globalStyles = context?.globalStyles || DEFAULT_GLOBAL_STYLES;
  const defaultFont = resolveFontFamily(null, globalStyles);
  const defaultTextColor = resolveTextColor(null, globalStyles);
  const logoColor = resolveLinkColor(block.logoColor, globalStyles);
  const logo =
    String(block.logoSrc || "").trim() !== ""
      ? `<img src="${escapeHtml(block.logoSrc)}" alt="${escapeHtml(
          block.logoText || "Logo",
        )}" style="display:block;border:0;height:auto;max-width:180px;width:100%;margin:0 auto 10px;">`
      : `<span style="display:inline-block;font-family:${escapeHtml(defaultFont)};font-size:28px;font-weight:800;color:${escapeHtml(
          logoColor,
        )};letter-spacing:0.02em;">${escapeHtml(block.logoText || "CRM Marketing")}</span>`;

  return renderContainerRow(
    block,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <tr><td align="${block.align || "center"}">${logo}</td></tr>
      ${
        block.tagline
          ? `<tr><td align="${block.align || "center"}" style="padding-top:8px;font-family:${escapeHtml(defaultFont)};font-size:13px;line-height:1.6;color:${escapeHtml(defaultTextColor)};">${escapeHtml(
              block.tagline,
            )}</td></tr>`
          : ""
      }
    </table>`,
    context,
  );
};

const renderTextBlock = (block, context) => {
  const textStyles = resolveTextBlockStyles(
    block,
    context?.globalStyles || DEFAULT_GLOBAL_STYLES,
  );

  return renderContainerRow(
    block,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <tr>
        <td class="builder-text" style="${joinStyles({
          fontFamily: textStyles.fontFamily,
          fontSize: toPixel(block.fontSize, 16),
          lineHeight: String(block.lineHeight || 1.7),
          color: textStyles.color,
          textAlign: block.align || "left",
        })}">
          ${block.html || ""}
        </td>
      </tr>
    </table>`,
    context,
  );
};

const renderImageBlock = (block, context) =>
  renderContainerRow(
    block,
    renderImageMarkup({
      src: block.src,
      alt: block.alt,
      href: block.href,
      widthMode: block.widthMode,
      width: block.width,
      radius: block.radius,
      align: block.align,
    }),
    context,
  );

const renderButtonBlock = (block, context) => {
  const globalStyles = context?.globalStyles || DEFAULT_GLOBAL_STYLES;
  const defaultFont = resolveFontFamily(null, globalStyles);

  return renderContainerRow(
    block,
    renderBulletproofButton({
      text: block.text,
      href: block.href,
      backgroundColor: resolveAccentColor(block.backgroundColor, globalStyles),
      textColor: block.textColor,
      fontSize: block.fontSize,
      fontFamily: defaultFont,
      radius: block.radius,
      paddingX: block.paddingX,
      paddingY: block.paddingY,
      widthMode: block.widthMode,
      align: block.align,
      fallbackWidth: EMAIL_WIDTH - 64,
    }),
    context,
  );
};

const renderDividerBlock = (block, context) =>
  renderContainerRow(
    block,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <tr><td style="padding:${toPixel(block.spacingTop, 8)} 0 ${toPixel(
        block.spacingBottom,
        8,
      )};"><div style="border-top:${Math.max(
        1,
        Number(block.thickness || 1),
      )}px ${block.lineStyle || "solid"} ${resolveAccentLineColor(
        block.color,
        context?.globalStyles || DEFAULT_GLOBAL_STYLES,
      )};line-height:1px;font-size:1px;">&nbsp;</div></td></tr>
    </table>`,
    context,
    { padding: toPaddingString(block.padding) },
  );

const renderSpacerBlock = (block, context) =>
  renderContainerRow(
    block,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;"><tr><td height="${Math.max(
      10,
      Number(block.height || 32),
    )}" style="font-size:0;line-height:0;">&nbsp;</td></tr></table>`,
    context,
    { padding: "0" },
  );

const renderImageTextBlock = (block, context) => {
  const globalStyles = context?.globalStyles || DEFAULT_GLOBAL_STYLES;
  const defaultFont = resolveFontFamily(null, globalStyles);
  const defaultTextColor = resolveTextColor(null, globalStyles);
  const linkColor = resolveAccentColor(null, globalStyles);
  const imageColumn = renderImageMarkup({
    src: block.imageSrc,
    alt: block.imageAlt,
    widthMode: "full",
    radius: 12,
    align: "center",
  });

  const textColumn = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <tr><td style="font-family:${escapeHtml(defaultFont)};font-size:24px;line-height:1.3;font-weight:800;color:${escapeHtml(defaultTextColor)};padding-bottom:12px;">${escapeHtml(
        block.title || "Section Title",
      )}</td></tr>
      <tr><td class="builder-text" style="font-family:${escapeHtml(defaultFont)};font-size:15px;line-height:1.7;color:${escapeHtml(defaultTextColor)};">${block.html || ""}</td></tr>
      ${
        block.buttonText
          ? `<tr><td style="padding-top:18px;">${renderBulletproofButton({
              text: block.buttonText,
              href: block.buttonUrl,
              backgroundColor: linkColor,
              textColor: "#ffffff",
              fontSize: 15,
              fontFamily: defaultFont,
              radius: 999,
              paddingX: 24,
              paddingY: 12,
              widthMode: "auto",
              align: "left",
            })}</td></tr>`
          : ""
      }
    </table>
  `;

  const leftFirst = block.layout !== "image-right";

  return renderContainerRow(
    block,
    renderColumns(
      [42, 58],
      leftFirst ? [imageColumn, textColumn] : [textColumn, imageColumn],
    ),
    context,
  );
};

const renderColumnsBlock = (block, context) => {
  const globalStyles = context?.globalStyles || DEFAULT_GLOBAL_STYLES;
  const defaultFont = resolveFontFamily(null, globalStyles);
  const defaultTextColor = resolveTextColor(null, globalStyles);
  const linkColor = resolveAccentColor(null, globalStyles);
  const preset =
    COLUMN_LAYOUT_PRESETS[block.layout] || COLUMN_LAYOUT_PRESETS["2-50-50"];

  const cells = (block.columns || [])
    .map((column, index) => {
      const cellPadding =
        index === 0
          ? "0 8px 0 0"
          : index === (block.columns || []).length - 1
            ? "0 0 0 8px"
            : "0 8px";

      return `
        <td class="stack-column" valign="top" width="${Math.round(
          preset.widths[index] || 100,
        )}%" style="width:${preset.widths[index] || 100}%;padding:${cellPadding};height:100%;">
          <table role="presentation" width="100%" height="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;background:${escapeHtml(resolveCardBackground(column.backgroundColor, globalStyles))};border:1px solid #dbe6f1;border-radius:12px;height:100%;">
            ${
              column.imageSrc
                ? `<tr><td style="padding:12px 12px 0;">${renderImageMarkup({
                    src: column.imageSrc,
                    alt: column.title,
                    widthMode: "full",
                    radius: 10,
                    align: "center",
                  })}</td></tr>`
                : `<tr><td style="padding:18px 18px 0;">${renderPlaceholder(
                    "Optional image",
                  )}</td></tr>`
            }
            <tr>
              <td style="padding:${column.imageSrc ? "12px 12px 0" : "12px 18px 0"};font-family:${escapeHtml(defaultFont)};">
                <div style="font-size:18px;line-height:1.3;font-weight:800;color:${escapeHtml(defaultTextColor)};margin:0 0 10px;">${escapeHtml(
                  column.title || "Title",
                )}</div>
                <div style="font-size:14px;line-height:1.7;color:${escapeHtml(defaultTextColor)};margin:0;">${escapeHtml(
                  column.text || "",
                )}</div>
              </td>
            </tr>
            <tr>
              <td height="100%" style="height:100%;font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            ${
              column.buttonText
                ? `<tr><td style="padding:14px ${column.imageSrc ? "12px" : "18px"} ${column.imageSrc ? "12px" : "18px"};">${renderBulletproofButton({
                    text: column.buttonText,
                    href: column.buttonUrl,
                    backgroundColor: linkColor,
                    textColor: "#ffffff",
                    fontSize: 14,
                    fontFamily: defaultFont,
                    radius: 999,
                    paddingX: 16,
                    paddingY: 10,
                    widthMode: "auto",
                    align: "left",
                    fallbackWidth: 160,
                  })}</td></tr>`
                : `<tr><td style="height:${column.imageSrc ? "12px" : "18px"};line-height:${column.imageSrc ? "12px" : "18px"};font-size:0;">&nbsp;</td></tr>`
            }
          </table>
        </td>
      `;
    })
    .join("");

  return renderContainerRow(
    block,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <tr>${cells}</tr>
    </table>`,
    context,
  );
};

const renderProductCard = (product, block = {}, context) => {
  const globalStyles = context?.globalStyles || DEFAULT_GLOBAL_STYLES;
  const defaultFont = resolveFontFamily(null, globalStyles);
  const defaultTextColor = resolveTextColor(null, globalStyles);
  const linkColor = resolveAccentColor(null, globalStyles);
  const cardBackground = resolveCardBackground(block.cardBackground, globalStyles);
  const cardBorderColor = block.cardBorderColor || "#dbe6f1";
  const darkCard =
    String(cardBackground).toLowerCase() === "#1e293b" ||
    String(cardBackground).toLowerCase() === "#0f172a";
  const titleColor = darkCard ? "#f8fafc" : defaultTextColor;
  const oldPriceColor = darkCard ? "#94a3b8" : "#91a3b5";
  const salePriceColor = darkCard ? "#facc15" : linkColor;
  const buttonBackground = darkCard ? "#facc15" : linkColor;
  const buttonTextColor = darkCard ? "#1e293b" : "#ffffff";

  return `
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:${escapeHtml(cardBackground)};border:1px solid ${escapeHtml(cardBorderColor)};border-radius:12px;overflow:hidden;">
    <tr>
      <td style="padding:0;position:relative;">
        ${
          product.imageSrc
            ? `<img src="${escapeHtml(product.imageSrc)}" alt="${escapeHtml(
                product.title || "Product",
              )}" style="display:block;width:100%;height:auto;border:0;">`
            : `<div style="padding:38px 20px;background:${escapeHtml(
                darkCard ? "#334155" : "#f7fbff",
              )};font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;text-align:center;color:${escapeHtml(
                darkCard ? "#cbd5e1" : "#6a7f96",
              )};">Add a product image</div>`
        }
      </td>
    </tr>
    <tr>
      <td style="padding:14px 14px 18px;font-family:${escapeHtml(defaultFont)};">
        <div style="display:inline-block;background:${escapeHtml(
          resolveAccentColor(product.badgeColor, globalStyles),
        )};color:#ffffff;font-size:11px;font-weight:700;padding:4px 8px;border-radius:999px;margin-bottom:10px;">${escapeHtml(
          product.badgeText || "-30%",
        )}</div>
        <div style="font-size:15px;line-height:1.5;color:${escapeHtml(
          titleColor,
        )};font-weight:700;margin-bottom:10px;">${escapeHtml(
          product.title || "Product",
        )}</div>
        <div style="margin-bottom:14px;">
          <span style="font-size:13px;color:${escapeHtml(
            oldPriceColor,
          )};text-decoration:line-through;padding-right:8px;">${escapeHtml(
            product.originalPrice || "",
          )}</span>
          <span style="font-size:20px;color:${escapeHtml(
            salePriceColor,
          )};font-weight:800;">${escapeHtml(
            product.salePrice || "",
          )}</span>
        </div>
        ${renderBulletproofButton({
          text: product.buttonText || "Buy Now",
          href: product.buttonUrl,
          backgroundColor: buttonBackground,
          textColor: buttonTextColor,
          fontSize: 14,
          fontFamily: defaultFont,
          radius: 999,
          paddingX: 14,
          paddingY: 10,
          widthMode: "full",
          align: "center",
          fallbackWidth: 220,
        })}
      </td>
    </tr>
  </table>
`;
};

const renderProductGridBlock = (block, context) => {
  const globalStyles = context?.globalStyles || DEFAULT_GLOBAL_STYLES;
  const defaultFont = resolveFontFamily(null, globalStyles);
  const defaultTextColor = resolveTextColor(null, globalStyles);
  const columnCount = Math.max(1, Math.min(4, Number(block.columns || 2)));
  const widths = Array.from({ length: columnCount }, () => 100 / columnCount);
  const products = block.products || [];
  const rows = [];

  for (let index = 0; index < products.length; index += columnCount) {
    const slice = products.slice(index, index + columnCount);
    const html = renderColumns(
      widths.slice(0, slice.length),
      slice.map((product) => renderProductCard(product, block, context)),
    );
    rows.push(
      `<tr><td style="padding-top:${index === 0 ? "0" : "16px"};">${html}</td></tr>`,
    );
  }

  return renderContainerRow(
    block,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      ${
        block.heading
          ? `<tr><td style="padding-bottom:18px;font-family:${escapeHtml(defaultFont)};font-size:26px;line-height:1.2;color:${escapeHtml(defaultTextColor)};font-weight:800;text-align:center;">${escapeHtml(
              block.heading,
            )}</td></tr>`
          : ""
      }
      ${rows.join("")}
    </table>`,
    context,
  );
};

const renderHeroBlock = (block, context) => {
  const globalStyles = context?.globalStyles || DEFAULT_GLOBAL_STYLES;
  const defaultFont = resolveFontFamily(null, globalStyles);
  const overlayColor = resolveAccentColor(block.overlayColor, globalStyles);
  const buttonHtml = renderBulletproofButton({
    text: block.buttonText,
    href: block.buttonUrl,
    backgroundColor: "#ffffff",
    textColor: overlayColor,
    fontSize: 16,
    fontFamily: defaultFont,
    radius: 999,
    paddingX: 28,
    paddingY: 14,
    widthMode: "auto",
    align: block.textAlign || "center",
    fallbackWidth: 220,
  });

  const content = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      ${
        block.eyebrow
          ? `<tr><td align="${block.textAlign || "center"}" style="font-family:${escapeHtml(defaultFont)};font-size:12px;line-height:1.2;font-weight:700;letter-spacing:0.16em;color:#dbeafe;padding-bottom:12px;text-transform:uppercase;">${escapeHtml(
              block.eyebrow,
            )}</td></tr>`
          : ""
      }
      <tr><td align="${block.textAlign || "center"}" style="font-family:${escapeHtml(defaultFont)};font-size:34px;line-height:1.15;font-weight:800;color:${escapeHtml(
        block.textColor || "#ffffff",
      )};padding-bottom:16px;">${escapeHtml(
        block.title || "Hero title",
      )}</td></tr>
      <tr><td align="${block.textAlign || "center"}" style="font-family:${escapeHtml(defaultFont)};font-size:16px;line-height:1.7;color:${escapeHtml(
        block.textColor || "#ffffff",
      )};padding-bottom:24px;">${escapeHtml(block.subtitle || "")}</td></tr>
      ${
        block.buttonText
          ? `<tr><td align="${block.textAlign || "center"}">${buttonHtml}</td></tr>`
          : ""
      }
    </table>
  `;

  const background = block.imageSrc
    ? `background:url('${escapeHtml(
        block.imageSrc,
      )}') center/cover no-repeat ${overlayColor}`
    : overlayColor;

  return renderContainerRow(block, content, context, {
    background,
    padding: toPaddingString(block.padding),
    border: "none",
  });
};

const renderSocialBlock = (block, context) => {
  const globalStyles = context?.globalStyles || DEFAULT_GLOBAL_STYLES;
  const defaultFont = resolveFontFamily(null, globalStyles);
  const defaultTextColor = resolveTextColor(null, globalStyles);
  const linkColor = resolveLinkColor(block.iconColor, globalStyles);
  const links = (block.links || []).filter((item) => item.url || item.label);
  const itemsHtml = links.length
    ? links
        .map((link) => {
          const network =
            SOCIAL_NETWORKS.find((item) => item.id === link.network) ||
            SOCIAL_NETWORKS[0];

          return `<td align="center" style="padding:0 6px;">
            <a href="${escapeHtml(safeUrl(link.url))}" style="display:inline-block;width:38px;height:38px;line-height:38px;border-radius:50%;background:${escapeHtml(
              block.iconBackground || "#e8f2fd",
            )};color:${escapeHtml(
              linkColor,
            )};font-family:${escapeHtml(defaultFont)};font-size:13px;font-weight:800;text-decoration:none;text-transform:uppercase;">${escapeHtml(
              network.shortLabel,
            )}</a>
          </td>`;
        })
        .join("")
    : `<td>${renderPlaceholder("Add your social links")}</td>`;

  return renderContainerRow(
    block,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      ${
        block.title
          ? `<tr><td align="center" style="padding-bottom:14px;font-family:${escapeHtml(defaultFont)};font-size:16px;line-height:1.4;font-weight:700;color:${escapeHtml(defaultTextColor)};">${escapeHtml(
              block.title,
            )}</td></tr>`
          : ""
      }
      <tr><td align="center"><table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;"><tr>${itemsHtml}</tr></table></td></tr>
    </table>`,
    context,
  );
};

const renderFooterBlock = (block, context) => {
  const globalStyles = context?.globalStyles || DEFAULT_GLOBAL_STYLES;
  const defaultFont = resolveFontFamily(null, globalStyles);
  const defaultTextColor = resolveTextColor(null, globalStyles);
  const linkColor = resolveLinkColor(null, globalStyles);

  return renderContainerRow(
    block,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      ${
        block.legalText
          ? `<tr><td align="center" style="font-family:${escapeHtml(defaultFont)};font-size:12px;line-height:1.7;color:${escapeHtml(defaultTextColor)};padding-bottom:8px;">${escapeHtml(
              block.legalText,
            )}</td></tr>`
          : ""
      }
      ${
        block.address
          ? `<tr><td align="center" style="font-family:${escapeHtml(defaultFont)};font-size:12px;line-height:1.7;color:${escapeHtml(defaultTextColor)};padding-bottom:8px;">${escapeHtml(
              block.address,
            )}</td></tr>`
          : ""
      }
      <tr><td align="center" style="font-family:${escapeHtml(defaultFont)};font-size:12px;line-height:1.7;">
        <a href="${escapeHtml(
          safeUrl(block.unsubscribeUrl),
        )}" style="color:${escapeHtml(linkColor)};text-decoration:none;font-weight:700;">${escapeHtml(
          block.unsubscribeText || "Se desabonner",
        )}</a>
      </td></tr>
    </table>`,
    context,
  );
};

const renderMenuBlock = (block, context) => {
  const globalStyles = context?.globalStyles || DEFAULT_GLOBAL_STYLES;
  const defaultFont = resolveFontFamily(null, globalStyles);
  const linkColor = resolveLinkColor(block.textColor, globalStyles);
  const items = (block.items || []).filter((item) => item.label);
  const cells = items.length
    ? items
        .map(
          (item) => `
            <td align="${block.align || "center"}" style="padding:0 12px 8px;">
              <a href="${escapeHtml(safeUrl(item.url))}" style="font-family:${escapeHtml(defaultFont)};font-size:14px;line-height:1.4;font-weight:700;color:${escapeHtml(
                linkColor,
              )};text-decoration:none;">${escapeHtml(item.label)}</a>
            </td>
          `,
        )
        .join("")
    : `<td>${renderPlaceholder("Add navigation links")}</td>`;

  return renderContainerRow(
    block,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;"><tr><td align="${
      block.align || "center"
    }"><table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;"><tr>${cells}</tr></table></td></tr></table>`,
    context,
  );
};

const renderVideoBlock = (block, context) => {
  const globalStyles = context?.globalStyles || DEFAULT_GLOBAL_STYLES;
  const defaultFont = resolveFontFamily(null, globalStyles);
  const defaultTextColor = resolveTextColor(null, globalStyles);

  return renderContainerRow(
    block,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <tr><td>${renderImageMarkup({
        src: block.thumbnailSrc,
        alt: block.title || "Video",
        href: block.videoUrl,
        widthMode: "full",
        radius: 12,
        align: "center",
      })}</td></tr>
      ${
        block.title
          ? `<tr><td style="padding-top:14px;font-family:${escapeHtml(defaultFont)};font-size:20px;line-height:1.3;font-weight:800;color:${escapeHtml(defaultTextColor)};text-align:center;">${escapeHtml(
              block.title,
            )}</td></tr>`
          : ""
      }
      ${
        block.caption
          ? `<tr><td style="padding-top:8px;font-family:${escapeHtml(defaultFont)};font-size:14px;line-height:1.7;color:${escapeHtml(defaultTextColor)};text-align:center;">${escapeHtml(
              block.caption,
            )}</td></tr>`
          : ""
      }
    </table>`,
    context,
  );
};

const renderCountdownBlock = (block, context) => {
  const globalStyles = context?.globalStyles || DEFAULT_GLOBAL_STYLES;
  const defaultFont = resolveFontFamily(null, globalStyles);
  const defaultTextColor = resolveTextColor(null, globalStyles);

  return renderContainerRow(
    block,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <tr><td>${renderImageMarkup({
        src: block.imageSrc,
        alt: block.alt,
        href: block.href,
        widthMode: "full",
        radius: 12,
        align: "center",
      })}</td></tr>
      ${
        block.caption
          ? `<tr><td style="padding-top:14px;font-family:${escapeHtml(defaultFont)};font-size:16px;line-height:1.5;font-weight:700;color:${escapeHtml(defaultTextColor)};text-align:center;">${escapeHtml(
              block.caption,
            )}</td></tr>`
          : ""
      }
    </table>`,
    context,
  );
};

const renderTestimonialBlock = (block, context) => {
  const globalStyles = context?.globalStyles || DEFAULT_GLOBAL_STYLES;
  const defaultFont = resolveFontFamily(null, globalStyles);
  const defaultTextColor = resolveTextColor(null, globalStyles);
  const linkColor = resolveLinkColor(null, globalStyles);

  return renderContainerRow(
    block,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <tr><td style="font-family:${escapeHtml(defaultFont)};font-size:24px;line-height:1.6;color:${escapeHtml(defaultTextColor)};text-align:center;padding-bottom:18px;">&ldquo;${escapeHtml(
        block.quote || "",
      )}&rdquo;</td></tr>
      <tr><td align="center">
        ${
          block.avatarSrc
            ? `<img src="${escapeHtml(block.avatarSrc)}" alt="${escapeHtml(
                block.author || "Avatar",
              )}" width="64" style="display:block;width:64px;height:64px;border-radius:50%;margin:0 auto 12px;">`
            : `<div style="display:inline-block;width:64px;height:64px;line-height:64px;border-radius:50%;background:#e8f2fd;color:${escapeHtml(linkColor)};font-family:${escapeHtml(defaultFont)};font-size:22px;font-weight:800;text-transform:uppercase;margin-bottom:12px;">${escapeHtml(
                String(block.author || "T").slice(0, 1),
              )}</div>`
        }
      </td></tr>
      <tr><td style="font-family:${escapeHtml(defaultFont)};font-size:16px;line-height:1.4;color:${escapeHtml(defaultTextColor)};font-weight:800;text-align:center;">${escapeHtml(
        block.author || "",
      )}</td></tr>
      ${
        block.role
          ? `<tr><td style="padding-top:4px;font-family:${escapeHtml(defaultFont)};font-size:13px;line-height:1.5;color:${escapeHtml(defaultTextColor)};text-align:center;">${escapeHtml(
              block.role,
            )}</td></tr>`
          : ""
      }
    </table>`,
    context,
  );
};

const renderHtmlBlock = (block, context) =>
  renderContainerRow(block, block.html || "", context);

const blockRenderers = {
  header: renderHeaderBlock,
  text: renderTextBlock,
  image: renderImageBlock,
  button: renderButtonBlock,
  divider: renderDividerBlock,
  spacer: renderSpacerBlock,
  imageText: renderImageTextBlock,
  columns: renderColumnsBlock,
  productGrid: renderProductGridBlock,
  hero: renderHeroBlock,
  social: renderSocialBlock,
  footer: renderFooterBlock,
  menu: renderMenuBlock,
  video: renderVideoBlock,
  countdown: renderCountdownBlock,
  testimonial: renderTestimonialBlock,
  html: renderHtmlBlock,
};

export function generateEmailHtml(documentState, meta = {}) {
  const globalStyles = resolveGlobalStyles(documentState?.globalStyles || {});
  const bodyBackground = globalStyles.bodyBackground;
  const contentBackground = globalStyles.contentBackground;
  const defaultFont = globalStyles.defaultFont;
  const defaultTextColor = globalStyles.defaultTextColor;
  const linkColor = globalStyles.linkColor;
  const contentWidth = globalStyles.contentWidth;
  const cardRadius = globalStyles.cardRadius;
  const renderContext = { globalStyles };

  const subject = stripHtml(meta.subject || "Email Campaign");
  const preHeader = stripHtml(meta.preHeader || "");
  const blocks = (documentState?.blocks || [])
    .map((block) => {
      const renderer = blockRenderers[block.type];
      return renderer ? renderer(block, renderContext) : "";
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="fr">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <title>${escapeHtml(subject)}</title>
    <!--[if mso]>
      <style>
        table { border-collapse: collapse; border-spacing: 0; }
        td { mso-line-height-rule: exactly; }
      </style>
    <![endif]-->
    <style>
      body,
      .email-shell,
      .email-shell td {
        font-family: ${escapeHtml(defaultFont)};
        color: ${escapeHtml(defaultTextColor)};
      }
      .email-shell a {
        color: ${escapeHtml(linkColor)};
      }
      .builder-text,
      .builder-text * {
        color: inherit !important;
        font-family: inherit !important;
      }
      .builder-text a {
        color: ${escapeHtml(linkColor)} !important;
      }
      img {
        max-width: 100%;
      }
      @media only screen and (max-width: 480px) {
        .email-shell {
          width: 100% !important;
          max-width: 100% !important;
          table-layout: fixed !important;
        }
        .stack-column {
          display: block !important;
          width: 100% !important;
          max-width: 100% !important;
          padding: 0 0 16px 0 !important;
          box-sizing: border-box !important;
        }
        .stack-column:last-child {
          padding-bottom: 0 !important;
        }
        .stack-column table,
        .stack-column img {
          width: 100% !important;
          max-width: 100% !important;
          box-sizing: border-box !important;
        }
        .hide-mobile {
          display: none !important;
          max-height: 0 !important;
          overflow: hidden !important;
        }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background:${escapeHtml(
    bodyBackground,
  )};font-family:${escapeHtml(defaultFont)};color:${escapeHtml(
    defaultTextColor,
  )};">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:${escapeHtml(
      bodyBackground,
    )};">
      ${escapeHtml(preHeader)}
    </div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:${escapeHtml(
      bodyBackground,
    )};">
      <tr>
        <td align="center" style="padding:20px 12px;">
          <table role="presentation" class="email-shell" width="${contentWidth}" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;max-width:${contentWidth}px;background:${escapeHtml(
            contentBackground,
          )};border-radius:${toPixel(cardRadius, 12)};overflow:hidden;color:${escapeHtml(
            defaultTextColor,
          )};">
            ${blocks || renderPlaceholder("Add your first block from the palette")}
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
