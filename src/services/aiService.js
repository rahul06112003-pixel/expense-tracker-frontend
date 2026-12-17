import apiRequest from "./api";

export async function askAssistant({
  prompt,
  startDate,
  endDate,
  history = [],
}) {
  const payload = {
    prompt,
    history,
  };

  if (startDate) {
    payload.startDate = startDate;
  }

  if (endDate) {
    payload.endDate = endDate;
  }

  return apiRequest("/ai/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}
