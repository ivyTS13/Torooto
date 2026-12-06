import { API_BASE_URL } from "./api";

const tryParseJson = (raw) => {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export function extractSseFrames(buffer) {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const segments = normalized.split("\n\n");
  const remainder = segments.pop() ?? "";
  const events = [];

  for (const frame of segments) {
    if (!frame.trim()) continue;
    let eventName = "message";
    const dataLines = [];

    for (const line of frame.split("\n")) {
      if (line.startsWith(":")) continue;
      if (line.startsWith("event:")) {
        eventName = line.slice("event:".length).trim() || "message";
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice("data:".length).trimStart());
      }
    }

    if (dataLines.length === 0) continue;
    const rawData = dataLines.join("\n");
    events.push({
      event: eventName,
      data: tryParseJson(rawData) ?? rawData,
    });
  }

  return { events, remainder };
}

export async function fetchRagQuotaStatus(token = null, signal = undefined) {
  const headers = {
    Accept: "application/json",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}/rag/quota`, {
    method: "GET",
    headers,
    signal,
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      payload?.message ||
      payload?.detail ||
      payload?.title ||
      "Unable to retrieve archive consultation quota.";
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }

  return payload?.data ?? payload;
}

export async function streamRagConsultation(
  endpointPath,
  requestBody,
  { token = null, signal = undefined, onEvent = () => {} } = {},
) {
  const headers = {
    "Content-Type": "application/json",
    Accept: "text/event-stream",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpointPath}`, {
    method: "POST",
    headers,
    body: JSON.stringify(requestBody),
    signal,
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const error = new Error(
      payload?.detail ||
        payload?.message ||
        payload?.title ||
        `Consultation request failed (${response.status}).`,
    );
    error.status = response.status;
    error.code = payload?.code || payload?.title || null;
    error.cooldownSeconds = payload?.cooldown_seconds ?? null;
    throw error;
  }

  if (!response.body || typeof response.body.getReader !== "function") {
    const text = await response.text();
    const { events } = extractSseFrames(`${text}\n\n`);
    for (const evt of events) {
      onEvent(evt.event, evt.data);
    }
    return;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      buffer += decoder.decode();
      if (buffer.trim()) {
        const { events } = extractSseFrames(`${buffer}\n\n`);
        for (const evt of events) {
          onEvent(evt.event, evt.data);
        }
      }
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const { events, remainder } = extractSseFrames(buffer);
    buffer = remainder;
    for (const evt of events) {
      onEvent(evt.event, evt.data);
    }
  }
}
