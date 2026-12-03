import { useEffect, useState } from "react";
import { BUILDER_TEMPLATES } from "./builderTemplates";
import AITemplateSelector from "./AITemplateSelector";
import styles from "./TemplateGallery.module.css";

const CATEGORY_TABS = [
  { id: "all", label: "All" },
  { id: "marketing", label: "Marketing" },
  { id: "transactionnel", label: "Transactional" },
  { id: "ecommerce", label: "E-commerce" },
  { id: "evenement", label: "Event" },
];

const TEMPLATE_CATEGORIES = {
  // — templates d'origine —
  blank: "all",
  newsletter: "marketing",
  promo: "marketing",
  "welcome-email": "transactionnel",
  "order-confirmation": "transactionnel",
  shipping: "transactionnel",
  "abandoned-cart": "ecommerce",
  "event-invitation": "evenement",
  reengagement: "marketing",
  survey: "transactionnel",
  // — nouveaux templates —
  "flash-sale": "marketing",
  "product-launch": "marketing",
  referral: "marketing",
  webinar: "evenement",
  loyalty: "marketing",
};

const CATEGORY_BADGE_LABELS = {
  marketing: { label: "Marketing", color: "#3b82f6", bg: "#eff6ff" },
  transactionnel: { label: "Transactional", color: "#16a34a", bg: "#f0fdf4" },
  ecommerce: { label: "E-commerce", color: "#f97316", bg: "#fff7ed" },
  evenement: { label: "Event", color: "#e11d48", bg: "#fff1f2" },
  all: null,
};

function SvgLine({
  x,
  y,
  width,
  height = 5,
  color = "#cbd5e1",
  radius = 2.5,
  opacity = 1,
}) {
  return (
    <rect
      x={x}
      y={y}
      width={width}
      height={height}
      rx={radius}
      fill={color}
      opacity={opacity}
    />
  );
}

function EmailFrame({
  background = "#f8fafc",
  cardFill = "#ffffff",
  children,
}) {
  return (
    <svg viewBox="0 0 160 120" aria-hidden="true" focusable="false">
      <rect width="160" height="120" rx="16" fill={background} />
      <rect
        x="12"
        y="8"
        width="136"
        height="104"
        rx="12"
        fill={cardFill}
        stroke="#d9e5f1"
      />
      {children}
    </svg>
  );
}

function TemplateThumbnail({ templateId }) {
  switch (templateId) {
    case "blank":
      return (
        <EmailFrame background="#f8fafc">
          <rect
            x="30"
            y="28"
            width="100"
            height="60"
            rx="8"
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="2"
            strokeDasharray="5 4"
          />
          <text
            x="80"
            y="62"
            fill="#94a3b8"
            fontSize="9"
            fontWeight="700"
            textAnchor="middle"
            fontFamily="Manrope, sans-serif"
          >
            Blank Page
          </text>
        </EmailFrame>
      );

    case "promo":
      return (
        <EmailFrame background="#eff6ff">
          <rect x="12" y="8" width="136" height="18" rx="12" fill="#17365d" />
          <rect x="24" y="34" width="112" height="30" rx="10" fill="#3b82f6" />
          <SvgLine x="38" y="42" width="54" color="#ffffff" opacity="0.95" />
          <SvgLine x="38" y="51" width="42" color="#dbeafe" opacity="0.95" />
          <SvgLine x="24" y="72" width="90" color="#cbd5e1" />
          <SvgLine x="24" y="81" width="78" color="#cbd5e1" opacity="0.85" />
          <rect x="50" y="91" width="60" height="10" rx="5" fill="#2563eb" />
          <rect x="24" y="104" width="112" height="4" rx="2" fill="#e2e8f0" />
        </EmailFrame>
      );

    case "newsletter":
      return (
        <EmailFrame background="#f8fafc">
          <rect x="12" y="8" width="136" height="18" rx="12" fill="#0f172a" />
          <SvgLine x="24" y="34" width="78" color="#cbd5e1" />
          <SvgLine x="24" y="42" width="90" color="#e2e8f0" />
          <rect x="24" y="52" width="48" height="28" rx="8" fill="#dbeafe" />
          <rect x="88" y="52" width="48" height="28" rx="8" fill="#dcfce7" />
          <rect x="34" y="60" width="28" height="6" rx="3" fill="#3b82f6" />
          <rect x="98" y="60" width="28" height="6" rx="3" fill="#16a34a" />
          <SvgLine x="24" y="88" width="96" color="#cbd5e1" />
          <SvgLine x="24" y="96" width="82" color="#cbd5e1" opacity="0.8" />
          <rect x="24" y="104" width="112" height="4" rx="2" fill="#e2e8f0" />
        </EmailFrame>
      );

    case "order-confirmation":
      return (
        <EmailFrame background="#f0fdf4">
          <rect x="12" y="8" width="136" height="18" rx="12" fill="#0f172a" />
          <circle cx="80" cy="50" r="16" fill="#22c55e" />
          <path
            d="M72 50.5 L78 56.5 L89 45"
            fill="none"
            stroke="#ffffff"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <SvgLine x="47" y="73" width="66" color="#1f2937" />
          <SvgLine x="34" y="82" width="92" color="#cbd5e1" />
          <rect x="49" y="92" width="62" height="10" rx="5" fill="#16a34a" />
          <rect x="24" y="104" width="112" height="4" rx="2" fill="#dcfce7" />
        </EmailFrame>
      );

    case "product-launch":
      return (
        <EmailFrame background="#f0f9ff">
          <rect x="12" y="8" width="136" height="18" rx="12" fill="#0f172a" />
          <rect x="24" y="30" width="112" height="28" rx="8" fill="#0c4a6e" />
          <SvgLine x="38" y="39" width="56" color="#ffffff" opacity="0.95" />
          <SvgLine x="38" y="48" width="40" color="#7dd3fc" opacity="0.9" />
          <rect x="24" y="64" width="32" height="26" rx="7" fill="#e0f2fe" />
          <rect x="64" y="64" width="32" height="26" rx="7" fill="#e0f2fe" />
          <rect x="104" y="64" width="32" height="26" rx="7" fill="#e0f2fe" />
          <circle cx="40" cy="73" r="5" fill="#0ea5e9" />
          <circle cx="80" cy="73" r="5" fill="#0ea5e9" />
          <circle cx="120" cy="73" r="5" fill="#0ea5e9" />
          <SvgLine x="28" y="83" width="24" height="3" color="#94a3b8" />
          <SvgLine x="68" y="83" width="24" height="3" color="#94a3b8" />
          <SvgLine x="108" y="83" width="24" height="3" color="#94a3b8" />
          <rect x="48" y="97" width="64" height="10" rx="5" fill="#0ea5e9" />
          <rect x="24" y="109" width="112" height="2" rx="1" fill="#e0f2fe" />
        </EmailFrame>
      );

    case "event-invitation":
      return (
        <EmailFrame background="#fff1f2">
          <rect x="20" y="22" width="120" height="32" rx="12" fill="#f43f5e" />
          <SvgLine x="44" y="32" width="72" color="#ffffff" opacity="0.95" />
          <SvgLine x="52" y="41" width="56" color="#ffe4e6" opacity="0.95" />
          <rect x="30" y="62" width="42" height="12" rx="6" fill="#ffe4e6" />
          <rect x="88" y="62" width="42" height="12" rx="6" fill="#ffe4e6" />
          <SvgLine x="38" y="66" width="26" height="4" color="#e11d48" />
          <SvgLine x="96" y="66" width="26" height="4" color="#e11d48" />
          <rect x="48" y="84" width="64" height="10" rx="5" fill="#f43f5e" />
          <rect x="24" y="102" width="112" height="5" rx="2.5" fill="#fecdd3" />
        </EmailFrame>
      );

    case "welcome-email":
      return (
        <EmailFrame background="#f8fafc">
          <rect x="12" y="8" width="136" height="18" rx="12" fill="#0f172a" />
          <circle cx="80" cy="42" r="12" fill="#fef3c7" />
          <path
            d="M76 40 C79 33, 87 35, 87 42 C87 47, 84 50, 80 50"
            fill="none"
            stroke="#0f172a"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M71 44 C73 39, 76 40, 76 45"
            fill="none"
            stroke="#0f172a"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <rect
            x="24"
            y="60"
            width="32"
            height="26"
            rx="8"
            fill="#ffffff"
            stroke="#dbe6f1"
          />
          <rect
            x="64"
            y="60"
            width="32"
            height="26"
            rx="8"
            fill="#ffffff"
            stroke="#dbe6f1"
          />
          <rect
            x="104"
            y="60"
            width="32"
            height="26"
            rx="8"
            fill="#ffffff"
            stroke="#dbe6f1"
          />
          <SvgLine x="31" y="69" width="18" color="#0f172a" />
          <SvgLine x="71" y="69" width="18" color="#0f172a" />
          <SvgLine x="111" y="69" width="18" color="#0f172a" />
          <rect x="48" y="93" width="64" height="10" rx="5" fill="#0f172a" />
          <rect x="24" y="106" width="112" height="3" rx="1.5" fill="#e2e8f0" />
        </EmailFrame>
      );

    case "abandoned-cart":
      return (
        <EmailFrame background="#fff7ed">
          <rect x="20" y="20" width="120" height="28" rx="12" fill="#f97316" />
          <rect x="28" y="58" width="24" height="24" rx="12" fill="#ffedd5" />
          <path
            d="M34 64 H39 L41 72 H47 L49 66 H38"
            fill="none"
            stroke="#ea580c"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="42" cy="76" r="1.7" fill="#ea580c" />
          <circle cx="47" cy="76" r="1.7" fill="#ea580c" />
          <rect
            x="58"
            y="58"
            width="76"
            height="24"
            rx="8"
            fill="#ffffff"
            stroke="#fed7aa"
          />
          <rect x="64" y="63" width="14" height="14" rx="4" fill="#fdba74" />
          <SvgLine x="84" y="64" width="26" color="#334155" />
          <SvgLine x="84" y="72" width="18" color="#f97316" />
          <rect x="100" y="67" width="26" height="9" rx="4.5" fill="#f97316" />
          <rect x="24" y="99" width="112" height="5" rx="2.5" fill="#ffedd5" />
        </EmailFrame>
      );

    case "flash-sale":
      return (
        <EmailFrame background="#020617" cardFill="#0f172a">
          {/* Header jaune */}
          <rect x="12" y="8" width="136" height="18" rx="12" fill="#facc15" />
          <SvgLine
            x="44"
            y="14"
            width="40"
            height="4"
            color="#020617"
            opacity="0.8"
          />
          {/* Hero sombre */}
          <rect x="12" y="28" width="136" height="26" rx="4" fill="#1e293b" />
          <SvgLine
            x="36"
            y="35"
            width="50"
            height="5"
            color="#facc15"
            opacity="0.9"
          />
          <SvgLine
            x="40"
            y="43"
            width="42"
            height="3"
            color="#94a3b8"
            opacity="0.7"
          />
          {/* Countdown boxes */}
          <rect
            x="22"
            y="58"
            width="22"
            height="14"
            rx="4"
            fill="#1e293b"
            stroke="#334155"
            strokeWidth="1"
          />
          <rect
            x="48"
            y="58"
            width="22"
            height="14"
            rx="4"
            fill="#1e293b"
            stroke="#334155"
            strokeWidth="1"
          />
          <rect
            x="74"
            y="58"
            width="22"
            height="14"
            rx="4"
            fill="#1e293b"
            stroke="#334155"
            strokeWidth="1"
          />
          <rect
            x="100"
            y="58"
            width="22"
            height="14"
            rx="4"
            fill="#1e293b"
            stroke="#334155"
            strokeWidth="1"
          />
          <text
            x="33"
            y="68"
            fill="#facc15"
            fontSize="6"
            fontWeight="800"
            textAnchor="middle"
          >
            24
          </text>
          <text
            x="59"
            y="68"
            fill="#facc15"
            fontSize="6"
            fontWeight="800"
            textAnchor="middle"
          >
            00
          </text>
          <text
            x="85"
            y="68"
            fill="#facc15"
            fontSize="6"
            fontWeight="800"
            textAnchor="middle"
          >
            00
          </text>
          <text
            x="111"
            y="68"
            fill="#facc15"
            fontSize="6"
            fontWeight="800"
            textAnchor="middle"
          >
            00
          </text>
          {/* Products */}
          <rect
            x="22"
            y="76"
            width="50"
            height="22"
            rx="6"
            fill="#1e293b"
            stroke="#334155"
            strokeWidth="1"
          />
          <rect
            x="88"
            y="76"
            width="50"
            height="22"
            rx="6"
            fill="#1e293b"
            stroke="#334155"
            strokeWidth="1"
          />
          <rect x="22" y="76" width="14" height="6" rx="3" fill="#ef4444" />
          <rect x="88" y="76" width="14" height="6" rx="3" fill="#f97316" />
          {/* CTA */}
          <rect x="50" y="102" width="60" height="8" rx="4" fill="#facc15" />
        </EmailFrame>
      );

    case "reengagement":
      return (
        <EmailFrame background="#f3f4f6">
          <rect x="24" y="24" width="112" height="20" rx="6" fill="#0f172a" />
          <SvgLine
            x="38"
            y="31"
            width="42"
            height="4"
            color="#ffffff"
            opacity="0.95"
          />
          <SvgLine
            x="38"
            y="37"
            width="30"
            height="4"
            color="#cbd5e1"
            opacity="0.9"
          />
          <path
            d="M80 78 C68 69, 60 63, 60 54 C60 48, 65 44, 70 44 C74 44, 78 46, 80 50 C82 46, 86 44, 90 44 C95 44, 100 48, 100 54 C100 63, 92 69, 80 78 Z"
            fill="#38bdf8"
          />
          <path
            d="M79 71 C71 65, 66 60, 66 54 C66 50, 69 48, 72 48 C75 48, 77 49, 79 52 C81 49, 83 48, 86 48 C89 48, 92 50, 92 54 C92 60, 87 65, 79 71 Z"
            fill="#14b8a6"
            opacity="0.9"
          />
          <SvgLine x="46" y="84" width="68" height="4" color="#94a3b8" />
          <SvgLine x="52" y="91" width="56" height="4" color="#cbd5e1" />
          <rect x="48" y="98" width="64" height="10" rx="5" fill="#2563eb" />
          <rect x="24" y="110" width="112" height="3" rx="1.5" fill="#dbe3ea" />
        </EmailFrame>
      );

    case "referral":
      return (
        <EmailFrame background="#eff6ff">
          <rect x="12" y="8" width="136" height="18" rx="12" fill="#1d4ed8" />
          <SvgLine
            x="38"
            y="14"
            width="50"
            height="4"
            color="#ffffff"
            opacity="0.9"
          />
          <SvgLine
            x="28"
            y="32"
            width="104"
            height="4"
            color="#93c5fd"
            opacity="0.8"
          />
          {/* 3 steps */}
          <rect x="20" y="42" width="34" height="34" rx="8" fill="#dbeafe" />
          <rect x="63" y="42" width="34" height="34" rx="8" fill="#dbeafe" />
          <rect x="106" y="42" width="34" height="34" rx="8" fill="#dbeafe" />
          <circle cx="37" cy="52" r="6" fill="#2563eb" />
          <circle cx="80" cy="52" r="6" fill="#2563eb" />
          <circle cx="123" cy="52" r="6" fill="#2563eb" />
          <text
            x="37"
            y="55"
            fill="#fff"
            fontSize="6"
            fontWeight="800"
            textAnchor="middle"
          >
            1
          </text>
          <text
            x="80"
            y="55"
            fill="#fff"
            fontSize="6"
            fontWeight="800"
            textAnchor="middle"
          >
            2
          </text>
          <text
            x="123"
            y="55"
            fill="#fff"
            fontSize="6"
            fontWeight="800"
            textAnchor="middle"
          >
            3
          </text>
          <SvgLine x="24" y="63" width="26" height="3" color="#64748b" />
          <SvgLine x="67" y="63" width="26" height="3" color="#64748b" />
          <SvgLine x="110" y="63" width="26" height="3" color="#64748b" />
          <SvgLine x="24" y="69" width="20" height="3" color="#cbd5e1" />
          <SvgLine x="67" y="69" width="20" height="3" color="#cbd5e1" />
          <SvgLine x="110" y="69" width="20" height="3" color="#cbd5e1" />
          {/* Reward box */}
          <rect x="24" y="82" width="112" height="18" rx="8" fill="#1d4ed8" />
          <SvgLine
            x="44"
            y="88"
            width="40"
            height="4"
            color="#ffffff"
            opacity="0.9"
          />
          <SvgLine x="52" y="95" width="24" height="3" color="#bfdbfe" />
          <rect x="24" y="104" width="112" height="4" rx="2" fill="#dbeafe" />
        </EmailFrame>
      );

    case "survey":
      return (
        <EmailFrame background="#f8fafc">
          <rect x="12" y="8" width="136" height="18" rx="12" fill="#0f172a" />
          <circle cx="80" cy="38" r="10" fill="#dbeafe" />
          <text
            x="80"
            y="42"
            fill="#2563eb"
            fontSize="12"
            fontWeight="800"
            textAnchor="middle"
            fontFamily="Manrope, sans-serif"
          >
            ?
          </text>
          <circle cx="46" cy="67" r="10" fill="#22c55e" />
          <circle cx="80" cy="67" r="10" fill="#facc15" />
          <circle cx="114" cy="67" r="10" fill="#ef4444" />
          <circle cx="42.5" cy="64" r="1.2" fill="#0f172a" />
          <circle cx="49.5" cy="64" r="1.2" fill="#0f172a" />
          <path
            d="M42 70 C44 72, 48 72, 50 70"
            fill="none"
            stroke="#0f172a"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle cx="76.5" cy="64" r="1.2" fill="#0f172a" />
          <circle cx="83.5" cy="64" r="1.2" fill="#0f172a" />
          <path
            d="M76 71 H84"
            fill="none"
            stroke="#0f172a"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <circle cx="110.5" cy="64" r="1.2" fill="#0f172a" />
          <circle cx="117.5" cy="64" r="1.2" fill="#0f172a" />
          <path
            d="M110 72 C112 70, 116 70, 118 72"
            fill="none"
            stroke="#0f172a"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <SvgLine x="37" y="82" width="18" height="3.5" color="#cbd5e1" />
          <SvgLine x="71" y="82" width="18" height="3.5" color="#cbd5e1" />
          <SvgLine x="105" y="82" width="18" height="3.5" color="#cbd5e1" />
          <rect x="48" y="92" width="64" height="10" rx="5" fill="#2563eb" />
          <rect x="24" y="106" width="112" height="4" rx="2" fill="#e2e8f0" />
        </EmailFrame>
      );

    case "webinar":
      return (
        <EmailFrame background="#f5f3ff">
          <rect x="12" y="8" width="136" height="18" rx="12" fill="#1e1b4b" />
          <SvgLine
            x="38"
            y="14"
            width="50"
            height="4"
            color="#ffffff"
            opacity="0.9"
          />
          {/* Hero violet */}
          <rect x="12" y="28" width="136" height="30" rx="4" fill="#1e1b4b" />
          <SvgLine x="30" y="35" width="40" height="3" color="#a78bfa" />
          <SvgLine
            x="28"
            y="41"
            width="80"
            height="5"
            color="#ffffff"
            opacity="0.95"
          />
          <SvgLine
            x="38"
            y="49"
            width="60"
            height="3"
            color="#c4b5fd"
            opacity="0.8"
          />
          {/* 2 info boxes */}
          <rect x="20" y="62" width="52" height="28" rx="7" fill="#ede9fe" />
          <rect x="88" y="62" width="52" height="28" rx="7" fill="#ede9fe" />
          <SvgLine x="26" y="68" width="32" height="3" color="#7c3aed" />
          <SvgLine x="26" y="74" width="24" height="3" color="#94a3b8" />
          <SvgLine x="26" y="80" width="28" height="3" color="#94a3b8" />
          <circle cx="104" cy="71" r="7" fill="#ddd6fe" />
          <SvgLine x="94" y="83" width="36" height="3" color="#94a3b8" />
          {/* CTA */}
          <rect x="44" y="96" width="72" height="10" rx="5" fill="#7c3aed" />
          <rect x="24" y="108" width="112" height="3" rx="1.5" fill="#ede9fe" />
        </EmailFrame>
      );

    case "loyalty":
      return (
        <EmailFrame background="#fefce8">
          <rect x="12" y="8" width="136" height="18" rx="12" fill="#78350f" />
          <SvgLine
            x="38"
            y="14"
            width="50"
            height="4"
            color="#fbbf24"
            opacity="0.9"
          />
          {/* Points block */}
          <rect x="30" y="30" width="100" height="30" rx="8" fill="#78350f" />
          <SvgLine
            x="50"
            y="37"
            width="30"
            height="3"
            color="#fcd34d"
            opacity="0.8"
          />
          <text
            x="80"
            y="52"
            fill="#fbbf24"
            fontSize="12"
            fontWeight="900"
            textAnchor="middle"
          >
            {"{{pts}}"}
          </text>
          {/* 3 tiers */}
          <rect x="16" y="66" width="36" height="24" rx="6" fill="#fef9c3" />
          <rect x="62" y="66" width="36" height="24" rx="6" fill="#fef3c7" />
          <rect x="108" y="66" width="36" height="24" rx="6" fill="#fde68a" />
          <text x="34" y="76" fill="#92400e" fontSize="8" textAnchor="middle">
            🥉
          </text>
          <text x="80" y="76" fill="#92400e" fontSize="8" textAnchor="middle">
            🥈
          </text>
          <text x="126" y="76" fill="#92400e" fontSize="8" textAnchor="middle">
            🥇
          </text>
          <SvgLine x="18" y="82" width="32" height="3" color="#d97706" />
          <SvgLine x="64" y="82" width="32" height="3" color="#d97706" />
          <SvgLine x="110" y="82" width="32" height="3" color="#d97706" />
          {/* CTA */}
          <rect x="44" y="98" width="72" height="10" rx="5" fill="#ca8a04" />
          <rect x="24" y="110" width="112" height="3" rx="1.5" fill="#fde68a" />
        </EmailFrame>
      );

    case "shipping":
      return (
        <EmailFrame background="#f0fdf4">
          <rect x="12" y="8" width="136" height="18" rx="12" fill="#0f172a" />
          <path
            d="M28 55 H90 L100 43 H120 L132 55 V70 H28 Z"
            fill="#dbeafe"
            stroke="#93c5fd"
            strokeWidth="1"
          />
          <circle cx="50" cy="72" r="5" fill="#1d4ed8" />
          <circle cx="110" cy="72" r="5" fill="#1d4ed8" />
          <SvgLine x="34" y="80" width="92" color="#1d4ed8" height="2" />
          <SvgLine x="24" y="88" width="112" color="#cbd5e1" />
          <SvgLine x="24" y="96" width="88" color="#e2e8f0" />
          <rect x="24" y="104" width="112" height="4" rx="2" fill="#dcfce7" />
        </EmailFrame>
      );

    default:
      return null;
  }
}

export default function TemplateGallery({ onSelect, onClose }) {
  const [activeCategory, setActiveCategory] = useState("all");
  const [showAI, setShowAI] = useState(false);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        if (showAI) setShowAI(false);
        else onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, showAI]);

  const templates =
    activeCategory === "all"
      ? BUILDER_TEMPLATES
      : BUILDER_TEMPLATES.filter(
          (template) => TEMPLATE_CATEGORIES[template.id] === activeCategory,
        );

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-label="Choose a template"
        onClick={(event) => event.stopPropagation()}
      >
        {/* ── En-tête ─────────────────────────────────────────── */}
        <div className={styles.header}>
          <div className={styles.headerIcon}>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden="true"
              focusable="false"
            >
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </svg>
          </div>

          <div className={styles.headerCopy}>
            <h2 className={styles.title}>Choose a Template</h2>
            <p className={styles.subtitle}>
              Select a professionally designed template and customize it for
              your campaign.
            </p>
          </div>

          {/* ── Bouton IA ────────────────────────────────────── */}
          <button
            type="button"
            className={styles.aiBtn}
            onClick={() => setShowAI(true)}
            title="Let AI choose the best template"
          >
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <circle
                cx="10"
                cy="10"
                r="8"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <path
                d="M7 10 C7 7.5 10 6 10 6 C10 6 13 7.5 13 10 C13 12 11.5 13.5 10 14 C8.5 13.5 7 12 7 10Z"
                fill="currentColor"
                opacity="0.3"
              />
              <circle cx="10" cy="10" r="2" fill="currentColor" />
            </svg>
            Find with AI
          </button>

          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close gallery"
          >
            <svg
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M5 5 L15 15"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
              <path
                d="M15 5 L5 15"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        {/* ── Onglets catégories ───────────────────────────────── */}
        <div className={styles.tabs}>
          {CATEGORY_TABS.map((category) => (
            <button
              key={category.id}
              type="button"
              className={`${styles.tab} ${
                activeCategory === category.id ? styles.tabActive : ""
              }`.trim()}
              onClick={() => setActiveCategory(category.id)}
            >
              {category.label}
              <span className={styles.tabCount}>
                {category.id === "all"
                  ? BUILDER_TEMPLATES.length
                  : BUILDER_TEMPLATES.filter(
                      (template) =>
                        TEMPLATE_CATEGORIES[template.id] === category.id,
                    ).length}
              </span>
            </button>
          ))}
        </div>

        {/* ── Grille des templates ─────────────────────────────── */}
        <div className={styles.grid}>
          {templates.map((template, index) => {
            const categoryInfo =
              CATEGORY_BADGE_LABELS[TEMPLATE_CATEGORIES[template.id] || "all"];

            return (
              <button
                key={template.id}
                type="button"
                className={styles.card}
                style={{ animationDelay: `${index * 0.03}s` }}
                onClick={() => {
                  onSelect(template.id);
                  onClose();
                }}
              >
                <div className={styles.cardThumb}>
                  <div className={styles.thumbWrap}>
                    <TemplateThumbnail templateId={template.id} />
                  </div>

                  {categoryInfo ? (
                    <span
                      className={styles.categoryBadge}
                      style={{
                        color: categoryInfo.color,
                        background: categoryInfo.bg,
                      }}
                    >
                      {categoryInfo.label}
                    </span>
                  ) : null}

                  <div className={styles.cardOverlay}>
                    <div className={styles.overlayActions}>
                      <span className={styles.useBtn}>
                        <svg
                          viewBox="0 0 16 16"
                          fill="none"
                          aria-hidden="true"
                          focusable="false"
                        >
                          <path
                            d="M4 8 L7 11 L12 5"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            fill="none"
                          />
                        </svg>
                        Use
                      </span>
                    </div>
                  </div>
                </div>

                <div className={styles.cardBody}>
                  <span className={styles.cardIcon}>{template.icon}</span>
                  <div className={styles.cardText}>
                    <span className={styles.cardLabel}>{template.label}</span>
                    <span className={styles.cardDesc}>
                      {template.description}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Sélecteur IA (panneau superposé) ────────────────────── */}
      {showAI && (
        <AITemplateSelector
          templates={BUILDER_TEMPLATES}
          onSelect={(id) => {
            onSelect(id);
            onClose();
          }}
          onClose={() => setShowAI(false)}
        />
      )}
    </div>
  );
}
