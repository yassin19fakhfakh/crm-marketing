export const FORMULA_LOGIC = ["AND", "OR", "EXCLUDE"];

export const countGroupItems = (group) =>
  group.items.length +
  (group.subGroups || []).reduce((total, sg) => total + countGroupItems(sg), 0);

export const countSubGroups = (group) =>
  (group.subGroups || []).reduce((total, sg) => total + 1 + countSubGroups(sg), 0);

export const countVisibleGroups = (group) => {
  if (!group || typeof group !== "object") return 0;

  const rootItems = Array.isArray(group.items) ? group.items : [];
  const rootSubGroups = Array.isArray(group.subGroups) ? group.subGroups : [];
  const hasSelfBlock = rootItems.length > 0 || rootSubGroups.length === 0;

  let total = hasSelfBlock ? 1 : 0;

  rootSubGroups.forEach((subGroup) => {
    const items = Array.isArray(subGroup?.items) ? subGroup.items : [];
    const subGroups = Array.isArray(subGroup?.subGroups) ? subGroup.subGroups : [];

    // Keep counting aligned with rendered outer groups in QueryGroup.
    if (items.length > 0 && subGroups.length > 1) {
      total += subGroups.length;
      return;
    }
    total += 1;
  });

  return total;
};

export const buildSelfOnlyGroup = (group) => ({
  ...(group || {}),
  items: Array.isArray(group?.items) ? group.items : [],
  itemLogics: Array.isArray(group?.itemLogics) ? group.itemLogics : [],
  subGroupLogics: [],
  subGroups: [],
});

export const getGroupTerms = (group, groupPath = []) => {
  const subGroups = Array.isArray(group?.subGroups) ? group.subGroups : [];
  const hasSelfBlock = (group?.items?.length || 0) > 0 || subGroups.length === 0;
  const terms = [];

  if (hasSelfBlock) {
    terms.push({
      key: "self",
      kind: "self",
      group: buildSelfOnlyGroup(group),
      path: groupPath,
      subIndex: null,
    });
  }

  subGroups.forEach((subGroup, subIndex) => {
    terms.push({
      key: `sub-${subIndex}`,
      kind: "sub",
      group: subGroup,
      path: [...groupPath, subIndex],
      subIndex,
    });
  });

  const connectors = getSubGroupConnectors(group, terms.length);
  return terms.map((term, index) => ({
    ...term,
    parentPath: groupPath,
    parentConnectorIndex: index - 1,
    parentConnectorLogic: index > 0 ? connectors[index - 1] : null,
  }));
};

export const explodeOuterTerms = (terms = []) => {
  const exploded = [];

  terms.forEach((term) => {
    const items = Array.isArray(term?.group?.items) ? term.group.items : [];
    const subGroups = Array.isArray(term?.group?.subGroups) ? term.group.subGroups : [];

    // Keep UI behavior aligned with QueryGroup:
    // if a term has own items + multiple subgroups, promote extra siblings.
    if (items.length > 0 && subGroups.length > 1) {
      const innerConnectors = getSubGroupConnectors(term.group, 1 + subGroups.length);
      exploded.push({
        ...term,
        key: `${term.key}-lead`,
        group: { ...term.group, subGroups: [subGroups[0]], subGroupLogics: [] },
      });

      subGroups.slice(1).forEach((subGroup, offset) => {
        const subIndex = offset + 1;
        exploded.push({
          key: `${term.key}-promoted-${subIndex}`,
          kind: "sub",
          group: subGroup,
          path: [...term.path, subIndex],
          subIndex,
          parentPath: term.path,
          parentConnectorIndex: subIndex,
          parentConnectorLogic: innerConnectors[subIndex] || normalizeLogic(term.group?.logic || "AND"),
          promoted: true,
        });
      });
      return;
    }

    exploded.push(term);
  });

  return exploded;
};

const getGroupTermsForSummary = (group) => {
  const subGroups = Array.isArray(group?.subGroups) ? group.subGroups : [];
  const hasSelfBlock = (group?.items?.length || 0) > 0 || subGroups.length === 0;
  const terms = [];

  if (hasSelfBlock) {
    terms.push({
      key: "self",
      kind: "self",
      group: buildSelfOnlyGroup(group),
    });
  }

  subGroups.forEach((subGroup, subIndex) => {
    terms.push({
      key: `sub-${subIndex}`,
      kind: "sub",
      group: subGroup,
    });
  });

  return terms;
};

const explodeOuterTermsForSummary = (terms = []) => {
  const exploded = [];

  terms.forEach((term) => {
    const items = Array.isArray(term?.group?.items) ? term.group.items : [];
    const subGroups = Array.isArray(term?.group?.subGroups) ? term.group.subGroups : [];

    if (items.length > 0 && subGroups.length > 1) {
      exploded.push({
        ...term,
        key: `${term.key}-lead`,
        group: { ...term.group, subGroups: [subGroups[0]] },
      });

      subGroups.slice(1).forEach((subGroup, offset) => {
        const subIndex = offset + 1;
        exploded.push({
          key: `${term.key}-promoted-${subIndex}`,
          kind: "sub",
          group: subGroup,
          promoted: true,
        });
      });
      return;
    }

    exploded.push(term);
  });

  return exploded;
};

export const getVisibleGroupSubGroupCounts = (group) => {
  const outerTerms = explodeOuterTermsForSummary(getGroupTermsForSummary(group));
  return outerTerms.map((outerTerm) => getGroupTermsForSummary(outerTerm.group).length);
};

export const describeItem = (item) => {
  if (!item) return "";
  if (item.ruleType === "savedSelection") {
    const mode = item.mode === "dynamic" ? "dynamic" : "snapshot";
    return `${item.label}[${mode}]`;
  }
  return item.label || "Filter";
};

const normalizeLogic = (logic, fallback = "AND") => {
  const normalized = String(logic || fallback).toUpperCase();
  return FORMULA_LOGIC.includes(normalized) ? normalized : "AND";
};

const getItemConnectors = (group, itemCount) => {
  const desiredCount = Math.max(0, itemCount - 1);
  if (desiredCount === 0) return [];

  const fallback = normalizeLogic(group.itemsLogic || group.logic || "AND");
  const source = Array.isArray(group.itemLogics) ? group.itemLogics : [];
  return Array.from({ length: desiredCount }, (_, index) => normalizeLogic(source[index], fallback));
};

const getSubGroupConnectors = (group, termCount = null) => {
  const subGroups = Array.isArray(group?.subGroups) ? group.subGroups : [];
  const hasSelfBlock = (group?.items?.length || 0) > 0 || subGroups.length === 0;
  const defaultTermCount = (hasSelfBlock ? 1 : 0) + subGroups.length;
  const safeTermCount = Number.isInteger(termCount) ? termCount : defaultTermCount;
  const desiredCount = Math.max(0, safeTermCount - 1);
  if (desiredCount === 0) return [];

  const fallback = normalizeLogic(group?.logic || "AND");
  const source = Array.isArray(group?.subGroupLogics) ? group.subGroupLogics : [];
  return Array.from(
    { length: desiredCount },
    (_, index) => normalizeLogic(source[index], fallback),
  );
};

const formatGroupTerm = (term) => {
  if (!term?.text) return "";
  if (term.isPlaceholder) return term.text;
  return term.isGroup ? `(${term.text})` : term.text;
};

const buildGroupExpression = (group, isExplicitGroup = false) => {
  if (!group) return null;

  const terms = [];
  const itemParts = (group.items || []).map(describeItem).filter(Boolean);
  const subGroups = Array.isArray(group.subGroups) ? group.subGroups : [];

  if (itemParts.length > 0) {
    const itemConnectors = getItemConnectors(group, itemParts.length);
    let itemExpr = itemParts[0];
    for (let index = 1; index < itemParts.length; index += 1) {
      const connector = itemConnectors[index - 1] || "AND";
      itemExpr = `${itemExpr} ${connector} ${itemParts[index]}`;
    }
    // When root items are combined with nested sub-groups, wrap items as a
    // logical block to preserve visible precedence:
    // (item1 OR item2) AND (subgroup...)
    const shouldWrapItemExpr = itemParts.length > 1 && subGroups.length > 0;
    terms.push({
      text: itemExpr,
      isGroup: shouldWrapItemExpr,
      isPlaceholder: false,
    });
  }

  subGroups.forEach((subGroup) => {
    const childExpr = buildGroupExpression(subGroup, true);
    if (childExpr?.text) terms.push({ ...childExpr, isGroup: true });
  });

  if (terms.length === 0) {
    if (!isExplicitGroup) return null;
    return {
      text: "GROUP()",
      isGroup: true,
      isPlaceholder: true,
    };
  }

  const subGroupConnectors = getSubGroupConnectors(group, terms.length);
  let text = formatGroupTerm(terms[0]);
  for (let index = 1; index < terms.length; index += 1) {
    const connector = subGroupConnectors[index - 1] || "AND";
    text = `${text} ${connector} ${formatGroupTerm(terms[index])}`;
  }

  return {
    text,
    isGroup: isExplicitGroup,
    isPlaceholder: false,
  };
};

export const describeGroup = (group) => {
  const expr = buildGroupExpression(group, false);
  const text = expr?.text || "";
  if (!text) return "";

  const rootItemsCount = Array.isArray(group?.items) ? group.items.length : 0;
  const rootSubGroupsCount = Array.isArray(group?.subGroups) ? group.subGroups.length : 0;
  const preserveSingleExplicitGroup = rootItemsCount === 0 && rootSubGroupsCount === 1;
  if (preserveSingleExplicitGroup) return text;

  const isWrappedBySingleOuterParens = (value) => {
    if (value.length < 2 || value[0] !== "(" || value[value.length - 1] !== ")") return false;
    let depth = 0;
    for (let index = 0; index < value.length; index += 1) {
      const char = value[index];
      if (char === "(") depth += 1;
      if (char === ")") depth -= 1;
      if (depth < 0) return false;
      if (depth === 0 && index < value.length - 1) return false;
    }
    return depth === 0;
  };

  let cleaned = text.trim();
  while (isWrappedBySingleOuterParens(cleaned)) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  return cleaned;
};

export const normalizeContactId = (value) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};
