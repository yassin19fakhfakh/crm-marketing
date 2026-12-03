import styles from "./QueryBuilder.module.css";
import { FORMULA_LOGIC } from "./helpers";

/**
 * Splits formula into tokens, tracking parenthesis depth so that
 * operators at depth 0 (between top-level groups) get a distinct style.
 */
function tokenize(formula) {
  const tokens = [];
  let current = "";
  let depth = 0;

  const flush = (d) => {
    if (current) {
      tokens.push({ text: current, depth: d });
      current = "";
    }
  };

  for (let i = 0; i < formula.length; i++) {
    const ch = formula[i];
    if (ch === "(") {
      flush(depth);
      tokens.push({ text: "(", depth, isParen: true });
      depth++;
    } else if (ch === ")") {
      flush(depth);
      depth--;
      tokens.push({ text: ")", depth, isParen: true });
    } else {
      current += ch;
    }
  }
  flush(depth);

  // Now split each text token on AND/OR/EXCLUDE
  const result = [];
  for (const tok of tokens) {
    if (tok.isParen) { result.push(tok); continue; }
    const parts = tok.text.split(/(\bAND\b|\bOR\b|\bEXCLUDE\b)/g).filter((v) => v.length > 0);
    for (const p of parts) {
      result.push({ text: p, depth: tok.depth, isLogic: FORMULA_LOGIC.includes(p.trim()) });
    }
  }
  return result;
}

export default function FormulaText({ formula }) {
  if (!formula) {
    return (
      <span className={styles["formula-empty"]}>
        Drag a filter here to start the formula.
      </span>
    );
  }

  const tokens = tokenize(formula);

  return tokens.map((tok, i) => {
    if (tok.isParen) {
      return <span key={i} className={styles["formula-paren"]}>{tok.text}</span>;
    }
    if (tok.isLogic) {
      const cls = tok.depth === 0
        ? styles["formula-logic-group"]
        : styles["formula-logic"];
      return <span key={i} className={cls}>{tok.text}</span>;
    }
    return <span key={i} className={styles["formula-term"]}>{tok.text}</span>;
  });
}
