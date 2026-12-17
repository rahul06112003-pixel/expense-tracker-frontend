import apiRequest from "./api";

export async function getIpoApplications() {
  return await apiRequest("/ipo-applications");
}

export async function createIpoApplication(data) {
  return await apiRequest("/ipo-applications", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
}

export async function updateIpoApplication(id, data) {
  return await apiRequest(`/ipo-applications/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
}

export async function deleteIpoApplication(id) {
  return await apiRequest(`/ipo-applications/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

