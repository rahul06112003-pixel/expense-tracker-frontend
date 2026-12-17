import apiRequest from "./api";

export async function checkIpoAllotment(payload) {
  return await apiRequest("/ipo-allotment/check", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}

export async function confirmAssistedAllotment(payload) {
  return await apiRequest("/ipo-allotment/confirm-assisted", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}
