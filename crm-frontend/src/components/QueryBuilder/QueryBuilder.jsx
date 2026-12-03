import { useEffect, useMemo, useRef, useState } from "react";
import styles from "./QueryBuilder.module.css";
import QueryGroup from "./QueryGroup";
import FormulaText from "./FormulaText";
import ExplainValidatePanel from "./ExplainValidatePanel";
import ContactDetailsModal from "../ContactDetails/ContactDetailsModal";
import useContactDetails from "../../hooks/useContactDetails";
import PopupFilterModal from "../PopupFilterModal";
import {
  confirmGeneratedAudience,
  confirmModifiedAudience,
  generateAudience,
  getApiErrorMessage,
  modifyAudience,
} from "../../api/audienceApi";
import {
  countGroupItems,
  countSubGroups,
  countVisibleGroups,
  describeGroup,
  getVisibleGroupSubGroupCounts,
  normalizeContactId,
} from "./helpers";
import { buildGroupRule } from "../../utils/groupHelpers";

const normalizeFieldKey = (value) =>
  String(value || "")
    .replace(/[_\s-]/g, "")
    .toLowerCase();

const isLikelyModifyInstruction = (value) => {
  const text = String(value || "")
    .trim()
    .toLowerCase();
  if (!text) return false;

  return /\b(remove|delete|exclude|without|except|drop|retire|retirer|supprimer|supprime|enlever|enleve|ajouter|ajoute|add|include|replace|remplacer)\b/i.test(
    text,
  );
};

const readApiField = (source, key) => {
  if (!source || typeof source !== "object") return undefined;
  if (key in source) return source[key];
  const pascalKey = key.charAt(0).toUpperCase() + key.slice(1);
  if (pascalKey in source) return source[pascalKey];

  const wanted = normalizeFieldKey(key);
  const matchKey = Object.keys(source).find(
    (entry) => normalizeFieldKey(entry) === wanted,
  );
  if (matchKey) return source[matchKey];

  return undefined;
};

const asArray = (value) => {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") return [value];
  return [];
};

const extractClarificationOptionsFromText = (text) => {
  const content = String(text || "").trim();
  if (!content) return [];

  const match = content.match(/options?\s*:\s*([\s\S]+)$/i);
  if (!match) return [];

  return match[1]
    .split(/,|\bor\b/gi)
    .map((label) => label.replace(/[.;]+$/g, "").trim())
    .filter(Boolean);
};

const normalizeClarificationOptions = (rawOptions) =>
  asArray(rawOptions)
    .map((opt, index) => {
      const rawCode =
        readApiField(opt, "nodeCode") ?? readApiField(opt, "code");
      const parsedCode = Number(rawCode);
      const nodeCode = Number.isInteger(parsedCode)
        ? parsedCode
        : -(100000 + index);
      const label = String(
        readApiField(opt, "label") ??
          readApiField(opt, "name") ??
          readApiField(opt, "text") ??
          "",
      ).trim();
      const description = String(
        readApiField(opt, "description") ??
          readApiField(opt, "nodeDescription") ??
          "",
      ).trim();
      const path = String(
        readApiField(opt, "path") ?? readApiField(opt, "nodePath") ?? "",
      ).trim();

      return { nodeCode, label, description, path };
    })
    .filter((opt) => opt.label.length > 0);

const normalizeClarifications = (
  rawClarifications,
  conversationHistory = [],
  message = "",
  useHistoryFallback = true,
) => {
  const direct = asArray(rawClarifications)
    .map((item) => {
      const type = String(readApiField(item, "type") || "checkbox").trim();
      const rawPopupNode = readApiField(item, "popupNode") || null;
      return {
        label: String(readApiField(item, "label") || "").trim(),
        type,
        options: normalizeClarificationOptions(readApiField(item, "options")),
        allowAll: Boolean(readApiField(item, "allowAll")),
        // Pour type popup_input : nœud POPUP à ouvrir dans PopupFilterModal
        popupNode: rawPopupNode
          ? {
              nodeCode: rawPopupNode.nodeCode,
              label: rawPopupNode.label || rawPopupNode.popupFieldName || "",
              popupEntityName: rawPopupNode.popupEntityName,
              popupFieldName: rawPopupNode.popupFieldName,
              popupCalculationType: rawPopupNode.popupCalculationType,
              popupOperators: rawPopupNode.popupOperators,
              popupUnit: rawPopupNode.popupUnit,
              isPopupEnabled: true,
            }
          : null,
      };
    })
    .filter(
      (item) =>
        item.options.length > 0 ||
        item.label.length > 0 ||
        item.type === "popup_input",
    );

  if (direct.length > 0) return direct;
  if (!useHistoryFallback) return [];

  const lastAssistantText = [...conversationHistory]
    .reverse()
    .find(
      (turn) => String(turn?.role || "").toLowerCase() === "assistant",
    )?.content;

  const optionsFromText = extractClarificationOptionsFromText(
    lastAssistantText || message,
  );
  if (optionsFromText.length === 0) return [];

  const fallbackLabelSource = String(lastAssistantText || message || "").trim();
  const fallbackLabel =
    fallbackLabelSource.split(/options?\s*:/i)[0].trim() ||
    "Please choose options";

  return [
    {
      label: fallbackLabel,
      type: "checkbox",
      options: optionsFromText.map((label, index) => ({
        nodeCode: -(200000 + index),
        label,
      })),
      allowAll: true,
    },
  ];
};

const normalizeConversationHistory = (rawHistory) =>
  asArray(rawHistory)
    .flatMap((entry) => (Array.isArray(entry) ? entry : [entry]))
    .map((opt) => ({
      role: String(readApiField(opt, "role") || "").trim(),
      content: String(readApiField(opt, "content") || "").trim(),
    }))
    .filter((turn) => turn.role && turn.content);

const buildNodeLabelMap = (treeData) => {
  const map = new Map();
  const roots = Array.isArray(treeData) ? treeData : treeData ? [treeData] : [];
  const visit = (node, parentPath = []) => {
    if (!node || typeof node !== "object") return;
    const nodeCode = Number(node.nodeCode);
    const rawLabel = String(node.label || "").trim();
    const fallbackLabel =
      Number.isInteger(nodeCode) && nodeCode > 0 ? `Node ${nodeCode}` : "";
    const nodeLabel = rawLabel || fallbackLabel;
    const currentPath = nodeLabel ? [...parentPath, nodeLabel] : parentPath;

    if (Number.isInteger(nodeCode) && nodeCode > 0) {
      map.set(nodeCode, {
        label: nodeLabel || `Node ${nodeCode}`,
        description: String(node.description || "").trim(),
        path: currentPath.join(" > "),
      });
    }
    (Array.isArray(node.children) ? node.children : []).forEach((child) =>
      visit(child, currentPath),
    );
  };
  roots.forEach((root) => visit(root, []));
  return map;
};

const cleanTechnicalParts = (text) => {
  return text
    .replace(/Keywords?:\s*[^.]*\./gi, "")
    .replace(/Technical rule:\s*[^.]*\./gi, "")
    .replace(/Use this node for:\s*[^.]*\./gi, "")
    .replace(/NOT for\s*[^.]*\./gi, "")
    .replace(/This is NOT for\s*[^.]*\./gi, "")
    .replace(/This is the OPPOSITE\s*[^.]*\./gi, "")
    .replace(/^Group:\s*/i, "")
    .replace(/Children:\s*[^.]*\./gi, "")
    .replace(/Contains:\s*[^.]*\./gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\.{2,}/g, ".")
    .trim();
};

const toShortDescription = (value) => {
  const raw = String(value || "").trim();
  if (!raw) return "";

  const description = cleanTechnicalParts(raw);
  if (!description) return "";

  const firstSentence = description.match(/^[\s\S]*?[.!?](?=\s|$)/)?.[0];
  return String(firstSentence || description)
    .replace(/:([^\s])/g, ": $1")
    .trim();
};

const extractLeavesFromBuilderJson = (json, nodeLabelMap) => {
  if (!json || typeof json !== "object") return [];
  const type = String(json.type || "").toLowerCase();
  if (type === "leaf") {
    const nodeCode = Number(json.nodeCode);
    if (!Number.isInteger(nodeCode) || nodeCode <= 0) return [];
    const meta = nodeLabelMap?.get(nodeCode);
    return [
      {
        ruleType: "leaf",
        nodeCode,
        label:
          meta?.label || String(json.label || "").trim() || `Node ${nodeCode}`,
        description: meta?.description || String(json.description || "").trim(),
        path: String(meta?.path || json.path || "").trim(),
      },
    ];
  }
  if (type === "popup") {
    const label =
      String(
        json.popupLabel || json.label || json.popupFieldName || "",
      ).trim() || "Custom filter";
    return [
      {
        ruleType: "popup",
        nodeCode: json.nodeCode || null,
        label,
        description: "",
        path: "",
        popupEntityName: json.popupEntityName,
        popupFieldName: json.popupFieldName,
        popupCalculationType: json.popupCalculationType,
        popupOperator: json.popupOperator,
        popupValue: json.popupValue,
        popupValueMax: json.popupValueMax,
        popupPeriodDays: json.popupPeriodDays,
        popupLabel: json.popupLabel,
      },
    ];
  }
  if (type === "group" && Array.isArray(json.rules)) {
    return json.rules.flatMap((rule) =>
      extractLeavesFromBuilderJson(rule, nodeLabelMap),
    );
  }
  return [];
};

const collectLondonZoneOptionsFromTree = (treeData) => {
  const roots = Array.isArray(treeData) ? treeData : treeData ? [treeData] : [];
  if (roots.length === 0) return [];

  const options = [];
  const seen = new Set();

  const visit = (node) => {
    if (!node || typeof node !== "object") return;

    const label = String(node.label || "").trim();
    const nodeCode = Number(node.nodeCode);
    if (
      /^london\s+[a-z]{1,2}$/i.test(label) &&
      Number.isInteger(nodeCode) &&
      nodeCode > 0
    ) {
      const key = `${nodeCode}:${label.toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        options.push({ nodeCode, label });
      }
    }

    const children = Array.isArray(node.children) ? node.children : [];
    children.forEach(visit);
  };

  roots.forEach(visit);
  return options.sort((a, b) => a.label.localeCompare(b.label));
};

const AI_FORMULA_LOGICS = ["AND", "OR", "EXCLUDE"];

const normalizeFormulaLogic = (value, fallback = "AND") => {
  const normalized = String(value || fallback).toUpperCase();
  return AI_FORMULA_LOGICS.includes(normalized) ? normalized : "AND";
};

const AI_MERGE_OPTIONS = [
  {
    logic: "AND",
    title: "AND",
    badge: "",
    description:
      "Les contacts doivent correspondre aux filtres existants ET a la nouvelle formule. Reduit l'audience.",
  },
  {
    logic: "OR",
    title: "OR",
    badge: "",
    description:
      "Les contacts peuvent correspondre aux filtres existants OU a la nouvelle formule. Elargit l'audience.",
  },
  {
    logic: "EXCLUDE",
    title: "EXCLUDE",
    badge: "",
    description:
      "Les contacts de la nouvelle formule sont retires des resultats. Utile pour exclure des segments.",
  },
];

const AI_MERGE_PLACEMENT_OPTIONS = [
  {
    key: "append_new_subgroup",
    title: "Append as new sub-group",
    description:
      "Create a new sub-group at the end, then place the AI formula there.",
  },
  {
    key: "append_selected_subgroups",
    title: "Insert into selected groups/sub-groups",
    description:
      "Pick one or more existing groups or sub-groups and append the AI formula inside each one.",
  },
];

const buildAiMergeGroupTargets = (rootGroup) => {
  const targets = [];
  const toLetterToken = (zeroBasedIndex) => {
    if (!Number.isInteger(zeroBasedIndex) || zeroBasedIndex < 0) return "A";
    let value = zeroBasedIndex;
    let token = "";
    while (value >= 0) {
      token = String.fromCharCode(65 + (value % 26)) + token;
      value = Math.floor(value / 26) - 1;
    }
    return token;
  };
  const getGroupNodeByPath = (path) => {
    const normalizedPath = Array.isArray(path) ? path : [];
    let current = rootGroup;
    for (let index = 0; index < normalizedPath.length; index += 1) {
      const subGroupIndex = normalizedPath[index];
      const subGroups = Array.isArray(current?.subGroups)
        ? current.subGroups
        : [];
      if (
        !Number.isInteger(subGroupIndex) ||
        subGroupIndex < 0 ||
        subGroupIndex >= subGroups.length
      ) {
        return null;
      }
      current = subGroups[subGroupIndex];
    }
    return current || null;
  };
  const hasSelfBlock = (groupNode) => {
    const subGroups = Array.isArray(groupNode?.subGroups)
      ? groupNode.subGroups
      : [];
    return (groupNode?.items?.length || 0) > 0 || subGroups.length === 0;
  };
  const buildSubGroupLabelCode = (path, includeSelfBlock = false) => {
    if (!Array.isArray(path) || path.length === 0) return "";
    const baseGroupIndex = path[0];
    if (!Number.isInteger(baseGroupIndex) || baseGroupIndex < 0) return "";

    const segments = [`${baseGroupIndex + 1}`];
    const baseGroupNode = getGroupNodeByPath([baseGroupIndex]);
    if (!baseGroupNode) return "";

    if (includeSelfBlock) {
      segments.push("A");
      return segments.join(".");
    }

    if (path.length === 1) return segments.join(".");

    const topLevelSubGroupIndex = path[1];
    if (!Number.isInteger(topLevelSubGroupIndex) || topLevelSubGroupIndex < 0) {
      return "";
    }

    const topLevelLetterIndex =
      topLevelSubGroupIndex + (hasSelfBlock(baseGroupNode) ? 1 : 0);
    segments.push(toLetterToken(topLevelLetterIndex));

    let currentGroupNode = Array.isArray(baseGroupNode?.subGroups)
      ? baseGroupNode.subGroups[topLevelSubGroupIndex]
      : null;

    for (let level = 2; level < path.length; level += 1) {
      const subGroupIndex = path[level];
      if (!Number.isInteger(subGroupIndex) || subGroupIndex < 0) return "";
      segments.push(String(subGroupIndex + 1));

      const nextSubGroups = Array.isArray(currentGroupNode?.subGroups)
        ? currentGroupNode.subGroups
        : [];
      currentGroupNode =
        subGroupIndex >= 0 && subGroupIndex < nextSubGroups.length
          ? nextSubGroups[subGroupIndex]
          : null;
    }

    return segments.join(".");
  };
  const buildSelfOnlyGroupFormula = (groupNode) => {
    if (!groupNode || typeof groupNode !== "object") return "";
    const selfOnlyGroup = {
      ...(groupNode || {}),
      items: Array.isArray(groupNode.items) ? [...groupNode.items] : [],
      itemLogics: Array.isArray(groupNode.itemLogics)
        ? [...groupNode.itemLogics]
        : [],
      subGroups: [],
    };
    return String(describeGroup(selfOnlyGroup) || "").trim();
  };

  const visit = (groupNode, path = []) => {
    if (!groupNode || typeof groupNode !== "object") return;

    if (path.length > 0) {
      const depth = path.length;
      const groupLabelCode = `${path[0] + 1}`;
      const formula = String(describeGroup(groupNode) || "").trim();
      const itemsCount = Array.isArray(groupNode.items)
        ? groupNode.items.length
        : 0;
      const totalItemCount = countGroupItems(groupNode);
      const baseKey = path.join(".");

      if (depth === 1) {
        targets.push({
          path: [...path],
          pathKey: `${baseKey}::group`,
          label: `Group ${groupLabelCode}`,
          depth,
          targetKind: "group",
          applyMode: "append_new_subgroup",
          formula: formula || "(No formula yet)",
          itemCount: totalItemCount,
        });

        if (itemsCount > 0) {
          const selfFormula = buildSelfOnlyGroupFormula(groupNode);
          targets.push({
            path: [...path],
            pathKey: `${baseKey}::self-subgroup`,
            label: `Sub-group ${buildSubGroupLabelCode(path, true)}`,
            depth: depth + 1,
            targetKind: "subgroup",
            applyMode: "merge_inside_group",
            formula: selfFormula || formula || "(No formula yet)",
            itemCount: itemsCount,
          });
        }
      } else {
        targets.push({
          path: [...path],
          pathKey: `${baseKey}::subgroup`,
          label: `Sub-group ${buildSubGroupLabelCode(path, false)}`,
          depth,
          targetKind: "subgroup",
          applyMode: "merge_inside_group",
          formula: formula || "(No formula yet)",
          itemCount: totalItemCount,
        });
      }
    }

    const subGroups = Array.isArray(groupNode?.subGroups)
      ? groupNode.subGroups
      : [];
    subGroups.forEach((subGroup, index) => visit(subGroup, [...path, index]));
  };

  visit(rootGroup, []);
  return targets;
};

const extractLeafNodeCodesFromBuilderJson = (json) => {
  if (!json || typeof json !== "object") return [];

  const type = String(json.type || "").toLowerCase();
  if (type === "leaf") {
    const nodeCode = Number(json.nodeCode);
    return Number.isInteger(nodeCode) && nodeCode > 0 ? [nodeCode] : [];
  }

  if (type === "popup") return [];

  if (type === "group" && Array.isArray(json.rules)) {
    return json.rules.flatMap((rule) =>
      extractLeafNodeCodesFromBuilderJson(rule),
    );
  }

  return [];
};

const describeBuilderJsonFormula = (
  json,
  nodeLabelMap,
  wrapAsGroup = false,
) => {
  if (!json || typeof json !== "object") return "";

  const type = String(json.type || "").toLowerCase();
  if (type === "leaf") {
    const nodeCode = Number(json.nodeCode);
    if (!Number.isInteger(nodeCode) || nodeCode <= 0) return "";
    const nodeMeta = nodeLabelMap?.get(nodeCode);
    const label = String(nodeMeta?.label || json.label || "").trim();
    return label || `Node ${nodeCode}`;
  }

  if (type === "popup") {
    return (
      String(
        json.popupLabel || json.label || json.popupFieldName || "",
      ).trim() || "Custom filter"
    );
  }

  if (type === "group") {
    const logic = normalizeFormulaLogic(json.logic, "AND");
    const parts = asArray(json.rules)
      .map((rule) => describeBuilderJsonFormula(rule, nodeLabelMap, true))
      .filter(Boolean);

    if (parts.length === 0) return "";
    if (parts.length === 1) return parts[0];

    const expression = parts.join(` ${logic} `);
    return wrapAsGroup ? `(${expression})` : expression;
  }

  return "";
};

const buildAiBuilderRuleDragPayload = (builderJson) => {
  if (!builderJson || typeof builderJson !== "object") return null;
  return {
    dragType: "aiBuilderRule",
    source: "aiFormulaMiniBuilder",
    builderJson,
  };
};

const cloneBuilderJson = (builderJson) => {
  if (!builderJson || typeof builderJson !== "object") return null;
  try {
    return JSON.parse(JSON.stringify(builderJson));
  } catch {
    return null;
  }
};

const getPositiveNodeCode = (value) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const extractRetryDelayMsFromAiError = (message) => {
  const text = String(message || "").toLowerCase();
  if (!text) return null;

  const retryPart =
    text.match(/reessayer\s+dans\s+([^.]*)/i)?.[1] ||
    text.match(/try again in\s+([^.]*)/i)?.[1] ||
    "";
  if (!retryPart) return null;

  const hours = Number(retryPart.match(/(\d+)\s*h/i)?.[1] || 0);
  const minutes = Number(retryPart.match(/(\d+)\s*min/i)?.[1] || 0);
  const seconds = Number(retryPart.match(/(\d+)\s*s/i)?.[1] || 0);
  if (
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes) ||
    !Number.isFinite(seconds)
  ) {
    return null;
  }

  const totalSeconds = hours * 3600 + minutes * 60 + seconds;
  if (totalSeconds <= 0) return null;

  return Math.round(totalSeconds * 1000);
};

export default function QueryBuilder({
  tree,
  group,
  count,
  loading,
  busy,
  audienceMode,
  previewData,
  errorMessage,
  compareResult,
  compareDetails,
  pendingPopupRule,
  onDrop,
  onRemoveItem,
  onChangeAudienceMode,
  onChangeLogic,
  onAddSubGroup,
  onAddNestedSubGroup,
  onRemoveSubGroup,
  onMoveSubGroup,
  onMoveSelfBlock,
  onMoveOuterGroup,
  onOpenCampaign,
  onApplyGeneratedRules,
  onClearPendingPopup,
  onClosePreview,
  onCloseCompare,
}) {
  const totalItems = countGroupItems(group);
  const totalGroups = countVisibleGroups(group);
  const totalSubGroups = countSubGroups(group);
  const subGroupsByGroup = getVisibleGroupSubGroupCounts(group);
  const subGroupsByGroupLabel = subGroupsByGroup
    .map((count, index) => `G${index + 1}:${count}`)
    .join(", ");
  const liveRuleText = describeGroup(group);
  const normalizedAudienceMode = String(audienceMode || "").toLowerCase();
  const effectiveAudienceMode =
    normalizedAudienceMode === "snapshot" ||
    normalizedAudienceMode === "dynamic"
      ? normalizedAudienceMode
      : "dynamic";
  const audienceModeLabel =
    effectiveAudienceMode === "snapshot" ? "Snapshot" : "Dynamic";
  const audienceModeHelper =
    effectiveAudienceMode === "snapshot" ? "Frozen contacts" : "Live database";
  const [compareViewByAudience, setCompareViewByAudience] = useState({});
  const previewSectionRef = useRef(null);
  const compareSectionRef = useRef(null);

  const {
    isOpen: isContactDetailsOpen,
    isLoading: isContactDetailsLoading,
    selectedContactPreview,
    selectedDetails: selectedContactDetails,
    errorMessage: contactDetailsErrorMessage,
    openContactDetails,
    closeContactDetails,
    retryLoadContactDetails,
  } = useContactDetails();

  const renderContactName = (contact) => {
    const fullName =
      `${contact?.firstName || ""} ${contact?.lastName || ""}`.trim() ||
      "Unknown";
    const contactId = normalizeContactId(contact?.contactId);
    return (
      <button
        className={styles["contact-link-btn"]}
        disabled={contactId === null}
        onClick={() => openContactDetails(contact)}
        data-tooltip={contactId === null ? "" : "Click to see full details"}
        aria-label={
          contactId === null
            ? "Contact ID unavailable"
            : "View full contact details"
        }
        type="button"
      >
        <span>{fullName}</span>
      </button>
    );
  };

  const selectedCompareView = compareResult
    ? compareViewByAudience[compareResult.audienceId] || "snapshot"
    : "snapshot";

  const compareTabs = useMemo(() => {
    if (!compareResult) return [];
    return [
      {
        key: "snapshot",
        label: "Snapshot",
        count: compareResult.snapshotCount ?? 0,
        contacts: compareDetails?.snapshotContacts ?? [],
      },
      {
        key: "dynamic",
        label: "Dynamic",
        count: compareResult.dynamicCount ?? 0,
        contacts: compareDetails?.dynamicContacts ?? [],
      },
      {
        key: "added",
        label: "Added",
        count: compareResult.addedCount ?? 0,
        contacts: compareDetails?.addedContacts ?? [],
      },
      {
        key: "removed",
        label: "Removed",
        count: compareResult.removedCount ?? 0,
        contacts: compareDetails?.removedContacts ?? [],
      },
    ];
  }, [compareResult, compareDetails]);

  const activeCompareTab = useMemo(
    () =>
      compareTabs.find((t) => t.key === selectedCompareView) ||
      compareTabs[0] ||
      null,
    [compareTabs, selectedCompareView],
  );

  const isCompareContactsLoading =
    !!compareResult &&
    (!compareDetails || compareDetails.audienceId !== compareResult.audienceId);
  const londonZoneOptions = useMemo(
    () => collectLondonZoneOptionsFromTree(tree),
    [tree],
  );

  const nodeLabelMap = useMemo(() => buildNodeLabelMap(tree), [tree]);
  const getClarificationOptionDescription = (option) => {
    const nodeCode = getPositiveNodeCode(option?.nodeCode);
    const nodeMeta = nodeCode !== null ? nodeLabelMap.get(nodeCode) : null;
    const directDescription = String(option?.description || "").trim();
    const fallbackDescription = String(nodeMeta?.description || "").trim();
    return toShortDescription(directDescription || fallbackDescription);
  };

  const [isAiPanelOpen, setIsAiPanelOpen] = useState(false);
  const [aiInput, setAiInput] = useState("");
  const [aiMessages, setAiMessages] = useState([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiStatus, setAiStatus] = useState("IDLE");
  const [aiSessionId, setAiSessionId] = useState("");
  const [aiConversationHistory, setAiConversationHistory] = useState([]);
  const [aiClarifications, setAiClarifications] = useState([]);
  const [aiSelectedNodeCodes, setAiSelectedNodeCodes] = useState([]);
  // ── État pour la clarification popup_input ─────────────────────────────────
  const [aiPopupClarificationNode, setAiPopupClarificationNode] =
    useState(null);
  const [aiPopupClarificationOpen, setAiPopupClarificationOpen] =
    useState(false);
  const [aiBuilderJson, setAiBuilderJson] = useState(null);
  const [aiOriginalPrompt, setAiOriginalPrompt] = useState("");
  const [aiFlowType, setAiFlowType] = useState("generate");
  const [aiModifyInstruction, setAiModifyInstruction] = useState("");
  const [aiModifyBaseFormula, setAiModifyBaseFormula] = useState(null);
  const [aiFormulaDragging, setAiFormulaDragging] = useState(false);
  const [aiOpenHintKey, setAiOpenHintKey] = useState("");
  const [isAiMergeModalOpen, setIsAiMergeModalOpen] = useState(false);
  const [mergeModalSource, setMergeModalSource] = useState("ai");
  const [aiMergeLogic, setAiMergeLogic] = useState("AND");
  const [aiMergePlacement, setAiMergePlacement] = useState(
    "append_new_subgroup",
  );
  const [aiMergeSelectedTargetKeys, setAiMergeSelectedTargetKeys] = useState(
    [],
  );
  const [isInsightPanelOpen, setIsInsightPanelOpen] = useState(false);
  const aiRequestVersionRef = useRef(0);
  const handledPendingPopupKeyRef = useRef("");
  const invalidateAiPendingRequests = () => {
    aiRequestVersionRef.current += 1;
  };
  const beginAiRequest = () => {
    aiRequestVersionRef.current += 1;
    return aiRequestVersionRef.current;
  };
  const isCurrentAiRequest = (requestVersion) =>
    aiRequestVersionRef.current === requestVersion;
  const currentBuilderRule = useMemo(() => buildGroupRule(group), [group]);
  const pendingPopupRuleKey = useMemo(
    () => (pendingPopupRule ? JSON.stringify(pendingPopupRule) : ""),
    [pendingPopupRule],
  );
  useEffect(() => {
    const hasPreviewContacts =
      !compareResult && previewData?.contacts?.length > 0;
    if (!hasPreviewContacts || !previewSectionRef.current) return;

    window.requestAnimationFrame(() => {
      previewSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
        inline: "nearest",
      });
    });
  }, [previewData, compareResult]);

  useEffect(() => {
    if (!compareResult || !compareSectionRef.current) return;

    window.requestAnimationFrame(() => {
      compareSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
        inline: "nearest",
      });
    });
  }, [compareResult]);

  useEffect(() => {
    if (!pendingPopupRuleKey || !pendingPopupRule) {
      handledPendingPopupKeyRef.current = "";
      return;
    }
    if (handledPendingPopupKeyRef.current === pendingPopupRuleKey) return;
    handledPendingPopupKeyRef.current = pendingPopupRuleKey;

    setAiError("");
    setMergeModalSource("popup");
    setAiMergeLogic("AND");
    setAiMergePlacement("append_new_subgroup");
    setAiMergeSelectedTargetKeys([]);

    if (totalItems > 0) {
      setIsAiMergeModalOpen(true);
      return;
    }

    const applied = onApplyGeneratedRules?.(pendingPopupRule, {
      mergeLogic: "AND",
      applyMode: "append",
      placement: "append_new_subgroup",
    });
    if (applied !== false) {
      setMergeModalSource("ai");
      onClearPendingPopup?.();
    }
  }, [
    pendingPopupRuleKey,
    pendingPopupRule,
    totalItems,
    onApplyGeneratedRules,
    onClearPendingPopup,
  ]);

  useEffect(() => {
    if (!isAiPanelOpen && !isAiMergeModalOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== "Escape") return;
      if (isAiMergeModalOpen) {
        setIsAiMergeModalOpen(false);
        setAiMergeLogic("AND");
        setAiMergePlacement("append_new_subgroup");
        setAiMergeSelectedTargetKeys([]);
        if (mergeModalSource === "popup") onClearPendingPopup?.();
        setMergeModalSource("ai");
        return;
      }
      if (isAiPanelOpen) setIsAiPanelOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isAiPanelOpen, isAiMergeModalOpen, mergeModalSource, onClearPendingPopup]);

  useEffect(() => {
    if (!aiError) return undefined;

    const retryDelayMs = extractRetryDelayMsFromAiError(aiError);
    const clearAfterMs = retryDelayMs
      ? Math.min(retryDelayMs + 1000, 10 * 60 * 1000)
      : 8000;

    const timerId = window.setTimeout(() => setAiError(""), clearAfterMs);
    return () => window.clearTimeout(timerId);
  }, [aiError]);

  const resetAiConversationContext = () => {
    setAiLoading(false);
    setAiError("");
    setAiStatus("IDLE");
    setAiSessionId("");
    setAiConversationHistory([]);
    setAiClarifications([]);
    setAiSelectedNodeCodes([]);
    setAiBuilderJson(null);
    setAiOriginalPrompt("");
    setAiFlowType("generate");
    setAiModifyInstruction("");
    setAiModifyBaseFormula(null);
    setAiFormulaDragging(false);
    setIsAiMergeModalOpen(false);
    setMergeModalSource("ai");
    setAiMergeLogic("AND");
    setAiMergePlacement("append_new_subgroup");
    setAiMergeSelectedTargetKeys([]);
  };

  const resetAiPanelState = () => {
    invalidateAiPendingRequests();
    setAiInput("");
    setAiMessages([]);
    resetAiConversationContext();
  };

  const openAiPanel = () => {
    resetAiPanelState();
    setIsAiPanelOpen(true);
  };

  const closeAiPanel = () => setIsAiPanelOpen(false);
  const clearAiPanelConversation = () => resetAiPanelState();
  const clearAiInputOnly = () => {
    setAiInput("");
    if (aiError) setAiError("");
  };
  const canClearAiInput = aiInput.trim().length > 0 || aiError.length > 0;

  const addAiMessage = (role, content, metadata = {}) => {
    const text = String(content || "").trim();
    if (!text) return;
    setAiMessages((prev) => [...prev, { role, content: text, ...metadata }]);
  };

  const addAiCancelledFormulaMessage = (builderJsonValue) => {
    if (!builderJsonValue) return;
    const builderJsonSnapshot = cloneBuilderJson(builderJsonValue);

    const cancelledFormula =
      describeBuilderJsonFormula(builderJsonValue, nodeLabelMap) ||
      "Your generated formula";

    addAiMessage(
      "assistant",
      "Application cancelled. Formula was not applied.",
      {
        messageType: "apply-cancelled",
        formula: cancelledFormula,
        builderJsonSnapshot,
        flowType: aiFlowType,
      },
    );
  };

  const applyAiResponse = (response, fallbackMessage = "", context = {}) => {
    const statusRaw =
      String(readApiField(response, "status") || "").toUpperCase() || "READY";
    const message =
      String(readApiField(response, "message") || "").trim() || fallbackMessage;
    const history = normalizeConversationHistory(
      readApiField(response, "conversationHistory"),
    );
    const sessionId = String(readApiField(response, "sessionId") || "").trim();
    const builderJson = readApiField(response, "builderJson") || null;

    // ── RÈGLE UNIVERSELLE ─────────────────────────────────────────────────────
    // Le frontend fait UNIQUEMENT confiance au champ "status" du backend.
    // JAMAIS de regex sur le message — trop fragile pour tous les prompts.
    // Le backend est la seule source de vérité.
    // ─────────────────────────────────────────────────────────────────────────
    const shouldClarify = statusRaw === "NEEDS_CLARIFICATION";
    const requestPrompt = String(context?.originalPrompt || "").trim();
    const effectivePrompt = requestPrompt || aiOriginalPrompt;
    const effectivePromptHasLondon = /\blondon\b/i.test(effectivePrompt);

    // Fallback London UNIQUEMENT si :
    // - backend dit NEEDS_CLARIFICATION
    // - ET le prompt original contient "london"
    // - ET les clarifications du backend sont vides (backend n'a pas su générer les options)
    const builderJsonHasLondon = builderJson
      ? /london/i.test(JSON.stringify(builderJson))
      : false;

    let clarifications = normalizeClarifications(
      readApiField(response, "clarifications"),
      history,
      message,
      shouldClarify,
    );

    if (
      shouldClarify &&
      clarifications.length === 0 &&
      effectivePromptHasLondon &&
      !builderJsonHasLondon &&
      londonZoneOptions.length > 0
    ) {
      clarifications = [
        {
          label: '"London" covers multiple zones. Which one(s) do you want?',
          type: "checkbox",
          options: londonZoneOptions,
          allowAll: true,
        },
      ];
    }

    const status = shouldClarify ? "NEEDS_CLARIFICATION" : "READY";
    // Keep the session id only while clarification is active.
    const nextSessionId = shouldClarify ? sessionId || aiSessionId : "";

    if (message) addAiMessage("assistant", message);

    setAiStatus(status);
    setAiSessionId(nextSessionId);
    setAiConversationHistory(
      history.length > 0 ? history : shouldClarify ? aiConversationHistory : [],
    );
    setAiClarifications(shouldClarify ? clarifications : []);
    setAiSelectedNodeCodes([]);
    setAiBuilderJson(builderJson || null);
  };

  const applyAiModifyResponse = (
    response,
    fallbackMessage = "Modification received.",
  ) => {
    const statusRaw =
      String(readApiField(response, "status") || "").toUpperCase() || "READY";
    const status =
      statusRaw === "NEEDS_CLARIFICATION" ? "NEEDS_CLARIFICATION" : "READY";
    const message =
      String(readApiField(response, "message") || "").trim() || fallbackMessage;
    const formula =
      readApiField(response, "formula") ||
      readApiField(response, "builderJson") ||
      null;
    const partialFormula = readApiField(response, "partialFormula") || null;
    const clarifications = normalizeClarifications(
      readApiField(response, "clarifications"),
      [],
      message,
      false,
    );

    if (message) addAiMessage("assistant", message);

    setAiFlowType("modify");
    setAiStatus(status);
    setAiSessionId("");
    setAiConversationHistory([]);
    setAiClarifications(status === "NEEDS_CLARIFICATION" ? clarifications : []);
    setAiSelectedNodeCodes([]);
    setAiBuilderJson(
      status === "READY"
        ? formula || partialFormula || null
        : partialFormula || formula || aiModifyBaseFormula || null,
    );
  };

  const sendAiPrompt = async (userText, options = {}) => {
    const text = String(userText || "").trim();
    if (!text || aiLoading) return;
    const forceNewConversation = Boolean(options?.forceNewConversation);
    const shouldUseModifyFlow =
      !forceNewConversation &&
      Boolean(currentBuilderRule) &&
      isLikelyModifyInstruction(text);
    const requestVersion = beginAiRequest();

    setAiError("");
    setAiLoading(true);
    addAiMessage("user", text);
    const isClarificationTurn =
      !forceNewConversation &&
      aiStatus === "NEEDS_CLARIFICATION" &&
      Boolean(aiSessionId);
    const requestOriginalPrompt =
      isClarificationTurn && aiOriginalPrompt ? aiOriginalPrompt : text;
    if (!isClarificationTurn) setAiOriginalPrompt(text);

    try {
      if (!isClarificationTurn && shouldUseModifyFlow) {
        setAiFlowType("modify");
        setAiModifyInstruction(text);
        setAiModifyBaseFormula(currentBuilderRule);

        const response = await modifyAudience({
          existingFormula: currentBuilderRule,
          instruction: text,
        });
        if (!isCurrentAiRequest(requestVersion)) return;

        applyAiModifyResponse(response, "Modification analysed.");
        return;
      }

      setAiFlowType("generate");
      setAiModifyInstruction("");
      setAiModifyBaseFormula(null);
      const response = isClarificationTurn
        ? await confirmGeneratedAudience({
            sessionId: aiSessionId,
            userResponse: text,
            conversationHistory: aiConversationHistory,
            selectedNodeCodes: [],
            prompt: requestOriginalPrompt,
          })
        : await generateAudience(text);
      if (!isCurrentAiRequest(requestVersion)) return;

      applyAiResponse(
        response,
        isClarificationTurn
          ? "Clarification received."
          : "AI response received.",
        { originalPrompt: requestOriginalPrompt },
      );
    } catch (error) {
      if (!isCurrentAiRequest(requestVersion)) return;
      setAiError(getApiErrorMessage(error, "Unable to process AI request."));
    } finally {
      if (isCurrentAiRequest(requestVersion)) setAiLoading(false);
    }
  };

  const handleAiSend = async () => {
    const text = aiInput.trim();
    if (!text) return;

    const pendingBuilderJson = aiStatus === "READY" ? aiBuilderJson : null;
    const shouldArchivePendingFormula = Boolean(pendingBuilderJson);

    if (shouldArchivePendingFormula) {
      addAiCancelledFormulaMessage(pendingBuilderJson);
      resetAiConversationContext();
    }

    setAiInput("");
    await sendAiPrompt(text, {
      forceNewConversation: shouldArchivePendingFormula,
    });
  };

  const toggleClarificationOption = (nodeCode) => {
    const normalized = Number(nodeCode);
    if (!Number.isInteger(normalized)) return;
    setAiSelectedNodeCodes((prev) =>
      prev.includes(normalized)
        ? prev.filter((code) => code !== normalized)
        : [...prev, normalized],
    );
  };

  // ── Handler : clarification de type popup_input ───────────────────────────
  // Appelé quand l'user valide la PopupFilterModal ouverte depuis une clarification IA.
  const handlePopupClarificationConfirm = async (condition) => {
    setAiPopupClarificationOpen(false);
    setAiPopupClarificationNode(null);
    if (!condition) return;

    const popupRule = {
      type: "popup",
      nodeCode: condition.nodeCode,
      popupEntityName: condition.popupEntityName,
      popupFieldName: condition.popupFieldName,
      popupCalculationType: condition.popupCalculationType,
      popupOperator: condition.popupOperator,
      popupValue: condition.popupValue,
      popupValueMax: condition.popupValueMax,
      popupPeriodDays: condition.popupPeriodDays,
      popupLabel: condition.popupLabel || condition.label,
    };

    const existingRules =
      aiBuilderJson?.type === "group" && Array.isArray(aiBuilderJson?.rules)
        ? aiBuilderJson.rules
        : aiBuilderJson
          ? [aiBuilderJson]
          : [];

    const mergedBuilder = {
      type: "group",
      logic: "AND",
      rules: [...existingRules, popupRule],
    };

    setAiBuilderJson(mergedBuilder);
    setAiClarifications([]);
    setAiStatus("READY");

    const clarificationAnswer =
      condition.popupLabel || condition.label || "popup confirmed";
    await sendAiPrompt(clarificationAnswer, { forceNewConversation: false });
  };

  const handleConfirmClarifications = async () => {
    // Guard only when nothing is selected or the request is already running.
    if (aiSelectedNodeCodes.length === 0 || aiLoading) return;

    const selectedClarificationEntries = aiClarifications
      .map((item) => {
        const itemOptions = item?.options || [];
        const selectedItemOptions = itemOptions.filter((option) =>
          aiSelectedNodeCodes.includes(Number(option?.nodeCode)),
        );
        const selectedLabels = selectedItemOptions
          .map((option) => String(option?.label || "").trim())
          .filter(Boolean);

        const directPositiveCodes = selectedItemOptions
          .map((option) => getPositiveNodeCode(option?.nodeCode))
          .filter((code) => code !== null);

        let recoveredPositiveCodes = [];

        // Keep recovery scoped to the current clarification item so duplicated
        // labels under different parents do not leak into each other.
        if (directPositiveCodes.length === 0 && selectedLabels.length > 0) {
          recoveredPositiveCodes = itemOptions
            .filter((option) =>
              selectedLabels.some(
                (label) =>
                  normalizeFieldKey(option?.label) === normalizeFieldKey(label),
              ),
            )
            .map((option) => getPositiveNodeCode(option?.nodeCode))
            .filter((code) => code !== null);

          if (recoveredPositiveCodes.length === 0) {
            recoveredPositiveCodes = londonZoneOptions
              .filter((option) =>
                selectedLabels.some(
                  (label) =>
                    normalizeFieldKey(option?.label) ===
                    normalizeFieldKey(label),
                ),
              )
              .map((option) => getPositiveNodeCode(option?.nodeCode))
              .filter((code) => code !== null);
          }
        }

        return {
          label: String(item?.label || "").trim(),
          selectedLabels,
          positiveCodes: Array.from(
            new Set([...directPositiveCodes, ...recoveredPositiveCodes]),
          ),
        };
      })
      .filter(
        (entry) =>
          entry.selectedLabels.length > 0 || entry.positiveCodes.length > 0,
      );

    const selectedLabels = selectedClarificationEntries.flatMap(
      (entry) => entry.selectedLabels,
    );
    const explicitPositiveNodeCodes = Array.from(
      new Set(
        aiSelectedNodeCodes
          .map((code) => getPositiveNodeCode(code))
          .filter((code) => code !== null),
      ),
    );

    // Preserve filters that were already resolved before this clarification turn.
    const existingResolvedNodeCodes = aiBuilderJson
      ? extractLeafNodeCodesFromBuilderJson(aiBuilderJson).filter(
          (code) => Number.isInteger(code) && code > 0,
        )
      : [];

    const newlySelectedPositiveNodeCodes = Array.from(
      new Set(
        selectedClarificationEntries.flatMap((entry) => entry.positiveCodes),
      ),
    );

    const currentTurnPositiveNodeCodes = Array.from(
      new Set([
        ...newlySelectedPositiveNodeCodes,
        ...explicitPositiveNodeCodes,
      ]),
    );

    if (aiFlowType === "modify") {
      const modifySelectedNodeCodes =
        currentTurnPositiveNodeCodes.length > 0
          ? currentTurnPositiveNodeCodes
          : aiSelectedNodeCodes
              .map((code) => Number(code))
              .filter((code) => Number.isInteger(code));
      const modifySelectedSummary =
        modifySelectedNodeCodes.length > 0
          ? modifySelectedNodeCodes.join(", ")
          : aiSelectedNodeCodes.join(", ");
      const modifyUserResponse =
        selectedClarificationEntries.length > 0
          ? selectedClarificationEntries
              .map((entry) => {
                const prefix = entry.label || "Selected";
                return `${prefix}: ${entry.selectedLabels.join(", ")}`;
              })
              .join("; ")
          : `Selected node codes: ${modifySelectedSummary}`;

      const requestVersion = beginAiRequest();
      setAiError("");
      setAiLoading(true);
      addAiMessage("user", modifyUserResponse);

      try {
        const baseFormula =
          aiModifyBaseFormula || currentBuilderRule || aiBuilderJson;
        if (!baseFormula || !aiModifyInstruction) {
          setAiError(
            "Unable to confirm modification. Please try your request again.",
          );
          return;
        }

        const response = await confirmModifiedAudience({
          existingFormula: baseFormula,
          instruction: aiModifyInstruction,
          selectedNodeCodes: modifySelectedNodeCodes,
        });
        if (!isCurrentAiRequest(requestVersion)) return;

        applyAiModifyResponse(response, "Modification confirmed.");
      } catch (error) {
        if (!isCurrentAiRequest(requestVersion)) return;
        setAiError(
          getApiErrorMessage(error, "Unable to confirm modification."),
        );
      } finally {
        if (isCurrentAiRequest(requestVersion)) setAiLoading(false);
      }
      return;
    }

    const selectedPositiveNodeCodes =
      currentTurnPositiveNodeCodes.length > 0
        ? Array.from(
            new Set([
              ...existingResolvedNodeCodes,
              ...currentTurnPositiveNodeCodes,
            ]),
          )
        : [];

    const selectedCodeSummary =
      selectedPositiveNodeCodes.length > 0
        ? selectedPositiveNodeCodes.join(", ")
        : aiSelectedNodeCodes.join(", ");

    const userResponse =
      selectedClarificationEntries.length > 0
        ? selectedClarificationEntries
            .map((entry) => {
              const prefix = entry.label || "Selected";
              return `${prefix}: ${entry.selectedLabels.join(", ")}`;
            })
            .join("; ")
        : `Selected node codes: ${selectedCodeSummary}`;

    const requestVersion = beginAiRequest();
    setAiError("");
    setAiLoading(true);
    addAiMessage("user", userResponse);

    try {
      let response;

      if (selectedPositiveNodeCodes.length > 0 || aiSessionId) {
        // Backend legacy flow accepts selectedNodeCodes even when sessionId is empty.
        response = await confirmGeneratedAudience({
          sessionId: aiSessionId,
          userResponse,
          conversationHistory: aiConversationHistory,
          selectedNodeCodes: selectedPositiveNodeCodes,
          prompt: aiOriginalPrompt,
        });
      } else {
        // Last fallback when no session and no recoverable positive node code.
        const explicitSelectionText =
          selectedLabels.length > 0
            ? `Use exactly these selected options: ${selectedLabels.join(", ")}.`
            : userResponse;
        const contextPrompt = aiOriginalPrompt
          ? `${aiOriginalPrompt}. ${explicitSelectionText}`
          : explicitSelectionText;
        response = await generateAudience(contextPrompt);
      }
      if (!isCurrentAiRequest(requestVersion)) return;

      applyAiResponse(response, "Clarification received.", {
        originalPrompt: aiOriginalPrompt,
      });
    } catch (error) {
      if (!isCurrentAiRequest(requestVersion)) return;
      setAiError(getApiErrorMessage(error, "Unable to confirm selection."));
    } finally {
      if (isCurrentAiRequest(requestVersion)) setAiLoading(false);
    }
  };

  const isPopupMergeModal = mergeModalSource === "popup";
  const activeMergeBuilderJson = isPopupMergeModal
    ? pendingPopupRule
    : aiBuilderJson;

  const resetMergeModalState = () => {
    setIsAiMergeModalOpen(false);
    setMergeModalSource("ai");
    setAiMergeLogic("AND");
    setAiMergePlacement("append_new_subgroup");
    setAiMergeSelectedTargetKeys([]);
  };

  const applyPopupToBuilder = (options = {}) => {
    if (!pendingPopupRule) return false;
    const mergeLogic = normalizeFormulaLogic(
      options?.mergeLogic || aiMergeLogic,
      "AND",
    );
    const placement = String(
      options?.placement || "append_new_subgroup",
    ).toLowerCase();
    const targetPaths = Array.isArray(options?.targetPaths)
      ? options.targetPaths
      : [];
    const targetEntries = Array.isArray(options?.targetEntries)
      ? options.targetEntries
      : [];

    const applied = onApplyGeneratedRules?.(pendingPopupRule, {
      mergeLogic,
      applyMode: "append",
      placement,
      targetEntries,
      targetPaths,
    });
    if (applied === false) {
      setAiError("Unable to apply this filter to the builder. Please try again.");
      return false;
    }

    resetMergeModalState();
    onClearPendingPopup?.();
    return true;
  };

  const applyAiToBuilder = (options = {}) => {
    if (!aiBuilderJson) return false;
    const mergeLogic = normalizeFormulaLogic(
      options?.mergeLogic || aiMergeLogic,
      "AND",
    );
    const applyMode = aiFlowType === "modify" ? "replace" : "append";
    const placement = String(
      options?.placement || "append_new_subgroup",
    ).toLowerCase();
    const targetPaths = Array.isArray(options?.targetPaths)
      ? options.targetPaths
      : [];
    const targetEntries = Array.isArray(options?.targetEntries)
      ? options.targetEntries
      : [];
    const applied = onApplyGeneratedRules?.(aiBuilderJson, {
      mergeLogic,
      applyMode,
      placement,
      targetEntries,
      targetPaths,
    });
    if (applied === false) {
      addAiMessage(
        "assistant",
        "Unable to apply the formula to the builder. Please try again.",
      );
      return false;
    }

    const appliedFormula =
      describeBuilderJsonFormula(aiBuilderJson, nodeLabelMap) ||
      "Your generated formula";
    const builderJsonSnapshot = cloneBuilderJson(aiBuilderJson);

    addAiMessage("assistant", "Applied to builder successfully.", {
      messageType: "apply-success",
      formula: appliedFormula,
      builderJsonSnapshot,
      flowType: aiFlowType,
    });
    setAiInput("");
    resetAiConversationContext();
    return true;
  };

  const handleApplyAiToBuilder = () => {
    if (!aiBuilderJson) return;
    if (aiFlowType !== "modify" && totalItems > 0) {
      setMergeModalSource("ai");
      setAiMergeLogic("AND");
      setAiMergePlacement("append_new_subgroup");
      setAiMergeSelectedTargetKeys([]);
      setIsAiMergeModalOpen(true);
      return;
    }
    applyAiToBuilder({ mergeLogic: "AND", placement: "append_new_subgroup" });
  };

  const handleConfirmAiMerge = () => {
    const selectedTargets = aiMergeGroupTargets
      .filter((target) => aiMergeSelectedTargetKeys.includes(target.pathKey))
      .map((target) => ({
        path: [...target.path],
        mode: target.applyMode,
      }));
    const selectedTargetPaths = selectedTargets.map((target) => target.path);
    const mergeLogicForApply =
      aiMergePlacement === "append_selected_subgroups" ? "AND" : aiMergeLogic;

    if (
      aiMergePlacement === "append_selected_subgroups" &&
      selectedTargets.length === 0
    ) {
      setAiError("Select at least one group or sub-group to continue.");
      return;
    }

    const applyOptions = {
      mergeLogic: mergeLogicForApply,
      placement: aiMergePlacement,
      targetEntries: selectedTargets,
      targetPaths: selectedTargetPaths,
    };

    if (isPopupMergeModal) {
      applyPopupToBuilder(applyOptions);
      return;
    }

    applyAiToBuilder(applyOptions);
  };

  const handleCloseAiMergeModal = () => {
    const shouldClearPendingPopup = isPopupMergeModal;
    resetMergeModalState();
    if (shouldClearPendingPopup) onClearPendingPopup?.();
  };

  const handleCancelAiApply = () => {
    if (!aiBuilderJson) return;

    addAiCancelledFormulaMessage(aiBuilderJson);
    setAiInput("");
    resetAiConversationContext();
  };

  const handleArchiveAiResult = () => {
    if (!aiBuilderJson) return;
    const builderJsonSnapshot = cloneBuilderJson(aiBuilderJson);
    if (!builderJsonSnapshot) {
      setAiError("Unable to archive this result. Please try again.");
      return;
    }
    const archivedFormula =
      describeBuilderJsonFormula(aiBuilderJson, nodeLabelMap) ||
      "Your generated formula";
    addAiMessage("assistant", "Finished using this prompt.", {
      messageType: "apply-archived",
      formula: archivedFormula,
      builderJsonSnapshot,
      flowType: aiFlowType,
    });
    setAiInput("");
    resetAiConversationContext();
  };

  const handleRestoreArchivedResult = (message) => {
    const builderJsonSnapshot = cloneBuilderJson(message?.builderJsonSnapshot);
    if (!builderJsonSnapshot) {
      setAiError("This history item cannot be reopened.");
      return;
    }

    const nextFlowType =
      String(message?.flowType || "").toLowerCase() === "modify"
        ? "modify"
        : "generate";

    setAiError("");
    setAiLoading(false);
    setAiStatus("READY");
    setAiSessionId("");
    setAiConversationHistory([]);
    setAiClarifications([]);
    setAiSelectedNodeCodes([]);
    setAiBuilderJson(builderJsonSnapshot);
    setAiFlowType(nextFlowType);
    setAiModifyInstruction("");
    setAiModifyBaseFormula(null);
    setAiFormulaDragging(false);
    setIsAiMergeModalOpen(false);
    setMergeModalSource("ai");
    setAiMergeLogic("AND");
    setAiMergePlacement("append_new_subgroup");
    setAiMergeSelectedTargetKeys([]);
  };

  const aiReadyLeaves = useMemo(
    () =>
      aiBuilderJson
        ? extractLeavesFromBuilderJson(aiBuilderJson, nodeLabelMap)
        : [],
    [aiBuilderJson, nodeLabelMap],
  );
  const aiReadyFormulaText = useMemo(() => {
    const formulaFromBuilder = aiBuilderJson
      ? describeBuilderJsonFormula(aiBuilderJson, nodeLabelMap)
      : "";
    if (formulaFromBuilder) return formulaFromBuilder;

    const latestAssistant = [...aiMessages]
      .reverse()
      .find((msg) => msg.role === "assistant");
    return latestAssistant?.content || "Audience formula is ready to apply.";
  }, [aiBuilderJson, nodeLabelMap, aiMessages]);

  const aiExistingFormulaPreview = useMemo(
    () => liveRuleText || "(No existing filters)",
    [liveRuleText],
  );
  const aiIncomingFormulaPreview = useMemo(() => {
    if (!activeMergeBuilderJson) return "(No new formula)";
    const nextFormula = describeBuilderJsonFormula(
      activeMergeBuilderJson,
      nodeLabelMap,
    );
    return nextFormula || "(No new formula)";
  }, [activeMergeBuilderJson, nodeLabelMap]);
  const aiMergeGroupTargets = useMemo(
    () => buildAiMergeGroupTargets(group),
    [group],
  );
  const aiMergeSelectedTargets = useMemo(
    () =>
      aiMergeGroupTargets.filter((target) =>
        aiMergeSelectedTargetKeys.includes(target.pathKey),
      ),
    [aiMergeGroupTargets, aiMergeSelectedTargetKeys],
  );
  const aiMergeConfirmDisabled =
    !activeMergeBuilderJson ||
    (aiMergePlacement === "append_selected_subgroups" &&
      aiMergeSelectedTargets.length === 0);
  const aiMergeDestinationSummary =
    aiMergePlacement === "append_selected_subgroups"
      ? aiMergeSelectedTargets.length > 0
        ? aiMergeSelectedTargets.map((target) => target.label).join(", ")
        : "No group/sub-group selected"
      : "New sub-group at the end of builder";
  const aiMergeConfirmLabel =
    aiMergePlacement === "append_selected_subgroups"
      ? `Apply to ${aiMergeSelectedTargets.length} selected target${
          aiMergeSelectedTargets.length > 1 ? "s" : ""
        }`
      : isPopupMergeModal
        ? `Apply filter with ${aiMergeLogic}`
        : `Apply with ${aiMergeLogic}`;
  const mergeModalTitle = isPopupMergeModal
    ? "Comment connecter le nouveau filtre avec vos filtres existants ?"
    : "Comment connecter la nouvelle formule AI avec vos filtres existants ?";
  const mergePlacementQuestion = isPopupMergeModal
    ? "Where should we place the new filter?"
    : "Where should we place the AI formula?";
  const mergeFormulaName = isPopupMergeModal ? "filter" : "AI formula";

  useEffect(() => {
    if (!isAiMergeModalOpen) return;

    setAiMergeSelectedTargetKeys((current) =>
      current.filter((key) =>
        aiMergeGroupTargets.some((target) => target.pathKey === key),
      ),
    );

    if (
      aiMergePlacement === "append_selected_subgroups" &&
      aiMergeGroupTargets.length === 0
    ) {
      setAiMergePlacement("append_new_subgroup");
    }
  }, [isAiMergeModalOpen, aiMergePlacement, aiMergeGroupTargets]);

  const toggleAiMergeTarget = (pathKey) => {
    setAiMergeSelectedTargetKeys((current) =>
      current.includes(pathKey)
        ? current.filter((key) => key !== pathKey)
        : [...current, pathKey],
    );
  };

  const handleAiFormulaDragStart = (event) => {
    const payload = buildAiBuilderRuleDragPayload(aiBuilderJson);
    if (!payload) {
      event.preventDefault();
      return;
    }

    const encoded = JSON.stringify(payload);
    event.dataTransfer.setData("application/json", encoded);
    event.dataTransfer.setData("text/plain", encoded);
    event.dataTransfer.effectAllowed = "copy";

    // Keep the drag preview focused on the formula capsule only.
    if (event.currentTarget instanceof Element) {
      event.dataTransfer.setDragImage(event.currentTarget, 16, 16);
    }

    setAiFormulaDragging(true);
  };

  const handleAiFormulaDragEnd = () => {
    setAiFormulaDragging(false);
  };

  const handleAiLeafChipDragStart = (event, leaf) => {
    const nodeCode = Number(leaf?.nodeCode);
    if (!Number.isInteger(nodeCode) || nodeCode <= 0) {
      event.preventDefault();
      return;
    }

    const payload = JSON.stringify({
      ruleType: "leaf",
      nodeCode,
      label: String(leaf?.label || "").trim() || `Node ${nodeCode}`,
      description: String(leaf?.description || "").trim(),
    });

    event.dataTransfer.setData("application/json", payload);
    event.dataTransfer.setData("text/plain", payload);
    event.dataTransfer.effectAllowed = "copy";
  };

  const handleAiChipTooltipPosition = (event) => {
    const chipElement = event.currentTarget;
    if (!(chipElement instanceof HTMLElement)) return;

    const tooltipElement = chipElement.querySelector(
      `.${styles["ai-mini-builder-tooltip"]}`,
    );
    const panelElement = chipElement.closest(`.${styles["ai-panel"]}`);
    if (!(tooltipElement instanceof HTMLElement)) return;

    const tooltipWidth = tooltipElement.offsetWidth || 252;
    const spacing = 14;

    if (!(panelElement instanceof HTMLElement)) {
      chipElement.dataset.tooltipSide = "right";
      return;
    }

    const panelRect = panelElement.getBoundingClientRect();
    const chipRect = chipElement.getBoundingClientRect();
    const availableRight = panelRect.right - chipRect.left;
    const availableLeft = chipRect.right - panelRect.left;

    if (availableRight >= tooltipWidth + spacing) {
      chipElement.dataset.tooltipSide = "right";
      return;
    }
    if (availableLeft >= tooltipWidth + spacing) {
      chipElement.dataset.tooltipSide = "left";
      return;
    }

    chipElement.dataset.tooltipSide = "center";
  };

  return (
    <div
      className={`${styles["builder-panel"]} ${isAiPanelOpen || isInsightPanelOpen ? styles["builder-panel-with-ai"] : ""}`}
    >
      <div className={styles["builder-main"]}>
        <div className={styles["builder-scroll"]}>
          {/* Header */}
          <div className={styles["builder-header-row"]}>
            <div className={styles["builder-heading"]}>
              <span className={styles["builder-heading-icon"]}>+</span>
              <h2 className={styles["builder-heading-title"]}>
                Build Your Audience Segment
              </h2>
            </div>
            <div className={styles["builder-heading-actions"]}>
              <button
                className={styles["btn-rule-ai"]}
                onClick={openAiPanel}
                disabled={busy}
                type="button"
              >
                {"\u2726 AI"}
              </button>
              <button
                className={styles["btn-rule-ai"]}
                onClick={() => setIsInsightPanelOpen((prev) => !prev)}
                disabled={busy}
                type="button"
                title="Explain or validate your current selection"
              >
                {"\uD83D\uDD0D Insight"}
              </button>
              <button
                className={`${styles["btn-rule"]} ${styles["btn-rule-campaign"]}`}
                onClick={onOpenCampaign}
                type="button"
                title="Open email campaign"
              >
                {"\u2709 Campaign"}
              </button>
            </div>
          </div>

          {errorMessage && (
            <div className={styles["error-banner"]}>{errorMessage}</div>
          )}

          {/* Formula bar */}
          <div className={styles["live-rule-panel"]}>
            <div className={styles["formula-bar"]}>
              <div className={styles["formula-main"]}>
                <span className={styles["formula-prefix"]}>FORMULA :</span>
                <span className={styles["formula-content"]}>
                  <FormulaText formula={liveRuleText} />
                </span>
              </div>
              <div
                className={`${styles["mode-pill"]} ${styles[`mode-pill-${effectiveAudienceMode}`]}`}
                title={`Mode: ${audienceModeLabel}`}
              >
                <span className={styles["mode-pill-dot"]} aria-hidden="true" />
                <span className={styles["mode-pill-copy"]}>
                  <span className={styles["mode-pill-label"]}>Mode</span>
                  <span className={styles["mode-pill-value"]}>
                    {audienceModeLabel}
                  </span>
                </span>
                <span className={styles["mode-pill-helper"]}>
                  {audienceModeHelper}
                </span>
              </div>
            </div>
          </div>

          {/* Query surface */}
          <div className={styles["query-surface"]}>
            {loading && (
              <span className={styles.calculating}>Calculating...</span>
            )}
            <QueryGroup
              group={group}
              groupPath={[]}
              isRoot={true}
              onDrop={onDrop}
              onRemoveItem={onRemoveItem}
              onChangeAudienceMode={onChangeAudienceMode}
              onChangeLogic={onChangeLogic}
              onAddSubGroup={onAddSubGroup}
              onAddNestedSubGroup={onAddNestedSubGroup}
              onRemoveSubGroup={onRemoveSubGroup}
              onMoveSubGroup={onMoveSubGroup}
              onMoveSelfBlock={onMoveSelfBlock}
              onMoveOuterGroup={onMoveOuterGroup}
            />
          </div>

          {count !== null && totalItems > 0 && (
            <div className={styles["result-card"]}>
              <div className={styles["result-dot"]} />
              <span>
                {loading
                  ? "Calculating audience size..."
                  : `${count.toLocaleString()} contacts match this selection`}
              </span>
            </div>
          )}

          {/* Preview table */}
          {!compareResult &&
            previewData &&
            previewData.contacts?.length > 0 && (
              <div
                ref={previewSectionRef}
                className={styles["preview-section"]}
              >
                <div className={styles["preview-header"]}>
                  <span className="section-label">
                    Preview - {previewData.contacts.length} contacts shown
                  </span>
                  <button
                    className={styles["btn-close-preview"]}
                    onClick={onClosePreview}
                    type="button"
                  >
                    Close
                  </button>
                </div>
                <div className={styles["preview-table-wrap"]}>
                  <table className={styles["preview-table"]}>
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Gender</th>
                        <th>City</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewData.contacts.map((contact, i) => (
                        <tr key={contact.contactId ?? `${contact.email}-${i}`}>
                          <td className={styles["td-name"]}>
                            {renderContactName(contact)}
                          </td>
                          <td>{contact.email || "-"}</td>
                          <td>{contact.gender || "-"}</td>
                          <td>{contact.city || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

          {/* Compare */}
          {compareResult && (
            <div ref={compareSectionRef} className={styles["compare-summary"]}>
              <div className={styles["compare-header"]}>
                <div className={styles["compare-title"]}>
                  Compare result: {compareResult.audienceName}
                </div>
                <button
                  className={`${styles["btn-close-preview"]} ${styles["compare-close-btn"]}`}
                  onClick={onCloseCompare}
                  type="button"
                  aria-label="Close compare panel"
                >
                  ×
                </button>
              </div>
              <div className={styles["compare-values"]}>
                {compareTabs.map((tab) => (
                  <button
                    key={tab.key}
                    className={`${styles["compare-tab-btn"]} ${activeCompareTab?.key === tab.key ? styles["compare-tab-btn-active"] : ""}`}
                    onClick={() =>
                      setCompareViewByAudience((prev) => ({
                        ...prev,
                        [compareResult.audienceId]: tab.key,
                      }))
                    }
                    type="button"
                  >
                    {tab.label}: {(tab.count ?? 0).toLocaleString()}
                  </button>
                ))}
                <span className={styles["compare-static-value"]}>
                  Unchanged:{" "}
                  {(compareResult.unchangedCount ?? 0).toLocaleString()}
                </span>
              </div>

              {activeCompareTab && (
                <div className={styles["compare-details"]}>
                  <div className={styles["compare-details-title"]}>
                    {activeCompareTab.label} contacts
                  </div>
                  {isCompareContactsLoading ? (
                    <div className={styles["compare-empty"]}>
                      Loading contacts...
                    </div>
                  ) : activeCompareTab.contacts.length > 0 ? (
                    <div
                      className={`${styles["preview-table-wrap"]} ${styles["compare-table-wrap"]}`}
                    >
                      <table className={styles["preview-table"]}>
                        <thead>
                          <tr>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Gender</th>
                            <th>City</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeCompareTab.contacts.map((contact, i) => (
                            <tr
                              key={contact.contactId ?? `${contact.email}-${i}`}
                            >
                              <td className={styles["td-name"]}>
                                {renderContactName(contact)}
                              </td>
                              <td>{contact.email || "-"}</td>
                              <td>{contact.gender || "-"}</td>
                              <td>{contact.city || "-"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className={styles["compare-empty"]}>
                      No contacts in this group.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── PopupFilterModal pour clarifications IA de type popup_input ── */}
        {aiPopupClarificationOpen && aiPopupClarificationNode && (
          <PopupFilterModal
            node={aiPopupClarificationNode}
            onConfirm={handlePopupClarificationConfirm}
            onCancel={() => {
              setAiPopupClarificationOpen(false);
              setAiPopupClarificationNode(null);
            }}
          />
        )}

        {/* Contact Details */}
        <ContactDetailsModal
          open={isContactDetailsOpen}
          loading={isContactDetailsLoading}
          details={selectedContactDetails}
          previewContact={selectedContactPreview}
          errorMessage={contactDetailsErrorMessage}
          onRetry={retryLoadContactDetails}
          onClose={closeContactDetails}
        />

        {/* Status bar */}
        <div className={styles["status-bar"]}>
          <div className={styles["status-stats"]}>
            <span>
              Filters: <strong>{totalItems}</strong>
            </span>
            <span>
              Groups: <strong>{totalGroups}</strong>
            </span>
            <span>
              Sub-groups: <strong>{totalSubGroups}</strong>
            </span>
            {subGroupsByGroupLabel && (
              <span>
                Par groupe: <strong>{subGroupsByGroupLabel}</strong>
              </span>
            )}
          </div>
          {count !== null && totalItems > 0 && (
            <div className={styles["status-count"]}>
              Estimated reach:{" "}
              <span className={styles["count-number"]}>
                {loading ? "..." : count.toLocaleString()}
              </span>{" "}
              contacts
            </div>
          )}
        </div>
      </div>
      {/* end builder-main */}

      {isAiPanelOpen && (
        <aside className={styles["ai-panel"]}>
          <div className={styles["ai-panel-header"]}>
            <div className={styles["ai-panel-title-wrap"]}>
              <span className={styles["ai-panel-icon"]}>{"\u2726"}</span>
              <div>
                <div className={styles["ai-panel-title"]}>
                  AI Formula Assistant
                </div>
                <div className={styles["ai-panel-subtitle"]}>
                  Type in natural language. Rules are generated from your filter
                  tree
                </div>
              </div>
            </div>
            <div className={styles["ai-panel-actions"]}>
              <button
                className={styles["ai-panel-clear"]}
                onClick={clearAiPanelConversation}
                type="button"
                aria-label="Clear AI conversation"
                title="Clear conversation"
              >
                Clear
              </button>
              <button
                className={styles["ai-panel-close"]}
                onClick={closeAiPanel}
                type="button"
                aria-label="Close AI panel"
              >
                {"\u00D7"}
              </button>
            </div>
          </div>

          <div className={styles["ai-chat-scroll"]}>
            {aiMessages.map((message, index) =>
              (() => {
                const formulaText = String(message?.formula || "").trim();
                const messageType = String(message?.messageType || "");
                const isFormulaDecisionMessage =
                  message.role === "assistant" &&
                  (messageType === "apply-success" ||
                    messageType === "apply-cancelled" ||
                    messageType === "apply-archived") &&
                  formulaText.length > 0;
                const isApplySuccessMessage =
                  isFormulaDecisionMessage && messageType === "apply-success";
                const isApplyCancelledMessage =
                  isFormulaDecisionMessage && messageType === "apply-cancelled";
                const isApplyArchivedMessage =
                  isFormulaDecisionMessage && messageType === "apply-archived";
                const canReopenFormulaResult =
                  isFormulaDecisionMessage &&
                  Boolean(message?.builderJsonSnapshot);
                const formulaLabel = isApplyCancelledMessage
                  ? "FORMULA NOT APPLIED"
                  : isApplyArchivedMessage
                    ? "PROMPT FINISHED"
                    : "FORMULA APPLIED";
                const followUpMessage = isApplyCancelledMessage
                  ? "No changes were made. Click this card to reopen it."
                  : isApplyArchivedMessage
                    ? "No builder changes were made. This prompt is finished and the result stays in history. Click this card to reopen it."
                    : "Formula applied to builder. Click this card to reopen it.";

                return (
                  <div
                    key={`${message.role}-${index}`}
                    className={`${styles["ai-message-row"]} ${message.role === "user" ? styles["ai-message-user-row"] : ""}`}
                  >
                    {message.role === "assistant" && (
                      <span className={styles["ai-assistant-avatar"]}>AI</span>
                    )}
                    <div
                      className={`${styles["ai-message-bubble"]} ${
                        message.role === "user"
                          ? styles["ai-message-user"]
                          : styles["ai-message-assistant"]
                      } ${
                        isApplySuccessMessage
                          ? styles["ai-message-assistant-success"]
                          : ""
                      } ${
                        isApplyCancelledMessage
                          ? styles["ai-message-assistant-cancel"]
                          : ""
                      } ${
                        isApplyArchivedMessage
                          ? styles["ai-message-assistant-archived"]
                          : ""
                      } ${
                        canReopenFormulaResult
                          ? styles["ai-message-bubble-reopen"]
                          : ""
                      }`}
                      role={canReopenFormulaResult ? "button" : undefined}
                      tabIndex={canReopenFormulaResult ? 0 : undefined}
                      aria-label={
                        canReopenFormulaResult
                          ? "Reopen this formula result"
                          : undefined
                      }
                      onClick={
                        canReopenFormulaResult
                          ? () => handleRestoreArchivedResult(message)
                          : undefined
                      }
                      onKeyDown={
                        canReopenFormulaResult
                          ? (event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                handleRestoreArchivedResult(message);
                              }
                            }
                          : undefined
                      }
                    >
                      {isFormulaDecisionMessage ? (
                        <>
                          <div>{message.content}</div>
                          <div
                            className={`${styles["ai-message-formula-label"]} ${
                              isApplyCancelledMessage
                                ? styles["ai-message-formula-label-cancel"]
                                : ""
                            } ${
                              isApplyArchivedMessage
                                ? styles["ai-message-formula-label-archived"]
                                : ""
                            }`}
                          >
                            {formulaLabel}
                          </div>
                          <div
                            className={`${styles["ai-message-formula-block"]} ${
                              isApplyCancelledMessage
                                ? styles["ai-message-formula-block-cancel"]
                                : ""
                            } ${
                              isApplyArchivedMessage
                                ? styles["ai-message-formula-block-archived"]
                                : ""
                            }`}
                          >
                            <span
                              className={`${styles["formula-content"]} ${styles["ai-message-formula-content"]} ${
                                isApplyCancelledMessage
                                  ? styles["ai-message-formula-content-cancel"]
                                  : ""
                              } ${
                                isApplyArchivedMessage
                                  ? styles[
                                      "ai-message-formula-content-archived"
                                    ]
                                  : ""
                              }`}
                            >
                              <FormulaText formula={formulaText} />
                            </span>
                          </div>
                          <div
                            className={`${styles["ai-message-followup"]} ${
                              isApplyCancelledMessage
                                ? styles["ai-message-followup-cancel"]
                                : ""
                            } ${
                              isApplyArchivedMessage
                                ? styles["ai-message-followup-archived"]
                                : ""
                            }`}
                          >
                            {followUpMessage}
                          </div>
                        </>
                      ) : (
                        message.content
                      )}
                    </div>
                  </div>
                );
              })(),
            )}

            {aiLoading && (
              <div className={styles["ai-message-row"]}>
                <span className={styles["ai-assistant-avatar"]}>AI</span>
                <div
                  className={`${styles["ai-message-bubble"]} ${styles["ai-message-assistant"]}`}
                >
                  <span className={styles["ai-typing"]}>
                    <span />
                    <span />
                    <span />
                  </span>
                </div>
              </div>
            )}
          </div>

          {aiError && <div className={styles["ai-error-box"]}>{aiError}</div>}

          {aiStatus === "NEEDS_CLARIFICATION" &&
            aiClarifications.length > 0 && (
              <div className={styles["ai-clarification-box"]}>
                <div className={styles["ai-clarification-title"]}>
                  Needs clarification
                </div>
                <div className={styles["ai-clarification-list"]}>
                  {aiClarifications.map((item, itemIndex) => (
                    <div
                      key={`${item.label}-${itemIndex}`}
                      className={styles["ai-clarification-item"]}
                    >
                      <div className={styles["ai-clarification-label"]}>
                        {item.label || "Choose options"}
                      </div>
                      {/* ── TYPE popup_input : ouvre la PopupFilterModal ── */}
                      {item.type === "popup_input" && item.popupNode && (
                        <div className={styles["ai-popup-clarification-row"]}>
                          <button
                            type="button"
                            className={styles["ai-popup-open-btn"]}
                            onClick={() => {
                              setAiPopupClarificationNode(item.popupNode);
                              setAiPopupClarificationOpen(true);
                            }}
                          >
                            Set value…
                          </button>
                        </div>
                      )}
                      {/* ── TYPE checkbox (défaut) ── */}
                      {item.type !== "popup_input" && (
                        <div className={styles["ai-option-grid"]}>
                          {(item.options || []).map((option) => {
                            const code = Number(option?.nodeCode);
                            const checked = aiSelectedNodeCodes.includes(code);
                            const optionLabel =
                              String(option?.label || "").trim() ||
                              `Node ${code}`;
                            const optionDescription =
                              getClarificationOptionDescription(option);
                            const optionHintKey = `${itemIndex}:${code}`;
                            const isOptionHintOpen =
                              optionDescription &&
                              aiOpenHintKey === optionHintKey;
                            const optionAriaLabel = optionDescription
                              ? `${optionLabel}. ${optionDescription}`
                              : optionLabel;
                            return (
                              <label
                                key={`${code}-${option?.label}`}
                                className={`${styles["ai-checkbox-option"]} ${
                                  optionDescription
                                    ? styles["ai-checkbox-option-with-tooltip"]
                                    : ""
                                }`}
                                aria-label={optionAriaLabel}
                                onMouseLeave={() =>
                                  setAiOpenHintKey((current) =>
                                    current === optionHintKey ? "" : current,
                                  )
                                }
                              >
                                <span className={styles["ai-checkbox-main"]}>
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() =>
                                      toggleClarificationOption(code)
                                    }
                                  />
                                  <span
                                    className={styles["ai-checkbox-mark"]}
                                    aria-hidden="true"
                                  />
                                  <span className={styles["ai-checkbox-text"]}>
                                    {optionLabel}
                                  </span>
                                  {optionDescription && (
                                    <span
                                      className={`${styles["ai-option-info-hint"]} ${
                                        isOptionHintOpen
                                          ? styles["ai-option-info-hint-active"]
                                          : ""
                                      }`}
                                      tabIndex={0}
                                      role="button"
                                      aria-label={`Show description for ${optionLabel}`}
                                      aria-expanded={isOptionHintOpen}
                                      onMouseDown={(event) =>
                                        event.preventDefault()
                                      }
                                      onMouseEnter={() =>
                                        setAiOpenHintKey(optionHintKey)
                                      }
                                      onFocus={() =>
                                        setAiOpenHintKey(optionHintKey)
                                      }
                                      onBlur={() =>
                                        setAiOpenHintKey((current) =>
                                          current === optionHintKey
                                            ? ""
                                            : current,
                                        )
                                      }
                                      onClick={(event) => {
                                        event.preventDefault();
                                        setAiOpenHintKey((current) =>
                                          current === optionHintKey
                                            ? ""
                                            : optionHintKey,
                                        );
                                      }}
                                    >
                                      i
                                    </span>
                                  )}
                                </span>
                                {optionDescription && (
                                  <span
                                    className={`${styles["ai-option-popover"]} ${
                                      isOptionHintOpen
                                        ? styles["ai-option-popover-active"]
                                        : ""
                                    }`}
                                    role="tooltip"
                                  >
                                    {optionDescription}
                                  </span>
                                )}
                              </label>
                            );
                          })}
                        </div>
                      )}{" "}
                      {/* end checkbox block */}
                    </div>
                  ))}
                </div>
                <button
                  className={styles["ai-confirm-btn"]}
                  onClick={handleConfirmClarifications}
                  disabled={
                    aiLoading ||
                    (aiSelectedNodeCodes.length === 0 &&
                      !aiClarifications.some((c) => c.type === "popup_input"))
                  }
                  type="button"
                >
                  Confirm selection
                </button>
              </div>
            )}

          {/* ── POPUP case: empty clarifications → hint to type in the input ── */}
          {aiStatus === "NEEDS_CLARIFICATION" &&
            aiClarifications.length === 0 && (
              <div className={styles["ai-clarification-box"]}>
                <div className={styles["ai-clarification-label"]}>
                  Type your answer in the field below and press send.
                </div>
              </div>
            )}

          {aiStatus === "READY" && aiBuilderJson && (
            <div className={styles["ai-ready-box"]}>
              <div className={styles["ai-ready-formula"]}>
                {aiReadyLeaves.length > 0 && (
                  <div
                    className={`${styles["ai-mini-builder"]} ${aiFormulaDragging ? styles["ai-mini-builder-dragging"] : ""}`}
                  >
                    <div
                      className={styles["ai-mini-builder-preview"]}
                      draggable={Boolean(aiBuilderJson)}
                      onDragStart={handleAiFormulaDragStart}
                      onDragEnd={handleAiFormulaDragEnd}
                    >
                      <div className={styles["ai-mini-builder-formula-line"]}>
                        <span className={styles["formula-prefix"]}>
                          FORMULA :
                        </span>
                        <span
                          className={`${styles["formula-content"]} ${styles["ai-mini-builder-formula-content"]}`}
                        >
                          <FormulaText formula={aiReadyFormulaText} />
                        </span>
                      </div>
                    </div>

                    <div className={styles["ai-mini-builder-row"]}>
                      {aiReadyLeaves.map((leaf, index) => (
                        <div
                          key={`${leaf.nodeCode}-${index}`}
                          className={styles["ai-mini-builder-item"]}
                        >
                          {(() => {
                            const chipLabel = String(
                              leaf?.label || `Node ${leaf?.nodeCode}`,
                            ).trim();
                            const chipPath = String(leaf?.path || "").trim();
                            const chipDescription = toShortDescription(
                              leaf?.description || "",
                            );
                            const chipAria = [
                              chipLabel,
                              chipPath ? `Path: ${chipPath}` : "",
                              chipDescription,
                            ]
                              .filter(Boolean)
                              .join(". ");

                            return (
                              <span
                                className={styles["ai-mini-builder-chip"]}
                                aria-label={chipAria || chipLabel}
                                draggable
                                tabIndex={0}
                                data-tooltip-side="right"
                                onMouseEnter={handleAiChipTooltipPosition}
                                onFocus={handleAiChipTooltipPosition}
                                onDragStart={(event) =>
                                  handleAiLeafChipDragStart(event, leaf)
                                }
                              >
                                <span
                                  className={styles["ai-mini-builder-dot"]}
                                />
                                <span
                                  className={
                                    styles["ai-mini-builder-chip-label"]
                                  }
                                >
                                  {chipLabel}
                                </span>

                                <span
                                  className={styles["ai-mini-builder-tooltip"]}
                                  role="tooltip"
                                  aria-hidden="true"
                                >
                                  <span
                                    className={
                                      styles["ai-mini-builder-tooltip-title"]
                                    }
                                  >
                                    Selected with AI
                                  </span>
                                  {chipPath && (
                                    <span
                                      className={
                                        styles["ai-mini-builder-tooltip-path"]
                                      }
                                    >
                                      {chipPath}
                                    </span>
                                  )}
                                  {chipDescription && (
                                    <span
                                      className={
                                        styles[
                                          "ai-mini-builder-tooltip-description"
                                        ]
                                      }
                                    >
                                      {chipDescription}
                                    </span>
                                  )}
                                </span>
                              </span>
                            );
                          })()}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className={styles["ai-ready-actions"]}>
                <button
                  className={styles["ai-apply-btn"]}
                  onClick={handleApplyAiToBuilder}
                  type="button"
                >
                  {aiFlowType === "modify"
                    ? "\u2713 Apply changes to builder"
                    : "\u2713 Apply all to builder"}
                </button>
                <button
                  className={styles["ai-cancel-btn"]}
                  onClick={handleCancelAiApply}
                  type="button"
                >
                  {aiFlowType === "modify"
                    ? "\u2715 Discard changes"
                    : "\u2715 Cancel apply"}
                </button>
                <button
                  className={styles["ai-done-btn"]}
                  onClick={handleArchiveAiResult}
                  type="button"
                  aria-label="Finish this prompt"
                >
                  <span
                    className={styles["ai-done-btn-icon"]}
                    aria-hidden="true"
                  >
                    {"\u2713"}
                  </span>
                  <span>Finish This Prompt</span>
                </button>
              </div>
            </div>
          )}

          <div className={styles["ai-input-box"]}>
            <textarea
              className={styles["ai-input"]}
              value={aiInput}
              onChange={(event) => {
                if (aiError) setAiError("");
                setAiInput(event.target.value);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  handleAiSend();
                }
              }}
              rows={2}
              placeholder="Describe your target audience..."
            />
            <div className={styles["ai-input-actions"]}>
              <button
                className={styles["ai-clear-btn"]}
                onClick={clearAiInputOnly}
                disabled={!canClearAiInput}
                type="button"
                aria-label="Clear input text only"
                title="Clear typed text only"
              >
                <span
                  className={styles["ai-clear-btn-icon"]}
                  aria-hidden="true"
                >
                  {"\uD83D\uDDD1"}
                </span>
              </button>
              <button
                className={styles["ai-send-btn"]}
                onClick={handleAiSend}
                disabled={aiLoading || aiInput.trim().length === 0}
                type="button"
                aria-label="Send AI prompt"
                title="Send prompt"
              >
                <span className={styles["ai-send-btn-icon"]} aria-hidden="true">
                  {"\u27A4"}
                </span>
              </button>
            </div>
          </div>
        </aside>
      )}

      {isInsightPanelOpen && (
        <ExplainValidatePanel
          builderRule={currentBuilderRule}
          builderGroup={group}
          onClose={() => setIsInsightPanelOpen(false)}
          hasFilters={totalItems > 0}
        />
      )}

      {isAiMergeModalOpen && (
        <div
          className={styles["ai-merge-modal-overlay"]}
          onClick={(event) => {
            if (event.target === event.currentTarget) handleCloseAiMergeModal();
          }}
        >
          <div
            className={styles["ai-merge-modal-card"]}
            role="dialog"
            aria-modal="true"
            aria-labelledby="ai-merge-modal-title"
          >
            <h3
              id="ai-merge-modal-title"
              className={styles["ai-merge-modal-title"]}
            >
              {mergeModalTitle}
            </h3>

            <div className={styles["ai-merge-placement"]}>
              <div className={styles["ai-merge-placement-title"]}>
                {mergePlacementQuestion}
              </div>
              <div className={styles["ai-merge-placement-options"]}>
                {AI_MERGE_PLACEMENT_OPTIONS.map((option) => {
                  const active = aiMergePlacement === option.key;
                  const optionDescription = isPopupMergeModal
                    ? option.description.replace(/AI formula/g, "filter")
                    : option.description;
                  return (
                    <button
                      key={option.key}
                      className={`${styles["ai-merge-placement-option"]} ${
                        active ? styles["ai-merge-placement-option-active"] : ""
                      }`}
                      onClick={() => setAiMergePlacement(option.key)}
                      type="button"
                    >
                      <span
                        className={styles["ai-merge-placement-option-title"]}
                      >
                        {option.title}
                      </span>
                      <span
                        className={
                          styles["ai-merge-placement-option-description"]
                        }
                      >
                        {optionDescription}
                      </span>
                    </button>
                  );
                })}
              </div>

              {aiMergePlacement === "append_selected_subgroups" && (
                <div className={styles["ai-merge-targets-box"]}>
                  <div className={styles["ai-merge-targets-title"]}>
                    Select one or more existing groups or sub-groups
                  </div>
                  <div className={styles["ai-merge-targets-help"]}>
                    Group = create a new sub-group under it. Sub-group = add{" "}
                    {mergeFormulaName} inside it.
                  </div>
                  {aiMergeGroupTargets.length === 0 ? (
                    <div className={styles["ai-merge-targets-empty"]}>
                      No existing groups found. We will create a new sub-group
                      automatically at the end of the builder.
                    </div>
                  ) : (
                    <div className={styles["ai-merge-targets-list"]}>
                      {aiMergeGroupTargets.map((target) => {
                        const checked = aiMergeSelectedTargetKeys.includes(
                          target.pathKey,
                        );
                        return (
                          <label
                            key={target.pathKey}
                            className={`${styles["ai-merge-target-item"]} ${
                              checked
                                ? styles["ai-merge-target-item-active"]
                                : ""
                            }`}
                            style={{
                              "--ai-merge-target-indent": `${
                                Math.max(0, target.depth - 1) * 14
                              }px`,
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                toggleAiMergeTarget(target.pathKey)
                              }
                            />
                            <span
                              className={styles["ai-merge-target-item-main"]}
                            >
                              <span
                                className={styles["ai-merge-target-item-label"]}
                              >
                                {target.label}
                              </span>
                              <span
                                className={styles["ai-merge-target-item-count"]}
                              >
                                {target.itemCount > 0
                                  ? `${target.itemCount} item${
                                      target.itemCount > 1 ? "s" : ""
                                    }`
                                  : "Empty"}
                              </span>
                            </span>
                            <span
                              className={styles["ai-merge-target-item-action"]}
                            >
                              {target.targetKind === "group"
                                ? "Create a new sub-group here"
                                : `Add ${mergeFormulaName} inside this sub-group`}
                            </span>
                            <span
                              className={`${styles["formula-content"]} ${styles["ai-merge-target-item-formula"]}`}
                            >
                              <FormulaText formula={target.formula} />
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {aiMergePlacement === "append_new_subgroup" && (
              <>
                <div className={styles["ai-merge-options"]}>
                  {AI_MERGE_OPTIONS.map((option) => {
                    const active = aiMergeLogic === option.logic;
                    const optionDescription = isPopupMergeModal
                      ? option.description.replace(
                          /la nouvelle formule/g,
                          "le nouveau filtre",
                        )
                      : option.description;
                    return (
                      <button
                        key={option.logic}
                        className={`${styles["ai-merge-option"]} ${
                          active ? styles["ai-merge-option-active"] : ""
                        }`}
                        onClick={() => setAiMergeLogic(option.logic)}
                        type="button"
                      >
                        <div className={styles["ai-merge-option-header"]}>
                          <span className={styles["ai-merge-option-title"]}>
                            {option.title}
                          </span>
                          {option.badge && (
                            <span className={styles["ai-merge-option-badge"]}>
                              {option.badge}
                            </span>
                          )}
                        </div>
                        <span className={styles["ai-merge-option-description"]}>
                          {optionDescription}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className={styles["ai-merge-preview"]}>
                  <div className={styles["ai-merge-preview-title"]}>
                    Previsualisation
                  </div>
                  <div className={styles["ai-merge-preview-row"]}>
                    <span className={styles["ai-merge-preview-label"]}>
                      EXISTING:
                    </span>
                    <span
                      className={`${styles["formula-content"]} ${styles["ai-merge-preview-formula"]}`}
                    >
                      <FormulaText formula={aiExistingFormulaPreview} />
                    </span>
                  </div>
                  <div className={styles["ai-merge-preview-connector"]}>
                    {aiMergeLogic}
                  </div>
                  <div className={styles["ai-merge-preview-row"]}>
                    <span className={styles["ai-merge-preview-label"]}>
                      NEW:
                    </span>
                    <span
                      className={`${styles["formula-content"]} ${styles["ai-merge-preview-formula"]}`}
                    >
                      <FormulaText formula={aiIncomingFormulaPreview} />
                    </span>
                  </div>
                  <div className={styles["ai-merge-preview-row"]}>
                    <span className={styles["ai-merge-preview-label"]}>
                      DESTINATION:
                    </span>
                    <span className={styles["ai-merge-preview-destination"]}>
                      {aiMergeDestinationSummary}
                    </span>
                  </div>
                </div>
              </>
            )}

            <div className={styles["ai-merge-modal-actions"]}>
              <button
                className={styles["ai-merge-cancel-btn"]}
                onClick={handleCloseAiMergeModal}
                type="button"
              >
                Cancel
              </button>
              <button
                className={styles["ai-merge-confirm-btn"]}
                onClick={handleConfirmAiMerge}
                disabled={aiMergeConfirmDisabled}
                type="button"
              >
                {aiMergeConfirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
