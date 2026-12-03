export const NEW_BLOCK_MIME = "application/x-email-builder-new";
export const MOVE_BLOCK_MIME = "application/x-email-builder-move";

export function setNewBlockDragData(event, item) {
  const payload = JSON.stringify({
    type: item.type,
    variant: item.variant || null,
  });

  event.dataTransfer.effectAllowed = "copy";
  event.dataTransfer.setData(NEW_BLOCK_MIME, payload);
  event.dataTransfer.setData("text/plain", `builder-new:${payload}`);
}

export function setMoveBlockDragData(event, blockId) {
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData(MOVE_BLOCK_MIME, blockId);
  event.dataTransfer.setData("text/plain", `builder-move:${blockId}`);
}

export function readDragPayload(event) {
  const newPayload = event.dataTransfer.getData(NEW_BLOCK_MIME);
  const movePayload = event.dataTransfer.getData(MOVE_BLOCK_MIME);
  const plainText = event.dataTransfer.getData("text/plain");

  if (newPayload) {
    return {
      kind: "new",
      payload: JSON.parse(newPayload),
    };
  }

  if (movePayload) {
    return {
      kind: "move",
      payload: movePayload,
    };
  }

  if (plainText.startsWith("builder-new:")) {
    return {
      kind: "new",
      payload: JSON.parse(plainText.replace("builder-new:", "")),
    };
  }

  if (plainText.startsWith("builder-move:")) {
    return {
      kind: "move",
      payload: plainText.replace("builder-move:", ""),
    };
  }

  return null;
}

