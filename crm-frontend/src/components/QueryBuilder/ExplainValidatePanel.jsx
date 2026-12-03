import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import styles from "./ExplainValidatePanel.module.css";
import {
  explainAudience,
  validateAudience,
  getApiErrorMessage,
} from "../../api/audienceApi";
import { buildGroupRule } from "../../utils/groupHelpers";
import { countGroupItems, explodeOuterTerms, getGroupTerms } from "./helpers";

// ── Helper: render a group detail recursively ────────────────────────────────
function GroupDetailCard({ group, depth = 0 }) {
  const [open, setOpen] = useState(false);
  if (!group) return null;
  const summary = String(group?.summary || "").trim();
  const description = String(group?.description || "").trim();
  const shouldShowLogic =
    group?.showLogic !== undefined
      ? Boolean(group.showLogic)
      : Boolean(group?.logic);

  return (
    <div
      className={`${styles.groupCard} ${depth > 0 ? styles.groupCardNested : ""}`}
    >
      <button
        className={styles.groupToggle}
        onClick={() => setOpen((p) => !p)}
        type="button"
      >
        <span className={styles.groupToggleIcon}>{open ? "▾" : "▸"}</span>
        <span className={styles.groupToggleLabel}>
          {group.groupLabel || `Group ${depth + 1}`}
        </span>
      </button>
      {open && (
        <div className={styles.groupBody}>
          {summary && <div className={styles.groupSummary}>{summary}</div>}
          {description && (
            <div className={styles.groupDescription}>{description}</div>
          )}
          {shouldShowLogic && group.logic && (
            <div className={styles.groupLogic}>
              <span className={styles.groupLogicLabel}>Logic:</span>{" "}
              {group.logic}
            </div>
          )}
          {group.subGroups?.length > 0 && (
            <div className={styles.subGroupsWrap}>
              {group.subGroups.map((sub, i) => (
                <GroupDetailCard key={i} group={sub} depth={depth + 1} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ScopeTreeDropdownNode({
  node,
  depth = 0,
  expandedMap,
  selectedId,
  onToggle,
  onSelect,
}) {
  if (!node) return null;

  const children = Array.isArray(node.children) ? node.children : [];
  const hasChildren = children.length > 0;
  const isExpanded = hasChildren ? Boolean(expandedMap[node.id]) : false;
  const isSelected = selectedId === node.id;

  return (
    <div className={styles.scopeMenuNode}>
      <div
        className={styles.scopeMenuRow}
        style={{ paddingLeft: `${6 + depth * 18}px` }}
      >
        {hasChildren ? (
          <button
            className={styles.scopeToggleBtn}
            onClick={() => onToggle(node.id)}
            type="button"
            aria-label={isExpanded ? "Collapse children" : "Expand children"}
          >
            {isExpanded ? "▾" : "▸"}
          </button>
        ) : (
          <span className={styles.scopeToggleSpacer} aria-hidden="true" />
        )}

        <button
          className={`${styles.scopeNameBtn} ${isSelected ? styles.scopeNameBtnSelected : ""}`}
          onClick={() => onSelect(node.id)}
          type="button"
        >
          <span className={styles.scopeNameText}>{node.label}</span>
          <span className={styles.scopeCountText}>
            {formatFilterCount(node.filterCount)}
          </span>
        </button>
      </div>

      {hasChildren && isExpanded && (
        <div className={styles.scopeChildren}>
          {children.map((childNode) => (
            <ScopeTreeDropdownNode
              key={childNode.id}
              node={childNode}
              depth={depth + 1}
              expandedMap={expandedMap}
              selectedId={selectedId}
              onToggle={onToggle}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}

const toLetterToken = (index) => {
  const safeIndex = Number.isInteger(index) && index >= 0 ? index : 0;
  let value = safeIndex;
  let token = "";
  while (value >= 0) {
    token = String.fromCharCode(65 + (value % 26)) + token;
    value = Math.floor(value / 26) - 1;
  }
  return token || "A";
};

const formatFilterCount = (count) => `${count} filter${count !== 1 ? "s" : ""}`;

const formatNaturalList = (items, conjunction = "and") => {
  const values = (Array.isArray(items) ? items : [])
    .map((item) => String(item || "").trim())
    .filter(Boolean);

  if (values.length === 0) return "";
  if (values.length === 1) return values[0];
  if (values.length === 2) return `${values[0]} ${conjunction} ${values[1]}`;

  return `${values.slice(0, -1).join(", ")}, ${conjunction} ${values[values.length - 1]}`;
};

const normalizeText = (value) =>
  String(value || "")
    .replace(/\s+/g, " ")
    .trim();

const extractFirstSentence = (value) => {
  const text = normalizeText(value);
  if (!text) return "";
  const match = text.match(/^(.+?[.!?])(?=\s|$)/);
  return (match?.[1] || text).trim();
};

const normalizeDescriptionClause = (description) => {
  const firstSentence = extractFirstSentence(description).replace(/[.]+$/, "");
  if (!firstSentence) return "";

  let clause = firstSentence
    .replace(/^contacts?\s+who\s+/i, "")
    .replace(/^customers?\s+who\s+/i, "")
    .replace(/^contact\s+who\s+/i, "")
    .replace(/^who\s+/i, "")
    // Handle "Male contacts" / "Female contacts" → "are male" / "are female"
    .replace(
      /^(male|female|unknown)\s+contacts?$/i,
      (_, adj) => `are ${adj.toLowerCase()}`,
    )
    // Handle "Contacts aged X to Y years old" → "are aged X to Y years old"
    .replace(/^contacts?\s+aged\s+/i, "are aged ")
    // Handle "Contacts with ..." → "have ..."
    .replace(/^contacts?\s+with\s+/i, "have ")
    // Handle "Contacts whose ..." → keep "whose ..."
    .replace(/^contacts?\s+whose\s+/i, "whose ")
    // Handle "Contacts who have ..." → "have ..."
    .replace(/^contacts?\s+who\s+have\s+/i, "have ")
    // Handle "Contacts who are ..." → "are ..."
    .replace(/^contacts?\s+who\s+are\s+/i, "are ")
    // Handle remaining "Contacts ..." → strip the subject
    .replace(/^contacts?\s+/i, "");

  clause = clause.replace(/^has\s+/i, "have ");
  clause = clause.replace(/^is\s+/i, "are ");
  return clause.trim();
};

const collapseDisplayWrappers = (groupNode) => {
  let current = groupNode;
  while (
    current &&
    typeof current === "object" &&
    Array.isArray(current.items) &&
    Array.isArray(current.subGroups) &&
    current.items.length === 0 &&
    current.subGroups.length === 1
  ) {
    current = current.subGroups[0];
  }
  return current;
};

const buildFallbackGroupDescription = (conditionTexts, logic) => {
  const cleanLabels = (Array.isArray(conditionTexts) ? conditionTexts : [])
    .map((text) => String(text || "").trim())
    .filter(Boolean);

  if (cleanLabels.length === 0) {
    return "No filters are configured in this group.";
  }

  if (cleanLabels.length === 1) {
    return `Filters for contacts who ${cleanLabels[0]}.`;
  }

  if (logic === "OR") {
    return `Filters for contacts who match at least one of: ${formatNaturalList(cleanLabels, "or")}.`;
  }

  if (logic === "EXCLUDE") {
    return `Includes contacts matching ${cleanLabels[0]}, while excluding those matching ${formatNaturalList(cleanLabels.slice(1), "or")}.`;
  }

  if (String(logic || "").includes("/")) {
    return `Filters for contacts matching the following with mixed logic (${logic}): ${formatNaturalList(cleanLabels, "and")}.`;
  }

  return `Filters for contacts who match all of: ${formatNaturalList(cleanLabels, "and")}.`;
};

const normalizeGroupLogic = (logic, fallback = "AND") => {
  const normalized = String(logic || fallback).toUpperCase();
  return ["AND", "OR", "EXCLUDE"].includes(normalized) ? normalized : "AND";
};

const collectDirectConditionTexts = (groupNode) => {
  const normalizedNode = collapseDisplayWrappers(groupNode);
  const items = Array.isArray(normalizedNode?.items)
    ? normalizedNode.items
    : [];
  return items
    .map((item) => {
      const descriptionClause = normalizeDescriptionClause(item?.description);
      if (descriptionClause) return descriptionClause;
      return String(item?.label || "").trim();
    })
    .filter(Boolean);
};

const summarizeLogics = (values = [], fallback = "AND") => {
  const safeValues = (Array.isArray(values) ? values : [])
    .map((value) => normalizeGroupLogic(value, fallback))
    .filter(Boolean);

  if (safeValues.length === 0) return "";
  const unique = Array.from(new Set(safeValues));
  return unique.length === 1 ? unique[0] : unique.join(" / ");
};

const getItemLogic = (groupNode) => {
  const items = Array.isArray(groupNode?.items) ? groupNode.items : [];
  const fallback = normalizeGroupLogic(
    groupNode?.itemsLogic || groupNode?.logic,
    "AND",
  );

  if (items.length <= 1) return fallback;

  const source = Array.isArray(groupNode?.itemLogics)
    ? groupNode.itemLogics
    : [];
  const connectors = Array.from({ length: items.length - 1 }, (_, index) =>
    normalizeGroupLogic(source[index], fallback),
  );
  return summarizeLogics(connectors, fallback) || fallback;
};

const getTermsJoinLogic = (terms = [], fallback = "AND") => {
  const connectors = (Array.isArray(terms) ? terms : [])
    .map((term, index) =>
      index > 0
        ? normalizeGroupLogic(term?.parentConnectorLogic, fallback)
        : "",
    )
    .filter(Boolean);
  return summarizeLogics(connectors, fallback);
};

const _describeLogicRequirement = (logic) => {
  if (logic === "OR") return "contacts must match at least one condition";
  if (logic === "EXCLUDE")
    return "matching contacts are excluded from the result";
  if (logic === "AND") return "contacts must match every condition";
  return `conditions are combined with mixed logic (${logic})`;
};

const getPrimarySubGroupLogic = (groupNode) => {
  const normalizedNode = collapseDisplayWrappers(groupNode);
  const directConditionTexts = collectDirectConditionTexts(normalizedNode);
  if (directConditionTexts.length > 1) return getItemLogic(normalizedNode);

  const terms = getGroupTerms(normalizedNode, []);
  const joinLogic = getTermsJoinLogic(terms, normalizedNode?.logic || "AND");
  return joinLogic || normalizeGroupLogic(normalizedNode?.logic, "AND");
};

const buildNestedSubGroupBreakdown = (nestedSubGroups = []) => {
  const details = (Array.isArray(nestedSubGroups) ? nestedSubGroups : [])
    .map((nestedSubGroup) => {
      const label = String(nestedSubGroup?.groupLabel || "").trim();
      const directFilterCount = Number.isInteger(
        nestedSubGroup?.directFilterCount,
      )
        ? nestedSubGroup.directFilterCount
        : 0;
      if (!label) return "";
      return `${label} contains ${formatFilterCount(directFilterCount)}`;
    })
    .filter(Boolean);

  if (details.length === 0) return "";
  return ` (${details.join("; ")}).`;
};

const buildSubGroupSummary = (directFilterCount, nestedSubGroups = []) => {
  const nestedCount = Array.isArray(nestedSubGroups)
    ? nestedSubGroups.length
    : 0;
  if (nestedCount <= 0) {
    return `Contains ${formatFilterCount(directFilterCount)}.`;
  }

  const nestedBreakdown = buildNestedSubGroupBreakdown(nestedSubGroups);
  return `Contains ${formatFilterCount(directFilterCount)} and ${nestedCount} nested sub-group${nestedCount !== 1 ? "s" : ""}${nestedBreakdown || "."}`;
};

const shouldDisplaySubGroupLogic = (directFilterCount, nestedSubGroupCount) => {
  if (directFilterCount > 1) return true;

  const hasDirectBlock = directFilterCount > 0;
  const hasNestedSubGroups = nestedSubGroupCount > 0;
  if (hasDirectBlock && hasNestedSubGroups) return true;

  return nestedSubGroupCount > 1;
};

const buildSubGroupDetail = (groupNode, subGroupCode) => {
  const normalizedNode = collapseDisplayWrappers(groupNode);
  if (!normalizedNode || typeof normalizedNode !== "object") return null;

  const totalFilterCount = countGroupItems(normalizedNode);
  if (totalFilterCount <= 0) return null;

  const directConditionTexts = collectDirectConditionTexts(normalizedNode);
  const directLogic = getItemLogic(normalizedNode);
  const directFilterCount = Array.isArray(normalizedNode?.items)
    ? normalizedNode.items.length
    : 0;
  const childGroups = Array.isArray(normalizedNode?.subGroups)
    ? normalizedNode.subGroups
    : [];
  const nestedSubGroups = childGroups
    .map((childGroup, childIndex) =>
      buildSubGroupDetail(childGroup, `${subGroupCode}.${childIndex + 1}`),
    )
    .filter(Boolean);

  const description = directConditionTexts.length
    ? buildFallbackGroupDescription(directConditionTexts, directLogic)
    : "This sub-group is defined by nested sub-groups.";
  const subgroupLogic = getPrimarySubGroupLogic(normalizedNode);
  const showLogic = shouldDisplaySubGroupLogic(
    directFilterCount,
    nestedSubGroups.length,
  );

  return {
    groupLabel: `Sub-group ${subGroupCode}`,
    summary: buildSubGroupSummary(directFilterCount, nestedSubGroups),
    description,
    logic: showLogic ? subgroupLogic : "",
    showLogic,
    directFilterCount,
    totalFilterCount,
    subGroups: nestedSubGroups,
  };
};

const buildOuterGroupSummary = (filterCount, subGroupCount, joinLogic) => {
  if (subGroupCount > 1 && joinLogic) {
    return `Contains ${subGroupCount} sub-groups joined by ${joinLogic}, with ${formatFilterCount(filterCount)} total.`;
  }
  if (subGroupCount === 1) {
    return `Contains 1 sub-group with ${formatFilterCount(filterCount)} total.`;
  }
  return `Contains ${formatFilterCount(filterCount)}.`;
};

const buildExplainGroupsFromBuilder = (builderGroup) => {
  if (!builderGroup || typeof builderGroup !== "object") return [];

  const outerTerms = explodeOuterTerms(getGroupTerms(builderGroup, []));
  return outerTerms
    .map((outerTerm, outerIndex) => {
      const groupNode = collapseDisplayWrappers(outerTerm?.group);
      if (!groupNode || typeof groupNode !== "object") return null;

      const filterCount = countGroupItems(groupNode);
      if (filterCount <= 0) return null;

      const groupNumber = outerIndex + 1;
      const innerTerms = getGroupTerms(groupNode, outerTerm.path);
      const subGroups = innerTerms
        .map((term, index) =>
          buildSubGroupDetail(term?.group, toLetterToken(index)),
        )
        .filter(Boolean);

      const joinLogic = getTermsJoinLogic(
        innerTerms,
        groupNode?.logic || "AND",
      );
      const connectorToPrevious =
        outerIndex > 0
          ? normalizeGroupLogic(
              outerTerm?.parentConnectorLogic,
              builderGroup?.logic || "AND",
            )
          : "";
      const connectorDescription =
        outerIndex > 0
          ? connectorToPrevious === "EXCLUDE"
            ? "This group excludes contacts matched by its conditions from the previous groups."
            : connectorToPrevious === "OR"
              ? "This group offers an alternative — contacts matching either this or the previous groups are included."
              : "This group adds additional required conditions (AND) to the previous groups."
          : "";

      return {
        groupLabel: `Group ${groupNumber}`,
        summary: buildOuterGroupSummary(
          filterCount,
          subGroups.length,
          joinLogic,
        ),
        description: connectorDescription,
        logic:
          subGroups.length > 1
            ? joinLogic || normalizeGroupLogic(groupNode?.logic, "AND")
            : "",
        showLogic: subGroups.length > 1,
        subGroups,
      };
    })
    .filter(Boolean);
};

const _appendSubGroupLogicLines = (
  groupNode,
  groupLabel,
  subGroupCode,
  lines,
) => {
  const normalizedNode = collapseDisplayWrappers(groupNode);
  if (!normalizedNode || typeof normalizedNode !== "object") return;

  const subGroupLabel = `${groupLabel} > Sub-group ${subGroupCode}`;
  const subGroupLogic = getPrimarySubGroupLogic(normalizedNode);
  lines.push(
    `${subGroupLabel}: ${_describeLogicRequirement(subGroupLogic)} (${subGroupLogic}).`,
  );

  const childGroups = Array.isArray(normalizedNode?.subGroups)
    ? normalizedNode.subGroups
    : [];
  childGroups.forEach((childGroup, childIndex) => {
    _appendSubGroupLogicLines(
      childGroup,
      groupLabel,
      `${subGroupCode}.${childIndex + 1}`,
      lines,
    );
  });
};

const buildLogicExplanationFromBuilder = (builderGroup) => {
  if (!builderGroup || typeof builderGroup !== "object") return "";

  const outerTerms = explodeOuterTerms(getGroupTerms(builderGroup, []));
  if (outerTerms.length === 0) return "";

  const lines = [];

  // Single group — keep it simple
  if (outerTerms.length === 1) {
    const groupNode = collapseDisplayWrappers(outerTerms[0]?.group);
    if (!groupNode || typeof groupNode !== "object") return "";
    const innerTerms = getGroupTerms(groupNode, outerTerms[0].path);
    const joinLogic = getTermsJoinLogic(innerTerms, groupNode?.logic || "AND");

    if (innerTerms.length === 1) {
      const subLogic = getPrimarySubGroupLogic(groupNode);
      if (subLogic === "AND") {
        lines.push("All conditions must be met simultaneously.");
      } else if (subLogic === "OR") {
        lines.push("At least one condition must be met.");
      } else {
        lines.push(`Conditions are combined using ${subLogic} logic.`);
      }
    } else {
      if (joinLogic === "AND") {
        lines.push(
          `This selection has ${innerTerms.length} sub-groups. All sub-groups must match simultaneously.`,
        );
      } else if (joinLogic === "OR") {
        lines.push(
          `This selection has ${innerTerms.length} sub-groups. A contact must match at least one sub-group.`,
        );
      } else {
        lines.push(
          `This selection has ${innerTerms.length} sub-groups combined with ${joinLogic} logic.`,
        );
      }
    }
    return lines.join(" ");
  }

  // Multiple groups
  lines.push(`This selection contains ${outerTerms.length} groups.`);

  outerTerms.forEach((outerTerm, outerIndex) => {
    if (outerIndex === 0) return;
    const connectorToPrevious = normalizeGroupLogic(
      outerTerm?.parentConnectorLogic,
      builderGroup?.logic || "AND",
    );
    const groupLabel = `Group ${outerIndex + 1}`;

    if (connectorToPrevious === "EXCLUDE") {
      lines.push(
        `${groupLabel} excludes its matching contacts from the result.`,
      );
    } else if (connectorToPrevious === "OR") {
      lines.push(
        `${groupLabel} is an alternative — contacts matching either group are included.`,
      );
    } else {
      lines.push(
        `${groupLabel} adds required conditions that must also be met.`,
      );
    }
  });

  return lines.join(" ");
};

const toConditionDescriptor = (item) => {
  const label = String(item?.label || item?.audienceName || "").trim();
  const description = extractFirstSentence(item?.description);
  return {
    label: label || "selected filter",
    description,
  };
};

const formatFilterLabel = (label) => {
  const safeLabel = String(label || "").trim();
  if (!safeLabel) return "selected filter";
  return /filter$/i.test(safeLabel) ? safeLabel : `${safeLabel} filter`;
};

const buildConditionSentence = (descriptor, excluded) => {
  const label = formatFilterLabel(descriptor?.label);
  const descriptionClause = normalizeDescriptionClause(descriptor?.description);

  if (!descriptionClause) {
    if (excluded) return `Exclude contacts matching the ${label}.`;
    return `Include contacts matching the ${label}.`;
  }

  // Check if the clause already starts with a verb form that works after "who"
  const hasVerbLead =
    /^(are|have|can|match|made|use|used|live|located|aged|belong|visited|opened|completed|purchased|spent|satisfy)/i.test(
      descriptionClause,
    );

  if (hasVerbLead) {
    if (excluded) return `Exclude contacts who ${descriptionClause}.`;
    return `Include contacts who ${descriptionClause}.`;
  }

  // Check if the clause is a self-contained phrase (has a subject + verb pattern)
  const hasSentenceStructure = /^(contacts?|customers?|their|the)\s/i.test(
    descriptionClause,
  );
  if (hasSentenceStructure) {
    if (excluded) return `Exclude: ${descriptionClause}.`;
    return `${descriptionClause.charAt(0).toUpperCase() + descriptionClause.slice(1)}.`;
  }

  if (excluded) return `Exclude contacts where: ${descriptionClause}.`;
  return `Contacts where: ${descriptionClause}.`;
};

const collectConditionEntriesFromGroup = (
  groupNode,
  inheritedExcluded,
  entries,
) => {
  const normalizedNode = collapseDisplayWrappers(groupNode);
  if (!normalizedNode || typeof normalizedNode !== "object") return;

  const terms = getGroupTerms(normalizedNode, []);
  terms.forEach((term, index) => {
    const connectorLogic =
      index > 0
        ? normalizeGroupLogic(
            term?.parentConnectorLogic,
            normalizedNode?.logic || "AND",
          )
        : "";
    const isExcluded = inheritedExcluded || connectorLogic === "EXCLUDE";

    if (term?.kind === "self") {
      const items = Array.isArray(term?.group?.items) ? term.group.items : [];
      items.forEach((item) => {
        entries.push({
          descriptor: toConditionDescriptor(item),
          excluded: isExcluded,
        });
      });
      return;
    }

    collectConditionEntriesFromGroup(term?.group, isExcluded, entries);
  });
};

const buildExplainConditionsFromBuilder = (builderGroup) => {
  if (!builderGroup || typeof builderGroup !== "object") return [];

  const entries = [];
  const outerTerms = explodeOuterTerms(getGroupTerms(builderGroup, []));
  outerTerms.forEach((outerTerm, outerIndex) => {
    const connectorToPrevious =
      outerIndex > 0
        ? normalizeGroupLogic(
            outerTerm?.parentConnectorLogic,
            builderGroup?.logic || "AND",
          )
        : "";
    const isExcludedGroup = connectorToPrevious === "EXCLUDE";
    collectConditionEntriesFromGroup(
      outerTerm?.group,
      isExcludedGroup,
      entries,
    );
  });

  return entries
    .map((entry) =>
      buildConditionSentence(entry?.descriptor, Boolean(entry?.excluded)),
    )
    .filter(Boolean);
};

// ── Helper: extract selector scopes using the same visual group model as QueryGroup ──
function extractScopeDataForSelector(builderGroup) {
  if (!builderGroup || typeof builderGroup !== "object") {
    return { scopeTree: [], flatScopes: [] };
  }

  const flatScopes = [];
  let nextId = 0;

  const createScopeNode = (label, depth, groupNode) => {
    if (!groupNode || typeof groupNode !== "object") return null;

    const filterCount = countGroupItems(groupNode);
    if (filterCount <= 0) return null;

    const partialRule = buildGroupRule(groupNode);
    if (!partialRule) return null;

    const id = `scope-${nextId}`;
    nextId += 1;

    const node = {
      id,
      label,
      depth,
      filterCount,
      partialRule,
      children: [],
    };

    flatScopes.push({
      id,
      label,
      depth,
      filterCount,
      displayLabel: `${label} (${formatFilterCount(filterCount)})`,
      partialRule,
    });

    return node;
  };

  const collectNestedSubGroups = (groupNode, parentCode, depth) => {
    const childSubGroups = Array.isArray(groupNode?.subGroups)
      ? groupNode.subGroups
      : [];

    return childSubGroups
      .map((childSubGroup, childIndex) => {
        const code = `${parentCode}.${childIndex + 1}`;
        const childNode = createScopeNode(
          `Sub-group ${code}`,
          depth,
          childSubGroup,
        );
        if (!childNode) return null;

        childNode.children = collectNestedSubGroups(
          childSubGroup,
          code,
          depth + 1,
        );
        return childNode;
      })
      .filter(Boolean);
  };

  const scopeTree = [];
  const outerTerms = explodeOuterTerms(getGroupTerms(builderGroup, []));
  outerTerms.forEach((outerTerm, outerIndex) => {
    const groupNumber = outerIndex + 1;
    const groupNode = createScopeNode(
      `Group ${groupNumber}`,
      0,
      outerTerm.group,
    );
    if (!groupNode) return;

    const topLevelTerms = getGroupTerms(outerTerm.group, outerTerm.path);
    groupNode.children = topLevelTerms
      .map((term, index) => {
        const topLevelCode = `${groupNumber}.${toLetterToken(index)}`;
        const subGroupNode = createScopeNode(
          `Sub-group ${topLevelCode}`,
          1,
          term.group,
        );
        if (!subGroupNode) return null;

        subGroupNode.children = collectNestedSubGroups(
          term.group,
          topLevelCode,
          2,
        );
        return subGroupNode;
      })
      .filter(Boolean);

    scopeTree.push(groupNode);
  });

  return { scopeTree, flatScopes };
}

/**
 * ExplainValidatePanel — floats next to the builder.
 */
export default function ExplainValidatePanel({
  builderRule,
  builderGroup,
  onClose,
  hasFilters,
}) {
  const [activeTab, setActiveTab] = useState("explain");

  const [explainLoading, setExplainLoading] = useState(false);
  const [explainResult, setExplainResult] = useState(null);
  const [explainError, setExplainError] = useState("");

  const [validateLoading, setValidateLoading] = useState(false);
  const [validateResult, setValidateResult] = useState(null);
  const [validateError, setValidateError] = useState("");
  const [validateQuestion, setValidateQuestion] = useState("");
  const [validateScope, setValidateScope] = useState("all");
  const questionInputRef = useRef(null);
  const scopeDropdownRef = useRef(null);
  const [scopeDropdownOpen, setScopeDropdownOpen] = useState(false);
  const [expandedScopeMap, setExpandedScopeMap] = useState({});

  // Extract scopes from the drag & drop group model (source of truth).
  const { scopeTree, flatScopes: allScopes } = useMemo(
    () => extractScopeDataForSelector(builderGroup),
    [builderGroup],
  );
  const hasSelectableScopes = allScopes.length > 0;
  const defaultExpandedScopeMap = useMemo(() => {
    const defaults = {};
    scopeTree.forEach((node) => {
      if (Array.isArray(node?.children) && node.children.length > 0) {
        defaults[node.id] = true;
      }
    });
    return defaults;
  }, [scopeTree]);

  useEffect(() => {
    setExplainResult(null);
    setExplainError("");
    setValidateResult(null);
    setValidateError("");
    setValidateScope("all");
    setScopeDropdownOpen(false);
  }, [builderRule, builderGroup]);

  useEffect(() => {
    if (activeTab === "validate" && questionInputRef.current) {
      questionInputRef.current.focus();
    }
    if (activeTab !== "validate") {
      setScopeDropdownOpen(false);
    }
  }, [activeTab]);

  useEffect(() => {
    setExpandedScopeMap(defaultExpandedScopeMap);
  }, [defaultExpandedScopeMap]);

  useEffect(() => {
    if (!scopeDropdownOpen) return;

    const handleDocumentMouseDown = (event) => {
      if (
        scopeDropdownRef.current &&
        !scopeDropdownRef.current.contains(event.target)
      ) {
        setScopeDropdownOpen(false);
      }
    };

    const handleDocumentKeyDown = (event) => {
      if (event.key === "Escape") {
        setScopeDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleDocumentMouseDown);
    document.addEventListener("keydown", handleDocumentKeyDown);

    return () => {
      document.removeEventListener("mousedown", handleDocumentMouseDown);
      document.removeEventListener("keydown", handleDocumentKeyDown);
    };
  }, [scopeDropdownOpen]);

  const handleExplain = useCallback(async () => {
    if (!builderRule || !hasFilters) return;
    setExplainLoading(true);
    setExplainError("");
    setExplainResult(null);
    try {
      const result = await explainAudience(builderRule);

      // AI conditions contain rich descriptions from the database
      // (e.g. "Emailable: contacts with a valid email address with active opt-in consent").
      // Visual conditions are built locally from labels only — they lack detail.
      // → Prefer AI conditions when available; use visual only as fallback.
      const aiConditions = Array.isArray(result?.conditions)
        ? result.conditions.filter(Boolean)
        : [];
      const visualConditions = buildExplainConditionsFromBuilder(builderGroup);

      // AI logic explanation is a natural-language paragraph from the LLM.
      // Visual logic explanation is mechanical ("Group 1 > Sub-group A: match ALL conditions (AND).").
      // → Prefer AI explanation; use visual only as fallback.
      const aiLogicExplanation = String(result?.logicExplanation || "").trim();
      const visualLogicExplanation =
        buildLogicExplanationFromBuilder(builderGroup);

      // For groups, visual groups reflect the exact drag-and-drop structure,
      // so they are the source of truth for structural breakdown.
      const aiGroups = Array.isArray(result?.groups) ? result.groups : [];
      const visualGroups = buildExplainGroupsFromBuilder(builderGroup);

      const mergedConditions =
        aiConditions.length > 0 ? aiConditions : visualConditions;

      setExplainResult({
        ...(result || {}),
        totalFilters:
          Number(result?.totalFilters) || mergedConditions.length || 0,
        conditions: mergedConditions,
        logicExplanation: aiLogicExplanation || visualLogicExplanation,
        groups: visualGroups.length > 0 ? visualGroups : aiGroups,
      });
    } catch (err) {
      setExplainError(
        getApiErrorMessage(err, "Unable to explain the selection."),
      );
    } finally {
      setExplainLoading(false);
    }
  }, [builderRule, builderGroup, hasFilters]);

  const handleValidate = useCallback(async () => {
    const q = validateQuestion.trim();
    if (!builderRule || !hasFilters || !q) return;
    setValidateLoading(true);
    setValidateError("");
    setValidateResult(null);
    try {
      let partialJson = null;
      if (validateScope !== "all" && hasSelectableScopes) {
        const selected = allScopes.find((s) => s.id === validateScope);
        if (selected) partialJson = selected.partialRule;
      }
      const result = await validateAudience(builderRule, q, partialJson);
      setValidateResult(result);
    } catch (err) {
      setValidateError(
        getApiErrorMessage(err, "Unable to validate the selection."),
      );
    } finally {
      setValidateLoading(false);
    }
  }, [
    builderRule,
    hasFilters,
    validateQuestion,
    validateScope,
    hasSelectableScopes,
    allScopes,
  ]);

  const handleScopeSelection = useCallback((scopeId) => {
    setValidateScope(scopeId);
    setValidateQuestion("");
    setValidateResult(null);
    setValidateError("");
    setScopeDropdownOpen(false);
  }, []);

  const handleScopeNodeToggle = useCallback((scopeId) => {
    setExpandedScopeMap((prev) => ({
      ...prev,
      [scopeId]: !prev[scopeId],
    }));
  }, []);

  const handleClearValidate = () => {
    setValidateQuestion("");
    setValidateResult(null);
    setValidateError("");
    if (questionInputRef.current) questionInputRef.current.focus();
  };

  const isLoading = explainLoading || validateLoading;
  const canClearValidate = Boolean(
    validateQuestion || validateResult || validateError,
  );

  const selectedScope = useMemo(
    () => allScopes.find((scope) => scope.id === validateScope) || null,
    [allScopes, validateScope],
  );

  // Find selected scope label for the indicator
  const selectedScopeLabel =
    validateScope !== "all"
      ? selectedScope?.displayLabel || "Selected part"
      : "";
  const selectedScopeTriggerLabel =
    validateScope === "all"
      ? "Entire selection"
      : selectedScope?.label || "Selected part";

  return (
    <aside className={styles.panel}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.titleWrap}>
          <span className={styles.icon}>{"🔍"}</span>
          <div>
            <div className={styles.title}>Selection Insight</div>
            <div className={styles.subtitle}>
              Understand or validate your current selection
            </div>
          </div>
        </div>
        <button
          className={styles.closeBtn}
          onClick={onClose}
          type="button"
          aria-label="Close panel"
        >
          {"\u00D7"}
        </button>
      </div>

      {/* Tabs */}
      <div className={styles.tabs}>
        <button
          className={`${styles.tab} ${activeTab === "explain" ? styles.tabActive : ""}`}
          onClick={() => setActiveTab("explain")}
          type="button"
        >
          ✦ Explain
        </button>
        <button
          className={`${styles.tab} ${activeTab === "validate" ? styles.tabActive : ""}`}
          onClick={() => setActiveTab("validate")}
          type="button"
        >
          ✓ Validate
        </button>
      </div>

      {/* Content */}
      <div className={styles.content}>
        {!hasFilters && (
          <div className={styles.emptyState}>
            <span className={styles.emptyIcon}>📋</span>
            <p>
              Your selection is empty. Add some filters to the builder first,
              then use this panel to understand or validate your selection.
            </p>
          </div>
        )}

        {/* ═══════ EXPLAIN TAB ═══════ */}
        {activeTab === "explain" && hasFilters && (
          <div className={styles.tabContent}>
            <p className={styles.description}>
              Generate a detailed explanation of your current selection. Useful
              to understand a complex selection or to document it.
            </p>

            <button
              className={styles.actionBtn}
              onClick={handleExplain}
              disabled={isLoading}
              type="button"
            >
              {explainLoading ? <span className={styles.spinner} /> : "✦"}{" "}
              {explainLoading ? "Analyzing..." : "Explain this selection"}
            </button>

            {explainError && (
              <div className={styles.errorBox}>{explainError}</div>
            )}

            {explainResult && (
              <div className={styles.resultCard}>
                <div className={styles.resultSection}>
                  <div className={styles.resultLabel}>Summary</div>
                  <div className={styles.resultText}>
                    {explainResult.summary}
                  </div>
                </div>

                {explainResult.conditions?.length > 0 && (
                  <div className={styles.resultSection}>
                    <div className={styles.resultLabel}>
                      Conditions ({explainResult.totalFilters} filter
                      {explainResult.totalFilters !== 1 ? "s" : ""})
                    </div>
                    <ul className={styles.conditionList}>
                      {explainResult.conditions.map((cond, i) => (
                        <li key={i} className={styles.conditionItem}>
                          <span className={styles.conditionBullet}>→</span>
                          {cond}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {explainResult.logicExplanation && (
                  <div className={styles.resultSection}>
                    <div className={styles.resultLabel}>Logic</div>
                    <div className={styles.resultText}>
                      {explainResult.logicExplanation}
                    </div>
                  </div>
                )}

                {explainResult.groups?.length > 0 && (
                  <div className={styles.resultSection}>
                    <div className={styles.resultLabel}>Detail by group</div>
                    <div className={styles.groupsContainer}>
                      {explainResult.groups.map((group, i) => (
                        <GroupDetailCard key={i} group={group} depth={0} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ═══════ VALIDATE TAB ═══════ */}
        {activeTab === "validate" && hasFilters && (
          <div className={styles.tabContent}>
            <p className={styles.description}>
              Describe what you want this selection to achieve, and the AI will
              tell you if the current rules match your intent.
            </p>

            {/* Scope selector — groups + sub-groups */}
            {hasSelectableScopes && (
              <div className={styles.scopeSelector}>
                <label className={styles.scopeLabel}>Validate scope:</label>
                <div className={styles.scopeDropdown} ref={scopeDropdownRef}>
                  <button
                    className={`${styles.scopeTrigger} ${scopeDropdownOpen ? styles.scopeTriggerOpen : ""}`}
                    onClick={() => setScopeDropdownOpen((prev) => !prev)}
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={scopeDropdownOpen}
                  >
                    <span className={styles.scopeTriggerText}>
                      {selectedScopeTriggerLabel}
                    </span>
                    <span
                      className={`${styles.scopeTriggerCaret} ${scopeDropdownOpen ? styles.scopeTriggerCaretOpen : ""}`}
                    >
                      ▾
                    </span>
                  </button>

                  {scopeDropdownOpen && (
                    <div className={styles.scopeMenu} role="menu">
                      <div
                        className={styles.scopeMenuRow}
                        style={{ paddingLeft: "6px" }}
                      >
                        <span
                          className={styles.scopeToggleSpacer}
                          aria-hidden="true"
                        />
                        <button
                          className={`${styles.scopeNameBtn} ${validateScope === "all" ? styles.scopeNameBtnSelected : ""}`}
                          onClick={() => handleScopeSelection("all")}
                          type="button"
                        >
                          <span className={styles.scopeNameText}>
                            Entire selection
                          </span>
                        </button>
                      </div>

                      <div className={styles.scopeMenuTree}>
                        {scopeTree.map((scopeNode) => (
                          <ScopeTreeDropdownNode
                            key={scopeNode.id}
                            node={scopeNode}
                            depth={0}
                            expandedMap={expandedScopeMap}
                            selectedId={validateScope}
                            onToggle={handleScopeNodeToggle}
                            onSelect={handleScopeSelection}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className={styles.validateInputWrap}>
              <textarea
                ref={questionInputRef}
                className={styles.validateInput}
                value={validateQuestion}
                onChange={(e) => {
                  if (validateError) setValidateError("");
                  setValidateQuestion(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleValidate();
                  }
                }}
                rows={3}
                placeholder={
                  validateScope === "all"
                    ? 'e.g. "Does this target loyal female customers who are emailable?"'
                    : 'e.g. "Does this group target customers aged 18-24?"'
                }
              />
              <div className={styles.validateActions}>
                <button
                  className={styles.actionBtn}
                  onClick={handleValidate}
                  disabled={isLoading || validateQuestion.trim().length === 0}
                  type="button"
                >
                  {validateLoading ? <span className={styles.spinner} /> : "✓"}{" "}
                  {validateLoading
                    ? "Validating..."
                    : validateScope === "all"
                      ? "Validate selection"
                      : "Validate this part"}
                </button>
                <button
                  className={styles.clearBtn}
                  onClick={handleClearValidate}
                  disabled={isLoading || !canClearValidate}
                  type="button"
                >
                  Clear
                </button>
              </div>
            </div>

            {/* Scope indicator */}
            {validateScope !== "all" && (
              <div className={styles.scopeIndicator}>
                Validating: <strong>{selectedScopeLabel}</strong> only
              </div>
            )}

            {validateError && (
              <div className={styles.errorBox}>{validateError}</div>
            )}

            {validateResult && (
              <div className={styles.resultCard}>
                <div
                  className={`${styles.verdictBadge} ${validateResult.isValid ? styles.verdictValid : styles.verdictInvalid}`}
                >
                  {validateResult.isValid ? "✓ VALID" : "✗ NEEDS CHANGES"}
                </div>

                <div className={styles.resultSection}>
                  <div className={styles.resultLabel}>Verdict</div>
                  <div className={styles.resultText}>
                    {validateResult.verdict}
                  </div>
                </div>

                {validateResult.matchingConditions?.length > 0 && (
                  <div className={styles.resultSection}>
                    <div
                      className={`${styles.resultLabel} ${styles.matchLabel}`}
                    >
                      ✓ Matching conditions
                    </div>
                    <ul className={styles.conditionList}>
                      {validateResult.matchingConditions.map((cond, i) => (
                        <li
                          key={i}
                          className={`${styles.conditionItem} ${styles.conditionMatch}`}
                        >
                          <span className={styles.conditionBullet}>✓</span>
                          {cond}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {validateResult.missingConditions?.length > 0 && (
                  <div className={styles.resultSection}>
                    <div
                      className={`${styles.resultLabel} ${styles.missingLabel}`}
                    >
                      ✗ Missing or incorrect
                    </div>
                    <ul className={styles.conditionList}>
                      {validateResult.missingConditions.map((cond, i) => (
                        <li
                          key={i}
                          className={`${styles.conditionItem} ${styles.conditionMissing}`}
                        >
                          <span className={styles.conditionBullet}>✗</span>
                          {cond}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {validateResult.suggestions?.length > 0 && (
                  <div className={styles.resultSection}>
                    <div
                      className={`${styles.resultLabel} ${styles.suggestLabel}`}
                    >
                      💡 Suggestions
                    </div>
                    <ul className={styles.conditionList}>
                      {validateResult.suggestions.map((sug, i) => (
                        <li
                          key={i}
                          className={`${styles.conditionItem} ${styles.conditionSuggest}`}
                        >
                          <span className={styles.conditionBullet}>→</span>
                          {sug}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
