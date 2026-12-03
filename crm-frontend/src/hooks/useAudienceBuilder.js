import { useEffect, useMemo, useRef, useState } from "react";
import {
  compareAudience,
  deleteAudience,
  describeAudience,
  estimateAudience,
  freezeAudienceSnapshot,
  getApiErrorMessage,
  getAudienceContacts,
  getAudienceById,
  getTree,
  listAudiences,
  previewAudience,
  saveAudience,
  updateAudience,
} from "../api/audienceApi";
import {
  buildCompareDetails,
  buildGroupRule,
  buildSavedAudienceRule,
  countGroupItems,
  emptyGroup,
  getGroupByPath,
  itemSignature,
  LOGIC_VALUES,
  normalizeAudienceId,
  normalizeDroppedRuleItem,
  normalizeMode,
  normalizeNodeCode,
} from "../utils/groupHelpers";

export default function useAudienceBuilder() {
  // ─── Tree & audiences ──────────────────────────────────────────────────────
  const [tree, setTree] = useState([]);
  const [treeLoading, setTreeLoading] = useState(true);
  const [savedAudiences, setSavedAudiences] = useState([]);
  const [audiencesLoading, setAudiencesLoading] = useState(false);

  // ─── Builder state ─────────────────────────────────────────────────────────
  const [group, setGroup] = useState(emptyGroup());
  const [count, setCount] = useState(null);
  const [lockedCount, setLockedCount] = useState(null);
  const [estimating, setEstimating] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [previewData, setPreview] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [pendingPopupRule, setPendingPopupRule] = useState(null);

  // ─── Audience actions ──────────────────────────────────────────────────────
  const [busyAudienceId, setBusyAudienceId] = useState(null);
  const [openedAudienceId, setOpenedAudienceId] = useState(null);
  const [openedAudienceMode, setOpenedAudienceMode] = useState(null);
  const [compareResult, setCompareResult] = useState(null);
  const [compareDetails, setCompareDetails] = useState(null);

  // ─── Modals ────────────────────────────────────────────────────────────────
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [saveAudienceName, setSaveAudienceName] = useState("");
  const [saveAudienceDescription, setSaveAudienceDescription] = useState("");
  const [saveAudienceTags, setSaveAudienceTags] = useState([]);
  const [saveSubmissionMode, setSaveSubmissionMode] = useState("copy");
  const [saveDescriptionLoading, setSaveDescriptionLoading] = useState(false);
  const [saveModalError, setSaveModalError] = useState("");
  const [saveNotice, setSaveNotice] = useState("");
  const [confirmModal, setConfirmModal] = useState(null);

  const debounceRef = useRef(null);
  const saveNoticeTimeoutRef = useRef(null);
  const saveDescribeRequestIdRef = useRef(0);

  const totalItems = useMemo(() => countGroupItems(group), [group]);
  const currentRules = useMemo(
    () =>
      buildGroupRule(group) || {
        type: "group",
        logic: group.logic || "AND",
        rules: [],
      },
    [group],
  );
  const currentRulesKey = useMemo(
    () => JSON.stringify(currentRules),
    [currentRules],
  );
  const nodeMetaByCode = useMemo(() => {
    const lookup = new Map();
    const roots = Array.isArray(tree) ? tree : tree ? [tree] : [];
    const visit = (node) => {
      if (!node || typeof node !== "object") return;
      const nodeCode = normalizeNodeCode(node.nodeCode);
      if (nodeCode !== null) {
        lookup.set(nodeCode, {
          label: node.label || `Node ${nodeCode}`,
          description: node.description || "",
        });
      }
      (node.children || []).forEach(visit);
    };
    roots.forEach(visit);
    return lookup;
  }, [tree]);
  const audienceNameById = useMemo(() => {
    const lookup = new Map();
    savedAudiences.forEach((audience) => {
      const id = normalizeAudienceId(audience?.audienceId);
      if (id !== null) lookup.set(id, audience?.name || `Audience #${id}`);
    });
    return lookup;
  }, [savedAudiences]);
  const openedAudience = useMemo(() => {
    const openedId = normalizeAudienceId(openedAudienceId);
    if (openedId === null) return null;
    return (
      savedAudiences.find(
        (audience) => normalizeAudienceId(audience?.audienceId) === openedId,
      ) || null
    );
  }, [savedAudiences, openedAudienceId]);
  const canUpdateOpenedAudience = openedAudience !== null;
  const openedAudienceDisplayName =
    openedAudience?.name ||
    (openedAudienceId !== null ? `Audience #${openedAudienceId}` : "");

  const normalizeRuleLogic = (logic) => {
    const normalized = String(logic || "AND").toUpperCase();
    return LOGIC_VALUES.includes(normalized) ? normalized : "AND";
  };

  const normalizeDroppedItemLogics = (
    rawLogics,
    itemCount,
    fallback = "AND",
  ) => {
    const desiredCount = Math.max(0, Number(itemCount) - 1);
    if (desiredCount === 0) return [];

    const defaultLogic = normalizeRuleLogic(fallback);
    const source = Array.isArray(rawLogics) ? rawLogics : [];
    return Array.from({ length: desiredCount }, (_, index) =>
      normalizeRuleLogic(source[index] || defaultLogic),
    );
  };

  const normalizeDescribeTags = (rawTags) => {
    const clean = Array.isArray(rawTags)
      ? rawTags.map((tag) => String(tag ?? "").trim()).filter(Boolean)
      : typeof rawTags === "string"
        ? rawTags
            .split(",")
            .map((tag) => tag.trim())
            .filter(Boolean)
        : [];
    return Array.from(new Set(clean));
  };

  const normalizeGeneratedDescription = (rawDescription) => {
    const input = String(rawDescription ?? "").trim();
    if (!input) return "";

    const withoutLogicalBlock = input.replace(
      /\s*(logical conditions|conditions logiques)\s*:\s*[\s\S]*$/i,
      "",
    );

    return withoutLogicalBlock.replace(/\s+/g, " ").trim();
  };

  const getDefaultItemsLogic = (groupData) =>
    normalizeRuleLogic(groupData?.itemsLogic || groupData?.logic || "AND");

  const getDefaultSubGroupLogic = (groupData) =>
    normalizeRuleLogic(groupData?.logic || "AND");

  const hasSelfBlock = (groupData) => {
    const subGroups = Array.isArray(groupData?.subGroups)
      ? groupData.subGroups
      : [];
    return (groupData?.items?.length || 0) > 0 || subGroups.length === 0;
  };

  const getSubGroupTermCount = (groupData) => {
    const subGroups = Array.isArray(groupData?.subGroups)
      ? groupData.subGroups
      : [];
    return (hasSelfBlock(groupData) ? 1 : 0) + subGroups.length;
  };

  const normalizeItemLogics = (groupData) => {
    const itemCount = Array.isArray(groupData?.items)
      ? groupData.items.length
      : 0;
    const desiredCount = Math.max(0, itemCount - 1);
    if (desiredCount === 0) return [];

    const fallback = getDefaultItemsLogic(groupData);
    const source = Array.isArray(groupData?.itemLogics)
      ? groupData.itemLogics
      : [];
    return Array.from({ length: desiredCount }, (_, index) =>
      normalizeRuleLogic(source[index] || fallback),
    );
  };

  const normalizeSubGroupLogics = (groupData) => {
    const desiredCount = Math.max(0, getSubGroupTermCount(groupData) - 1);
    if (desiredCount === 0) return [];

    const fallback = getDefaultSubGroupLogic(groupData);
    const source = Array.isArray(groupData?.subGroupLogics)
      ? groupData.subGroupLogics
      : [];
    return Array.from({ length: desiredCount }, (_, index) =>
      normalizeRuleLogic(source[index] || fallback),
    );
  };

  const removeSubGroupConnector = (groupData, subGroupIndex) => {
    if (!groupData || !Number.isInteger(subGroupIndex) || subGroupIndex < 0)
      return;

    const connectors = normalizeSubGroupLogics(groupData);
    if (connectors.length === 0) return;

    const termIndex = hasSelfBlock(groupData)
      ? subGroupIndex + 1
      : subGroupIndex;
    if (termIndex > 0 && termIndex - 1 < connectors.length)
      connectors.splice(termIndex - 1, 1);
    else if (termIndex === 0 && connectors.length > 0) connectors.splice(0, 1);

    groupData.subGroupLogics = connectors;
  };

  const syncGroupItemLogicState = (groupData) => {
    if (!groupData || typeof groupData !== "object") return;
    groupData.itemLogics = normalizeItemLogics(groupData);
    groupData.itemsLogic =
      groupData.itemLogics[0] || getDefaultItemsLogic(groupData);
    groupData.subGroupLogics = normalizeSubGroupLogics(groupData);
    groupData.logic =
      groupData.subGroupLogics[0] || getDefaultSubGroupLogic(groupData);
  };

  const ruleToBuilderItem = (rule) => {
    const type = String(rule?.type || "").toLowerCase();
    if (type === "leaf") {
      const nodeCode = normalizeNodeCode(rule?.nodeCode);
      if (nodeCode === null) return null;
      const meta = nodeMetaByCode.get(nodeCode);
      return {
        ruleType: "leaf",
        nodeCode,
        label: meta?.label || `Node ${nodeCode}`,
        description: meta?.description || "",
      };
    }

    if (type === "savedselection") {
      const audienceId = normalizeAudienceId(rule?.audienceId);
      if (audienceId === null) return null;
      const mode = normalizeMode(rule?.mode);
      const audienceName =
        audienceNameById.get(audienceId) || `Audience #${audienceId}`;
      return {
        ruleType: "savedSelection",
        audienceId,
        mode,
        label: audienceName,
        audienceName,
        description: `Saved audience (${mode})`,
      };
    }

    if (type === "popup") {
      const nodeCode = normalizeNodeCode(rule?.nodeCode);
      const meta = nodeCode !== null ? nodeMetaByCode.get(nodeCode) : null;
      const label =
        String(
          rule?.popupLabel ||
            rule?.label ||
            meta?.label ||
            rule?.popupFieldName ||
            "",
        ).trim() || (nodeCode !== null ? `Node ${nodeCode}` : "Custom filter");

      return {
        ruleType: "popup",
        nodeCode,
        label,
        description: String(meta?.description || rule?.description || "").trim(),
        popupEntityName: rule?.popupEntityName,
        popupFieldName: rule?.popupFieldName,
        popupCalculationType: rule?.popupCalculationType,
        popupOperator: rule?.popupOperator,
        popupValue: rule?.popupValue,
        popupValueMax: rule?.popupValueMax,
        popupPeriodDays: rule?.popupPeriodDays,
        popupLabel: rule?.popupLabel || label,
      };
    }

    return null;
  };

  const ruleToBuilderGroup = (rule) => {
    const type = String(rule?.type || "").toLowerCase();
    if (type !== "group") {
      const next = emptyGroup();
      const item = ruleToBuilderItem(rule);
      if (item) next.items.push(item);
      syncGroupItemLogicState(next);
      return next;
    }

    const groupLogic = normalizeRuleLogic(rule?.logic);
    const childRules = Array.isArray(rule?.rules) ? rule.rules : [];

    const directItems = childRules.map(ruleToBuilderItem).filter(Boolean);

    const directSubGroups = childRules
      .filter((child) => String(child?.type || "").toLowerCase() === "group")
      .map(ruleToBuilderGroup)
      .filter(
        (childGroup) =>
          countGroupItems(childGroup) > 0 || childGroup.subGroups.length > 0,
      );

    const hasSelfBlock = directItems.length > 0 || directSubGroups.length === 0;
    const subGroupConnectorCount = Math.max(
      0,
      (hasSelfBlock ? 1 : 0) + directSubGroups.length - 1,
    );

    const next = {
      logic: groupLogic,
      itemsLogic: groupLogic,
      itemLogics: Array.from(
        { length: Math.max(0, directItems.length - 1) },
        () => groupLogic,
      ),
      subGroupLogics: Array.from(
        { length: subGroupConnectorCount },
        () => groupLogic,
      ),
      items: directItems,
      subGroups: directSubGroups,
    };

    if (next.items.length === 0 && directSubGroups.length > 1) {
      const firstChild = childRules[0];
      const firstChildType = String(firstChild?.type || "").toLowerCase();
      const firstRules = Array.isArray(firstChild?.rules)
        ? firstChild.rules
        : [];
      const firstHasNestedGroups = firstRules.some(
        (r) => String(r?.type || "").toLowerCase() === "group",
      );
      if (firstChildType === "group" && !firstHasNestedGroups) {
        const liftedItems = firstRules.map(ruleToBuilderItem).filter(Boolean);
        if (liftedItems.length > 0) {
          next.items = liftedItems;
          next.itemsLogic = normalizeRuleLogic(firstChild?.logic);
          next.itemLogics = Array.from(
            { length: Math.max(0, liftedItems.length - 1) },
            () => next.itemsLogic,
          );
          next.subGroups = directSubGroups.slice(1);
        }
      }
    }

    syncGroupItemLogicState(next);
    return next;
  };

  const applyModeToSavedSelections = (groupData, mode) => {
    const forcedMode = normalizeMode(mode);
    const mapGroup = (current) => ({
      ...current,
      items: (current.items || []).map((item) => {
        if (item?.ruleType !== "savedSelection") return item;
        return {
          ...item,
          mode: forcedMode,
          description: `Saved audience (${forcedMode})`,
        };
      }),
      subGroups: (current.subGroups || []).map(mapGroup),
    });
    return mapGroup(groupData);
  };

  const getRulesFromGroup = (groupData) =>
    buildGroupRule(groupData) || {
      type: "group",
      logic: groupData.logic || "AND",
      rules: [],
    };

  const clearLockedCount = () => setLockedCount(null);

  const lockCountForGroup = (groupData, nextCount) => {
    const key = JSON.stringify(getRulesFromGroup(groupData));
    const safeCount = Number.isInteger(Number(nextCount))
      ? Number(nextCount)
      : 0;
    setLockedCount({ key, value: safeCount });
    setCount(safeCount);
  };

  const clearAudienceViews = () => {
    setCount(null);
    setPreview(null);
    setCompareResult(null);
    setCompareDetails(null);
  };

  const hydrateAudienceRule = (rules, mode = null) => {
    if (!rules || typeof rules !== "object") return null;
    const groupData = ruleToBuilderGroup(rules);
    const withMode = mode
      ? applyModeToSavedSelections(groupData, mode)
      : groupData;
    const hasContent =
      countGroupItems(withMode) > 0 || withMode.subGroups.length > 0;
    return hasContent ? withMode : null;
  };

  const collapseSingleSubGroupWrappers = (groupData) => {
    let current = groupData;
    while (
      current &&
      Array.isArray(current.items) &&
      Array.isArray(current.subGroups) &&
      current.items.length === 0 &&
      current.subGroups.length === 1
    ) {
      current = current.subGroups[0];
    }
    return current;
  };

  const splitRootIntoDisplayGroups = (groupData) => {
    const normalized = collapseSingleSubGroupWrappers(groupData);
    if (!normalized) {
      return {
        groups: [],
        connectors: [],
        logic: "AND",
      };
    }

    const items = Array.isArray(normalized.items) ? normalized.items : [];
    const subGroups = Array.isArray(normalized.subGroups)
      ? normalized.subGroups
      : [];
    const normalizedLogic = normalizeRuleLogic(normalized.logic || "AND");
    const normalizedConnectors = normalizeSubGroupLogics(normalized);

    if (items.length === 0 && subGroups.length > 1) {
      return {
        groups: subGroups,
        connectors: normalizedConnectors,
        logic: normalizedLogic,
      };
    }

    if (items.length > 0 && subGroups.length > 1) {
      const leadGroup = {
        ...normalized,
        subGroups: [subGroups[0]],
      };
      syncGroupItemLogicState(leadGroup);
      return {
        groups: [leadGroup, ...subGroups.slice(1)],
        connectors: normalizedConnectors.slice(1),
        logic: normalizedLogic,
      };
    }

    return {
      groups: [normalized],
      connectors: [],
      logic: normalizedLogic,
    };
  };

  const wrapAsRootGroup = (groupData) => {
    const splitRoot = splitRootIntoDisplayGroups(groupData);
    const root = {
      ...emptyGroup(),
      logic: splitRoot.logic || "AND",
      subGroupLogics: Array.isArray(splitRoot.connectors)
        ? [...splitRoot.connectors]
        : [],
      subGroups: splitRoot.groups,
    };
    syncGroupItemLogicState(root);
    return root;
  };

  // ─── Bootstrap ─────────────────────────────────────────────────────────────
  const refreshAudiences = async (withLoading = true) => {
    if (withLoading) setAudiencesLoading(true);
    try {
      const audiences = await listAudiences();
      setSavedAudiences(Array.isArray(audiences) ? audiences : []);
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, "Unable to load saved audiences."),
      );
    } finally {
      if (withLoading) setAudiencesLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const MAX_RETRIES = 8;
    const RETRY_DELAY = 5000;

    const isNetworkError = (error) =>
      error?.code === "ECONNABORTED" ||
      String(error?.message || "")
        .toLowerCase()
        .includes("timeout") ||
      !error?.response;

    const isRetryableStartupError = (error) =>
      isNetworkError(error) ||
      [502, 503, 504].includes(error?.response?.status);

    const bootstrap = async (attempt = 1) => {
      setTreeLoading(true);
      setAudiencesLoading(true);
      if (attempt === 1) setErrorMessage("");
      try {
        const [treeResult, audiencesResult] = await Promise.allSettled([
          getTree(),
          listAudiences(),
        ]);

        if (!active) return;

        const failures = [];

        if (treeResult.status === "fulfilled") {
          const treeData = treeResult.value;
          setTree(
            Array.isArray(treeData) ? treeData : treeData ? [treeData] : [],
          );
        } else {
          setTree([]);
          failures.push(treeResult.reason);
        }

        if (audiencesResult.status === "fulfilled") {
          const audiences = audiencesResult.value;
          setSavedAudiences(Array.isArray(audiences) ? audiences : []);
        } else {
          setSavedAudiences([]);
          failures.push(audiencesResult.reason);
        }

        if (failures.length === 0) {
          setErrorMessage("");
          return;
        }

        const allRetryableFailures = failures.every(isRetryableStartupError);
        if (allRetryableFailures && attempt < MAX_RETRIES) {
          setErrorMessage(
            `Connexion au serveur echouee. Nouvelle tentative dans ${RETRY_DELAY / 1000}s... (${attempt}/${MAX_RETRIES})`,
          );
          setTimeout(() => {
            if (active) bootstrap(attempt + 1);
          }, RETRY_DELAY);
          return;
        }

        const uniqueMessages = Array.from(
          new Set(
            failures
              .map((failure) =>
                getApiErrorMessage(failure, "Unable to load initial data."),
              )
              .filter(Boolean),
          ),
        );

        setErrorMessage(
          allRetryableFailures
            ? getApiErrorMessage(
                failures[0],
                "Impossible de se connecter au serveur. Verifiez la configuration API du frontend.",
              )
            : uniqueMessages.join(" "),
        );
      } catch (error) {
        if (!active) return;
        setTree([]);
        setSavedAudiences([]);
        setErrorMessage(
          getApiErrorMessage(error, "Unable to load initial data."),
        );
      } finally {
        if (active) {
          setTreeLoading(false);
          setAudiencesLoading(false);
        }
      }
    };
    bootstrap();
    return () => {
      active = false;
      clearTimeout(debounceRef.current);
      clearTimeout(saveNoticeTimeoutRef.current);
    };
  }, []);

  // ─── Auto-estimate ─────────────────────────────────────────────────────────
  useEffect(() => {
    clearTimeout(debounceRef.current);
    if (totalItems === 0) {
      setCount(null);
      return;
    }

    if (lockedCount?.key === currentRulesKey) {
      setCount(lockedCount.value);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      setEstimating(true);
      try {
        const res = await estimateAudience(currentRules);
        setCount(res?.count ?? 0);
      } catch (error) {
        setErrorMessage(
          getApiErrorMessage(error, "Unable to estimate audience."),
        );
      } finally {
        setEstimating(false);
      }
    }, 500);
    return () => clearTimeout(debounceRef.current);
  }, [currentRules, currentRulesKey, totalItems, lockedCount]);

  useEffect(() => {
    setPreview((prev) => (prev ? null : prev));
  }, [group]);

  useEffect(() => {
    if (!saveNotice) return;
    clearTimeout(saveNoticeTimeoutRef.current);
    saveNoticeTimeoutRef.current = setTimeout(() => setSaveNotice(""), 3200);
    return () => clearTimeout(saveNoticeTimeoutRef.current);
  }, [saveNotice]);

  useEffect(() => {
    if (!isSaveModalOpen && !confirmModal) return;
    const handleKeyDown = (e) => {
      if (e.key !== "Escape" || actionLoading || busyAudienceId !== null)
        return;
      if (isSaveModalOpen) {
        saveDescribeRequestIdRef.current += 1;
        setIsSaveModalOpen(false);
        setSaveAudienceName("");
        setSaveAudienceDescription("");
        setSaveAudienceTags([]);
        setSaveSubmissionMode("copy");
        setSaveDescriptionLoading(false);
        setSaveModalError("");
      }
      if (confirmModal) setConfirmModal(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSaveModalOpen, confirmModal, actionLoading, busyAudienceId]);

  // ─── Helpers ───────────────────────────────────────────────────────────────
  const runAudienceAction = async (audienceId, action, fallback) => {
    setBusyAudienceId(audienceId);
    setErrorMessage("");
    try {
      await action();
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, fallback));
    } finally {
      setBusyAudienceId(null);
    }
  };

  const resetBuilderState = () => {
    setGroup(emptyGroup());
    setOpenedAudienceId(null);
    setOpenedAudienceMode(null);
    clearLockedCount();
    setCount(null);
    setPreview(null);
    setCompareResult(null);
    setCompareDetails(null);
  };

  const removeSubGroupIfEmpty = (rootGroup, groupPath = []) => {
    if (!Array.isArray(groupPath) || groupPath.length === 0) return;

    const candidate = getGroupByPath(rootGroup, groupPath);
    if (!candidate) return;

    const hasItems = (candidate.items?.length || 0) > 0;
    const hasSubGroups = (candidate.subGroups?.length || 0) > 0;
    if (hasItems || hasSubGroups) return;

    const parentPath = groupPath.slice(0, -1);
    const subGroupIndex = groupPath[groupPath.length - 1];
    if (!Number.isInteger(subGroupIndex)) return;

    const parent = getGroupByPath(rootGroup, parentPath);
    if (!parent || !Array.isArray(parent.subGroups)) return;
    if (subGroupIndex < 0 || subGroupIndex >= parent.subGroups.length) return;

    removeSubGroupConnector(parent, subGroupIndex);
    parent.subGroups.splice(subGroupIndex, 1);
    syncGroupItemLogicState(parent);
  };

  // ─── Group mutations ───────────────────────────────────────────────────────
  const handleAddChildSubGroupInsideSelfBlock = (
    groupPath = [],
    droppedItem = null,
  ) => {
    clearLockedCount();
    setGroup((prev) => {
      const next = structuredClone(prev);
      const target = getGroupByPath(next, groupPath);
      if (!target) return prev;

      const ensureOuterContainer = () => {
        const canReuseExistingContainer =
          (target.items?.length || 0) === 0 &&
          Array.isArray(target.subGroups) &&
          target.subGroups.length === 1;

        if (canReuseExistingContainer) {
          const existingOuterContainer = target.subGroups[0];
          if (
            !existingOuterContainer ||
            typeof existingOuterContainer !== "object"
          ) {
            return null;
          }
          if (!Array.isArray(existingOuterContainer.subGroups))
            existingOuterContainer.subGroups = [];
          return existingOuterContainer;
        }

        const promotedSelf = {
          ...emptyGroup(),
          logic: target.logic || "AND",
          itemsLogic: target.itemsLogic || target.logic || "AND",
          itemLogics: Array.isArray(target.itemLogics)
            ? [...target.itemLogics]
            : [],
          subGroupLogics: Array.isArray(target.subGroupLogics)
            ? [...target.subGroupLogics]
            : [],
          items: Array.isArray(target.items) ? [...target.items] : [],
          subGroups: Array.isArray(target.subGroups)
            ? [...target.subGroups]
            : [],
        };

        syncGroupItemLogicState(promotedSelf);

        const outerContainer = {
          ...emptyGroup(),
          logic: target.logic || "AND",
          subGroups: [promotedSelf],
        };

        syncGroupItemLogicState(outerContainer);

        target.items = [];
        target.itemLogics = [];
        target.subGroups = [outerContainer];
        target.subGroupLogics = [];
        syncGroupItemLogicState(target);

        return target.subGroups[0];
      };

      const appendEmptyNestedSubGroup = (parentGroup, seedItem = null) => {
        const newSubGroup = emptyGroup();
        const sig = itemSignature(seedItem);
        if (seedItem && sig) newSubGroup.items.push(seedItem);
        syncGroupItemLogicState(newSubGroup);
        parentGroup.subGroups.push(newSubGroup);
      };

      if (droppedItem?.dragType === "moveItem") {
        const sourcePath = Array.isArray(droppedItem.sourcePath)
          ? droppedItem.sourcePath
          : [];
        const sourceIndex = Number(droppedItem.sourceIndex);
        if (!Number.isInteger(sourceIndex) || sourceIndex < 0) return prev;

        const source = getGroupByPath(next, sourcePath);
        if (!source || sourceIndex >= source.items.length) return prev;

        const moved =
          normalizeDroppedRuleItem(source.items[sourceIndex]) ||
          normalizeDroppedRuleItem(droppedItem.item);
        const movedSig = itemSignature(moved);
        if (!moved || !movedSig) return prev;

        const sourceConnectors = normalizeItemLogics(source);
        if (sourceIndex > 0 && sourceIndex - 1 < sourceConnectors.length)
          sourceConnectors.splice(sourceIndex - 1, 1);
        else if (sourceIndex === 0 && sourceConnectors.length > 0)
          sourceConnectors.splice(0, 1);
        source.items.splice(sourceIndex, 1);
        source.itemLogics = sourceConnectors;
        syncGroupItemLogicState(source);

        const outerContainer = ensureOuterContainer();
        if (!outerContainer) return prev;
        if (!Array.isArray(outerContainer.subGroups))
          outerContainer.subGroups = [];
        appendEmptyNestedSubGroup(outerContainer, moved);

        if (JSON.stringify(sourcePath) !== JSON.stringify(groupPath)) {
          removeSubGroupIfEmpty(next, sourcePath);
        }

        syncGroupItemLogicState(outerContainer);
        syncGroupItemLogicState(target);
        return next;
      }

      if (droppedItem?.dragType === "aiBuilderRule") {
        const incomingRule = droppedItem?.builderJson;
        if (!incomingRule || typeof incomingRule !== "object") return prev;

        const hydratedGroup = collapseSingleSubGroupWrappers(
          ruleToBuilderGroup(incomingRule),
        );
        if (
          countGroupItems(hydratedGroup) === 0 &&
          !hydratedGroup?.subGroups?.length
        ) {
          return prev;
        }

        const outerContainer = ensureOuterContainer();
        if (!outerContainer) return prev;
        if (!Array.isArray(outerContainer.subGroups))
          outerContainer.subGroups = [];
        outerContainer.subGroups.push(hydratedGroup);

        syncGroupItemLogicState(outerContainer);
        syncGroupItemLogicState(target);
        return next;
      }

      if (droppedItem?.dragType === "aiFormulaBundle") {
        const normalizedItems = (Array.isArray(droppedItem?.items)
          ? droppedItem.items
          : []
        )
          .map(normalizeDroppedRuleItem)
          .filter(Boolean);
        if (normalizedItems.length === 0) return prev;

        const outerContainer = ensureOuterContainer();
        if (!outerContainer) return prev;
        if (!Array.isArray(outerContainer.subGroups))
          outerContainer.subGroups = [];

        const newSubGroup = emptyGroup();
        newSubGroup.items = normalizedItems;
        newSubGroup.itemLogics = normalizeDroppedItemLogics(
          droppedItem?.itemLogics,
          normalizedItems.length,
          droppedItem?.itemsLogic || droppedItem?.logic || "AND",
        );
        newSubGroup.itemsLogic = newSubGroup.itemLogics[0] || "AND";
        syncGroupItemLogicState(newSubGroup);
        outerContainer.subGroups.push(newSubGroup);

        syncGroupItemLogicState(outerContainer);
        syncGroupItemLogicState(target);
        return next;
      }

      const normalized = normalizeDroppedRuleItem(droppedItem);
      const hasDroppedPayload =
        droppedItem !== null && droppedItem !== undefined;
      if (hasDroppedPayload && !normalized) return prev;

      const outerContainer = ensureOuterContainer();
      if (!outerContainer) return prev;
      if (!Array.isArray(outerContainer.subGroups))
        outerContainer.subGroups = [];
      appendEmptyNestedSubGroup(outerContainer, normalized);

      syncGroupItemLogicState(outerContainer);
      syncGroupItemLogicState(target);
      return next;
    });
  };

  const handleDrop = (item, groupPath = [], dropContext = null) => {
    const path = Array.isArray(groupPath) ? groupPath : [];
    if (item?.dragType === "builderAction" && item?.action === "addGroup") {
      if (dropContext?.inlineTargetKind === "self") {
        handleAddChildSubGroupInsideSelfBlock(path);
      } else {
        handleAddSubGroup(path);
      }
      return;
    }

    if (item?.dragType === "moveItem") {
      const sourcePath = Array.isArray(item.sourcePath) ? item.sourcePath : [];
      const sourceIndex = Number(item.sourceIndex);
      const movedItem = item.item;
      if (!movedItem || !Number.isInteger(sourceIndex) || sourceIndex < 0)
        return;
      if (JSON.stringify(sourcePath) === JSON.stringify(path)) return;

      const sig = itemSignature(normalizeDroppedRuleItem(movedItem));
      if (!sig) return;

      clearLockedCount();
      setGroup((prev) => {
        const next = structuredClone(prev);

        const target = getGroupByPath(next, path);
        if (!target) return prev;
        const alreadyExists = target.items.some(
          (i) => itemSignature(i) === sig,
        );
        if (alreadyExists) return prev;

        const source = getGroupByPath(next, sourcePath);
        if (!source || sourceIndex >= source.items.length) return prev;
        const sourceConnectors = normalizeItemLogics(source);
        if (sourceIndex > 0 && sourceIndex - 1 < sourceConnectors.length)
          sourceConnectors.splice(sourceIndex - 1, 1);
        else if (sourceIndex === 0 && sourceConnectors.length > 0)
          sourceConnectors.splice(0, 1);
        source.items.splice(sourceIndex, 1);
        source.itemLogics = sourceConnectors;
        syncGroupItemLogicState(source);

        const normalized = normalizeDroppedRuleItem(movedItem);
        if (!normalized) return prev;
        target.items.push(normalized);
        syncGroupItemLogicState(target);

        removeSubGroupIfEmpty(next, sourcePath);

        return next;
      });
      return;
    }

    if (item?.dragType === "moveSubGroup") {
      const sourceParentPath = Array.isArray(item.sourceParentPath)
        ? item.sourceParentPath
        : [];
      const subGroupIndex = item.subGroupIndex;
      if (!Number.isInteger(subGroupIndex) || subGroupIndex < 0) return;

      clearLockedCount();
      setGroup((prev) => {
        const next = structuredClone(prev);
        const sourceParent = getGroupByPath(next, sourceParentPath);
        const target = getGroupByPath(next, path);
        if (!sourceParent || !target) return prev;
        const subs = Array.isArray(sourceParent.subGroups)
          ? sourceParent.subGroups
          : [];
        if (subGroupIndex >= subs.length) return prev;
        const sourceGroup = subs[subGroupIndex];
        if ((sourceGroup.items?.length || 0) === 0) return prev;

        const sourceSubPath = [...sourceParentPath, subGroupIndex];
        if (JSON.stringify(sourceSubPath) === JSON.stringify(path)) return prev;

        const existingCount = (target.items || []).length;
        const existingLogics = normalizeItemLogics(target);
        const sourceLogics = normalizeItemLogics(sourceGroup);

        const newItems = sourceGroup.items.filter((newItem) => {
          const sig = itemSignature(newItem);
          return sig && !target.items.some((i) => itemSignature(i) === sig);
        });

        if (newItems.length > 0) {
          const incomingConnectors = normalizeDroppedItemLogics(
            sourceLogics,
            newItems.length,
            getDefaultItemsLogic(sourceGroup),
          );

          target.itemLogics = [
            ...existingLogics,
            ...(existingCount > 0 ? [getDefaultItemsLogic(target)] : []),
            ...incomingConnectors,
          ];
          target.items = [...(target.items || []), ...newItems];
          syncGroupItemLogicState(target);
        }

        removeSubGroupConnector(sourceParent, subGroupIndex);
        sourceParent.subGroups.splice(subGroupIndex, 1);
        syncGroupItemLogicState(sourceParent);

        if (
          (sourceParent.subGroups?.length || 0) === 0 &&
          (sourceParent.items?.length || 0) === 0
        ) {
          if (sourceParentPath.length > 0) {
            const grandParentPath = sourceParentPath.slice(0, -1);
            const srcIdx = sourceParentPath[sourceParentPath.length - 1];
            const grandParent = getGroupByPath(next, grandParentPath);
            if (grandParent && Array.isArray(grandParent.subGroups)) {
              removeSubGroupConnector(grandParent, srcIdx);
              grandParent.subGroups.splice(srcIdx, 1);
              syncGroupItemLogicState(grandParent);
            }
          }
        }
        return next;
      });
      return;
    }

    if (item?.dragType === "moveSelfBlock") {
      const sourceParentPath = Array.isArray(item.sourceParentPath)
        ? item.sourceParentPath
        : [];
      if (JSON.stringify(sourceParentPath) === JSON.stringify(path)) return;

      clearLockedCount();
      setGroup((prev) => {
        const next = structuredClone(prev);
        const sourceParent = getGroupByPath(next, sourceParentPath);
        const target = getGroupByPath(next, path);
        if (!sourceParent || !target) return prev;
        if ((sourceParent.items?.length || 0) === 0) return prev;

        const existingCount = (target.items || []).length;
        const existingLogics = normalizeItemLogics(target);
        const sourceLogics = normalizeItemLogics(sourceParent);
        const joiningLogic = getDefaultItemsLogic(target);

        const newItems = sourceParent.items.filter((newItem) => {
          const sig = itemSignature(newItem);
          return sig && !target.items.some((i) => itemSignature(i) === sig);
        });

        if (newItems.length > 0) {
          const incomingConnectors = normalizeDroppedItemLogics(
            sourceLogics,
            newItems.length,
            getDefaultItemsLogic(sourceParent),
          );

          target.itemLogics = [
            ...existingLogics,
            ...(existingCount > 0 ? [joiningLogic] : []),
            ...incomingConnectors,
          ];
          target.items = [...(target.items || []), ...newItems];
          syncGroupItemLogicState(target);
        }

        sourceParent.items = [];
        sourceParent.itemLogics = [];
        syncGroupItemLogicState(sourceParent);

        if (
          (sourceParent.subGroups?.length || 0) === 0 &&
          (sourceParent.items?.length || 0) === 0
        ) {
          if (sourceParentPath.length > 0) {
            const grandParentPath = sourceParentPath.slice(0, -1);
            const srcIdx = sourceParentPath[sourceParentPath.length - 1];
            const grandParent = getGroupByPath(next, grandParentPath);
            if (grandParent && Array.isArray(grandParent.subGroups)) {
              removeSubGroupConnector(grandParent, srcIdx);
              grandParent.subGroups.splice(srcIdx, 1);
              syncGroupItemLogicState(grandParent);
            }
          }
        }
        return next;
      });
      return;
    }

    if (item?.dragType === "aiBuilderRule") {
      const incomingRule = item?.builderJson;
      if (!incomingRule || typeof incomingRule !== "object") return;

      const hydratedGroup = collapseSingleSubGroupWrappers(
        ruleToBuilderGroup(incomingRule),
      );
      const hasHydratedContent =
        countGroupItems(hydratedGroup) > 0 ||
        (Array.isArray(hydratedGroup?.subGroups) &&
          hydratedGroup.subGroups.length > 0);
      if (!hasHydratedContent) return;

      const incomingItems = Array.isArray(hydratedGroup?.items)
        ? hydratedGroup.items
        : [];
      const formulaIsFlat =
        incomingItems.length > 0 &&
        (hydratedGroup?.subGroups?.length || 0) === 0;

      clearLockedCount();
      setGroup((prev) => {
        const next = structuredClone(prev);
        const target = getGroupByPath(next, path);
        if (!target) return prev;

        if (formulaIsFlat) {
          const newItems = incomingItems.filter((newItem) => {
            const sig = itemSignature(newItem);
            return sig && !target.items.some((i) => itemSignature(i) === sig);
          });
          if (newItems.length === 0) return prev;

          const existingCount = (target.items || []).length;
          const existingLogics = normalizeItemLogics(target);
          const formulaLogic = normalizeRuleLogic(
            hydratedGroup.itemsLogic || hydratedGroup.logic || "AND",
          );
          const incomingConnectors = normalizeDroppedItemLogics(
            hydratedGroup.itemLogics,
            newItems.length,
            formulaLogic,
          );

          target.itemLogics = [
            ...existingLogics,
            ...(existingCount > 0 ? [getDefaultItemsLogic(target)] : []),
            ...incomingConnectors,
          ];
          target.items = [...(target.items || []), ...newItems];
          syncGroupItemLogicState(target);
        } else {
          target.subGroups.push(hydratedGroup);
          syncGroupItemLogicState(target);
        }
        return next;
      });
      return;
    }

    if (item?.dragType === "aiFormulaBundle") {
      const normalizedItems = (Array.isArray(item?.items) ? item.items : [])
        .map(normalizeDroppedRuleItem)
        .filter(Boolean);
      if (normalizedItems.length === 0) return;

      const bundleItemLogics = normalizeDroppedItemLogics(
        item?.itemLogics,
        normalizedItems.length,
        item?.itemsLogic || item?.logic || "AND",
      );

      clearLockedCount();
      setGroup((prev) => {
        const next = structuredClone(prev);
        const target = getGroupByPath(next, path);
        if (!target) return prev;

        const newSubGroup = emptyGroup();
        newSubGroup.items = normalizedItems;
        newSubGroup.itemLogics = bundleItemLogics;
        newSubGroup.itemsLogic = bundleItemLogics[0] || "AND";
        syncGroupItemLogicState(newSubGroup);

        target.subGroups.push(newSubGroup);
        syncGroupItemLogicState(target);
        return next;
      });
      return;
    }

    const normalized = normalizeDroppedRuleItem(item);
    if (!normalized) return;
    const sig = itemSignature(normalized);
    if (!sig) return;
    clearLockedCount();
    setGroup((prev) => {
      const next = structuredClone(prev);
      const target = getGroupByPath(next, path);
      if (!target) return prev;
      const alreadyExistsInItems = target.items.some(
        (i) => itemSignature(i) === sig,
      );
      if (alreadyExistsInItems) return prev;
      target.items.push(normalized);
      syncGroupItemLogicState(target);
      return next;
    });
  };

  // POPUP: wait for the placement modal instead of inserting at root immediately.
  const handleDroppedPopup = (condition) => {
    if (!condition || condition.ruleType !== "popup") return;

    const normalized = {
      type: "popup",
      nodeCode: condition.nodeCode,
      label: condition.label || condition.popupLabel || "Filtre personnalisé",
      popupEntityName: condition.popupEntityName,
      popupFieldName: condition.popupFieldName,
      popupCalculationType: condition.popupCalculationType,
      popupOperator: condition.popupOperator,
      popupValue: condition.popupValue,
      popupValueMax: condition.popupValueMax,
      popupPeriodDays: condition.popupPeriodDays,
      popupLabel:
        condition.popupLabel ||
        condition.label ||
        condition.popupFieldName ||
        "Filtre personnalisé",
    };

    setPendingPopupRule(normalized);
  };

  const handleClearPendingPopup = () => setPendingPopupRule(null);

  const handleRemoveItem = (idx, groupPath = []) => {
    clearLockedCount();
    setGroup((prev) => {
      const next = structuredClone(prev);
      const target = getGroupByPath(next, groupPath);
      if (!target) return prev;
      const connectors = normalizeItemLogics(target);
      if (idx > 0 && idx - 1 < connectors.length) connectors.splice(idx - 1, 1);
      else if (idx === 0 && connectors.length > 0) connectors.splice(0, 1);
      target.items.splice(idx, 1);
      target.itemLogics = connectors;
      syncGroupItemLogicState(target);
      return next;
    });
  };

  const handleChangeAudienceMode = (idx, mode, groupPath = []) => {
    clearLockedCount();
    setGroup((prev) => {
      const next = structuredClone(prev);
      const target = getGroupByPath(next, groupPath);
      if (!target) return prev;
      const item = target.items[idx];
      if (!item || item.ruleType !== "savedSelection") return prev;
      const updated = { ...item, mode: normalizeMode(mode) };
      const updatedSig = itemSignature(updated);
      const dupIdx = target.items.findIndex(
        (ei, i) => i !== idx && itemSignature(ei) === updatedSig,
      );
      if (dupIdx !== -1) {
        const connectors = normalizeItemLogics(target);
        if (idx > 0 && idx - 1 < connectors.length)
          connectors.splice(idx - 1, 1);
        else if (idx === 0 && connectors.length > 0) connectors.splice(0, 1);
        target.items.splice(idx, 1);
        target.itemLogics = connectors;
        syncGroupItemLogicState(target);
        return next;
      }
      target.items[idx] = updated;
      return next;
    });
  };

  const handleChangeLogic = (
    logic,
    groupPath = [],
    scope = "group",
    connectorIndex = null,
  ) => {
    if (!LOGIC_VALUES.includes(logic)) return;
    clearLockedCount();
    setGroup((prev) => {
      const next = structuredClone(prev);
      const target = getGroupByPath(next, groupPath);
      if (!target) return prev;

      if (scope === "items") {
        const connectors = normalizeItemLogics(target);
        if (connectors.length === 0) {
          target.itemsLogic = logic;
          target.itemLogics = [];
          return next;
        }

        if (
          !Number.isInteger(connectorIndex) ||
          connectorIndex < 0 ||
          connectorIndex >= connectors.length
        ) {
          return prev;
        }

        connectors[connectorIndex] = logic;
        target.itemLogics = connectors;
        target.itemsLogic = connectors[0] || logic;
        return next;
      }

      if (scope === "subgroups") {
        const connectors = normalizeSubGroupLogics(target);
        if (connectors.length === 0) {
          target.logic = logic;
          target.subGroupLogics = [];
          return next;
        }

        if (
          !Number.isInteger(connectorIndex) ||
          connectorIndex < 0 ||
          connectorIndex >= connectors.length
        ) {
          return prev;
        }

        connectors[connectorIndex] = logic;
        target.subGroupLogics = connectors;
        target.logic = connectors[0] || logic;
        return next;
      }

      if (scope === "group") {
        const connectors = normalizeSubGroupLogics(target);
        if (connectors.length === 0) {
          target.logic = logic;
          target.subGroupLogics = [];
          return next;
        }

        target.subGroupLogics = connectors.map(() => logic);
        target.logic = logic;
        return next;
      }

      target.logic = logic;
      return next;
    });
  };

  const handleAddSubGroup = (groupPath = [], droppedItem = null) => {
    const normalized = normalizeDroppedRuleItem(droppedItem);
    clearLockedCount();
    setGroup((prev) => {
      const next = structuredClone(prev);
      const target = getGroupByPath(next, groupPath);
      if (!target) return prev;
      const newSub = emptyGroup();
      const sig = itemSignature(normalized);
      if (normalized && sig) newSub.items.push(normalized);
      target.subGroups.push(newSub);
      syncGroupItemLogicState(target);
      return next;
    });
  };

  const handleAddNestedSubGroup = (
    outerGroupPath = [],
    droppedItem = null,
    options = null,
  ) => {
    if (options?.targetKind === "self") {
      handleAddChildSubGroupInsideSelfBlock(outerGroupPath, droppedItem);
      return;
    }

    clearLockedCount();
    setGroup((prev) => {
      const next = structuredClone(prev);
      const target = getGroupByPath(next, outerGroupPath);
      if (!target) return prev;

      const promoteTargetItemsIfNeeded = () => {
        if ((target.items?.length || 0) > 0) {
          const promoted = {
            ...emptyGroup(),
            items: [...target.items],
            itemLogics: Array.isArray(target.itemLogics)
              ? [...target.itemLogics]
              : [],
            itemsLogic: target.itemsLogic || target.logic || "AND",
            logic: target.logic || "AND",
          };
          syncGroupItemLogicState(promoted);
          target.subGroups.unshift(promoted);
          target.items = [];
          target.itemLogics = [];
        }
        if (!Array.isArray(target.subGroups)) target.subGroups = [];
      };

      const appendSubGroup = (seedItem = null) => {
        const newSubGroup = emptyGroup();
        const sig = itemSignature(seedItem);
        if (seedItem && sig) newSubGroup.items.push(seedItem);
        target.subGroups.push(newSubGroup);
      };

      if (droppedItem?.dragType === "aiBuilderRule") {
        const incomingRule = droppedItem?.builderJson;
        if (!incomingRule || typeof incomingRule !== "object") return prev;
        const hydratedGroup = collapseSingleSubGroupWrappers(
          ruleToBuilderGroup(incomingRule),
        );
        if (
          countGroupItems(hydratedGroup) === 0 &&
          !hydratedGroup?.subGroups?.length
        )
          return prev;
        promoteTargetItemsIfNeeded();
        target.subGroups.push(hydratedGroup);
        syncGroupItemLogicState(target);
        return next;
      }

      if (droppedItem?.dragType === "moveItem") {
        const sourcePath = Array.isArray(droppedItem.sourcePath)
          ? droppedItem.sourcePath
          : [];
        const sourceIndex = Number(droppedItem.sourceIndex);
        if (!Number.isInteger(sourceIndex) || sourceIndex < 0) return prev;

        const source = getGroupByPath(next, sourcePath);
        if (!source || sourceIndex >= source.items.length) return prev;

        const moved =
          normalizeDroppedRuleItem(source.items[sourceIndex]) ||
          normalizeDroppedRuleItem(droppedItem.item);
        const movedSig = itemSignature(moved);
        if (!moved || !movedSig) return prev;

        const sourceConnectors = normalizeItemLogics(source);
        if (sourceIndex > 0 && sourceIndex - 1 < sourceConnectors.length)
          sourceConnectors.splice(sourceIndex - 1, 1);
        else if (sourceIndex === 0 && sourceConnectors.length > 0)
          sourceConnectors.splice(0, 1);
        source.items.splice(sourceIndex, 1);
        source.itemLogics = sourceConnectors;
        syncGroupItemLogicState(source);

        if (JSON.stringify(sourcePath) !== JSON.stringify(outerGroupPath)) {
          removeSubGroupIfEmpty(next, sourcePath);
        }

        promoteTargetItemsIfNeeded();
        appendSubGroup(moved);
        syncGroupItemLogicState(target);
        return next;
      }

      const normalized = normalizeDroppedRuleItem(droppedItem);
      const hasDroppedPayload =
        droppedItem !== null && droppedItem !== undefined;
      if (hasDroppedPayload && !normalized) return prev;

      promoteTargetItemsIfNeeded();
      appendSubGroup(normalized);
      syncGroupItemLogicState(target);
      return next;
    });
  };

  const handleRemoveSubGroup = (subGroupIndex, parentPath = []) => {
    clearLockedCount();
    setGroup((prev) => {
      const next = structuredClone(prev);
      const parent = getGroupByPath(next, parentPath);
      if (!parent) return prev;
      removeSubGroupConnector(parent, subGroupIndex);
      parent.subGroups.splice(subGroupIndex, 1);
      syncGroupItemLogicState(parent);
      return next;
    });
  };

  const handleMoveSelfBlock = (sourceParentPath, targetParentPath) => {
    if (JSON.stringify(sourceParentPath) === JSON.stringify(targetParentPath))
      return;
    clearLockedCount();
    setGroup((prev) => {
      const next = structuredClone(prev);
      const sourceParent = getGroupByPath(next, sourceParentPath);
      const targetParent = getGroupByPath(next, targetParentPath);
      if (!sourceParent || !targetParent) return prev;
      if ((sourceParent.items?.length || 0) === 0) return prev;
      const movedSubGroup = {
        logic: sourceParent.logic || "AND",
        itemsLogic: sourceParent.itemsLogic || "AND",
        itemLogics: [
          ...(Array.isArray(sourceParent.itemLogics)
            ? sourceParent.itemLogics
            : []),
        ],
        items: [...sourceParent.items],
        subGroups: [],
        subGroupLogics: [],
      };
      sourceParent.items = [];
      sourceParent.itemLogics = [];
      syncGroupItemLogicState(sourceParent);
      if (!Array.isArray(targetParent.subGroups)) targetParent.subGroups = [];
      if ((targetParent.items?.length || 0) > 0) {
        const promoted = {
          ...emptyGroup(),
          items: [...targetParent.items],
          itemLogics: Array.isArray(targetParent.itemLogics)
            ? [...targetParent.itemLogics]
            : [],
          itemsLogic: targetParent.itemsLogic || targetParent.logic || "AND",
          logic: targetParent.logic || "AND",
        };
        syncGroupItemLogicState(promoted);
        targetParent.subGroups.unshift(promoted);
        targetParent.items = [];
        targetParent.itemLogics = [];
      }
      targetParent.subGroups.push(movedSubGroup);
      syncGroupItemLogicState(targetParent);
      if (
        (sourceParent.subGroups?.length || 0) === 0 &&
        (sourceParent.items?.length || 0) === 0
      ) {
        if (sourceParentPath.length > 0) {
          const grandParentPath = sourceParentPath.slice(0, -1);
          const srcIdx = sourceParentPath[sourceParentPath.length - 1];
          const grandParent = getGroupByPath(next, grandParentPath);
          if (grandParent && Array.isArray(grandParent.subGroups)) {
            removeSubGroupConnector(grandParent, srcIdx);
            grandParent.subGroups.splice(srcIdx, 1);
            syncGroupItemLogicState(grandParent);
          }
        }
      }
      return next;
    });
  };

  const handleMoveOuterGroup = (sourcePath, targetPath) => {
    if (JSON.stringify(sourcePath) === JSON.stringify(targetPath)) return;
    clearLockedCount();
    setGroup((prev) => {
      const next = structuredClone(prev);
      const sourceParentPath = sourcePath.slice(0, -1);
      const sourceIdx = sourcePath[sourcePath.length - 1];
      const sourceParent = getGroupByPath(next, sourceParentPath);
      const targetParent = getGroupByPath(next, targetPath);
      if (!sourceParent || !targetParent) return prev;
      if (
        !Array.isArray(sourceParent.subGroups) ||
        sourceIdx >= sourceParent.subGroups.length
      )
        return prev;

      const sourceGroup = sourceParent.subGroups[sourceIdx];

      const childSubs = [];
      if ((sourceGroup.items?.length || 0) > 0) {
        const promoted = {
          ...emptyGroup(),
          items: [...sourceGroup.items],
          itemLogics: Array.isArray(sourceGroup.itemLogics)
            ? [...sourceGroup.itemLogics]
            : [],
          itemsLogic: sourceGroup.itemsLogic || sourceGroup.logic || "AND",
          logic: sourceGroup.logic || "AND",
        };
        syncGroupItemLogicState(promoted);
        childSubs.push(promoted);
      }
      if (Array.isArray(sourceGroup.subGroups)) {
        childSubs.push(...sourceGroup.subGroups);
      }
      if (childSubs.length === 0) return prev;

      removeSubGroupConnector(sourceParent, sourceIdx);
      sourceParent.subGroups.splice(sourceIdx, 1);
      syncGroupItemLogicState(sourceParent);

      if (!Array.isArray(targetParent.subGroups)) targetParent.subGroups = [];
      if ((targetParent.items?.length || 0) > 0) {
        const promotedTarget = {
          ...emptyGroup(),
          items: [...targetParent.items],
          itemLogics: Array.isArray(targetParent.itemLogics)
            ? [...targetParent.itemLogics]
            : [],
          itemsLogic: targetParent.itemsLogic || targetParent.logic || "AND",
          logic: targetParent.logic || "AND",
        };
        syncGroupItemLogicState(promotedTarget);
        targetParent.subGroups.unshift(promotedTarget);
        targetParent.items = [];
        targetParent.itemLogics = [];
      }

      childSubs.forEach((sub) => targetParent.subGroups.push(sub));
      syncGroupItemLogicState(targetParent);
      return next;
    });
  };

  const handleMoveSubGroup = (
    sourceParentPath,
    subGroupIndex,
    targetParentPath,
  ) => {
    if (JSON.stringify(sourceParentPath) === JSON.stringify(targetParentPath))
      return;
    clearLockedCount();
    setGroup((prev) => {
      const next = structuredClone(prev);
      const sourceParent = getGroupByPath(next, sourceParentPath);
      const targetParent = getGroupByPath(next, targetParentPath);
      if (!sourceParent || !targetParent) return prev;
      const subs = Array.isArray(sourceParent.subGroups)
        ? sourceParent.subGroups
        : [];
      if (subGroupIndex < 0 || subGroupIndex >= subs.length) return prev;
      removeSubGroupConnector(sourceParent, subGroupIndex);
      const [moved] = sourceParent.subGroups.splice(subGroupIndex, 1);
      syncGroupItemLogicState(sourceParent);
      if (!Array.isArray(targetParent.subGroups)) targetParent.subGroups = [];
      if ((targetParent.items?.length || 0) > 0) {
        const promoted = {
          ...emptyGroup(),
          items: [...targetParent.items],
          itemLogics: Array.isArray(targetParent.itemLogics)
            ? [...targetParent.itemLogics]
            : [],
          itemsLogic: targetParent.itemsLogic || targetParent.logic || "AND",
          logic: targetParent.logic || "AND",
        };
        syncGroupItemLogicState(promoted);
        targetParent.subGroups.unshift(promoted);
        targetParent.items = [];
        targetParent.itemLogics = [];
      }
      targetParent.subGroups.push(moved);
      syncGroupItemLogicState(targetParent);
      if (
        (sourceParent.subGroups?.length || 0) === 0 &&
        (sourceParent.items?.length || 0) === 0
      ) {
        if (sourceParentPath.length > 0) {
          const grandParentPath = sourceParentPath.slice(0, -1);
          const srcIdx = sourceParentPath[sourceParentPath.length - 1];
          const grandParent = getGroupByPath(next, grandParentPath);
          if (grandParent && Array.isArray(grandParent.subGroups)) {
            removeSubGroupConnector(grandParent, srcIdx);
            grandParent.subGroups.splice(srcIdx, 1);
            syncGroupItemLogicState(grandParent);
          }
        }
      }
      return next;
    });
  };

  // ─── Preview & Save ────────────────────────────────────────────────────────
  const handlePreview = async () => {
    if (totalItems === 0) return;
    setActionLoading(true);
    setErrorMessage("");
    try {
      const shouldUseOpenedAudienceContacts =
        openedAudienceId !== null &&
        (openedAudienceMode === "snapshot" ||
          openedAudienceMode === "dynamic") &&
        lockedCount?.key === currentRulesKey;

      const res = shouldUseOpenedAudienceContacts
        ? await getAudienceContacts(openedAudienceId, openedAudienceMode)
        : await previewAudience(currentRules);

      setPreview(res);
      setCompareResult(null);
      setCompareDetails(null);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, "Unable to preview audience."));
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveAudienceNameChange = (value) => {
    setSaveAudienceName(value);
    setSaveModalError("");
  };

  const handleSaveAudienceDescriptionChange = (value) => {
    setSaveAudienceDescription(value);
    setSaveModalError("");
  };

  const handleSaveSubmissionModeChange = (mode) => {
    const nextMode = mode === "update" ? "update" : "copy";
    if (nextMode === "update" && !canUpdateOpenedAudience) return;
    setSaveSubmissionMode(nextMode);
    setSaveModalError("");
  };

  const handleGenerateSaveSuggestion = async () => {
    if (totalItems === 0 || saveDescriptionLoading) return;

    saveDescribeRequestIdRef.current += 1;
    const requestId = saveDescribeRequestIdRef.current;
    setSaveDescriptionLoading(true);
    setSaveModalError("");

    try {
      const generated = await describeAudience(currentRules);
      if (saveDescribeRequestIdRef.current !== requestId) return;

      const suggestedName =
        typeof generated?.suggestedName === "string"
          ? generated.suggestedName.trim()
          : "";
      const description = normalizeGeneratedDescription(generated?.description);
      const tags = normalizeDescribeTags(generated?.tags);

      setSaveAudienceName(suggestedName);
      setSaveAudienceDescription(description);
      setSaveAudienceTags(tags);
    } catch (error) {
      if (saveDescribeRequestIdRef.current !== requestId) return;
      setSaveModalError(
        getApiErrorMessage(
          error,
          "Unable to generate AI suggestion. You can still edit and save manually.",
        ),
      );
    } finally {
      if (saveDescribeRequestIdRef.current === requestId)
        setSaveDescriptionLoading(false);
    }
  };

  const handleSave = () => {
    if (totalItems === 0) return;

    saveDescribeRequestIdRef.current += 1;
    const defaultName = canUpdateOpenedAudience
      ? String(openedAudience?.name || "")
      : "";
    const defaultDescription = canUpdateOpenedAudience
      ? String(openedAudience?.description || "")
      : "";
    const defaultTags = canUpdateOpenedAudience
      ? normalizeDescribeTags(openedAudience?.tags)
      : [];

    setIsSaveModalOpen(true);
    setSaveAudienceName(defaultName);
    setSaveAudienceDescription(defaultDescription);
    setSaveAudienceTags(defaultTags);
    setSaveSubmissionMode(canUpdateOpenedAudience ? "update" : "copy");
    setSaveDescriptionLoading(false);
    setSaveModalError("");
  };

  const handleCloseSaveModal = () => {
    if (actionLoading) return;
    saveDescribeRequestIdRef.current += 1;
    setIsSaveModalOpen(false);
    setSaveAudienceName("");
    setSaveAudienceDescription("");
    setSaveAudienceTags([]);
    setSaveSubmissionMode("copy");
    setSaveDescriptionLoading(false);
    setSaveModalError("");
  };

  const handleSubmitSave = async (event) => {
    event?.preventDefault();
    if (saveDescriptionLoading) return;
    const name = saveAudienceName.trim();
    if (!name) {
      setSaveModalError("Audience name is required.");
      return;
    }
    const shouldUpdateOpenedAudience =
      saveSubmissionMode === "update" && canUpdateOpenedAudience;
    setActionLoading(true);
    setErrorMessage("");
    setSaveModalError("");
    try {
      const saved = shouldUpdateOpenedAudience
        ? await updateAudience(
            openedAudienceId,
            name,
            currentRules,
            "snapshot",
            saveAudienceDescription,
            saveAudienceTags,
          )
        : await saveAudience(
            name,
            currentRules,
            "snapshot",
            saveAudienceDescription,
            saveAudienceTags,
          );

      await refreshAudiences(false);

      if (shouldUpdateOpenedAudience) {
        setOpenedAudienceMode("snapshot");
        setPreview(null);
        setCompareResult(null);
        setCompareDetails(null);
        lockCountForGroup(group, saved?.contactCount ?? 0);
      } else {
        resetBuilderState();
      }

      saveDescribeRequestIdRef.current += 1;
      setIsSaveModalOpen(false);
      setSaveAudienceName("");
      setSaveAudienceDescription("");
      setSaveAudienceTags([]);
      setSaveSubmissionMode("copy");
      setSaveDescriptionLoading(false);
      setSaveNotice(
        shouldUpdateOpenedAudience
          ? `Audience "${saved?.name || name}" updated successfully.`
          : `Audience "${saved?.name || name}" saved successfully.`,
      );
    } catch (error) {
      setSaveModalError(
        getApiErrorMessage(
          error,
          shouldUpdateOpenedAudience
            ? "Unable to update audience."
            : "Unable to save audience.",
        ),
      );
    } finally {
      setActionLoading(false);
    }
  };

  // ─── Audience actions ──────────────────────────────────────────────────────
  const openAudienceConfirmModal = (type, audienceId) => {
    const id = normalizeAudienceId(audienceId);
    if (id === null) return;
    const audienceName =
      savedAudiences.find((a) => a.audienceId === id)?.name ||
      `Audience #${id}`;
    setConfirmModal({ type, audienceId: id, audienceName });
  };

  const handleCloseConfirmModal = () => {
    if (busyAudienceId !== null || actionLoading) return;
    setConfirmModal(null);
  };

  const handleConfirmAudienceAction = async () => {
    if (!confirmModal || busyAudienceId !== null) return;
    const { type, audienceId } = confirmModal;

    if (type === "freeze") {
      await runAudienceAction(
        audienceId,
        async () => {
          await freezeAudienceSnapshot(audienceId);
          await refreshAudiences(false);
          const res = await getAudienceContacts(audienceId, "snapshot");
          setPreview(res);
          if (openedAudienceId === audienceId)
            setOpenedAudienceMode("snapshot");
          setCount(res?.contactCount ?? res?.contacts?.length ?? null);
          setCompareResult(null);
          setCompareDetails(null);
        },
        "Unable to refresh snapshot.",
      );
      setConfirmModal(null);
      return;
    }

    if (type === "delete") {
      await runAudienceAction(
        audienceId,
        async () => {
          await deleteAudience(audienceId);

          if (openedAudienceId === audienceId) {
            resetBuilderState();
          } else {
            setPreview((prev) =>
              prev?.audienceId === audienceId ? null : prev,
            );
            setCompareResult((prev) =>
              prev?.audienceId === audienceId ? null : prev,
            );
            setCompareDetails((prev) =>
              prev?.audienceId === audienceId ? null : prev,
            );
          }

          await refreshAudiences(false);
        },
        "Unable to delete audience.",
      );
      setConfirmModal(null);
    }
  };

  const handleLoadAudienceFormula = async (audienceId) => {
    const id = normalizeAudienceId(audienceId);
    if (id === null) return;

    await runAudienceAction(
      id,
      async () => {
        const [audience, snapshotContacts] = await Promise.all([
          getAudienceById(id),
          getAudienceContacts(id, "snapshot").catch(() => null),
        ]);

        const hydrated = hydrateAudienceRule(audience?.rules, "snapshot");
        if (!hydrated) throw new Error("Audience rule is empty.");
        const wrapped = wrapAsRootGroup(hydrated);
        const snapshotCount =
          snapshotContacts?.contactCount ??
          snapshotContacts?.contacts?.length ??
          audience?.contactCount ??
          0;

        setGroup(wrapped);
        setOpenedAudienceId(id);
        setOpenedAudienceMode("snapshot");
        setPreview(null);
        setCompareResult(null);
        setCompareDetails(null);
        lockCountForGroup(wrapped, snapshotCount);
      },
      "Unable to load audience formula.",
    );
  };

  const handleUseAudienceInRule = (audience, mode) => {
    handleDrop(buildSavedAudienceRule(audience, mode), []);
    setOpenedAudienceId(null);
    setOpenedAudienceMode(null);
    clearAudienceViews();
  };

  const handleLoadSavedAudience = async (audienceId, mode) => {
    const id = normalizeAudienceId(audienceId);
    if (id === null) return;
    const normalizedMode = normalizeMode(mode);

    await runAudienceAction(
      id,
      async () => {
        const [res, audience] = await Promise.all([
          getAudienceContacts(id, normalizedMode),
          getAudienceById(id).catch(() => null),
        ]);

        const hydrated = hydrateAudienceRule(audience?.rules, normalizedMode);
        if (hydrated) {
          const wrapped = wrapAsRootGroup(hydrated);
          setGroup(wrapped);
          setOpenedAudienceId(id);
          setOpenedAudienceMode(normalizedMode);
          lockCountForGroup(
            wrapped,
            res?.contactCount ?? res?.contacts?.length ?? 0,
          );
        } else {
          setOpenedAudienceId(null);
          setOpenedAudienceMode(null);
          clearLockedCount();
          setCount(res?.contactCount ?? res?.contacts?.length ?? null);
        }

        setPreview(res);
        setCompareResult(null);
        setCompareDetails(null);
      },
      "Unable to load saved audience contacts.",
    );
  };

  const handleCompareAudience = async (audienceId) => {
    if (!audienceId) return;
    await runAudienceAction(
      audienceId,
      async () => {
        const response = await compareAudience(audienceId);
        setCompareDetails(null);
        setPreview(null);
        setCompareResult(response);
        try {
          const [snap, dyn] = await Promise.all([
            getAudienceContacts(audienceId, "snapshot"),
            getAudienceContacts(audienceId, "dynamic"),
          ]);
          setCompareDetails(
            buildCompareDetails(
              audienceId,
              response,
              snap?.contacts,
              dyn?.contacts,
            ),
          );
        } catch (error) {
          setCompareDetails(buildCompareDetails(audienceId, response, [], []));
          setErrorMessage(
            getApiErrorMessage(
              error,
              "Compare loaded, but detailed contacts could not be loaded.",
            ),
          );
        }
      },
      "Unable to compare snapshot and dynamic audience.",
    );
  };

  const handleCloseCompare = () => {
    setCompareResult(null);
    setCompareDetails(null);
  };

  const handleFreezeAudience = (id) => {
    if (id) openAudienceConfirmModal("freeze", id);
  };
  const handleDeleteAudience = (id) => {
    if (id) openAudienceConfirmModal("delete", id);
  };

  const hasGroupContent = (groupData) => countGroupItems(groupData) > 0;

  const ensureRootAppendLayout = (groupData) => {
    const next = structuredClone(groupData || emptyGroup());
    const rootItems = Array.isArray(next.items) ? next.items : [];
    const rootSubGroups = Array.isArray(next.subGroups) ? next.subGroups : [];

    next.items = rootItems;
    next.subGroups = rootSubGroups;
    syncGroupItemLogicState(next);

    if (next.items.length > 0) {
      const selfGroup = {
        ...emptyGroup(),
        logic: normalizeRuleLogic(next.logic),
        itemsLogic: next.itemsLogic || next.logic || "AND",
        itemLogics: Array.isArray(next.itemLogics) ? [...next.itemLogics] : [],
        items: [...next.items],
        subGroups: [],
      };
      syncGroupItemLogicState(selfGroup);

      next.items = [];
      next.itemLogics = [];
      next.itemsLogic = "AND";
      next.subGroups = [selfGroup, ...next.subGroups];
    }

    syncGroupItemLogicState(next);
    return next;
  };

  const normalizeGroupPath = (path) =>
    Array.isArray(path)
      ? path
          .map((value) => Number(value))
          .filter((value) => Number.isInteger(value) && value >= 0)
      : [];

  const normalizeTargetGroupPaths = (rawPaths) => {
    const source = Array.isArray(rawPaths) ? rawPaths : [];
    const seen = new Set();
    return source
      .map(normalizeGroupPath)
      .filter((path) => path.length > 0)
      .filter((path) => {
        const key = path.join(".");
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort(
        (a, b) => b.length - a.length || b.join(".").localeCompare(a.join(".")),
      );
  };

  const normalizeTargetEntries = (rawEntries, fallbackPaths = []) => {
    const source =
      Array.isArray(rawEntries) && rawEntries.length > 0
        ? rawEntries
        : normalizeTargetGroupPaths(fallbackPaths).map((path) => ({
            path,
            mode:
              path.length > 1 ? "merge_inside_group" : "append_new_subgroup",
          }));

    const seen = new Set();
    return source
      .map((entry) => {
        const path = normalizeGroupPath(entry?.path);
        if (path.length === 0) return null;

        const rawMode = String(entry?.mode || "").toLowerCase();
        const mode =
          rawMode === "merge_inside_group"
            ? "merge_inside_group"
            : rawMode === "append_new_subgroup"
              ? "append_new_subgroup"
              : path.length > 1
                ? "merge_inside_group"
                : "append_new_subgroup";

        return { path, mode };
      })
      .filter(Boolean)
      .filter((entry) => {
        const key = `${entry.path.join(".")}::${entry.mode}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((a, b) => {
        if (a.mode !== b.mode) {
          return a.mode === "merge_inside_group" ? -1 : 1;
        }
        return (
          b.path.length - a.path.length ||
          b.path.join(".").localeCompare(a.path.join("."))
        );
      });
  };

  const appendIncomingToGroup = (targetGroup, incomingTemplate, mergeLogic) => {
    if (!targetGroup || !incomingTemplate) return false;

    const normalizedIncoming = collapseSingleSubGroupWrappers(
      structuredClone(incomingTemplate),
    );
    if (!normalizedIncoming) return false;

    targetGroup.items = Array.isArray(targetGroup.items)
      ? targetGroup.items
      : [];
    targetGroup.subGroups = Array.isArray(targetGroup.subGroups)
      ? targetGroup.subGroups
      : [];
    syncGroupItemLogicState(targetGroup);

    if (targetGroup.items.length > 0) {
      const selfGroup = {
        ...emptyGroup(),
        logic: normalizeRuleLogic(targetGroup.logic),
        itemsLogic: targetGroup.itemsLogic || targetGroup.logic || "AND",
        itemLogics: Array.isArray(targetGroup.itemLogics)
          ? [...targetGroup.itemLogics]
          : [],
        items: [...targetGroup.items],
        subGroups: [],
      };
      syncGroupItemLogicState(selfGroup);

      targetGroup.items = [];
      targetGroup.itemLogics = [];
      targetGroup.itemsLogic = "AND";
      targetGroup.subGroups = [selfGroup, ...targetGroup.subGroups];
    }

    targetGroup.subGroups = [...targetGroup.subGroups, normalizedIncoming];
    syncGroupItemLogicState(targetGroup);

    if (
      Array.isArray(targetGroup.subGroupLogics) &&
      targetGroup.subGroupLogics.length > 0
    ) {
      const updated = [...targetGroup.subGroupLogics];
      updated[updated.length - 1] = mergeLogic;
      targetGroup.subGroupLogics = updated;
      targetGroup.logic = updated[0] || mergeLogic;
    } else {
      targetGroup.logic = mergeLogic;
    }

    return true;
  };

  const mergeIncomingInsideGroup = (
    targetGroup,
    incomingTemplate,
    mergeLogic,
  ) => {
    if (!targetGroup || !incomingTemplate) return false;

    const normalizedIncoming = collapseSingleSubGroupWrappers(
      structuredClone(incomingTemplate),
    );
    if (!normalizedIncoming) return false;

    targetGroup.items = Array.isArray(targetGroup.items)
      ? targetGroup.items
      : [];
    targetGroup.subGroups = Array.isArray(targetGroup.subGroups)
      ? targetGroup.subGroups
      : [];
    syncGroupItemLogicState(targetGroup);

    const incomingItems = Array.isArray(normalizedIncoming.items)
      ? normalizedIncoming.items
      : [];
    const hasIncomingSubGroups =
      Array.isArray(normalizedIncoming.subGroups) &&
      normalizedIncoming.subGroups.length > 0;
    const formulaIsFlat = incomingItems.length > 0 && !hasIncomingSubGroups;

    if (formulaIsFlat) {
      const newItems = incomingItems.filter((newItem) => {
        const sig = itemSignature(newItem);
        return (
          sig && !targetGroup.items.some((item) => itemSignature(item) === sig)
        );
      });
      if (newItems.length === 0) return false;

      const existingCount = targetGroup.items.length;
      const existingLogics = normalizeItemLogics(targetGroup);
      const bridgeLogic = normalizeRuleLogic(mergeLogic || "AND");
      const incomingLogic = normalizeRuleLogic(
        normalizedIncoming.itemsLogic ||
          normalizedIncoming.logic ||
          bridgeLogic,
      );
      const incomingConnectors = normalizeDroppedItemLogics(
        normalizedIncoming.itemLogics,
        newItems.length,
        incomingLogic,
      );

      targetGroup.itemLogics = [
        ...existingLogics,
        ...(existingCount > 0 ? [bridgeLogic] : []),
        ...incomingConnectors,
      ];
      targetGroup.items = [...targetGroup.items, ...newItems];
      syncGroupItemLogicState(targetGroup);
      return true;
    }

    targetGroup.subGroups = [...targetGroup.subGroups, normalizedIncoming];
    syncGroupItemLogicState(targetGroup);

    if (
      Array.isArray(targetGroup.subGroupLogics) &&
      targetGroup.subGroupLogics.length > 0
    ) {
      const updated = [...targetGroup.subGroupLogics];
      updated[updated.length - 1] = mergeLogic;
      targetGroup.subGroupLogics = updated;
      targetGroup.logic = updated[0] || mergeLogic;
    } else {
      targetGroup.logic = mergeLogic;
    }

    return true;
  };

  const handleApplyGeneratedRules = (rules, options = {}) => {
    const hydrated = hydrateAudienceRule(rules);
    if (!hydrated) {
      setErrorMessage("AI generated formula is empty or invalid.");
      return false;
    }

    const mergeLogic = normalizeRuleLogic(
      options?.mergeLogic || options?.logic || "AND",
    );
    const applyMode = String(
      options?.applyMode || options?.strategy || "append",
    ).toLowerCase();
    const placement = String(
      options?.placement || options?.targetMode || "append_new_subgroup",
    ).toLowerCase();
    const targetPaths = normalizeTargetGroupPaths(options?.targetPaths);
    const targetEntries = normalizeTargetEntries(
      options?.targetEntries,
      targetPaths,
    );
    setGroup((prev) => {
      if (applyMode === "replace") {
        return wrapAsRootGroup(hydrated);
      }

      if (!hasGroupContent(prev)) {
        return wrapAsRootGroup(hydrated);
      }

      if (
        placement === "append_selected_subgroups" &&
        targetEntries.length > 0
      ) {
        const next = structuredClone(prev);
        let appliedToAnyTarget = false;

        targetEntries.forEach((entry) => {
          const targetGroup = getGroupByPath(next, entry.path);
          if (!targetGroup) return;
          const applied =
            entry.mode === "merge_inside_group"
              ? mergeIncomingInsideGroup(targetGroup, hydrated, mergeLogic)
              : appendIncomingToGroup(targetGroup, hydrated, mergeLogic);
          if (applied) appliedToAnyTarget = true;
        });

        if (appliedToAnyTarget) return next;
      }

      const root = ensureRootAppendLayout(prev);
      const appliedOnRoot = appendIncomingToGroup(root, hydrated, mergeLogic);
      return appliedOnRoot ? root : wrapAsRootGroup(hydrated);
    });

    clearLockedCount();
    clearAudienceViews();
    setErrorMessage("");
    return true;
  };

  const handleClear = () => {
    resetBuilderState();
    saveDescribeRequestIdRef.current += 1;
    setPendingPopupRule(null);
    setIsSaveModalOpen(false);
    setSaveAudienceName("");
    setSaveAudienceDescription("");
    setSaveAudienceTags([]);
    setSaveSubmissionMode("copy");
    setSaveDescriptionLoading(false);
    setSaveModalError("");
    setConfirmModal(null);
    setErrorMessage("");
  };

  const isConfirmDelete = confirmModal?.type === "delete";
  const isConfirmBusy = busyAudienceId !== null;
  const confirmActionLabel = isConfirmDelete
    ? "Delete audience"
    : "Refresh snapshot";
  const confirmWorkingLabel = isConfirmDelete ? "Deleting..." : "Refreshing...";
  const confirmTitle = isConfirmDelete ? "Delete Audience" : "Refresh Snapshot";
  const confirmBadge = isConfirmDelete ? "Danger action" : "Maintenance action";
  const confirmMessage = isConfirmDelete
    ? `Delete "${confirmModal?.audienceName}" permanently? This cannot be undone.`
    : `Refresh snapshot for "${confirmModal?.audienceName}" with the latest matching contacts?`;

  return {
    // Tree
    tree,
    treeLoading,
    savedAudiences,
    audiencesLoading,
    busyAudienceId,
    // Builder
    group,
    count,
    loading: estimating || actionLoading || busyAudienceId !== null,
    estimating,
    busy: actionLoading || busyAudienceId !== null,
    totalItems,
    previewData,
    errorMessage,
    audienceMode: openedAudienceMode,
    compareResult,
    compareDetails,
    pendingPopupRule,
    // Handlers
    handleDrop,
    handleDroppedPopup,
    handleClearPendingPopup,
    handleRemoveItem,
    handleChangeAudienceMode,
    handleChangeLogic,
    handleAddSubGroup,
    handleAddNestedSubGroup,
    handleRemoveSubGroup,
    handleMoveSubGroup,
    handleMoveSelfBlock,
    handleMoveOuterGroup,
    handlePreview,
    handleSave,
    handleCloseSaveModal,
    handleSubmitSave,
    handleLoadAudienceFormula,
    handleUseAudienceInRule,
    handleLoadSavedAudience,
    handleCompareAudience,
    handleFreezeAudience,
    handleDeleteAudience,
    handleClear,
    handleApplyGeneratedRules,
    handleCloseCompare,
    handleConfirmAudienceAction,
    handleCloseConfirmModal,
    setPreview,
    // Save modal
    isSaveModalOpen,
    saveAudienceName,
    saveAudienceDescription,
    saveAudienceTags,
    saveSubmissionMode,
    canUpdateOpenedAudience,
    openedAudienceDisplayName,
    saveDescriptionLoading,
    saveModalError,
    saveNotice,
    handleSaveAudienceNameChange,
    handleSaveAudienceDescriptionChange,
    handleSaveSubmissionModeChange,
    handleGenerateSaveSuggestion,
    // Confirm modal
    confirmModal,
    isConfirmDelete,
    isConfirmBusy,
    confirmActionLabel,
    confirmWorkingLabel,
    confirmTitle,
    confirmBadge,
    confirmMessage,
    // Use audience in rule
    buildSavedAudienceRule,
  };
}
