import { useState } from "react";
import styles from "./QueryGroup.module.css";
import QueryTag from "./QueryTag";
import DropZone from "../common/DropZone";
import { explodeOuterTerms, getGroupTerms } from "./helpers";

const LOGIC_CLASS = {
  AND: styles["logic-and"],
  OR:  styles["logic-or"],
  EXCLUDE: styles["logic-ex"],
};
const TOP_PILL_CLASS = {
  AND: styles["top-pill-and"],
  OR: styles["top-pill-or"],
  EXCLUDE: styles["top-pill-exclude"],
};
const LOGICS = ["AND", "OR", "EXCLUDE"];
const OUTER_COLORS = ["#2563eb", "#7c3aed", "#0ea5e9", "#16a34a"];
const OUTER_BACKGROUNDS = ["#f8faff", "#faf7ff", "#f1fbff", "#f5fff6"];

const normalizeMode = (mode) =>
  String(mode || "").toLowerCase() === "dynamic" ? "dynamic" : "snapshot";

const getItemKey = (item, index) => {
  if (item?.ruleType === "savedSelection")
    return `audience-${item.audienceId}-${normalizeMode(item.mode)}-${index}`;
  return `leaf-${item?.nodeCode}-${index}`;
};

const nextLogic = (logic) => {
  const current = LOGICS.indexOf(String(logic || "AND").toUpperCase());
  return LOGICS[(current + 1) % LOGICS.length];
};

const normalizeLogic = (logic, fallback = "AND") => {
  const normalized = String(logic || fallback).toUpperCase();
  return LOGICS.includes(normalized) ? normalized : "AND";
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

const toAlphaToken = (zeroBasedIndex) => {
  if (!Number.isInteger(zeroBasedIndex) || zeroBasedIndex < 0) return "A";
  let value = zeroBasedIndex;
  let token = "";
  while (value >= 0) {
    token = String.fromCharCode(65 + (value % 26)) + token;
    value = Math.floor(value / 26) - 1;
  }
  return token;
};

const getOuterTheme = (outerIndex) => {
  const color = OUTER_COLORS[outerIndex % OUTER_COLORS.length];
  return {
    color,
    label: `GROUPE ${outerIndex + 1}`,
  };
};

const getInnerTheme = (outerIndex, subGroupCode) => {
  const color = OUTER_COLORS[outerIndex % OUTER_COLORS.length];
  const background = OUTER_BACKGROUNDS[outerIndex % OUTER_BACKGROUNDS.length] || "#f8faff";
  return {
    color,
    background,
    label: `SOUS-GROUPE ${subGroupCode}`,
    description: "Tous ces filtres s'appliquent",
  };
};

const startAddGroupDrag = (e) => {
  e.stopPropagation();
  const payload = JSON.stringify({ dragType: "builderAction", action: "addGroup" });
  e.dataTransfer.setData("application/json", payload);
  e.dataTransfer.setData("text/plain", payload);
  e.dataTransfer.effectAllowed = "copy";
};

function AddSubGroupZone({
  targetPath,
  targetKind = "sub",
  accentColor,
  onAdd,
  onMoveSubGroup,
  onMoveSelfBlock,
  onMoveOuterGroup,
}) {
  const [over, setOver] = useState(false);

  const isSubGroupDrag = (e) => e.dataTransfer.types.includes("x-move-subgroup");
  const isJsonDrag = (e) => e.dataTransfer.types.includes("application/json");
  const isSupportedDrag = (e) => isSubGroupDrag(e) || isJsonDrag(e);

  const handleDragOver = (e) => {
    if (!isSupportedDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    setOver(true);
  };
  const handleDragEnter = (e) => {
    if (!isSupportedDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    setOver(true);
  };
  const handleDragLeave = (e) => { e.preventDefault(); setOver(false); };
  const handleAdd = (payload = null) =>
    onAdd(targetPath, payload, { targetKind });
  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setOver(false);
    try {
      const raw = e.dataTransfer.getData("application/json");
      if (!raw) return;
      const payload = JSON.parse(raw);
      if (payload?.dragType === "moveSubGroup") {
        onMoveSubGroup(payload.sourceParentPath, payload.subGroupIndex, targetPath);
        return;
      }
      if (payload?.dragType === "moveSelfBlock") {
        onMoveSelfBlock(payload.sourceParentPath, targetPath);
        return;
      }
      if (payload?.dragType === "moveOuterGroup") {
        onMoveOuterGroup(payload.sourcePath, targetPath);
        return;
      }

      // Dropping a filter/chip on this zone creates a new subgroup
      // and seeds it with the dropped payload when supported.
      handleAdd(payload);
    } catch (error) {
      void error;
    }
  };

  return (
    <div
      className={`${styles["add-subgroup-zone"]} ${over ? styles["add-subgroup-zone-over"] : ""}`}
      style={{ "--accent-color": accentColor }}
      onClick={() => handleAdd()}
      onDragOver={handleDragOver}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <span className={styles["add-subgroup-icon"]}>⊕</span>
      <span>Ajouter un sous-groupe</span>
    </div>
  );
}

function InnerGroup({
  group,
  groupPath,
  outerIndex,
  subGroupCode,
  inlineTargetKind = "sub",
  canRemoveInner = false,
  onRemoveInner,
  onDrop,
  onRemoveItem,
  onChangeAudienceMode,
  onChangeLogic,
  onRemoveSubGroup,
}) {
  const theme = getInnerTheme(outerIndex, subGroupCode);
  const defaultItemLogic = group.itemsLogic || group.logic || "AND";
  const childGroups = Array.isArray(group.subGroups) ? group.subGroups : [];
  const hasSelfBlock = (group.items?.length || 0) > 0;
  const childTermCount = (hasSelfBlock ? 1 : 0) + childGroups.length;
  const childConnectors = getSubGroupConnectors(group, childTermCount);
  const innerStyle = {
    "--inner-color": theme.color,
    "--inner-bg": theme.background,
  };

  return (
    <div className={styles["inner-group"]} style={innerStyle}>
      <div className={styles["inner-group-header"]}>
        <div className={styles["inner-group-header-left"]}>
          <span className={styles["inner-group-title"]}>{theme.label}</span>
          <span className={styles["inner-group-desc"]}>{theme.description}</span>
        </div>
        {canRemoveInner && (
          <button className={styles["inner-group-remove"]} onClick={onRemoveInner} type="button" aria-label="Remove inner subgroup">x</button>
        )}
      </div>

      <div className={styles["rule-items-row"]}>
        {group.items.length === 0 && (
          <div className={styles["rule-empty-hint"]}>Drag a filter into this group</div>
        )}

        {group.items.map((item, index) => {
          const connectorIndex = index - 1;
          const connectorLogic = connectorIndex >= 0
            ? group.itemLogics?.[connectorIndex] || defaultItemLogic
            : defaultItemLogic;

          return (
            <div key={getItemKey(item, index)} className={styles["rule-item-wrap"]}>
              {index > 0 && (
                <div className={styles["rule-inline-connector"]}>
                  <button
                    className={`${styles["logic-chip"]} ${styles["logic-chip-btn"]} ${LOGIC_CLASS[connectorLogic] || ""}`}
                    onClick={() => onChangeLogic(nextLogic(connectorLogic), groupPath, "items", connectorIndex)}
                    type="button"
                  >
                    {connectorLogic}
                  </button>
                </div>
              )}
              <QueryTag
                item={item}
                index={index}
                groupPath={groupPath}
                onRemove={() => onRemoveItem(index, groupPath)}
                onChangeAudienceMode={(mode) => onChangeAudienceMode(index, mode, groupPath)}
              />
            </div>
          );
        })}
      </div>

      <DropZone
        className="drop-zone-inline"
        onDrop={(item) => onDrop(item, groupPath, { inlineTargetKind })}
        label="Drop another filter here"
        activeLabel="Release to add"
      />

      {childGroups.length > 0 && (
        <div className={styles["inner-group-children"]}>
          {childGroups.map((childGroup, childIndex) => {
            const connectorIndex = hasSelfBlock ? childIndex : childIndex - 1;
            const hasConnector = connectorIndex >= 0;
            const connectorLogic = hasConnector
              ? childConnectors[connectorIndex] || normalizeLogic(group.logic)
              : null;

            return (
              <div key={`child-${childIndex}`} className={styles["inner-group-child-wrap"]}>
                {hasConnector && (
                  <div className={styles["inner-connector"]} style={{ "--inner-connector-color": theme.color }}>
                    <span className={styles["inner-connector-line"]} />
                    <button
                      className={styles["inner-connector-pill"]}
                      onClick={() =>
                        onChangeLogic(
                          nextLogic(connectorLogic),
                          groupPath,
                          "subgroups",
                          connectorIndex,
                        )
                      }
                      type="button"
                    >
                      {connectorLogic}
                    </button>
                  </div>
                )}

                <InnerGroup
                  group={childGroup}
                  groupPath={[...groupPath, childIndex]}
                  outerIndex={outerIndex}
                  subGroupCode={`${subGroupCode}.${childIndex + 1}`}
                  inlineTargetKind="sub"
                  canRemoveInner={true}
                  onRemoveInner={() => onRemoveSubGroup?.(childIndex, groupPath)}
                  onDrop={onDrop}
                  onRemoveItem={onRemoveItem}
                  onChangeAudienceMode={onChangeAudienceMode}
                  onChangeLogic={onChangeLogic}
                  onRemoveSubGroup={onRemoveSubGroup}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function QueryGroup({
  group, groupPath = [], isRoot = false, onDrop, onRemoveItem,
  onChangeAudienceMode, onChangeLogic, onAddSubGroup, onAddNestedSubGroup, onRemoveSubGroup, onMoveSubGroup, onMoveSelfBlock, onMoveOuterGroup,
}) {
  if (!isRoot) return null;

  const outerTerms = explodeOuterTerms(getGroupTerms(group, groupPath));

  const startSubGroupDrag = (e, innerTerm, outerTerm) => {
    // If the drag originated from a child element (e.g. a QueryTag),
    // let that element's own dragStart handler run unmodified.
    if (e.target !== e.currentTarget) return;
    e.stopPropagation();
    e.currentTarget.style.opacity = "0.5";
    const payload = innerTerm.kind === "self"
      ? JSON.stringify({
          dragType: "moveSelfBlock",
          sourceParentPath: outerTerm.path,
        })
      : JSON.stringify({
          dragType: "moveSubGroup",
          subGroupIndex: innerTerm.subIndex,
          sourceParentPath: innerTerm.parentPath ?? outerTerm.path,
        });
    e.dataTransfer.setData("application/json", payload);
    e.dataTransfer.setData("x-move-subgroup", "true");
    e.dataTransfer.effectAllowed = "move";
  };

  const endSubGroupDrag = (e) => { e.currentTarget.style.opacity = ""; };

  const startOuterGroupDrag = (e, outerTerm) => {
    e.stopPropagation();
    e.currentTarget.closest(`.${styles["outer-group"]}`).style.opacity = "0.5";
    const payload = JSON.stringify({
      dragType: "moveOuterGroup",
      sourcePath: outerTerm.path,
    });
    e.dataTransfer.setData("application/json", payload);
    e.dataTransfer.setData("x-move-subgroup", "true");
    e.dataTransfer.effectAllowed = "move";
  };

  const endOuterGroupDrag = (e) => {
    const outer = e.currentTarget.closest(`.${styles["outer-group"]}`);
    if (outer) outer.style.opacity = "";
  };

  return (
    <div className={`${styles["query-group"]} ${styles["root-group"]}`}>
      {outerTerms.map((outerTerm, outerIndex) => {
        const outerTheme = getOuterTheme(outerIndex);
        const innerTerms = getGroupTerms(outerTerm.group, outerTerm.path);
        const outerStyle = { "--outer-color": outerTheme.color };

        return (
          <div key={`outer-${outerTerm.key}-${outerIndex}`} className={styles["outer-group-wrap"]}>
            {outerIndex > 0 && (
              <div className={styles["top-connector"]}>
                <span className={styles["top-connector-line"]} />
                <button
                  className={[
                    styles["top-connector-pill"],
                    TOP_PILL_CLASS[outerTerm.parentConnectorLogic || group.logic] || styles["top-pill-and"],
                  ].join(" ")}
                  onClick={() =>
                    onChangeLogic(
                      nextLogic(outerTerm.parentConnectorLogic || group.logic),
                      outerTerm.parentPath || groupPath,
                      "subgroups",
                      outerTerm.parentConnectorIndex
                    )
                  }
                  type="button"
                >
                  <span className={styles["top-pill-icon"]} />
                  {outerTerm.parentConnectorLogic || group.logic}
                  <span className={styles["top-pill-icon"]} />
                </button>
              </div>
            )}

            <div className={styles["outer-group"]} style={outerStyle}>
              <span
                className={styles["outer-group-label"]}
                draggable={outerTerm.kind === "sub"}
                onDragStart={outerTerm.kind === "sub" ? (e) => startOuterGroupDrag(e, outerTerm) : undefined}
                onDragEnd={outerTerm.kind === "sub" ? endOuterGroupDrag : undefined}
                style={outerTerm.kind === "sub" ? { cursor: "grab" } : undefined}
              >{outerTheme.label}</span>
              {outerTerm.kind === "sub" && (
                <button
                  className={styles["outer-group-remove"]}
                  onClick={() => onRemoveSubGroup(outerTerm.subIndex, outerTerm.parentPath || groupPath)}
                  type="button"
                  aria-label="Remove outer group"
                >
                  x
                </button>
              )}

              <div className={styles["outer-group-body"]}>
                {innerTerms.map((innerTerm, innerIndex) => {
                  const subGroupCode = toAlphaToken(innerIndex);
                  const isDraggable = innerTerm.kind === "sub" ||
                    (innerTerm.kind === "self" && (innerTerm.group?.items?.length || 0) > 0);
                  return (
                    <div
                      key={`inner-${innerTerm.key}-${innerIndex}`}
                      draggable={isDraggable}
                      onDragStart={isDraggable ? (e) => startSubGroupDrag(e, innerTerm, outerTerm) : undefined}
                      onDragEnd={isDraggable ? endSubGroupDrag : undefined}
                      className={isDraggable ? styles["draggable-subgroup"] : ""}
                    >
                      {innerIndex > 0 && (
                        <div className={styles["inner-connector"]} style={{ "--inner-connector-color": outerTheme.color }}>
                          <span className={styles["inner-connector-line"]} />
                          <button
                            className={styles["inner-connector-pill"]}
                            onClick={() =>
                              onChangeLogic(
                                nextLogic(innerTerm.parentConnectorLogic || outerTerm.group.logic),
                                outerTerm.path,
                                "subgroups",
                                innerTerm.parentConnectorIndex,
                              )
                            }
                            type="button"
                          >
                            {innerTerm.parentConnectorLogic || outerTerm.group.logic}
                          </button>
                        </div>
                      )}

                      <InnerGroup
                        group={innerTerm.kind === "self" ? { ...innerTerm.group, subGroups: [] } : innerTerm.group}
                        groupPath={innerTerm.path}
                        outerIndex={outerIndex}
                        subGroupCode={subGroupCode}
                        inlineTargetKind={innerTerm.kind}
                        canRemoveInner={innerTerm.kind === "sub"}
                        onRemoveInner={() => onRemoveSubGroup(innerTerm.subIndex, outerTerm.path)}
                        onDrop={onDrop}
                        onRemoveItem={onRemoveItem}
                        onChangeAudienceMode={onChangeAudienceMode}
                        onChangeLogic={onChangeLogic}
                        onRemoveSubGroup={onRemoveSubGroup}
                      />
                    </div>
                  );
                })}
              </div>

              <AddSubGroupZone
                targetPath={outerTerm.path}
                targetKind={outerTerm.kind}
                accentColor={outerTheme.color}
                onAdd={onAddNestedSubGroup}
                onMoveSubGroup={onMoveSubGroup}
                onMoveSelfBlock={onMoveSelfBlock}
                onMoveOuterGroup={onMoveOuterGroup}
              />
            </div>
          </div>
        );
      })}

      <div className={styles["add-controls"]}>
        <span className={styles["add-controls-label"]}>Add:</span>
        <button
          className={styles["add-group-btn"]}
          onClick={() => onAddSubGroup(groupPath)}
          onDragStart={startAddGroupDrag}
          draggable
          type="button"
        >
          + Group
        </button>
      </div>
    </div>
  );
}
