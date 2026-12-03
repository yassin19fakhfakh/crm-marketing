import { useMemo, useState } from "react";
import ButtonBlock from "./blocks/ButtonBlock";
import ColumnsBlock from "./blocks/ColumnsBlock";
import CountdownBlock from "./blocks/CountdownBlock";
import DividerBlock from "./blocks/DividerBlock";
import FooterBlock from "./blocks/FooterBlock";
import HeaderBlock from "./blocks/HeaderBlock";
import HeroBlock from "./blocks/HeroBlock";
import HtmlBlock from "./blocks/HtmlBlock";
import ImageBlock from "./blocks/ImageBlock";
import ImageTextBlock from "./blocks/ImageTextBlock";
import MenuBlock from "./blocks/MenuBlock";
import ProductBlock from "./blocks/ProductBlock";
import SocialBlock from "./blocks/SocialBlock";
import SpacerBlock from "./blocks/SpacerBlock";
import TestimonialBlock from "./blocks/TestimonialBlock";
import TextBlock from "./blocks/TextBlock";
import VideoBlock from "./blocks/VideoBlock";
import { readDragPayload, setMoveBlockDragData } from "./utils/dragPayload";
import {
  resolveBlockBackground,
  resolveGlobalStyles,
} from "./utils/styleResolver";
import styles from "./EmailBuilder.module.css";

const blockRenderers = {
  button: ButtonBlock,
  columns: ColumnsBlock,
  countdown: CountdownBlock,
  divider: DividerBlock,
  footer: FooterBlock,
  header: HeaderBlock,
  hero: HeroBlock,
  html: HtmlBlock,
  image: ImageBlock,
  imageText: ImageTextBlock,
  menu: MenuBlock,
  productGrid: ProductBlock,
  social: SocialBlock,
  spacer: SpacerBlock,
  testimonial: TestimonialBlock,
  text: TextBlock,
  video: VideoBlock,
};

const toPadding = (padding = {}) =>
  `${Number(padding.top || 0)}px ${Number(padding.right || 0)}px ${Number(
    padding.bottom || 0,
  )}px ${Number(padding.left || 0)}px`;

const toBorder = (border = {}) =>
  Number(border.width || 0) > 0
    ? `${Number(border.width)}px ${border.style || "solid"} ${
        border.color || "#d3dfeb"
      }`
    : "none";

export default function BlockCanvas({
  blocks,
  globalStyles = {},
  selectedBlockId,
  deviceMode,
  onOpenTemplates = () => {},
  onSelectBlock,
  onInsertBlock,
  onMoveBlock,
  onUpdateBlock,
  onDuplicateBlock,
  onDeleteBlock,
}) {
  const [dropIndex, setDropIndex] = useState(null);
  const resolvedGlobalStyles = useMemo(
    () => resolveGlobalStyles(globalStyles),
    [globalStyles],
  );

  const canvasClassName = useMemo(
    () =>
      `${styles.canvasViewport} ${
        deviceMode === "mobile"
          ? styles.canvasViewportMobile
          : styles.canvasViewportDesktop
      }`.trim(),
    [deviceMode],
  );

  const handleDropAt = (event, index) => {
    event.preventDefault();
    setDropIndex(null);

    const payload = readDragPayload(event);
    if (!payload) return;

    if (payload.kind === "new") {
      onInsertBlock(payload.payload, index);
      return;
    }

    if (payload.kind === "move") {
      onMoveBlock(payload.payload, index);
    }
  };

  const renderDropZone = (index) => (
    <div
      key={`drop-${index}`}
      className={`${styles.dropZone} ${
        dropIndex === index ? styles.dropZoneActive : ""
      }`.trim()}
      onDragOver={(event) => {
        event.preventDefault();
        setDropIndex(index);
      }}
      onDragLeave={() =>
        setDropIndex((current) => (current === index ? null : current))
      }
      onDrop={(event) => handleDropAt(event, index)}
    >
      {dropIndex === index ? "Release here" : ""}
    </div>
  );

  return (
    <div className={styles.canvasArea}>
      <div className={styles.canvasScroller}>
        <div
          className={canvasClassName}
          style={{ backgroundColor: resolvedGlobalStyles.bodyBackground }}
        >
          <div
            className={styles.canvasShell}
            style={{
              "--email-text-color": resolvedGlobalStyles.defaultTextColor,
              "--email-muted-color": resolvedGlobalStyles.defaultTextColor,
              "--email-link-color": resolvedGlobalStyles.linkColor,
              "--email-content-background":
                resolvedGlobalStyles.contentBackground,
              backgroundColor: resolvedGlobalStyles.contentBackground,
              fontFamily: resolvedGlobalStyles.defaultFont,
              color: resolvedGlobalStyles.defaultTextColor,
              borderRadius: `${Number(resolvedGlobalStyles.cardRadius)}px`,
              overflow: "hidden",
            }}
          >
            <div className={styles.canvasInfo}>
              <span>
                Canvas email{" "}
                {deviceMode === "mobile" ? "mobile 320px" : "desktop 600px"}
              </span>
              <span>Drag, drop, duplicate, delete, reorder</span>
            </div>

            {!blocks.length ? (
              <div
                className={styles.canvasEmpty}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDropIndex(0);
                }}
                onDragLeave={() =>
                  setDropIndex((current) => (current === 0 ? null : current))
                }
                onDrop={(event) => handleDropAt(event, 0)}
              >
                <div className={styles.canvasEmptyIcon}>✉️</div>
                <p className={styles.canvasEmptyTitle}>Your email is empty</p>
                <p className={styles.canvasEmptyText}>
                  Start by choosing a template or dragging blocks from the left
                  palette.
                </p>
                <button
                  type="button"
                  className={styles.canvasEmptyAction}
                  onClick={onOpenTemplates}
                >
                  Choose a Template
                </button>
              </div>
            ) : (
              <>
                {renderDropZone(0)}
                {blocks.map((block, index) => {
                  const Renderer = blockRenderers[block.type] || TextBlock;
                  const selected = selectedBlockId === block.id;

                  return (
                    <div key={block.id}>
                      <article
                        className={`${styles.blockCard} ${
                          selected ? styles.blockCardSelected : ""
                        }`.trim()}
                        draggable
                        onDragStart={(event) =>
                          setMoveBlockDragData(event, block.id)
                        }
                        onClick={() => onSelectBlock(block.id)}
                      >
                        <div className={styles.blockChrome}>
                          <div className={styles.blockMeta}>
                            <span className={styles.blockLabel}>
                              {block.label}
                            </span>
                            <span className={styles.blockType}>
                              {block.type}
                            </span>
                          </div>
                          <div className={styles.blockActions}>
                            <button
                              type="button"
                              className={styles.blockAction}
                              onClick={(event) => {
                                event.stopPropagation();
                                onDuplicateBlock(block.id);
                              }}
                              title="Duplicate"
                            >
                              ⧉
                            </button>
                            <button
                              type="button"
                              className={styles.blockAction}
                              onClick={(event) => {
                                event.stopPropagation();
                                onDeleteBlock(block.id);
                              }}
                              title="Delete"
                            >
                              ✕
                            </button>
                          </div>
                        </div>

                        <div className={styles.blockSurface}>
                          <div
                            className={styles.blockSurfaceInner}
                            style={{
                              "--email-text-color":
                                resolvedGlobalStyles.defaultTextColor,
                              "--email-muted-color":
                                resolvedGlobalStyles.defaultTextColor,
                              "--email-link-color":
                                resolvedGlobalStyles.linkColor,
                              "--email-content-background":
                                resolvedGlobalStyles.contentBackground,
                              background: resolveBlockBackground(
                                block,
                                resolvedGlobalStyles,
                              ),
                              fontFamily: resolvedGlobalStyles.defaultFont,
                              color: resolvedGlobalStyles.defaultTextColor,
                              padding: toPadding(block.padding),
                              border: toBorder(block.border),
                              borderRadius: `${Number(block.border?.radius || 0)}px`,
                            }}
                          >
                            <Renderer
                              block={block}
                              globalStyles={resolvedGlobalStyles}
                              selected={selected}
                              onChange={(updates) =>
                                onUpdateBlock(block.id, updates)
                              }
                            />
                          </div>
                        </div>
                      </article>
                      {renderDropZone(index + 1)}
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
