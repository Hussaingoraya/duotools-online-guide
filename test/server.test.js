import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import readline from "node:readline";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverEntry = path.resolve(__dirname, "../src/index.js");

function runSession(messages) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [serverEntry], {
      stdio: ["pipe", "pipe", "pipe"],
    });

    const responses = [];
    let stderr = "";
    const rl = readline.createInterface({ input: child.stdout });
    rl.on("line", (line) => {
      if (line.trim()) responses.push(JSON.parse(line));
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`Server exited with code ${code}: ${stderr}`));
      } else {
        resolve({ responses, stderr });
      }
    });

    for (const msg of messages) {
      child.stdin.write(`${JSON.stringify(msg)}\n`);
    }
    child.stdin.end();
  });
}

test("MCP stdio handshake, tools/list, and all 5 calculator tools work", async () => {
  const { responses, stderr } = await runSession([
    {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "test-client", version: "1.0.0" },
      },
    },
    { jsonrpc: "2.0", method: "notifications/initialized" },
    { jsonrpc: "2.0", id: 2, method: "tools/list" },
    {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "calculate_percentage",
        arguments: { mode: "percent_change", a: 80, b: 100 },
      },
    },
    {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "calculate_body_fat_navy",
        arguments: { sex: "male", unit: "cm", height: 178, neck: 38, waist: 86 },
      },
    },
    {
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: {
        name: "calculate_image_resize_budget",
        arguments: { width: 4000, height: 3000, targetWidth: 1200 },
      },
    },
    {
      jsonrpc: "2.0",
      id: 6,
      method: "tools/call",
      params: {
        name: "calculate_pdf_sheet_plan",
        arguments: { pageCount: 25, duplex: true, pagesPerSide: 2, paperSize: "A4" },
      },
    },
    {
      jsonrpc: "2.0",
      id: 7,
      method: "tools/call",
      params: {
        name: "convert_units",
        arguments: { value: 5, from: "MiB", to: "KB" },
      },
    },
  ]);

  assert.equal(stderr, "");
  assert.equal(responses.length, 7);

  // initialize
  assert.equal(responses[0].result.protocolVersion, "2025-03-26");
  assert.equal(responses[0].result.serverInfo.name, "duotools-online-mcp");

  // tools/list
  assert.equal(responses[1].result.tools.length, 5);

  // calculate_percentage
  assert.equal(responses[2].result.isError, false);
  assert.equal(responses[2].result.structuredContent.result, 25);

  // calculate_body_fat_navy
  assert.equal(responses[3].result.isError, false);
  assert.ok(responses[3].result.structuredContent.bodyFatPercent > 10);
  assert.ok(responses[3].result.structuredContent.bodyFatPercent < 25);

  // calculate_image_resize_budget
  assert.equal(responses[4].result.structuredContent.output.width, 1200);
  assert.equal(responses[4].result.structuredContent.output.height, 900);
  assert.equal(responses[4].result.structuredContent.output.aspectRatio, "4:3");

  // calculate_pdf_sheet_plan
  assert.equal(responses[5].result.structuredContent.printedSides, 13);
  assert.equal(responses[5].result.structuredContent.physicalSheets, 7);
  assert.equal(responses[5].result.structuredContent.blankSides, 1);

  // convert_units
  assert.equal(responses[6].result.structuredContent.output.value, 5242.88);
});
