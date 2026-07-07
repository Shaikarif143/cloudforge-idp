const API_BASE = import.meta.env.VITE_API_BASE || "/api/v1";

export async function createDeployment(payload) {
  const res = await fetch(`${API_BASE}/deployments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || "Deployment request failed");
  }
  return data;
}

export async function getDeploymentStatus(appName, environment) {
  const res = await fetch(
    `${API_BASE}/deployments/${appName}/status?environment=${environment}`
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail || "Failed to fetch status");
  }
  return data;
}
