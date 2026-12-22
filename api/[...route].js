"use strict";

const { createRequestHandler } = require("../server.js");

module.exports = createRequestHandler({
  budgetFile: "/tmp/llm-cost-optimiser-budget.json"
});
module.exports.config = {
  api: {
    bodyParser: false
  }
};
