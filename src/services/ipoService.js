import apiRequest from "./api";

export async function getIPOListings({
  status,
  issue_type,
  page_number,
  records,
} = {}) {
  const params = new URLSearchParams();

  if (status) params.set("status", status);
  if (issue_type) params.set("issue_type", issue_type);
  if (page_number) params.set("page_number", String(page_number));
  if (records) params.set("records", String(records));

  const query = params.toString();
  return await apiRequest(query ? `/ipos?${query}` : "/ipos");
}

export async function getIPODetails(id) {
  return await apiRequest(`/ipos/${encodeURIComponent(id)}`);
}
