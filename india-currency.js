"use strict";

const INR_PER_USD = 90;

function formatInrFromUsd(usdAmount) {
  const amount = Number(usdAmount);
  if (!Number.isFinite(amount)) throw new TypeError("Amount must be a finite number.");
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(amount * INR_PER_USD);
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { INR_PER_USD, formatInrFromUsd };
}
if (typeof window !== "undefined") {
  window.IndiaCurrency = { INR_PER_USD, formatInrFromUsd };
}
