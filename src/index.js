#!/usr/bin/env node
import readline from "node:readline";
import { TOOLS, executeTool } from "./tools.js";

const SERVER_INFO = {
  name: "duotools-online-mcp",
  version: "1.0.0",
};

const SUPPORTED_PROTOCOL_VERSIONS = new Set([
  "2025-11-25",
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
]);

function send(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function sendResult(id, result) {
  send({ jsonrpc: "2.0", id, result });
}

function sendError(id, code, message) {
  send({
    jsonrpc: "2.0",
    id: id ?? null,
    error: { code, message },
  });
}

function handleMessage(raw) {
  let msg;
  try {
    msg = JSON.parse(raw);
  } catch {
    sendError(null, -32700, "Parse error: invalid JSON.");
    return;
  }

  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") {
    sendError(msg?.id ?? null, -32600, "Invalid Request: expected JSON-RPC 2.0 object.");
    return;
  }

  const hasId = Object.prototype.hasOwnProperty.call(msg, "id");
  const { id, method, params = {} } = msg;

  // Notifications carry no id and must not receive a response.
  if (!hasId) {
    return;
  }

  switch (method) {
    case "initialize": {
      const requested = params?.protocolVersion;
      const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.has(requested)
        ? requested
        : "2025-03-26";
      sendResult(id, {
        protocolVersion,
        capabilities: {
          tools: { listChanged: false },
        },
        serverInfo: SERVER_INFO,
        instructions:
          "Deterministic local calculators from DuoTools Online (https://duotools.online/en/). No network requests or API keys required.",
      });
      return;
    }

    case "ping": {
      sendResult(id, {});
      return;
    }

    case "tools/list": {
      sendResult(id, { tools: TOOLS });
      return;
    }

    case "tools/call": {
      const toolName = params?.name;
      const toolArgs = params?.arguments ?? {};
      if (typeof toolName !== "string" || !toolName) {
        sendError(id, -32602, 'Invalid params: "name" must be a non-empty string.');
        return;
      }

      try {
        const data = executeTool(toolName, toolArgs);
        sendResult(id, {
          content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
          structuredContent: data,
          isError: false,
        });
      } catch (error) {
        sendResult(id, {
          content: [
            {
              type: "text",
              text: error instanceof Error ? error.message : String(error),
            },
          ],
          isError: true,
        });
      }
      return;
    }

    default: {
      sendError(id, -32601, `Method not found: ${method}`);
    }
  }
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  handleMessage(trimmed);
});

process.stdin.on("error", (err) => {
  process.stderr.write(`stdin error: ${err.message}\n`);
});
