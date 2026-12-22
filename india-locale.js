"use strict";

const UNIT_MULTIPLIERS = {
  k: 1_000,
  thousand: 1_000,
  lakh: 100_000,
  lakhs: 100_000,
  lac: 100_000,
  lacs: 100_000,
  cr: 10_000_000,
  crore: 10_000_000,
  crores: 10_000_000,
  m: 1_000_000,
  million: 1_000_000
};

function scaledQuantity(value, unit = "") {
  const numeric = Number(String(value).replace(/,/g, ""));
  if (!Number.isFinite(numeric) || numeric < 0) return null;
  return numeric * (UNIT_MULTIPLIERS[unit.toLowerCase()] || 1);
}

function formatIndianCount(value) {
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(value);
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { scaledQuantity, formatIndianCount };
}
if (typeof window !== "undefined") {
  window.IndiaLocale = { scaledQuantity, formatIndianCount };
}
