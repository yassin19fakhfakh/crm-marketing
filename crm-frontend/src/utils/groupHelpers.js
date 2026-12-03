// ─── Constants ────────────────────────────────────────────────────────────────
export const LOGIC_VALUES = ["AND", "OR", "EXCLUDE"];
const LOGIC_PRECEDENCE = { OR: 1, EXCLUDE: 2, AND: 3 };

export const emptyGroup = () => ({
  logic: "AND",
  itemsLogic: "AND",
  itemLogics: [],
  subGroupLogics: [],
  items: [],
  subGroups: [],
});

const normalizeLogic = (logic, fallback = "AND") => {
  const normalized = String(logic || fallback).toUpperCase();
  return LOGIC_VALUES.includes(normalized) ? normalized : "AND";
};

const getItemConnectors = (group, itemCount) => {
  const desiredCount = Math.max(0, itemCount - 1);
  if (desiredCount === 0) return [];

  const fallback = normalizeLogic(group.itemsLogic || group.logic || "AND");
  const source = Array.isArray(group.itemLogics) ? group.itemLogics : [];
  return Array.from({ length: desiredCount }, (_, index) =>
    normalizeLogic(source[index], fallback),
  );
};

const getSubGroupConnectors = (group, termCount = null) => {
  const subGroups = Array.isArray(group?.subGroups) ? group.subGroups : [];
  const hasSelfBlock =
    (group?.items?.length || 0) > 0 || subGroups.length === 0;
  const defaultTermCount = (hasSelfBlock ? 1 : 0) + subGroups.length;
  const safeTermCount = Number.isInteger(termCount)
    ? termCount
    : defaultTermCount;
  const desiredCount = Math.max(0, safeTermCount - 1);
  if (desiredCount === 0) return [];

  const fallback = normalizeLogic(group?.logic || "AND");
  const source = Array.isArray(group?.subGroupLogics)
    ? group.subGroupLogics
    : [];
  return Array.from({ length: desiredCount }, (_, index) =>
    normalizeLogic(source[index], fallback),
  );
};

const flattenGroupNode = (node) => {
  if (!node || typeof node !== "object") return null;
  if (String(node.type || "").toLowerCase() !== "group") return node;

  const logic = normalizeLogic(node.logic);
  const children = (Array.isArray(node.rules) ? node.rules : [])
    .map(flattenGroupNode)
    .filter(Boolean);

  const flattened = [];
  children.forEach((child) => {
    if (
      String(child?.type || "").toLowerCase() === "group" &&
      normalizeLogic(child.logic) === logic
    ) {
      (Array.isArray(child.rules) ? child.rules : []).forEach((grandChild) =>
        flattened.push(grandChild),
      );
      return;
    }
    flattened.push(child);
  });

  if (flattened.length === 0) return null;
  if (flattened.length === 1) return flattened[0];
  return { type: "group", logic, rules: flattened };
};

const buildRuleExpression = (terms, connectors, flatten = true) => {
  const safeTerms = (Array.isArray(terms) ? terms : []).filter(Boolean);
  if (safeTerms.length === 0) return null;
  if (safeTerms.length === 1) return safeTerms[0];

  const ops = [];
  const nodes = [safeTerms[0]];

  const reduceTop = () => {
    const op = ops.pop();
    const right = nodes.pop();
    const left = nodes.pop();
    if (!op || !left || !right) return;
    nodes.push({ type: "group", logic: op, rules: [left, right] });
  };

  for (let index = 0; index < safeTerms.length - 1; index += 1) {
    const nextTerm = safeTerms[index + 1];
    const op = normalizeLogic(connectors?.[index], "AND");

    while (ops.length > 0) {
      const top = ops[ops.length - 1];
      if ((LOGIC_PRECEDENCE[top] ?? 1) < (LOGIC_PRECEDENCE[op] ?? 1)) break;
      reduceTop();
    }

    ops.push(op);
    nodes.push(nextTerm);
  }

  while (ops.length > 0) reduceTop();
  return flatten ? flattenGroupNode(nodes[0]) : nodes[0];
};

// ─── Normalizers ──────────────────────────────────────────────────────────────
export const normalizeNodeCode = (nodeCode) => {
  const parsed = Number(nodeCode);
  return Number.isInteger(parsed) ? parsed : null;
};

export const normalizeAudienceId = (audienceId) => {
  const parsed = Number(audienceId);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

export const normalizeMode = (mode) =>
  String(mode || "").toLowerCase() === "dynamic" ? "dynamic" : "snapshot";

export const normalizeContactId = (value) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
};

// ─── Rule builders ────────────────────────────────────────────────────────────
export const buildSavedAudienceRule = (audience, mode) => ({
  ruleType: "savedSelection",
  audienceId: audience?.audienceId,
  mode: normalizeMode(mode),
  label: audience?.name,
  audienceName: audience?.name,
  description: `Saved audience (${normalizeMode(mode)})`,
});

export const itemSignature = (item) => {
  if (item?.ruleType === "savedSelection") {
    const audienceId = normalizeAudienceId(item.audienceId);
    if (audienceId === null) return null;
    return `savedSelection:${audienceId}:${normalizeMode(item.mode)}`;
  }
  // ── POPUP : signature unique basée sur le champ + opérateur + valeur ──────
  if (item?.ruleType === "popup") {
    return `popup:${item.popupFieldName}:${item.popupOperator}:${item.popupValue ?? ""}:${item.popupValueMax ?? ""}:${item.popupPeriodDays ?? ""}`;
  }
  const nodeCode = normalizeNodeCode(item?.nodeCode);
  if (nodeCode === null) return null;
  return `leaf:${nodeCode}`;
};

export const buildRuleFromItem = (item) => {
  if (item?.ruleType === "savedSelection") {
    const audienceId = normalizeAudienceId(item.audienceId);
    if (audienceId === null) return null;
    return {
      type: "savedSelection",
      audienceId,
      mode: normalizeMode(item.mode),
    };
  }
  // ── POPUP : construire une règle de type "popup" pour le backend ──────────
  if (item?.ruleType === "popup") {
    return {
      type: "popup",
      nodeCode: normalizeNodeCode(item.nodeCode),
      popupEntityName: item.popupEntityName,
      popupFieldName: item.popupFieldName,
      popupCalculationType: item.popupCalculationType,
      popupOperator: item.popupOperator,
      popupValue: item.popupValue,
      popupValueMax: item.popupValueMax,
      popupPeriodDays: item.popupPeriodDays,
      popupLabel: item.popupLabel,
    };
  }
  const nodeCode = normalizeNodeCode(item?.nodeCode);
  if (nodeCode === null) return null;
  return { type: "leaf", nodeCode };
};

export const normalizeDroppedRuleItem = (item) => {
  if (!item || typeof item !== "object") return null;

  const isSavedSelection =
    item.ruleType === "savedSelection" ||
    item.type === "savedSelection" ||
    (item.audienceId !== undefined && item.ruleType !== "popup");

  if (isSavedSelection) {
    const audienceId = normalizeAudienceId(item.audienceId);
    if (audienceId === null) return null;
    return {
      ruleType: "savedSelection",
      audienceId,
      mode: normalizeMode(item.mode),
      label: item.label || item.audienceName || `Audience #${audienceId}`,
      description: item.description || "",
    };
  }

  // ── POPUP : passe tel quel ─────────────────────────────────────────────────
  if (item.ruleType === "popup" || item.type === "popup") {
    return {
      ruleType: "popup",
      nodeCode: item.nodeCode,
      label: item.label || item.popupLabel || "Filtre personnalisé",
      description: item.description || "",
      popupEntityName: item.popupEntityName,
      popupFieldName: item.popupFieldName,
      popupCalculationType: item.popupCalculationType,
      popupOperator: item.popupOperator,
      popupValue: item.popupValue,
      popupValueMax: item.popupValueMax,
      popupPeriodDays: item.popupPeriodDays,
      popupLabel: item.popupLabel || item.label,
    };
  }

  const nodeCode = normalizeNodeCode(item.nodeCode);
  if (nodeCode === null) return null;
  return {
    ruleType: "leaf",
    nodeCode,
    label: item.label || `Node ${nodeCode}`,
    description: item.description || "",
  };
};

// ─── Group traversal ──────────────────────────────────────────────────────────
export const getGroupByPath = (rootGroup, path = []) => {
  let current = rootGroup;
  for (const index of path) {
    current = current?.subGroups?.[index];
    if (!current) return null;
  }
  return current;
};

export const buildGroupRule = (group) => {
  const itemRules = group.items.map(buildRuleFromItem).filter(Boolean);
  const itemConnectors = getItemConnectors(group, itemRules.length);
  const itemExpressionRule = buildRuleExpression(itemRules, itemConnectors);
  const subGroupRules = (group.subGroups || [])
    .map((sg) => {
      const rule = buildGroupRule(sg);
      if (!rule) return null;
      if (String(rule.type || "").toLowerCase() !== "group") {
        return { type: "group", logic: "AND", rules: [rule] };
      }
      return rule;
    })
    .filter(Boolean);
  const combinedRules = [
    ...(itemExpressionRule ? [itemExpressionRule] : []),
    ...subGroupRules,
  ];

  if (combinedRules.length === 0) return null;

  const subGroupConnectors = getSubGroupConnectors(group, combinedRules.length);
  return buildRuleExpression(combinedRules, subGroupConnectors, false);
};

export const countGroupItems = (group) =>
  group.items.length +
  (group.subGroups || []).reduce((total, sg) => total + countGroupItems(sg), 0);

// ─── Contact helpers ──────────────────────────────────────────────────────────
export const toContactIdSet = (ids = []) =>
  new Set(
    (Array.isArray(ids) ? ids : [])
      .map(normalizeContactId)
      .filter((id) => id !== null),
  );

export const filterContactsByIds = (contacts = [], ids = []) => {
  const idSet = toContactIdSet(ids);
  if (idSet.size === 0) return [];
  return (Array.isArray(contacts) ? contacts : []).filter((c) => {
    const id = normalizeContactId(c?.contactId);
    return id !== null && idSet.has(id);
  });
};

export const buildCompareDetails = (
  audienceId,
  compareResponse,
  snapshotContacts = [],
  dynamicContacts = [],
) => {
  const safe = (arr) => (Array.isArray(arr) ? arr : []);
  const snap = safe(snapshotContacts);
  const dyn = safe(dynamicContacts);

  const snapIdSet = new Set(
    snap.map((c) => normalizeContactId(c?.contactId)).filter(Boolean),
  );
  const dynIdSet = new Set(
    dyn.map((c) => normalizeContactId(c?.contactId)).filter(Boolean),
  );

  const addedFallback = dyn.filter((c) => {
    const id = normalizeContactId(c?.contactId);
    return id !== null && !snapIdSet.has(id);
  });
  const removedFallback = snap.filter((c) => {
    const id = normalizeContactId(c?.contactId);
    return id !== null && !dynIdSet.has(id);
  });

  const addedFromCompare = filterContactsByIds(
    dyn,
    compareResponse?.addedContactIds,
  );
  const removedFromCompare = filterContactsByIds(
    snap,
    compareResponse?.removedContactIds,
  );

  const addedCount = compareResponse?.addedCount ?? 0;
  const removedCount = compareResponse?.removedCount ?? 0;

  return {
    audienceId,
    snapshotContacts: snap,
    dynamicContacts: dyn,
    addedContacts:
      addedFromCompare.length > 0 || addedCount === 0
        ? addedFromCompare
        : addedFallback,
    removedContacts:
      removedFromCompare.length > 0 || removedCount === 0
        ? removedFromCompare
        : removedFallback,
  };
};
