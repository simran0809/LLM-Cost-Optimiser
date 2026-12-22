"use strict";

function costPerMonth(model, line) {
  return line.requests * (line.inputTokens * model.input + line.outputTokens * model.output) / 1_000_000;
}

function selectAlternatives(models, line, current) {
  const minimumTier = line.quality === "frontier" ? 3 : line.quality === "balanced" ? 2 : 1;
  return models
    .filter((model) => model.model !== current.model && model.tier >= minimumTier && model.tasks.includes(line.task))
    .sort((a, b) => costPerMonth(a, line) - costPerMonth(b, line));
}

function optimizeWorkload(models, line) {
  const current = models.find((model) => model.provider === line.provider && model.model === line.model) || models[0];
  if (!current) throw new Error("The model catalog is empty.");
  const alternatives = selectAlternatives(models, line, current);
  const originalCost = costPerMonth(current, line);
  const replacement = alternatives[0];
  const chosen = replacement && costPerMonth(replacement, line) < originalCost ? replacement : current;
  const afterDowngrade = costPerMonth(chosen, line);
  const downgrade = Math.max(0, originalCost - afterDowngrade);

  let caching = 0;
  const prefixTokens = line.inputTokens * line.repeated / 100;
  if (line.requests > 1 && prefixTokens > 0 && chosen.cacheRead !== null) {
    const normalPrefixCost = line.requests * prefixTokens * chosen.input / 1_000_000;
    const initialWriteCost = prefixTokens * (chosen.cacheWrite === null ? chosen.input : chosen.cacheWrite) / 1_000_000;
    const cachedReadCost = (line.requests - 1) * prefixTokens * chosen.cacheRead / 1_000_000;
    caching = Math.min(afterDowngrade, Math.max(0, normalPrefixCost - initialWriteCost - cachedReadCost));
  }

  const afterCaching = Math.max(0, afterDowngrade - caching);
  const batchable = afterCaching * (line.batchable / 100) * 0.5;
  const afterBatch = Math.max(0, afterCaching - batchable);
  const smallest = models
    .filter((model) => model.tier === 1 && model.tasks.includes(line.task))
    .sort((a, b) => costPerMonth(a, line) - costPerMonth(b, line))[0];
  const routedShare = line.quality === "frontier" ? 0 : 0.2;
  const nonBatchSpend = afterCaching * (1 - line.batchable / 100);
  const chosenModelCost = costPerMonth(chosen, line);
  const cheaperModelCost = smallest ? costPerMonth(smallest, line) : chosenModelCost;
  const routingDiscount = chosenModelCost > 0
    ? Math.max(0, 1 - Math.min(1, cheaperModelCost / chosenModelCost))
    : 0;
  const routing = line.quality === "frontier" ? 0 : nonBatchSpend * routedShare * routingDiscount;
  const afterRouting = Math.max(0, afterBatch - routing);
  const committedCapacity = afterRouting * 0.2;
  const optimized = afterRouting - committedCapacity;
  const options = [current, ...alternatives].slice(0, 3);

  return {
    line, current, chosen, originalCost, downgrade, caching, batchable,
    routing, committedCapacity, optimized, savings: originalCost - optimized,
    options
  };
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { costPerMonth, optimizeWorkload };
}
if (typeof window !== "undefined") {
  window.TokenwiseCostEngine = { costPerMonth, optimizeWorkload };
}
