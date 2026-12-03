import { SOCIAL_NETWORKS } from "../utils/blockDefaults";
import { resolveLinkColor, resolveTextColor } from "../utils/styleResolver";
import styles from "../EmailBuilder.module.css";

const SOCIAL_ICONS = {
  facebook: "f",
  instagram: "ig",
  twitter: "𝕏",
  linkedin: "in",
  youtube: "▶",
};

export default function SocialBlock({ block, globalStyles }) {
  return (
    <div className={styles.socialBlockWrap}>
      {block.title ? (
        <div
          className={styles.socialTitle}
          style={{ color: resolveTextColor(null, globalStyles) }}
        >
          {block.title}
        </div>
      ) : null}
      <div className={styles.socialRow}>
        {(block.links || []).map((link) => {
          const network =
            SOCIAL_NETWORKS.find((n) => n.id === link.network) ||
            SOCIAL_NETWORKS[0];

          return (
            <div
              key={link.id}
              className={styles.socialChip}
              style={{
                background: block.iconBackground || "#e8f2fd",
                color: resolveLinkColor(block.iconColor, globalStyles),
              }}
              title={`${network.label}${link.url ? ` — ${link.url}` : ""}`}
            >
              {SOCIAL_ICONS[link.network] || network.shortLabel}
            </div>
          );
        })}
      </div>
    </div>
  );
}
