import { useCallback, useEffect, useRef } from "react";
import { resolveGlobalStyles, resolveTextBlockStyles } from "../utils/styleResolver";
import styles from "../EmailBuilder.module.css";

export default function TextBlock({ block, globalStyles, selected, onChange }) {
  const editorRef = useRef(null);
  const isInternalChange = useRef(false);
  const resolvedGlobalStyles = resolveGlobalStyles(globalStyles);
  const textStyles = resolveTextBlockStyles(block, resolvedGlobalStyles);

  useEffect(() => {
    if (!selected || !editorRef.current || isInternalChange.current) return;
    const currentHtml = editorRef.current.innerHTML;
    const nextHtml = block.html || "";
    if (currentHtml !== nextHtml) {
      editorRef.current.innerHTML = nextHtml;
    }
  }, [block.html, selected]);

  const handleInput = useCallback(() => {
    if (!editorRef.current) return;
    isInternalChange.current = true;
    onChange?.({ html: editorRef.current.innerHTML });
    requestAnimationFrame(() => {
      isInternalChange.current = false;
    });
  }, [onChange]);

  const inlineStyle = {
    "--email-link-color": resolvedGlobalStyles.linkColor,
    fontFamily: textStyles.fontFamily,
    fontSize: `${Number(block.fontSize || 16)}px`,
    lineHeight: String(block.lineHeight || 1.7),
    color: textStyles.color,
    textAlign: block.align || "left",
  };

  if (selected) {
    return (
      <div className={styles.textBlockWrap}>
        <div className={styles.richToolbar}>
          <button
            type="button"
            className={styles.richButton}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              editorRef.current?.focus();
              document.execCommand("bold", false, null);
              handleInput();
            }}
            title="Bold"
          >
            <strong>B</strong>
          </button>
          <button
            type="button"
            className={styles.richButton}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              editorRef.current?.focus();
              document.execCommand("italic", false, null);
              handleInput();
            }}
            title="Italic"
          >
            <em>I</em>
          </button>
          <button
            type="button"
            className={styles.richButton}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              editorRef.current?.focus();
              document.execCommand("underline", false, null);
              handleInput();
            }}
            title="Underline"
          >
            <u>U</u>
          </button>
          <button
            type="button"
            className={styles.richButton}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              editorRef.current?.focus();
              document.execCommand("strikeThrough", false, null);
              handleInput();
            }}
            title="Strikethrough"
          >
            <s>S</s>
          </button>
          <span className={styles.richSep} />
          <button
            type="button"
            className={styles.richButton}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              editorRef.current?.focus();
              document.execCommand("insertUnorderedList", false, null);
              handleInput();
            }}
            title="Bulleted list"
          >
            •
          </button>
          <button
            type="button"
            className={styles.richButton}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              editorRef.current?.focus();
              document.execCommand("insertOrderedList", false, null);
              handleInput();
            }}
            title="Numbered list"
          >
            1.
          </button>
          <span className={styles.richSep} />
          <button
            type="button"
            className={styles.richButton}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const url = window.prompt("Link URL");
              if (url) {
                editorRef.current?.focus();
                document.execCommand("createLink", false, url);
                handleInput();
              }
            }}
            title="Insert link"
          >
            🔗
          </button>
          <button
            type="button"
            className={styles.richButton}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              editorRef.current?.focus();
              document.execCommand("unlink", false, null);
              handleInput();
            }}
            title="Remove link"
          >
            ✕
          </button>
        </div>
        <div
          ref={editorRef}
          className={`${styles.textBlockPreview} ${styles.inlineEditor}`}
          style={inlineStyle}
          contentEditable
          suppressContentEditableWarning
          onInput={handleInput}
          onBlur={handleInput}
        />
      </div>
    );
  }

  return (
    <div
      className={styles.textBlockPreview}
      style={inlineStyle}
      dangerouslySetInnerHTML={{
        __html: block.html || '<p style="margin:0;">Add text.</p>',
      }}
    />
  );
}
