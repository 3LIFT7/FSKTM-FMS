export async function fetchLocations() {
  const response = await fetch('/api/locations');
  if (!response.ok) {
    throw new Error(`Failed to fetch locations (${response.status})`);
  }

  const data = await response.json();
  if (!data.success) {
    throw new Error(data.message || 'Failed to fetch locations');
  }

  return data.locations || [];
}
