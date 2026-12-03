import { useState } from "react";
import CommonProperties from "./properties/CommonProperties";
import ButtonProperties from "./properties/ButtonProperties";
import ColumnsProperties from "./properties/ColumnsProperties";
import FileUploadControl from "./properties/FileUploadControl";
import ImageProperties from "./properties/ImageProperties";
import ProductProperties from "./properties/ProductProperties";
import TextProperties from "./properties/TextProperties";
import { FONT_OPTIONS, SOCIAL_NETWORKS, TEXT_ALIGN_OPTIONS } from "./utils/blockDefaults";
import { createBlockId } from "./utils/blockDefaults";
import styles from "./EmailBuilder.module.css";

const readFileAsDataUrl = (file, callback) => {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (event) => callback(event.target?.result || "");
  reader.readAsDataURL(file);
};

function PanelTabIcon({ icon }) {
  if (icon === "params") {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
        <path
          d="M5 7H19"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M5 12H19"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M5 17H19"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <circle cx="9" cy="7" r="2.2" fill="#ffffff" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="15" cy="12" r="2.2" fill="#ffffff" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="11" cy="17" r="2.2" fill="#ffffff" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }

  if (icon === "theme") {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
        <path
          d="M12 4C7.58 4 4 7.13 4 11C4 13.88 5.97 15.54 7.86 15.54H9C9.55 15.54 10 15.99 10 16.54C10 17.9 11.1 19 12.46 19C16.62 19 20 15.42 20 11C20 7.13 16.42 4 12 4Z"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="8.2" cy="10" r="1.1" fill="currentColor" />
        <circle cx="11.2" cy="7.8" r="1.1" fill="currentColor" />
        <circle cx="15.3" cy="8.6" r="1.1" fill="currentColor" />
        <circle cx="15.8" cy="12.6" r="1.1" fill="currentColor" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M8.7 12.1L11 14.4L15.5 9.9"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const Field = ({ label, children, hint }) => (
  <label className={styles.field}>
    <span className={styles.fieldLabel}>{label}</span>
    {children}
    {hint ? <span className={styles.hintText}>{hint}</span> : null}
  </label>
);

const SectionCard = ({ title, children }) => (
  <div className={styles.propertyCard}>
    <div className={styles.sectionTitle}>{title}</div>
    <div className={styles.fieldGrid}>{children}</div>
  </div>
);

const PANEL_TABS = [
  { id: "params", label: "Settings", icon: "⚙" },
  { id: "theme", label: "Theme", icon: "🎨" },
  { id: "check", label: "Verification", icon: "✓" },
];

const PANEL_TABS_CONFIG = PANEL_TABS.map((tab, index) => ({
  ...tab,
  icon: ["params", "theme", "check"][index] || "check",
}));

function GlobalStylesCard({ globalStyles, onChange }) {
  return (
    <div className={styles.propertyCard}>
      <div className={styles.sectionTitle}>Global Style</div>
      <div className={styles.fieldGrid}>
        <div className={styles.fieldGridTwo}>
          <Field label="Email Background">
            <input
              className={styles.colorInput}
              type="color"
              value={globalStyles.bodyBackground || "#eef3f8"}
              onChange={(event) => onChange({ bodyBackground: event.target.value })}
            />
          </Field>

          <Field label="Content Background">
            <input
              className={styles.colorInput}
              type="color"
              value={globalStyles.contentBackground || "#ffffff"}
              onChange={(event) => onChange({ contentBackground: event.target.value })}
            />
          </Field>
        </div>

        <div className={styles.fieldGridTwo}>
          <Field label="Primary Color">
            <input
              className={styles.colorInput}
              type="color"
              value={
                globalStyles.primaryColor ||
                globalStyles.linkColor ||
                "#0f6abf"
              }
              onChange={(event) =>
                onChange({
                  primaryColor: event.target.value,
                  linkColor: event.target.value,
                })
              }
            />
          </Field>

          <Field label="Text Color">
            <input
              className={styles.colorInput}
              type="color"
              value={globalStyles.defaultTextColor || "#1b3046"}
              onChange={(event) => onChange({ defaultTextColor: event.target.value })}
            />
          </Field>
        </div>

        <div className={styles.fieldGridTwo}>
          <Field label="Default Font">
            <select
              className={styles.select}
              value={globalStyles.defaultFont || FONT_OPTIONS[0].value}
              onChange={(event) => onChange({ defaultFont: event.target.value })}
            >
              {FONT_OPTIONS.map((font) => (
                <option key={font.value} value={font.value}>
                  {font.label}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Link Color">
            <input
              className={styles.colorInput}
              type="color"
              value={
                globalStyles.linkColor ||
                globalStyles.primaryColor ||
                "#0f6abf"
              }
              onChange={(event) => onChange({ linkColor: event.target.value })}
            />
          </Field>
        </div>

        <div className={styles.fieldGridTwo}>
          <Field label="Container Radius">
            <input
              className={styles.input}
              type="number"
              value={globalStyles.cardRadius || 12}
              onChange={(event) => onChange({ cardRadius: Number(event.target.value) })}
            />
          </Field>
        </div>
      </div>
    </div>
  );
}

function CampaignInfoCard({ campaignInfo, onChange }) {
  return (
    <SectionCard title="Campaign Info">
      <Field label="Action Name">
        <input
          className={styles.input}
          type="text"
          value={campaignInfo.actionName || ""}
          onChange={(event) => onChange?.({ actionName: event.target.value })}
        />
      </Field>

      <Field label="Description">
        <textarea
          className={styles.textarea}
          value={campaignInfo.description || ""}
          onChange={(event) => onChange?.({ description: event.target.value })}
          placeholder="Internal note or campaign objective..."
          rows={3}
        />
      </Field>
    </SectionCard>
  );
}

function DividerProperties({ block, onChange }) {
  return (
    <SectionCard title="Divider">
      <div className={styles.fieldGridTwo}>
        <Field label="Color">
          <input
            className={styles.colorInput}
            type="color"
            value={block.color || "#dbe6f1"}
            onChange={(event) => onChange({ color: event.target.value })}
          />
        </Field>

        <Field label="Style">
          <select
            className={styles.select}
            value={block.lineStyle || "solid"}
            onChange={(event) => onChange({ lineStyle: event.target.value })}
          >
            <option value="solid">solid</option>
            <option value="dashed">dashed</option>
            <option value="dotted">dotted</option>
          </select>
        </Field>
      </div>

      <div className={styles.fieldGridThree}>
        <Field label="Thickness">
          <input
            className={styles.input}
            type="number"
            value={block.thickness || 1}
            onChange={(event) => onChange({ thickness: Number(event.target.value) })}
          />
        </Field>

        <Field label="Top Spacing">
          <input
            className={styles.input}
            type="number"
            value={block.spacingTop || 8}
            onChange={(event) => onChange({ spacingTop: Number(event.target.value) })}
          />
        </Field>

        <Field label="Bottom Spacing">
          <input
            className={styles.input}
            type="number"
            value={block.spacingBottom || 8}
            onChange={(event) => onChange({ spacingBottom: Number(event.target.value) })}
          />
        </Field>
      </div>
    </SectionCard>
  );
}

function SpacerProperties({ block, onChange }) {
  return (
    <SectionCard title="Spacing">
      <Field label="Height (px)">
        <input
          className={styles.input}
          type="range"
          min="10"
          max="120"
          value={block.height || 32}
          onChange={(event) => onChange({ height: Number(event.target.value) })}
        />
        <span className={styles.hintText}>{block.height || 32}px</span>
      </Field>
    </SectionCard>
  );
}

function HeaderProperties({ block, onChange }) {
  return (
    <SectionCard title="Header / Logo">
      <div className={styles.fieldGridTwo}>
        <Field label="Logo Text">
          <input
            className={styles.input}
            type="text"
            value={block.logoText || ""}
            onChange={(event) => onChange({ logoText: event.target.value })}
          />
        </Field>

        <Field label="Tagline">
          <input
            className={styles.input}
            type="text"
            value={block.tagline || ""}
            onChange={(event) => onChange({ tagline: event.target.value })}
          />
        </Field>
      </div>

      <Field label="Image logo URL">
        <input
          className={styles.input}
          type="text"
          value={block.logoSrc || ""}
          onChange={(event) => onChange({ logoSrc: event.target.value })}
        />
      </Field>

      <Field label="Or upload a logo">
        <FileUploadControl
          buttonLabel="Choose a logo"
          idleText="No logo selected"
          onFileSelect={(file) =>
            readFileAsDataUrl(file, (result) => onChange({ logoSrc: result }))
          }
        />
      </Field>

      <Field label="Alignment">
        <div className={styles.segmented}>
          {TEXT_ALIGN_OPTIONS.slice(0, 3).map((option) => (
            <button
              key={option.value}
              type="button"
              className={`${styles.segmentedButton} ${
                (block.align || "center") === option.value ? styles.segmentedButtonActive : ""
              }`.trim()}
              onClick={() => onChange({ align: option.value })}
            >
              {option.label}
            </button>
          ))}
        </div>
      </Field>
    </SectionCard>
  );
}

function HeroProperties({ block, onChange }) {
  return (
    <SectionCard title="Hero Banner">
      <Field label="Image hero URL">
        <input
          className={styles.input}
          type="text"
          value={block.imageSrc || ""}
          onChange={(event) => onChange({ imageSrc: event.target.value })}
        />
      </Field>

      <Field label="Or upload an image">
        <FileUploadControl
          buttonLabel="Choose an image"
          idleText="No image selected"
          onFileSelect={(file) =>
            readFileAsDataUrl(file, (result) => onChange({ imageSrc: result }))
          }
        />
      </Field>

      <div className={styles.fieldGridTwo}>
        <Field label="Eyebrow">
          <input
            className={styles.input}
            type="text"
            value={block.eyebrow || ""}
            onChange={(event) => onChange({ eyebrow: event.target.value })}
          />
        </Field>

        <Field label="Overlay Color">
          <input
            className={styles.colorInput}
            type="color"
            value={block.overlayColor || "#17395c"}
            onChange={(event) => onChange({ overlayColor: event.target.value })}
          />
        </Field>
      </div>

      <Field label="Title">
        <input
          className={styles.input}
          type="text"
          value={block.title || ""}
          onChange={(event) => onChange({ title: event.target.value })}
        />
      </Field>

      <Field label="Subtitle">
        <textarea
          className={styles.textarea}
          value={block.subtitle || ""}
          onChange={(event) => onChange({ subtitle: event.target.value })}
        />
      </Field>

      <div className={styles.fieldGridTwo}>
        <Field label="CTA Text">
          <input
            className={styles.input}
            type="text"
            value={block.buttonText || ""}
            onChange={(event) => onChange({ buttonText: event.target.value })}
          />
        </Field>

        <Field label="CTA Link">
          <input
            className={styles.input}
            type="text"
            value={block.buttonUrl || ""}
            onChange={(event) => onChange({ buttonUrl: event.target.value })}
          />
        </Field>
      </div>

      <div className={styles.fieldGridTwo}>
        <Field label="Text Alignment">
          <select
            className={styles.select}
            value={block.textAlign || "center"}
            onChange={(event) => onChange({ textAlign: event.target.value })}
          >
            {TEXT_ALIGN_OPTIONS.slice(0, 3).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Text Color">
          <input
            className={styles.colorInput}
            type="color"
            value={block.textColor || "#ffffff"}
            onChange={(event) => onChange({ textColor: event.target.value })}
          />
        </Field>
      </div>
    </SectionCard>
  );
}

function ImageTextProperties({ block, onChange }) {
  return (
    <SectionCard title="Image + Text">
      <div className={styles.fieldGridTwo}>
        <Field label="Image URL">
          <input
            className={styles.input}
            type="text"
            value={block.imageSrc || ""}
            onChange={(event) => onChange({ imageSrc: event.target.value })}
          />
        </Field>

        <Field label="Alt Text">
          <input
            className={styles.input}
            type="text"
            value={block.imageAlt || ""}
            onChange={(event) => onChange({ imageAlt: event.target.value })}
          />
        </Field>
      </div>

      <Field label="Or upload an image">
        <FileUploadControl
          buttonLabel="Choose an image"
          idleText="No image selected"
          onFileSelect={(file) =>
            readFileAsDataUrl(file, (result) => onChange({ imageSrc: result }))
          }
        />
      </Field>

      <Field label="Layout">
        <div className={styles.segmented}>
          {[
            { value: "image-left", label: "Image Left" },
            { value: "image-right", label: "Image Right" },
          ].map((option) => (
            <button
              key={option.value}
              type="button"
              className={`${styles.segmentedButton} ${
                (block.layout || "image-left") === option.value
                  ? styles.segmentedButtonActive
                  : ""
              }`.trim()}
              onClick={() => onChange({ layout: option.value })}
            >
              {option.label}
            </button>
          ))}
        </div>
      </Field>

      <Field label="Title">
        <input
          className={styles.input}
          type="text"
          value={block.title || ""}
          onChange={(event) => onChange({ title: event.target.value })}
        />
      </Field>

      <Field label="HTML Content">
        <textarea
          className={styles.textarea}
          value={block.html || ""}
          onChange={(event) => onChange({ html: event.target.value })}
        />
      </Field>

      <div className={styles.fieldGridTwo}>
        <Field label="Button Text">
          <input
            className={styles.input}
            type="text"
            value={block.buttonText || ""}
            onChange={(event) => onChange({ buttonText: event.target.value })}
          />
        </Field>

        <Field label="Button URL">
          <input
            className={styles.input}
            type="text"
            value={block.buttonUrl || ""}
            onChange={(event) => onChange({ buttonUrl: event.target.value })}
          />
        </Field>
      </div>
    </SectionCard>
  );
}

function SocialProperties({ block, onChange }) {
  const updateLink = (linkId, updates) => {
    onChange({
      links: (block.links || []).map((link) =>
        link.id === linkId ? { ...link, ...updates } : link,
      ),
    });
  };

  const removeLink = (linkId) => {
    onChange({
      links: (block.links || []).filter((link) => link.id !== linkId),
    });
  };

  const addLink = () => {
    const usedNetworks = (block.links || []).map((l) => l.network);
    const nextNetwork = SOCIAL_NETWORKS.find((n) => !usedNetworks.includes(n.id)) || SOCIAL_NETWORKS[0];
    onChange({
      links: [
        ...(block.links || []),
        {
          id: createBlockId("social"),
          network: nextNetwork.id,
          label: nextNetwork.label,
          url: "",
        },
      ],
    });
  };

  return (
    <SectionCard title="Social Links">
      <div className={styles.fieldGridTwo}>
        <Field label="Title">
          <input
            className={styles.input}
            type="text"
            value={block.title || ""}
            onChange={(event) => onChange({ title: event.target.value })}
          />
        </Field>

        <Field label="Icon Background">
          <input
            className={styles.colorInput}
            type="color"
            value={block.iconBackground || "#e8f2fd"}
            onChange={(event) => onChange({ iconBackground: event.target.value })}
          />
        </Field>
      </div>

      <Field label="Icon Color">
        <input
          className={styles.colorInput}
          type="color"
          value={block.iconColor || "#0f6abf"}
          onChange={(event) => onChange({ iconColor: event.target.value })}
        />
      </Field>

      {(block.links || []).map((link, index) => (
        <div key={link.id} className={styles.repeaterCard}>
          <div className={styles.repeaterHeader}>
            <div className={styles.repeaterTitle}>Social Link {index + 1}</div>
            <button
              type="button"
              className={styles.dangerButton}
              onClick={() => removeLink(link.id)}
              disabled={(block.links || []).length <= 1}
            >
              ✕
            </button>
          </div>
          <div className={styles.fieldGridTwo}>
            <Field label="Network">
              <select
                className={styles.select}
                value={link.network}
                onChange={(event) => updateLink(link.id, { network: event.target.value })}
              >
                {SOCIAL_NETWORKS.map((network) => (
                  <option key={network.id} value={network.id}>
                    {network.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="URL">
              <input
                className={styles.input}
                type="text"
                value={link.url || ""}
                onChange={(event) => updateLink(link.id, { url: event.target.value })}
                placeholder="https://..."
              />
            </Field>
          </div>
        </div>
      ))}

      <button
        type="button"
        className={styles.secondaryButton}
        onClick={addLink}
      >
        + Add Network
      </button>
    </SectionCard>
  );
}

function FooterProperties({ block, onChange }) {
  return (
    <SectionCard title="Footer">
      <Field label="Legal Text">
        <textarea
          className={styles.textarea}
          value={block.legalText || ""}
          onChange={(event) => onChange({ legalText: event.target.value })}
        />
      </Field>

      <Field label="Address">
        <input
          className={styles.input}
          type="text"
          value={block.address || ""}
          onChange={(event) => onChange({ address: event.target.value })}
        />
      </Field>

      <div className={styles.fieldGridTwo}>
        <Field label="Unsubscribe Text">
          <input
            className={styles.input}
            type="text"
            value={block.unsubscribeText || ""}
            onChange={(event) => onChange({ unsubscribeText: event.target.value })}
          />
        </Field>

        <Field label="Unsubscribe URL">
          <input
            className={styles.input}
            type="text"
            value={block.unsubscribeUrl || ""}
            onChange={(event) => onChange({ unsubscribeUrl: event.target.value })}
            placeholder="https://..."
          />
        </Field>
      </div>
    </SectionCard>
  );
}

function MenuProperties({ block, onChange }) {
  const updateItem = (itemId, updates) => {
    onChange({
      items: (block.items || []).map((item) =>
        item.id === itemId ? { ...item, ...updates } : item,
      ),
    });
  };

  const removeItem = (itemId) => {
    onChange({
      items: (block.items || []).filter((item) => item.id !== itemId),
    });
  };

  const addItem = () => {
    onChange({
      items: [
        ...(block.items || []),
        {
          id: createBlockId("menu"),
          label: "New Link",
          url: "#",
        },
      ],
    });
  };

  return (
    <SectionCard title="Menu / navigation">
      <div className={styles.fieldGridTwo}>
        <Field label="Alignment">
          <select
            className={styles.select}
            value={block.align || "center"}
            onChange={(event) => onChange({ align: event.target.value })}
          >
            {TEXT_ALIGN_OPTIONS.slice(0, 3).map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Text Color">
          <input
            className={styles.colorInput}
            type="color"
            value={block.textColor || "#0f6abf"}
            onChange={(event) => onChange({ textColor: event.target.value })}
          />
        </Field>
      </div>

      {(block.items || []).map((item, index) => (
        <div key={item.id} className={styles.repeaterCard}>
          <div className={styles.repeaterHeader}>
            <div className={styles.repeaterTitle}>Link {index + 1}</div>
            <button
              type="button"
              className={styles.dangerButton}
              onClick={() => removeItem(item.id)}
              disabled={(block.items || []).length <= 1}
            >
              ✕
            </button>
          </div>
          <div className={styles.fieldGridTwo}>
            <Field label="Label">
              <input
                className={styles.input}
                type="text"
                value={item.label || ""}
                onChange={(event) => updateItem(item.id, { label: event.target.value })}
              />
            </Field>

            <Field label="URL">
              <input
                className={styles.input}
                type="text"
                value={item.url || ""}
                onChange={(event) => updateItem(item.id, { url: event.target.value })}
                placeholder="https://..."
              />
            </Field>
          </div>
        </div>
      ))}

      <button
        type="button"
        className={styles.secondaryButton}
        onClick={addItem}
      >
        + Add Link
      </button>
    </SectionCard>
  );
}

function TestimonialProperties({ block, onChange }) {
  return (
    <SectionCard title="Testimonial">
      <Field label="Quote">
        <textarea
          className={styles.textarea}
          value={block.quote || ""}
          onChange={(event) => onChange({ quote: event.target.value })}
        />
      </Field>

      <div className={styles.fieldGridTwo}>
        <Field label="Author">
          <input
            className={styles.input}
            type="text"
            value={block.author || ""}
            onChange={(event) => onChange({ author: event.target.value })}
          />
        </Field>

        <Field label="Role">
          <input
            className={styles.input}
            type="text"
            value={block.role || ""}
            onChange={(event) => onChange({ role: event.target.value })}
          />
        </Field>
      </div>

      <Field label="Avatar URL">
        <input
          className={styles.input}
          type="text"
          value={block.avatarSrc || ""}
          onChange={(event) => onChange({ avatarSrc: event.target.value })}
        />
      </Field>

      <Field label="Or upload an avatar">
        <FileUploadControl
          buttonLabel="Choose an avatar"
          idleText="No avatar selected"
          onFileSelect={(file) =>
            readFileAsDataUrl(file, (result) => onChange({ avatarSrc: result }))
          }
        />
      </Field>
    </SectionCard>
  );
}

function HtmlProperties({ block, onChange }) {
  return (
    <SectionCard title="Custom HTML">
      <Field label="Email HTML Code" hint="The code will be inserted as-is in the generated email.">
        <textarea
          className={styles.textarea}
          style={{ minHeight: 180, fontFamily: "'Courier New', Courier, monospace", fontSize: 12 }}
          value={block.html || ""}
          onChange={(event) => onChange({ html: event.target.value })}
          spellCheck={false}
        />
      </Field>
    </SectionCard>
  );
}

function VideoProperties({ block, onChange }) {
  return (
    <SectionCard title="Video Thumbnail">
      <Field label="Thumbnail URL">
        <input
          className={styles.input}
          type="text"
          value={block.thumbnailSrc || ""}
          onChange={(event) => onChange({ thumbnailSrc: event.target.value })}
        />
      </Field>

      <Field label="Or upload a thumbnail">
        <FileUploadControl
          buttonLabel="Choose a thumbnail"
          idleText="No thumbnail selected"
          onFileSelect={(file) =>
            readFileAsDataUrl(file, (result) =>
              onChange({ thumbnailSrc: result }),
            )
          }
        />
      </Field>

      <div className={styles.fieldGridTwo}>
        <Field label="Title">
          <input
            className={styles.input}
            type="text"
            value={block.title || ""}
            onChange={(event) => onChange({ title: event.target.value })}
          />
        </Field>

        <Field label="Video Link">
          <input
            className={styles.input}
            type="text"
            value={block.videoUrl || ""}
            onChange={(event) => onChange({ videoUrl: event.target.value })}
            placeholder="https://youtube.com/..."
          />
        </Field>
      </div>

      <Field label="Caption">
        <textarea
          className={styles.textarea}
          value={block.caption || ""}
          onChange={(event) => onChange({ caption: event.target.value })}
        />
      </Field>
    </SectionCard>
  );
}

function CountdownProperties({ block, onChange }) {
  return (
    <SectionCard title="Countdown">
      <Field label="Countdown Image URL" hint="Use an external service (for example, countdownmail.com) to generate the timer image.">
        <input
          className={styles.input}
          type="text"
          value={block.imageSrc || ""}
          onChange={(event) => onChange({ imageSrc: event.target.value })}
        />
      </Field>

      <Field label="Or upload an image">
        <FileUploadControl
          buttonLabel="Choose an image"
          idleText="No image selected"
          onFileSelect={(file) =>
            readFileAsDataUrl(file, (result) => onChange({ imageSrc: result }))
          }
        />
      </Field>

      <div className={styles.fieldGridTwo}>
        <Field label="Alt">
          <input
            className={styles.input}
            type="text"
            value={block.alt || ""}
            onChange={(event) => onChange({ alt: event.target.value })}
          />
        </Field>

        <Field label="Link">
          <input
            className={styles.input}
            type="text"
            value={block.href || ""}
            onChange={(event) => onChange({ href: event.target.value })}
          />
        </Field>
      </div>

      <Field label="Urgency Caption">
        <input
          className={styles.input}
          type="text"
          value={block.caption || ""}
          onChange={(event) => onChange({ caption: event.target.value })}
        />
      </Field>
    </SectionCard>
  );
}

function renderSpecificProperties(block, onChange) {
  switch (block.type) {
    case "text":
      return <TextProperties block={block} onChange={onChange} />;
    case "image":
      return <ImageProperties block={block} onChange={onChange} />;
    case "button":
      return <ButtonProperties block={block} onChange={onChange} />;
    case "divider":
      return <DividerProperties block={block} onChange={onChange} />;
    case "spacer":
      return <SpacerProperties block={block} onChange={onChange} />;
    case "columns":
      return <ColumnsProperties block={block} onChange={onChange} />;
    case "productGrid":
      return <ProductProperties block={block} onChange={onChange} />;
    case "header":
      return <HeaderProperties block={block} onChange={onChange} />;
    case "hero":
      return <HeroProperties block={block} onChange={onChange} />;
    case "social":
      return <SocialProperties block={block} onChange={onChange} />;
    case "footer":
      return <FooterProperties block={block} onChange={onChange} />;
    case "menu":
      return <MenuProperties block={block} onChange={onChange} />;
    case "imageText":
      return <ImageTextProperties block={block} onChange={onChange} />;
    case "testimonial":
      return <TestimonialProperties block={block} onChange={onChange} />;
    case "html":
      return <HtmlProperties block={block} onChange={onChange} />;
    case "video":
      return <VideoProperties block={block} onChange={onChange} />;
    case "countdown":
      return <CountdownProperties block={block} onChange={onChange} />;
    default:
      return null;
  }
}

export default function BlockProperties({
  documentState,
  selectedBlock,
  campaignInfo = {},
  onCampaignInfoChange,
  onUpdateBlock,
  onUpdateGlobalStyles,
  validation,
}) {
  const [activeTab, setActiveTab] = useState("params");
  const globalStyles = documentState.globalStyles || {};
  const warningCount = validation?.warnings?.length || 0;

  return (
    <aside className={styles.propertiesPanel}>
      <div className={styles.panelTabs}>
        {PANEL_TABS_CONFIG.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`${styles.panelTab} ${
              tab.id === "params" ? styles.panelTabParams : ""
            } ${
              activeTab === tab.id ? styles.panelTabActive : ""
            }`.trim()}
            onClick={() => setActiveTab(tab.id)}
            aria-pressed={activeTab === tab.id}
            title={tab.label}
          >
            <span className={styles.panelTabIcon}>
              <PanelTabIcon icon={tab.icon} />
            </span>
            <span className={styles.panelTabLabel}>{tab.label}</span>
            {tab.id === "check" && warningCount > 0 ? (
              <span className={styles.panelTabBadge}>{warningCount}</span>
            ) : null}
          </button>
        ))}
      </div>

      <div className={styles.panelTabContent}>
        {activeTab === "params" ? (
          <>
            {selectedBlock ? (
              <>
                <div className={styles.propertyCard}>
                  <div className={styles.sectionTitle}>Selected Block</div>
                  <div className={styles.fieldGrid}>
                    <div className={styles.fieldLabel}>{selectedBlock.label}</div>
                    <div className={styles.hintText}>Type: {selectedBlock.type}</div>
                  </div>
                </div>
                {renderSpecificProperties(selectedBlock, (updates) =>
                  onUpdateBlock(selectedBlock.id, updates),
                )}
                <CommonProperties
                  block={selectedBlock}
                  onChange={(updates) => onUpdateBlock(selectedBlock.id, updates)}
                />
              </>
            ) : (
              <div className={styles.propertyCard}>
                <div className={styles.emptyStateBox}>
                  <span className={styles.emptyStateIcon}>👆</span>
                  <p className={styles.emptyStateTitle}>No block selected</p>
                  <p className={styles.emptyStateText}>
                    Click a block in the canvas to edit its properties here.
                  </p>
                </div>
              </div>
            )}
          </>
        ) : null}

        {activeTab === "theme" ? (
          <>
            <CampaignInfoCard
              campaignInfo={campaignInfo}
              onChange={onCampaignInfoChange}
            />
            <GlobalStylesCard
              globalStyles={globalStyles}
              onChange={onUpdateGlobalStyles}
            />
          </>
        ) : null}

        {activeTab === "check" ? (
          <div className={styles.propertyCard}>
            <div className={styles.sectionTitle}>Before Sending</div>
            {warningCount > 0 ? (
              <div className={styles.warningList}>
                {validation.warnings.map((warning) => (
                  <div key={warning} className={styles.warningItem}>
                    <span className={styles.warningIcon}>⚠</span>
                    {warning}
                  </div>
                ))}
              </div>
            ) : (
              <div className={styles.checkOk}>
                <span className={styles.checkOkIcon}>✓</span>
                <p className={styles.checkOkText}>
                  Everything looks good. Your email is ready to send.
                </p>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
