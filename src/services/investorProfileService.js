import apiRequest from "./api";

export async function getInvestorProfiles() {
  return await apiRequest("/investor-profiles");
}

export async function createInvestorProfile(payload) {
  return await apiRequest("/investor-profiles", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}

export async function updateInvestorProfile(id, payload) {
  return await apiRequest(`/investor-profiles/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}

export async function deleteInvestorProfile(id) {
  return await apiRequest(`/investor-profiles/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
