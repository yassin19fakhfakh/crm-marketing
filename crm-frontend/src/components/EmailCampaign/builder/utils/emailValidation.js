const blockHasImage = (block) =>
  [
    block.src,
    block.imageSrc,
    block.thumbnailSrc,
    block.logoSrc,
    block.avatarSrc,
  ].some((value) => typeof value === "string" && value.trim() !== "");

export function validateEmailDocument(documentState, html) {
  const warnings = [];
  const blocks = documentState?.blocks || [];

  if (!blocks.length) {
    warnings.push("Your email is empty. Add at least one block.");
  }

  if (!blocks.some((block) => block.type === "footer")) {
    warnings.push(
      "Add a footer with an unsubscribe link for marketing emails.",
    );
  }

  if (
    blocks.some(
      (block) =>
        ["image", "imageText", "hero", "video", "countdown"].includes(
          block.type,
        ) &&
        blockHasImage(block) &&
        !String(block.alt || block.imageAlt || "").trim(),
    )
  ) {
    warnings.push(
      "Some images do not have alternative text. Add alt text for accessibility.",
    );
  }

  if (
    blocks.some(
      (block) =>
        ["hero", "image", "video", "countdown"].includes(block.type) &&
        !String(block.href || block.buttonUrl || block.videoUrl || "").trim(),
    )
  ) {
    warnings.push("Some CTAs do not have a link yet.");
  }

  blocks
    .filter(
      (block) =>
        block.type === "button" &&
        !String(block.href || block.url || "").trim(),
    )
    .forEach(() => {
      warnings.push("A CTA button does not have a configured link.");
    });

  if ((html || "").length > 180000) {
    warnings.push(
      "Le HTML devient tres lourd. Les images base64 peuvent limiter la deliverabilite.",
    );
  }

  return {
    isValid: warnings.length === 0,
    warnings,
  };
}
